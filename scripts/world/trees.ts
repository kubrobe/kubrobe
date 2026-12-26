/** Grows eight kinds of tree and photographs each from four sides and two heights: colour with alpha, then normal.xy with shade. */
import * as THREE from 'three';
import { bare, conifer, random } from '@/world/places/plants';
type Leaf = { p: THREE.Vector3; n: THREE.Vector3; s: number; c: THREE.Color; long: number };
type Model = { leaves: Leaf[]; solid: THREE.BufferGeometry | null; thin: Float32Array; thinR: Float32Array; thinC: Float32Array; bark: string; spread: number };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Thin strokes as [ax ay az bx by bz] with radius and colour. */
function strokes(g: THREE.BufferGeometry) {
  const p = g.attributes.position!, r = g.attributes.aR!, c = g.attributes.color!, n = p.count / 4, out = new Float32Array(n * 6), rr = new Float32Array(n * 2), cc = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { out[i * 6 + k] = p.getComponent(i * 4, k); out[i * 6 + 3 + k] = p.getComponent(i * 4 + 2, k); cc[i * 3 + k] = c.getComponent(i * 4, k); } rr[i * 2] = Math.abs(r.getX(i * 4)); rr[i * 2 + 1] = Math.abs(r.getX(i * 4 + 2)); }
  return { thin: out, thinR: rr, thinC: cc };
}
/** Leaves at the ends of the twigs. */
function leafy(seed: number, o: { per: number; size: number; long: number; hues: string[]; H?: number; loose: number; low?: number }): Model {
  const H = 10, plant = bare(seed, H, false, true), s = strokes(plant.thin), rnd = random(seed * 7 + 3), leaves: Leaf[] = [], hues = o.hues.map((h) => new THREE.Color(h));
  for (let i = 0; i < s.thin.length / 6; i++) {
    if (s.thinR[i * 2 + 1]! > 0.0062) continue;
    const e = V(s.thin[i * 6 + 3], s.thin[i * 6 + 4], s.thin[i * 6 + 5]);
    if (e.y < H * (o.low ?? 0.24)) continue;
    for (let k = 0; k < o.per; k++) {
      const p = e.clone().add(V((rnd() - 0.5) * o.loose, (rnd() - 0.6) * o.loose, (rnd() - 0.5) * o.loose));
      const h = hues[(rnd() * hues.length) | 0]!.clone(); h.multiplyScalar(0.75 + rnd() * 0.5);
      leaves.push({ p, n: V(rnd() - 0.5, rnd() * 0.9, rnd() - 0.5).normalize(), s: o.size * (0.7 + rnd() * 0.6), c: h, long: o.long });
    }
  }
  return { leaves, solid: plant.solid, ...s, bark: '#4d443a', spread: 0.56 };
}
/** Leaves gathered in clumps along swept-up branches. */
function poplar(seed: number): Model {
  const rnd = random(seed), H = 10, leaves: Leaf[] = [], hues = ['#4c5a22', '#5a6528', '#43501f', '#6c6c2c'].map((h) => new THREE.Color(h)), thin: number[] = [], R: number[] = [], C: number[] = [];
  for (let i = 0; i < 330; i++) {
    const y = H * (0.1 + 0.78 * (i / 330)), t = (y / H - 0.1) / 0.86, out = H * 0.1 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.13)) ** 0.7 * (0.55 + rnd() * 0.75), a = rnd() * 6.283, len = 0.7 + rnd() * 1.1;
    const from = V(0, y, 0), to = V(Math.cos(a) * out, y + len, Math.sin(a) * out);
    thin.push(...from.toArray(), ...to.toArray()); R.push(0.03, 0.008); C.push(0.09, 0.08, 0.065);
    for (let k = 0; k < 120; k++) { const q = 0.35 + rnd() * 0.72, p = from.clone().lerp(to, q).add(V((rnd() + rnd() - 1) * 0.36, (rnd() + rnd() - 1) * 0.42, (rnd() + rnd() - 1) * 0.36)); leaves.push({ p, n: V(rnd() - 0.5, rnd() * 0.6, rnd() - 0.5).normalize(), s: 0.05 * (0.7 + rnd() * 0.6), c: hues[(rnd() * 4) | 0]!.clone().multiplyScalar(0.75 + rnd() * 0.5), long: 1.2 }); }
  }
  const trunk = new THREE.CylinderGeometry(0.03, 0.16, H * 0.92, 8).translate(0, H * 0.46, 0).toNonIndexed(); trunk.deleteAttribute('uv');
  return { leaves, solid: trunk, thin: new Float32Array(thin), thinR: new Float32Array(R), thinC: new Float32Array(C), bark: '#7d786c', spread: 0.52 };
}
/** Red pine: bare reddish trunk, flat clouds of needles on crooked arms. */
function redPine(seed: number): Model {
  const rnd = random(seed), H = 10, leaves: Leaf[] = [], hues = ['#25351c', '#2e4021', '#354726', '#22301b'].map((h) => new THREE.Color(h)), thin: number[] = [], R: number[] = [], C: number[] = [];
  let p = V(); const pts = [p.clone()]; for (let i = 0; i < 9; i++) { p = p.clone().add(V((rnd() - 0.5) * 0.45, H * 0.105, (rnd() - 0.5) * 0.45)); pts.push(p); }
  const line = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => { thin.push(...a.toArray(), ...b.toArray()); R.push(r0, r1); C.push(0.17, 0.085, 0.05); };
  for (let i = 0; i < 9; i++) line(pts[i]!, pts[i + 1]!, 0.17 - i * 0.016, 0.155 - i * 0.016);
  for (let i = 0; i < 46; i++) {
    const t = 0.36 + 0.64 * (i / 46), f = t * 9, k = Math.min(8, f | 0), base = pts[k]!.clone().lerp(pts[k + 1]!, f - k), a = i * 2.4 + rnd(), out = H * (0.3 * (1.12 - t) + 0.05) * (0.55 + rnd() * 0.7), end = base.clone().add(V(Math.cos(a) * out, 0.2 + rnd() * 0.7, Math.sin(a) * out)), mid = base.clone().lerp(end, 0.5).add(V(0, -0.12, 0));
    line(base, mid, 0.05, 0.035); line(mid, end, 0.035, 0.015);
    const w = 0.42 + rnd() * 0.5;
    for (let q = 0; q < 620; q++) { const b = rnd() * 6.283, r = Math.sqrt(rnd()) * w, u = V(Math.cos(b), 0.7 + rnd(), Math.sin(b)).normalize(), c = (q % 4 ? end : mid).clone().add(V(Math.cos(b) * r, (rnd() - 0.35) * 0.3 * (1.2 - r / w), Math.sin(b) * r)); leaves.push({ p: c, n: u, s: 0.022, c: hues[(rnd() * 4) | 0]!.clone().multiplyScalar(0.7 + rnd() * 0.6), long: 5 }); }
  }
  return { leaves, solid: null, thin: new Float32Array(thin), thinR: new Float32Array(R), thinC: new Float32Array(C), bark: '#6b4a38', spread: 0.52 };
}
function winter(seed: number, cut: boolean): Model { const p = bare(seed, 10, cut, true); return { leaves: [], solid: p.solid, ...strokes(p.thin), bark: '#5c5145', spread: 0.56 }; }
function juniper(seed: number): Model { const p = conifer(seed, 10, 2.1, true); const s = strokes(p.thin); return { leaves: [], solid: p.solid, ...s, bark: '#20291a', spread: 0.52 }; }

export const KINDS: (() => Model)[] = [
  () => leafy(5, { per: 7, size: 0.075, long: 1.3, loose: 0.42, hues: ['#3f4f20', '#4a5a26', '#38481d', '#55602a'] }),
  () => leafy(29, { per: 5, size: 0.085, long: 1.5, loose: 0.5, hues: ['#5a6229', '#6b6a2c', '#4d5a25', '#7d7030'] }),
  () => poplar(11), () => redPine(17),
  () => leafy(131, { per: 6, size: 0.08, long: 1.2, loose: 0.46, hues: ['#7a5a24', '#8a6a2a', '#6a5a28', '#94572a'], low: 0.2 }),
  () => winter(5, false), () => winter(83, true), () => juniper(3),
];

/** One mesh per model, with everything baked into vertex colours. `mode` 0 colour, 1 normal and shade. */
export function photograph(r: THREE.WebGLRenderer, kind: number, px: number, each: (side: number, high: number, mode: number, data: Uint8Array) => void) {
  const m = KINDS[kind]!(), box = new THREE.Box3(), pt = V();
  m.leaves.forEach((l) => box.expandByPoint(l.p)); if (m.solid) { m.solid.computeBoundingBox(); box.union(m.solid.boundingBox!); } for (let i = 0; i < m.thin.length; i += 3) box.expandByPoint(pt.fromArray(m.thin, i));
  const tall = box.max.y, wide = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), scale = Math.min(1 / tall, m.spread / wide / 0.99) * 0.985;
  // how buried each point is: leaves counted in a coarse grid, summed upwards and outwards
  const N = 26, grid = new Float32Array(N * N * N), cell = (p: THREE.Vector3) => { const q = [(p.x / wide + 1) * 0.5, p.y / tall, (p.z / wide + 1) * 0.5].map((v) => Math.min(N - 1, Math.max(0, (v * N) | 0))); return q[0]! + N * (q[1]! + N * q[2]!); };
  const all = m.leaves.length ? m.leaves.map((l) => l.p) : Array.from({ length: m.thin.length / 6 }, (_, i) => V(m.thin[i * 6 + 3], m.thin[i * 6 + 4], m.thin[i * 6 + 5]));
  all.forEach((p) => grid[cell(p)]!++); const mean = all.length / Math.max(1, grid.filter((v) => v).length), centre = V(0, tall * 0.58, 0), step = wide / N * 2;
  const shade = (p: THREE.Vector3) => { let s = 0; const o = p.clone().sub(centre).normalize(), d = o.multiplyScalar(0.6).add(V(0, 0.8, 0)).normalize(); for (let i = 1; i < 9; i++) { const q = p.clone().addScaledVector(d, i * step); if (q.y > tall || Math.abs(q.x) > wide || Math.abs(q.z) > wide) break; s += grid[cell(q)]!; } return Math.exp((-s / mean) * 0.21); };
  const pos: number[] = [], col: number[] = [], nor: number[] = [], sh: number[] = [];
  for (const l of m.leaves) {
    const a = V(l.n.y, -l.n.x + 0.2, l.n.z * 0.3).cross(l.n).normalize(), b = l.n.clone().cross(a), s = shade(l.p), out = l.p.clone().sub(centre).multiply(V(1, 0.8, 1)).normalize().multiplyScalar(0.9).add(l.n.clone().multiplyScalar(0.45)).normalize();
    const turn = l.p.x * 97 + l.p.z * 61 + l.p.y * 43, L = l.long > 3 ? l.n : a, W = l.long > 3 ? a.clone().multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn)) : b;
    const c = [l.p.clone().addScaledVector(L, l.s * l.long), l.p.clone().addScaledVector(W, l.s * 0.55), l.p.clone().addScaledVector(L, -l.s * l.long), l.p.clone().addScaledVector(W, -l.s * 0.55)];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...c[i]!.toArray()); col.push(l.c.r, l.c.g, l.c.b); nor.push(out.x, out.y, out.z); sh.push(s); }
  }
  const bark = new THREE.Color(m.bark);
  if (m.solid) { const p = m.solid.attributes.position!, n = m.solid.attributes.normal!; for (let i = 0; i < p.count; i++) { pt.fromBufferAttribute(p, i); const k = 0.8 + 0.4 * Math.abs(Math.sin(pt.y * 23 + pt.x * 31)); pos.push(pt.x, pt.y, pt.z); col.push(bark.r * k, bark.g * k, bark.b * k); nor.push(n.getX(i), n.getY(i), n.getZ(i)); sh.push(shade(pt)); } }
  const g = new THREE.BufferGeometry();
  const f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  f('position', pos, 3); f('color', col, 3); f('normal', nor, 3); f('aShade', sh, 1);
  // strokes face the camera
  const T = m.thin.length / 6, sp = new Float32Array(T * 18), sd = new Float32Array(T * 18), sr = new Float32Array(T * 6), sc = new Float32Array(T * 18), ss = new Float32Array(T * 6);
  for (let i = 0; i < T; i++) {
    const a = V().fromArray(m.thin, i * 6), b = V().fromArray(m.thin, i * 6 + 3), d = b.clone().sub(a).normalize(), s = shade(b);
    [[a, 0, -1], [b, 1, -1], [a, 0, 1], [a, 0, 1], [b, 1, -1], [b, 1, 1]].forEach(([p, e, w], k) => { const j = i * 6 + k; (p as THREE.Vector3).toArray(sp, j * 3); d.toArray(sd, j * 3); sr[j] = Math.max(m.thinR[i * 2 + (e as number)]!, m.leaves.length ? 0.012 : 0.0135) * (w as number); sc.set([m.thinC[i * 3]!, m.thinC[i * 3 + 1]!, m.thinC[i * 3 + 2]!], j * 3); ss[j] = s; });
  }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.BufferAttribute(sp, 3)); t.setAttribute('normal', new THREE.BufferAttribute(sd, 3)); t.setAttribute('aR', new THREE.BufferAttribute(sr, 1)); t.setAttribute('color', new THREE.BufferAttribute(sc, 3)); t.setAttribute('aShade', new THREE.BufferAttribute(ss, 1));
  const mode = { value: 0 }, make = (line: boolean) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uMode: mode },
    vertexShader: `attribute vec3 color; attribute float aShade; ${line ? 'attribute float aR;' : ''} varying vec3 c, n; varying float s;
void main(){ c = color; s = aShade; vec4 p = modelViewMatrix * vec4(position, 1.0); ${line ? 'vec3 d = normalize(normalMatrix * normal); vec3 o = normalize(vec3(d.y, -d.x, 0.0) + vec3(1e-4)); p.xyz += o * aR; n = normalize(o * sign(aR) * 0.7 + vec3(0.0, 0.0, 0.7));' : 'n = normalMatrix * normal;'} gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float uMode; varying vec3 c, n; varying float s; void main(){ vec3 q = normalize(n); ${line ? '' : ''} gl_FragColor = uMode < 0.5 ? vec4(pow(c, vec3(1.0 / 2.2)), 1.0) : vec4(q.xy * 0.5 + 0.5, s, 1.0); }` });
  const scene = new THREE.Scene(); if (pos.length) scene.add(new THREE.Mesh(g, make(false))); if (T) scene.add(new THREE.Mesh(t, make(true)));
  const half = m.spread / scale, cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 100), rt = new THREE.WebGLRenderTarget(px, px), buf = new Uint8Array(px * px * 4), aim = V(0, 0.5 / scale, 0);
  r.setClearColor(0, 0);
  for (let side = 0; side < 4; side++) for (let high = 0; high < 2; high++) {
    const a = (side / 4) * Math.PI * 2, e = high ? 0.75 : 0.14; cam.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(40).add(aim); cam.lookAt(aim); cam.updateMatrixWorld();
    for (mode.value = 0; mode.value < 2; mode.value++) { r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, px, px, buf); each(side, high, mode.value, buf); }
  }
  console.log(kind, 'leaves', m.leaves.length, 'strokes', T, 'spread', m.spread);
}
export { THREE };
