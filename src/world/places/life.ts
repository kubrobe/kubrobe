/**
 * What makes a place lived in: people, washing on the line, a clay oven, sheep, buses, fountains, football.
 * Each function adds to a place that is already built, in metres from the same centre.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, lamp, type PlaceContext } from './kit';
import { random } from './plants';
import { rough } from './surfaces';
import { carGeometry } from './car';
import { glow } from '../streets';

type Pose = 'walk' | 'stand' | 'sit' | 'run';
/** x, z, which way they face, what they do, and optionally the colour of the coat. */
export type Someone = [x: number, z: number, ry: number, pose?: Pose, coat?: string];

const flat = (g: THREE.BufferGeometry, c: [number, number, number]) => {
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  p.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.attributes.position!.count }, () => c).flat(), 3));
  return p;
};
const limb = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r0: number, r1: number, seg: number) => {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
};

/** One figure in two parts: the coat, which takes a colour of its own, and everything else. Faces +z, 1.75 m tall. */
export function figure(pose: Pose, fine: boolean): [coat: THREE.BufferGeometry, rest: THREE.BufferGeometry] {
  type C = [number, number, number];
  const s = fine ? 9 : 6, coat: THREE.BufferGeometry[] = [], rest: THREE.BufferGeometry[] = [], W: C = [1, 1, 1], SEAM: C = [0.5, 0.5, 0.5], jeans: C = [0.04, 0.052, 0.085], shoe: C = [0.02, 0.018, 0.016], sole: C = [0.42, 0.4, 0.37], skin: C = [0.56, 0.34, 0.22], hair: C = [0.022, 0.016, 0.012];
  const sit = pose === 'sit', run = pose === 'run', lean = run ? 0.16 : pose === 'walk' ? 0.045 : 0, hip = sit ? 0.5 : 0.88, step = run ? 0.42 : pose === 'walk' ? 0.26 : 0.04;
  const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, s, Math.max(4, s - 3)).scale(sx, sy, sz).translate(x, y, z);
  /** A body part turned on a lathe, flattened front to back. */
  const turned = (list: [r: number, y: number][], deep: number, dy = 0) => new THREE.LatheGeometry(list.map(([r, y]) => new THREE.Vector2(r, y)), s + 4).scale(1, 1, deep).translate(0, dy, 0);
  for (const e of [-1, 1]) {
    const f = e * step, back = run && e < 0, foot = back ? 0.26 : 0;
    const knee: THREE.Vector3Tuple = sit ? [e * 0.11, hip, 0.42] : [e * 0.1, 0.47, f * 0.62 + (run ? 0.12 : 0.03)], heel: THREE.Vector3Tuple = sit ? [e * 0.11, 0.08, 0.46] : [e * 0.1, 0.09 + foot, f];
    rest.push(flat(limb([e * 0.088, hip, 0], knee, 0.092, 0.064, s), jeans), flat(ball(0.066, ...knee), jeans), flat(limb(knee, heel, 0.066, 0.052, s), jeans));
    rest.push(flat(ball(0.062, heel[0], foot + 0.052, heel[2] + 0.05, 0.82, 0.82, 2.05), shoe), flat(new THREE.BoxGeometry(0.092, 0.022, 0.25).translate(heel[0], foot + 0.011, heel[2] + 0.05), sole));
    const a: THREE.Vector3Tuple = [e * 0.196, hip + 0.52, lean], b: THREE.Vector3Tuple = [e * 0.24, hip + 0.25, lean - 0.03 - f * 0.5], c: THREE.Vector3Tuple = [e * (sit ? 0.12 : 0.226), hip + (run ? 0.36 : sit ? 0.16 : 0.03), lean + (sit ? 0.3 : 0.08) - f * 0.55];
    coat.push(flat(ball(0.073, ...a, 1, 0.95, 1), W), flat(limb(a, b, 0.066, 0.054, s), W), flat(ball(0.055, ...b), W), flat(limb(b, c, 0.054, 0.043, s), W));
    const d = new THREE.Vector3(...c).sub(new THREE.Vector3(...b)).normalize().multiplyScalar(0.05); rest.push(flat(ball(0.042, c[0] + d.x, c[1] + d.y, c[2] + d.z, 0.72, 1.35, 1), skin));
  }
  // jacket: hem, waist, chest, shoulders, collar
  const body = turned(sit ? [[0.168, 0.02], [0.158, 0.14], [0.176, 0.36], [0.186, 0.47], [0.15, 0.555], [0.075, 0.6]] : [[0.186, -0.16], [0.178, 0], [0.158, 0.16], [0.176, 0.37], [0.186, 0.47], [0.15, 0.555], [0.075, 0.6]], 0.64);
  body.rotateX(lean * 0.9).translate(0, hip, 0); coat.push(flat(body, W));
  const neck = lean * 0.95; coat.push(flat(turned([[0.076, 0], [0.084, 0.055], [0.07, 0.06]], 0.95, hip + 0.565).translate(0, 0, neck), SEAM));
  if (fine) coat.push(flat(new THREE.BoxGeometry(0.012, 0.6, 0.01).rotateX(lean * 0.9).translate(0, hip + 0.22, 0.119 + lean * 0.35), SEAM));
  rest.push(flat(limb([0, hip + 0.56, neck], [0, hip + 0.68, neck + 0.012], 0.054, 0.05, s), skin));
  // the head: skull, jaw, nose, ears, hair
  const y = hip + 0.765, z = neck + 0.022;
  rest.push(flat(ball(0.098, 0, y + 0.012, z, 0.88, 1.08, 1.02), skin), flat(ball(0.07, 0, y - 0.05, z + 0.026, 0.92, 0.95, 0.95), skin), flat(ball(0.015, 0, y - 0.006, z + 0.103, 0.8, 1.6, 1.1), skin));
  for (const e of [-1, 1]) { rest.push(flat(ball(0.022, e * 0.087, y - 0.002, z - 0.004, 0.4, 1.2, 0.8), skin)); if (fine) rest.push(flat(ball(0.0095, e * 0.034, y + 0.021, z + 0.091, 1.3, 0.8, 0.5), hair), flat(new THREE.BoxGeometry(0.034, 0.006, 0.01).translate(e * 0.034, y + 0.041, z + 0.092), hair)); }
  rest.push(flat(new THREE.SphereGeometry(0.108, s + 2, s, 0, 6.284, 0, 1.62).scale(0.92, 1.04, 1.05).rotateX(-0.5).translate(0, y + 0.022, z - 0.006), hair));
  return [mergeGeometries(coat)!, mergeGeometries(rest)!];
}

export const COATS = ['#1d2126', '#2b3a4e', '#6a2f2c', '#c9c3b4', '#39453a', '#7d6a4d', '#9aa3a8', '#b88a3a', '#4b2f45', '#e2dfd6', '#24506a', '#111317'];
/** People, drawn a pose at a time. `y` gives the ground under them. */
export function crowd(list: Someone[], fine: boolean, y: (x: number, z: number) => number, seed = 5, scale = 1) {
  const out = new THREE.Group(), rnd = random(seed), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  for (const pose of ['walk', 'stand', 'sit', 'run'] as const) {
    const some = list.filter((p) => (p[3] ?? 'walk') === pose);
    if (!some.length) continue;
    const [a, b] = figure(pose, fine), coats = new THREE.InstancedMesh(a, cloth, some.length), rest = new THREE.InstancedMesh(b, cloth, some.length); coats.userData['soft'] = rest.userData['soft'] = true;
    some.forEach(([x, z, ry, , coat], i) => {
      const h = scale * (0.93 + rnd() * 0.13);
      m.compose(new THREE.Vector3(x, y(x, z), z), q.setFromAxisAngle(up, ry), new THREE.Vector3(h, h, h));
      coats.setMatrixAt(i, m); rest.setMatrixAt(i, m); coats.setColorAt(i, c.set(coat ?? COATS[(rnd() * COATS.length) | 0]!));
    });
    for (const o of [coats, rest]) { o.castShadow = true; o.receiveShadow = true; o.computeBoundingSphere(); out.add(o); }
  }
  return out;
}

/** A city bus: 12 m, low floor, dark glass all round. */
function bus(k: Kit, x: number, y: number, z: number, ry: number, paint: THREE.Material, night: { value: number }) {
  const glass = busGlass ??= lamp(new THREE.MeshStandardMaterial({ color: '#141a20', roughness: 0.12, metalness: 0.5 }), night, '#ffe2b0', 1.1), white = busTrim ??= new THREE.MeshStandardMaterial({ color: '#dfe1e0', roughness: 0.5 }), black = busBlack ??= new THREE.MeshStandardMaterial({ color: '#101112', roughness: 0.8 });
  const at = (a: number, b: number): [number, number] => [x + Math.cos(ry) * a + Math.sin(ry) * b, z - Math.sin(ry) * a + Math.cos(ry) * b];
  const b = (m: THREE.Material, w: number, h: number, d: number, a: number, Y: number, c: number) => { const [px, pz] = at(a, c); k.box(m, w, h, d, px, y + Y, pz, ry); };
  b(paint, 11.8, 1.1, 2.5, 0, 0.32, 0); b(glass, 11.7, 1.15, 2.44, 0, 1.42, 0); b(paint, 11.8, 0.42, 2.5, 0, 2.55, 0); b(white, 9, 0.24, 1.9, -0.6, 2.97, 0); b(black, 11.4, 0.14, 2.3, 0, 0.2, 0);
  for (let i = 0; i < 7; i++) b(paint, 0.12, 1.15, 2.52, -5.8 + i * 1.75, 1.42, 0);
  for (const a of [-3.4, 3.5]) for (const s of [-1, 1]) { const [px, pz] = at(a, s * 1.1), g = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 18); g.rotateX(Math.PI / 2); k.put(black, g, k.at(px, y + 0.48, pz, ry)); }
  for (const s of [-0.85, 0.85]) b(white, 0.06, 0.2, 0.34, 5.9, 0.62, s);
}
/** Puts a bus in the nearest driving lane, pointing the way the lane runs. */
function stop(ctx: PlaceContext, k: Kit, at: readonly [number, number], x: number, z: number, Y: (x: number, z: number) => number, paint: THREE.Material) {
  const l = ctx.lane(at[0] + x, at[1] + z); if (!l) return;
  bus(k, l.x - at[0], Y(l.x - at[0], l.z - at[1]), l.z - at[1], Math.atan2(-l.dz, l.dx), paint, ctx.night);
}
let busGlass: THREE.Material | undefined, busTrim: THREE.Material | undefined, busBlack: THREE.Material | undefined;

const mat = (color: string, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const TURN = 2.13; // as in hood.ts

/** The neighbourhood: neighbours, children on the playground, washing, a tapchan under the vine, a clay oven, sheep, hens. */
export function hoodLife(ctx: PlaceContext) {
  const k = new Kit(ctx), { noise, fine } = ctx, rnd = random(31), all = new THREE.Group(), wood = rough(noise, '#6b5138', 0.6), iron = mat('#3f3d3b', 0.6, 0.5), clay = rough(noise, '#a8876a', 0.5), Y = 0.16;
  all.add(crowd([
    [-20.6, 11.4, 1.7], [-19.8, 11.5, 1.6, 'walk', '#8a3a2f'], [18.2, -5, 0.1], [17.6, 21, 3.1, 'walk', '#c9c3b4'], [-30, -12.6, 1.5], [-29.2, -12.2, 1.5, 'walk', '#6a2f2c'], [36, -16, 4.6], [9.2, 10.15, 3.14, 'sit'], [8.6, 10.15, 3.14, 'sit', '#9aa3a8'], [-3.2, 10.15, 3.14, 'sit', '#4b2f45'],
    [15.6, 9.2, 2.2, 'stand'], [15.2, 10, 0.6, 'stand', '#24506a'], [-26, 21.6, 0.4, 'stand', '#b88a3a'], [38.5, 31, 4, 'stand'], [22, -28.2, 0.2, 'stand'], [-54, 16.6, 1.2], [-86, -13.6, 1.6], [19.2, 58, 0.2], [18.6, 57.2, 0.1, 'walk', '#7d6a4d'],
  ], fine, () => Y, 3));
  // children: smaller, brighter, faster
  all.add(crowd([[-8.4, 5.4, 2.2, 'run', '#b8401f'], [-14.6, -0.8, 1.1, 'run', '#c8932a'], [2.6, -1.6, 4.4, 'run', '#2f8f6a'], [-7.4, -5, 0.4, 'stand', '#24458f'], [-16.4, 4.6, 2.8, 'stand', '#a02a20'], [6.4, 2.2, 5.2, 'run', '#7a4a9a'], [-10.4, -4.4, 3.4, 'run', '#d8d3c4'], [-12.3, -2.35, 0, 'sit', '#b8401f']], fine, () => Y + 0.16, 8, 0.68));
  // washing between two poles, one line to a yard
  const cloths = ['#d9d6cc', '#8fa7bd', '#b0564a', '#c9b27a', '#5f7a6a', '#e6e3da', '#74627f', '#2f4a68'].map((c) => { const m = mat(c, 0.95); m.side = THREE.DoubleSide; return m; });
  const line = (x0: number, z0: number, x1: number, z1: number, n: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (const [x, z] of [[x0, z0], [x1, z1]] as const) { k.tube(iron, 0.04, 0.04, 2.1, x, Y, z, 6); k.box(iron, 0.05, 0.05, 0.9, x, Y + 2.05, z, ry); }
    for (const o of [-0.35, 0.35]) {
      const dx = Math.sin(ry) * o, dz = Math.cos(ry) * o;
      for (let s = 0; s < 6; s++) { const h = (t: number) => Y + 2.08 - Math.sin(t * Math.PI) * 0.12; k.beam(iron, [x0 + ((x1 - x0) * s) / 6 + dx, h(s / 6), z0 + ((z1 - z0) * s) / 6 + dz], [x0 + ((x1 - x0) * (s + 1)) / 6 + dx, h((s + 1) / 6), z0 + ((z1 - z0) * (s + 1)) / 6 + dz], 0.008, 3); }
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5 + (rnd() - 0.5) * 0.3) / n, w = Math.min(l / n - 0.1, 0.4 + rnd() * 0.9), h = 0.5 + rnd() * 0.75, g = new THREE.PlaneGeometry(w, h, 5, 5), p = g.attributes.position!;
        for (let v = 0; v < p.count; v++) p.setZ(v, Math.sin(p.getX(v) * 9 + i) * 0.03 * (0.5 - p.getY(v) / h) + (0.5 - p.getY(v) / h) * 0.12 * Math.sin(i * 2.1));
        g.computeVertexNormals(); k.put(cloths[(rnd() * cloths.length) | 0]!, g, k.at(x0 + (x1 - x0) * t + dx, Y + 2.06 - Math.sin(t * Math.PI) * 0.12 - h / 2, z0 + (z1 - z0) * t + dz, ry));
      }
    }
  };
  line(-28, 24, -28, 36, 9); line(27.6, 60, 27.6, 71, 8); line(3, -46, 14, -47, 8); line(-70, -24, -60, -25, 7); line(60, 40, 60, 50, 7); if (fine) { line(-8, 38, 2, 38, 8); line(-46, 52, -46, 62, 7); line(52, -30, 52, -42, 7); }
  // the tapchan: a wooden platform with cushions round a low table, a vine over it
  const tapchan = (x: number, z: number, ry: number) => {
    const at = (a: number, b: number): [number, number] => [x + Math.cos(ry) * a + Math.sin(ry) * b, z - Math.sin(ry) * a + Math.cos(ry) * b], b = (m: THREE.Material, w: number, h: number, d: number, a: number, y: number, c: number) => { const [px, pz] = at(a, c); k.box(m, w, h, d, px, Y + y, pz, ry); };
    b(wood, 2.6, 0.12, 2.2, 0, 0.42, 0); for (const a of [-1.2, 1.2]) for (const c of [-1, 1]) b(wood, 0.1, 0.42, 0.1, a, 0, c);
    for (const a of [-1.27, 1.27]) { b(wood, 0.07, 0.08, 2.2, a, 0.9, 0); for (let i = 0; i < 9; i++) b(wood, 0.035, 0.36, 0.035, a, 0.54, -1 + i * 0.25); } b(wood, 2.6, 0.08, 0.07, 0, 0.9, -1.07);
    b(cloths[2]!, 2.4, 0.09, 0.6, 0, 0.54, -0.72); b(cloths[7]!, 0.6, 0.09, 1.4, -0.9, 0.54, 0.25); b(cloths[3]!, 0.6, 0.09, 1.4, 0.9, 0.54, 0.25); b(wood, 0.8, 0.06, 0.8, 0, 0.78, 0.2); for (const a of [-0.32, 0.32]) for (const c of [-0.12, 0.52]) b(wood, 0.05, 0.24, 0.05, a, 0.54, c);
    const [tx, tz] = at(0.08, 0.2); k.lathe(cloths[5]!, [[0.05, 0], [0.11, 0.05], [0.1, 0.13], [0.03, 0.17]], tx, Y + 0.84, tz, 10);
    for (const a of [-2, 2]) for (const c of [-1.8, 1.8]) { const [px, pz] = at(a, c); k.tube(iron, 0.035, 0.035, 2.5, px, Y, pz, 6); } for (let i = 0; i < 7; i++) b(iron, 0.03, 0.03, 3.7, -2 + i * 0.667, 2.5, 0); for (const c of [-1.8, 0, 1.8]) b(iron, 4.1, 0.03, 0.03, 0, 2.47, c);
    for (let i = 0; i < 26; i++) { const [px, pz] = at(-2 + rnd() * 4, -1.8 + rnd() * 3.6), [qx, qz] = at(-2 + rnd() * 4, -1.8 + rnd() * 3.6); k.beam(wood, [px, Y + 2.54, pz], [px + (qx - px) * 0.35, Y + 2.56 + rnd() * 0.1, pz + (qz - pz) * 0.35], 0.014, 3); }
  };
  tapchan(-6.4, 34.5, 0.2); tapchan(60, -30, 1.4); if (fine) tapchan(28, 45, 0.1);
  // clay ovens with a black mouth, and stacked firewood
  const soot = mat('#0c0908', 1);
  for (const [x, z, r] of [[-26.4, 40, 0.4], [4.6, 40.5, 2.8], [59, -44, 1]] as const) { k.lathe(clay, [[0.95, 0], [0.98, 0.5], [0.82, 1.0], [0.46, 1.3], [0.34, 1.34]], x, Y, z, 18); k.tube(soot, 0.33, 0.33, 0.02, x, Y + 1.33, z, 16); k.box(clay, 1.5, 0.9, 0.8, x + Math.sin(r) * 1.4, Y, z + Math.cos(r) * 1.4, r); }
  for (const [x, z, ry, n] of [[-15.2, 40, 1.57, 9], [11, 48, 1.57, 8], [-33.4, -26, 1.57, 9]] as const) for (let i = 0; i < n * (fine ? 5 : 2); i++) { const g = new THREE.CylinderGeometry(0.07 + rnd() * 0.05, 0.08, 0.9, 6); g.rotateX(Math.PI / 2); const u = (i % n) * 0.22 - n * 0.11; k.put(wood, g, k.at(x + Math.cos(ry) * u, Y + 0.1 + ((i / n) | 0) * 0.17, z - Math.sin(ry) * u, ry + (rnd() - 0.5) * 0.12)); }
  // water tanks on legs, a satellite dish or two, tyres painted for flowers
  const tank = rough(noise, '#5b7a8c', 0.5, 0.6, 0.3); for (const [x, z] of [[-32.4, 38.5], [9.8, 62], [64, 20]] as const) { for (const a of [-0.7, 0.7]) for (const b of [-0.7, 0.7]) k.tube(iron, 0.05, 0.05, 2.6, x + a, Y, z + b, 5); k.tube(tank, 0.85, 0.85, 1.5, x, Y + 2.6, z, 18); }
  const tyre = cloths.filter((_, i) => i !== 5); for (let i = 0; i < 7; i++) { const g = new THREE.TorusGeometry(0.34, 0.13, 6, 14, Math.PI); k.put(tyre[i % tyre.length]!, g, k.at(-1 + i * 0.95, Y, -19.3, 0.04)); }
  // sheep in a yard, hens by a fence
  const wool = rough(noise, '#b9ad98', 0.6, 1), face = mat('#2a211b', 1);
  for (const [x, z, ry] of [[-68, 28, 0.4], [-69.6, 30, 2.2], [-67, 31.4, 1.1], [-70.2, 26.2, 5], [-68.8, 33, 3.4], [-24, 46, 0.9], [-22.6, 47.4, 4]] as const) {
    const b = new THREE.IcosahedronGeometry(0.42, 2); b.scale(0.8, 0.82, 1.25); b.translate(0, 0.66, 0); k.put(wool, b, k.at(x, Y, z, ry)); const h = new THREE.IcosahedronGeometry(0.15, 1); h.scale(0.8, 1, 1.35); h.translate(0, 0.84, 0.62); k.put(face, h, k.at(x, Y, z, ry));
    for (const a of [-0.17, 0.17]) for (const c of [-0.3, 0.3]) k.put(face, new THREE.CylinderGeometry(0.035, 0.03, 0.42, 5).translate(a, 0.21, c), k.at(x, Y, z, ry));
  }
  if (fine) for (let i = 0; i < 9; i++) { const x = -10 + rnd() * 9, z = 50 + rnd() * 6, ry = rnd() * 6, m = [cloths[5]!, clay, soot][i % 3]!, b = new THREE.IcosahedronGeometry(0.14, 1); b.scale(0.8, 0.9, 1.3); b.translate(0, 0.2, 0); k.put(m, b, k.at(x, Y, z, ry)); k.put(m, new THREE.ConeGeometry(0.07, 0.22, 6).translate(0, 0.36, 0.14), k.at(x, Y, z, ry)); }
  // a bicycle against the kiosk wall, a cart of boxes
  const wheel = (x: number, z: number, ry: number, r = 0.33) => k.put(iron, new THREE.TorusGeometry(r, 0.022, 5, 22), k.at(x, Y + r, z, ry));
  for (const [x, z, ry] of [[-25.4, 12, 0.3], [15.9, 12.6, 1.4]] as const) { wheel(x - Math.cos(ry) * 0.5, z + Math.sin(ry) * 0.5, ry); wheel(x + Math.cos(ry) * 0.5, z - Math.sin(ry) * 0.5, ry); const p = (a: number, y: number): THREE.Vector3Tuple => [x + Math.cos(ry) * a, Y + y, z - Math.sin(ry) * a]; for (const [a, b] of [[p(-0.5, 0.33), p(-0.05, 0.36)], [p(-0.05, 0.36), p(-0.22, 0.86)], [p(-0.22, 0.86), p(0.36, 0.84)], [p(-0.05, 0.36), p(0.36, 0.84)], [p(0.36, 0.95), p(0.5, 0.33)]] as const) k.beam(cloths[7]!, a, b, 0.02, 5); }
  all.add(k.finish()); all.rotation.y = TURN;
  const out = new THREE.Group(); out.add(all); return out;
}

/** The campus in Tashkent: more students between classes, a match on the pitch, bicycles, a bus at the gate. */
export function campusLife(ctx: PlaceContext, at: readonly [number, number]) {
  const k = new Kit(ctx), { fine } = ctx, rnd = random(19), all = new THREE.Group(), list: Someone[] = [];
  const row = (x0: number, z0: number, x1: number, z1: number, n: number, off = 1.6) => { for (let i = 0; i < n; i++) { const t = rnd(), a = Math.atan2(x1 - x0, z1 - z0) + (rnd() < 0.5 ? Math.PI : 0); list.push([x0 + (x1 - x0) * t + (rnd() - 0.5) * off, z0 + (z1 - z0) * t + (rnd() - 0.5) * off, a]); } };
  row(96, -30, 126, -8, fine ? 14 : 6, 3); row(80, -36, 98, -18, fine ? 12 : 5, 5); row(20, 6, 74, -40, fine ? 16 : 6, 5); row(-50, 118, 120, -8, fine ? 26 : 8, 2.4); row(0, 20, -50, 40, fine ? 10 : 3, 6);
  for (let i = 0; i < (fine ? 7 : 3); i++) { const x = 30 + rnd() * 50, z = -30 + rnd() * 32, a = rnd() * 6; for (let j = 0; j < 3; j++) list.push([x + Math.cos(a + j * 2.1) * 0.7, z + Math.sin(a + j * 2.1) * 0.7, Math.atan2(-Math.cos(a + j * 2.1), -Math.sin(a + j * 2.1)), 'stand']); }
  all.add(crowd(list, fine, () => 0.05, 12));
  all.add(glow(([[96, -20], [86, 0], [68, 16], [44, 16], [18, 19], [-8, 8], [24, -38], [50, -44], [92, -62], [-22, 30], [-44, 42], [88, -26], [93, -46], [62, -12], [66, -30]] as const).map(([x, z]) => ({ x, y: 0, z, a: 0, high: 4.6, out: 0, wide: 19 })), ctx.night));
  const teal = mat('#2d7f86', 0.4), white = mat('#dfe0dd', 0.4); const low = ctx.height(...at) + 0.12, Y = (x: number, z: number) => ctx.surface(at[0] + x, at[1] + z) - low; stop(ctx, k, at, 131, -2, Y, teal); stop(ctx, k, at, 40, 76, Y, white);
  all.add(k.finish());
  return all;
}

/** Amir Temur square: walkers on every path, two rings of fountains, beds of flowers, buses on the ring road. */
export function squareLife(ctx: PlaceContext, at: readonly [number, number]) {
  const k = new Kit(ctx), { noise, fine } = ctx, rnd = random(23), all = new THREE.Group(), g0 = ctx.height(...at), Y = (x: number, z: number) => ctx.surface(x + at[0], z + at[1]) - g0 + 0.12, list: Someone[] = [];
  for (const [r, n] of [[15, 10], [20, 14], [47, 34], [82, 40]] as const) for (let i = 0; i < (fine ? n : n / 3); i++) { const a = rnd() * 6.283, q = r + (rnd() - 0.5) * 3; list.push([Math.cos(a) * q, Math.sin(a) * q, -a + (rnd() < 0.5 ? 0 : Math.PI), rnd() < 0.75 ? 'walk' : 'stand']); }
  for (let i = 0; i < (fine ? 60 : 16); i++) { const a = ((i % 8) / 8) * 6.283, r = 26 + rnd() * 62, o = (rnd() - 0.5) * 3.6; list.push([Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o, Math.PI / 2 - a + (rnd() < 0.5 ? 0 : Math.PI)]); }
  for (let i = 0; i < (fine ? 26 : 8); i++) list.push([196 + rnd() * 26, -22 + rnd() * 44, rnd() * 6]);
  all.add(crowd(list, fine, Y, 4));
  // flowers: beds in three colours round the rider, bright from any height
  const beds = ['#a8322c', '#c9962e', '#d9d3c4', '#7b3f77'].map((c) => rough(noise, c, 0.9, 1)), n = fine ? 220 : 80;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, ring = i % 3, g = new THREE.IcosahedronGeometry(0.42, 1); g.scale(1, 0.55, 1); g.translate(Math.cos(a) * (24.4 + ring * 1.1), 0.42, Math.sin(a) * (24.4 + ring * 1.1)); k.put(beds[(ring + ((i / 14) | 0)) % beds.length]!, g); }
  // eight fountains with a crown of water
  const rim = rough(noise, '#b3aa9a', 0.3, 0.5), pool = mat('#1c4552', 0.06, 0.4), spray = new THREE.MeshStandardMaterial({ color: '#e8f1f4', roughness: 0.3, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 6.283, x = Math.cos(a) * 36, z = Math.sin(a) * 36; k.lathe(rim, [[2.9, 0], [2.9, 0.62], [2.55, 0.62], [2.5, 0.3]], x, 0.12, z, 28); k.tube(pool, 2.55, 2.55, 0.04, x, 0.52, z, 28); k.lathe(spray, [[0.08, 0], [0.16, 1.4], [0.42, 2.3], [0.95, 2.1], [1.5, 1.1], [1.75, 0]], x, 0.56, z, 18); if (fine) k.lathe(spray, [[0.05, 0], [0.1, 2.2], [0.3, 3], [0.6, 2.4], [0.8, 0.9]], x, 0.56, z, 12); }
  const teal = mat('#2d7f86', 0.4), white = mat('#dfe0dd', 0.4), red = mat('#8f2a24', 0.4);
  [[104, 1.1, teal], [106, 2.6, white], [103, 4.0, teal], [107, 5.2, red]].forEach(([r, a, m]) => { const x = Math.cos(a as number) * (r as number), z = Math.sin(a as number) * (r as number); stop(ctx, k, at, x * 1.25, z * 1.25, (p, q) => Y(p, q) - 0.1, m as THREE.Material); });
  // kiosks with striped awnings along the outer path
  for (let i = 0; i < 6; i++) { const a = 0.4 + i * 1.05, x = Math.cos(a) * 88, z = Math.sin(a) * 88, y = Y(x, z) - 0.1; k.box(white, 2.6, 2.5, 2, x, y, z, Math.PI / 2 - a); k.box(i % 2 ? red : teal, 3.2, 0.14, 3.2, x, y + 2.5, z, Math.PI / 2 - a); }
  all.add(k.finish());
  return all;
}

/** Suwon: students on the slopes, a football match under the lights, buses and scooters by the gate. */
export function suwonLife(ctx: PlaceContext, at: readonly [number, number]) {
  const k = new Kit(ctx), { fine } = ctx, rnd = random(29), all = new THREE.Group(), g0 = ctx.height(...at), Y = (x: number, z: number) => ctx.surface(x + at[0], z + at[1]) - g0 + 0.1, list: Someone[] = [];
  for (const [x, z, r, n] of [[-46, -52, 26, 24], [20, 60, 40, 22], [40, 190, 40, 26], [110, 40, 40, 16], [0, 280, 46, 20], [90, 300, 40, 18], [-60, 140, 30, 14]] as const) for (let i = 0; i < (fine ? n : n / 3); i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r; list.push([x + Math.cos(a) * q, z + Math.sin(a) * q, rnd() * 6.283, rnd() < 0.7 ? 'walk' : 'stand']); }
  all.add(crowd(list, fine, Y, 6));
  const team: Someone[] = []; for (let i = 0; i < 22; i++) team.push([-141 + (rnd() - 0.5) * 92, 224 + (rnd() - 0.5) * 58, rnd() * 6.283, 'run', i % 2 ? '#c8392c' : '#e8e6df']); for (let i = 0; i < 10; i++) team.push([-142 + (rnd() - 0.5) * 78, 291 + (rnd() - 0.5) * 36, rnd() * 6.283, 'run', i % 2 ? '#2f63b5' : '#d8b23a']);
  all.add(crowd(team, fine, (x, z) => Y(x, z) + 0.25, 9));
  const blue = mat('#1f5fa8', 0.4), green = mat('#3f8f3f', 0.4), red = mat('#b03026', 0.4);
  for (const [x, z, m] of [[58, 362, blue], [20, 366, green], [-70, 372, red], [205, 120, green]] as const) stop(ctx, k, at, x, z, Y, m);
  all.add(k.finish());
  return all;
}

/** Namsan: visitors on the terraces, the fence of padlocks, telescopes, lanterns on the way up, cars on the summit road. */
export function namsanLife(ctx: PlaceContext, at: readonly [number, number]) {
  const k = new Kit(ctx), { fine, night } = ctx, rnd = random(37), all = new THREE.Group(), g0 = ctx.height(...at), Y = (x: number, z: number) => ctx.surface(x + at[0], z + at[1]) - g0, list: Someone[] = [], steel = mat('#8d9296', 0.4, 0.7), warm = lamp(mat('#d8c9a4', 0.6), night, '#ffb45c', 5);
  for (let i = 0; i < (fine ? 70 : 20); i++) { const a = rnd() * 6.283, r = 30.5 + rnd() * 5.5; list.push([Math.cos(a) * r, Math.sin(a) * r, rnd() * 6.283, rnd() < 0.5 ? 'stand' : 'walk']); }
  all.add(crowd(list, fine, () => 1.15, 14));
  const plaza: Someone[] = []; for (let i = 0; i < (fine ? 46 : 12); i++) plaza.push([44 + rnd() * 36, -10 + rnd() * 16, rnd() * 6.283, rnd() < 0.4 ? 'stand' : 'walk']); const py = Y(40, 0) + 1.25; all.add(crowd(plaza, fine, () => py, 15));
  // padlocks in every colour on the terrace railing
  const locks = ['#b03a2e', '#c9962e', '#2f63b5', '#d9d3c4', '#3f8f5a', '#8a4a9a', '#c2703a'].map((c) => mat(c, 0.35, 0.3)), n = fine ? 900 : 200;
  for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.283; k.tube(steel, 0.05, 0.05, 1.25, Math.cos(a) * 36.4, 1.1, Math.sin(a) * 36.4, 5); } for (const y of [1.5, 1.95, 2.35]) k.put(steel, new THREE.TorusGeometry(36.4, 0.035, 4, 120).rotateX(Math.PI / 2).translate(0, y, 0));
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, y = 1.25 + rnd() * 1.05, s = 0.1 + rnd() * 0.12; k.put(locks[(rnd() * locks.length) | 0]!, new THREE.BoxGeometry(s, s * 1.2, 0.07), k.at(Math.cos(a) * 36.5, y, Math.sin(a) * 36.5, Math.PI / 2 - a)); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, x = Math.cos(a) * 34.6, z = Math.sin(a) * 34.6; k.tube(steel, 0.06, 0.05, 1.3, x, 1.1, z, 6); k.box(steel, 0.22, 0.24, 0.6, x, 2.4, z, Math.PI / 2 - a); }
  // paper lanterns along the plaza
  for (let i = 0; i < 24; i++) { const x = 42 + (i % 12) * 3.1, z = i < 12 ? -11 : 7; k.tube(steel, 0.05, 0.04, 3, x, py, z, 5); k.put(warm, new THREE.SphereGeometry(0.34, 10, 8).scale(1, 1.2, 1).translate(x, py + 3.1, z)); }
  all.add(k.finish());
  const cars: [number, number, number, string][] = [[88, -14, 1.5, '#e4e5e5'], [91, -8, 1.5, '#1b1d20'], [94, -2, 1.5, '#8a8e92'], [97, 4, 1.5, '#7a2a24']], body = new THREE.InstancedMesh(carGeometry(fine), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.25 }), cars.length), m = new THREE.Matrix4();
  cars.forEach(([x, z, a, p], i) => { body.setMatrixAt(i, m.makeRotationY(a).setPosition(x, Y(x, z) + 0.05, z)); body.setColorAt(i, new THREE.Color(p)); }); body.castShadow = true; body.computeBoundingSphere(); all.add(body);
  return all;
}
