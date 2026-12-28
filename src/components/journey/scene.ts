import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Water } from "three/examples/jsm/objects/Water.js";
import { FontLoader, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { stops } from "@/content/journey";
import digits from "./digits.json";
import { GROUND, Kit, boatGeometry, crown, hash, lerp, noise, paint, palmGeometry, rng, smooth, treeGeometry } from "./kit";

export interface Journey {
  /** 0 is the first stop, 1 the second, and so on. */
  setProgress: (u: number) => void;
  setRunning: (running: boolean) => void;
  dispose: () => void;
}

/* ---------- the river ---------- */

const GAP = 26;
const LAST = stops.length - 1;
const SEA = -(LAST - 0.75) * GAP;
const riverX = (z: number) => Math.sin(z * 0.043) * 5 + Math.sin(z * 0.017 + 1) * 4;
const halfWidth = (z: number) => 4.6 + Math.sin(z * 0.11) * 0.5 + smooth(SEA + 22, SEA - 14, z) * 90;

interface Spot { x: number; z: number; side: number }
const spots: Spot[] = stops.map((s, i) => {
  const z = -i * GAP - 8;
  return { x: riverX(z) + s.side * 12, z, side: s.side };
});
const real = spots.slice(1, LAST);

function height(x: number, z: number) {
  const d = Math.abs(x - riverX(z)) - halfWidth(z);
  const bank = smooth(-0.5, 2.6, d);
  const hill = smooth(12, 42, d) * (2.5 + noise(x * 0.07, z * 0.07) * 9);
  let h = lerp(-1.6, GROUND, bank) + bank * ((noise(x * 0.25, z * 0.25) - 0.45) * 0.8 + hill);
  for (const p of real) {
    const r = Math.hypot(x - p.x, z - p.z);
    if (r < 12) h = lerp(lerp(-1.6, GROUND, bank), h, smooth(7, 12, r));
  }
  return h;
}

/* ---------- the day: one entry for each stop, from dawn to the next dawn ---------- */

interface Hour { top: string; low: string; sun: string; power: number; fill: number; from: [number, number, number]; night: number; water: string; ground: string }
const day: Hour[] = [
  { top: "#7fb4d6", low: "#ffd9c2", sun: "#ffc79a", power: 2.4, fill: 0.9, from: [-0.5, 0.34, -0.75], night: 0, water: "#4a9aa0", ground: "#8a9a6a" },
  { top: "#5fadde", low: "#ffe9cf", sun: "#ffe0b0", power: 3.1, fill: 0.8, from: [-0.7, 0.55, 0.35], night: 0, water: "#2f9aa0", ground: "#7d8f5a" },
  { top: "#4aa3e0", low: "#dff1f5", sun: "#fff0d4", power: 3.4, fill: 0.75, from: [0.6, 0.8, 0.5], night: 0, water: "#249ba6", ground: "#7d8f5a" },
  { top: "#3f9be0", low: "#d9f0f6", sun: "#fff6e2", power: 3.6, fill: 0.75, from: [-0.5, 1, 0.55], night: 0, water: "#229fac", ground: "#7d8f5a" },
  { top: "#4a9fdd", low: "#e3f0e8", sun: "#fff0d0", power: 3.5, fill: 0.72, from: [0.6, 0.85, 0.5], night: 0, water: "#249ba6", ground: "#7d8f5a" },
  { top: "#5aa2d2", low: "#f6ecd2", sun: "#ffe5b4", power: 3.4, fill: 0.7, from: [-0.65, 0.62, 0.5], night: 0, water: "#2f949c", ground: "#80895a" },
  { top: "#6f9fc4", low: "#ffdca6", sun: "#ffcf86", power: 3.5, fill: 0.62, from: [0.75, 0.42, 0.4], night: 0, water: "#4a8f90", ground: "#8a8250" },
  { top: "#6c86b5", low: "#ffb98a", sun: "#ffa765", power: 3.3, fill: 0.6, from: [-0.8, 0.3, 0.3], night: 0.12, water: "#5a7f92", ground: "#8a6f58" },
  { top: "#4a548f", low: "#f58f86", sun: "#ff8a66", power: 2.5, fill: 0.62, from: [0.8, 0.24, 0.25], night: 0.5, water: "#3d4a72", ground: "#6b5366" },
  { top: "#141c48", low: "#5a4a86", sun: "#93a5ff", power: 1.0, fill: 0.55, from: [-0.5, 0.7, 0.45], night: 1, water: "#1a2450", ground: "#33335a" },
  { top: "#070d2b", low: "#22306a", sun: "#9db4ff", power: 0.95, fill: 0.5, from: [0.45, 0.8, 0.45], night: 1, water: "#0e1a40", ground: "#20284e" },
  { top: "#5f9fd4", low: "#ffd0a0", sun: "#ffbf85", power: 2.8, fill: 0.95, from: [0.16, 0.13, -1], night: 0, water: "#3a7f8a", ground: "#8a9a6a" },
];

function rippleTexture() {
  const N = 256, h = new Float32Array(N * N), data = new Uint8Array(N * N * 4), r = rng(4);
  const waves = Array.from({ length: 34 }, (_, i) => {
    const f = 2 + Math.floor((i / 34) * 20), a = r() * Math.PI * 2;
    return [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.3, 1 / (f + 2)] as const;
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    for (const [a, b, p, k] of waves) h[y * N + x]! += Math.sin(((a * x + b * y) / N) * Math.PI * 2 + p) * k;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const dx = h[y * N + ((x + 1) % N)]! - h[i]!, dy = h[((y + 1) % N) * N + x]! - h[i]!;
    const l = Math.hypot(dx * 5, dy * 5, 1);
    data.set([((-dx * 5) / l) * 127 + 128, ((-dy * 5) / l) * 127 + 128, (1 / l) * 127 + 128, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** A flat picture drawn in code: signs, the blackboard, office windows. */
function board(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function paperBoat() {
  // A folded paper boat: two leaning sides, a raised middle and pointed ends.
  const v = {
    bow: [1.25, 0.62, 0], stern: [-1.25, 0.62, 0], keelF: [0.62, -0.12, 0], keelB: [-0.62, -0.12, 0],
    l: [0, 0.4, 0.5], r: [0, 0.4, -0.5], top: [0, 1.15, 0], tl: [0.42, 0.36, 0.2], tr: [0.42, 0.36, -0.2], bl: [-0.42, 0.36, 0.2], br: [-0.42, 0.36, -0.2],
  } as const;
  const faces = [
    ["bow", "l", "keelF"], ["l", "keelB", "keelF"], ["stern", "keelB", "l"],
    ["bow", "keelF", "r"], ["r", "keelF", "keelB"], ["stern", "r", "keelB"],
    ["top", "bl", "tl"], ["top", "tr", "br"], ["top", "tl", "tr"], ["top", "br", "bl"],
  ] as const;
  const pos: number[] = [];
  faces.forEach((f) => f.forEach((k) => pos.push(...v[k])));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, "#ffffff");
}

/** A small standing person. */
function person(kit: Kit, x: number, z: number, shirt: string, legs: string, tall = 1, y = 0) {
  const h = tall;
  kit.put(new THREE.CapsuleGeometry(0.075 * h, 0.34 * h, 4, 8), legs, x - 0.07 * h, y + 0.24 * h, z);
  kit.put(new THREE.CapsuleGeometry(0.075 * h, 0.34 * h, 4, 8), legs, x + 0.07 * h, y + 0.24 * h, z);
  kit.put(new THREE.CapsuleGeometry(0.155 * h, 0.3 * h, 5, 12), shirt, x, y + 0.72 * h, z);
  kit.put(new THREE.CapsuleGeometry(0.05 * h, 0.32 * h, 4, 8), shirt, x - 0.2 * h, y + 0.7 * h, z, 0, 0, -0.18);
  kit.put(new THREE.CapsuleGeometry(0.05 * h, 0.32 * h, 4, 8), shirt, x + 0.2 * h, y + 0.7 * h, z, 0, 0, 0.18);
  kit.put(new THREE.SphereGeometry(0.135 * h, 16, 12), "#9a6644", x, y + 1.16 * h, z);
  kit.put(new THREE.SphereGeometry(0.145 * h, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), "#17110f", x, y + 1.185 * h, z - 0.015, -0.25);
}

export function createJourney(canvas: HTMLCanvasElement, still: boolean): Journey {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  const fog = new THREE.Fog("#ffffff", 24, 98);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 420);
  const rand = rng(23);

  const sun = new THREE.DirectionalLight("#ffffff", 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  const fill = new THREE.HemisphereLight("#ffffff", "#7d8f5a", 0.8);
  scene.add(sun, sun.target, fill);

  /* Sky */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, night: { value: 0 }, time: { value: 0 } },
    vertexShader: "varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }",
    fragmentShader: `varying vec3 d; uniform vec3 top, low, glow, sunDir; uniform float night, time;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float f(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*8.7)*.08; }
      void main(){
        vec3 v = normalize(d); float y = max(v.y,0.);
        vec3 c = mix(low, top, pow(smoothstep(0.,.62,y),.75));
        float s = max(dot(v,sunDir),0.);
        c += glow*(pow(s,7.)*.22+pow(s,60.)*.35)*(1.-night*.75);
        c = mix(c, mix(vec3(1.,.95,.82),vec3(.94,.96,1.),night), smoothstep(.99885,.99925,s));
        vec2 q = v.xz/(y+.22);
        float cl = smoothstep(.5,.8,f(q*1.5+time*.006))*smoothstep(.02,.22,y);
        c = mix(c, mix(low,vec3(1.),.6)*(1.-night*.72), cl*.62);
        vec2 g = v.xz/(1.+y)*95.; vec2 id = floor(g);
        float st = step(.965,h(id))*smoothstep(.35,.0,length(fract(g)-.5))*(.6+.4*sin(time*2.+h(id+4.)*40.));
        c += st*night*smoothstep(.04,.3,y)*(1.-cl);
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), skyMat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);

  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, envMapIntensity: 0.35 });
  const leafy = matte.clone();
  leafy.side = THREE.DoubleSide;
  const shiny = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.6, envMapIntensity: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2, envMapIntensity: 1, emissive: "#ffb347", emissiveIntensity: 0 });

  /* Land, in pieces so that only what is near is drawn. The mesh is finest at the river. */
  const Z0 = 34, Z1 = SEA - 26, ACROSS = 96, PIECE = GAP;
  const across = Array.from({ length: ACROSS + 1 }, (_, i) => { const t = (i / ACROSS) * 2 - 1; return Math.sign(t) * (Math.abs(t) * 17 + Math.pow(Math.abs(t), 3.4) * 62); });
  const grassA = new THREE.Color("#86ad4a"), grassB = new THREE.Color("#55883a"), sand = new THREE.Color("#dcc391"), bed = new THREE.Color("#6f8f7c"), c = new THREE.Color();
  for (let z0 = Z0; z0 > Z1; z0 -= PIECE) {
    const rows = 48, pos: number[] = [], col: number[] = [], index: number[] = [];
    for (let j = 0; j <= rows; j++) {
      const z = z0 - (j / rows) * PIECE;
      for (let i = 0; i <= ACROSS; i++) {
        const x = riverX(z) + across[i]!, h = height(x, z);
        pos.push(x, h, z);
        c.copy(grassA).lerp(grassB, smooth(0.25, 0.75, noise(x * 0.3, z * 0.3))).multiplyScalar(0.9 + hash(x * 3, z * 3) * 0.18);
        c.lerp(sand, 1 - smooth(0.25, 0.75, h)).lerp(bed, 1 - smooth(-0.7, 0, h));
        col.push(c.r, c.g, c.b);
        if (i < ACROSS && j < rows) { const a = j * (ACROSS + 1) + i, b = a + ACROSS + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, matte);
    m.receiveShadow = true;
    scene.add(m);
  }

  /* Water: mirrors the scene, and knows where the banks are so it can draw shallows and foam. */
  const DX = 128, DZ = 1024, WX = 60, WZ = 340, half = new Uint16Array(DX * DZ);
  for (let j = 0; j < DZ; j++) for (let i = 0; i < DX; i++) half[j * DX + i] = THREE.DataUtils.toHalfFloat(height(((i + 0.5) / DX - 0.5) * WX, 34 - ((j + 0.5) / DZ) * WZ));
  const banks = new THREE.DataTexture(half, DX, DZ, THREE.RedFormat, THREE.HalfFloatType);
  banks.minFilter = banks.magFilter = THREE.LinearFilter;
  banks.needsUpdate = true;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const ripples = rippleTexture();
  const water = new Water(new THREE.PlaneGeometry(420, 620), {
    textureWidth: small ? 384 : 768, textureHeight: small ? 384 : 768, waterNormals: ripples, sunColor: 0xffffff, waterColor: 0x24727a, distortionScale: 0.9, fog: true,
  });
  const wet = water.material;
  wet.uniforms.banks = { value: banks };
  wet.uniforms.size!.value = 4.6;
  wet.fragmentShader = wet.fragmentShader
    .replace("uniform float alpha;", "uniform float alpha; uniform sampler2D banks;")
    .replace("float rf0 = 0.3;", "float rf0 = 0.1;")
    .replace("vec3 outgoingLight = albedo;", `
      vec2 bk = vec2(worldPosition.x/${WX.toFixed(1)}+.5, (34.-worldPosition.z)/${WZ.toFixed(1)});
      float ground = (bk.x>0.&&bk.x<1.&&bk.y>0.&&bk.y<1.) ? texture2D(banks,bk).r : -1.6;
      vec3 outgoingLight = mix(albedo + waterColor*.22, albedo*.55 + waterColor*.8 + vec3(.05,.07,.045), smoothstep(-1.1,-.05,ground)*.75);
      float edge = -ground + noise.x*.12;
      float foam = smoothstep(.14,.02,edge) + .55*smoothstep(.05,.0,abs(edge-.32-.09*sin(time*1.4+worldPosition.z*.3)));
      outgoingLight = mix(outgoingLight, sunColor*.55+.35, clamp(foam,0.,1.)*.6);`);
  water.rotation.x = -Math.PI / 2;
  water.position.z = -130;
  scene.add(water);

  const kit = new Kit();
  const lamps: THREE.PointLight[] = [], offices: THREE.Mesh[] = [], years: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>[] = [];
  let cityMat!: THREE.MeshStandardMaterial;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    scene.add(o);
    return o;
  };
  const BRICK = "#b4583c", BRICK_DARK = "#96452f", STONE = "#d9d2c2", WOOD = "#8b6242", INK = "#17423f";
  const spot = (id: string) => spots[stops.findIndex((s) => s.id === id)]!;
  const lamp = (x: number, y: number, z: number, power = 26, reach = 15) => {
    const l = new THREE.PointLight("#ffb65c", 0, reach, 1.7);
    l.position.set(x, y, z);
    l.userData.power = power;
    scene.add(l);
    lamps.push(l);
  };
  const sign = (w: number, h: number, tex: THREE.Texture, x: number, y: number, z: number, glow = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: glow, roughness: 0.7 }));
    m.applyMatrix4(kit.base.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)));
    scene.add(m);
    return m;
  };

  /* School: a long yellow building, the flag, children in uniform */
  let flag: THREE.Mesh;
  {
    const p = spot("school");
    kit.at(p.x, p.z, -p.side * 0.42, GROUND, 1.25);
    kit.box(9, 0.2, 3.6, STONE).box(8.4, 3.6, 2.3, "#f0c65a", 0, 0.2, -0.4).box(8.9, 0.18, 3.3, "#fbf3e0", 0, 1.95, 0).box(8.9, 0.22, 3.4, "#b5432f", 0, 3.8, 0);
    for (let i = 0; i < 9; i++) kit.box(0.16, 3.6, 0.16, "#fbf3e0", -4.1 + i * 1.025, 0.2, 1.45);
    for (let i = 0; i < 8; i++) for (const y of [1.15, 2.95]) {
      if (i === 3 && y < 2) kit.box(0.7, 1.4, 0.06, "#2f7f86", -3.6 + i * 1.03, 0.2, 0.77);
      else kit.window(0.55, 0.7, -3.6 + i * 1.03, y, 0.77);
    }
    for (const y of [0.55, 2.4]) kit.box(8.3, 0.05, 0.05, "#b5432f", 0, y, 1.5);
    kit.tube(0.05, 0.06, 5, "#e8e8e8", -3.1, 0, 3.4, 10).tube(0.3, 0.4, 0.3, STONE, -3.1, 0, 3.4, 20);
    const cloth = new THREE.PlaneGeometry(1.7, 1.02, 22, 8).translate(0.86, 0, 0);
    flag = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, map: board(340, 204, (g) => {
      g.fillStyle = "#006a4e"; g.fillRect(0, 0, 340, 204); g.fillStyle = "#f42a41"; g.beginPath(); g.arc(153, 102, 68, 0, 7); g.fill();
    }) }));
    flag.applyMatrix4(kit.base.clone().multiply(new THREE.Matrix4().makeTranslation(-3.05, 4.4, 3.4)));
    flag.castShadow = true;
    scene.add(flag);
    [[-1.6, 3.2], [-0.9, 3.6], [0.4, 3.1], [1.5, 3.7], [2.2, 3.2], [3.4, 3.5]].forEach(([x, z], i) => person(kit, x!, z!, "#f7f7f5", i % 2 ? "#23406e" : "#23406e", 0.72 + (i % 3) * 0.05));
  }

  /* College: white columns and a wide staircase */
  {
    const p = spot("college");
    kit.at(p.x, p.z, -p.side * 0.42, GROUND, 1.3);
    kit.box(8.6, 0.5, 3.6, STONE).box(8, 3, 2.6, "#f4f0e6", 0, 0.5, -0.3).box(8.4, 0.2, 3, "#ffffff", 0, 3.5, -0.3);
    kit.box(3.5, 3.4, 0.9, "#f4f0e6", 0, 0.5, 1).gable(4.2, 1.1, 1.3, "#ffffff", 3.95, 0, 1.2).box(4.2, 0.16, 1.3, "#ffffff", 0, 3.85, 1.2);
    for (let i = 0; i < 5; i++) kit.tube(0.15, 0.17, 3.3, "#ffffff", -1.6 + i * 0.8, 0.5, 1.72, 18);
    for (let i = 0; i < 4; i++) kit.box(4.2 + i * 0.3, 0.125, 0.4, STONE, 0, 0.375 - i * 0.125, 2 + i * 0.36);
    kit.box(0.7, 1.6, 0.06, "#7a2e22", 0, 0.5, 1.47);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (const y of [1.3, 2.65]) kit.window(0.7, 0.8, s * (2.35 + i * 1.05), y, 1.01);
    [[-2.6, 3.2], [-2.1, 3.5], [2.4, 3.1], [3.2, 3.6]].forEach(([x, z], i) => person(kit, x!, z!, "#ffffff", i % 2 ? "#1d1d25" : "#3c3f4a", 0.9));
  }

  /* University: brick blocks, glass, a bridge between them */
  {
    const p = spot("university");
    kit.at(p.x + 1, p.z - 1, -p.side * 0.4, GROUND, 1.4);
    kit.box(10, 0.18, 5, STONE);
    for (const [x, w, h, d] of [[-3.1, 3, 5.4, 2.8], [3.1, 3.2, 4.4, 3]] as const) {
      kit.box(w, h, d, BRICK, x, 0.18, -0.4).box(w + 0.16, 0.14, d + 0.16, "#f1ece0", x, h + 0.18, -0.4);
      for (let y = 0.8; y < h - 0.3; y += 0.95) {
        kit.box(w + 0.05, 0.08, d + 0.05, "#f1ece0", x, y + 0.45, -0.4);
        for (let k = 0; k < 4; k++) kit.window(0.42, 0.5, x - w / 2 + 0.42 + k * ((w - 0.84) / 3), y + 0.12, d / 2 - 0.38);
      }
    }
    kit.box(3.2, 3.1, 1.8, "#e9e4d6", 0, 0.18, -0.9);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) kit.window(0.42, 0.62, -1.3 + i * 0.52, 0.65 + j * 0.76, 0.02);
    kit.put(new THREE.TorusGeometry(0.95, 0.1, 10, 40), "#f1ece0", 3.1, 3.4, 1.12).put(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 40), "#6f99a3", 3.1, 3.4, 1.1, Math.PI / 2, 0, 0, true);
    sign(2.5, 0.62, board(500, 124, (g) => { g.fillStyle = "#f1ece0"; g.fillRect(0, 0, 500, 124); g.fillStyle = "#b4421f"; g.font = "800 100px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("U I U", 250, 68); }), 0, 3.65, 0.05);
    [[-1.4, 2.4, "#c4246a"], [-0.8, 2.9, "#2f7f86"], [0.9, 2.5, "#f2b84b"], [1.6, 3, "#4a68a8"], [2.6, 2.6, "#e9e4d6"]].forEach(([x, z, s]) => person(kit, x as number, z as number, s as string, "#2c3445", 0.82));
  }

  /* First builds: market, care home, flood shelter */
  {
    const p = spot("building");
    const stripes = ["#d02c72", "#2f7f86", "#f2a91e"];
    [[3.2, 5.2, 0.5], [4.4, 2.6, 0.7], [1.2, 6.3, 0.3]].forEach(([sx, sz, r], i) => {
      kit.at(p.x + sx!, p.z + sz!, r!, GROUND, 1.45);
      for (const x of [-0.62, 0.62]) for (const z of [-0.42, 0.42]) kit.box(0.05, z > 0 ? 1.0 : 1.3, 0.05, WOOD, x, 0, z);
      for (let k = 0; k < 7; k++) kit.put(new THREE.BoxGeometry(0.205, 0.035, 1.16), k % 2 ? "#fff6e8" : stripes[i]!, -0.615 + k * 0.205, 1.2, 0.05, 0.3);
      kit.box(1.3, 0.42, 0.6, "#b98a58", 0, 0, 0.12);
      const crops = ["#e2542c", "#f2b632", "#6fae3c", "#8c3f7d"];
      for (let q = 0; q < 3; q++) for (let k = 0; k < 9; k++) kit.put(new THREE.IcosahedronGeometry(0.068, 1), crops[(q + i) % 4]!, -0.53 + q * 0.42 + (k % 3) * 0.11, 0.5 + (k === 4 ? 0.05 : 0), 0.03 + Math.floor(k / 3) * 0.12);
      person(kit, 0, -0.55, ["#4a68a8", "#c4246a", "#e9e4d6"][i]!, "#3c3f4a", 0.85);
    });
    kit.at(p.x - 2.4, p.z - 0.6, 0.45, GROUND, 1.55);
    kit.box(3.1, 0.16, 2.5, STONE).box(2.5, 1.65, 1.8, "#f3ead9", 0, 0.12, -0.1).gable(1.8, 0.85, 2.5, "#f3ead9", 1.77, 0, -0.1, Math.PI / 2).roof(2.35, 1.05, 2.85, BRICK, 1.66, 0, -0.1, Math.PI / 2);
    kit.box(2.6, 0.07, 0.72, BRICK, 0, 1.02, 1.08).box(0.4, 0.78, 0.05, "#22665f", 0, 0.16, 0.81);
    for (const x of [-1.15, -0.4, 0.4, 1.15]) kit.box(0.08, 0.9, 0.08, "#ffffff", x, 0.14, 1.34);
    for (const x of [-0.8, 0.8]) kit.window(0.42, 0.44, x, 0.66, 0.81);
    for (const x of [-0.8, 0, 0.8]) kit.window(0.36, 0.36, x, 1.42, 0.81);
    kit.at(p.x - 5.4, p.z + 3.4, 0, GROUND, 1.7).tube(0.09, 0.16, 1.4, "#6d4a35", 0, 0, 0, 9);
    for (const [x, y, z, r, k] of [[0, 1.95, 0, 0.72, "#d8452b"], [0.5, 1.55, 0.2, 0.46, "#e8722c"], [-0.5, 1.6, -0.1, 0.5, "#c93527"], [0.05, 1.5, 0.5, 0.42, "#ee9032"]] as const) kit.parts.push(crown(r, x * 9 + 4, k).translate(x, y, z).applyMatrix4(kit.base));
    kit.at(p.x + 3.6, p.z - 5.2, 0.5, GROUND - 0.2, 1.4);
    for (const x of [-1.15, 0, 1.15]) for (const z of [-0.7, 0.7]) kit.box(0.2, 1.3, 0.2, "#c3c7bf", x, 0, z);
    kit.box(2.9, 0.14, 2, "#c3c7bf", 0, 1.1).box(2.6, 1, 1.7, "#f1efe6", 0, 1.24).box(2.95, 0.14, 2.05, "#ee7431", 0, 2.24);
    for (const x of [-0.85, 0, 0.85]) kit.window(0.46, 0.42, x, 1.75, 0.86);
  }
  const rescueAt = new THREE.Vector3(riverX(-4 * GAP - 14) - 2.6, 0, -4 * GAP - 14);
  const rescue = add(boatGeometry(2.6, 0.9, "#ee5a24"), shiny);
  rescue.position.copy(rescueAt);
  rescue.rotation.y = 0.9;
  const beacon = add(new THREE.SphereGeometry(0.15, 14, 12), new THREE.MeshBasicMaterial({ color: "#ff3b2f" }), 0, 0, 0, false);

  /* Teaching: an open classroom with a blackboard */
  {
    const p = spot("teaching");
    kit.at(p.x - 0.6, p.z + 0.4, -p.side * 0.5, GROUND, 1.7);
    kit.box(5.8, 0.18, 4, BRICK).box(5.5, 0.05, 3.7, STONE, 0, 0.18);
    for (const x of [-2.6, 2.6]) for (const z of [-1.7, 1.7]) kit.box(0.16, 2.3, 0.16, WOOD, x, 0.2, z);
    kit.roof(4.7, 1.1, 6.4, "#a8583a", 2.35, 0, 0, Math.PI / 2);
    kit.box(3.3, 1.65, 0.1, WOOD, 0, 0.65, -1.45);
    sign(3.1, 1.45, board(930, 435, (g) => {
      g.fillStyle = "#1f4a3c"; g.fillRect(0, 0, 930, 435);
      g.fillStyle = "#f3f6ee"; g.font = "500 50px monospace";
      ["#include <stdio.h>", "int main() {", '  printf("Hello!");', "  return 0;", "}"].forEach((l, i) => g.fillText(l, 60, 90 + i * 72));
      g.fillStyle = "#ff9cc3"; g.fillRect(60, 252, 450, 5);
    }), 0, 1.48, -1.38, 0.25);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
      const x = -1.6 + k * 1.6, z = 0.1 + r * 1.1;
      kit.box(1.15, 0.06, 0.4, "#c79a62", x, 0.62, z).box(0.06, 0.42, 0.34, WOOD, x - 0.5, 0.2, z).box(0.06, 0.42, 0.34, WOOD, x + 0.5, 0.2, z);
      kit.box(0.34, 0.02, 0.24, "#cdd5da", x, 0.68, z).put(new THREE.BoxGeometry(0.34, 0.24, 0.02), "#7fd0dd", x, 0.8, z - 0.13, -0.25, 0, 0, true);
      person(kit, x, z + 0.42, ["#c4246a", "#f2b84b", "#4a68a8", "#2f7f86", "#e9e4d6", "#d8722c"][r * 3 + k]!, "#2c3445", 0.68, 0.12);
    }
    person(kit, 1.95, -0.95, "#66718c", "#2b2b35", 1, 0.2);
    const w = new THREE.Vector3(0, 2.1, 0).applyMatrix4(kit.base);
    lamp(w.x, w.y, w.z, 14);
  }

  /* Rice fields: flooded plots and sensors that pass a message on */
  const sensors: THREE.Vector3[] = [];
  {
    const p = spot("research");
    const field = new THREE.MeshStandardMaterial({ color: "#8fc0b4", roughness: 0.06, metalness: 0.25, envMapIntensity: 1 });
    kit.at(p.x, p.z + 0.5, 0.2, GROUND, 1.5);
    const shoots: THREE.Matrix4[] = [], turn = new THREE.Quaternion(), tilt = new THREE.Euler();
    kit.box(8.2, 0.1, 6.8, "#8f7048", 0, -0.02);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const x0 = (i - 1) * 2.6, z0 = (j - 1) * 2.15;
      const plot = add(new THREE.PlaneGeometry(2.4, 1.96).rotateX(-Math.PI / 2).translate(x0, 0.11, z0).applyMatrix4(kit.base), field, 0, 0, 0, false);
      plot.receiveShadow = true;
      for (let a = 0; a < 15; a++) for (let b = 0; b < 12; b++) {
        const s = (0.75 + rand() * 0.6) * 1.5;
        shoots.push(new THREE.Matrix4().compose(
          new THREE.Vector3(x0 - 1.1 + a * 0.156 + rand() * 0.05, 0.08, z0 - 0.88 + b * 0.158 + rand() * 0.05).applyMatrix4(kit.base),
          turn.setFromEuler(tilt.set((rand() - 0.5) * 0.3, rand() * 6, (rand() - 0.5) * 0.3)).clone(), new THREE.Vector3(s, s * (1 + ((i + j) % 3) * 0.2), s)));
      }
    }
    for (const z of [-3.3, -1.08, 1.08, 3.3]) kit.box(8.2, 0.2, 0.2, "#9c7c50", 0, 0, z);
    for (const x of [-3.95, -1.3, 1.3, 3.95]) kit.box(0.2, 0.2, 6.8, "#9c7c50", x, 0, 0);
    const blade = mergeGeometries([0, 1, 2, 3].map((k) => paint(new THREE.ConeGeometry(0.02, 0.4, 3).translate(0, 0.2, 0).rotateZ(0.3).rotateY(k * 1.6), k % 2 ? "#8dc44c" : "#c9c558")))!;
    const rice = new THREE.InstancedMesh(blade, matte, shoots.length);
    shoots.forEach((m, i) => rice.setMatrixAt(i, m));
    rice.receiveShadow = true;
    scene.add(rice);
    for (const [x, z] of [[-3.95, 1.08], [-1.3, -1.08], [1.3, 1.08], [3.95, -1.08]] as const) {
      kit.tube(0.04, 0.04, 1.3, "#e9e5da", x, 0.1, z, 8).box(0.3, 0.38, 0.22, "#f6f3ec", x, 1.05, z);
      kit.put(new THREE.BoxGeometry(0.56, 0.03, 0.4), "#1f3e63", x, 1.62, z, 0.5).tube(0.012, 0.012, 0.55, "#333", x + 0.1, 1.4, z, 5);
      sensors.push(new THREE.Vector3(x, 1.7, z).applyMatrix4(kit.base));
    }
    kit.box(1, 0.9, 0.9, "#cfd8d6", 3.3, 0, 4.1).roof(1.3, 0.4, 1.2, BRICK, 0.9, 3.3, 4.1);
    sensors.push(new THREE.Vector3(3.3, 1.5, 4.1).applyMatrix4(kit.base));
    for (const [x, z, s] of [[-2.4, 1.08, "#e9e4d6"], [0.2, 3.3, "#4a68a8"]] as const) {
      person(kit, x, z, s, "#7a5a3a", 0.85, 0.18);
      kit.put(new THREE.ConeGeometry(0.3, 0.17, 18), "#dcb870", x, 1.28, z);
    }
  }
  const pulse = add(new THREE.SphereGeometry(0.15, 12, 10), new THREE.MeshBasicMaterial({ color: "#ff4d97" }), 0, 0, 0, false);

  /* Thesis: a giant pair of headphones in a ring that moves like a brainwave */
  const wave = spot("thesis");
  const posts = new THREE.InstancedMesh(mergeGeometries([
    paint(new THREE.BoxGeometry(0.17, 1, 0.17).translate(0, 0.5, 0), "#f4f1ea"),
    paint(new THREE.BoxGeometry(0.19, 0.14, 0.19).translate(0, 0.95, 0), "#d02c72"),
  ])!, shiny, 56);
  posts.castShadow = true;
  posts.frustumCulled = false;
  scene.add(posts);
  {
    kit.at(wave.x, wave.z, 0, GROUND, 1.75);
    kit.tube(2.9, 3, 0.14, BRICK, 0, 0, 0, 64).tube(2.2, 2.2, 0.06, STONE, 0, 0.13, 0, 56).tube(0.95, 1.05, 0.28, BRICK_DARK, 0, 0.14, 0, 40);
    const ph = [
      paint(new THREE.TorusGeometry(0.92, 0.085, 14, 52, Math.PI).translate(0, 1.35, 0), INK),
      paint(new THREE.TorusGeometry(0.9, 0.12, 14, 32, Math.PI * 0.5).rotateZ(Math.PI * 0.25).translate(0, 1.36, 0), "#d02c72"),
    ];
    for (const s of [-1, 1]) ph.push(
      paint(new THREE.CylinderGeometry(0.46, 0.4, 0.2, 36).rotateZ((s * -Math.PI) / 2).translate(s * 0.98, 1.1, 0), INK),
      paint(new THREE.TorusGeometry(0.33, 0.13, 16, 36).rotateY(Math.PI / 2).translate(s * 0.82, 1.1, 0), "#f4f1ea"),
      paint(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 30).rotateZ(Math.PI / 2).translate(s * 1.09, 1.1, 0), "#f2a91e"),
      paint(new THREE.BoxGeometry(0.09, 0.5, 0.16).translate(s * 0.95, 1.4, 0), INK));
    const o = add(mergeGeometries(ph)!, shiny, wave.x, GROUND + 0.1, wave.z);
    o.scale.setScalar(2.5);
    o.rotation.y = -0.35;
  }

  /* BioTheraX: brick lab with a round window, and a turning helix */
  let helix: THREE.Mesh;
  {
    const p = spot("biotherax");
    kit.at(p.x - 1.6, p.z - 0.6, 0.42, GROUND, 2);
    kit.box(3.7, 0.12, 2.7, STONE).box(2.9, 2.1, 1.9, BRICK, 0, 0.1).box(1.2, 2.7, 1.5, BRICK_DARK, -1.1, 0.1, -0.1).box(3.05, 0.1, 2.05, STONE, 0, 2.2).box(1.32, 0.09, 1.62, STONE, -1.1, 2.8, -0.1);
    kit.put(new THREE.TorusGeometry(0.62, 0.07, 10, 48), STONE, 0.55, 1.18, 0.96).put(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 48), "#6f99a3", 0.55, 1.18, 0.94, Math.PI / 2, 0, 0, true);
    kit.box(0.05, 1.24, 0.06, STONE, 0.55, 0.56, 0.97).box(1.24, 0.05, 0.06, STONE, 0.55, 1.16, 0.97);
    kit.window(0.3, 1.5, -1.1, 1.5, 0.66).window(0.3, 0.9, -0.42, 1.2, 0.96);
    for (const z of [-0.45, 0.4]) kit.window(0.55, 0.8, 1.46, 1.2, z, Math.PI / 2);
    const h: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 30; i++) {
      const a = i * 0.4, y = 0.3 + i * 0.12, x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.52;
      h.push(paint(new THREE.SphereGeometry(0.105, 14, 10).translate(x, y, z), "#d02c72"), paint(new THREE.SphereGeometry(0.105, 14, 10).translate(-x, y, -z), "#f4f1ea"));
      if (i % 2 === 0) h.push(paint(new THREE.CylinderGeometry(0.03, 0.03, 1.04, 7).rotateZ(Math.PI / 2).rotateY(-a).translate(0, y, 0), "#f2a91e"));
    }
    helix = add(mergeGeometries(h)!, shiny, p.x + 4, GROUND + 0.2, p.z + 3.2);
    helix.scale.setScalar(1.6);
    kit.at(p.x + 4, p.z + 3.2).tube(1.1, 1.25, 0.35, STONE, 0, 0, 0, 40);
    lamp(p.x + 5.2, 3.4, p.z + 5.6, 30);
  }

  /* The city at night, and the office */
  {
    const p = spot("experience");
    const windows = board(256, 512, (g) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, 256, 512);
      const r = rng(8);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (r() < 0.62) { g.fillStyle = ["#ffcf7a", "#ffe3ad", "#ffb455", "#9fd8ff"][Math.floor(r() * 4)]!; g.globalAlpha = 0.55 + r() * 0.45; g.fillRect(x * 32 + 8, y * 32 + 7, 17, 19); }
    });
    windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
    const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: "#ffffff", emissiveMap: windows, emissiveIntensity: 0 });
    cityMat = lit;
    const blocks: THREE.BufferGeometry[] = [];
    const tones = ["#8d8f9c", "#a98f7d", "#7c8aa0", "#b5a48f", "#93828f"];
    const block = (x: number, z: number, w: number, h: number, d: number, tone: string, y = GROUND) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      const uv = g.attributes.uv!, n = g.attributes.normal!;
      const o = Math.floor(rand() * 8) / 8;
      for (let i = 0; i < uv.count; i++) {
        const wide = Math.abs(n.getX(i)) > 0.5 ? d : w;
        if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.002, 0.002);
        else uv.setXY(i, o + (uv.getX(i) * Math.max(2, Math.round(wide / 0.75))) / 8, o + (uv.getY(i) * Math.max(3, Math.round(h / 0.95))) / 16);
      }
      const keep = uv.clone();
      paint(g, tone);
      g.setAttribute("uv", keep);
      blocks.push(g.translate(x, y + h / 2, z));
    };
    for (let k = 0; k < 64; k++) {
      const s = k % 2 ? 1 : -1, z = p.z + 12 - Math.floor(k / 2) * 0.95 + rand();
      const off = 9.5 + rand() * 24, x = riverX(z) + s * off;
      if (Math.hypot(x - p.x, z - p.z) < 6.2 || (s === p.side && z > p.z && off < 17)) continue;
      block(x, z, 2 + rand() * 1.8, 4 + rand() * 6 + off * 0.3, 2 + rand() * 1.6, tones[k % 5]!, height(x, z) - 0.6);
    }
    block(p.x, p.z, 4.6, 8.8, 4, "#5f7196");
    block(p.x - 3.6, p.z + 1.2, 2.6, 5, 3, "#7486a8");
    add(mergeGeometries(blocks)!, lit);
    kit.at(p.x, p.z).box(5, 0.3, 4.4, "#e8ecf2", 0, 8.8).box(4.9, 1.7, 0.12, "#12395f", 0, 6.5, 2.04);
    offices.push(sign(4.6, 1.4, board(690, 210, (g) => { g.fillStyle = "#12395f"; g.fillRect(0, 0, 690, 210); g.fillStyle = "#fff"; g.font = "700 122px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("bdjobs.com", 345, 112); }), 0, 7.35, 2.12, 0.9));
    lamp(p.x - 3.5, 4, p.z + 6, 26, 20);
    lamp(riverX(p.z + 4) - 7.5, 4, p.z + 3, 24, 18);
  }

  /* App4Arc: four arches by the water, sky lanterns above */
  const lanterns = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.17, 0.46, 10), new THREE.MeshBasicMaterial({ color: "#ffb45e", fog: false }), 34);
  lanterns.frustumCulled = false;
  {
    const p = spot("app4arc");
    kit.at(p.x + 1, p.z + 1, 0.4, GROUND, 2.4);
    const g: THREE.BufferGeometry[] = [];
    ["#3f6fd8", "#f5ead0", "#ef86a8", "#d8412f"].forEach((tone, i) => {
      const r = 0.52 + i * 0.36, t = 0.155, s = new THREE.Shape();
      s.moveTo(-r - t, 0); s.lineTo(-r - t, 0.4); s.absarc(0, 0.4, r + t, Math.PI, 0, true); s.lineTo(r + t, 0); s.lineTo(r - t, 0); s.lineTo(r - t, 0.4); s.absarc(0, 0.4, r - t, 0, Math.PI, false); s.lineTo(-r + t, 0);
      g.push(paint(new THREE.ExtrudeGeometry(s, { depth: 0.62 - i * 0.05, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 40 }).translate(0, 0, -0.3).applyMatrix4(kit.base), tone));
    });
    add(mergeGeometries(g)!, shiny);
    kit.box(4.2, 0.08, 1.7, STONE, 0, 0, 0.05);
    lamp(p.x + 2.4, 2.6, p.z + 6, 60, 18);
    lamp(p.x + 1, 2.2, p.z + 1, 26, 10);
    scene.add(lanterns);
  }

  /* Years standing in the river */
  const font = new FontLoader().parse(digits as unknown as FontData);
  stops.forEach((s, i) => {
    if (!s.year) return;
    const g = new TextGeometry(s.year, { font, size: 1.75, depth: 0.42, curveSegments: 10, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 3 });
    g.computeBoundingBox();
    g.translate(-g.boundingBox!.max.x / 2, 0, 0);
    const z = spots[i]!.z + 3.4;
    const o = add(paint(g, "#fffaf0"), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.5, envMapIntensity: 0.7, emissive: "#ffd9a0", emissiveIntensity: 0 }), riverX(z) + s.side * 3.1, -0.18, z);
    o.rotation.y = -s.side * 0.3;
    o.userData.y = o.position.y;
    years.push(o as (typeof years)[number]);
  });

  /* Homes and jetties between the stops */
  for (let i = 0; i < 26; i++) {
    const z = 8 - i * 10.4, s = i % 2 ? 1 : -1, x = riverX(z) + s * (13 + rand() * 10);
    if (z < SEA + 14 || real.some((p) => Math.hypot(x - p.x, z - p.z) < 11) || Math.abs(z - spot("experience").z) < 18) continue;
    kit.at(x, z, -s * (0.6 + rand() * 0.8), height(x, z) - 0.05, 1.7);
    kit.box(1.15, 0.6, 0.8, "#e3cfa5").gable(0.8, 0.42, 1.15, "#e3cfa5", 0.6, 0, 0, Math.PI / 2).roof(1.15, 0.58, 1.4, i % 3 ? "#c9a06a" : "#b9c4c0", 0.52, 0, 0, Math.PI / 2);
    kit.box(0.24, 0.42, 0.04, WOOD, -0.2, 0, 0.41).window(0.2, 0.2, 0.28, 0.34, 0.41);
  }

  /* The landing where the journey starts */
  kit.at(riverX(4) + 4.6, 4, -0.15, 0.1);
  for (let i = 0; i < 9; i++) kit.box(0.5, 0.1, 1.5, "#a87f52", -1.6 + i * 0.56, 0.45);
  for (const x of [-1.6, 0.6, 2.6]) for (const z of [-0.65, 0.65]) kit.tube(0.08, 0.08, 1.9, WOOD, x, -0.9, z, 8);

  add(mergeGeometries(kit.parts)!, matte);
  add(mergeGeometries(kit.glow)!, glass, 0, 0, 0, false);

  /* Trees, reeds and lilies, in groups along the river so far ones are skipped */
  const kinds = [palmGeometry(), treeGeometry("#5f9a3f", 1), treeGeometry("#7bb04a", 11), treeGeometry("#3f7f45", 23)];
  const reed = mergeGeometries([0, 1, 2, 3, 4].map((k) => paint(new THREE.ConeGeometry(0.03, 0.9 + (k % 3) * 0.25, 3).translate(0, 0.45, 0).rotateZ(0.16 + (k % 2) * 0.16).rotateY(k * 1.27), k % 2 ? "#6f9f3e" : "#98b852")))!;
  const petals = [paint(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 14, 1, false, 0.3, 5.9), "#4f9250")];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) petals.push(paint(new THREE.SphereGeometry(0.075, 7, 5).scale(0.42, 1, 0.24).translate(0, 0.07, 0).rotateX(r ? 0.35 : 0.95).rotateY((k / 7) * 6.283 + r * 0.4).translate(0.04, 0.02, 0), r ? "#f27aa9" : "#dc3d82"));
  const lily = mergeGeometries(petals)!;
  const euler = new THREE.Euler(), quat = new THREE.Quaternion();
  const stand = (x: number, y: number, z: number, s: number, tall = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quat.setFromEuler(euler.set(0, rand() * 6.3, 0)).clone(), new THREE.Vector3(s, s * tall, s));
  const plant = (g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[], shadow: boolean) => {
    if (!list.length) return;
    const o = new THREE.InstancedMesh(g, m, list.length);
    list.forEach((x, i) => o.setMatrixAt(i, x));
    o.castShadow = shadow; o.receiveShadow = true;
    scene.add(o);
  };
  const cityZ = spot("experience").z;
  const open = (x: number, z: number) => {
    if (Math.abs(z - cityZ) < 17) return false;
    // The opening view stays wide, so the name sits on open sky.
    if (z > -14 && Math.abs(x - riverX(z)) < 25) return false;
    return real.every((p) => {
      const dx = (x - p.x) * p.side, dz = z - p.z;
      return Math.hypot(dx, dz) > 9 && !(dz > -2 && dz < 15 && dx < 2.5 && dx > -12);
    });
  };
  for (let z0 = 26; z0 > SEA + 4; z0 -= GAP) {
    const groups: THREE.Matrix4[][] = kinds.map(() => []), taken: [number, number][] = [], reeds: THREE.Matrix4[] = [], lilies: THREE.Matrix4[] = [];
    for (let i = 0; i < 900 && taken.length < 74; i++) {
      const z = z0 - rand() * GAP, s = rand() < 0.5 ? -1 : 1, off = halfWidth(z) + 4.6 + Math.pow(rand(), 1.5) * 38, x = riverX(z) + s * off;
      const near = off < 12;
      if (!open(x, z) || z < SEA + 8 || taken.some(([a, b]) => Math.hypot(a - x, b - z) < 1.9) || (near && rand() < 0.45)) continue;
      taken.push([x, z]);
      const k = rand() < (near ? 0.55 : 0.2) ? 0 : 1 + Math.floor(rand() * 3);
      groups[k]!.push(stand(x, height(x, z) - 0.06, z, (k ? 1.9 : 2.1) + rand() * 1.2, 0.9 + rand() * 0.3));
    }
    for (let i = 0; i < 420; i++) {
      const z = z0 - rand() * GAP, s = rand() < 0.5 ? -1 : 1, x = riverX(z) + s * (halfWidth(z) + 0.7 + rand() * rand() * 9), h = height(x, z);
      if (h < 0.02 || real.some((p) => Math.hypot(x - p.x, z - p.z) < 8) || Math.abs(z - cityZ) < 15) continue;
      reeds.push(stand(x, h - 0.05, z, 0.45 + rand() * 0.6));
    }
    for (let i = 0; i < 60; i++) {
      const z = z0 - rand() * GAP, s = rand() < 0.5 ? -1 : 1, x = riverX(z) + s * (halfWidth(z) - 0.2 - rand() * 1.3);
      if (noise(z * 0.3, s * 9) < 0.45 || height(x, z) > -0.1) continue;
      lilies.push(stand(x, 0.03, z, 1.5 + rand() * 1.3));
    }
    groups.forEach((g, k) => plant(kinds[k]!, k ? matte : leafy, g, true));
    plant(reed, matte, reeds, false);
    plant(lily, matte, lilies, false);
  }

  /* The traveller's boat grows: folded paper, then a country boat, then one with a sail */
  const boat = new THREE.Group();
  scene.add(boat);
  const me = new Kit();
  person(me, 0, 0, "#66718c", "#2b2b35", 1, 0);
  const meMesh = mergeGeometries(me.parts)!;
  const stage = [0, 1, 2].map(() => { const g = new THREE.Group(); boat.add(g); return g; });
  const inBoat = (parent: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const paper = inBoat(stage[0]!, paperBoat(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, flatShading: true }));
  paper.rotation.y = Math.PI / 2;
  paper.scale.setScalar(1.15);
  const wood = inBoat(stage[1]!, boatGeometry(4.2, 1.15, "#6d4a35", "#d9b26a"), leafy);
  wood.rotation.y = Math.PI / 2;
  inBoat(stage[1]!, meMesh, matte).position.set(0, 0.2, 1.3);
  const big = inBoat(stage[2]!, boatGeometry(5.6, 1.5, "#5a3426"), leafy);
  big.rotation.y = Math.PI / 2;
  inBoat(stage[2]!, meMesh, matte).position.set(0.15, 0.22, 1.7);
  {
    const s = new Kit();
    s.tube(0.055, 0.075, 4.3, WOOD, 0, 0.1, -0.3, 10).put(new THREE.CylinderGeometry(0.04, 0.04, 3.1, 8), WOOD, 0, 4.1, -0.28, 0, 0, Math.PI / 2);
    inBoat(stage[2]!, mergeGeometries(s.parts)!, matte);
    const cloth = new THREE.PlaneGeometry(2.9, 2.9, 14, 15), p = cloth.attributes.position!, bands = ["#d02c72", "#fff1dc", "#f2a91e", "#2f7f86", "#d8412f"];
    for (let i = 0; i < p.count; i++) p.setZ(i, -Math.cos((p.getX(i) / 2.9) * Math.PI) * Math.cos((p.getY(i) / 3.4) * Math.PI) * 0.55);
    cloth.computeVertexNormals();
    const sail = paint(cloth, "#ffffff"), sc = sail.attributes.color!, sp = sail.attributes.position!;
    for (let i = 0; i < sc.count; i += 3) {
      c.set(bands[Math.min(4, Math.floor(((sp.getY(i) + sp.getY(i + 1) + sp.getY(i + 2)) / 3 + 1.45) / 0.58))]!);
      for (let k = 0; k < 3; k++) sc.setXYZ(i + k, c.r, c.g, c.b);
    }
    inBoat(stage[2]!, sail, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.4 })).position.set(0, 2.58, -0.32);
  }
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), new THREE.MeshBasicMaterial({ color: "#ffd48a" }));
  lantern.position.set(-0.32, 0.86, 1.35);
  const lanternLight = new THREE.PointLight("#ffb65c", 0, 11, 1.6);
  lanternLight.position.set(0, 1.5, 2.2);
  boat.add(lantern, lanternLight);

  /* Other sails out at sea */
  const far = [[-16, -20], [13, -32], [-7, -46], [27, -24]].map(([x, dz], i) => {
    const g = new THREE.Group();
    const hull = inBoat(g, boatGeometry(4.2, 1.1, "#5a3426"), leafy);
    hull.rotation.y = 0.5 + i * 0.4;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute("position", new THREE.Float32BufferAttribute([-1.1, 0.7, 0, 1.2, 0.7, 0, -0.4, 4, 0], 3));
    tri.computeVertexNormals();
    inBoat(g, paint(tri, ["#d8412f", "#fff1dc", "#f2a91e", "#ef86a8"][i]!), leafy).rotation.y = 0.3;
    g.position.set(riverX(SEA) + x!, 0.12, -LAST * GAP + dz!);
    scene.add(g);
    return g;
  });

  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.2, 0.85, 0.22, 0.1, 0, 0, 0.2, 0, 0, -0.16, -0.85, 0.22, 0.1], 3));
  wing.computeVertexNormals();
  const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide }), 11);
  birds.frustumCulled = false;
  scene.add(birds);

  /* ---------- moving ---------- */

  let w = 1, h = 1, quality = 1, slow = 0, goal = 0, now = 0, first = true, dirty = true, running = true, frame = 0, last = 0, clock = 3, shadowAt = -1, shadowZ = 1e9;
  const v = new THREE.Vector3(), look = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), dir = new THREE.Vector3(), other = new THREE.Color(), dirB = new THREE.Vector3();
  const pointer = new THREE.Vector2(), pan = new THREE.Vector2();

  function resize() {
    w = Math.max(1, window.innerWidth); h = Math.max(1, canvas.clientHeight || window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.6) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 58 : 40;
    // On phones the text sits below, so the view moves up.
    if (camera.aspect < 0.8) { camera.setViewOffset(w, h, 0, h * 0.13, w, h); fog.near = 38; fog.far = 116; } else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    dirty = true;
  }

  const mix = (a: string, b: string, t: number, out: THREE.Color) => out.set(a).lerp(other.set(b), t);

  function draw(ms: number) {
    frame = requestAnimationFrame(draw);
    if (!running && !first) { last = ms; return; }
    const gap = ms - last;
    last = ms;
    if (still && !dirty) return;
    if (!still && !first && gap < 200) {
      slow = gap > 30 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && quality > 0.5) { quality -= 0.2; slow = 0; resize(); }
    }
    const dt = Math.min(0.05, gap / 1000 || 0.016);
    if (!still) clock += dt;
    now = first || still ? goal : lerp(now, goal, 1 - Math.exp(-dt * 3.2));
    const i = Math.min(LAST - 1, Math.floor(now)), f = now - i, e = smooth(0, 1, f), t = clock;

    /* the hour */
    const a = day[i]!, b = day[i + 1]!, night = lerp(a.night, b.night, e);
    mix(a.low, b.low, e, skyMat.uniforms.low!.value);
    mix(a.top, b.top, e, skyMat.uniforms.top!.value);
    mix(a.sun, b.sun, e, sun.color);
    skyMat.uniforms.glow!.value.copy(sun.color);
    skyMat.uniforms.night!.value = night;
    skyMat.uniforms.time!.value = t;
    dir.set(...a.from).normalize().lerp(dirB.set(...b.from).normalize(), e);
    dir.y = Math.max(dir.y, 0.12);
    dir.normalize();
    skyMat.uniforms.sunDir!.value.copy(dir);
    fog.color.copy(skyMat.uniforms.low!.value);
    sun.intensity = lerp(a.power, b.power, e);
    fill.intensity = lerp(a.fill, b.fill, e);
    fill.color.copy(skyMat.uniforms.top!.value).lerp(other.set("#ffffff"), 0.35);
    mix(a.ground, b.ground, e, fill.groundColor);
    scene.environmentIntensity = lerp(0.5, 0.2, night);
    glass.emissiveIntensity = night * 2.6;
    cityMat.emissiveIntensity = 0.12 + night * 1.5;
    offices.forEach((o) => ((o.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + night * 0.95));
    years.forEach((o) => {
      o.material.emissiveIntensity = night * 0.55;
      // A year sinks once the boat has passed it, so it never fills the front of the picture.
      const sunk = smooth(3, 8, o.position.z + now * GAP);
      o.position.y = o.userData.y - sunk * 2.6;
      o.visible = sunk < 1;
    });
    lanternLight.intensity = night * 16;
    lantern.visible = night > 0.2;
    mix(a.water, b.water, e, wet.uniforms.waterColor!.value);
    wet.uniforms.sunColor!.value.copy(sun.color).multiplyScalar(lerp(1, 0.45, night));
    wet.uniforms.sunDirection!.value.copy(dir);
    wet.uniforms.time!.value = t * 0.42;

    /* the boat */
    const side = lerp(stops[i]!.side, stops[i + 1]!.side, smooth(0.25, 0.75, f)), z = -now * GAP;
    const bx = riverX(z) - side * 1.5, ahead = z - 0.6;
    boat.position.set(bx, 0.16 + Math.sin(t * 1.2) * 0.05, z);
    boat.rotation.set(Math.sin(t * 0.9) * 0.02, -Math.atan2(riverX(ahead) - riverX(z + 0.6), 1.2) + side * 0.12, Math.sin(t * 1.05) * 0.035);
    [1 - smooth(2.35, 2.6, now), smooth(2.4, 2.65, now) * (1 - smooth(8.35, 8.6, now)), smooth(8.4, 8.65, now)].forEach((k, n) => {
      stage[n]!.visible = k > 0.01;
      stage[n]!.scale.setScalar(Math.max(0.01, k) * (n === 2 ? 0.88 : 1));
    });

    /* the camera follows, and leans to the place on the bank */
    const tall = camera.aspect < 0.8, end = smooth(LAST - 0.8, LAST, now), start = 1 - smooth(0, 0.8, now), city = smooth(8.2, 9, now) * (1 - smooth(9, 9.9, now));
    pan.lerp(pointer, still ? 0 : 1 - Math.exp(-dt * 2.5));
    // A phone is narrow, so the camera stays further back to fit the boat and the place.
    const back = tall ? 12 * (1 - Math.max(start, end)) + 4 : 0, camX = lerp(bx, riverX(z + 13 + back), back / 26);
    camera.position.set(
      camX - side * lerp(1.6, 0.5, Math.max(end, start)) + pan.x * 0.9,
      lerp(5.6, 3.6, Math.max(end, start * 0.8)) - pan.y * 0.5 + back * 0.2,
      z + lerp(13.5, 11, start) + back);
    look.set(bx + side * lerp(tall ? 7.4 : 3.5, end ? 1.5 : 1.2, Math.max(end, start)), lerp(2.1, 2.6, Math.max(end, start)) + city * 1.9, z - 7);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);

    if (first || ms - shadowAt > 90 || Math.abs(z - shadowZ) > 1) {
      sun.target.position.set(bx + side * 5, 0, z - 6);
      sun.position.copy(sun.target.position).addScaledVector(dir, 55);
      sun.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
      shadowAt = ms; shadowZ = z;
    }

    /* small lives */
    for (const l of lamps) l.intensity = Math.abs(l.position.z - z) < 46 ? night * (l.userData.power as number) : 0;
    const cloth = flag.geometry.attributes.position!;
    for (let k = 0; k < cloth.count; k++) cloth.setZ(k, Math.sin(cloth.getX(k) * 3.4 - t * 4) * 0.11 * cloth.getX(k));
    cloth.needsUpdate = true;
    for (let k = 0; k < 56; k++) {
      const q = (k / 56) * Math.PI * 2, y = 1.15 + 0.62 * Math.sin(q * 6 + t * 2.2) + 0.3 * Math.sin(q * 13 - t * 3.1);
      posts.setMatrixAt(k, m4.compose(v.set(wave.x + Math.cos(q) * 4.5, GROUND + 0.23, wave.z + Math.sin(q) * 4.5), quat.setFromAxisAngle(up, -q), one.set(1, Math.max(0.3, y), 1)));
    }
    posts.instanceMatrix.needsUpdate = true;
    helix.rotation.y = t * 0.5;
    const hop = (t * 0.6) % sensors.length, n = Math.min(sensors.length - 2, Math.floor(hop)), k2 = Math.min(1, hop - n);
    pulse.visible = hop < sensors.length - 1;
    pulse.position.lerpVectors(sensors[n]!, sensors[n + 1]!, k2);
    pulse.position.y += Math.sin(k2 * Math.PI) * 1.2;
    rescue.position.y = 0.13 + Math.sin(t * 1.3) * 0.05;
    beacon.position.set(rescueAt.x, 0.75, rescueAt.z);
    beacon.scale.setScalar(0.7 + 0.6 * Math.max(0, Math.sin(t * 4)));
    far.forEach((g, k) => { g.position.y = 0.12 + Math.sin(t + k) * 0.06; g.rotation.z = Math.sin(t * 0.8 + k * 2) * 0.03; });
    const arc = spot("app4arc");
    lanterns.visible = night > 0.3 && now > 8.6;
    for (let k = 0; k < 34; k++) {
      const rise = (t * 0.02 + hash(k, 3)) % 1;
      lanterns.setMatrixAt(k, m4.compose(v.set(arc.x + (hash(k, 1) - 0.35) * 42 + Math.sin(t * 0.3 + k) * 0.6, 2 + rise * 22, arc.z - 4 - hash(k, 2) * 34), quat.identity(), one.setScalar(smooth(0, 0.12, rise) * (1 - smooth(0.85, 1, rise)) * 1.25)));
    }
    lanterns.instanceMatrix.needsUpdate = true;
    birds.visible = night < 0.4;
    for (let k = 0; k < 11; k++) {
      const row = Math.ceil(k / 2) * (k % 2 ? 1 : -1), drift = ((t * 0.9 + 14) % 70) - 35;
      birds.setMatrixAt(k, m4.compose(v.set(bx + drift + Math.abs(row) * -0.9, 11.5 + Math.sin(t + k) * 0.2 - pan.y, z - 34 + row * 1.5), quat.setFromAxisAngle(up, -Math.PI / 2), one.set(1, 1.2 + Math.sin(t * 7 + k) * 2.4, 1)));
    }
    birds.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    if (first) { first = false; canvas.dispatchEvent(new Event("ready")); }
    dirty = false;
  }

  const move = (e: PointerEvent) => { if (e.pointerType === "mouse") pointer.set((e.clientX / w) * 2 - 1, (e.clientY / h) * 2 - 1); };
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("resize", resize);
  resize();
  frame = requestAnimationFrame(draw);

  return {
    setProgress(u) { goal = Math.min(LAST, Math.max(0, u)); dirty = true; },
    setRunning(r) { running = r; },
    dispose() {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", resize);
      scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      env.dispose(); pmrem.dispose(); banks.dispose(); ripples.dispose();
      renderer.dispose();
    },
  };
}
