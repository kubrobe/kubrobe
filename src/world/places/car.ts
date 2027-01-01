/**
 * Cars drawn out of cross-sections: rounded bodies with cut wheel arches, a glasshouse with pillars,
 * lamps that wrap round the corners, seams and wheels. No make, no badge, no number on the plate.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** One kind of car, nose along +z. Rows: z, half width, height of the shoulder, height in the middle, half width of the roof (0 where there is no roof). */
interface Type { long: [number, number]; axle: [number, number]; wheel: number; sill: number; ribs: [number, number, number, number, number][]; post: number[]; name: string }
const TYPES: Record<string, Type> = {
  saloon: { name: 'saloon', long: [-2.24, 2.2], axle: [-1.33, 1.3], wheel: 0.315, sill: 0.2, post: [-0.12], ribs: [[-2.24, 0.68, 0.86, 0.9, 0], [-2.12, 0.79, 0.97, 1.0, 0], [-1.75, 0.835, 0.985, 1.04, 0], [-1.42, 0.85, 0.98, 1.07, 0.66], [-0.86, 0.862, 0.965, 1.4, 0.575], [-0.4, 0.866, 0.95, 1.465, 0.585], [0.15, 0.866, 0.935, 1.455, 0.59], [0.46, 0.864, 0.925, 1.4, 0.59], [1.16, 0.85, 0.9, 0.97, 0.7], [1.6, 0.83, 0.85, 0.91, 0], [1.98, 0.77, 0.75, 0.81, 0], [2.14, 0.7, 0.66, 0.7, 0], [2.2, 0.62, 0.6, 0.62, 0]] },
  hatch: { name: 'hatch', long: [-1.78, 1.84], axle: [-1.13, 1.16], wheel: 0.29, sill: 0.2, post: [-0.08], ribs: [[-1.78, 0.66, 0.9, 0.93, 0.6], [-1.7, 0.735, 0.97, 1.05, 0.62], [-1.42, 0.775, 0.98, 1.44, 0.555], [-0.9, 0.79, 0.965, 1.515, 0.57], [-0.2, 0.795, 0.945, 1.525, 0.58], [0.3, 0.795, 0.93, 1.47, 0.58], [1.08, 0.785, 0.9, 0.99, 0.68], [1.42, 0.765, 0.85, 0.92, 0], [1.68, 0.7, 0.75, 0.8, 0], [1.8, 0.63, 0.65, 0.68, 0], [1.84, 0.57, 0.59, 0.6, 0]] },
  suv: { name: 'suv', long: [-2.26, 2.22], axle: [-1.36, 1.34], wheel: 0.36, sill: 0.29, post: [-0.1, -1.05], ribs: [[-2.26, 0.74, 1.0, 1.06, 0.68], [-2.16, 0.84, 1.09, 1.2, 0.7], [-1.9, 0.89, 1.11, 1.56, 0.63], [-1.3, 0.91, 1.1, 1.655, 0.645], [-0.3, 0.915, 1.08, 1.68, 0.655], [0.3, 0.915, 1.065, 1.62, 0.655], [1.02, 0.905, 1.04, 1.13, 0.76], [1.55, 0.885, 1.0, 1.07, 0], [1.98, 0.83, 0.91, 0.98, 0], [2.16, 0.75, 0.8, 0.84, 0], [2.22, 0.67, 0.72, 0.74, 0]] },
  van: { name: 'van', long: [-1.72, 1.66], axle: [-0.98, 1.02], wheel: 0.27, sill: 0.24, post: [0.18, -0.78], ribs: [[-1.72, 0.64, 1.02, 1.1, 0.6], [-1.66, 0.69, 1.05, 1.62, 0.58], [-1.45, 0.705, 1.05, 1.77, 0.585], [-0.4, 0.71, 1.04, 1.8, 0.6], [0.62, 0.71, 1.02, 1.76, 0.6], [1.0, 0.71, 0.99, 1.62, 0.6], [1.44, 0.69, 0.93, 1.02, 0.63], [1.6, 0.64, 0.8, 0.86, 0], [1.66, 0.57, 0.7, 0.74, 0]] },
};
export const CAR_KINDS = Object.keys(TYPES);
/** Parts: 1 paint, 2 glass, 3 black plastic and rubber, 4 bright metal, 5 head lamp, 6 tail lamp, 7 plate. */
const PART: Record<number, number[]> = { 1: [1, 1, 1], 2: [0.012, 0.016, 0.02], 3: [0.022, 0.022, 0.024], 4: [0.5, 0.51, 0.53], 5: [0.78, 0.8, 0.84], 6: [0.42, 0.014, 0.012], 7: [0.66, 0.66, 0.63] };

const made = new Map<string, THREE.BufferGeometry>();
export function carGeometry(fine = true, kind = 'saloon') {
  const key = `${kind}${fine}`, old = made.get(key); if (old?.attributes.position && (old.attributes.position as THREE.BufferAttribute).array) return old;
  const T = TYPES[kind]!, R = T.ribs, r = T.wheel, arch = r + 0.055;
  // stations: the ribs, points between them, and close ones over the wheels
  const zs = new Set<number>(R.map((q) => q[0])); const add = (z: number) => { if (![...zs].some((q) => Math.abs(q - z) < 0.028)) zs.add(z); };
  for (const a of T.axle) for (const t of fine ? [-1, -0.94, -0.77, -0.5, -0.17, 0.17, 0.5, 0.77, 0.94, 1] : [-1, -0.88, -0.45, 0.45, 0.88, 1]) add(a + t * arch);
  for (const p of T.post) { add(p - 0.035); add(p + 0.035); }
  if (fine) for (let i = 0; i + 1 < R.length; i++) if (R[i + 1]![0] - R[i]![0] > 0.3) add((R[i]![0] + R[i + 1]![0]) / 2);
  const Z = [...zs].sort((a, b) => a - b);
  const rib = (z: number) => { // smooth through the ribs
    let i = 0; while (i + 2 < R.length && R[i + 1]![0] < z) i++; const a = R[i]!, b = R[i + 1]!, p = R[Math.max(0, i - 1)]!, n = R[Math.min(R.length - 1, i + 2)]!, t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
    return [1, 2, 3, 4].map((k) => { const s0 = ((b[k]! - p[k]!) / Math.max(0.01, b[0] - p[0])) * (b[0] - a[0]) * 0.8, s1 = ((n[k]! - a[k]!) / Math.max(0.01, n[0] - a[0])) * (b[0] - a[0]) * 0.8; if (k === 4 && (!a[k] || !b[k])) return a[k]! && b[k]! ? 0 : Math.max(a[k]!, b[k]!); const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k]! + (t3 - 2 * t2 + t) * s0 + (3 * t2 - 2 * t3) * b[k]! + (t3 - t2) * s1; }) as [number, number, number, number];
  };
  const cab0 = R.findIndex((q) => q[4] > 0), roofs = R.filter((q) => q[4] > 0), zBack = roofs[0]![0], zFront = roofs[roofs.length - 1]![0], peak = Math.max(...R.map((q) => q[3])), top = R.filter((q) => q[3] > peak - 0.13), roof0 = top[0]![0], roof1 = top[top.length - 1]![0]; void cab0;
  const ring = Z.map((z) => {
    const [w, belt, mid, rw] = rib(z), inCab = z > zBack - 1e-3 && z < zFront + 1e-3; let low = T.sill; for (const a of T.axle) { const d = arch * arch - (z - a) ** 2; if (d > -1e-6) low = Math.max(low, r + 0.01 + Math.sqrt(Math.max(0, d))); }
    const nose = Math.min(z - T.long[0], T.long[1] - z), tuck = nose < 0.3 ? (0.3 - nose) * 0.35 : 0; low = Math.max(low, T.sill + tuck);
    const y = (t: number) => low + (belt - low) * t, P: [number, number][] = [[w - 0.085, low], [w - 0.018, y(0.14)], [w, y(0.42)], [w - 0.012, y(0.72)], [w - 0.03, y(0.93)], [w - 0.062, belt + 0.012]];
    if (inCab && mid > belt + 0.09) { const h = mid - belt, e = rw + 0.0; P.push([w - 0.062 + (e - w + 0.062) * 0.5 + 0.012, belt + h * 0.47], [e, belt + h * 0.86], [e - 0.06, mid - 0.02], [e * 0.5, mid + 0.004], [0, mid + 0.012]); }
    else P.push([w - 0.1, belt + (mid - belt) * 0.45], [w - 0.17, belt + (mid - belt) * 0.78], [w * 0.68, mid - 0.008], [w * 0.36, mid + 0.006], [0, mid + 0.012]);
    return P;
  });
  const pos: number[] = [], part: number[] = [], idx: number[] = [], tag: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], k: number, flip: boolean) => { const n = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(p[0]!, p[1]!, p[2]!); part.push(...PART[k]!, k); tag.push(k === 1 ? 1 : k); } idx.push(...(flip ? [n, n + 2, n + 1, n + 1, n + 2, n + 3] : [n, n + 1, n + 2, n + 1, n + 3, n + 2])); };
  for (let i = 0; i + 1 < Z.length; i++) for (const s of [1, -1]) for (let j = 0; j < 10; j++) {
    const z0 = Z[i]!, z1 = Z[i + 1]!, zm = (z0 + z1) / 2, at = (q: number, k: number) => [ring[q]![k]![0] * s, ring[q]![k]![1], Z[q]!], side = zm > roof0 - 0.42 * (kind === 'saloon' ? 1 : 0.3) && zm < roof1 + 0.3, screen = (zm > roof1 && zm < zFront) || (zm < roof0 && zm > zBack);
    let k = 1; const posts = T.post.some((p) => Math.abs(zm - p) < 0.036), fromEnd = Math.min(zm - T.long[0], T.long[1] - zm), front = zm > 0;
    if (j === 0) k = 3; else if (screen && j >= 7) k = 2; else if (zm > zBack && zm < zFront && (j === 5 || j === 6)) k = posts ? 3 : side ? 2 : screen ? 3 : 1;
    else if (front && fromEnd < 0.26 && (j === 3 || j === 4)) k = 5; else if (!front && fromEnd < (kind === 'saloon' ? 0.2 : 0.1) && (j === 3 || j === 4)) k = 6;
    quad(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), k, s < 0);
  }
  // nose and tail: straight across from side to side
  for (const [i, flip] of [[0, true], [Z.length - 1, false]] as const) for (let j = 0; j < 10; j++) {
    const a = ring[i]![j]!, b = ring[i]![j + 1]!, z = Z[i]!, f = !flip, X = 0.46;
    const strip = (x0: number, x1: number, y0: number, y1: number, X0: number, X1: number, k: number) => quad([x0, y0, z], [X0, y1, z], [x1, y0, z], [X1, y1, z], k, flip);
    if (f && (j === 1 || j === 2)) { strip(a[0], X * (j === 1 ? 1.15 : 1), a[1], b[1], b[0], X * 1.0, 1); strip(X * (j === 1 ? 1.15 : 1), -X * (j === 1 ? 1.15 : 1), a[1], b[1], X, -X, 3); strip(-X * (j === 1 ? 1.15 : 1), -a[0], a[1], b[1], -X, -b[0], 1); }
    else if (j === 3 || j === 4) { const e = f ? 0.4 : 0.5; strip(a[0], e, a[1], b[1], b[0], e, f ? 5 : 6); strip(e, -e, a[1], b[1], e, -e, 1); strip(-e, -a[0], a[1], b[1], -e, -b[0], f ? 5 : 6); }
    else strip(a[0], -a[0], a[1], b[1], b[0], -b[0], j === 0 ? 3 : !f && kind !== 'saloon' && j > 5 ? 2 : 1);
  }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 4)); body.setIndex(idx); smooth(body, tag);
  const parts = [body.toNonIndexed()], put = (g: THREE.BufferGeometry, k: number, c = PART[k]!) => { g.deleteAttribute('uv'); const q = g.index ? g.toNonIndexed() : g; q.setAttribute('aPart', new THREE.Float32BufferAttribute(Array.from({ length: q.attributes.position!.count }, () => [...c, k]).flat(), 4)); parts.push(q); };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, k: number, ry = 0) => put(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), k), wide = rib(0)[0];
  for (const s of [-1, 1]) {
    for (const z of T.axle) {
      const w = rib(z)[0], x = s * (w - 0.115), seg = fine ? 22 : 11;
      put(new THREE.CylinderGeometry(r, r, 0.2, seg).rotateZ(Math.PI / 2).translate(x, r, z), 3);
      put(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.205, seg).rotateZ(Math.PI / 2).translate(x, r, z), 3, [0.05, 0.05, 0.055]);
      if (fine) for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.02, r * 0.6, 0.075).translate(0, r * 0.32, 0).rotateX((i / 5) * 6.2832).translate(x + s * 0.1, r, z), 4);
      put(fine ? new THREE.TorusGeometry(r * 0.66, 0.014, 5, 20).rotateY(Math.PI / 2).translate(x + s * 0.1, r, z) : new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.012, 9).rotateZ(Math.PI / 2).translate(x + s * 0.104, r, z), 4);
      // the dark hollow the wheel sits in
      put(new THREE.CylinderGeometry(arch - 0.004, arch - 0.004, 0.34, fine ? 16 : 8, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(s * (w - 0.24), r + 0.01, z), 3, [0.006, 0.006, 0.007]);
    }
    const mz = roof1 + (zFront - roof1) * 0.62; box(0.15, 0.1, 0.1, s * (wide + 0.05), rib(mz)[1] + 0.09, mz, 1);
    if (fine) {
      for (const z of [T.post[0]!, roof1 + 0.52, ...(T.post[0]! - 0.95 > T.axle[0] ? [T.post[0]! - 0.95] : [])]) { const w = rib(z)[0], b = rib(z)[1]; box(0.006, (b - T.sill) * 0.8, 0.012, s * (w - 0.004), T.sill + (b - T.sill) * 0.52, z, 3); }
      for (const z of [T.post[0]! + 0.16, T.post[0]! - 0.78]) box(0.028, 0.032, 0.17, s * (wide + 0.002), rib(z)[1] - 0.13, z, 1);
      box(0.012, 0.035, T.axle[1] - T.axle[0] - 2 * arch, s * (wide - 0.012), T.sill + 0.05, (T.axle[0] + T.axle[1]) / 2, 3);
    }
  }
  box(0.5, 0.11, 0.02, 0, T.sill + 0.2, T.long[1] + 0.005, 7); box(0.5, 0.11, 0.02, 0, kind === 'saloon' ? 0.78 : 0.62, T.long[0] - 0.005, 7);
  const g = mergeGeometries(parts)!; g.computeBoundingSphere(); made.set(key, g); return g;
}

/** The same car from far off: a body, a glasshouse with its roof, two axles. Under sixty triangles. */
export function farCar(kind = 'saloon') {
  const key = `far${kind}`, old = made.get(key); if (old?.attributes.position && (old.attributes.position as THREE.BufferAttribute).array) return old;
  const T = TYPES[kind]!, [z0, z1] = T.long, roofs = T.ribs.filter((q) => q[4] > 0), w = Math.max(...T.ribs.map((q) => q[1])), high = Math.max(...T.ribs.map((q) => q[3])), belt = high * 0.63;
  const back = roofs[0]![0], front = roofs[roofs.length - 1]![0], len = front - back;
  const box = (wide: number, h: number, d: number, y: number, z: number, k: number) => {
    const g = new THREE.BoxGeometry(wide, h, d).translate(0, y, z).toNonIndexed(); g.deleteAttribute('uv');
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position!.count }, () => [...PART[k]!, k]).flat(), 4));
    return g;
  };
  const g = mergeGeometries([
    box(w * 2, belt - T.sill, z1 - z0, (belt + T.sill) / 2, (z0 + z1) / 2, 1),
    box(w * 1.6, high - belt - 0.08, len * 0.82, (belt + high - 0.08) / 2, (back + front) / 2 - len * 0.04, 2),
    box(w * 1.45, 0.08, len * 0.6, high - 0.04, (back + front) / 2 - len * 0.06, 1),
    ...T.axle.map((z) => box(w * 2.04, T.wheel * 1.7, T.wheel * 1.8, T.wheel * 0.85, z, 3)),
  ])!;
  g.computeBoundingSphere(); made.set(key, g); return g;
}

/** Paint that mirrors the sky, glass, rubber and lamps in one material. The paint colour is the instance's own; lamps come on with the night. */
export function carMaterial(night?: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  m.customProgramCacheKey = () => 'car';
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = night ?? { value: 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPart; varying vec4 vPart; varying vec3 vCarP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = aPart; vCarP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPart; varying vec3 vCarP; uniform float uNight;')
      .replace('#include <color_fragment>', `float part = floor(vPart.w + 0.5); bool painted = part < 1.5; vec3 coat = vec3(0.7);
        #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
          coat = vColor;
        #endif
        diffuseColor.rgb = painted ? coat : vPart.rgb; if (painted) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.13), 0.22 * smoothstep(0.62, 0.22, vCarP.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = painted ? 0.2 : part < 2.5 ? 0.04 : part < 3.5 ? 0.75 : part < 4.5 ? 0.3 : part < 6.5 ? 0.12 : 0.5;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = part > 3.5 && part < 4.5 ? 0.85 : 0.0;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = max(material.specularColor, vec3(painted ? 0.075 : part < 2.5 ? 0.14 : 0.04));')
      .replace('#include <emissivemap_fragment>', 'if (part > 4.5 && part < 6.5) totalEmissiveRadiance += (part < 5.5 ? vec3(1.0, 0.9, 0.72) * 5.0 : vec3(1.0, 0.05, 0.03) * 2.2) * uNight;');
  };
  return m;
}
/** Rounds the normals between faces of the same part that meet at a gentle angle. */
function smooth(g: THREE.BufferGeometry, tag: number[]) {
  g.computeVertexNormals();
  const p = g.attributes.position!, n = g.attributes.normal!, at = new Map<string, number[]>(), v = new THREE.Vector3();
  const own = Array.from({ length: n.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(n, i)), key = (i: number) => `${Math.round(p.getX(i) * 400)},${Math.round(p.getY(i) * 400)},${Math.round(p.getZ(i) * 400)}`;
  own.forEach((_, i) => (at.get(key(i)) ?? at.set(key(i), []).get(key(i))!).push(i));
  own.forEach((o, i) => { v.set(0, 0, 0); for (const q of at.get(key(i))!) if (own[q]!.dot(o) > (tag[q] === tag[i] ? 0.45 : 0.8)) v.add(own[q]!); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); });
}

/** Which cars a country drives: kind and how often. */
const FLEET = { uz: [['saloon', 0.56], ['hatch', 0.82], ['van', 0.93], ['suv', 1]], kr: [['saloon', 0.44], ['suv', 0.8], ['hatch', 0.95], ['van', 1]] } as const;
export const kindOf = (land: 'uz' | 'kr', i: number) => { const r = Math.abs(Math.sin(i * 78.233 + 3.1) * 43758.5453) % 1; return FLEET[land].find((k) => r < k[1])![0]; };
/** Parked cars: one drawing per kind. */
export function park(land: 'uz' | 'kr', at: { m: THREE.Matrix4; c: THREE.Color }[], fine: boolean, night?: { value: number }) {
  const out = new THREE.Group(), mat = carMaterial(night), sort = new Map<string, { m: THREE.Matrix4; c: THREE.Color }[]>(); at.forEach((a, i) => { const k = kindOf(land, i); (sort.get(k) ?? sort.set(k, []).get(k)!).push(a); });
  for (const [k, list] of sort) { const o = new THREE.InstancedMesh(carGeometry(fine, k), mat, list.length); list.forEach((a, i) => { o.setMatrixAt(i, a.m); o.setColorAt(i, a.c); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); out.add(o); }
  return out;
}
