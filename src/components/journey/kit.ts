import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* ---------- numbers ---------- */

export function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const u = smooth(0, 1, x - ix), v = smooth(0, 1, y - iy);
  return lerp(
    lerp(hash(ix, iy), hash(ix + 1, iy), u),
    lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u),
    v,
  );
}


/** Height of flat building ground above the river. */
export const GROUND = 1;

/* ---------- building blocks: every still thing ends up in one mesh ---------- */

export function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const n = g.attributes.position!.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute("uv");
  return g;
}

export class Kit {
  parts: THREE.BufferGeometry[] = [];
  glow: THREE.BufferGeometry[] = [];
  base = new THREE.Matrix4();
  /** Moves the drawing origin. Everything put after this is relative to it. */
  at(x: number, z: number, ry = 0, y = GROUND, k = 1) {
    this.base.makeRotationY(ry).scale(new THREE.Vector3(k, k, k)).setPosition(x, y, z);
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

export function boatGeometry(len: number, width: number, color: string, canopy?: string) {
  const g = new THREE.BoxGeometry(len, 0.26, width, 22, 1, 4);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / (len / 2);
    const low = p.getY(i) < 0 ? 0.62 : 1;
    p.setY(i, p.getY(i) + Math.pow(Math.abs(t), 2.8) * (0.22 + len * 0.07));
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

export function palmGeometry() {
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

export function crown(r: number, seed: number, color: string) {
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

export function treeGeometry(color: string, seed: number) {
  const trunk = paint(new THREE.CylinderGeometry(0.06, 0.1, 0.8, 7).translate(0, 0.4, 0), "#7b5b41");
  const a = crown(0.52, seed, color); a.translate(0, 1.08, 0);
  const b = crown(0.36, seed + 3, color); b.translate(0.34, 0.86, 0.12);
  const c = crown(0.34, seed + 7, color); c.translate(-0.28, 0.9, -0.18);
  return mergeGeometries([trunk, a, b, c])!;
}

