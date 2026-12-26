/** Amir Temur square in Tashkent: Hotel Uzbekistan curving round one side, the rider in the park, the Forums Palace, the chimes and the Timurid museum. */
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { file } from '../atlas';
import { Kit, lamp, type PlaceContext } from './kit';
import { HOTEL, SQUARE } from './tashkent';
import { pavers, plaster, rough, rubber } from './surfaces';

export const PALACE: [number, number] = [257, 186], MUSEUM: [number, number] = [-43, -275], CHIMES: [number, number] = [29, 180];
/** What stands here already, for the mapped buildings and trees that must step aside. */
export const offSquare = (x: number, z: number, tree: boolean) => {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), ray = Math.abs(((a / (Math.PI / 4) + 8.5) % 1) - 0.5) * (Math.PI / 4) * r;
  return Math.hypot(x + SQUARE[0] - HOTEL[0], z + SQUARE[1] - HOTEL[1]) > 66 && Math.hypot(x - PALACE[0], z - PALACE[1]) > 84 && Math.hypot(x - MUSEUM[0], z - MUSEUM[1]) > 50 && Math.hypot(x - CHIMES[0], z - CHIMES[1]) > 26
    && (tree ? r > 24 && Math.abs(r - 47) > 3.5 && Math.abs(r - 82) > 3.5 && ray > 4 : r > 95);
};

export async function square(ctx: PlaceContext) {
  const font = new Font(await (await fetch(file('letters.json'))).json());
  const k = new Kit(ctx), { noise, fine } = ctx, g0 = ctx.height(...SQUARE), Y = (x: number, z: number) => ctx.height(x + SQUARE[0], z + SQUARE[1]) - g0;
  const cream = plaster(noise, '#d8cfbd', '#b9ae9a', 0.12, 0.85), white = plaster(noise, '#e3dfd6', '#bdb6a8', 0.1, 0.8), ochre = rough(noise, '#8d6a45', 0.4), marble = rough(noise, '#dedad0', 0.18, 0.45);
  const glass = lamp(new THREE.MeshStandardMaterial({ color: '#23313c', roughness: 0.1, metalness: 0.55 }), ctx.night, '#ffcf8f', 1.4);
  const dark = new THREE.MeshStandardMaterial({ color: '#15191c', roughness: 0.6 }), pinkish = rough(noise, '#c79f8d', 0.25), gold = new THREE.MeshStandardMaterial({ color: '#b98d3c', roughness: 0.35, metalness: 0.8 });
  const bronze = new THREE.MeshStandardMaterial({ color: '#4d4a35', roughness: 0.42, metalness: 0.75 }), granite = rough(noise, '#7d4438', 0.3, 0.35), stone = rough(noise, '#a89f90', 0.3);

  // ---- the hotel: a slab bent towards the square, every room behind its own concrete screen ----
  const [hx, hz] = [HOTEL[0] - SQUARE[0], HOTEL[1] - SQUARE[1]], hy = Y(hx - 20, hz), R = 150, bays = 28, floors = 17, F = 3.35, low = 9.4, arc = 0.315, B = (2 * arc * R) / bays, turn = 0.04;
  /** A point on the curved front: bay position 0..bays, height, metres outwards. */
  const front = (u: number, out: number): [number, number, number] => { const a = ((u / bays) * 2 - 1) * arc + turn, r = R - out; return [hx - R + 8 + Math.cos(a) * r, hz + Math.sin(a) * r, a]; };
  const piece = (mat: THREE.Material, u: number, y: number, out: number, w: number, h: number, d: number) => { const [x, z, a] = front(u, out); k.box(mat, w, h, d, x, hy + y, z, -Math.PI / 2 - a); };
  const cell = (odd: boolean) => { // one room: slab, fins, a part-height screen that shifts from floor to floor
    const list: THREE.BufferGeometry[] = [], b = (w: number, h: number, d: number, x: number, y: number, z: number) => list.push(new THREE.BoxGeometry(w, h, d).translate(x + w / 2 - B / 2, y + h / 2, z + d / 2));
    b(B, 0.34, 1.25, 0, 0, 0); b(0.24, F, 1.25, 0, 0, 0); b(0.16, F, 1.05, B * 0.5, 0, 0);
    const s = odd ? 0 : B * 0.5; b(B * 0.5, 1.2, 0.16, s, 0.34, 1.05); b(B * 0.5, 0.5, 0.16, s, F - 0.55, 1.05); b(B * 0.18, F, 0.14, s + B * 0.16, 0, 1.05);
    return mergeGeometries(list)!;
  };
  const cells = [cell(false), cell(true)], insets = [new THREE.BoxGeometry(B * 0.46, 1.1, 0.12), new THREE.BoxGeometry(B * 0.94, F - 0.4, 0.05)], group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const many = (g: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number][]) => { // u, y, out
    const mesh = new THREE.InstancedMesh(g, mat, at.length);
    at.forEach(([u, y, out], i) => { const [x, z, a] = front(u, out); mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, hy + y, z), q.setFromAxisAngle(up, -Math.PI / 2 - a), one)); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
  };
  const grid = (test: (i: number, f: number) => boolean) => { const out: [number, number, number][] = []; for (let i = 0; i < bays; i++) for (let f = 0; f < floors; f++) if (test(i, f)) out.push([i + 0.5, low + f * F, 0]); return out; };
  many(cells[0]!, cream, grid((i, f) => (i + f) % 2 === 0)); many(cells[1]!, cream, grid((i, f) => (i + f) % 2 === 1));
  many(insets[1]!, glass, grid(() => true).map(([u, y]) => [u, y + F / 2 + 0.2, 0.03])); many(insets[0]!, ochre, grid((i, f) => (i * 7 + f * 3) % 5 < 3).map(([u, y]) => [u + (Math.round(u + y) % 2 ? 0.23 : -0.23), y + F - 1.05, 0.18]));
  const H = low + floors * F;
  for (let i = 0; i < bays; i++) { // the slab behind, its plain back with strips of windows, the plinth and the crown
    piece(white, i + 0.5, 0, -7.4, B * 1.12, H + 7, 14.6); piece(dark, i + 0.5, low - 0.7, 0.4, B * 1.02, 0.7, 1.7);
    for (let f = 0; f < floors; f += 1) piece(glass, i + 0.5, low + f * F + 1, -14.75, B * 0.62, 1.6, 0.12);
    piece(cream, i + 0.5, H, 0.5, B * 1.02, 0.9, 1.9); piece(glass, i + 0.5, H + 0.9, 0.2, B, 2.5, 0.3); piece(pinkish, i + 0.5, H + 3.4, 0.4, B * 1.02, 1.5, 1.3); piece(white, i + 0.5, H + 4.9, 0.3, B * 1.02, 2.2, 1.6);
    for (const o of [0, 0.5]) piece(white, i + o, H + 0.9, 0.35, 0.22, 2.5, 0.5);
    piece(glass, i + 0.5, 0.4, 0.1, B, low - 1.4, 0.3); piece(white, i, 0, 0.7, 0.62, low - 0.5, 1.3); piece(white, i + 0.5, 0, 0.55, 0.2, low - 0.7, 0.3); piece(stone, i + 0.5, 0, 1.4, B * 1.02, 0.45, 3);
  }
  for (const u of [-0.32, bays + 0.32]) { piece(white, u, 0, -6.4, 2.2, H + 7.6, 17.6); piece(cream, u + (u < 0 ? -0.36 : 0.36), 6, -7, 0.2, H - 4, 9); }
  for (const [u, w, h] of [[8, 11, 4.2], [14, 16, 6.4], [20.5, 9, 3.6]] as const) { piece(cream, u, H + 7, -7, w, h, 9); piece(stone, u, H + 7 + h, -7, w + 0.8, 0.3, 9.8); }
  for (let i = 0; i < 9; i++) piece(stone, 2 + i * 3, H + 7, -9 + (i % 3) * 2, 2, 1.3, 1.4);
  for (const u of [5, 23.6]) { const [x, z] = front(u, -7); k.beam(bronze, [x, hy + H + 7, z], [x, hy + H + 17, z], 0.12, 5); }
  [...'HOTEL UZBEKISTAN'].forEach((ch, i, all) => { // letters on the roof edge, each turned with the curve
    if (ch === ' ') return;
    const g = new TextGeometry(ch, { font, size: 4.1, depth: 0.5, curveSegments: 3 }); g.computeBoundingBox(); g.translate(-(g.boundingBox!.max.x + g.boundingBox!.min.x) / 2, 0, 0);
    const [x, z, a] = front(bays / 2 + ((i - (all.length - 1) / 2) * 4.5) / B, 0.9); g.applyMatrix4(k.at(x, hy + H + 8, z, -Math.PI / 2 - a)); k.put(gold, g);
  });
  // the low hall in front, its arched porch, steps, flagpoles
  for (let i = 0; i < 16; i++) { const u = 6 + i; piece(glass, u + 0.5, 0.5, 9, B * 1.02, 4.2, 14); piece(white, u + 0.5, 4.7, 9.2, B * 1.06, 1.1, 17); piece(white, u, 0.3, 17, 0.5, 4.5, 0.7); const g = new THREE.TorusGeometry(B * 0.46, 0.16, 5, 12, Math.PI), [x, z, a] = front(u + 0.5, 17.4); g.applyMatrix4(k.at(x, hy + 3.1, z, -Math.PI / 2 - a)); k.put(white, g); piece(stone, u + 0.5, 0, 13, B * 1.1, 0.5, 26); }
  for (let i = 0; i < 5; i++) piece(stone, 14, 0, 24 + i * 1.1, 34, 0.5 - i * 0.09, 1.2);
  { const [x, z, a] = front(14, 23), g = new THREE.CylinderGeometry(7, 7, 9, 28, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.scale(1, 0.42, 1); g.rotateY(Math.PI / 2); g.applyMatrix4(k.at(x, hy + 4.4, z, -Math.PI / 2 - a)); const dbl = white.clone(); dbl.side = THREE.DoubleSide; dbl.onBeforeCompile = white.onBeforeCompile; dbl.customProgramCacheKey = () => 'plaster2'; k.put(dbl, g); for (const s of [-1, 1]) for (const o of [19, 27]) { const w = front(14 + (s * 6.6) / B, o); k.box(white, 0.8, 4.6, 0.8, w[0], hy, w[1], -a); } }
  for (let i = 0; i < 6; i++) { const [x, z] = front(3 + i * 0.9, 27); k.beam(marble, [x, hy, z], [x, hy + 11, z], 0.07, 6); k.box([ochre, glass, pinkish][i % 3]!, 0.05, 1.3, 2, x, hy + 9.5, z + 1); }

  // ---- the park and the rider ----
  const path = pavers(noise), lawn = rubber(noise, '#3f4a22'), bed = rough(noise, '#8a3a34', 0.9), hedge = rough(noise, '#2d3a1c', 1.1);
  const disc = (mat: THREE.Material, r0: number, r1: number, y: number, seg = 96) => { const g = new THREE.RingGeometry(r0, r1, seg, 1); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const u = g.attributes.uv!; for (let i = 0; i < u.count; i++) u.setXY(i, 0, 9); k.put(mat, g); };
  disc(lawn, 0, 94, 0.1); disc(path, 0, 22, 0.16); disc(path, 44.5, 49.5, 0.16); disc(path, 80, 84.5, 0.16); disc(bed, 24, 27, 0.2); disc(hedge, 50.2, 51, 0.5); disc(path, 92, 96, 0.14);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(path, 74, 0.15, 5.4, Math.cos(a) * 58, 0.02, Math.sin(a) * 58, -a); for (const s of [-1, 1]) for (const r of [30, 40, 56, 66, 74]) { const x = Math.cos(a) * r - Math.sin(a) * 3.6 * s, z = Math.sin(a) * r + Math.cos(a) * 3.6 * s; if (r % 4 === 0) { k.tube(dark, 0.07, 0.05, 4.2, x, 0, z, 6); const g = new THREE.SphereGeometry(0.24, 8, 6); g.translate(x, 4.35, z); k.put(glass, g); } else if (fine) { k.box(ochre, 0.5, 0.45, 1.9, x, 0.1, z, -a); } } }
  if (fine) for (const [r, n] of [[24, 40], [51, 0], [79, 72]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, g = new THREE.IcosahedronGeometry(0.75, 1); g.scale(1.1, 0.85, 1.1); g.translate(Math.cos(a) * r, 0.6, Math.sin(a) * r); k.put(hedge, g); }
  k.tube(granite, 13, 12, 0.6, 0, 0.1, 0, 48); k.tube(granite, 9, 9, 0.6, 0, 0.7, 0, 48); k.tube(granite, 6.4, 6.4, 0.5, 0, 1.3, 0, 48);
  k.box(granite, 6.5, 5.6, 3.8, 0, 1.7, 0); k.box(stone, 7.4, 0.5, 4.6, 0, 7.3, 0); k.box(granite, 6.9, 0.5, 4.1, 0, 7.8, 0); for (const s of [-1, 1]) k.box(gold, 3.4, 1.5, 0.08, 0, 4, s * 1.93);
  const cap = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r0: number, r1: number) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r1, r0, D.length(), 12, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, D.clone().normalize())); g.translate(A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2); k.put(bronze, g); };
  const ball = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const g = new THREE.SphereGeometry(1, 16, 12); g.scale(sx, sy, sz); g.translate(x, y, z); k.put(bronze, g); };
  ball(0, 11.4, 0, 2.2, 1.0, 0.85); ball(-1.5, 11.6, 0, 1.0, 1.05, 0.85); ball(1.4, 11.5, 0, 1.05, 1.1, 0.9);
  cap([1.9, 11.9, 0], [3.0, 13.8, 0], 0.75, 0.42); cap([2.8, 13.9, 0], [4.0, 13.3, 0], 0.42, 0.22);
  for (const [x, z, y, f] of [[-1.7, 0.5, 8.3, -0.2], [-1.8, -0.5, 8.3, 0.5], [1.7, 0.5, 8.3, 0.4], [1.8, -0.5, 9.6, 1.2]] as const) cap([x, 11, z], [x + f, y, z], 0.36, 0.17);
  cap([-2.4, 11.8, 0], [-3.4, 9.8, 0], 0.3, 0.1); cap([0, 11.8, 0], [0.1, 14.1, 0], 0.62, 0.52); ball(0.15, 14.7, 0, 0.36, 0.44, 0.36); cap([0.1, 14.9, 0], [0.1, 15.6, 0], 0.3, 0.04); cap([0.1, 13.7, 0.4], [1.7, 14.6, 0.9], 0.2, 0.14); cap([0, 14, 0], [-1.7, 11.5, 0], 0.6, 1.05);

  // ---- the Forums Palace: a tall white colonnade round a glass hall, a ribbed dome over it ----
  { const [x, z] = PALACE, y = Y(x, z), ry = 0.647, c = Math.cos(ry), s = Math.sin(ry), at = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c], W = 88, D = 78;
    const box = (mat: THREE.Material, w: number, h: number, d: number, a: number, Y0: number, b: number) => { const [px, pz] = at(a, b); k.box(mat, w, h, d, px, y + Y0, pz, ry); };
    for (let i = 0; i < 6; i++) box(marble, W + 16 - i * 1.6, 0.36, D + 16 - i * 1.6, 0, i * 0.36 - 0.4, 0);
    box(glass, W - 12, 18, D - 12, 0, 1.6, 0); box(marble, W - 11, 1.2, D - 11, 0, 9.4, 0); box(marble, W + 2, 1.5, D + 2, 0, 19.6, 0); box(marble, W + 4.5, 1.3, D + 4.5, 0, 21.1, 0); box(stone, W + 1, 0.7, D + 1, 0, 22.4, 0);
    const col = (a: number, b: number) => { const [px, pz] = at(a, b); k.lathe(marble, [[1.05, 0], [1.05, 0.6], [0.78, 0.9], [0.68, 15.6], [1.05, 16.8], [1.35, 17.9]], px, y + 1.7, pz, 12); };
    for (let i = 0; i <= 16; i++) for (const e of [-1, 1]) col(-W / 2 + (i * W) / 16, (e * D) / 2); for (let i = 1; i < 14; i++) for (const e of [-1, 1]) col((e * W) / 2, -D / 2 + (i * D) / 14);
    for (let i = 0; i < 22; i++) for (const e of [-1, 1]) box(marble, 0.3, 17, 0.5, -W / 2 + 7 + (i * (W - 14)) / 21, 1.8, (e * (D - 11.6)) / 2);
    k.tube(marble, 26, 26, 5, x, y + 23, z, 48); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; k.box(glass, 1.6, 2.8, 0.4, x + Math.cos(a) * 26, y + 24, z + Math.sin(a) * 26, Math.PI / 2 - a); }
    const shell = new THREE.MeshStandardMaterial({ color: '#8e9ba3', roughness: 0.32, metalness: 0.6 }), pts: [number, number][] = []; for (let i = 0; i <= 18; i++) { const t = (i / 18) * 1.52; pts.push([Math.cos(t) * 25.2, Math.sin(t) * 17]); } k.lathe(shell, pts, x, y + 28, z, 64);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; for (let j = 0; j < 9; j++) { const p = (t: number): THREE.Vector3Tuple => [x + Math.cos(a) * Math.cos(t) * 25.4, y + 28 + Math.sin(t) * 17.2, z + Math.sin(a) * Math.cos(t) * 25.4]; k.beam(marble, p((j / 9) * 1.45), p(((j + 1) / 9) * 1.45), 0.22, 4); } }
    k.lathe(marble, [[3.4, 0], [3.4, 2.4], [2.6, 3], [0.4, 5]], x, y + 44.4, z, 20); k.beam(gold, [x, y + 49, z], [x, y + 54, z], 0.14, 6); }

  // ---- the museum: a round hall behind columns, a ribbed turquoise dome ----
  { const [x, z] = MUSEUM, y = Y(x, z), tile = new THREE.MeshStandardMaterial({ color: '#2c8a94', roughness: 0.28, metalness: 0.15 }), rib = 40, prof = (t: number): [number, number] => [17.4 * Math.cos(t * 1.5) ** 0.72, 18 * Math.sin(t * 1.5) ** 0.95];
    k.tube(marble, 40, 40, 1.4, x, y - 0.6, z, 72); k.tube(glass, 28, 28, 11.5, x, y + 0.8, z, 64); k.tube(marble, 28.4, 28.4, 1.2, x, y + 5.6, z, 64); k.tube(marble, 36.5, 36.5, 1.2, x, y + 12.2, z, 72); k.lathe(marble, [[36.5, 13.4], [37.6, 14.4], [37.6, 15.6], [30, 16.4], [19, 17.4]], x, y, z, 72);
    for (let i = 0; i < 36; i++) { const a = (i / 36) * 6.283; k.lathe(marble, [[0.7, 0], [0.5, 0.6], [0.42, 9.6], [0.95, 11.4]], x + Math.cos(a) * 34.5, y + 0.8, z + Math.sin(a) * 34.5, 10); }
    for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.283, g = new THREE.ConeGeometry(0.8, 1.5, 4); g.translate(x + Math.cos(a) * 37.2, y + 16.2, z + Math.sin(a) * 37.2); k.put(marble, g); }
    k.tube(marble, 18.6, 18.2, 4.6, x, y + 17, z, 64); for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283; k.box(glass, 1.3, 2.7, 0.3, x + Math.cos(a) * 18.6, y + 17.9, z + Math.sin(a) * 18.6, Math.PI / 2 - a); }
    const p: number[] = [], ix: number[] = [], S = rib * 6, T = 20; for (let j = 0; j <= T; j++) for (let i = 0; i <= S; i++) { const [r, h] = prof(j / T), a = (i / S) * 6.283, w = r * (1 + 0.045 * Math.abs(Math.cos((a * rib) / 2))); p.push(x + Math.cos(a) * w, y + 21.4 + h, z + Math.sin(a) * w); if (j < T && i < S) { const b = j * (S + 1) + i, d = b + S + 1; ix.push(b, d, b + 1, b + 1, d, d + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); k.put(tile, g); k.lathe(gold, [[1.6, 0], [0.5, 1.6], [0.9, 2.6], [0.12, 4], [0.05, 6.5]], x, y + 39.2, z, 12); }

  // ---- the chimes: two clock towers and the arcade between them ----
  { const [x, z] = CHIMES, y = Y(x, z), tan = plaster(noise, '#c9ab84', '#a98c68', 0.15);
    for (const s of [-1, 1]) { const cx = x + s * 9.5, cz = z + s * 2.2; k.box(tan, 6.2, 17, 6.2, cx, y, cz); k.box(white, 6.8, 0.7, 6.8, cx, y + 17, cz); k.box(tan, 5.2, 6.4, 5.2, cx, y + 17.7, cz); k.box(white, 6, 0.6, 6, cx, y + 24.1, cz); for (let i = 0; i < 4; i++) for (const t of [-1.7, 1.7]) k.box(white, 0.5, 4, 0.5, cx + (i % 2 ? t : i > 1 ? 2 : -2), y + 24.7, cz + (i % 2 ? (i > 1 ? 2 : -2) : t)); k.box(white, 5, 0.5, 5, cx, y + 28.6, cz); k.lathe(new THREE.MeshStandardMaterial({ color: '#4c7f86', roughness: 0.35, metalness: 0.3 }), [[2.3, 0], [2.2, 1], [1.4, 2.3], [0.15, 3.4], [0.05, 6]], cx, y + 29.1, cz, 20);
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, px = cx + Math.sin(a) * 2.63, pz = cz + Math.cos(a) * 2.63, mx = k.at(px, y + 21, pz, a); const f = new THREE.CircleGeometry(1.75, 28); k.put(white, f, mx); const r = new THREE.TorusGeometry(1.8, 0.14, 5, 28); k.put(gold, r, mx); for (const [l, w, t] of [[1.35, 0.13, 0.7], [0.95, 0.18, -1.3]] as const) { const h = new THREE.BoxGeometry(w, l, 0.05); h.translate(0, l / 2 - 0.1, 0.06); h.rotateZ(t); k.put(dark, h, mx); } k.box(glass, 1.1, 8, 0.15, cx + Math.sin(a) * 3.1, y + 5, cz + Math.cos(a) * 3.1, a); } }
    k.box(tan, 13, 7.6, 5, x, y, z, -0.23); k.box(white, 13.6, 0.6, 5.6, x, y + 7.6, z, -0.23); for (const s of [-1, 0, 1]) k.box(dark, 2.6, 5, 5.2, x + s * 3.9, y + 0.2, z + s * 0.9, -0.23); }
  group.add(k.finish());
  return group;
}
