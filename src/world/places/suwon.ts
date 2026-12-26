/** Ajou University in Suwon: every campus building on its mapped footprint, floor by floor, with its fields, courts, theatre and woods. */
import * as THREE from 'three';
import { file } from '../atlas';
import { roadLines } from '../load';
import { Kit, canvasTexture, drape, lamp, type PlaceContext } from './kit';
import { pavers, rough, rubber, sheets } from './surfaces';

export const SUWON: [number, number] = [-350, 13050];
type P2 = readonly [number, number];
const inside = (P: readonly P2[], x: number, z: number) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i]!, [d, e] = P[j]!; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };
const gap = (P: readonly P2[], x: number, z: number) => { let m = 1e9; for (let i = 0; i < P.length; i++) { const [a, b] = P[i]!, [c, d] = P[(i + 1) % P.length]!, t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); m = Math.min(m, Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t)); } return m; };

/** Fields and courts: centre, size, turn, what it is. Measured from the campus centre. */
const PITCHES: [x: number, z: number, w: number, d: number, a: number, kind: 'football' | 'court' | 'small'][] = [
  [-141, 224, 104, 68, 0, 'football'], [-142, 291, 92, 46, 0, 'small'], [-106, 329, 34, 19, 0, 'court'], [-140, 331, 28, 17, 0, 'court'], [-61, -317, 34, 60, 0.32, 'court'], [176, 205, 17, 32, 0, 'court'],
];
/** Mapped trees stay off the fields. */
export const offPitch = (x: number, z: number, tree: boolean) => !tree || !PITCHES.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + 6 && Math.abs(z - pz) < d / 2 + 6);
/** Looks of the buildings: wall, trim, window bands or single windows, height of the wall under a window. */
const LOOKS = [
  { wall: '#c3a893', trim: '#d9ccbd', sill: 1.35, bay: 6.4, fins: 0.5 }, { wall: '#b39480', trim: '#c9b8a6', sill: 1.5, bay: 3.4, fins: 1.5 },
  { wall: '#cfc6b8', trim: '#b9ab9b', sill: 1.1, bay: 7.8, fins: 0.4 }, { wall: '#bda793', trim: '#e0d8cc', sill: 1.7, bay: 4.4, fins: 1.9 },
  { wall: '#b9bab6', trim: '#8f959a', sill: 0.7, bay: 3, fins: 0.22 }, { wall: '#a88876', trim: '#d2c4b4', sill: 1.4, bay: 5.2, fins: 0.9 },
];

export async function suwon(ctx: PlaceContext) {
  const list = (await (await fetch(file('campus.json'))).json()) as number[][], k = new Kit(ctx), base = ctx.height(...SUWON), { noise, fine } = ctx;
  const walls = LOOKS.map((l) => rough(noise, l.wall, 0.4, 0.88)), trims = LOOKS.map((l) => rough(noise, l.trim, 0.25, 0.8));
  const roof = rough(noise, '#7f827c', 0.7, 0.95), deck = rough(noise, '#5f7a60', 0.6, 0.95), plantM = new THREE.MeshStandardMaterial({ color: '#b9b7b0', roughness: 0.7, metalness: 0.2 }), steel = new THREE.MeshStandardMaterial({ color: '#8d9296', roughness: 0.4, metalness: 0.7 });
  const shell = sheets(noise, '#3b4654', 0.12, 0.5), stone = rough(noise, '#a39c90', 0.4);
  // a room behind each pane: some lit, some with blinds down
  const cells = (lit: boolean) => { const t = canvasTexture(1024, 512, (g) => {
    let s = 21; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < 8; y++) { const late = r(); for (let x = 0; x < 32; x++) {
      const on = r() * (0.6 + late), X = x * 32, Yy = y * 64;
      if (lit) { const v = 0.5 + r() * 0.5; g.fillStyle = on < 0.3 ? `rgb(${(255 * v) | 0},${((196 + r() * 44) * v) | 0},${((128 + r() * 80) * v) | 0})` : '#050608'; g.fillRect(X, Yy, 32, 64); if (on < 0.3) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(X, Yy + 38, 32, 26); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(X + 4, Yy + 6, 24, 3); } }
      else { const v = 30 + r() * 30; g.fillStyle = `rgb(${v | 0},${(v * 1.14) | 0},${(v * 1.24) | 0})`; g.fillRect(X, Yy, 32, 64); if (r() < 0.4) { g.fillStyle = `rgba(206,200,186,${0.4 + r() * 0.4})`; g.fillRect(X, Yy, 32, 8 + r() * 44); } }
      g.fillStyle = lit ? '#050505' : '#a5a39d'; g.fillRect(X, Yy, 2, 64); g.fillRect(X, Yy + 18, 32, 2);
    } }
  }); t.repeat.set(1 / 51.2, 1 / 28.8); return t; };
  const glass = lamp(new THREE.MeshStandardMaterial({ map: cells(false), roughness: 0.12, metalness: 0.45 }), ctx.night, '#ffffff', 3.2, cells(true));
  const wallAlong = (m: THREE.Material, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, out: number, thick: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, nx = dz, nz = -dx, o = out - thick / 2;
    k.box(m, l + thick * 0.9, y1 - y0, thick, (x0 + x1) / 2 + nx * o, y0, (z0 + z1) / 2 + nz * o, Math.atan2(-dz, dx));
  };
  const shapes: P2[][] = [];
  list.forEach((b, i) => {
    const floors = b[0]!, n = (b.length - 1) / 2, P = Array.from({ length: n }, (_, j) => [b[1 + j * 2]! / 10, b[2 + j * 2]! / 10] as const), F = 3.6, h = floors * F;
    let lo = Infinity, hi = -Infinity;
    for (const [x, z] of P) { const y = ctx.height(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const y0 = lo - base - 1, foot = hi - base + 0.3, L = P.map(([x, z]) => [x - SUWON[0], z - SUWON[1]] as const);
    shapes.push(L);
    const cx = L.reduce((s, p) => s + p[0], 0) / n, cz = L.reduce((s, p) => s + p[1], 0) / n, big = L.reduce((s, p, j) => { const c = L[(j + 1) % n]!; return s + p[0] * c[1] - c[0] * p[1]; }, 0) / 2;
    if (Math.hypot(cx + 53, cz - 310) < 25) return gym(cx, cz, foot);
    const look = Math.hypot(cx - 125, cz - 372) < 60 ? 2 : floors > 10 ? 0 : (i * 7 + 3) % LOOKS.length, S = LOOKS[look]!, wall = walls[look]!, trim = trims[look]!, top = foot + h;
    // glass all the way up, then the walls between the windows in front of it
    const shape = new THREE.Shape(L.map(([x, z]) => new THREE.Vector2(x, -z))), cap = new THREE.ShapeGeometry(shape); cap.rotateX(-Math.PI / 2); cap.translate(0, top + 0.02, 0); k.put(i % 5 === 2 ? deck : roof, cap);
    for (let e = 0; e < n; e++) {
      const [x0, z0] = L[e]!, [x1, z1] = L[(e + 1) % n]!, l = Math.hypot(x1 - x0, z1 - z0);
      if (l < 0.6) continue;
      const a = Math.atan2(-(z1 - z0), x1 - x0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l;
      const g = new THREE.PlaneGeometry(l, top - y0), uv = g.attributes.uv!;
      for (let v = 0; v < 4; v++) uv.setXY(v, uv.getX(v) * l + i * 9.6, uv.getY(v) * (top - y0) - (foot - y0) + 0.9 + (i % 5) * 3.6);
      g.applyMatrix4(k.at((x0 + x1) / 2, (y0 + top) / 2, (z0 + z1) / 2, a).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
      k.put(glass, g);
      wallAlong(stone, x0, z0, x1, z1, y0, foot + 0.5, 0.42, 0.6);
      const step = fine || l > 9 ? 1 : 2;
      for (let f = 1; f <= floors; f += step) wallAlong(wall, x0, z0, x1, z1, foot + f * F - S.sill * 0.45, foot + f * F + (f === floors ? 1.05 : S.sill * 0.55), 0.42, 0.55);
      wallAlong(trim, x0, z0, x1, z1, top + 1.0, top + 1.2, 0.56, 0.85);
      if (fine && floors > 2) wallAlong(trim, x0, z0, x1, z1, foot + F - 0.1, foot + F + 0.14, 0.62, 0.7);
      const bays = Math.max(1, Math.round(l / (fine ? S.bay : S.bay * 1.8)));
      for (let c = 0; c <= bays; c++) { const t = c / bays, edge = c === 0 || c === bays; k.box(edge ? wall : S.fins > 1 ? wall : trim, edge ? 1.1 : S.fins, top - y0 - 0.3, 0.6, x0 + (x1 - x0) * t + nx * (S.fins < 0.5 ? 0.4 : 0.2), y0, z0 + (z1 - z0) * t + nz * (S.fins < 0.5 ? 0.4 : 0.2), a); }
      // a canopy over the door on the longest side
      if (l > 26 && e === L.findIndex((q, j) => { const w = L[(j + 1) % n]!; return Math.hypot(w[0] - q[0], w[1] - q[1]) > 26; })) { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; k.box(trim, 9, 0.45, 5, mx + nx * 2.4, foot + 3.5, mz + nz * 2.4, a); for (const s of [-1, 1]) k.box(steel, 0.28, 3.6, 0.28, mx + nx * 4.4 + (nz * s) * -4, foot, mz + nz * 4.4 + nx * s * 4, a); }
    }
    const [ax, az] = L[0]!, [bx, bz] = L[1]!, a = Math.atan2(-(bz - az), bx - ax), on = (u: number, v: number): P2 => [cx + Math.cos(a) * u + Math.sin(a) * v, cz - Math.sin(a) * u + Math.cos(a) * v];
    const safe = (u: number, v: number) => { const [x, z] = on(u, v); return inside(L, x, z) && gap(L, x, z) > 3.5; };
    if (floors > 2 && Math.abs(big) > 350) {
      if (safe(0, 0)) { k.box(wall, 8, 3.3, 5.6, cx, top, cz, a); k.box(trim, 8.5, 0.25, 6.1, cx, top + 3.3, cz, a); }
      for (let j = 0; j < (fine ? 16 : 6); j++) { const u = ((j * 37) % 60) - 30, v = ((j * 23) % 34) - 17; if (Math.abs(u) < 7 && Math.abs(v) < 6) continue; if (!safe(u, v)) continue; const [x, z] = on(u, v); if (j % 4 === 0) k.tube(plantM, 1, 1, 1.7, x, top, z, 12); else k.box(plantM, 1.9, 1.3, 1.1, x, top + 0.2, z, a); if (j % 5 === 1) k.beam(steel, [x, top, z], [x, top + 6, z], 0.06, 4); }
      if (fine && floors > 3) for (let j = 0; j < 5; j++) for (let q = 0; q < 2; q++) { const u = -16 + j * 3.2, v = 8 + q * 3.4; if (!safe(u, v)) continue; const [x, z] = on(u, v), g = new THREE.BoxGeometry(3, 0.08, 1.9); g.rotateX(-0.45); k.put(glassPanel, g, k.at(x, top + 0.8, z, a)); }
    }
    if (floors === 14) { // the hospital: its lower shoulders and the green sign
      const [x, z] = on(0, 0); k.box(wall, 26, 5, 14, x, top, z, a); k.box(trim, 27, 0.4, 15, x, top + 5, z, a);
      for (const s of [-1, 1]) k.box(sign, 13, 2.4, 0.3, x + Math.sin(a) * s * 7.2, top + 1.5, z + Math.cos(a) * s * 7.2, a);
    }
  });
  function gym(x: number, z: number, y: number) { // a long barrel of dark metal over glass ends
    const w = 58, d = 72, rise = 9, H = 9.5; k.box(walls[0]!, w - 2, H, d - 4, x, y - 1, z); k.box(glass, w - 1.6, 3, d - 12, x, y + 3.6, z);
    const n = 20, pos: number[] = [], uv: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, a = (t - 0.5) * 2, px = x + a * (w / 2 + 2), py = y + H - 1 + rise * (1 - a * a); for (const s of [-1, 1]) { pos.push(px, py, z + (s * d) / 2); uv.push(((s + 1) / 2) * d, t * 64); } if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.put(shell, g);
    for (const s of [-1, 1]) { const f = new THREE.Shape(Array.from({ length: 21 }, (_, i) => { const a = (i / 20 - 0.5) * 2; return new THREE.Vector2(a * (w / 2 - 1), (rise - 0.6) * (1 - a * a)); })), q = new THREE.ShapeGeometry(f); if (s < 0) q.rotateY(Math.PI); q.translate(x, y + H - 1, z + s * (d / 2 - 2)); k.put(glass, q); for (let i = -5; i <= 5; i++) k.box(trims[4]!, 0.35, H + rise * (1 - (i / 5.6) ** 2) - 1.4, 0.5, x + i * 5, y - 1, z + s * (d / 2 - 1.8)); }
  }

  // ---- on the ground ----------------------------------------------------------
  const turf = rubber(noise, '#3f6b38'), track = rubber(noise, '#8d4a35'), clay = rubber(noise, '#3d6273'), chalk = new THREE.MeshStandardMaterial({ color: '#dcdcd6', roughness: 0.9 }), pave = pavers(noise);
  for (const m of [turf, track, clay, pave]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -8; } chalk.polygonOffset = true; chalk.polygonOffsetFactor = -4; chalk.polygonOffsetUnits = -16;
  const flat = (m: THREE.Material, cx: number, cz: number, a: number, x0: number, x1: number, z0: number, z1: number, up: number) => { const g = drape(ctx, [cx + SUWON[0], cz + SUWON[1]], x0, x1, z0, z1, a, up, 5); g.translate(cx, ctx.height(cx + SUWON[0], cz + SUWON[1]) - base, cz); k.put(m, g); };
  for (const [x, z, w, d, a, kind] of PITCHES) {
    const W = w / 2, D = d / 2, court = kind === 'court', line = (x0: number, x1: number, z0: number, z1: number) => flat(chalk, x, z, a, x0, x1, z0, z1, 0.34), t = court ? 0.09 : 0.16;
    flat(court ? clay : track, x, z, a, -W - 5, W + 5, -D - 5, D + 5, 0.2); if (!court) flat(turf, x, z, a, -W, W, -D, D, 0.27);
    const e = court ? 1 : 3; line(-W + e, W - e, -D + e, -D + e + t); line(-W + e, W - e, D - e - t, D - e); line(-W + e, -W + e + t, -D + e, D - e); line(W - e - t, W - e, -D + e, D - e);
    if (w > d) line(-t / 2, t / 2, -D + e, D - e); else line(-W + e, W - e, -t / 2, t / 2);
    if (!court) { for (const s of [-1, 1]) { const q = s * (W - e - 14); line(q - t / 2, q + t / 2, -16, 16); line(Math.min(q, s * (W - e)), Math.max(q, s * (W - e)), -16, -16 + t); line(Math.min(q, s * (W - e)), Math.max(q, s * (W - e)), 16 - t, 16); } for (let i = 0; i < 28; i++) { const b = (i / 28) * 6.283, c = Math.cos(b) * 9, q = Math.sin(b) * 9; line(c - 0.55, c + 0.55, q - 0.55, q - 0.4); } }
    const y = ctx.height(x + SUWON[0], z + SUWON[1]) - base, at = (u: number, v: number): P2 => [x + u * Math.cos(a) + v * Math.sin(a), z - u * Math.sin(a) + v * Math.cos(a)];
    for (const [u, v] of [[-W - 4, -D - 4], [W + 4, -D - 4], [-W - 4, D + 4], [W + 4, D + 4]] as const) { const [px, pz] = at(u, v), h = court ? 9 : 17; k.tube(steel, 0.16, 0.1, h, px, y, pz, 6); k.box(lampHead, 2.2, 0.9, 0.35, px, y + h, pz, a + 0.6); }
    if (fine) for (const s of [-1, 1]) for (let i = 0; i < W * 2 + 10; i += 5) { const [px, pz] = at(-W - 5 + i, s * (D + 5)); k.beam(steel, [px, y, pz], [px, y + 3.4, pz], 0.05, 4); }
  }
  // the open-air theatre: half rings of steps round a stage
  { const [x, z] = [-48, 108], y = ctx.height(x + SUWON[0], z + SUWON[1]) - base; for (let i = 0; i < 11; i++) { const g = new THREE.RingGeometry(9 + i * 1.7, 10.7 + i * 1.7, 40, 1, Math.PI * 0.62, Math.PI * 1.16); g.rotateX(-Math.PI / 2); g.translate(x, y + 0.5 + i * 0.42, z); k.put(i % 2 ? stone : trims[0]!, g); const c = new THREE.CylinderGeometry(9 + i * 1.7, 9 + i * 1.7, 0.42, 40, 1, true, Math.PI * 1.12, Math.PI * 1.16); c.translate(x, y + 0.29 + i * 0.42, z); const s2 = c.toNonIndexed(); s2.scale(1, 1, 1); k.put(stone, s2); } k.box(stone, 15, 0.9, 8, x + 9, y + 0.2, z, 0.1); k.box(trims[4]!, 1, 6, 12, x + 14, y + 0.3, z, 0.1); }
  // the plaza and the long walk up from the gate
  for (const [x0, x1, z0, z1, a] of [[-26, 26, -16, 16, 0.1], [-4, 4, -90, 120, 0.06]] as const) flat(pave, a > 0.08 ? -46 : 24, a > 0.08 ? -52 : 20, a, x0, x1, z0, z1, 0.22);

  // ---- woods, avenues and hedges fill what the buildings leave ----------------------
  const roads = await roadLines('suw'), near = new Set<number>(), key = (x: number, z: number) => Math.round(x / 4) * 4096 + Math.round(z / 4), [ox, oz] = ctx.townCentre('suw');
  for (let r = 0, p = 0; r < roads.count; p += roads.points[r]!, r++) for (let i = p; i + 1 < p + roads.points[r]!; i++) {
    const x0 = roads.xy[i * 2]! / 4 + ox - SUWON[0], z0 = roads.xy[i * 2 + 1]! / 4 + oz - SUWON[1], x1 = roads.xy[i * 2 + 2]! / 4 + ox - SUWON[0], z1 = roads.xy[i * 2 + 3]! / 4 + oz - SUWON[1];
    if (Math.hypot(x0, z0) > 700) continue;
    const l = Math.hypot(x1 - x0, z1 - z0), w = roads.width[r]! / 8 + 2; for (let t = 0; t <= l; t += 3) for (let q = -w; q <= w; q += 3) near.add(key(x0 + ((x1 - x0) * t - (z1 - z0) * q) / (l || 1), z0 + ((z1 - z0) * t + (x1 - x0) * q) / (l || 1)));
  }
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, trees: number[] = [SUWON[0], SUWON[1] - 620];
  for (let i = 0; i < (fine ? 9000 : 3600); i++) {
    const r = Math.sqrt(rnd()) * 520, t = rnd() * 6.283, x = Math.cos(t) * r, z = Math.sin(t) * r;
    if (near.has(key(x, z)) || PITCHES.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + 9 && Math.abs(z - pz) < d / 2 + 9) || Math.hypot(x + 48, z - 108) < 30 || (Math.abs(x + 46) < 30 && Math.abs(z + 52) < 20)) continue;
    const wood = Math.sin(x * 0.021 + 1.2) + Math.cos(z * 0.024 - x * 0.007) + (z < -120 ? 0.9 : 0) + (x < -190 ? 0.5 : 0) - (z > 230 ? 1.1 : 0);
    if (wood < rnd() * 1.7 - 0.35) continue;
    if (shapes.some((P) => Math.abs(P[0]![0] - x) < 130 && Math.abs(P[0]![1] - z) < 130 && (inside(P, x, z) || gap(P, x, z) < 4.5))) continue;
    trees.push(x + SUWON[0], z + SUWON[1]);
  }
  const all = new THREE.Group(), woods = ctx.plant(trees, 'kr', [6, 13]);
  woods.position.sub(new THREE.Vector3(SUWON[0], base, SUWON[1]));
  all.add(k.finish(), woods);
  return all;
}
const glassPanel = new THREE.MeshStandardMaterial({ color: '#141c2c', roughness: 0.15, metalness: 0.6 });
const sign = new THREE.MeshStandardMaterial({ color: '#0f5f58', roughness: 0.5, emissive: '#1fb7a4', emissiveIntensity: 0.9 });
const lampHead = new THREE.MeshStandardMaterial({ color: '#e8ebee', roughness: 0.4, emissive: '#fff2d8', emissiveIntensity: 1.2 });
