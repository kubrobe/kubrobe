/** Winter plants grown in code: old street trees without leaves, cut-back ones with long new shoots, junipers and scrub. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Threads, threadMaterial, watch } from './threads';

export const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A tapering limb through several points. */
function limb(pts: THREE.Vector3[], r: number[], sides: number) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], n = pts.length;
  let side = V(1, 0, 0);
  for (let i = 0; i < n; i++) {
    const t = pts[Math.min(n - 1, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize();
    side = side.sub(t.clone().multiplyScalar(side.dot(t)));
    if (side.lengthSq() < 1e-4) side = V(0, 0, 1);
    side.normalize();
    const other = t.clone().cross(side);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2, d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
      pos.push(...pts[i]!.clone().addScaledVector(d, r[i]!).toArray()); nor.push(d.x, d.y, d.z);
      if (i + 1 < n && k < sides) { const q = i * (sides + 1) + k, w = q + sides + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

export interface Plant { solid: THREE.BufferGeometry | null; thin: THREE.BufferGeometry; }

/** `cut` trees were pruned hard: short thick arms that end in brooms of straight shoots. */
export function bare(seed: number, H: number, cut: boolean, fine: boolean): Plant {
  const rnd = random(seed), thin = new Threads(), solid: THREE.BufferGeometry[] = [], c = new THREE.Color();
  const jitter = (d: THREE.Vector3, k: number) => d.add(V((rnd() - 0.5) * k, (rnd() - 0.5) * k, (rnd() - 0.5) * k)).normalize();
  const lean = (d: THREE.Vector3, angle: number) => { const a = rnd() * 6.283, o = V(Math.cos(a), 0, Math.sin(a)); o.sub(d.clone().multiplyScalar(o.dot(d))).normalize(); return d.clone().multiplyScalar(Math.cos(angle)).addScaledVector(o, Math.sin(angle)).normalize(); };
  const line = (p: THREE.Vector3, d: THREE.Vector3, len: number, r0: number, r1: number, n: number, bend: number, rise: number) => {
    const pts = [p.clone()], rs = [r0], dir = d.clone();
    for (let i = 1; i <= n; i++) { jitter(dir, bend); dir.y += rise; dir.normalize(); pts.push(pts[i - 1]!.clone().addScaledVector(dir, len / n)); rs.push(r0 + (r1 - r0) * (i / n)); }
    if (r0 > 0.03) solid.push(limb(pts, rs, r0 > 0.12 ? 9 : 5));
    else { c.setRGB(0.082 + rnd() * 0.03, 0.07 + rnd() * 0.024, 0.06 + rnd() * 0.02); for (let i = 0; i < n; i++) thin.add(pts[i]!.toArray() as never, pts[i + 1]!.toArray() as never, rs[i]!, rs[i + 1]!, c); }
    return { pts, dir };
  };
  const on = (l: { pts: THREE.Vector3[] }, t: number) => { const f = t * (l.pts.length - 1), i = Math.min(l.pts.length - 2, f | 0); return { p: l.pts[i]!.clone().lerp(l.pts[i + 1]!, f - i), d: l.pts[i + 1]!.clone().sub(l.pts[i]!).normalize() }; };
  const R = H * 0.027, trunk = line(V(0, -0.3, 0), jitter(V(0, 1, 0), 0.12), H * (cut ? 0.36 : 0.27), R * 1.25, R * 0.85, 5, 0.14, 0.06);
  solid.push(limb([V(0, -0.3, 0), V(0, 0.15, 0), V(0, 0.7, 0)], [R * 1.9, R * 1.5, R * 1.15], 9));
  const many = fine ? 1 : 0.55, top = trunk.pts[5]!;
  if (cut) {
    for (let i = 0; i < 6; i++) {
      const a = line(i < 4 ? top.clone() : on(trunk, 0.7 + rnd() * 0.25).p, lean(V(0, 1, 0), 0.45 + rnd() * 0.5), H * (0.1 + rnd() * 0.12), R * 0.7, R * 0.5, 3, 0.35, 0.08);
      const end = a.pts[3]!;
      solid.push(new THREE.IcosahedronGeometry(R * 0.72, 1).translate(end.x, end.y, end.z).deleteAttribute('uv') as THREE.BufferGeometry);
      for (let j = 0; j < 15 * many; j++) {
        const s = line(end.clone().addScaledVector(jitter(V(), 1), R * 0.4), lean(a.dir, 0.15 + rnd() * 0.65), H * (0.26 + rnd() * 0.3), 0.022, 0.006, 5, 0.1, 0.13);
        for (let q = 0; q < 9; q++) { const o = on(s, 0.25 + rnd() * 0.72), w = line(o.p, lean(o.d, 0.5 + rnd() * 0.4), H * (0.04 + rnd() * 0.07), 0.009, 0.003, 2, 0.2, 0.08); if (fine && q % 3 === 0) { const e = on(w, 0.5); line(e.p, lean(e.d, 0.6), H * 0.03, 0.005, 0.003, 1, 0.1, 0); } }
      }
    }
  } else {
    const arms = 4 + ((rnd() * 2) | 0);
    for (let i = 0; i < arms; i++) {
      const a = line(i ? on(trunk, 0.72 + rnd() * 0.28).p : top.clone(), i ? lean(V(0, 1, 0), 0.55 + rnd() * 0.5) : jitter(V(0, 1, 0), 0.5), H * (0.38 + rnd() * 0.16), R * (0.55 + rnd() * 0.2), R * 0.13, 7, 0.26, 0.04);
      for (let j = 0; j < 8; j++) {
        const o = on(a, 0.18 + (j / 8) * 0.8), b = line(o.p, lean(o.d, 0.5 + rnd() * 0.55), H * (0.24 - 0.012 * j) * (0.7 + rnd() * 0.6), R * 0.24, 0.016, 5, 0.3, 0.035);
        for (let k = 0; k < 10 * many; k++) {
          const e = on(b, 0.15 + rnd() * 0.84), t = line(e.p, lean(e.d, 0.45 + rnd() * 0.6), H * (0.07 + rnd() * 0.09), 0.013, 0.005, 3, 0.3, 0.03);
          for (let q = 0; q < 7 * many + 1; q++) { const f = on(t, 0.2 + rnd() * 0.78); line(f.p, lean(f.d, 0.4 + rnd() * 0.6), H * (0.02 + rnd() * 0.045), 0.006, 0.0025, 1, 0.2, 0); }
        }
      }
    }
  }
  return { solid: merge(solid), thin: thin.geometry() };
}

/** Juniper or young pine: dense, dark, narrow at the top. */
export function conifer(seed: number, H: number, wide: number, fine: boolean): Plant {
  const rnd = random(seed), thin = new Threads(), c = new THREE.Color(), solid: THREE.BufferGeometry[] = [];
  solid.push(limb([V(0, -0.2, 0), V(0, H * 0.5, 0), V(0, H * 0.96, 0)], [H * 0.018, H * 0.012, 0.01], 6));
  const heart = new THREE.ConeGeometry(wide * 0.5, H * 0.84, 11, 8), p = heart.attributes.position!;
  for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 5 + p.getZ(i) * 7)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  heart.computeVertexNormals(); heart.translate(0, H * 0.5, 0);
  const inner = (heart.index ? heart.toNonIndexed() : heart).deleteAttribute('uv') as THREE.BufferGeometry;
  const n = fine ? 300 : 110;
  for (let i = 0; i < n; i++) {
    const t = i / n, y = H * (0.07 + 0.9 * t), out = wide * (1 - t) ** 0.8 * (0.7 + rnd() * 0.45) + 0.12, a = i * 2.39996 + rnd(), up = 0.1 + 0.6 * t + rnd() * 0.25;
    const dx = Math.cos(a), dz = Math.sin(a);
    for (let j = 0; j < 30; j++) {
      const s = 0.3 + 0.7 * rnd(), bx = dx * out * s, by = y + up * out * s, bz = dz * out * s, w = 0.1 + rnd() * 0.12, q = rnd() * 6.283, e = (rnd() - 0.25) * 1.3;
      const lit = 0.55 + 0.6 * s * rnd();
      c.setRGB(0.05 * lit, 0.068 * lit, 0.036 * lit);
      thin.add([bx, by, bz], [bx + (dx * 0.8 + Math.cos(q) * 0.7) * w, by + e * w, bz + (dz * 0.8 + Math.sin(q) * 0.7) * w], 0.02, 0.008, c);
    }
  }
  return { solid: merge([...solid, inner]), thin: thin.geometry() };
}

/** A clump of leafless stems. */
export function scrub(seed: number, H: number, fine: boolean): Plant {
  const rnd = random(seed), thin = new Threads(), c = new THREE.Color();
  for (let i = 0; i < (fine ? 46 : 22); i++) {
    const a = rnd() * 6.283, o = rnd() * 0.5, l = H * (0.5 + rnd() * 0.6), sx = Math.cos(a) * (0.15 + rnd() * 0.45), sz = Math.sin(a) * (0.15 + rnd() * 0.45);
    let p = [Math.cos(a) * o * 0.6, 0, Math.sin(a) * o * 0.6] as [number, number, number];
    const red = rnd(); c.setRGB(0.095 + red * 0.035, 0.07 + red * 0.012, 0.052);
    for (let j = 0; j < 4; j++) {
      const q: [number, number, number] = [p[0] + (sx * l) / 4 + (rnd() - 0.5) * 0.12, p[1] + l / 4, p[2] + (sz * l) / 4 + (rnd() - 0.5) * 0.12];
      thin.add(p, q, 0.012 - j * 0.0025, 0.0095 - j * 0.0025, c);
      for (let k = 0; k < 3; k++) thin.add(q, [q[0] + (rnd() - 0.5) * 0.6, q[1] + rnd() * 0.45, q[2] + (rnd() - 0.5) * 0.6], 0.005, 0.0025, c);
      p = q;
    }
  }
  return { solid: null, thin: thin.geometry() };
}

function merge(list: THREE.BufferGeometry[]) {
  return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** Stands copies of one plant at [x, z, scale]; bark follows the noise a little. */
export function stand(plant: Plant, at: [x: number, z: number, s: number, y?: number][], bark: THREE.Material, thin: THREE.Material) {
  const group = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
  const put = (g: THREE.BufferGeometry, mat: THREE.Material, shade: boolean) => {
    const mesh = new THREE.InstancedMesh(g, mat, at.length);
    at.forEach(([x, z, s, y = 0], i) => mesh.setMatrixAt(i, m.compose(V(x, y, z), q.setFromAxisAngle(up, (x * 7.3 + z * 3.1) % 6.283), V(s, s, s))));
    mesh.castShadow = mesh.receiveShadow = shade;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  if (plant.solid) put(plant.solid, bark, true);
  watch(put(plant.thin, thin, false));
  return group;
}
export const twigs = () => threadMaterial();
