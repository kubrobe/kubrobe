/** Bekobod: the barrage across the Syr Darya and the steel works, set on their mapped positions. */
import * as THREE from 'three';
import { Kit, canvasTexture, lamp, type PlaceContext } from './kit';

/** Where the barrage stands in the local map; everything here is measured from it. */
export const DAM: [number, number] = [445, 61950];
export const WORKS: [number, number] = [-930, 57300];

const concrete = () => canvasTexture(512, 512, (g) => {
  g.fillStyle = '#b8b0a2'; g.fillRect(0, 0, 512, 512);
  let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,248,235' : '40,34,28'},${r() * 0.07})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 22, 2 + r() * 7); }
  for (let i = 0; i < 90; i++) { const x = r() * 512, l = 60 + r() * 320, q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, `rgba(52,42,32,${0.08 + r() * 0.2})`); q.addColorStop(1, 'rgba(52,42,32,0)'); g.fillStyle = q; g.fillRect(x, 0, 2 + r() * 9, l); }
  g.fillStyle = 'rgba(30,26,22,.35)'; for (let y = 0; y < 512; y += 128) g.fillRect(0, y, 512, 2);
});

/** White water below the gates: noise that slides downstream and fades at the edges. */
function foam(noise: THREE.Texture, time: { value: number }, sun: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNoise: { value: noise }, uTime: time, uSun: { value: sun } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vP; uniform sampler2D uNoise; uniform float uTime, uSun;
void main(){ float a = texture2D(uNoise, vec2(vUv.x * 3.0, vUv.y * 0.9 + uTime * 0.09)).r, b = texture2D(uNoise, vec2(vUv.x * 11.0, vUv.y * 3.0 + uTime * 0.24)).g, c = texture2D(uNoise, vec2(vUv.x * 31.0, vUv.y * 7.0 + uTime * 0.3)).b;
  float k = smoothstep(0.36 + 0.34 * (1.0 - vUv.y), 0.80, a * 0.42 + b * 0.38 + c * 0.24 + vUv.y * 0.16);
  float e = smoothstep(0.0, 0.1, vUv.x) * smoothstep(0.0, 0.1, 1.0 - vUv.x) * smoothstep(0.0, 0.55, vUv.y) * smoothstep(0.0, 0.04, 1.0 - vUv.y);
  gl_FragColor = vec4(vec3(0.92, 0.84, 0.78) * uSun, k * e * 0.92); }`,
  });
}

export function dam(ctx: PlaceContext) {
  const k = new Kit(ctx), [ox, oz] = DAM, base = ctx.height(ox, oz);
  const C = new THREE.MeshStandardMaterial({ map: concrete(), roughness: 0.92 });
  C.map!.repeat.set(1 / 16, 1 / 16);
  const steel = new THREE.MeshStandardMaterial({ color: '#4f6470', roughness: 0.55, metalness: 0.5 });
  const paint = new THREE.MeshStandardMaterial({ color: '#c9b27a', roughness: 0.6 });
  const wall = new THREE.MeshStandardMaterial({ color: '#d9cdb6', roughness: 0.85 });
  const roof = new THREE.MeshStandardMaterial({ color: '#7d4a3a', roughness: 0.8 });
  const road = new THREE.MeshStandardMaterial({ color: '#4c4b4b', roughness: 0.95 });
  const glass = lamp(new THREE.MeshStandardMaterial({ color: '#1d2a33', roughness: 0.15, metalness: 0.3 }), ctx.night, '#ffc27a', 2);
  const time = { value: 0 }, group = new THREE.Group();

  const barrage = (ax: number, az: number, bx: number, bz: number, pier: number, up: number, tall: number, bridge: boolean) => {
    // local frame: s along the crest, d downstream (to the west)
    const len = Math.hypot(bx - ax, bz - az), sx = (bx - ax) / len, sz = (bz - az) / len;
    let dx = sz, dz = -sx; if (dx > 0) { dx = -dx; dz = -dz; }
    const ry = Math.atan2(-sz, sx), P = (s: number, d: number): [number, number] => [ax + sx * s + dx * d - ox, az + sz * s + dz * d - oz];
    const low = ctx.height(ax + sx * len / 2 + dx * 130, az + sz * len / 2 + dz * 130) - base, deck = up;
    const n = Math.round(len / pier), bay = len / n;
    const b = (m: THREE.Material, w: number, h: number, d: number, s: number, off: number, y: number) => { const [x, z] = P(s, off); k.box(m, w, h, d, x, y, z, ry); };
    for (let i = 0; i <= n; i++) {
      const s = i * bay;
      b(C, 2.6, deck - low + 7, 27, s, 4, low - 6); // pier
      const [x, z] = P(s, -9.5); k.tube(C, 1.3, 1.3, deck - low + 7, x, low - 6, z, 14); // rounded nose
      b(C, 2.1, tall, 2.4, s, -3, deck); b(C, 2.1, tall, 2.4, s, 5, deck); b(C, 2.1, 1.2, 10.4, s, 1, deck + tall);
      if (i === n) break;
      const m = s + bay / 2;
      b(steel, bay - 2.6, deck - low - 2.4, 0.7, m, -5, low + 1.6); // gate leaf with ribs
      for (let r = 0; r < 4; r++) b(steel, bay - 2.6, 0.35, 0.9, m, -4.4, low + 2 + r * (deck - low - 3) / 4);
      for (let r = 1; r < 4; r++) b(steel, 0.3, deck - low - 2.6, 0.8, s + 1.3 + (r * (bay - 2.6)) / 4, -4.5, low + 1.6);
      b(paint, 3.2, 1.5, 2.6, m, 1, deck + tall + 1.2); b(steel, bay - 3, 0.5, 0.5, m, -0.6, deck + tall + 0.6); b(steel, bay - 3, 0.5, 0.5, m, 2.6, deck + tall + 0.6);
      b(C, bay, 1.0, 11, m, 1, deck - 1); // working deck
    }
    // the closed gallery over the hoists: long, low, with a strip of windows
    b(wall, len + 5, 4.6, 8.4, len / 2, 1, deck + tall + 1.2); b(glass, len + 1, 1.7, 8.55, len / 2, 1, deck + tall + 2.9);
    for (let i = 0; i <= n * 3; i++) b(wall, 0.5, 1.9, 8.8, (i * len) / (n * 3), 1, deck + tall + 2.8);
    b(roof, len + 6.4, 0.5, 9.8, len / 2, 1, deck + tall + 5.8);
    if (bridge) {
      b(C, len + 60, 1.3, 11, len / 2, 14, deck - 0.6); b(road, len + 60, 0.14, 8, len / 2, 14, deck + 0.7);
      for (const o of [8.7, 19.3]) { b(steel, len + 60, 0.12, 0.12, len / 2, o, deck + 1.9); b(steel, len + 60, 0.1, 0.1, len / 2, o, deck + 1.35); for (let i = 0; i < (len + 60) / 3; i++) b(steel, 0.1, 1.2, 0.1, i * 3 - 30, o, deck + 0.75); }
      for (let i = 0; i < (len + 40) / 26; i++) { const [x, z] = P(i * 26 - 15, 19); k.tube(steel, 0.11, 0.08, 9, x, deck + 0.7, z, 8); b(glass, 0.5, 0.18, 1.8, i * 26 - 15, 18.2, deck + 9.6); }
    }
    for (const s of [-13, len + 13]) { b(C, 22, deck - low + 6, 44, s, 6, low - 6); b(wall, 9, 13, 9, s, 1, deck); b(glass, 6, 9, 9.2, s, 1, deck + 2.4); b(roof, 10.4, 0.6, 10.4, s, 1, deck + 13); }
    b(C, len, 1.6, 30, len / 2, 26, low - 1.4); // apron
    const f = new THREE.PlaneGeometry(len, 150, 1, 1); f.rotateX(-Math.PI / 2);
    const [fx, fz] = P(len / 2, 92), fm = new THREE.Mesh(f, foam(ctx.noise, time, 0.95));
    fm.position.set(fx, low + 0.5, fz); fm.rotation.y = Math.atan2(dx, dz); fm.renderOrder = 2; group.add(fm);
  };
  const upstream = ctx.height(ox + 160, oz) - base;
  barrage(425, 62026, 466, 61878, 13.6, Math.max(upstream + 3, 9), 9, true);
  barrage(374, 62402, 370, 62341, 10, Math.max(upstream + 2, 7), 6, false);
  // the switch yard and the line that leaves it
  const pylon = (x: number, z: number) => {
    const y = ctx.height(x + ox, z + oz) - base, H = 34;
    for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]] as const) k.beam(steel, [x + a, y, z + b], [x + a * 0.14, y + H, z + b * 0.14], 0.16, 4);
    for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, w = (t: number) => 3 * (1 - t * 0.86); for (const q of [-1, 1]) { k.beam(steel, [x - w(t0), y + H * t0, z + q * w(t0)], [x + w(t1), y + H * t1, z + q * w(t1)], 0.08, 4); k.beam(steel, [x + q * w(t0), y + H * t0, z - w(t0)], [x + q * w(t1), y + H * t1, z + w(t1)], 0.08, 4); } }
    for (const [h, w] of [[22, 7], [27, 5.4], [32, 4]] as const) k.beam(steel, [x, y + h, z - w], [x, y + h, z + w], 0.16, 4);
    return y;
  };
  const wires: number[] = [];
  let last: [number, number, number] | null = null;
  for (let i = 0; i < 9; i++) {
    const x = 150 + i * 60 - i * i * 6, z = -170 - i * 235, y = pylon(x, z);
    if (last) for (const [h, w] of [[22, 7], [27, 5.4], [32, 4]] as const) for (const q of [-1, 1]) for (let s = 0; s < 8; s++) for (const t of [s / 8, (s + 1) / 8])
      wires.push(last[0] + (x - last[0]) * t, last[1] + (y - last[1]) * t + h - 26 * t * (1 - t), last[2] + (z - last[2]) * t + q * w);
    last = [x, y, z];
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#2b2c2e', transparent: true, opacity: 0.55 })));
  group.add(k.finish());
  group.userData.tick = (t: number) => { time.value = t; };
  return group;
}

/** The big halls of the works: centre, length, width and heading, measured from the map. */
const HALLS: [x: number, z: number, l: number, w: number, a: number, h: number][] = [
  [-1009, 56843, 930, 128, -1.571, 23], [-823, 56925, 550, 92, 1.571, 25], [-1097, 59790, 420, 74, 1.88, 20],
  [-1356, 59226, 419, 59, 1.876, 19], [-1268, 58412, 595, 100, 1.562, 22], [-986, 59883, 208, 52, 1.944, 26], [-483, 57147, 476, 59, -1.576, 20], [-692, 57026, 188, 58, -1.563, 18],
  [-799, 57391, 124, 73, 1.564, 17], [-714, 57415, 124, 68, -1.568, 17], [-816, 56524, 317, 136, -1.567, 34], [-684, 56682, 171, 81, 1.571, 26], [-686, 56483, 223, 65, 1.57, 24], [-579, 56228, 209, 73, 1.581, 22],
];
export const isHall = (x: number, z: number) => HALLS.some(([hx, hz, , w]) => Math.hypot(x - hx, z - hz) < Math.max(40, w * 0.5));

export function works(ctx: PlaceContext) {
  const k = new Kit(ctx), [ox, oz] = WORKS, base = ctx.height(ox, oz), group = new THREE.Group();
  const sheet = (a: string, b: string) => canvasTexture(256, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 8) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 2, 256); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, 0, 2, 256); }
    let s = 4; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) { const x = r() * 256, y = r() * 120, l = 40 + r() * 140, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, b); q.addColorStop(1, 'rgba(90,50,30,0)'); g.globalAlpha = 0.14 + r() * 0.3; g.fillStyle = q; g.fillRect(x, y, 3 + r() * 16, l); }
    g.globalAlpha = 1;
  });
  const skin = [['#8d948f', '#6b4632'], ['#a39a8a', '#7a4c34'], ['#6f8794', '#6b4632']].map(([a, b]) => { const t = sheet(a!, b!); t.repeat.set(1 / 9, 1 / 9); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0.15 }); });
  const top = sheet('#8a8580', '#6a4a38'); top.repeat.set(1 / 14, 1 / 14);
  const roof = new THREE.MeshStandardMaterial({ map: top, roughness: 0.75, metalness: 0.15 });
  const pane = lamp(new THREE.MeshStandardMaterial({ color: '#3a4a52', roughness: 0.25, metalness: 0.2 }), ctx.night, '#ffb062', 1.6);
  const steel = new THREE.MeshStandardMaterial({ color: '#7a6a5c', roughness: 0.6, metalness: 0.4 });
  const stack = canvasTexture(64, 512, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i < 5 && i % 2 === 0 ? '#a8382c' : i < 5 ? '#e6e0d6' : '#b9ada0'; g.fillRect(0, i * 64, 64, 64); } const q = g.createLinearGradient(0, 0, 0, 90); q.addColorStop(0, 'rgba(20,16,14,.75)'); q.addColorStop(1, 'rgba(20,16,14,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 90); }, false);
  const chimney = new THREE.MeshStandardMaterial({ map: stack, roughness: 0.85 });
  const Y = (x: number, z: number) => ctx.height(x, z) - base;

  HALLS.forEach(([x, z, l, w, a, h], i) => {
    const y = Y(x, z) - 1, m = skin[i % 3]!, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): [number, number] => [x - ox + u * c + v * s, z - oz - u * s + v * c];
    const spans = Math.max(1, Math.round(w / 34)), sw = w / spans;
    for (let q = 0; q < spans; q++) {
      const v = (q - (spans - 1) / 2) * sw, lift = q % 2 ? 4 : 0, [cx, cz] = at(0, v);
      k.box(m, l, h + lift + 14, sw, cx, y - 14, cz, a);
      // a shallow gable and the long ventilator on its ridge
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-sw / 2 - 0.6, 0), new THREE.Vector2(sw / 2 + 0.6, 0), new THREE.Vector2(0, sw * 0.13)]), { depth: l + 1.5, bevelEnabled: false });
      g.translate(0, 0, -(l + 1.5) / 2); g.rotateY(Math.PI / 2); k.put(roof, g, k.at(cx, y + h + lift, cz, a));
      k.box(m, l * 0.88, 3.4, sw * 0.24, cx, y + h + lift + sw * 0.1, cz, a); k.box(pane, l * 0.87, 1.7, sw * 0.245, cx, y + h + lift + sw * 0.1 + 1.1, cz, a); k.box(roof, l * 0.89, 0.4, sw * 0.32, cx, y + h + lift + sw * 0.1 + 3.4, cz, a);
    }
    for (const q of [-1, 1]) { const [px, pz] = at(0, q * (w / 2 + 0.12)); k.box(pane, l * 0.95, h * 0.16, 0.3, px, y + h * 0.66, pz, a); k.box(pane, l * 0.95, h * 0.12, 0.3, px, y + h * 0.3, pz, a); }
    for (let u = -l / 2 + 4; u < l / 2; u += 12) for (const q of [-1, 1]) { const [px, pz] = at(u, q * (w / 2 + 0.35)); k.box(m, 0.7, h + 14, 0.7, px, y - 14, pz, a); }
  });
  const stacks: [number, number, number, number][] = [[-742, 56420, 96, 4.2], [-742, 56540, 110, 4.6], [-742, 56640, 84, 3.6], [-920, 59815, 78, 3.6], [-945, 59900, 78, 3.6], [-520, 56170, 62, 2.8], [-1190, 58230, 70, 3], [-1190, 58560, 70, 3], [-640, 57200, 58, 2.6]];
  for (const [x, z, h, r] of stacks) {
    const y = Y(x, z) - 1, g = new THREE.CylinderGeometry(r * 0.62, r, h, 28, 6, true); g.translate(x - ox, y + h / 2, z - oz); k.put(chimney, g);
    for (const t of [0.55, 0.8, 0.97]) { const R = r * (1 - 0.38 * t) + 0.9; k.tube(steel, R, R, 0.35, x - ox, y + h * t, z - oz, 24); }
    k.tube(steel, r * 1.5, r * 1.5, 4, x - ox, y, z - oz, 20);
  }
  // gas holders, silos, pipes on trestles and a gantry crane over the scrap yard
  for (const [x, z, r, h] of [[-600, 56320, 15, 20], [-560, 56370, 15, 20], [-880, 57560, 12, 16], [-850, 57590, 9, 22], [-1080, 58700, 13, 15]] as const) { const y = Y(x, z) - 1; k.lathe(steel, [[r, 0], [r, h], [r * 0.7, h + r * 0.2], [0.01, h + r * 0.28]], x - ox, y, z - oz, 32); }
  for (let i = 0; i < 6; i++) { const x = -735 - i * 7.5, z = 56770, y = Y(x, z) - 1; k.lathe(roof, [[3.2, 0], [3.2, 24], [0.6, 28]], x - ox, y, z - oz, 16); }
  const pipe = (pts: [number, number][], h: number, r: number) => pts.slice(1).forEach(([x, z], i) => {
    const [a, b] = pts[i]!, n = Math.max(1, Math.round(Math.hypot(x - a, z - b) / 22));
    k.beam(steel, [a - ox, Y(a, b) + h, b - oz], [x - ox, Y(x, z) + h, z - oz], r, 10);
    for (let q = 0; q <= n; q++) { const px = a + ((x - a) * q) / n, pz = b + ((z - b) * q) / n; k.box(steel, 0.5, h, 0.5, px - ox, Y(px, pz), pz - oz); }
  });
  pipe([[-750, 56500], [-750, 57300], [-900, 57300]], 12, 1.1); pipe([[-744, 56500], [-744, 57300]], 13, 0.7); pipe([[-1200, 58150], [-1200, 58700], [-1010, 58900], [-930, 59750]], 11, 0.9);
  for (const z of [57820, 57900]) { const x = -860, y = Y(x, z) - 1; for (const q of [-32, 32]) { for (const e of [-5, 5]) k.beam(steel, [x - ox + q, y, z - oz + e], [x - ox + q, y + 17, z - oz + e * 0.4], 0.45, 6); } k.box(steel, 76, 2.2, 2.6, x - ox, y + 17, z - oz); k.box(roof, 4, 2.6, 4, x - ox + 12, y + 14.4, z - oz); }
  group.add(k.finish());

  // smoke: soft puffs that rise, spread and drift with the wind
  const N = ctx.fine ? 34 : 16, puffs = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  puffs.index = quad.index; puffs.setAttribute('position', quad.attributes.position!); puffs.setAttribute('uv', quad.attributes.uv!);
  const list = stacks.slice(0, 7), off = new Float32Array(list.length * N * 4);
  list.forEach(([x, z, h, r], i) => { for (let j = 0; j < N; j++) off.set([x - ox, Y(x, z) + h, z - oz, (j / N) + r], (i * N + j) * 4); });
  puffs.setAttribute('aAt', new THREE.InstancedBufferAttribute(off, 4)); puffs.instanceCount = list.length * N;
  const u = { uTime: { value: 0 }, uNoise: { value: ctx.noise }, uNight: ctx.night };
  const smoke = new THREE.Mesh(puffs, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: /* glsl */ `attribute vec4 aAt; uniform float uTime; varying vec2 vUv; varying float vA, vR;
void main(){ float r = floor(aAt.w), id = fract(aAt.w), t = fract(id + uTime * 0.018 + aAt.x * 0.013); float size = 6.0 + r * 1.5 + 120.0 * pow(t, 0.9);
  vec3 c = aAt.xyz + vec3(-250.0 * pow(t, 1.25), 95.0 * pow(t, 0.62), 60.0 * t * t + sin(id * 40.0) * 14.0 * t);
  vec4 v = modelViewMatrix * vec4(c, 1.0); v.xy += position.xy * size; vUv = uv; vR = id * 7.0; vA = smoothstep(0.0, 0.05, t) * pow(1.0 - t, 1.6); gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying float vA, vR; uniform sampler2D uNoise; uniform float uNight;
void main(){ vec2 p = vUv - 0.5; float d = length(p) * 2.0; float n = texture2D(uNoise, vUv * 0.42 + vR).r * 0.6 + texture2D(uNoise, vUv * 0.7 + vR * 1.7).g * 0.4;
  float a = smoothstep(1.0, 0.1, d + (0.5 - n) * 1.1) * vA * 0.42; gl_FragColor = vec4(mix(vec3(0.98, 0.84, 0.74), vec3(0.62, 0.56, 0.58), smoothstep(0.7, 0.2, vUv.x + n * 0.3)) * mix(0.95, 0.12, uNight), a); }`,
  }));
  smoke.frustumCulled = false; smoke.renderOrder = 3; group.add(smoke);
  group.userData.tick = (t: number) => { u.uTime.value = t; };
  return group;
}
