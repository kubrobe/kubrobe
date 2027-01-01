/**
 * What fills the space between the mapped things round a place: yards and their walls, garages, hedges, bushes,
 * street trees, power lines, benches, bus stops, parked cars, and people who walk along the pavement.
 * The map only knows roads and buildings, so all of this is made up; it keeps clear of both and of the hand-made places.
 */
import * as THREE from 'three';
import { turf } from './turf';
import { glow } from './streets';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Land, Rect } from './atlas';
import type { Footprints, RoadList } from './load';
import { park } from './places/car';
import { PAINT } from './streets';
import { COATS, figure } from './places/life';

export interface Fill {
  land: Land; at: readonly [number, number]; reach: number; twigs: THREE.Texture; noise: THREE.Texture; fine: boolean; winter: boolean;
  night: { value: number };
  height: (x: number, z: number) => number; keep: (x: number, z: number) => boolean;
  plant: (at: number[], season: 'uz' | 'kr' | 'winter', size: [number, number], bush?: boolean) => THREE.Object3D;
}
type RGB = [number, number, number];
const CELL = 1.5;
const paint = (g: THREE.BufferGeometry, c: RGB) => { const p = g.index ? g.toNonIndexed() : g; p.deleteAttribute('uv'); p.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.attributes.position!.count }, () => c).flat(), 3)); return p; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: RGB) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
const W: RGB = [1, 1, 1], WOOD: RGB = [0.24, 0.13, 0.06], IRON: RGB = [0.12, 0.13, 0.14], STONE: RGB = [0.42, 0.4, 0.37], DARK: RGB = [0.03, 0.035, 0.04];

function tuft() {
  const pos: number[] = [], col: number[] = [];
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.03 + (i % 4) * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.16 + (i % 5) * 0.05, lx = Math.cos(a) * h * 0.55, lz = Math.sin(a) * h * 0.55, w = 0.014; pos.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w, x + lx, h, z + lz); col.push(0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 1, 1, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const SHAPES = {
  wall: () => mergeGeometries([box(2.04, 1.85, 0.2, 0, 0, 0, W), box(2.08, 0.08, 0.3, 0, 1.85, 0, [0.6, 0.58, 0.55]), box(0.3, 2.05, 0.3, 1, 0, 0, [0.85, 0.85, 0.85])])!,
  low: () => mergeGeometries([box(2.04, 0.1, 0.06, 0, 0.85, 0, W), box(2.04, 0.08, 0.05, 0, 0.3, 0, W), ...Array.from({ length: 9 }, (_, i) => box(0.05, 0.95, 0.04, -0.9 + i * 0.225, 0, 0, W))])!,
  gate: () => mergeGeometries([box(1.95, 2.15, 0.08, 0, 0.08, 0, W), box(1.95, 0.08, 0.14, 0, 1.1, 0, [0.6, 0.6, 0.6]), box(0.09, 2.3, 0.16, -0.97, 0, 0, [0.7, 0.7, 0.7]), box(0.09, 2.3, 0.16, 0.97, 0, 0, [0.7, 0.7, 0.7])])!,
  shed: () => { const r = new THREE.BoxGeometry(4.6, 0.1, 3.7).rotateX(0.14).translate(0, 2.55, 0); return mergeGeometries([box(4, 2.3, 3, 0, 0, 0, W), paint(r, [0.4, 0.4, 0.41]), box(0.9, 1.85, 0.06, -0.9, 0, 1.52, WOOD), box(0.7, 0.5, 0.06, 0.9, 1.2, 1.52, DARK)])!; },
  garage: () => mergeGeometries([box(3.3, 2.45, 5.6, 0, 0, 0, [0.62, 0.58, 0.52]), box(3.36, 0.1, 5.8, 0, 2.45, 0, [0.22, 0.22, 0.23]), box(2.6, 2.05, 0.08, 0, 0, 2.82, W), box(0.05, 2, 0.1, 0, 0, 2.86, [0.5, 0.5, 0.5])])!,
  bed: () => mergeGeometries([box(1.2, 0.14, 5, 0, 0, 0, [0.085, 0.055, 0.035]), ...Array.from({ length: 12 }, (_, i) => paint(new THREE.IcosahedronGeometry(0.2 + (i % 3) * 0.05, 0).translate(i % 2 ? 0.28 : -0.28, 0.24, -2.2 + i * 0.4), [0.07, 0.15, 0.035]))])!,
  bench: () => mergeGeometries([box(1.7, 0.06, 0.42, 0, 0.42, 0, WOOD), box(1.7, 0.34, 0.05, 0, 0.56, -0.21, WOOD), box(0.07, 0.42, 0.4, -0.7, 0, 0, IRON), box(0.07, 0.42, 0.4, 0.7, 0, 0, IRON)])!,
  bin: () => mergeGeometries([box(1.35, 1.05, 0.95, 0, 0.12, 0, W), box(1.42, 0.09, 1.0, 0, 1.17, 0, [0.6, 0.6, 0.6]), box(1.1, 0.12, 0.8, 0, 0, 0, DARK)])!,
  pole: () => mergeGeometries([paint(new THREE.CylinderGeometry(0.1, 0.16, 8.4, 6).translate(0, 4.2, 0), [0.4, 0.37, 0.33]), box(1.5, 0.1, 0.1, 0, 7.75, 0, [0.3, 0.27, 0.23]), ...[-0.65, 0, 0.65].map((x) => box(0.06, 0.16, 0.06, x, 7.85, 0, [0.8, 0.8, 0.78]))])!,
  stop: () => mergeGeometries([box(4.4, 0.1, 1.7, 0, 2.45, 0, W), box(4.2, 2.1, 0.05, 0, 0.3, -0.75, [0.3, 0.36, 0.38]), ...[-2, 2].map((x) => box(0.1, 2.45, 0.1, x, 0, 0.6, IRON)), ...[-2, 2].map((x) => box(0.1, 2.45, 0.1, x, 0, -0.75, IRON)), box(3.2, 0.07, 0.4, 0, 0.45, -0.45, WOOD), box(0.7, 2.5, 0.12, 2.9, 0, 0.2, [0.2, 0.32, 0.5])])!,
  kiosk: () => mergeGeometries([box(2.6, 2.5, 2.2, 0, 0, 0, [0.75, 0.74, 0.7]), box(2.9, 0.24, 2.9, 0, 2.5, 0.2, W), box(2.1, 1.1, 0.06, 0, 1.05, 1.12, [0.1, 0.13, 0.15]), box(2.3, 0.07, 0.5, 0, 0.98, 1.35, STONE)])!,
  swing: () => mergeGeometries([...[-1.5, 1.5].flatMap((x) => [-0.7, 0.7].map((z) => paint(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 5).rotateX(z * 0.42).translate(x, 1.2, z * 0.72), W))), box(3.1, 0.09, 0.09, 0, 2.32, 0, W), ...[-0.6, 0.6].flatMap((x) => [box(0.5, 0.05, 0.22, x, 0.5, 0, [0.6, 0.12, 0.05]), box(0.02, 1.8, 0.02, x - 0.22, 0.52, 0, IRON), box(0.02, 1.8, 0.02, x + 0.22, 0.52, 0, IRON)]), paint(new THREE.BoxGeometry(0.6, 0.06, 3).rotateX(0.62).translate(3.2, 0.95, 0), [0.7, 0.4, 0.04]), box(0.7, 1.8, 0.7, 3.2, 0, -1.5, [0.08, 0.2, 0.5])])!,
  line: () => mergeGeometries([box(0.07, 2, 0.07, -2.2, 0, 0, IRON), box(0.07, 2, 0.07, 2.2, 0, 0, IRON), box(4.4, 0.015, 0.015, 0, 1.92, 0, DARK), ...[[-1.6, 0.9, [0.75, 0.74, 0.7]], [-0.7, 0.7, [0.45, 0.08, 0.07]], [0.2, 1.0, [0.12, 0.22, 0.42]], [1.2, 0.8, [0.72, 0.6, 0.3]]].map(([x, h, c]) => box(0.72, h as number, 0.03, x as number, 1.92 - (h as number), 0, c as RGB))])!,
  tank: () => mergeGeometries([...[-0.6, 0.6].flatMap((x) => [-0.6, 0.6].map((z) => box(0.08, 2.2, 0.08, x, 0, z, IRON))), paint(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 12).rotateZ(Math.PI / 2).translate(0, 2.85, 0), W)])!,
  logs: () => mergeGeometries(Array.from({ length: 11 }, (_, i) => paint(new THREE.CylinderGeometry(0.11, 0.11, 1.4, 6).rotateX(Math.PI / 2).translate((i % 4) * 0.24 - 0.36 + (i > 7 ? 0.24 : i > 3 ? 0.12 : 0), 0.12 + ((i / 4) | 0) * 0.2, 0), [0.26, 0.16, 0.09])))!,
  rock: () => paint(new THREE.IcosahedronGeometry(0.4, 0).scale(1, 0.55, 0.8).translate(0, 0.08, 0), [0.4, 0.37, 0.33]),
  tuft,
};
type Shape = keyof typeof SHAPES;

class Batch {
  list = new Map<Shape | 'car', { m: THREE.Matrix4; c: THREE.Color }[]>();
  private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0);
  put(s: Shape | 'car', x: number, y: number, z: number, ry = 0, c = '#ffffff', size: number | [number, number, number] = 1) {
    const k = typeof size === 'number' ? [size, size, size] : size;
    (this.list.get(s) ?? this.list.set(s, []).get(s)!).push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), this.q.setFromAxisAngle(this.up, ry), new THREE.Vector3(...(k as [number, number, number]))), c: new THREE.Color(c) });
  }
  finish(land: Land) {
    const out = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), green = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    for (const [s, list] of this.list) {
      if (s === 'car') { out.add(park(land, list, false)); continue; }
      const plantlike = s === 'tuft', o = new THREE.InstancedMesh(SHAPES[s](), plantlike ? green : mat, list.length);
      list.forEach(({ m, c }, i) => { o.setMatrixAt(i, m); o.setColorAt(i, c); });
      o.castShadow = s !== 'tuft'; o.receiveShadow = true; o.computeBoundingSphere(); out.add(o);
    }
    return out;
  }
}

export function infill(f: Fill, fp: Footprints, lines: RoadList, rect: Rect) {
  const { at: [X, Z], reach: R, fine, land, height } = f, uz = land === 'uz', ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2, N = Math.ceil((2 * R) / CELL);
  const grid = new Uint8Array(N * N), b = new Batch(), trees: number[] = [], young: number[] = [], bushes: number[] = [], hedge: number[] = [], group = new THREE.Group();
  let s = 9 + Math.abs(X | 0) % 977; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = <T>(l: readonly T[]) => l[(rnd() * l.length) | 0]!;
  const cell = (x: number, z: number) => { const i = ((x - X + R) / CELL) | 0, j = ((z - Z + R) / CELL) | 0; return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  /** 1 building, 2 road, 3 pavement, 4 another place, 5 someone's yard, 6 taken. */
  const what = (x: number, z: number) => { const c = cell(x, z); return c < 0 || Math.hypot(x - X, z - Z) > R ? 4 : grid[c]!; };
  const free = (x: number, z: number, r: number, yard = false) => { for (let a = -r; a <= r + 0.01; a += Math.min(CELL, r || 1)) for (let c = -r; c <= r + 0.01; c += Math.min(CELL, r || 1)) { const w = what(x + a, z + c); if (w && !(yard && w === 5)) return false; } return true; };
  const take = (x: number, z: number, r: number) => { for (let a = -r; a <= r; a += CELL) for (let c = -r; c <= r; c += CELL) { const k = cell(x + a, z + c); if (k >= 0) grid[k] = 6; } };
  for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) if (!f.keep(X - R + i * CELL, Z - R + j * CELL)) for (const k of [0, 1, N, N + 1]) if (j * N + i + k < N * N) grid[j * N + i + k] = 4;

  // ---- roads ----
  const paths: { p: [number, number][]; half: number; rank: number }[] = [];
  for (let r = 0, a = 0; r < lines.count; r++) {
    const n = lines.points[r]!, half = lines.width[r]! / 8, rank = lines.rank[r]!, first = a; a += n;
    let run: [number, number][] = [];
    const end = () => { if (run.length > 1) paths.push({ p: run, half, rank }); run = []; };
    for (let k = 0; k < n; k++) { const x = lines.xy[(first + k) * 2]! / 4 + ox, z = lines.xy[(first + k) * 2 + 1]! / 4 + oz; if (Math.hypot(x - X, z - Z) < R + 40) run.push([x, z]); else end(); }
    end();
  }
  const along = (p: [number, number][], step: number, each: (x: number, z: number, dx: number, dz: number, d: number) => void, start = 0) => {
    let next = start, done = 0;
    for (let i = 1; i < p.length; i++) { const [x0, z0] = p[i - 1]!, [x1, z1] = p[i]!, l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.01) continue; const dx = (x1 - x0) / l, dz = (z1 - z0) / l; for (; next <= done + l; next += step) each(x0 + dx * (next - done), z0 + dz * (next - done), dx, dz, next); done += l; }
  };
  for (const { p, half, rank } of paths) { const side = rank >= 3 ? 3 : 0.4; along(p, 0.9, (x, z, dx, dz) => { for (let e = -half - side; e <= half + side; e += 0.9) { const c = cell(x - dz * e, z + dx * e); if (c >= 0 && grid[c] !== 4) { const v = Math.abs(e) <= half + 0.3 ? 2 : 3; if (grid[c] !== 2) grid[c] = v; } } }); }

  // ---- buildings ----
  interface House { u: [number, number]; c: [number, number]; ex: number; ez: number; h: number; kind: number; small: boolean; P: [number, number][] }
  const houses: House[] = [];
  for (let k = 0, a = 0; k < fp.count; k++) {
    const n = fp.n[k]!, p0 = a; a += n;
    const x = fp.xy[p0 * 2]! / 4 + ox, z = fp.xy[p0 * 2 + 1]! / 4 + oz;
    if (Math.hypot(x - X, z - Z) > R + 60 || !f.keep(x, z)) continue;
    const P = Array.from({ length: n }, (_, i) => [fp.xy[(p0 + i) * 2]! / 4 + ox, fp.xy[(p0 + i) * 2 + 1]! / 4 + oz] as [number, number]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, best = 0, u: [number, number] = [1, 0], area = 0;
    P.forEach(([px, pz], i) => { const [qx, qz] = P[(i + 1) % n]!, l = Math.hypot(qx - px, qz - pz); area += px * qz - qx * pz; if (l > best) { best = l; u = [(qx - px) / l, (qz - pz) / l]; } x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); });
    area = Math.abs(area) / 2;
    for (let j = z0 - 1; j <= z1 + 1; j += CELL) for (let i = x0 - 1; i <= x1 + 1; i += CELL) {
      const c = cell(i, j); if (c < 0) continue;
      let inside = false;
      for (let q = 0, w = n - 1; q < n; w = q++) { const [ax, az] = P[q]!, [bx, bz] = P[w]!; if (az > j !== bz > j && i < ((bx - ax) * (j - az)) / (bz - az) + ax) inside = !inside; const t = Math.max(0, Math.min(1, ((i - ax) * (bx - ax) + (j - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1))); if (Math.hypot(ax + (bx - ax) * t - i, az + (bz - az) * t - j) < 1.1) inside = true; }
      if (inside) grid[c] = 1;
    }
    let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9; for (const [px, pz] of P) { const e = px * u[0] + pz * u[1], g = pz * u[0] - px * u[1]; a0 = Math.min(a0, e); a1 = Math.max(a1, e); c0 = Math.min(c0, g); c1 = Math.max(c1, g); }
    const e = (a0 + a1) / 2, g = (c0 + c1) / 2, h = fp.height[k]! / 10;
    houses.push({ u, c: [e * u[0] - g * u[1], e * u[1] + g * u[0]], ex: (a1 - a0) / 2, ez: (c1 - c0) / 2, h, kind: fp.kind[k]!, small: h < 8.5 && area < 420 && (fp.kind[k] === 0 || (uz && fp.kind[k] === 4)), P });
  }

  // ---- yards ----
  const porch: [number, number][] = [];
  const WALLS = uz ? ['#e8dfcc', '#d8c4a0', '#b98a66', '#c9c4ba', '#e6e2da', '#a7694a', '#cdbb98'] : ['#cfc9bf', '#b98a72', '#d8d4cc'], GATES = ['#2c5f8f', '#2f6b4a', '#7a2f28', '#3a3d42', '#c9ccd0', '#1f7f86', '#6b4a2c'];
  for (const o of houses) {
    if (!o.small || (!uz && rnd() < 0.5)) continue;
    const [ux, uz_] = o.u, m = Array.from({ length: 4 }, () => 3 + rnd() * (uz ? 7 : 2)), A0 = -o.ex - m[0]!, A1 = o.ex + m[1]!, C0 = -o.ez - m[2]!, C1 = o.ez + m[3]!, ry = Math.atan2(-uz_, ux);
    const to = (i: number, k: number): [number, number] => [o.c[0] + ux * i - uz_ * k, o.c[1] + uz_ * i + ux * k], hue = pick(WALLS), door = pick(GATES), y0 = height(...o.c);
    const cells: number[] = [];
    for (let i = A0; i < A1; i += CELL * 0.8) for (let k = C0; k < C1; k += CELL * 0.8) { const c = cell(...to(i, k)); if (c >= 0 && grid[c] === 0) cells.push(c); }
    if (cells.length < 20) continue;
    const ring: [number, number, number][] = [];
    for (let i = A0 + 1; i < A1; i += 2) ring.push([i, C0, 0], [i, C1, 0]);
    for (let k = C0 + 1; k < C1; k += 2) ring.push([A0, k, Math.PI / 2], [A1, k, Math.PI / 2]);
    // the gate goes where a road is nearest
    let gate = -1, near = 1e9;
    ring.forEach(([i, k], n) => { const [x, z] = to(i, k); if (!free(x, z, 0)) return; for (let d = 1.5; d < 14; d += 1.5) for (const [a, c] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) { const w = what(x + a, z + c); if ((w === 2 || w === 3) && d < near) { near = d; gate = n; } } });
    ring.forEach(([i, k, turn], n) => { const [x, z] = to(i, k); if (!free(x, z, 0)) return; b.put(n === gate ? 'gate' : uz ? 'wall' : 'low', x, Math.min(height(x, z), y0 + 1.5) - 0.12, z, ry + turn, n === gate ? door : hue); });
    for (const c of cells) grid[c] = 5;
    if (gate >= 0 && rnd() < 0.7) { const [i, k] = ring[gate]!; porch.push(to(i * 0.9, k * 0.9)); }
    // what is inside
    const spot = (r: number): [number, number] | null => { for (let t = 0; t < 10; t++) { const p = to(A0 + 1.5 + rnd() * (A1 - A0 - 3), C0 + 1.5 + rnd() * (C1 - C0 - 3)); if (what(...p) === 5 && free(p[0], p[1], r, true)) return p; } return null; };
    const set = (sh: Shape | 'car', r: number, turn: number, c: string) => { const p = spot(r); if (p) { b.put(sh, p[0], height(...p) + (sh === 'car' ? 0.05 : -0.02), p[1], turn, c); take(p[0], p[1], r * 0.8); } };
    if (uz) { if (rnd() < 0.6) set('shed', 2.6, ry + (rnd() < 0.5 ? 0 : Math.PI / 2), pick(WALLS)); if (rnd() < 0.7) set('bed', 2, ry, '#ffffff'); if (rnd() < 0.5) set('bed', 2, ry, '#ffffff'); if (rnd() < 0.35) set('line', 2, ry, '#ffffff'); if (rnd() < 0.3) set('tank', 1, ry, pick(['#c9ccd0', '#3f6f9f', '#b0803f'])); if (rnd() < 0.4) set('logs', 1, ry, '#ffffff'); }
    if (rnd() < 0.45) set('car', 2.2, ry + (rnd() < 0.5 ? 0 : Math.PI / 2), pick(PAINT));
    for (let t = 0, n = 1 + ((rnd() * 4) | 0); t < n; t++) { const p = spot(0.6); if (p) { (rnd() < 0.6 ? young : trees).push(...p); } }
    for (let t = 0; t < 5; t++) { const p = spot(0); if (p) bushes.push(...p); }
  }

  // ---- round the larger buildings: hedges under the windows, benches, bins, a play corner, a clothes line ----
  for (const o of houses) {
    if (o.small || o.kind === 3) continue;
    const n = o.P.length, out = (() => { let q = 0; o.P.forEach(([px, pz], i) => { const [qx, qz] = o.P[(i + 1) % n]!; q += px * qz - qx * pz; }); return q > 0 ? 1 : -1; })();
    o.P.forEach(([px, pz], i) => {
      const [qx, qz] = o.P[(i + 1) % n]!, l = Math.hypot(qx - px, qz - pz); if (l < 8) return;
      const dx = (qx - px) / l, dz = (qz - pz) / l, nx = dz * out, nz = -dx * out, green = rnd() < 0.75;
      if (green) for (let d = 1.5; d < l - 1; d += 0.95) { const x = px + dx * d + nx * 2.4, z = pz + dz * d + nz * 2.4; if (d % 17 < 14 && free(x, z, 0)) hedge.push(x, z); }
      for (let d = 6; d < l - 4; d += 13 + rnd() * 9) { const x = px + dx * d + nx * 5, z = pz + dz * d + nz * 5, ry = Math.atan2(nx, nz); if (!free(x, z, 1.4)) continue; const t = rnd(); if (t < 0.5) b.put('bench', x, height(x, z), z, ry); else if (t < 0.62) b.put('bin', x, height(x, z), z, ry, pick(['#2f6b3a', '#3a5f8f', '#6b6f74'])); else if (t < 0.7 && uz) b.put('line', x, height(x, z), z, ry); else trees.push(x, z); take(x, z, 1.4); }
      if (l > 26 && o.kind <= 1 && rnd() < 0.6) { const d = l * (0.3 + rnd() * 0.4), x = px + dx * d + nx * 13, z = pz + dz * d + nz * 13; if (free(x, z, 4)) { b.put('swing', x, height(x, z), z, rnd() * 6, pick(['#c43a2a', '#2f6fb0', '#d8a020'])); take(x, z, 4); } }
      if (l > 18) for (let d = 4, row = rnd() < 0.7; row && d < l - 4; d += 2.7) { const x = px + dx * d + nx * 10, z = pz + dz * d + nz * 10; if (rnd() < 0.55 && free(x, z, 1.5) ) { b.put('car', x, height(x, z) + 0.05, z, Math.atan2(nx, nz) + (rnd() < 0.5 ? 0 : Math.PI), pick(PAINT)); take(x, z, 1); } }
    });
  }

  // ---- along the roads ----
  const walks: { p: [number, number][]; at: number[]; long: number; off: number }[] = [], wires: number[] = [], lights: Parameters<typeof glow>[0] = [];
  for (const { p, half, rank } of paths) {
    if (rank >= 3) for (const e of [-1, 1]) along(p, 8.5, (x, z, dx, dz) => { const tx = x - dz * e * (half + 4.2), tz = z + dx * e * (half + 4.2); if (free(tx, tz, 0.8) && rnd() < 0.82) { trees.push(tx, tz); take(tx, tz, 0.8); } }, 4);
    if (uz && rank < 5 && rank >= 1) {
      let last: [number, number, number] | null = null;
      along(p, 31, (x, z, dx, dz) => {
        const px = x - dz * (half + 1.3), pz = z + dx * (half + 1.3), w = what(px, pz);
        if (w === 1 || w === 2 || w === 4) { last = null; return; }
        const y = height(px, pz); b.put('pole', px, y - 0.2, pz, Math.atan2(-dx, -dz) , '#ffffff'); lights.push({ x: px, y, z: pz, a: Math.atan2(dz, -dx), high: 6.4, out: 0.9, wide: 16 });
        if (last) for (const k of [-0.65, 0, 0.65]) { const L = Math.hypot(px - last[0], pz - last[2]), sx = ((pz - last[2]) / L) * -k, sz = ((px - last[0]) / L) * k; let q: [number, number, number] | null = null; for (let t = 0; t <= 6; t++) { const v = t / 6, c: [number, number, number] = [last[0] + (px - last[0]) * v + sx, last[1] + (y - last[1]) * v + 7.8 - Math.sin(v * Math.PI) * 0.75, last[2] + (pz - last[2]) * v + sz]; if (q) wires.push(...q, ...c); q = c; } }
        last = [px, y, pz];
      }, 6);
    }
    if (rank >= 4 && half > 3) along(p, 260, (x, z, dx, dz) => { const e = rnd() < 0.5 ? 1 : -1, px = x - dz * e * (half + 2.2), pz = z + dx * e * (half + 2.2); if (what(px, pz) === 3) { b.put('stop', px, height(px, pz) + 0.1, pz, Math.atan2(dz * e, -dx * e), pick(['#2f7f86', '#c9ccd0', '#3a6f4a'])); } }, 70);
    if (rank >= 3) along(p, 170, (x, z, dx, dz) => { const e = rnd() < 0.5 ? 1 : -1, px = x - dz * e * (half + 5), pz = z + dx * e * (half + 5); if (free(px, pz, 1.8)) { b.put('kiosk', px, height(px, pz), pz, Math.atan2(dz * e, -dx * e), pick(['#c43a2a', '#2f6fb0', '#e0a92a', '#3a8f5a'])); take(px, pz, 1.8); } }, 40);
    if (rank >= 3) { const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1])); const long = at[at.length - 1]!; if (long > 40) for (const e of [-1, 1]) walks.push({ p, at, long, off: e * (half + 1.8) }); }
  }

  for (const [x, z] of porch) lights.push({ x, y: height(x, z), z, a: 0, high: 2.5, out: 0, wide: 8 });

  // ---- the open ground: garages in rows, trees, bushes, dry grass, stones ----
  if (uz) for (let t = 0, rows = 0; t < 260 && rows < 5; t++) {
    const x = X + (rnd() - 0.5) * 2 * R, z = Z + (rnd() - 0.5) * 2 * R, a = houses.length ? pick(houses).u : ([1, 0] as [number, number]), ry = Math.atan2(-a[1], a[0]);
    const n = 6 + ((rnd() * 8) | 0), at = Array.from({ length: n }, (_, i) => [x + a[0] * i * 3.35, z + a[1] * i * 3.35] as const);
    if (!at.every(([i, k]) => free(i, k, 3.6))) continue;
    rows++; at.forEach(([i, k]) => { b.put('garage', i, height(i, k) - 0.1, k, ry, pick(['#c9bfae', '#d2c8b8', '#b9ab95', '#a9b5ae', '#c4a78c'])); take(i, k, 3.6); });
  }
  const area = Math.PI * R * R, scatter = (each: number, r: number, put: (x: number, z: number) => void) => { for (let i = 0; i < area / each; i++) { const q = R * Math.sqrt(rnd()), a = rnd() * 6.283, x = X + Math.cos(a) * q, z = Z + Math.sin(a) * q; if (free(x, z, r)) put(x, z); } };
  scatter(fine ? 420 : 900, 2.5, (x, z) => { trees.push(x, z); take(x, z, 1.5); });
  scatter(f.winter ? (fine ? 260 : 700) : fine ? 80 : 260, 0.5, (x, z) => { const n = 1 + ((rnd() * 4) | 0); for (let i = 0; i < n; i++) bushes.push(x + (rnd() - 0.5) * 4, z + (rnd() - 0.5) * 4); });
  scatter(fine ? 300 : 900, 0, (x, z) => b.put('tuft', x, height(x, z) - 0.02, z, rnd() * 6, pick(f.winter ? ['#a89058', '#8a7848'] : ['#7f8a3a', '#a89a50', '#5f7a2c']), 1.4 + rnd() * 1.6));
  if (fine) scatter(700, 0, (x, z) => b.put('rock', x, height(x, z), z, rnd() * 6, '#ffffff', 0.4 + rnd() * 1.1));

  group.add(b.finish(land));
  const season = f.winter ? 'winter' as const : land;
  if (trees.length) group.add(f.plant(trees, season, [6, 11])); if (young.length) group.add(f.plant(young, season, [3, 5.5]));
  if (bushes.length) group.add(f.plant(bushes, season, [0.7, 1.7], true)); if (hedge.length) group.add(f.plant(hedge, season, [1.1, 1.5], true));
  if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#0c0c0d', transparent: true, opacity: 0.55 }))); }
  const lit = glow(lights, f.night); group.add(lit);
  const grass = turf([X, Z], R, N, (i, j) => { const w = grid[j * N + i]!; return Math.hypot(i / N - 0.5, j / N - 0.5) > 0.5 || (w !== 0 && w !== 5 && w !== 6) ? 0 : 1; }, height, f.twigs, f.noise, fine, f.winter); group.add(grass.mesh);
  const walkers = people(walks, rnd, fine ? 150 : 50, height, what, fine);
  if (walkers) group.add(walkers.group);
  return { group, tick: (t: number, focus: THREE.Vector3, eye?: THREE.Vector3) => { if (eye) grass.tick(eye); group.visible = Math.hypot(focus.x - X, focus.z - Z) < 6000; lit.visible = f.night.value > 0.12; if (group.visible) walkers?.tick(t); } };
}

/** People on the pavement. The legs and arms swing in the shader; the script only moves them along. */
function people(walks: { p: [number, number][]; at: number[]; long: number; off: number }[], rnd: () => number, count: number, height: (x: number, z: number) => number, what: (x: number, z: number) => number, fine: boolean) {
  const all = walks.reduce((s, w) => s + w.long, 0); if (!all) return null;
  const list = Array.from({ length: Math.min(count, Math.round(all / 25)) }, () => { let d = rnd() * all; const w = walks.find((q) => (d -= q.long) < 0) ?? walks[0]!; return { w, from: rnd() * w.long, way: rnd() < 0.5 ? 1 : -1, speed: 1.05 + rnd() * 0.5, size: 0.92 + rnd() * 0.14, side: (rnd() - 0.5) * 1.6 }; });
  if (!list.length) return null;
  const time = { value: 0 }, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  mat.customProgramCacheKey = () => 'walker';
  mat.onBeforeCompile = (s) => {
    s.uniforms.uStep = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uStep;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      float beat = uStep * 7.2 + float(gl_InstanceID) * 1.7, limb = sign(position.x);
      if (position.y < 0.86) { float a = sin(beat) * 0.46 * limb; transformed.z += (0.86 - position.y) * a; transformed.y += abs(a) * (0.86 - position.y) * 0.18; }
      else if (abs(position.x) > 0.17 && position.y < 1.46) transformed.z -= (1.46 - position.y) * sin(beat) * 0.42 * limb;
      transformed.y += abs(cos(beat)) * 0.03;`);
  };
  const [a, b] = figure('stand', fine), coats = new THREE.InstancedMesh(a, mat, list.length), rest = new THREE.InstancedMesh(b, mat, list.length), group = new THREE.Group(), m = new THREE.Matrix4(), c = new THREE.Color();
  list.forEach((_, i) => coats.setColorAt(i, c.set(COATS[(rnd() * COATS.length) | 0]!)));
  for (const o of [coats, rest]) { o.frustumCulled = false; o.receiveShadow = true; o.userData['soft'] = true; group.add(o); }
  return { group, tick: (t: number) => {
    time.value = t;
    list.forEach((o, i) => {
      const { w } = o, d = (((o.from + t * o.speed * o.way) % w.long) + w.long) % w.long; let k = 1; while (k < w.at.length - 1 && w.at[k]! < d) k++;
      const [x0, z0] = w.p[k - 1]!, [x1, z1] = w.p[k]!, l = w.at[k]! - w.at[k - 1]! || 1, dx = (x1 - x0) / l, dz = (z1 - z0) / l, v = d - w.at[k - 1]!, off = w.off + o.side * 0.5, x = x0 + dx * v - dz * off, z = z0 + dz * v + dx * off, fx = dx * o.way, fz = dz * o.way, q = what(x, z), s = q === 1 || q === 4 ? 0 : o.size * Math.min(1, d / 3, (w.long - d) / 3);
      m.set(fz * s, 0, fx * s, x, 0, s, 0, height(x, z) + 0.12, -fx * s, 0, fz * s, z, 0, 0, 0, 1);
      coats.setMatrixAt(i, m); rest.setMatrixAt(i, m);
    });
    coats.instanceMatrix.needsUpdate = rest.instanceMatrix.needsUpdate = true;
  } };
}

/** Pigeons that circle over the roofs. */
export function flock(at: readonly [number, number], y: number, count: number) {
  const pos = [0, 0, 0.16, 0, 0, -0.18, -0.34, 0, -0.03, 0, 0, 0.16, 0.34, 0, -0.03, 0, 0, -0.18], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const time = { value: 0 }, mat = new THREE.MeshStandardMaterial({ color: '#3c4046', roughness: 0.9, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'bird';
  mat.onBeforeCompile = (s) => { s.uniforms.uBeat = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += abs(position.x) * sin(uBeat * 13.0 + float(gl_InstanceID) * 2.1) * 0.8;'); };
  const o = new THREE.InstancedMesh(g, mat, count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1.5, 1.5, 1.5), p = new THREE.Vector3(); o.frustumCulled = false; o.userData['soft'] = true;
  return { mesh: o, tick: (t: number) => {
    time.value = t;
    for (let i = 0; i < count; i++) {
      const a = t * 0.16 + Math.sin(i * 3.7) * 0.28, r = 85 + 26 * Math.sin(t * 0.07 + 1) + Math.sin(i * 1.9 + t * 0.4) * 9;
      p.set(at[0] + Math.cos(a) * r + Math.sin(i * 5.3) * 7, y + 32 + Math.sin(t * 0.21) * 9 + Math.sin(i * 2.3 + t * 0.5) * 4, at[1] + Math.sin(a) * r * 1.25 + Math.cos(i * 4.1) * 7);
      o.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(0, -a, 0.35)), one));
    }
    o.instanceMatrix.needsUpdate = true;
  } };
}
