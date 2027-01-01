/** Low houses of a small Uzbek town: plastered walls with real window openings, hipped roofs, balconies, chimneys. */
import * as THREE from 'three';
import type { Kit } from './kit';

export interface Opening { x: number; y: number; w: number; h: number; kind?: 'window' | 'old' | 'gap' | 'door' | 'balcony'; }
export interface Skin { wall: THREE.Material; frame: THREE.Material; surround: THREE.Material; glass: THREE.Material[]; dark: THREE.Material; wood: THREE.Material; iron: THREE.Material; concrete: THREE.Material; }

const M = THREE.Matrix4, V = THREE.Vector3;
/** Stands at a wall's lower left corner, x along it, y up, z outwards. */
export const wallAt = (x: number, y: number, z: number, turn: number) => new M().compose(new V(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), turn), new V(1, 1, 1));

/** A box in the wall's own frame, from its lower left back corner. */
export function brick(k: Kit, mat: THREE.Material, mx: THREE.Matrix4, x: number, y: number, z: number, w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x + w / 2, y + h / 2, z + d / 2); k.put(mat, g, mx);
}

/** One wall from height `lo` to `hi`, with holes where the openings are. */
export function wall(k: Kit, mat: THREE.Material, mx: THREE.Matrix4, W: number, lo: number, hi: number, open: Opening[], x0 = 0, deep = 0.17) {
  const s = new THREE.Shape([new THREE.Vector2(x0, lo), new THREE.Vector2(W, lo), new THREE.Vector2(W, hi), new THREE.Vector2(x0, hi)]);
  const mine = open.filter((o) => o.y >= lo - 0.01 && o.y + o.h <= hi + 0.01 && o.x >= x0 && o.x + o.w <= W);
  const rim: number[] = [];
  for (const o of mine) {
    const a = o.x, b = o.x + o.w, c = Math.max(o.y, lo + 0.001), d = o.y + o.h;
    s.holes.push(new THREE.Path([new THREE.Vector2(a, c), new THREE.Vector2(a, d), new THREE.Vector2(b, d), new THREE.Vector2(b, c)]));
    for (const [p, q] of [[[a, c], [a, d]], [[a, d], [b, d]], [[b, d], [b, c]], [[b, c], [a, c]]] as const)
      rim.push(p[0]!, p[1]!, 0, p[0]!, p[1]!, -deep, q[0]!, q[1]!, 0, q[0]!, q[1]!, 0, p[0]!, p[1]!, -deep, q[0]!, q[1]!, -deep);
  }
  k.put(mat, new THREE.ShapeGeometry(s), mx);
  if (rim.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)); g.computeVertexNormals(); k.put(mat, g, mx); }
}

/** What fills an opening. `n` picks curtains and small differences. */
export function fill(k: Kit, s: Skin, mx: THREE.Matrix4, o: Opening, n: number, fine: boolean) {
  const { x, y, w, h, kind = 'window' } = o, deep = 0.17, B = (mat: THREE.Material, X: number, Y: number, Z: number, a: number, b: number, c: number) => brick(k, mat, mx, X, Y, Z, a, b, c);
  if (kind === 'gap') { B(s.dark, x, y, -deep - 0.02, w, h, 0.02); return; }
  B(s.glass[Math.abs(n) % s.glass.length]!, x, y, -deep, w, h, 0.03);
  const f = kind === 'old' ? s.wood : s.frame, t = kind === 'old' ? 0.06 : 0.075;
  for (const [X, Y, a, b] of [[x, y, w, t], [x, y + h - t, w, t], [x, y, t, h], [x + w - t, y, t, h]] as const) B(f, X, Y, -deep + 0.02, a, b, 0.05);
  if (kind === 'door') { B(f, x, y, -deep + 0.02, w, h * 0.42, 0.045); return; }
  B(f, x + w / 2 - t / 2, y, -deep + 0.02, t, kind === 'balcony' ? h : h * 0.72, 0.045);
  B(f, x, y + h * 0.7, -deep + 0.02, w, t, 0.045);
  if (kind === 'balcony') B(f, x, y, -deep + 0.02, w / 2, h * 0.3, 0.045);
  // the painted band round the opening, and the sill
  const e = 0.13, z = 0.035;
  if (fine) { B(s.surround, x - e, y + h, 0, w + 2 * e, e, z); B(s.surround, x - e, y - 0.02, 0, e, h + 0.02, z); B(s.surround, x + w, y - 0.02, 0, e, h + 0.02, z); }
  if (kind !== 'balcony') B(s.concrete, x - e - 0.03, y - 0.09, 0, w + 2 * e + 0.06, 0.07, 0.13);
}

/** A slab with railings in front of a balcony door. */
export function balcony(k: Kit, s: Skin, mx: THREE.Matrix4, x: number, y: number, w: number, roof?: THREE.Material) {
  const d = 0.95, B = (m: THREE.Material, X: number, Y: number, Z: number, a: number, b: number, c: number) => brick(k, m, mx, X, Y, Z, a, b, c);
  B(s.concrete, x, y - 0.16, 0, w, 0.16, d);
  for (const X of [x + 0.25, x + w - 0.45]) B(s.concrete, X, y - 0.42, 0, 0.2, 0.28, d * 0.6);
  for (const Y of [y + 0.12, y + 0.95]) { B(s.iron, x, Y, d - 0.05, w, 0.04, 0.03); B(s.iron, x, Y, 0, 0.03, 0.04, d); B(s.iron, x + w - 0.03, Y, 0, 0.03, 0.04, d); }
  for (let i = 0; i <= w / 0.13; i++) B(s.iron, x + i * 0.13, y, d - 0.045, 0.016, 0.97, 0.016);
  for (let i = 1; i < d / 0.13; i++) for (const X of [x + 0.005, x + w - 0.02]) B(s.iron, X, y, i * 0.13, 0.016, 0.97, 0.016);
  if (roof) { const g = new THREE.BoxGeometry(w + 0.3, 0.04, d + 0.35); const u = g.attributes.uv!; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * d); g.rotateX(0.2); g.translate(x + w / 2, y + 2.55, d / 2); k.put(roof, g, mx); }
}

/** A hipped roof over a box centred on 0, its long side along x. Sheets run up the slopes; boards and rafters show under the eaves. */
export function hip(k: Kit, mat: THREE.Material, under: THREE.Material, mx: THREE.Matrix4, w: number, d: number, y: number, rise: number, over = 0.6, gable = false) {
  const X = w / 2 + over, Z = d / 2 + over, R = gable ? X : Math.max(0.01, X - Z), top = y + rise, low = y - (rise / Z) * over * 0.4, slope = Math.hypot(Z, top - low);
  const p: number[] = [], u: number[] = [];
  const tri = (a: number[][]) => a.forEach((q) => { p.push(q[0]!, q[1]!, q[2]!); u.push(q[3]!, q[4]!); });
  for (const s of [1, -1]) {
    const A = [-X * s, low, Z * s, 0, 0], B = [X * s, low, Z * s, 2 * X, 0], C = [R * s, top, 0, X + R, slope], D = [-R * s, top, 0, X - R, slope];
    tri([A, B, C, A, C, D]);
    if (!gable) tri([[X * s, low, Z * s, 0, 0], [X * s, low, -Z * s, 2 * Z, 0], [R * s, top, 0, Z, slope]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals();
  k.put(mat, g, mx);
  // soffit, fascia and ridge
  const B = (a: number, b: number, c: number, x: number, Y: number, z: number, m = under) => { const q = new THREE.BoxGeometry(a, b, c); q.translate(x, Y, z); k.put(m, q, mx); };
  B(2 * X - 0.1, 0.05, 2 * Z - 0.1, 0, low - 0.06, 0);
  for (const s of [-1, 1]) { B(2 * X, 0.13, 0.04, 0, low - 0.05, s * (Z - 0.03)); if (!gable) B(0.04, 0.13, 2 * Z, s * (X - 0.03), low - 0.05, 0); }
  B(2 * R + 0.2, 0.09, 0.32, 0, top - 0.01, 0, mat);
  if (gable) for (const s of [-1, 1]) { const f = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise * (d / 2 / Z))]); const q = new THREE.ShapeGeometry(f); q.rotateY((s * Math.PI) / 2); q.translate(s * (w / 2), y, 0); k.put(under, q, mx); }
}

export function chimney(k: Kit, brickMat: THREE.Material, cap: THREE.Material, mx: THREE.Matrix4, x: number, y: number, z: number, h: number) {
  const B = (m: THREE.Material, a: number, b: number, c: number, Y: number) => { const q = new THREE.BoxGeometry(a, b, c); q.translate(x, Y + b / 2, z); k.put(m, q, mx); };
  B(brickMat, 0.75, h, 0.55, y); B(cap, 0.95, 0.12, 0.75, y + h); B(brickMat, 0.6, 0.22, 0.4, y + h + 0.12);
}
