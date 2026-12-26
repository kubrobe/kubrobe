/** Things that fly: an airliner, a racing drone and its rings, and the clouds a plane goes through. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Pt = [number, number];
/** Drawn over the picture without touching its alpha, which says how wet the ground is. */
const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const std = (color: string, rough: number, metal = 0, side: THREE.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side });
const plain = (g: THREE.BufferGeometry) => { const p = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k); return p; };
const join = (list: THREE.BufferGeometry[], m: THREE.Material) => { const o = new THREE.Mesh(mergeGeometries(list.map(plain)), m); o.frustumCulled = false; return o; };

/** A wing or a fin: an outline seen from above, with a real aerofoil's thickness, thinner toward the tip. */
function wing(root: { x: number; z: number; c: number; t: number }, tip: { x: number; y: number; z: number; c: number; t: number }, upright = false) {
  const n = 9, foil: Pt[] = [];
  for (let i = 0; i <= n; i++) { const u = i / n; foil.push([u, 0.6 * (1.4845 * Math.sqrt(u) - 0.63 * u - 1.758 * u * u + 1.4215 * u ** 3 - 0.5075 * u ** 4) * 1.6]); }
  const ring = [...foil, ...foil.slice(1, -1).reverse().map(([u, h]) => [u, -h * 0.75] as Pt)], pos: number[] = [], at = (p: Pt, k: 0 | 1) => {
    const c = k ? tip.c : root.c, t = k ? tip.t : root.t, x = k ? tip.x : root.x, y = k ? tip.y : 0, z = (k ? tip.z : root.z) + p[0] * c, h = p[1] * t; return upright ? [h, x, z] : [x, y + h, z];
  };
  for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!, q = [at(a, 0), at(a, 1), at(b, 1), at(b, 0)]; pos.push(...q[0]!, ...q[1]!, ...q[2]!, ...q[0]!, ...q[2]!, ...q[3]!); }
  for (let i = 1; i < ring.length - 1; i++) pos.push(...at(ring[0]!, 1), ...at(ring[i]!, 1), ...at(ring[i + 1]!, 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

/** A twin-engined airliner, 38 metres long, nose toward -z. No airline's colours. */
export function airliner() {
  const g = new THREE.Group(), R = 1.98, seg = 36;
  const white = std('#cfd2d4', 0.34, 0, THREE.DoubleSide), grey = std('#9aa1a8', 0.42, 0.35, THREE.DoubleSide), dark = std('#12161c', 0.16, 0.1), green = std('#1c6b4f', 0.38), steel = std('#c4c9ce', 0.25, 0.85);
  // the body: a turned shape whose tail bends up
  const line: Pt[] = [[0.02, -19], [0.62, -18.72], [1.15, -18.1], [1.6, -17.1], [1.86, -15.9], [R, -14.4], [R, 8.6], [1.9, 10.6], [1.62, 13], [1.2, 15.6], [0.72, 17.8], [0.3, 18.9], [0.02, 19.1]];
  const body = new THREE.LatheGeometry(line.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2), p = body.attributes.position!;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 8.6) p.setY(i, p.getY(i) + ((z - 8.6) / 10.5) ** 1.5 * 1.25); if (z < -14.4) p.setY(i, p.getY(i) - ((-14.4 - z) / 4.6) ** 2 * 0.62); }
  body.computeVertexNormals();
  const w = [wing({ x: 1.4, z: -5.4, c: 7.4, t: 0.62 }, { x: 17, y: 1.7, z: 4.1, c: 1.5, t: 0.12 }), wing({ x: 0.5, z: 12.6, c: 4, t: 0.3 }, { x: 6.3, y: 0.7, z: 16, c: 1.5, t: 0.08 })];
  for (const x of w) x.translate(0, x === w[0] ? -1.05 : 1.1, 0);
  const other = (x: THREE.BufferGeometry) => x.clone().scale(-1, 1, 1);
  const tips = wing({ x: 0, z: 0, c: 1.5, t: 0.12 }, { x: 2.1, y: 0, z: 1.25, c: 0.6, t: 0.05 }, true).translate(17, 0.65, 4.1), fin = wing({ x: 1.6, z: 10.4, c: 6, t: 0.34 }, { x: 8.4, y: 0, z: 16.6, c: 2.3, t: 0.12 }, true);
  g.add(join([body, w[1]!, other(w[1]!)], white), join([w[0]!, other(w[0]!)], grey), join([tips, other(tips), fin], green));
  // engines under the wings
  const pod: Pt[] = [[0.9, -2.3], [1.08, -2.2], [1.16, -1.6], [1.12, 0.2], [0.86, 1.5], [0.5, 2.3], [0.02, 2.9]], fan: THREE.BufferGeometry[] = [], pods: THREE.BufferGeometry[] = [], lips: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    pods.push(new THREE.LatheGeometry(pod.map(([r, z]) => new THREE.Vector2(r, z)), 28).rotateX(Math.PI / 2).translate(s * 5.7, -2.3, -4.2), new THREE.BoxGeometry(0.22, 0.9, 3).translate(s * 5.7, -1.35, -3));
    lips.push(new THREE.TorusGeometry(0.99, 0.1, 10, 32).translate(s * 5.7, -2.3, -6.45)); fan.push(new THREE.CircleGeometry(0.92, 28).rotateY(Math.PI).translate(s * 5.7, -2.3, -6.1));
  }
  g.add(join(pods, white), join(lips, steel));
  // windows, the cockpit, doors
  const glass: THREE.BufferGeometry[] = [...fan], lines: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    for (let z = -12.9; z < 9.6; z += 0.53) { if (Math.abs(z + 2.2) < 0.3) continue; const a = 0.24; glass.push(new THREE.PlaneGeometry(0.24, 0.34).rotateY((s * Math.PI) / 2).rotateZ(s * a).translate(s * Math.cos(a) * (R + 0.012), Math.sin(a) * (R + 0.012), z)); }
    for (const z of [-14, -2.2, 10.1]) for (const e of [-0.42, 0.42]) lines.push(new THREE.PlaneGeometry(0.035, 1.75).rotateY((s * Math.PI) / 2).translate(s * (R + 0.02), 0.05, z + e));
  }
  for (let i = -3; i <= 3; i++) { const a = i * 0.3 + (i ? 0 : 0), r = 1.42; glass.push(new THREE.PlaneGeometry(0.4, 0.5).rotateX(-0.75).rotateY(Math.PI - a).translate(Math.sin(a) * r, 0.62, -16.55 - Math.cos(a) * 0.62)); }
  dark.side = THREE.DoubleSide; g.add(join(glass, dark), join(lines, grey));
  // lights at the tips: red on the left, green on the right, a white flash
  const light = (color: THREE.Color, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color, fog: false })); m.position.set(x, y, z); m.frustumCulled = false; g.add(m); return m; };
  light(new THREE.Color(7, 0.3, 0.2), -17.1, 0.8, 4); light(new THREE.Color(0.2, 6, 0.9), 17.1, 0.8, 4); const flash = light(new THREE.Color(12, 12, 13), 0, 2.15, 0), low = light(new THREE.Color(12, 1, 0.6), 0, -2.05, 0);
  g.userData['tick'] = (t: number) => { flash.visible = t % 1.1 < 0.07; low.visible = (t + 0.55) % 1.1 < 0.09; };
  return g;
}

/** A small racing drone, nose toward -z, drawn far larger than life so that it can be seen. */
export function drone() {
  const g = new THREE.Group(), black = std('#15181b', 0.45, 0.2), shell = std('#e9ebea', 0.3), green = std('#2fae7c', 0.35), arms: THREE.BufferGeometry[] = [], hubs: THREE.BufferGeometry[] = [], guards: THREE.BufferGeometry[] = [], spin: THREE.Mesh[] = [];
  const blur = new THREE.ShaderMaterial({ ...over, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy / 0.2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 p; uniform float t; void main(){ float r = length(p), a = atan(p.y, p.x); gl_FragColor = vec4(vec3(0.05), (0.2 + 0.28 * pow(abs(sin(a * 1.5 + t)), 6.0)) * smoothstep(1.0, 0.94, r) * smoothstep(0.1, 0.2, r)); }' });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const X = x * 0.33, Z = z * 0.3;
    arms.push(new THREE.BoxGeometry(0.055, 0.026, 0.45).rotateY(Math.atan2(X, Z)).translate(X / 2, 0, Z / 2)); hubs.push(new THREE.CylinderGeometry(0.035, 0.042, 0.075, 12).translate(X, 0.03, Z)); guards.push(new THREE.TorusGeometry(0.21, 0.012, 6, 28).rotateX(Math.PI / 2).translate(X, 0.05, Z));
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), blur); b.rotation.x = -Math.PI / 2; b.position.set(X, 0.075, Z); g.add(b); spin.push(b);
  }
  arms.push(new THREE.BoxGeometry(0.15, 0.05, 0.42), new THREE.SphereGeometry(0.05, 12, 8).translate(0, 0.01, -0.25));
  const top = new THREE.SphereGeometry(0.13, 20, 12, 0, 6.29, 0, 1.6).scale(0.8, 0.75, 1.9).translate(0, 0.02, 0.02);
  g.add(join([...arms, ...hubs], black), join(guards, green), join([top], shell));
  const lamp = (c: THREE.Color, x: number, z: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: c, fog: false })); m.position.set(x, 0, z); g.add(m); };
  lamp(new THREE.Color(9, 0.4, 0.2), -0.05, 0.24); lamp(new THREE.Color(9, 0.4, 0.2), 0.05, 0.24); lamp(new THREE.Color(6, 7, 8), 0, -0.3);
  g.traverse((o) => { o.frustumCulled = false; o.renderOrder = 30; });
  g.userData['tick'] = (t: number) => { blur.uniforms['t']!.value = t * 23; };
  return g;
}

/** One ring to fly through: `glow` 0 is one for later, 1 the next. */
export function ring(r: number) {
  const m = new THREE.ShaderMaterial({ ...over, side: THREE.DoubleSide, uniforms: { glow: { value: 0 }, t: { value: 0 }, gone: { value: 0 } },
    vertexShader: 'varying vec2 q; varying vec3 n, v; uniform float gone; void main(){ q = uv; vec4 p = modelViewMatrix * vec4(position * (1.0 + gone * 0.5), 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 q; varying vec3 n, v; uniform float glow, t, gone;
void main(){ float e = 0.55 + 0.45 * abs(dot(normalize(n), normalize(v))); float run = smoothstep(0.42, 0.5, fract(q.x * 12.0 - t * 0.9)) * smoothstep(1.0, 0.92, fract(q.x * 12.0 - t * 0.9));
  vec3 c = mix(vec3(0.55, 0.62, 0.66), mix(vec3(0.10, 1.5, 0.72), vec3(1.7, 2.6, 2.1), run), glow) * e; gl_FragColor = vec4(c, mix(0.5, 0.98, glow) * (1.0 - gone)); }` });
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.055, 10, 64), m); o.frustumCulled = false; o.renderOrder = 24;
  // the next one shows faintly through whatever stands before it
  const g = new THREE.Mesh(o.geometry, new THREE.ShaderMaterial({ ...over, depthTest: false, uniforms: m.uniforms, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float glow, gone; void main(){ gl_FragColor = vec4(vec3(0.08, 0.7, 0.36), 0.42 * glow * (1.0 - gone)); }' }));
  g.frustumCulled = false; g.renderOrder = 23; o.add(g); return o;
}

/** Heaps of cloud, drawn as soft pictures that always face the camera: [x, y, z, size] each. */
export function clouds(list: [number, number, number, number][], fine: boolean) {
  const per = fine ? 26 : 13, n = list.length * per, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new Float32Array(n * 4), odd = new Float32Array(n * 2); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, [ox, oy, oz] = list[0]!;
  for (let i = 0; i < n; i++) { const [x, y, z, r] = list[Math.floor(i / per)]!, a = rnd() * 6.283, d = Math.sqrt(rnd()), h = rnd(); at.set([x - ox + Math.cos(a) * d * r, y - oy + h * h * r * 0.5 * (1.2 - d), z - oz + Math.sin(a) * d * r * 0.75, r * (0.34 + 0.4 * rnd()) * (1.15 - d * 0.4)], i * 4); odd.set([rnd() * 6.283, h], i * 2); }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aOdd', new THREE.InstancedBufferAttribute(odd, 2)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ ...over, uniforms: { uSun: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3() }, uK: { value: 1 } },
    vertexShader: /* glsl */ `
attribute vec4 aAt; attribute vec2 aOdd; varying vec2 q; varying vec2 vOdd; varying float vK; varying vec2 vTo; uniform vec3 uDir;
void main(){ q = position.xy; vOdd = aOdd; vec4 p = modelViewMatrix * vec4(aAt.xyz, 1.0); vTo = (viewMatrix * vec4(uDir, 0.0)).xy; float c = cos(aOdd.x), s = sin(aOdd.x);
  vK = smoothstep(aAt.w * 0.15, aAt.w * 1.1, -p.z); p.xy += mat2(c, s, -s, c) * q * aAt.w; vTo = mat2(c, -s, s, c) * vTo; gl_Position = projectionMatrix * p; }`,
    fragmentShader: /* glsl */ `
varying vec2 q, vOdd, vTo; varying float vK; uniform vec3 uSun, uSky; uniform float uK;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float v(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
float puff(vec2 p){ p += vOdd * 9.0; return v(p * 1.7) * 0.68 + v(p * 3.9) * 0.32; }
void main(){ float d = length(q), a = smoothstep(0.98, 0.0, d + (puff(q) - 0.5) * 0.9); a *= a; if (a * vK < 0.01) discard;
  float l = clamp(0.62 + (puff(q) - puff(q + normalize(vTo + 1e-4) * 0.3)) * 1.2 + dot(q, vTo) * 0.32 + vOdd.y * 0.25, 0.12, 1.25);
  gl_FragColor = vec4(uSky + uSun * l, a * 0.85 * vK * uK); }` });
  const o = new THREE.Mesh(g, m); o.position.set(ox, oy, oz); o.frustumCulled = false; o.renderOrder = 22; return o;
}
