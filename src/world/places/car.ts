/** A small saloon car lofted from a few cross-sections, nose along +z. Vertex colour: white takes the paint, the rest is glass, rubber and lights. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** z, half width at the belt, height of the bonnet or belt, roof height (0 where there is none), half width of the roof. */
const RIBS: [z: number, w: number, belt: number, roof: number, rw: number][] = [
  [-2.2, 0.62, 0.74, 0, 0], [-2.14, 0.78, 0.92, 0, 0], [-1.7, 0.84, 1.0, 0, 0], [-1.38, 0.85, 1.0, 1.04, 0.72], [-0.75, 0.86, 0.97, 1.41, 0.6], [-0.1, 0.86, 0.95, 1.47, 0.59], [0.35, 0.86, 0.94, 1.43, 0.6], [1.08, 0.85, 0.94, 0.97, 0.72], [1.5, 0.84, 0.88, 0, 0], [2.02, 0.76, 0.76, 0, 0], [2.18, 0.58, 0.62, 0, 0],
];
export function carGeometry(fine = true) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], ring: number[][][] = [];
  for (const [z, w, belt, roof, rw] of RIBS) {
    const top = roof || belt, r = roof ? rw : w * 0.72;
    ring.push([[w * 0.86, 0.24, z], [w * 0.98, 0.42, z], [w, 0.62, z], [w * 0.985, belt - 0.03, z], [r + 0.03, top - (roof ? 0.05 : 0.02), z], [r * 0.6, top + 0.015, z], [0, top + 0.03, z]]);
  }
  // each patch has its own corners, so paint and glass keep a clean edge
  const patch = (a: number[], b: number[], c: number[], d: number[], C: number[], flip: boolean) => { const n = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); col.push(...C); } idx.push(...(flip ? [n, n + 2, n + 1, n + 1, n + 2, n + 3] : [n, n + 1, n + 2, n + 1, n + 3, n + 2])); };
  const paint = [1, 1, 1], glass = [0.015, 0.02, 0.025], trim = [0.05, 0.05, 0.05];
  for (let i = 0; i + 1 < ring.length; i++) for (const s of [1, -1]) for (let k = 0; k < 6; k++) {
    const m = (p: number[]) => [p[0]! * s, p[1]!, p[2]!], cabin = i >= 3 && i <= 6;
    const wind = (i === 3 || i === 6) && k >= 4, side = cabin && k === 3;
    patch(m(ring[i]![k]!), m(ring[i]![k + 1]!), m(ring[i + 1]![k]!), m(ring[i + 1]![k + 1]!), k === 0 ? trim : wind || side ? glass : paint, s > 0);
  }
  for (const [r, flip] of [[ring[0]!, true], [ring[ring.length - 1]!, false]] as const) for (let k = 0; k < 6; k++) { const a = r[k]!, b = r[k + 1]!; patch([a[0]!, a[1]!, a[2]!], [b[0]!, b[1]!, b[2]!], [-a[0]!, a[1]!, a[2]!], [-b[0]!, b[1]!, b[2]!], k === 0 ? trim : paint, flip); }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); body.setIndex(idx);
  smooth(body);
  const add = (g: THREE.BufferGeometry, c: number[]) => { g.deleteAttribute('uv'); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position!.count }, () => c).flat(), 3)); return g; };
  const b = (w: number, h: number, d: number, x: number, y: number, z: number, c: number[]) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const parts = [body];
  for (const s of [-1, 1]) {
    for (const z of [-1.36, 1.3]) {
      parts.push(add(new THREE.CylinderGeometry(fine ? 0.31 : 0.33, 0.31, fine ? 0.2 : 0.24, fine ? 18 : 8).rotateZ(Math.PI / 2).translate(s * 0.76, 0.31, z), [0.02, 0.02, 0.02]));
      if (!fine) continue;
      parts.push(add(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 10).rotateZ(Math.PI / 2).translate(s * 0.765, 0.31, z), [0.42, 0.43, 0.45]));
      parts.push(add(new THREE.CylinderGeometry(0.37, 0.37, 0.12, 18).rotateZ(Math.PI / 2).translate(s * 0.8, 0.33, z), [0.012, 0.012, 0.012]));
    }
    parts.push(b(0.3, 0.13, 0.1, s * 0.58, 0.67, 2.06, [0.85, 0.88, 0.92]), b(0.26, 0.2, 0.08, s * 0.62, 0.8, -2.13, [0.5, 0.02, 0.015]));
    if (fine) parts.push(b(0.09, 0.1, 0.14, s * 0.92, 0.98, 0.72, [1, 1, 1]), b(0.02, 0.025, 0.14, s * 0.875, 0.82, -0.1, trim), b(0.012, 0.5, 0.05, s * 0.79, 1.15, -0.18, trim));
  }
  parts.push(b(0.9, 0.1, 0.05, 0, 0.52, 2.17, trim), b(0.5, 0.11, 0.03, 0, 0.5, 2.2, [0.75, 0.75, 0.72]), b(0.5, 0.11, 0.03, 0, 0.62, -2.21, [0.75, 0.75, 0.72]));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}
/** Rounds the normals between patches that meet at a gentle angle. */
function smooth(g: THREE.BufferGeometry) {
  g.computeVertexNormals();
  const p = g.attributes.position!, n = g.attributes.normal!, at = new Map<string, THREE.Vector3[]>(), v = new THREE.Vector3();
  const key = (i: number) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`, own = Array.from({ length: n.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(n, i));
  own.forEach((o, i) => (at.get(key(i)) ?? at.set(key(i), []).get(key(i))!).push(o));
  own.forEach((o, i) => { v.set(0, 0, 0); for (const q of at.get(key(i))!) if (q.dot(o) > 0.55) v.add(q); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); });
}
