import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { places } from "@/content/places";

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  pins: (HTMLElement | null)[];
  night: boolean;
  still: boolean;
  onPick: (index: number) => void;
}

export interface World {
  focus: (index: number | null) => void;
  setNight: (night: boolean) => void;
  setRunning: (running: boolean) => void;
  dispose: () => void;
}

/* ---------- numbers ---------- */

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const u = smooth(0, 1, x - ix), v = smooth(0, 1, y - iy);
  return lerp(
    lerp(hash(ix, iy), hash(ix + 1, iy), u),
    lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u),
    v,
  );
}

/* ---------- land ---------- */

const GROUND = 0.62;
const riverX = (z: number) => Math.sin(z * 0.2 + 0.4) * 1.7 - 0.2 + Math.max(0, z - 7) * 0.12;

function height(x: number, z: number) {
  const edge = 1 - Math.hypot(x / 18.5, z / 14.5) + (noise(x * 0.23 + 9, z * 0.23) - 0.5) * 0.24;
  const land = smooth(-0.1, 0.17, edge);
  let h = lerp(-1.7, GROUND, land) + land * (noise(x * 0.4, z * 0.4 + 5) - 0.45) * 0.34;
  for (const p of places) {
    const d = Math.hypot(x - p.at[0], z - p.at[1]);
    h = lerp(GROUND, h, smooth(p.id === "paddy" ? 3.6 : 2.2, p.id === "paddy" ? 5 : 3.6, d) * land + (1 - land));
  }
  const width = 1.05 + Math.max(0, z) * 0.06;
  const d = Math.abs(x - riverX(z));
  return lerp(-1.1, h, smooth(width, width + 1.15, d));
}

const roads: [number, number][][] = [
  [[-13, -3.4], [-9.6, -2.6], [-6.2, -1.6], [-3.4, -2.6], [0, -3.2], [3.4, -2.6], [6.4, -1], [9.2, -2.6], [12.2, -4.2]],
  [[-5.4, -9], [-5, -5.6], [-6.2, -1.6], [-6.4, 2], [-8.6, 3.2]],
  [[5.6, -8.4], [6.8, -5], [6.4, -1], [8.6, 1.6], [11.4, 3.6], [12.6, 6], [12.4, 8.6]],
  [[8.6, 1.6], [6, 4.6], [4.4, 8.4]],
];

function roadDistance(x: number, z: number) {
  let best = 99;
  for (const r of roads)
    for (let i = 0; i < r.length - 1; i++) {
      const [ax, az] = r[i]!, [bx, bz] = r[i + 1]!;
      const dx = bx - ax, dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  return best;
}

/* ---------- building blocks: every still thing ends up in one mesh ---------- */

function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute("uv");
  return g;
}

class Kit {
  parts: THREE.BufferGeometry[] = [];
  glow: THREE.BufferGeometry[] = [];
  base = new THREE.Matrix4();
  at(x: number, z: number, ry = 0, y = GROUND) {
    this.base.makeRotationY(ry).setPosition(x, y, z);
    return this;
  }
  put(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, lit = false) {
    const g = paint(geo, color);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    g.applyMatrix4(this.base);
    (lit ? this.glow : this.parts).push(g);
    return this;
  }
  /** A box standing on y. */
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, ry = 0) {
    return this.put(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, ry);
  }
  tube(r1: number, r2: number, h: number, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, sides = 20) {
    return this.put(new THREE.CylinderGeometry(r1, r2, h, sides), color, x, y + h / 2, z);
  }
  window(w: number, h: number, x: number, y: number, z: number, ry = 0) {
    this.put(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.03), "#efe8da", x, y, z, 0, ry);
    return this.put(new THREE.BoxGeometry(w, h, 0.06), "#6f99a3", x, y, z, 0, ry, 0, true);
  }
  roof(w: number, h: number, d: number, color: THREE.ColorRepresentation, y: number, x = 0, z = 0, ry = 0) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(0, h);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2 - 0.12, -0.02);
    s.lineTo(0, h - 0.13);
    s.lineTo(-w / 2 + 0.12, -0.02);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return this.put(g, color, x, y, z, 0, ry);
  }
  gable(w: number, h: number, d: number, color: THREE.ColorRepresentation, y: number, x = 0, z = 0, ry = 0) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(0, h);
    s.lineTo(w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return this.put(g, color, x, y, z, 0, ry);
  }
}

function boatGeometry(len: number, width: number, color: string, canopy?: string) {
  const g = new THREE.BoxGeometry(len, 0.26, width, 22, 1, 4);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / (len / 2);
    const low = p.getY(i) < 0 ? 0.62 : 1;
    p.setY(i, p.getY(i) + Math.pow(Math.abs(t), 2.6) * len * 0.2);
    p.setZ(i, p.getZ(i) * (1 - Math.pow(Math.abs(t), 2.4) * 0.93) * low);
  }
  g.computeVertexNormals();
  const out = [paint(g, color)];
  const deck = new THREE.BoxGeometry(len * 0.62, 0.03, width * 0.74);
  deck.translate(0, 0.17, 0);
  out.push(paint(deck, "#c79a62"));
  if (canopy) {
    const c = new THREE.CylinderGeometry(width * 0.5, width * 0.5, len * 0.32, 14, 1, false, 0, Math.PI);
    c.rotateZ(Math.PI / 2);
    c.rotateX(-Math.PI / 2 + Math.PI / 2);
    c.translate(0, 0.16, 0);
    // Turn the half barrel so that its open side faces down.
    const m = new THREE.Matrix4().makeRotationX(0);
    c.applyMatrix4(m);
    out.push(paint(c, canopy));
  }
  return mergeGeometries(out)!;
}

function palmGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  let x = 0;
  for (let i = 0; i < 6; i++) {
    const s = new THREE.CylinderGeometry(0.052 - i * 0.004, 0.06 - i * 0.004, 0.36, 7);
    s.rotateZ(-0.05 * i);
    s.translate(x, 0.17 + i * 0.33, 0);
    x += 0.022 * i;
    parts.push(paint(s, i % 2 ? "#8a6f4e" : "#957a57"));
  }
  for (let k = 0; k < 9; k++) {
    const leaf = new THREE.PlaneGeometry(1.05, 0.26, 7, 2);
    const p = leaf.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getX(i) + 0.525) / 1.05;
      const side = p.getY(i);
      p.setXYZ(i, t * 1.0, 0.2 * Math.sin(t * 2.4) - t * t * 0.55 - Math.abs(side) * 0.5, side * (1 - t * 0.75) * (t < 0.05 ? 0.3 : 1));
    }
    leaf.computeVertexNormals();
    leaf.rotateY((k / 9) * Math.PI * 2 + (k % 2) * 0.2);
    leaf.translate(x, 2.02, 0);
    parts.push(paint(leaf, k % 2 ? "#4f8f3a" : "#64a544"));
  }
  for (let k = 0; k < 3; k++) {
    const nut = new THREE.SphereGeometry(0.07, 7, 6);
    nut.translate(x + Math.cos(k * 2.1) * 0.09, 1.93, Math.sin(k * 2.1) * 0.09);
    parts.push(paint(nut, "#7a8b3a"));
  }
  return mergeGeometries(parts)!;
}

function crown(r: number, seed: number, color: string) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(r, 3);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-3);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise(x * 5 / r + seed, y * 5 / r + z * 4 / r) - 0.5;
    const k = 1 + n * 0.34;
    p.setXYZ(i, x * k, y * k * 0.86, z * k);
  }
  g.computeVertexNormals();
  const out = paint(g, color);
  // Darker underneath, lighter on top, so that leaves have depth.
  const pos = out.attributes.position!, col = out.attributes.color!;
  for (let i = 0; i < pos.count; i++) {
    const f = lerp(0.66, 1.16, smooth(-r, r, pos.getY(i))) * lerp(0.9, 1.1, hash(Math.floor(i / 3), seed));
    col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f);
  }
  return out;
}

function treeGeometry(color: string, seed: number) {
  const trunk = paint(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 7).translate(0, 0.4, 0), "#7b5b41");
  const a = crown(0.52, seed, color); a.translate(0, 1.08, 0);
  const b = crown(0.36, seed + 3, color); b.translate(0.34, 0.86, 0.12);
  const c = crown(0.34, seed + 7, color); c.translate(-0.28, 0.9, -0.18);
  return mergeGeometries([trunk, a, b, c])!;
}

/* ---------- the world ---------- */

export function createWorld({ canvas, pins, night, still, onPick }: WorldOptions): World {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 220);
  const rand = rng(17);

  const sun = new THREE.DirectionalLight("#fff0d2", 3);
  sun.position.set(-20, 27, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 5, far: 75 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3;
  const sky = new THREE.HemisphereLight("#d9f1ff", "#7d8f5a", 1.1);
  scene.add(sun, sky);

  /* Land */
  const SX = 46, SZ = 38, NX = 230, NZ = 190;
  const land = new THREE.PlaneGeometry(SX, SZ, NX, NZ).rotateX(-Math.PI / 2);
  {
    const p = land.attributes.position!;
    const colors = new Float32Array(p.count * 3);
    const grassA = new THREE.Color("#86ad4a"), grassB = new THREE.Color("#5b8f3a"), sand = new THREE.Color("#e6d2a4");
    const road = new THREE.Color("#cfa878"), bed = new THREE.Color("#8fae95"), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = height(x, z);
      p.setY(i, h);
      c.copy(grassA).lerp(grassB, smooth(0.25, 0.75, noise(x * 0.55, z * 0.55)));
      c.multiplyScalar(0.92 + hash(x * 3, z * 3) * 0.16);
      c.lerp(sand, 1 - smooth(0.2, 0.46, h));
      c.lerp(bed, 1 - smooth(-0.6, -0.05, h));
      if (h > 0.1) c.lerp(road, (1 - smooth(0.26, 0.5, roadDistance(x, z) + (noise(x * 2, z * 2) - 0.5) * 0.2)) * 0.9);
      c.toArray(colors, i * 3);
    }
    land.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    land.computeVertexNormals();
    // The deep sea bed is never seen, and its far edge must not show through the fading water.
    const idx = land.index!, keep: number[] = [];
    for (let i = 0; i < idx.count; i += 3) {
      const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
      if (t.some((k) => p.getY(k) > -0.7 && Math.hypot(p.getX(k), p.getZ(k) * 1.2) < 21.5)) keep.push(...t);
    }
    land.setIndex(keep);
  }
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, envMapIntensity: 0.35 });
  const landMesh = new THREE.Mesh(land, matte);
  landMesh.receiveShadow = true;
  landMesh.castShadow = true;
  scene.add(landMesh);

  /* Water: it knows how deep the ground is, so it can shade shallows and draw foam. */
  const DN = 256;
  const depth = new Float32Array(DN * DN);
  for (let j = 0; j < DN; j++)
    for (let i = 0; i < DN; i++) depth[j * DN + i] = height(((i + 0.5) / DN - 0.5) * 50, ((j + 0.5) / DN - 0.5) * 50);
  const half = new Uint16Array(DN * DN);
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(depth[i]!);
  const depthTex = new THREE.DataTexture(half, DN, DN, THREE.RedFormat, THREE.HalfFloatType);
  depthTex.minFilter = depthTex.magFilter = THREE.LinearFilter;
  depthTex.needsUpdate = true;
  const water = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      time: { value: 0 }, depthMap: { value: depthTex }, night: { value: 0 },
      sunDir: { value: sun.position.clone().normalize() },
    },
    vertexShader: `varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `
      varying vec3 w; uniform float time, night; uniform sampler2D depthMap; uniform vec3 sunDir;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float wave(vec2 p){ return n2(p*.9+vec2(time*.22,time*.1))*.6 + n2(p*2.3-vec2(time*.18,-time*.26))*.3 + n2(p*5.+time*.3)*.1; }
      void main(){
        vec2 p = w.xz; float r = length(p*vec2(1.,1.2));
        vec2 uv = p/50.+.5;
        float ground = (uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) ? texture2D(depthMap,uv).r : -1.7;
        float d = -ground;
        float e=.12; float a=wave(p);
        vec3 n = normalize(vec3((a-wave(p+vec2(e,0.)))*1.1, 1., (a-wave(p+vec2(0.,e)))*1.1));
        vec3 v = normalize(cameraPosition-w);
        vec3 deep = mix(vec3(.16,.53,.55), vec3(.018,.085,.15), night);
        vec3 shallow = mix(vec3(.45,.78,.70), vec3(.05,.20,.25), night);
        vec3 skyc = mix(vec3(.86,.96,.95), vec3(.10,.17,.32), night);
        vec3 col = mix(shallow, deep, smoothstep(.05,1.35,d));
        float fres = pow(1.-max(dot(n,v),0.),3.);
        col = mix(col, skyc, clamp(fres*.75+.08,0.,1.));
        vec3 hv = normalize(sunDir+v);
        col += mix(vec3(1.,.95,.82)*.7, vec3(.6,.72,1.)*.45, night)*pow(max(dot(n,hv),0.),260.);
        float shore = d + (n2(p*3.+time*.2)-.5)*.10;
        float foam = smoothstep(.13,.02,shore) + .5*smoothstep(.045,.0,abs(shore-.24-.07*sin(time*.7)));
        col = mix(col, mix(vec3(1.), vec3(.5,.62,.78), night), clamp(foam,0.,1.)*.75);
        float alpha = (1.-smoothstep(17.,33.,r)) * mix(.82,1.,smoothstep(.0,.6,d));
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), water);
  sea.renderOrder = 1;
  scene.add(sea);

  const kit = new Kit();
  const spin: THREE.Object3D[] = [];
  const shiny = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.6, envMapIntensity: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.27, metalness: 0.9, envMapIntensity: 1.5 });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = shadow;
    o.receiveShadow = true;
    scene.add(o);
    return o;
  };
  const where = (id: string) => places.find((p) => p.id === id)!.at;
  const BRICK = "#b4583c", BRICK_DARK = "#96452f", STONE = "#d9d2c2", WOOD = "#8b6242";

  /* 1. Migraine EEG: a listening ring */
  const eegPosts = new THREE.InstancedMesh(
    mergeGeometries([
      paint(new THREE.BoxGeometry(0.11, 1, 0.11).translate(0, 0.5, 0), "#f4f1ea"),
      paint(new THREE.BoxGeometry(0.125, 0.16, 0.125).translate(0, 0.94, 0), "#d02c72"),
    ])!, shiny, 44);
  const [ex, ez] = where("eeg");
  {
    kit.at(ex, ez);
    kit.tube(2.75, 2.85, 0.14, BRICK, 0, 0, 0, 56).tube(2.1, 2.1, 0.06, STONE, 0, 0.13, 0, 48).tube(0.95, 1.05, 0.28, BRICK_DARK, 0, 0.14, 0, 36);
    const ph: THREE.BufferGeometry[] = [];
    const band = new THREE.TorusGeometry(0.92, 0.085, 12, 44, Math.PI).translate(0, 1.35, 0);
    ph.push(paint(band, "#17423f"));
    ph.push(paint(new THREE.TorusGeometry(0.9, 0.12, 12, 28, Math.PI * 0.5).rotateZ(Math.PI * 0.25).translate(0, 1.36, 0), "#d02c72"));
    for (const s of [-1, 1]) {
      ph.push(paint(new THREE.CylinderGeometry(0.46, 0.4, 0.2, 32).rotateZ((s * -Math.PI) / 2).translate(s * 0.98, 1.1, 0), "#17423f"));
      ph.push(paint(new THREE.TorusGeometry(0.33, 0.13, 14, 32).rotateY(Math.PI / 2).translate(s * 0.82, 1.1, 0), "#f4f1ea"));
      ph.push(paint(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 28).rotateZ(Math.PI / 2).translate(s * 1.09, 1.1, 0), "#f2a91e"));
      ph.push(paint(new THREE.BoxGeometry(0.09, 0.5, 0.16).translate(s * 0.95, 1.4, 0), "#17423f"));
    }
    const g = mergeGeometries(ph)!;
    g.scale(1.25, 1.25, 1.25);
    const o = mesh(g, shiny);
    o.position.set(ex, GROUND + 0.02, ez);
    o.rotation.y = 0.45;
    eegPosts.castShadow = true;
    scene.add(eegPosts);
  }

  /* 2. Smart paddy: flooded plots, bunds, sensors that pass a message */
  const [px, pz] = where("paddy");
  const sensors: THREE.Vector3[] = [];
  const paddyWater = new THREE.MeshStandardMaterial({ color: "#7fb8b0", roughness: 0.08, metalness: 0.15, envMapIntensity: 1.1 });
  {
    kit.at(px, pz, 0.12);
    const m = new THREE.Matrix4();
    const shoots: THREE.Matrix4[] = [];
    kit.box(7, 0.1, 5.2, "#8f7048", 0, -0.02, 0);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const cx = (i - 1) * 2.28, cz = (j - 0.5) * 2.5;
        const plot = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 2.26).rotateX(-Math.PI / 2), paddyWater);
        plot.position.set(cx, 0.115, cz).applyMatrix4(kit.base);
        plot.rotation.y = 0.12;
        plot.receiveShadow = true;
        scene.add(plot);
        for (let a = 0; a < 13; a++)
          for (let b = 0; b < 14; b++) {
            const s = 0.7 + rand() * 0.6;
            m.compose(
              new THREE.Vector3(cx - 0.93 + a * 0.155 + rand() * 0.04, 0.09, cz - 1.04 + b * 0.16 + rand() * 0.04).applyMatrix4(kit.base),
              new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.3, rand() * 6, (rand() - 0.5) * 0.3)),
              new THREE.Vector3(s, s * (i === 1 && j === 0 ? 1.35 : 0.95), s));
            shoots.push(m.clone());
          }
      }
    for (const z of [-2.6, 0, 2.6]) kit.box(7.1, 0.2, 0.2, "#9c7c50", 0, 0, z);
    for (const x of [-3.5, -1.14, 1.14, 3.5]) kit.box(0.2, 0.2, 5.3, "#9c7c50", x, 0, 0);
    const blade = mergeGeometries([0, 1, 2].map((k) => paint(new THREE.ConeGeometry(0.022, 0.34, 3).translate(0, 0.17, 0).rotateZ(0.28).rotateY(k * 2.1), k ? "#7fbf4a" : "#a3cf57")))!;
    const rice = new THREE.InstancedMesh(blade, matte, shoots.length);
    shoots.forEach((s, i) => rice.setMatrixAt(i, s));
    rice.receiveShadow = true;
    scene.add(rice);
    for (const [x, z] of [[-3.5, -2.6], [-1.14, 0], [1.14, 2.6], [3.5, 0]] as const) {
      kit.tube(0.035, 0.035, 1.15, "#e9e5da", x, 0.1, z, 8).box(0.26, 0.34, 0.2, "#f6f3ec", x, 0.95, z);
      kit.put(new THREE.BoxGeometry(0.46, 0.03, 0.34), "#1f3e63", x, 1.46, z, 0.5, 0, 0);
      kit.tube(0.012, 0.012, 0.5, "#333", x + 0.1, 1.25, z, 5);
      sensors.push(new THREE.Vector3(x, 1.5, z).applyMatrix4(kit.base));
    }
    kit.box(0.8, 0.7, 0.7, "#cfd8d6", 4.1, 0, -1.7).roof(1.05, 0.32, 0.95, BRICK, 0.7, 4.1, -1.7);
    sensors.push(new THREE.Vector3(4.1, 1.3, -1.7).applyMatrix4(kit.base));
  }
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: "#e0307c" }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#e0307c", transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(pulse, ring);

  /* 3. BioTheraX: a brick lab with round openings, and a turning helix */
  const [bx, bz] = where("biotherax");
  {
    kit.at(bx - 0.5, bz, 0.12);
    kit.box(3.5, 0.12, 2.6, STONE).box(2.9, 2.1, 1.9, BRICK, 0, 0.1, 0).box(1.2, 2.7, 1.5, BRICK_DARK, -1.1, 0.1, -0.1);
    kit.box(3.05, 0.1, 2.05, STONE, 0, 2.2, 0).box(1.32, 0.09, 1.62, STONE, -1.1, 2.8, -0.1);
    for (const [x, y, r] of [[0.55, 1.18, 0.62]] as const) {
      kit.put(new THREE.TorusGeometry(r, 0.07, 8, 40), STONE, x, y, 0.96);
      kit.put(new THREE.CylinderGeometry(r, r, 0.05, 40), "#6f99a3", x, y, 0.94, Math.PI / 2, 0, 0, true);
      kit.box(0.05, r * 2, 0.06, STONE, x, y - r, 0.97).box(r * 2, 0.05, 0.06, STONE, x, y - 0.02, 0.97);
    }
    kit.window(0.3, 1.5, -1.1, 1.5, 0.66).window(0.3, 0.9, -0.42, 1.2, 0.96);
    for (const z of [-0.45, 0.4]) kit.window(0.55, 0.8, 1.46, 1.2, z, Math.PI / 2);
    const h: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 26; i++) {
      const a = i * 0.42, y = 0.3 + i * 0.115;
      const x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.46;
      h.push(paint(new THREE.SphereGeometry(0.095, 12, 9).translate(x, y, z), "#d02c72"));
      h.push(paint(new THREE.SphereGeometry(0.095, 12, 9).translate(-x, y, -z), "#f4f1ea"));
      if (i % 2 === 0) h.push(paint(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6).rotateZ(Math.PI / 2).rotateY(-a).translate(0, y, 0), "#f2a91e"));
    }
    const helix = mesh(mergeGeometries(h)!, shiny);
    helix.position.set(bx + 2.1, GROUND, bz + 0.9);
    spin.push(helix);
    kit.at(bx + 2.1, bz + 0.9).tube(0.65, 0.72, 0.22, STONE, 0, 0, 0, 32);
  }

  /* 4. Data pipeline: hopper, belt, tanks */
  const [dx, dz] = where("pipeline");
  const parcels = new THREE.InstancedMesh(paint(new THREE.BoxGeometry(0.26, 0.22, 0.26), "#ffffff"), matte, 9);
  const beltAt = new THREE.Matrix4();
  {
    kit.at(dx, dz, 0.35);
    beltAt.copy(kit.base);
    kit.box(4.6, 0.08, 3.1, STONE);
    kit.box(3.1, 0.08, 0.46, "#33423f", -0.4, 0.62, 0.8).box(3.1, 0.05, 0.06, "#f2a91e", -0.4, 0.7, 1.05).box(3.1, 0.05, 0.06, "#f2a91e", -0.4, 0.7, 0.55);
    for (const x of [-1.7, -0.4, 0.9]) kit.box(0.08, 0.6, 0.4, "#7c8985", x, 0.05, 0.8);
    kit.box(0.7, 1.25, 0.8, "#2f7f86", 0.1, 0.4, 0.8).window(0.36, 0.3, 0.1, 1.3, 1.21);
    kit.put(new THREE.CylinderGeometry(0.62, 0.2, 0.75, 4), "#f2a91e", -1.75, 1.62, 0.8, 0, Math.PI / 4);
    for (let i = 0; i < 3; i++) {
      const x = -1.1 + i * 1.25;
      kit.tube(0.5, 0.5, 1.55 + i * 0.22, "#eef0ea", x, 0.05, -0.75, 30);
      kit.put(new THREE.SphereGeometry(0.5, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), "#4b9a4a", x, 1.6 + i * 0.22, -0.75);
      for (const y of [0.45, 0.95, 1.4]) kit.put(new THREE.TorusGeometry(0.505, 0.022, 6, 34).rotateX(Math.PI / 2), "#4b9a4a", x, y, -0.75);
    }
    const pipe = new THREE.CatmullRomCurve3([[1.15, 0.8, 0.8], [1.75, 0.8, 0.8], [1.95, 0.8, 0.4], [1.95, 0.8, -0.4], [1.95, 0.8, -0.75], [1.5, 0.8, -0.75]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
    kit.put(new THREE.TubeGeometry(pipe, 40, 0.11, 12), "#d02c72");
    parcels.castShadow = true;
    scene.add(parcels);
  }

  /* 5. Cataract check: an eye that looks at the visitor's pointer */
  const [cx, cz] = where("cataract");
  const eye = (() => {
    kit.at(cx, cz).tube(1.5, 1.6, 0.14, STONE, 0, 0, 0, 48).tube(0.62, 0.95, 0.62, BRICK, 0, 0.14, 0, 40).tube(0.78, 0.7, 0.12, STONE, 0, 0.74, 0, 40);
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fbf8f3"; g.fillRect(0, 0, 1024, 512);
    // On this sphere the point u=.25, v=.5 faces +z.
    const ox = 256, oy = 256;
    const iris = g.createRadialGradient(ox, oy, 26, ox, oy, 78);
    iris.addColorStop(0, "#d99a3a"); iris.addColorStop(0.35, "#7a4a1f"); iris.addColorStop(0.85, "#432812"); iris.addColorStop(1, "#1d1009");
    g.fillStyle = iris; g.beginPath(); g.arc(ox, oy, 78, 0, 7); g.fill();
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      g.strokeStyle = i % 3 ? "rgba(230,170,90,.25)" : "rgba(30,15,5,.35)"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(ox + Math.cos(a) * 32, oy + Math.sin(a) * 32); g.lineTo(ox + Math.cos(a) * 72, oy + Math.sin(a) * 72); g.stroke();
    }
    g.fillStyle = "#050505"; g.beginPath(); g.arc(ox, oy, 33, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const o = mesh(new THREE.SphereGeometry(1.18, 56, 40), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.6 }));
    o.position.set(cx, GROUND + 2.0, cz);
    return o;
  })();

  /* 6. FinorAsset: savings that grow */
  {
    const [x0, z0] = where("finor");
    kit.at(x0, z0, 0.5).box(3.7, 0.16, 2.1, "#22504d").box(3.4, 0.06, 1.8, STONE, 0, 0.16, 0);
    const coins: THREE.BufferGeometry[] = [];
    [4, 7, 6, 11, 15].forEach((n, i) => {
      for (let k = 0; k < n; k++)
        coins.push(paint(new THREE.CylinderGeometry(0.29, 0.29, 0.105, 30).translate(-1.3 + i * 0.65 + (rand() - 0.5) * 0.04, 0.28 + k * 0.116, (rand() - 0.5) * 0.04), k % 2 ? "#f0b93a" : "#e3a52a"));
    });
    const g = mergeGeometries(coins)!;
    g.applyMatrix4(kit.base);
    mesh(g, metal);
  }

  /* 7. Maple House */
  {
    const [x0, z0] = where("maple");
    kit.at(x0 + 0.3, z0, 0.32);
    kit.box(3.1, 0.16, 2.5, STONE).box(2.5, 1.65, 1.8, "#f3ead9", 0, 0.12, -0.1).gable(1.8, 0.85, 2.5, "#f3ead9", 1.77, 0, -0.1, Math.PI / 2).roof(2.35, 1.05, 2.85, BRICK, 1.66, 0, -0.1, Math.PI / 2);
    kit.box(0.26, 0.8, 0.26, BRICK_DARK, 0.75, 2.1, -0.5);
    kit.box(2.6, 0.07, 0.72, BRICK, 0, 1.02, 1.08);
    for (const x of [-1.15, -0.4, 0.4, 1.15]) kit.box(0.08, 0.9, 0.08, "#ffffff", x, 0.14, 1.34);
    kit.box(0.4, 0.78, 0.05, "#22665f", 0, 0.16, 0.81);
    for (const x of [-0.8, 0.8]) kit.window(0.42, 0.44, x, 0.66, 0.81);
    for (const x of [-0.8, 0, 0.8]) kit.window(0.36, 0.36, x, 1.42, 0.81);
    for (const z of [-0.5, 0.3]) kit.window(0.36, 0.46, 1.26, 0.72, z, Math.PI / 2);
    kit.at(x0 - 1.95, z0 + 0.9);
    kit.tube(0.09, 0.16, 1.4, "#6d4a35", 0, 0, 0, 9);
    for (const [x, y, z, r, c] of [[0, 1.95, 0, 0.72, "#d8452b"], [0.5, 1.55, 0.2, 0.46, "#e8722c"], [-0.5, 1.6, -0.1, 0.5, "#c93527"], [0.05, 1.5, 0.5, 0.42, "#ee9032"]] as const) {
      const g = crown(r, x * 9 + 4, c);
      g.translate(x, y, z); g.applyMatrix4(kit.base);
      kit.parts.push(g);
    }
  }

  /* 8. Shombhar market */
  {
    const [x0, z0] = where("shombhar");
    const stripes = [["#d02c72", "#fff6e8"], ["#2f7f86", "#fff6e8"], ["#f2a91e", "#fff6e8"], [BRICK, "#fff6e8"]] as const;
    [[-1.15, -0.8, 0.1], [0.95, -0.95, -0.12], [-1.05, 1.05, 0.2], [1.15, 0.95, -0.05]].forEach(([sx, sz, r], i) => {
      kit.at(x0 + sx!, z0 + sz!, 0.3 + r!);
      for (const x of [-0.62, 0.62]) for (const z of [-0.42, 0.42]) kit.box(0.05, z > 0 ? 1.0 : 1.3, 0.05, WOOD, x, 0, z);
      for (let k = 0; k < 7; k++) kit.put(new THREE.BoxGeometry(0.205, 0.035, 1.16), stripes[i]![k % 2]!, -0.615 + k * 0.205, 1.2, 0.05, 0.3, 0, 0);
      kit.box(1.3, 0.42, 0.6, "#b98a58", 0, 0, 0.12);
      const crops = ["#e2542c", "#f2b632", "#6fae3c", "#8c3f7d"];
      for (let c = 0; c < 3; c++) {
        kit.box(0.38, 0.1, 0.46, WOOD, -0.42 + c * 0.42, 0.42, 0.15);
        for (let k = 0; k < 9; k++) kit.put(new THREE.IcosahedronGeometry(0.068, 1), crops[(c + i) % 4]!, -0.53 + c * 0.42 + (k % 3) * 0.11, 0.56 + (k === 4 ? 0.05 : 0), 0.03 + Math.floor(k / 3) * 0.12);
      }
    });
  }

  /* 9. Durjog Prohori: cyclone shelter on stilts, rescue boat with a beacon */
  const [sx, sz] = where("durjog");
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), new THREE.MeshBasicMaterial({ color: "#ff3b2f" }));
  const sos = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff3b2f", transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  {
    kit.at(sx + 0.9, sz - 0.3, 0.15);
    kit.box(3, 0.08, 2.1, STONE);
    for (const x of [-1.15, 0, 1.15]) for (const z of [-0.7, 0.7]) kit.box(0.2, 1.1, 0.2, "#c3c7bf", x, 0.05, z);
    kit.box(2.9, 0.14, 2, "#c3c7bf", 0, 1.1, 0).box(2.6, 1, 1.7, "#f1efe6", 0, 1.24, 0).box(2.95, 0.14, 2.05, "#ee7431", 0, 2.24, 0);
    for (const x of [-0.85, 0, 0.85]) kit.window(0.46, 0.42, x, 1.75, 0.86);
    for (const z of [-0.4, 0.4]) kit.window(0.42, 0.42, -1.31, 1.75, z, Math.PI / 2);
    for (let k = 0; k < 8; k++) kit.box(0.24, 0.1, 0.6, "#c3c7bf", 1.75 + k * 0.17, 1.06 - k * 0.145, 0.3);
    kit.tube(0.025, 0.025, 1, "#777", 1.1, 2.36, -0.6, 6).put(new THREE.BoxGeometry(0.55, 0.34, 0.02), "#ee7431", 1.39, 3.16, -0.6);
  }
  const rescue = mesh(boatGeometry(2, 0.72, "#ee5a24"), shiny);
  rescue.position.set(riverX(10.6), 0.12, 11.6);
  rescue.rotation.y = 1.1;
  scene.add(beacon, sos);

  /* 10. App4Arc: four arches on the beach */
  {
    const [x0, z0] = where("app4arc");
    kit.at(x0, z0, 0.35);
    const g: THREE.BufferGeometry[] = [];
    ["#3f6fd8", "#f5ead0", "#ef86a8", "#d8412f"].forEach((c, i) => {
      const r = 0.52 + i * 0.36, t = 0.155;
      const s = new THREE.Shape();
      s.moveTo(-r - t, 0); s.lineTo(-r - t, 0.4); s.absarc(0, 0.4, r + t, Math.PI, 0, true); s.lineTo(r + t, 0); s.lineTo(r - t, 0); s.lineTo(r - t, 0.4); s.absarc(0, 0.4, r - t, 0, Math.PI, false); s.lineTo(-r + t, 0);
      const a = new THREE.ExtrudeGeometry(s, { depth: 0.62 - i * 0.05, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 36 });
      a.translate(0, 0, -0.3);
      a.applyMatrix4(kit.base);
      g.push(paint(a, c));
    });
    mesh(mergeGeometries(g)!, shiny);
    kit.box(4.2, 0.08, 1.5, STONE, 0, 0, 0.05);
  }

  /* Bridge */
  kit.at(riverX(-3.2) + 0.1, -3.2, 0, 0.55);
  for (let i = 0; i < 17; i++) {
    const t = i / 8 - 1;
    kit.put(new THREE.BoxGeometry(0.34, 0.14, 1.05), "#b98a58", t * 2.35, 0.55 * (1 - t * t) + 0.08, 0, 0, 0, -t * -0.42 * -1);
    if (i % 2 === 0) for (const z of [-0.5, 0.5]) kit.box(0.06, 0.45, 0.06, WOOD, t * 2.35, 0.55 * (1 - t * t) + 0.1, z);
  }
  for (const z of [-0.5, 0.5]) {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-2.35, 0.55, z), new THREE.Vector3(0, 1.62, z), new THREE.Vector3(2.35, 0.55, z));
    kit.put(new THREE.TubeGeometry(c, 20, 0.035, 6), WOOD);
  }

  /* Village huts */
  for (const [x, z, r, c] of [[-10.8, -7.4, 0.5, "#c9a06a"], [-9.4, -6.6, -0.3, "#b9c4c0"], [-2.8, 7.2, 0.7, "#c9a06a"], [-3.6, 9.4, -0.5, "#b9c4c0"], [9.4, -7.6, 0.9, "#c9a06a"], [-2.9, 3.4, 0.2, "#c9a06a"], [3.6, 3.4, 1.2, "#b9c4c0"], [-13.6, 1.4, 0.1, "#b9c4c0"]] as const) {
    kit.at(x, z, r, height(x, z) - 0.02);
    kit.box(1.15, 0.6, 0.8, "#e3cfa5").gable(0.8, 0.42, 1.15, "#e3cfa5", 0.6, 0, 0, Math.PI / 2).roof(1.15, 0.58, 1.4, c, 0.52, 0, 0, Math.PI / 2);
    kit.box(0.24, 0.42, 0.04, WOOD, -0.2, 0, 0.41).window(0.2, 0.2, 0.28, 0.34, 0.41);
  }

  mesh(mergeGeometries(kit.parts)!, matte);
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2, envMapIntensity: 1.1, emissive: "#ffb347", emissiveIntensity: 0 });
  mesh(mergeGeometries(kit.glow)!, glass, false);

  /* Trees and lilies */
  const free = (x: number, z: number, gap: number) =>
    height(x, z) > 0.42 && roadDistance(x, z) > 0.75 && places.every((p) => Math.hypot(x - p.at[0], z - p.at[1]) > (p.id === "paddy" ? 4.7 : 3) + gap);
  // Nothing tall may stand between a place and the camera.
  const hides = (x: number, z: number) => places.some((p) => {
    const dx = x - p.at[0], dz = z - p.at[1];
    const ahead = dx * Math.sin(p.az) + dz * Math.cos(p.az), side = Math.abs(dx * Math.cos(p.az) - dz * Math.sin(p.az));
    return ahead > 0 && ahead < 8.5 && side < 3.1;
  });
  const spots: [number, number][] = [];
  for (let i = 0; i < 6000 && spots.length < 150; i++) {
    const x = (rand() - 0.5) * 38, z = (rand() - 0.5) * 30;
    if (free(x, z, 0) && !hides(x, z) && spots.every(([a, b]) => Math.hypot(a - x, b - z) > 0.8)) spots.push([x, z]);
  }
  const kinds = [palmGeometry(), treeGeometry("#5f9a3f", 1), treeGeometry("#7bb04a", 11), treeGeometry("#3f7f45", 23)];
  const groups: THREE.Matrix4[][] = kinds.map(() => []);
  spots.forEach(([x, z]) => {
    const y = height(x, z);
    const k = y < 0.56 || rand() < 0.14 ? 0 : 1 + Math.floor(rand() * 3);
    const s = (k === 0 ? 0.8 : 0.78) + rand() * 0.4;
    groups[k]!.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.03, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6.3, 0)), new THREE.Vector3(s, s * (0.9 + rand() * 0.25), s)));
  });
  const leafy = matte.clone();
  leafy.side = THREE.DoubleSide;
  groups.forEach((list, k) => {
    const o = new THREE.InstancedMesh(kinds[k]!, k === 0 ? leafy : matte, list.length);
    list.forEach((m, i) => o.setMatrixAt(i, m));
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
  });
  {
    const petals: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 14, 1, false, 0.3, 5.9), "#4f9250")];
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 7; k++)
        petals.push(paint(new THREE.SphereGeometry(0.075, 7, 5).scale(0.42, 1, 0.24).translate(0, 0.07, 0).rotateX(r ? 0.35 : 0.95).rotateY((k / 7) * 6.283 + r * 0.4).translate(0.04, 0.02, 0), r ? "#f27aa9" : "#dc3d82"));
    const g = mergeGeometries(petals)!;
    const list: THREE.Matrix4[] = [];
    for (let i = 0; i < 9000 && list.length < 90; i++) {
      const z = (rand() - 0.5) * 34, x = (rand() - 0.5) * 42;
      const h = height(x, z);
      if (h > -0.12 || h < -0.75 || noise(x * 0.4 + 30, z * 0.4) < 0.52) continue;
      const s = 0.75 + rand() * 0.8;
      list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6, 0)), new THREE.Vector3(s, s, s)));
    }
    const o = new THREE.InstancedMesh(g, matte, list.length);
    list.forEach((m, i) => o.setMatrixAt(i, m));
    scene.add(o);
  }

  /* Country boats that go round the island */
  const boats = [["#6d4a35", "#d9b26a"], ["#5a3b2c", "#c9a06a"], ["#7a5239", "#d9b26a"]].map(([a, b], i) => {
    const o = mesh(boatGeometry(2.3, 0.62, a!, b!), leafy, false);
    return { o, a: i * 2.2 + 0.7, s: 0.022 + i * 0.004, r: 1.12 + i * 0.05 };
  });

  /* Lamps for the night */
  const lamps = [[-6.2, 2.4, 1], [6.4, 1.6, 1], [11.4, 3.6, 5], [-13, -3.4, -3.4], [4.4, 3, 8.6], [-5, 2.4, -7]].map(([x, y, z]) => {
    const l = new THREE.PointLight("#ffb65c", 0, 8, 1.6);
    l.position.set(x!, y!, z!);
    scene.add(l);
    return l;
  });

  /* ---------- camera ---------- */

  const home = () => ({ x: 0.4, y: 0, z: 0.6, dist: 0, az: 0.3, el: 0.68 });
  const now = home();
  const goal = home();
  let picked: number | null = null;
  let w = 1, h = 1, shift = 0, drop = 0, shiftNow = 0, dropNow = 0;

  let quality = 1, slow = 0;
  /** Draws fewer pixels when a device can't keep up. */
  function pace(gap: number) {
    if (still || gap > 200) return;
    slow = gap > 30 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && quality > 0.5) { quality -= 0.2; slow = 0; resize(); }
  }

  function resize() {
    const r = canvas.parentElement!.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.6 : 1.75) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    place();
    if (first) { Object.assign(now, goal); shiftNow = shift; dropNow = drop; }
    dirty = true;
  }
  /** Leaves room for the text: beside it on wide screens, above it on phones. */
  function place() {
    const wide = w >= 900;
    if (picked === null) {
      const need = wide ? 45 : 40;
      const fit = Math.tan((camera.fov * Math.PI) / 360) * 2;
      goal.dist = Math.max(need / (fit * camera.aspect * (wide ? 0.66 : 1)), 27 / fit / (wide ? 1 : 0.62));
      shift = wide ? 0.175 : 0;
      drop = wide ? 0.03 : 0.13;
    } else {
      const p = places[picked]!;
      goal.dist = p.dist * (wide ? 1.12 : Math.max(1.3, 1.05 / camera.aspect));
      shift = wide ? 0.19 : 0;
      drop = wide ? 0.02 : -0.14;
    }
  }

  let first = true, dirty = true, running = true, frame = 0, last = 0, clock = 0, shadowAt = 0;
  let nightGoal = night ? 1 : 0, nightNow = nightGoal;
  const pointer = new THREE.Vector2(0, 0);
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(), mm = new THREE.Matrix4(), col = new THREE.Color();
  const parcelColors = ["#f4f1ea", "#d9b26a", "#e98aa9"];

  function light() {
    const n = nightNow;
    sun.color.set("#fff0d2").lerp(col.set("#8fb0ff"), n);
    sun.intensity = lerp(3.5, 0.8, n);
    sky.intensity = lerp(0.62, 0.34, n);
    sky.color.set("#d9f1ff").lerp(col.set("#48639c"), n);
    scene.environmentIntensity = lerp(0.42, 0.14, n);
    renderer.toneMappingExposure = lerp(0.86, 1.1, n);
    glass.emissiveIntensity = n * 2.4;
    glass.color.set("#ffffff");
    lamps.forEach((l) => (l.intensity = n * 15));
    water.uniforms.night!.value = n;
  }

  function animate(t: number) {
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      const y = 0.55 + 0.3 * Math.sin(a * 5 + t * 2.2) + 0.14 * Math.sin(a * 11 - t * 3.1);
      v.set(ex + Math.cos(a) * 2.42, GROUND + 0.13, ez + Math.sin(a) * 2.42);
      q.setFromAxisAngle(one.set(0, 1, 0), -a);
      eegPosts.setMatrixAt(i, mm.compose(v, q, one.set(1, Math.max(0.16, y), 1)));
    }
    eegPosts.instanceMatrix.needsUpdate = true;

    const hop = (t * 0.6) % (sensors.length + 0.6);
    const i = Math.min(sensors.length - 2, Math.floor(hop)), f = Math.min(1, hop - i);
    pulse.visible = hop < sensors.length - 1;
    pulse.position.lerpVectors(sensors[i]!, sensors[i + 1]!, f);
    pulse.position.y += Math.sin(f * Math.PI) * 0.8;
    ring.position.copy(sensors[hop < sensors.length - 1 ? i : sensors.length - 1]!);
    const rs = (hop % 1) * 1.3 + 0.1;
    ring.scale.setScalar(rs);
    (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - rs / 1.4);

    spin.forEach((o) => (o.rotation.y = t * 0.5));
    for (let k = 0; k < 9; k++) {
      const s = ((t * 0.09 + k / 9) % 1) * 3 - 1.9;
      mm.makeTranslation(s, 0.82, 0.8).premultiply(beltAt);
      parcels.setMatrixAt(k, mm);
      // Before the machine they are mixed, after it they are clean.
      parcels.setColorAt(k, col.set(s < 0.1 ? parcelColors[k % 3]! : "#4b9a4a"));
    }
    parcels.instanceMatrix.needsUpdate = true;
    if (parcels.instanceColor) parcels.instanceColor.needsUpdate = true;

    rescue.position.y = 0.13 + Math.sin(t * 1.3) * 0.035;
    rescue.rotation.z = Math.sin(t * 0.9) * 0.03;
    beacon.position.set(rescue.position.x, rescue.position.y + 0.5, rescue.position.z);
    beacon.scale.setScalar(0.8 + 0.4 * Math.max(0, Math.sin(t * 4)));
    sos.position.set(rescue.position.x, 0.06, rescue.position.z);
    const ss = (t * 0.45) % 1;
    sos.scale.setScalar(0.4 + ss * 2.4);
    (sos.material as THREE.MeshBasicMaterial).opacity = 1 - ss;

    for (const b of boats) {
      const a = b.a + t * b.s;
      b.o.position.set(Math.cos(a) * 17.6 * b.r, 0.12 + Math.sin(t + b.a) * 0.03, Math.sin(a) * 14.6 * b.r);
      b.o.rotation.set(Math.sin(t * 0.8 + b.a) * 0.04, -a + Math.PI / 2, 0);
    }
    water.uniforms.time!.value = t;
  }

  function draw(ms: number) {
    frame = requestAnimationFrame(draw);
    if (!running && !first) return;
    if (!first) pace(ms - last);
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
    last = ms;
    if (still && !dirty && !first) return;
    clock += still ? 0 : dt;
    const k = first || still ? 1 : 1 - Math.exp(-dt * 3.4);
    (Object.keys(goal) as (keyof typeof goal)[]).forEach((key) => (now[key] = lerp(now[key], goal[key], k)));
    shiftNow = lerp(shiftNow, shift, k);
    dropNow = lerp(dropNow, drop, k);
    if (Math.abs(nightNow - nightGoal) > 0.002 || first) {
      nightNow = first || still ? nightGoal : lerp(nightNow, nightGoal, 1 - Math.exp(-dt * 4));
      light();
    }
    animate(clock + 2);

    const sway = still || dragging ? 0 : Math.sin(clock * 0.16) * 0.09;
    const az = now.az + sway;
    camera.position.set(
      now.x + Math.sin(az) * Math.cos(now.el) * now.dist,
      now.y + Math.sin(now.el) * now.dist,
      now.z + Math.cos(az) * Math.cos(now.el) * now.dist,
    );
    camera.lookAt(now.x, now.y, now.z);
    camera.setViewOffset(w, h, -shiftNow * w, -dropNow * h, w, h);
    camera.updateMatrixWorld();

    // The eye turns to the pointer.
    v.set(pointer.x * 9, 3 - pointer.y * 5, 13).applyAxisAngle(one.set(0, 1, 0), az).add(eye.position);
    mm.lookAt(v, eye.position, one.set(0, 1, 0));
    q.setFromRotationMatrix(mm);
    eye.quaternion.slerp(q, first || still ? 1 : 1 - Math.exp(-dt * 6));

    if (first || ms - shadowAt > 120) { renderer.shadowMap.needsUpdate = true; shadowAt = ms; }
    renderer.render(scene, camera);

    pins.forEach((el, i) => {
      if (!el) return;
      const p = places[i]!;
      v.set(p.at[0], GROUND + p.pin, p.at[1]).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    });
    if (first) { first = false; canvas.dataset.ready = "true"; canvas.dispatchEvent(new Event("ready")); }
    dirty = false;
  }

  /* ---------- hands ---------- */

  let dragging = false, moved = 0, lastX = 0;
  const ray = new THREE.Raycaster();
  const hits = places.map((p, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(p.id === "paddy" ? 3 : 1.9, 8, 6));
    s.position.set(p.at[0], GROUND + 1, p.at[1]);
    s.userData.index = i;
    s.updateMatrixWorld();
    return s;
  });
  const local = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  };
  const hit = (e: PointerEvent) => {
    ray.setFromCamera(local(e), camera);
    return ray.intersectObjects(hits, false)[0]?.object.userData.index as number | undefined;
  };
  const down = (e: PointerEvent) => { dragging = true; moved = 0; lastX = e.clientX; };
  const move = (e: PointerEvent) => {
    const p = local(e);
    pointer.set(p.x, -p.y);
    if (dragging) {
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      moved += Math.abs(dx);
      goal.az -= dx * 0.006;
      dirty = true;
    } else if (e.pointerType === "mouse" && e.target === canvas) canvas.style.cursor = hit(e) === undefined ? "grab" : "pointer";
  };
  const up = (e: PointerEvent) => {
    if (dragging && moved < 6 && e.type === "pointerup" && e.target === canvas) {
      const i = hit(e);
      if (i !== undefined) onPick(i);
    }
    dragging = false;
  };
  canvas.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement!);
  light();
  resize();
  frame = requestAnimationFrame(draw);

  return {
    focus(i) {
      picked = i;
      if (i === null) Object.assign(goal, home());
      else {
        const p = places[i]!;
        Object.assign(goal, { x: p.at[0], y: GROUND + 1.1, z: p.at[1], az: p.az, el: 0.42 });
      }
      place();
      dirty = true;
    },
    setNight(n) { nightGoal = n ? 1 : 0; dirty = true; if (still) { nightNow = nightGoal + 0.01; } },
    setRunning(r) { running = r; },
    dispose() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      env.dispose(); pmrem.dispose(); depthTex.dispose();
      renderer.dispose();
    },
  };
}
