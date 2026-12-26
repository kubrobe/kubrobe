/**
 * Real trees: a trunk that forks into limbs, with hundreds of small twigs of photographed leaves on
 * them. The nearest ones are drawn this way; further off the same trees stand as upright pictures.
 */
import * as THREE from 'three';

/** Squares of sprigs.webp (4 x 4): twigs of elm, plane, poplar, pine, yellow, red, bush, fir, bare twigs, then barks: dark, pale, red, then tufts of grass: long, short, dry, weeds. */
const COLS = 4, ROWS = 4;
export interface Shape { leaf: number; bark: number; /** Half the width against the height. */ wide: number }
/** elm, plane, poplar, red pine, yellow autumn, bare, bush, fir. */
export const SHAPES: Shape[] = [{ leaf: 0, bark: 9, wide: 0.54 }, { leaf: 1, bark: 10, wide: 0.54 }, { leaf: 2, bark: 10, wide: 0.2 }, { leaf: 3, bark: 11, wide: 0.42 }, { leaf: 4, bark: 9, wide: 0.5 }, { leaf: 8, bark: 9, wide: 0.54 }, { leaf: 6, bark: 9, wide: 0.75 }, { leaf: 7, bark: 9, wide: 0.24 }];

/** One tree, a metre tall for every metre of its size: scale it to its height. `fine` 1 for computers, 0 for phones. */
export function grow(kind: number, fine: number, seed = kind * 37 + 11): THREE.BufferGeometry {
  const { leaf, bark, wide } = SHAPES[kind]!, pos: number[] = [], nor: number[] = [], uv: number[] = [], tint: number[] = [], idx: number[] = [];
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const cell = (c: number, u: number, v: number): [number, number] => [((c % COLS) + 0.012 + u * 0.976) / COLS, (((c / COLS) | 0) + 0.012 + v * 0.976) / ROWS];
  /** A tapering limb; bark runs along it. */
  const limb = (P: THREE.Vector3[], r: number[], sides: number) => {
    let side = V(1, 0, 0); const base = pos.length / 3; let run = 0;
    P.forEach((p, i) => {
      const t = P[Math.min(P.length - 1, i + 1)]!.clone().sub(P[Math.max(0, i - 1)]!).normalize(); side = side.sub(t.clone().multiplyScalar(side.dot(t))); if (side.lengthSq() < 1e-5) side = V(0, 0, 1); side.normalize(); const o = t.clone().cross(side);
      if (i) run += p.distanceTo(P[i - 1]!);
      for (let k = 0; k <= sides; k++) { const a = (k / sides) * 6.28319, d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(o, Math.sin(a)); pos.push(p.x + d.x * r[i]!, p.y + d.y * r[i]!, p.z + d.z * r[i]!); nor.push(d.x, d.y, d.z); const w = (run * 2.2) % 2; uv.push(...cell(bark, Math.abs(((k / sides) * 2) % 2 - 1) * 0.6, w > 1 ? 2 - w : w)); const h = Math.min(1, 0.62 + p.y * 0.4); tint.push(h, h, h, 0); }
      if (i) for (let k = 0; k < sides; k++) { const q = base + (i - 1) * (sides + 1) + k, w = q + sides + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
    });
  };
  const mid = V(0, kind === 6 ? 0.25 : kind === 2 || kind === 7 ? 0.5 : 0.6, 0);
  /** A twig card: its stem at `p`, pointing along `d`. */
  const card = (p: THREE.Vector3, d: THREE.Vector3, size: number, roll: number, dark: number) => {
    let x = V(d.z, 0, -d.x); if (x.lengthSq() < 1e-4) x = V(1, 0, 0); x.normalize(); const f = x.clone().cross(d).normalize(); x.multiplyScalar(Math.cos(roll)).addScaledVector(f, Math.sin(roll)); const face = x.clone().cross(d).normalize();
    const n0 = pos.length / 3, bow = (rnd() - 0.3) * 0.22 * size, c = 0.88 + rnd() * 0.24, w = 0.94 + rnd() * 0.12;
    for (const [u, v] of [[-0.5, 0], [0.5, 0], [-0.5, 0.52], [0.5, 0.52], [-0.5, 1], [0.5, 1]] as const) {
      const q = p.clone().addScaledVector(d, v * size).addScaledVector(x, u * size).addScaledVector(face, bow * Math.sin(v * 3)); q.y -= v * v * size * 0.12;
      pos.push(q.x, q.y, q.z); const o = q.clone().sub(mid); o.y *= 0.8; const deep = Math.min(1, o.length() / (kind === 2 || kind === 7 ? 0.42 : 0.44)); o.normalize().addScaledVector(face, face.dot(o) > 0 ? 0.35 : -0.35).normalize();
      nor.push(o.x, o.y, o.z); uv.push(...cell(leaf, u + 0.5, 1 - v)); const l = (dark + (1 - dark) * deep ** 1.6) * (0.72 + 0.34 * Math.min(1, Math.max(0, (q.y - 0.15) / 0.8))) * c; tint.push(l * w, l, l / w, 0.3 + v);
    }
    idx.push(n0, n0 + 1, n0 + 2, n0 + 1, n0 + 3, n0 + 2, n0 + 2, n0 + 3, n0 + 4, n0 + 3, n0 + 5, n0 + 4);
  };
  const lean = (d: THREE.Vector3, a: number, round = rnd() * 6.283) => { const o = V(Math.cos(round), 0, Math.sin(round)); o.sub(d.clone().multiplyScalar(o.dot(d))).normalize(); return d.clone().multiplyScalar(Math.cos(a)).addScaledVector(o, Math.sin(a)).normalize(); };
  const walk = (p: THREE.Vector3, d: THREE.Vector3, len: number, n: number, bend: number, rise: number) => { const P = [p.clone()], q = d.clone(); for (let i = 0; i < n; i++) { q.add(V((rnd() - 0.5) * bend, (rnd() - 0.5) * bend + rise, (rnd() - 0.5) * bend)).normalize(); P.push(P[i]!.clone().addScaledVector(q, len / n)); } return P; };
  const at = (P: THREE.Vector3[], t: number) => { const f = Math.min(0.999, t) * (P.length - 1), i = f | 0; return { p: P[i]!.clone().lerp(P[i + 1]!, f - i), d: P[i + 1]!.clone().sub(P[i]!).normalize() }; };
  const taper = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n) ** 0.8), sides = fine ? 7 : 5;
  if (kind === 6) { // a bush: twigs from the ground up, no trunk
    const n = fine ? 60 : 26;
    for (let i = 0; i < n; i++) { const a = i * 2.39996, t = Math.sqrt((i + 0.5) / n), r = t * 0.46, d = V(Math.cos(a) * t * 1.1, 1.05 - t * 0.55, Math.sin(a) * t * 1.1).normalize(); card(V(Math.cos(a) * r, 0.02 + (1 - t) * 0.42 * rnd(), Math.sin(a) * r), lean(d, rnd() * 0.3), 0.5 + rnd() * 0.16, rnd() * 3.1, 0.5); }
  } else if (kind === 7) { // a fir: rings of sprays, long below and short above
    limb([V(0, -0.02, 0), V(0, 0.5, 0), V(0, 0.98, 0)], [0.022, 0.012, 0.002], sides);
    const n = fine ? 150 : 74; for (let i = 0; i < n; i++) { const t = i / n, y = 0.07 + 0.86 * t, a = i * 2.39996 + rnd() * 0.4, l = (wide * 1.15) * (1 - t) ** 0.85 + 0.05; card(V(0, y, 0).add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(l * 0.12)), V(Math.cos(a), 0.12 + 0.75 * t * t - 0.2 * (1 - t), Math.sin(a)).normalize(), l * 1.06, Math.PI / 2 + (rnd() - 0.5) * 0.7, 0.42); }
  } else if (kind === 2) { // a poplar: everything sweeps up along one trunk
    const T = walk(V(0, -0.02, 0), V(0, 1, 0), 0.92, 5, 0.05, 0.05); limb(T, taper(0.02, 0.004, 5), sides);
    const n = fine ? 210 : 104; for (let i = 0; i < n; i++) { const t = i / n, { p } = at(T, 0.1 + 0.86 * t), a = i * 2.39996 + rnd(), r = wide * 0.62 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.7 * (0.25 + 0.75 * rnd()); card(p.add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), V(Math.cos(a) * 0.36, 1, Math.sin(a) * 0.36).normalize(), 0.17 + rnd() * 0.07, a + rnd(), 0.4); }
  } else if (kind === 3) { // a red pine: bare crooked trunk, flat clouds of needles
    const T = walk(V(0, -0.02, 0), V(0.06, 1, 0).normalize(), 0.93, 7, 0.34, 0.12); limb(T, taper(0.024, 0.006, 7), sides + 1);
    const n = 13; for (let i = 0; i < n; i++) { const t = 0.44 + 0.56 * (i / (n - 1)), { p } = at(T, t), a = i * 2.39996 + rnd() * 0.6, l = (0.36 * (1.18 - t) + 0.05) * (0.75 + rnd() * 0.5), B = walk(p, V(Math.cos(a), 0.18 + rnd() * 0.25, Math.sin(a)).normalize(), l, 3, 0.3, 0.05); limb(B, taper(0.0085, 0.003, 3), 4);
      for (let k = 0; k < (fine ? 20 : 11); k++) { const q = at(B, 0.35 + rnd() * 0.65), b = rnd() * 6.283, o = rnd() * 0.075; card(q.p.add(V(Math.cos(b) * o, rnd() * 0.012, Math.sin(b) * o)), V(Math.cos(b) * 0.95, 0.35 + rnd() * 0.75, Math.sin(b) * 0.95).normalize(), 0.105 + rnd() * 0.045, rnd() * 3.1, 0.62); } }
  } else { // a broad crown on a forked trunk
    const leafless = kind === 5, T = walk(V(0, -0.02, 0), V(0, 1, 0), 0.25, 3, 0.16, 0.1); limb([V(0, -0.02, 0), V(0, 0.018, 0), ...T.slice(1)], [0.042, 0.029, 0.025, 0.022, 0.0195], sides + 1);
    const arms = 5, tips: { p: THREE.Vector3; d: THREE.Vector3; t: number }[] = [];
    for (let i = 0; i < arms; i++) {
      const A = walk(i < 3 ? T[3]!.clone() : at(T, 0.72 + rnd() * 0.2).p, i ? lean(V(0, 1, 0), 0.5 + rnd() * 0.42, i * (6.283 / (arms - 1)) + rnd() * 0.7) : lean(V(0, 1, 0), 0.12), 0.46 + rnd() * 0.08, 5, 0.26, 0.06); limb(A, taper(0.0145, 0.0035, 5), sides);
      for (let j = 0; j < 7; j++) { const o = at(A, 0.24 + (j / 7) * 0.74), B = walk(o.p, lean(o.d, 0.55 + rnd() * 0.5), 0.2 - j * 0.011 + rnd() * 0.05, 3, 0.34, 0.03); limb(B, taper(0.0055, 0.0018, 3), fine ? 4 : 3); for (let k = 0; k < (leafless ? 5 : fine ? 14 : 7); k++) { const q = at(B, 0.2 + 0.8 * ((k + rnd()) / (leafless ? 5 : fine ? 14 : 7))); tips.push({ p: q.p, d: lean(q.d, 0.25 + rnd() * 0.8), t: k }); } }
      for (let k = 0; k < (fine ? 8 : 4); k++) { const q = at(A, 0.6 + rnd() * 0.4); tips.push({ p: q.p, d: lean(q.d, rnd() * 0.9), t: 0 }); }
    }
    for (const { p, d } of tips) card(p, d, leafless ? 0.2 + rnd() * 0.06 : 0.135 + rnd() * 0.06, rnd() * 3.14, leafless ? 0.8 : 0.36);
  }
  const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  // as tall as its size says, whatever the dice did
  let top = 0, out = 0; for (let i = 0; i < pos.length; i += 3) { top = Math.max(top, pos[i + 1]!); out = Math.max(out, Math.hypot(pos[i]!, pos[i + 2]!)); }
  const kx = Math.min(1 / top, wide / out); for (let i = 0; i < pos.length; i += 3) { pos[i]! *= kx; pos[i + 1]! /= top; pos[i + 2]! *= kx; }
  f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('aLeaf', tint, 4); g.setIndex(idx); return g;
}
