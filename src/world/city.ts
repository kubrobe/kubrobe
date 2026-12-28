/**
 * Every other building in town, raised from its real footprint. Walls are dressed with facade
 * pictures (windows, balconies, pipes, stains), houses get pitched roofs, and flat roofs get
 * parapets and the clutter that stands on them.
 */
import * as THREE from 'three';
import type { Land } from './atlas';
import type { Rect } from './atlas';
import type { Footprints } from './load';
import type { Assets } from './assets';
import { FACADE_HEAD, STYLES, facadeUniforms } from './facade';

/** Styles (facade.ts) per kind of building: house, flats, offices, works, public. Flats further down the list are the taller ones. */
const LOOKS: Record<Land, number[][]> = { uz: [[1], [0, 8, 12, 0, 8, 9], [7, 6, 11, 10], [3], [2, 10]], kr: [[5, 5, 13], [4, 9, 12, 8, 4, 0, 9], [6, 7, 11, 13], [3], [2, 7]] };
/** Washes of colour over roofs and small things, so neighbours differ. */
const TINTS = ['#ffffff', '#f1e6d4', '#e4d3bb', '#d9dde0', '#f6efe4', '#cfc4b4', '#ead9c6', '#dfe3da'];
const PITCHED = [0, 0, 0, 1, 1, 2, 3], FLAT: Record<Land, number[]> = { uz: [4, 5, 5], kr: [4, 5, 2, 2] };
/** Layer for roof-coloured things: 16 + roof picture. */
const ROOF = 16;

type V = [number, number, number];

export class City {
  group = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  /** The same walls for hand-made shapes whose uv is in metres: one style from facade.ts, `floors` high. */
  wall = (style: number, seed: number, floors = 200, wide = 9) => material(this.assets, this.shared, [style, seed, floors, wide]);
  constructor(private land: Land, private assets: Assets, private shared: { uNight: { value: number }; uNoise: { value: THREE.Texture }; uSunW: { value: THREE.Vector3 } }, private fine: boolean) {
    this.mat = material(assets, shared);
  }

  /** Adds one town. `keep` can leave buildings out; `look` says how closely a building is seen (0 far, 1 near, 2 right there); `split` cuts it into tiles so what is off screen is skipped. */
  add(fp: Footprints, rect: Rect, height: (x: number, z: number) => number, keep: (x: number, z: number, h: number) => boolean, look: (x: number, z: number) => number, split = 3) {
    const ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2, w = rect[1] - rect[0], d = rect[3] - rect[2];
    const tiles = Array.from({ length: split * split }, () => [] as [number, number][]);
    let at = 0;
    for (let b = 0; b < fp.count; b++) {
      const n = fp.n[b]!, p = at;
      at += n;
      const x = fp.xy[p * 2]! / 4, z = fp.xy[p * 2 + 1]! / 4;
      if (keep(x + ox, z + oz, fp.height[b]! / 10)) tiles[Math.min(split - 1, ((x / w + 0.5) * split) | 0) + split * Math.min(split - 1, ((z / d + 0.5) * split) | 0)]!.push([b, p]);
    }
    for (const list of tiles) {
      if (!list.length) continue;
      const pos: number[] = [], nor: number[] = [], uv: number[] = [], info: number[] = [], idx: number[] = [];
      let v = 0;
      let seed = 0, layer = 0, tall = 0, wide = 0;
      const put = (p: V, n: V, a: number, h: number) => { pos.push(...p); nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); uv.push(a, h); info.push(layer, seed, tall, wide); return v++; };
      /** A flat face with its own normal; `q` runs anticlockwise seen from outside. */
      const face = (q: V[], t: [number, number][]) => {
        const [a, b, c] = q as [V, V, V];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
        const s = v;
        q.forEach((p, i) => put(p, [nx / l, ny / l, nz / l], t[i]![0], t[i]![1]));
        for (let i = 1; i < q.length - 1; i++) idx.push(s, s + i, s + i + 1);
      };
      /** A small box standing on a roof. */
      const block = (cx: number, y: number, cz: number, ex: number, ez: number, h: number, ux: number, uz: number) => {
        const c = (i: number, k: number, t: number): V => [cx + ux * ex * i - uz * ez * k, y + t, cz + uz * ex * i + ux * ez * k];
        const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
        for (let e = 0; e < 4; e++) { const [i0, k0] = ring[e]!, [i1, k1] = ring[(e + 1) % 4]!; face([c(i0, k0, 0), c(i0, k0, h), c(i1, k1, h), c(i1, k1, 0)], [[0, 0], [0, h], [2 * ex, h], [2 * ex, 0]]); }
        face([c(-1, -1, h), c(-1, 1, h), c(1, 1, h), c(1, -1, h)], [[0, 0], [0, 2 * ez], [2 * ex, 2 * ez], [2 * ex, 0]]);
      };
      let dice = 1;
      const roll = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
      /** What hangs on a wall up close: balconies, air conditioners, pipes, ledges, doors and awnings. */
      const dress = ([x0, z0]: [number, number], [x1, z1]: [number, number], w: { lo: number; top: number; floors: number; floor: number; wall: number; bay: number; kind: number; pitched: boolean; close: number }) => {
        const l = Math.hypot(x1 - x0, z1 - z0);
        if (l < 2.4 || w.kind === 3) return;
        const dx = (x1 - x0) / l, dz = (z1 - z0) / l, own = seed, nb = Math.max(1, Math.round(l / w.bay)), bw = l / nb, full = w.close > 1, uz = this.land === 'uz';
        dice = 1 + ((Math.abs(x0 * 71 + z0 * 133) | 0) % 90000);
        const on = (s: number, out: number): [number, number] => [x0 + dx * s + dz * out, z0 + dz * s - dx * out];
        const box = (s: number, y: number, out: number, half: number, deep: number, h: number) => { const [a, b] = on(s, out); block(a, y, b, half, deep, h, dx, dz); };
        const inset = STYLES[w.wall]!.loggia > 0, flats = w.kind === 1 || (!uz && w.kind === 0 && w.floors > 2);
        layer = ROOF + 5;
        if (!w.pitched) { box(l / 2, w.top + 0.42, 0.1, l / 2 + 0.16, 0.2, 0.24); if (full) box(l / 2, w.lo - 1, 0.03, l / 2, 0.07, 1.65); }
        if (full && w.floors > 1) { layer = ROOF + 4; box(0.35, w.lo, 0.1, 0.06, 0.06, w.top - w.lo); }
        if (flats && l > 7 && !inset) {
          // every second or third window has a balcony, open or glazed in by its owner
          const every = 2 + (own & 1), first = (own >> 1) % every, deep = uz ? 0.55 : 0.4;
          for (let i = first; i < nb; i += every) for (let f = 1; f < w.floors; f++) {
            const s = (i + 0.5) * bw, y = w.lo + f * w.floor, half = Math.min(bw * 0.47, 1.6), q = roll();
            seed = (own + ((q * 5) | 0) * (q > 0.6 ? 37 : 0)) & 255;
            if (q < (uz ? 0.6 : 0.85)) {
              layer = ROOF + 5; box(s, y - 0.12, deep, half, deep, 1.06);
              if (full) {
                const h0 = y + 0.94, h1 = y + w.floor * 0.9, [ax, az] = on(s - half, deep * 2), [bx, bz] = on(s + half, deep * 2), [cx, cz] = on(s - half, 0), [ex, ez] = on(s + half, 0), u0 = 0, u1 = 0.78 * Math.round((half * 2) / 0.78);
                layer = 15; tall = 1; wide = 9;
                face([[ax, h0, az], [ax, h1, az], [bx, h1, bz], [bx, h0, bz]], [[0, 0], [0, 1.7], [u1 - u0, 1.7], [u1 - u0, 0]]);
                layer = ROOF + 5;
                face([[cx, h0, cz], [cx, h1, cz], [ax, h1, az], [ax, h0, az]], [[0, 0], [0, 1], [1, 1], [1, 0]]);
                face([[bx, h0, bz], [bx, h1, bz], [ex, h1, ez], [ex, h0, ez]], [[0, 0], [0, 1], [1, 1], [1, 0]]);
                box(s, h1, deep, half + 0.05, deep + 0.05, 0.1);
              }
            } else {
              layer = ROOF + 5; box(s, y - 0.12, deep, half, deep, 0.14);
              if (full) { box(s, y, deep * 2 - 0.04, half, 0.035, 0.92); for (const e of [-half, half]) { const [a, b] = on(s + e, deep); block(a, y, b, 0.035, deep, 0.92, dx, dz); } }
              else box(s, y, deep * 2 - 0.04, half, 0.035, 0.92);
            }
          }
        }
        if (full) {
          // air conditioners by the windows
          layer = ROOF + 5;
          for (let i = 0; i < nb; i++) for (let f = w.pitched ? 0 : 1; f < w.floors; f++) if (roll() < (uz ? 0.13 : 0.2)) { seed = 24; const s = (i + 0.93) * bw, y = w.lo + f * w.floor + 0.3 + roll() * 0.5; if (s < l - 0.5) box(s, y, 0.22, 0.42, 0.17, 0.58); }
          seed = own;
          if (flats && l > 12) for (let s = bw * 1.5; s < l - 2; s += bw * 6) { // the way in
            layer = ROOF + 5; box(s, w.lo - 0.4, 0.8, 1.5, 0.8, 0.65); box(s, w.lo + 2.55, 0.85, 1.7, 0.95, 0.16); for (const e of [-1.45, 1.45]) box(s + e, w.lo, 1.55, 0.07, 0.07, 2.6);
            layer = ROOF; seed = 0; box(s, w.lo + 0.2, 0.04, 0.75, 0.06, 2.15); seed = own;
          }
          if (!flats && !w.pitched && l > 9 && roll() < 0.6) { // awnings over the shops
            layer = ROOF + 1 + (own & 1);
            for (let i = 0; i < nb; i++) if (roll() < 0.7) { const s = (i + 0.5) * bw, h = bw * 0.44, y = w.lo + 2.7, [ax, az] = on(s - h, 0.02), [bx, bz] = on(s + h, 0.02), [cx, cz] = on(s + h, 1.25), [ex, ez] = on(s - h, 1.25); seed = (own + i * 40) & 255; face([[ex, y - 0.45, ez], [ax, y, az], [bx, y, bz], [cx, y - 0.45, cz]], [[0, 0], [0, 1.3], [2 * h, 1.3], [2 * h, 0]]); }
          }
          if (w.pitched && l > 6 && roll() < 0.35) { const s = l * (0.3 + roll() * 0.4); layer = ROOF + (own % 3); box(s, w.lo + 2.35, 0.8, 1.4, 0.95, 0.1); layer = ROOF + 5; for (const e of [-1.25, 1.25]) box(s + e, w.lo - 0.3, 1.55, 0.06, 0.06, 2.7); box(s, w.lo - 0.5, 0.75, 1.3, 0.75, 0.65); }
        }
        layer = w.wall; seed = own;
      };
      for (const [b, p] of list) {
        const n = fp.n[b]!, h = fp.height[b]! / 10, kind = fp.kind[b]!;
        seed = (b * 73 + p * 31) & 255;
        const r1 = (seed * 0.618) % 1, r2 = (seed * 0.3819 + 0.2) % 1;
        const P = Array.from({ length: n }, (_, k) => [fp.xy[(p + k) * 2]! / 4, fp.xy[(p + k) * 2 + 1]! / 4] as [number, number]);
        // walls face outward only when the ring runs one way, so make sure it does
        let area = 0;
        for (let k = 0; k < n; k++) { const a = P[k]!, c = P[(k + 1) % n]!; area += a[0] * c[1] - c[0] * a[1]; }
        if (area < 0) P.reverse();
        area = Math.abs(area) / 2;
        let lo = Infinity;
        for (const [x, z] of P) lo = Math.min(lo, height(x + ox, z + oz));
        const looks = LOOKS[this.land][kind]!, wall = looks[(seed >> 3) % looks.length]!, { bay, floor } = STYLES[wall]!;
        const floors = Math.max(1, Math.round(h / floor)), top = lo + (kind === 3 ? h : floors * floor);
        const pitched = h < 8.5 && area < 420 && (kind === 0 || (this.land === 'uz' && kind === 4)) && n <= 8;
        const parapet = pitched ? 0 : 0.6, close = look(P[0]![0] + ox, P[0]![1] + oz);
        layer = wall;
        for (let k = 0; k < n; k++) {
          const [x0, z0] = P[k]!, [x1, z1] = P[(k + 1) % n]!, l = Math.hypot(x1 - x0, z1 - z0);
          if (l < 0.2) continue;
          // whole windows on every wall
          wide = Math.min(250, Math.max(1, Math.round(l / bay))); tall = floors; const a = wide * bay, y0 = lo - 1.5, y1 = top + parapet;
          layer = l < 2.4 ? ROOF + 5 : wall;
          face([[x0, y0, z0], [x0, y1, z0], [x1, y1, z1], [x1, y0, z1]], [[0, -1.5], [0, y1 - lo], [a, y1 - lo], [a, -1.5]]);
          if (parapet && this.fine) { layer = ROOF + 5; face([[x1, top, z1], [x1, y1, z1], [x0, y1, z0], [x0, top, z0]], [[0, 0], [0, parapet], [l, parapet], [l, 0]]); }
        }
        // where a wall meets the ground: a darker footing and a strip of paving; on flat roofs, a capping stone
        if (close) for (let k = 0; k < n; k++) {
          const [x0, z0] = P[k]!, [x1, z1] = P[(k + 1) % n]!, l = Math.hypot(x1 - x0, z1 - z0);
          if (l < 2.4) continue;
          const ox_ = (z1 - z0) / l, oz_ = -(x1 - x0) / l;
          const rim = (from: number, to: number, y: number) => face([[x0 + ox_ * from, y, z0 + oz_ * from], [x1 + ox_ * from, y, z1 + oz_ * from], [x1 + ox_ * to, y, z1 + oz_ * to], [x0 + ox_ * to, y, z0 + oz_ * to]], [[0, 0], [l, 0], [l, to - from], [0, to - from]]);
          layer = ROOF;
          face([[x0 + ox_ * 0.07, lo - 1, z0 + oz_ * 0.07], [x0 + ox_ * 0.07, lo + 0.55, z0 + oz_ * 0.07], [x1 + ox_ * 0.07, lo + 0.55, z1 + oz_ * 0.07], [x1 + ox_ * 0.07, lo - 1, z1 + oz_ * 0.07]], [[0, 0], [0, 1.55], [l, 1.55], [l, 0]]);
          rim(0, 0.07, lo + 0.55);
          layer = ROOF + 5; rim(0.07, 1.25, lo + 0.16);
          if (!pitched && kind !== 3) rim(-0.28, 0.06, top + parapet + 0.02);
        }
        if (close) for (let k = 0; k < n; k++) dress(P[k]!, P[(k + 1) % n]!, { lo, top, floors, floor, wall, bay, kind, pitched, close });
        seed = (b * 73 + p * 31) & 255;
        // the longest wall sets which way the roof runs
        let ux = 1, uz = 0, best = 0;
        for (let k = 0; k < n; k++) { const [x0, z0] = P[k]!, [x1, z1] = P[(k + 1) % n]!, l = Math.hypot(x1 - x0, z1 - z0); if (l > best) { best = l; ux = (x1 - x0) / l; uz = (z1 - z0) / l; } }
        const along = (x: number, z: number) => x * ux + z * uz, across = (x: number, z: number) => z * ux - x * uz;
        const flatUV = (x: number, z: number): [number, number] => [along(x, z), across(x, z)];
        if (pitched) {
          layer = ROOF + PITCHED[(seed >> 2) % PITCHED.length]!;
          let a0 = Infinity, a1 = -Infinity, c0 = Infinity, c1 = -Infinity;
          for (const [x, z] of P) { a0 = Math.min(a0, along(x, z)); a1 = Math.max(a1, along(x, z)); c0 = Math.min(c0, across(x, z)); c1 = Math.max(c1, across(x, z)); }
          const O = 0.45, cm = (c0 + c1) / 2, half = (c1 - c0) / 2 + O, rise = Math.min(3.2, half * (0.42 + 0.22 * r2)), eave = top - 0.12;
          const at3 = (a: number, c: number, y: number): V => [a * ux - c * uz, y, a * uz + c * ux];
          const hip = r1 > 0.55 ? Math.min(half * 0.8, (a1 - a0) * 0.3) : 0, A0 = a0 - O, A1 = a1 + O;
          face([at3(A0, cm - half, eave), at3(A0 + hip, cm, eave + rise), at3(A1 - hip, cm, eave + rise), at3(A1, cm - half, eave)], [[A0, 0], [A0 + hip, half], [A1 - hip, half], [A1, 0]]);
          face([at3(A1, cm + half, eave), at3(A1 - hip, cm, eave + rise), at3(A0 + hip, cm, eave + rise), at3(A0, cm + half, eave)], [[A1, 0], [A1 - hip, half], [A0 + hip, half], [A0, 0]]);
          if (hip) {
            face([at3(A0, cm + half, eave), at3(A0 + hip, cm, eave + rise), at3(A0, cm - half, eave)], [[cm + half, 0], [cm, half], [cm - half, 0]]);
            face([at3(A1, cm - half, eave), at3(A1 - hip, cm, eave + rise), at3(A1, cm + half, eave)], [[cm - half, 0], [cm, half], [cm + half, 0]]);
          } else {
            layer = ROOF + 5;
            face([at3(a0, cm + half - O, top), at3(a0, cm, eave + rise), at3(a0, cm - half + O, top)], [[0, 0], [half, rise], [2 * half, 0]]);
            face([at3(a1, cm - half + O, top), at3(a1, cm, eave + rise), at3(a1, cm + half - O, top)], [[0, 0], [half, rise], [2 * half, 0]]);
          }
          if (this.fine) { layer = ROOF + 5; const m_ = at3((a0 + a1) / 2, cm, 0); block(m_[0], eave + rise - 0.08, m_[2], Math.max(0.2, (a1 - a0) / 2 + O - hip), 0.17, 0.22, ux, uz); } // the ridge tiles
          if (this.fine && r2 > 0.4) { layer = ROOF + 5; const c = at3((a0 + a1) / 2 + (r1 - 0.5) * (a1 - a0) * 0.5, cm + half * 0.3, 0); block(c[0], eave + rise * 0.3, c[2], 0.25, 0.25, rise * 0.9, ux, uz); }
        } else {
          const roof = FLAT[this.land]![(seed >> 2) % FLAT[this.land]!.length]!;
          layer = ROOF + (kind === 3 ? 1 + (seed % 2) : roof);
          const ring = P.map(([x, z]) => new THREE.Vector2(x, z));
          const s = v;
          for (const [x, z] of P) { const [a, c] = flatUV(x, z); put([x, top, z], [0, 1, 0], a, c); }
          for (const f of THREE.ShapeUtils.triangulateShape(ring, [])) {
            const [i, j, k] = f as [number, number, number], A = P[i]!, B = P[j]!, C = P[k]!;
            // turn every triangle to face up
            if ((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0) idx.push(s + i, s + j, s + k); else idx.push(s + i, s + k, s + j);
          }
          let cx = 0, cz = 0, up = top;
          for (const [x, z] of P) { cx += x / n; cz += z / n; }
          // many taller blocks end in a set-back top floor, so the skyline is not a row of boxes
          if (n <= 6 && h > 11 && area > 160 && kind !== 3 && r2 > 0.4) {
            const Q = P.map(([x, z]) => [cx + (x - cx) * 0.74, cz + (z - cz) * 0.74] as [number, number]), y0 = top, y1 = top + floor, a0 = y0 - lo, a1 = y1 - lo;
            tall = floors + 1;
            for (let k = 0; k < n; k++) {
              const [x0, z0] = Q[k]!, [x1, z1] = Q[(k + 1) % n]!, l = Math.hypot(x1 - x0, z1 - z0);
              if (l < 0.2) continue;
              wide = Math.min(250, Math.max(1, Math.round(l / bay))); layer = l < 2.4 ? ROOF + 5 : wall;
              face([[x0, y0, z0], [x0, y1, z0], [x1, y1, z1], [x1, y0, z1]], [[0, a0], [0, a1], [wide * bay, a1], [wide * bay, a0]]);
            }
            layer = ROOF + roof;
            const c = v;
            for (const [x, z] of Q) { const [a, b] = flatUV(x, z); put([x, y1, z], [0, 1, 0], a, b); }
            for (const f of THREE.ShapeUtils.triangulateShape(Q.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
              const [i, j, k] = f as [number, number, number], A = Q[i]!, B = Q[j]!, C = Q[k]!;
              if ((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0) idx.push(c + i, c + j, c + k); else idx.push(c + i, c + k, c + j);
            }
            up = y1;
          }
          // what can still be made out from the air: rows of solar panels on wide roofs, water tanks on stands
          if (this.fine && area > 200 && n <= 10 && (seed & 1) === 0) {
            const half = Math.min(9, Math.sqrt(area) * 0.24), rows = area > 500 ? 3 : 2, off = h > 11 ? 4.6 : 2.4;
            layer = ROOF + 6;
            for (let j = 0; j < rows; j++) {
              const d = off + j * 2.3, mx = cx - uz * d, mz = cz + ux * d;
              const at = (a: number, c: number, y: number): V => [mx + ux * a - uz * c, up + y, mz + uz * a + ux * c];
              face([at(-half, -0.9, 1.05), at(-half, 0.9, 0.3), at(half, 0.9, 0.3), at(half, -0.9, 1.05)], [[0, 0], [0, 1.9], [2 * half, 1.9], [2 * half, 0]]);
            }
          }
          if (this.fine && area > 130 && (seed & 3) === 1) {
            layer = ROOF;
            for (let j = 0; j < 2; j++) { const d = -3.4, e = j * 2.7 - 1.3, x = cx - uz * d + ux * e, z = cz + ux * d + uz * e; block(x, up, z, 0.18, 0.18, 0.7, ux, uz); block(x, up + 0.7, z, 1.05, 1.05, 1.5, ux, uz); }
          }
          if (area > 90 && kind !== 3 && (this.fine || h > 14)) {
            const many = Math.min(7, 1 + (area / 160) | 0);
            layer = ROOF + 5;
            if (h > 11) block(cx, up, cz, 2.2, 1.8, 2.7, ux, uz); // stair and lift house
            for (let j = 0; j < many; j++) {
              const q = P[(j * 2 + seed) % n]!, t = 0.3 + 0.45 * ((seed * (j + 3) * 0.137) % 1);
              block(cx + (q[0] - cx) * t, top, cz + (q[1] - cz) * t, 0.45 + 0.5 * ((j * 0.37 + r1) % 1), 0.4, 0.55 + 0.5 * ((j * 0.61 + r2) % 1), ux, uz);
            }
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor), 4, true));
      g.setAttribute('aWall', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('aInfo', new THREE.BufferAttribute(Uint8Array.from(info), 4));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, this.mat);
      m.position.set(ox, 0, oz);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false; m.updateMatrix();
      this.group.add(m);
    }
  }
}

function material(a: Assets, shared: { uNight: { value: number }; uNoise: { value: THREE.Texture }; uSunW: { value: THREE.Vector3 } }, fixed?: number[]) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  m.customProgramCacheKey = () => (fixed ? 'wall' : 'city');
  if (fixed) (m as unknown as { defines: Record<string, string> }).defines = { STANDARD: '', FIXED: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, facadeUniforms(), { uSkins: { value: a.skins }, uSkinN: { value: a.skinNormals }, uRoofs: { value: a.roofs }, uTints: { value: TINTS.map((c) => new THREE.Color(c)) }, uInfo: { value: new THREE.Vector4(...((fixed ?? [0, 0, 0, 0]) as [number, number, number, number])) } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n#ifdef FIXED\nuniform vec4 uInfo;\n#define aWall uv\n#define aInfo uInfo\n#else\nattribute vec2 aWall; attribute vec4 aInfo;\n#endif\nvarying vec2 vWall; varying vec4 vInfo; varying vec3 vN, vWorldP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall; vInfo = aInfo; vWorldP = (modelMatrix * vec4(position, 1.0)).xyz; vN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vWall; varying vec4 vInfo; varying vec3 vN, vWorldP;
uniform mediump sampler2DArray uRoofs; uniform vec3 uTints[8]; uniform float uNight; uniform sampler2D uNoise;
${FACADE_HEAD}`)
      .replace('#include <map_fragment>', /* glsl */ `
        float layer = floor(vInfo.x + 0.5), seed = floor(vInfo.y + 0.5);
        if (layer > 21.5) { // solar panels: deep blue glass in a pale grid
          gGlass = 0.0; gSun = 1.0; gLit = vec3(0.0); gRough = 0.22; gN = vec3(0.0, 0.0, 1.0); gMirror = 0.08;
          vec2 g = abs(fract(vWall / vec2(1.05, 1.9)) - 0.5);
          gCol = mix(vec3(0.012, 0.03, 0.085), vec3(0.42, 0.45, 0.5), step(0.45, max(g.x, g.y)));
        } else if (layer > 15.5) {
          gGlass = 0.0; gSun = 1.0; gLit = vec3(0.0); gRough = layer > 16.5 && layer < 18.5 ? 0.45 : 0.88; gN = vec3(0.0, 0.0, 1.0); gMirror = 0.04;
          vec3 col = texture(uRoofs, vec3(vWall / 4.0, layer - 16.0)).rgb;
          col *= 0.75 + 0.5 * texture2D(uNoise, vWorldP.xz / 29.0).g;
          col *= mix(vec3(1.0), uTints[int(mod(seed, 8.0))], 0.7);
          if (layer > 20.5) col *= mix(1.45, 1.0, step(0.5, abs(vN.y))); // plastered fronts are lighter than roofs
          gCol = col;
        } else facade();
        diffuseColor.rgb = gCol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        if (layer < 15.5) { vec3 wn = normalize(vN); normal = normalize((viewMatrix * vec4(vec3(-wn.z, 0.0, wn.x) * gN.x + vec3(0.0, gN.y, 0.0) + wn * gN.z, 0.0)).xyz); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, vec3(gMirror), gGlass);')
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nreflectedLight.directDiffuse *= gSun; reflectedLight.directSpecular *= gSun;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gLit * uNight * uNight;');
  };
  return m;
}
