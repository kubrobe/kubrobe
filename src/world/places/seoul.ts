/** Seoul at night: N Seoul Tower on its hill, Lotte World Tower, and the bridges over the Han. */
import * as THREE from 'three';
import { file } from '../atlas';
import { Kit, canvasTexture, type PlaceContext } from './kit';
import { pavers, rough } from './surfaces';

export const NAMSAN: [number, number] = [-5455, -16832];
export const LOTTE: [number, number] = [4645, -12535];

/** Light that shows even by day a little, as painted surfaces do, and shines at night. */
const shine = (color: string, day: number, power: number, night: { value: number }, map?: THREE.Texture) => {
  const m = new THREE.MeshStandardMaterial({ color: '#30343a', roughness: 0.4, metalness: 0.3, emissive: color, ...(map && { emissiveMap: map }) });
  m.onBeforeCompile = (s) => { s.uniforms.uNight = night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ${day.toFixed(3)} + uNight * ${power.toFixed(2)};`); };
  m.customProgramCacheKey = () => `shine${day}${power}${map ? 'm' : ''}`;
  return m;
};

/** The old city wall over the hill and the cable car, on their mapped lines; metres from the tower. */
const WALLS: [number, number][][] = [
  [[-446, -247], [-419, -228], [-390, -216], [-355, -216], [-320, -226], [-261, -290], [-241, -289], [-228, -277], [-202, -267], [-174, -243], [-165, -229], [-138, -170], [-109, -138], [-92, -107], [-63, -56], [-60, -41]],
  [[97, -23], [113, -22], [154, -15], [185, -12], [206, 0], [227, 19]], [[260, 58], [276, 74], [297, 111], [350, 128], [365, 143], [384, 177], [412, 195], [416, 235], [429, 258], [458, 273], [509, 321], [541, 343]],
];
const CABLE: [number, number][] = [[-76, -138], [-154, -266], [-219, -369], [-367, -600]];
/** Leaves the hill its trees but not over the wall, the plaza or the cable. */
export const offNamsan = (x: number, z: number, tree: boolean) => {
  if (!tree) return Math.hypot(x, z) > 520;
  if (Math.hypot(x, z) < 42 || Math.hypot(x + 48, z + 52) < 22 || Math.hypot(x + 66, z - 5) < 18 || (Math.abs(z + 3) < 16 && x > 0 && x < 84)) return false;
  return [...WALLS, CABLE].every((w) => w.every(([a, b], i) => { const [c, d] = w[i + 1] ?? [a, b], t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t) > 8; }));
};

export function namsan(ctx: PlaceContext) {
  const k = new Kit(ctx), { noise, night, fine } = ctx, g0 = ctx.height(...NAMSAN), Y = (x: number, z: number) => ctx.height(x + NAMSAN[0], z + NAMSAN[1]) - g0;
  const concrete = rough(noise, '#b4b0a6', 0.35, 0.8), paved = pavers(noise), steel = new THREE.MeshStandardMaterial({ color: '#b9bdc2', roughness: 0.4, metalness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.5, metalness: 0.4 });
  const wash = canvasTexture(8, 512, (g) => { const q = g.createLinearGradient(0, 0, 0, 512); for (const [t, c] of [[0, '#fff'], [0.12, '#dfe6ff'], [0.4, '#7c8cc8'], [0.75, '#a9b8ee'], [1, '#fff']] as const) q.addColorStop(t, c); g.fillStyle = q; g.fillRect(0, 0, 8, 512); }, false);
  const shaft = shine('#3f7cff', 0, 1.35, night, wash); shaft.color.set('#d6d3cb'); shaft.roughness = 0.75; shaft.metalness = 0;
  const rooms = canvasTexture(512, 32, (g) => { let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); g.fillStyle = '#1a120a'; g.fillRect(0, 0, 512, 32); for (let x = 0; x < 64; x++) { const v = 0.35 + 0.65 * r(); g.fillStyle = `rgb(${(255 * v) | 0},${(200 * v) | 0},${(132 * v) | 0})`; g.fillRect(x * 8 + 1, 3, 6, 26); g.fillStyle = `rgba(255,250,235,${0.5 * v})`; g.fillRect(x * 8 + 2, 4, 4, 3); } }, false);
  const windows = shine('#ffffff', 0.02, 2.5, night, rooms), warm = shine('#ffca86', 0.02, 2.4, night), rim = shine('#a8dcff', 0.05, 3.6, night), cyan = shine('#38d6ff', 0.04, 2.6, night), beacon = shine('#ff3a28', 0.1, 12, night), amber = shine('#ff8a2a', 0.05, 1.9, night), white = shine('#f4f6ff', 0.05, 1.5, night), blueMast = shine('#3f8cff', 0.05, 2, night);
  const ring = (n: number, r: number, y: number, f: (x: number, z: number, a: number) => void) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; f(Math.cos(a) * r, Math.sin(a) * r, a); void y; } };

  // the shaft with its ribs, lit blue
  { const g = new THREE.CylinderGeometry(4.6, 6.6, 118, 48, 1, true); g.translate(0, 59, 0); k.put(shaft, g); ring(12, 1, 0, (x, z) => { const g2 = new THREE.CylinderGeometry(0.22, 0.3, 117, 5, 1, true); g2.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-x * 2, 118, -z * 2).normalize()))); g2.translate(x * 5.65, 58.5, z * 5.65); k.put(shaft, g2); }); }
  // the plaza building at its foot: three terraces, glass all round, stairs and lamps
  for (const [r, y, h] of [[37, -3, 3.4], [29, 0.4, 4.6], [21, 5.4, 4.4], [13, 10.2, 3.6]] as const) { k.tube(windows, r - 1.2, r - 1.2, h, 0, y, 0, 64, true); k.tube(concrete, r, r, 0.6, 0, y + h, 0, 64); k.tube(concrete, r + 0.6, r + 0.6, 0.22, 0, y + h + 0.6, 0, 64); k.tube(warm, r + 0.62, r + 0.62, 0.12, 0, y + h + 0.35, 0, 64, true); ring(Math.round(r * 1.1), r - 1, y, (x, z, a) => k.box(concrete, 0.35, h, 0.7, x, y, z, Math.PI / 2 - a)); if (fine) ring(Math.round(r * 2.2), r - 0.2, y, (x, z) => k.beam(steel, [x, y + h + 0.6, z], [x, y + h + 1.7, z], 0.04, 4)); { const g = new THREE.TorusGeometry(r - 0.2, 0.05, 4, 64); g.rotateX(Math.PI / 2); g.translate(0, y + h + 1.7, 0); k.put(steel, g); } }
  k.tube(concrete, 44, 46, 5, 0, -7, 0, 64); k.box(concrete, 84, 1, 26, 40, Y(40, 0) + 0.2, -2, -0.12); k.box(paved, 83.4, 0.02, 25.4, 40, Y(40, 0) + 1.2, -2, -0.12);
  for (const [r, y] of [[37, 0.4], [29, 5], [21, 9.8]] as const) k.tube(paved, r - 0.3, r - 0.3, 0.02, 0, y + 0.82, 0, 64);
  // four stacked observation decks, ringed with light
  const deck = (y: number, r: number, h: number, light: THREE.Material) => {
    k.lathe(concrete, [[4.6, y - 5.5], [r * 0.86, y - 0.8], [r, y + 0.5]], 0, 0, 0, 64); k.tube(windows, r * 0.985, r, h, 0, y + 0.5, 0, 64, true); k.lathe(concrete, [[r, y + 0.5 + h], [r * 1.05, y + 1.1 + h], [r * 0.96, y + 2.2 + h], [4, y + 2.9 + h]], 0, 0, 0, 64);
    k.tube(light, r * 1.055, r * 1.055, 0.34, 0, y + 0.85 + h, 0, 64, true); k.tube(light, r * 1.008, r * 1.008, 0.2, 0, y + 0.3, 0, 64, true);
    ring(48, r * 1.012, y, (x, z) => k.beam(concrete, [x, y + 0.5, z], [x, y + 0.5 + h, z], 0.09, 4));
  };
  deck(110.5, 12.2, 3, rim); deck(117, 14.2, 3.4, cyan); deck(124, 14, 3.2, rim); deck(130.4, 11.5, 2.6, cyan);
  k.tube(concrete, 7.5, 6.5, 5, 0, 136, 0, 32); k.tube(steel, 4, 3.2, 13, 0, 141, 0, 24);
  for (const y of [142.5, 145.5, 148.5, 151.5]) { k.tube(steel, 5, 5, 0.4, 0, y, 0, 28); k.tube(y % 6 < 3 ? cyan : rim, 5.05, 5.05, 0.16, 0, y + 0.4, 0, 28, true); ring(6, 4.6, y, (x, z, a) => { const g = new THREE.CylinderGeometry(0.75, 0.75, 0.5, 12); g.rotateX(Math.PI / 2); g.applyMatrix4(k.at(x, y + 1.4, z, Math.PI / 2 - a)); k.put(concrete, g); }); }
  // the mast, painted with light in bands
  const mast = (ox: number, oz: number, oy: number, y0: number, y1: number, r0: number, r1: number, steps: number, mat: (t: number) => THREE.Material, w: number) => {
    const at = (r: number, y: number, i: number): THREE.Vector3Tuple => [ox + Math.cos(i * 1.5708 + 0.785) * r, oy + y, oz + Math.sin(i * 1.5708 + 0.785) * r];
    for (let s = 0; s < steps; s++) { const t0 = s / steps, t1 = (s + 1) / steps, a = y0 + (y1 - y0) * t0, b = y0 + (y1 - y0) * t1, ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1, m = mat(t0); for (let i = 0; i < 4; i++) { k.beam(m, at(ra, a, i), at(rb, b, i), w, 4); k.beam(m, at(ra, a, i), at(rb, b, i + 1), w * 0.55, 4); k.beam(m, at(ra, a, i + 1), at(rb, b, i), w * 0.55, 4); k.beam(m, at(ra, a, i), at(ra, a, i + 1), w * 0.55, 4); } }
  };
  mast(0, 0, 0, 154, 224, 2.3, 0.7, 22, (t) => (t < 0.18 ? cyan : t < 0.42 ? amber : t < 0.62 ? white : t < 0.82 ? amber : blueMast), 0.17);
  k.tube(white, 0.32, 0.12, 14, 0, 224, 0, 8); for (const y of [172, 196, 224, 238.5]) { const b = new THREE.SphereGeometry(0.8, 10, 8); b.translate(0, y, 0); k.put(beacon, b); }
  // the broadcaster's lattice tower beside it
  { const y = Y(-66, 5) - 1; k.box(concrete, 22, 7, 22, -66, y, 5, 0.05); k.box(warm, 22.2, 1.5, 14, -66, y + 3, 5, 0.05); mast(-66, 5, y, 7, 74, 4.6, 1, 20, () => steel, 0.2); for (const h of [30, 52, 75]) { const b = new THREE.SphereGeometry(0.75, 8, 6); b.translate(-66, y + h, 5); k.put(beacon, b); } for (const h of [34, 41, 48]) for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(1.2, 1.2, 0.6, 14); g.rotateX(Math.PI / 2); g.applyMatrix4(k.at(-66 + Math.sin(i * 2.1) * 3.4, y + h, 5 + Math.cos(i * 2.1) * 3.4, i * 2.1)); k.put(concrete, g); } }
  // Palgakjeong, the eight-sided pavilion, and the beacon mounds
  { const [x, z] = [-48, -52], y = Y(x, z), red = new THREE.MeshStandardMaterial({ color: '#7a2c22', roughness: 0.6 }), green = shine('#2f7d5c', 0.1, 0.5, night), tile = rough(noise, '#3b4148', 0.4, 0.7);
    k.tube(concrete, 9.5, 9.5, 1, x, y - 0.5, z, 8); k.tube(concrete, 7.6, 7.6, 0.6, x, y + 0.5, z, 8); for (let i = 0; i < 8; i++) for (const r of [6.2, 3.4]) { const a = (i / 8) * 6.283 + 0.39; k.tube(red, 0.28, 0.26, 4, x + Math.cos(a) * r, y + 1.1, z + Math.sin(a) * r, 10); }
    k.tube(green, 6.9, 6.9, 0.7, x, y + 4.9, z, 8, true); k.tube(warm, 3.2, 3.2, 0.2, x, y + 5, z, 8);
    const eave = (r: number, y0: number, h: number) => { const g = new THREE.CylinderGeometry(0.25, r, h, 8, 8, true), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const t = Math.max(0, 0.5 - p.getY(i) / h), R = Math.hypot(p.getX(i), p.getZ(i)) || 1, s = (0.25 + (r - 0.25) * t ** 1.45) / R; p.setXYZ(i, p.getX(i) * s, p.getY(i) + (t > 0.85 ? (t - 0.85) * 2.6 : 0), p.getZ(i) * s); } g.computeVertexNormals(); g.rotateY(0.39); g.translate(x, y0 + h / 2, z); k.put(tile, g); };
    eave(9, y + 5.4, 3.4); eave(4.4, y + 8.4, 2.6); k.tube(red, 2.4, 2.4, 1.2, x, y + 7.6, z, 8); k.lathe(concrete, [[0.5, 0], [0.7, 0.5], [0.25, 1], [0.05, 1.8]], x, y + 10.9, z, 10);
    for (let i = 0; i < 5; i++) { const bx = -66 + i * 4.2, by = Y(bx, -96); k.lathe(concrete, [[1.6, 0], [1.5, 1.6], [1, 2.6], [0.6, 3.2]], bx, by, -96, 14); } }
  // the old wall climbs the hill, lit from below
  { const block = rough(noise, '#a08d72', 1, 0.95), glow = shine('#ff9a3c', 0, 1, night); glow.color.set('#a08d72'); glow.roughness = 0.95; glow.metalness = 0;
    for (const w of WALLS) for (let i = 0; i + 1 < w.length; i++) { const [a, b] = w[i]!, [c, d] = w[i + 1]!, l = Math.hypot(c - a, d - b), n = Math.ceil(l / 5), ry = Math.atan2(-(d - b), c - a); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, x = a + (c - a) * t, z = b + (d - b) * t, y = Y(x, z); k.box(glow, l / n + 0.1, 5.4, 1.5, x, y - 2, z, ry); k.box(block, l / n + 0.12, 0.35, 1.8, x, y + 3.4, z, ry); for (const q of [-0.25, 0.25]) k.box(glow, (l / n) * 0.36, 1.1, 0.6, x + Math.cos(ry) * q * (l / n) * 1.9, y + 3.7, z - Math.sin(ry) * q * (l / n) * 1.9, ry); } } }
  // cable car
  { const top = (x: number, z: number, h: number): THREE.Vector3Tuple => [x, Y(x, z) + h, z], pts = [top(-76, -138, 9), top(-154, -266, 24), top(-219, -369, 24), top(-367, -600, 12)];
    { const y = Y(-76, -138); k.box(concrete, 17, 9, 19, -76, y - 2, -138, 0.5); k.box(windows, 17.3, 3, 19.3, -76, y + 3, -138, 0.5); k.box(dark, 19, 0.6, 21, -76, y + 7, -138, 0.5); }
    for (const p of [pts[1]!, pts[2]!]) { for (const s of [-1.6, 1.6]) k.beam(steel, [p[0] + s, p[1] - 27, p[2] + s], [p[0] + s * 0.4, p[1], p[2] + s * 0.4], 0.24, 6); k.beam(steel, [p[0] - 3.2, p[1], p[2] + 1.8], [p[0] + 3.2, p[1], p[2] - 1.8], 0.2, 5); }
    for (let i = 0; i < 3; i++) for (const s of [-2.6, 2.6]) for (let j = 0; j < 10; j++) { const A = pts[i]!, B = pts[i + 1]!, L = Math.hypot(B[0] - A[0], B[2] - A[2]), q = (t: number): THREE.Vector3Tuple => [A[0] + (B[0] - A[0]) * t - ((B[2] - A[2]) / L) * s, A[1] + (B[1] - A[1]) * t - L * 0.12 * t * (1 - t), A[2] + (B[2] - A[2]) * t + ((B[0] - A[0]) / L) * s]; k.beam(dark, q(j / 10), q((j + 1) / 10), 0.07, 4); if ((i === 1 && j === 4 && s > 0) || (i === 0 && j === 6 && s < 0)) { const [x, y, z] = q(j / 10 + 0.05); k.beam(dark, [x, y, z], [x, y - 2.4, z], 0.06, 4); k.box(windows, 2.6, 2, 5, x, y - 4.6, z, 0.56); k.box(shine('#d63a2c', 0.4, 0.6, night), 2.7, 0.9, 5.1, x, y - 5.4, z, 0.56); k.box(dark, 2.8, 0.2, 5.2, x, y - 2.6, z, 0.56); } } }
  // lamps along the paths, and floodlit trees round the plaza
  const all = new THREE.Group(), pools: [number, number, number, string][] = [];
  for (const w of WALLS) w.forEach(([x, z]) => pools.push([x + 5, z + 4, 11, '#ff9a40'])); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; pools.push([Math.cos(a) * 52, Math.sin(a) * 50, 15, i % 3 === 0 ? '#ffb468' : '#54c23e']); } pools.push([-48, -52, 22, '#ffb060'], [40, -2, 26, '#ffc080'], [-76, -118, 18, '#ffb060']);
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: night }, vertexShader: 'varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; varying vec3 vC; uniform float uNight; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vC * pow(max(0.0, 1.0 - d), 2.2) * 0.75 * uNight, 1.0); }' });
  const spots = new THREE.InstancedMesh(quad, glowM, pools.length), m = new THREE.Matrix4(); pools.forEach(([x, z, r, c], i) => { spots.setMatrixAt(i, m.makeScale(r * 2, 1, r * 2).setPosition(x, Y(x, z) + 3.2, z)); spots.setColorAt(i, new THREE.Color(c)); }); spots.frustumCulled = false; spots.renderOrder = 4;
  all.add(k.finish(), spots);
  return all;
}

/** Floors, fins and panes that catch the sky differently, for a tall glass wall whose uv runs from 0 to 1. */
function curtain(m: THREE.MeshStandardMaterial, across: number, floors: number, night: { value: number }) {
  void night; const first = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    first(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane; float gFrame, gHash;').replace('#include <map_fragment>', `
      vec2 pq = vPane * vec2(${(across * 2).toFixed(1)}, ${floors.toFixed(1)}), pw = max(fwidth(pq), vec2(1e-4)), pf = fract(pq), pe = min(pf, 1.0 - pf); gHash = fract(sin(dot(floor(pq), vec2(12.9898, 78.233))) * 43758.5453);
      gFrame = max(clamp((0.05 - pe.x) / pw.x + 0.5, 0.0, 1.0) * min(1.0, 0.1 / pw.x), clamp((0.17 - pf.y) / pw.y + 0.5, 0.0, 1.0) * min(1.0, 0.3 / pw.y));
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.4 * gHash * (1.0 - smoothstep(0.3, 1.0, pw.y))), vec3(0.42, 0.45, 0.48), gFrame);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.08 + 0.1 * gHash, 0.5, gFrame);');
  };
  m.customProgramCacheKey = () => 'curtain';
}

export function lotte(ctx: PlaceContext) {
  const k = new Kit(ctx);
  const glow = canvasTexture(256, 1024, (g) => {
    let s = 17; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#05070a'; g.fillRect(0, 0, 256, 1024);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) if (r() < 0.34) { const v = 90 + r() * 165; g.fillStyle = `rgb(${v | 0},${(v * 0.86) | 0},${(v * 0.66) | 0})`; g.fillRect(x * 4, y * 4 + 1, 3, 2); }
  }, false);
  const glass = shine('#ffffff', 0, 2.6, ctx.night, glow); glass.color.set('#6f8aa0'); glass.roughness = 0.12; glass.metalness = 0.75; curtain(glass, 78, 139, ctx.night);
  const seam = shine('#dfe9ff', 0.03, 3.2, ctx.night), beacon = shine('#ff3a28', 0.1, 10, ctx.night);
  const H = 555, half = (t: number) => 35 * Math.pow(1 - 0.93 * Math.pow(t, 2.2), 0.62), N = 40, S = 64, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= S; i++) { const t = j / N, a = (i / S) * 6.28319, c = Math.cos(a), s = Math.sin(a), e = 0.55, r = half(t); pos.push(Math.sign(c) * Math.pow(Math.abs(c), e) * r, H * t, Math.sign(s) * Math.pow(Math.abs(s), e) * r); uv.push(i / S, t); }
  for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.put(glass, g);
  // the bright seam that runs up two sides and splits the crown
  for (const s of [-1, 1]) for (let j = 0; j < N; j++) { const a = j / N, b = (j + 1) / N; k.beam(seam, [0, H * a, s * (half(a) + 0.35)], [0, H * b, s * (half(b) + 0.35)], 0.55, 6); }
  for (const y of [0.4, 0.62, 0.8]) { const r = half(y); for (const s of [-1, 1]) { k.beam(seam, [-r, H * y, s * (r + 0.2)], [r, H * y, s * (r + 0.2)], 0.3, 4); k.beam(seam, [s * (r + 0.2), H * y, -r], [s * (r + 0.2), H * y, r], 0.3, 4); } }
  const b = new THREE.SphereGeometry(1.6, 10, 8); b.translate(0, H + 2, 0); k.put(beacon, b);
  // the shopping halls at its foot: stepped glass and stone, planted roofs, plant rooms
  const pane = ctx.wall(6, 90, 12), stone = ctx.wall(7, 200, 9), roof = rough(ctx.noise, '#8c8a84', 0.5, 0.9), green = rough(ctx.noise, '#5a7040', 0.8, 1), rim = new THREE.MeshStandardMaterial({ color: '#c9ccce', roughness: 0.5 });
  for (const [w, h, d, x, z, m] of [[150, 26, 120, -122, 30, pane], [118, 38, 92, -128, 24, stone], [64, 47, 70, -150, 20, pane], [46, 31, 34, -66, 66, stone]] as const) {
    k.box(m, w, h, d, x, 0, z); k.box(roof, w - 1, 0.3, d - 1, x, h, z); for (const [a, b, c, e] of [[w + 0.6, 0.5, 0, d / 2], [w + 0.6, 0.5, 0, -d / 2], [0.5, d + 0.6, w / 2, 0], [0.5, d + 0.6, -w / 2, 0]] as const) k.box(rim, a, 1.3, b, x + c, h - 0.2, z + e);
    for (let i = 0; i < 9; i++) { const u = (((i * 37) % 60) / 60 - 0.5) * (w - 16), v = (((i * 23) % 50) / 50 - 0.5) * (d - 14); k.box(i % 3 ? roof : green, i % 3 ? 3 + (i % 4) : 12, i % 3 ? 2.2 : 0.5, i % 3 ? 3 : 8, x + u, h + 0.3, z + v); }
  }
  return k.finish();
}

/** Decks, piers and strings of lamps along the mapped line of each bridge. Coordinates are the map's own. */
export async function bridges(ctx: PlaceContext) {
  const list = (await (await fetch(file('han.json'))).json()) as number[][], k = new Kit(ctx);
  const deck = new THREE.MeshStandardMaterial({ color: '#8b8a86', roughness: 0.85 }), pier = new THREE.MeshStandardMaterial({ color: '#a19d94', roughness: 0.9 });
  const bulb = shine('#ffbe78', 0.02, 7, ctx.night), flow = shine('#ffd9a8', 0.0, 0.55, ctx.night), tail = shine('#ff5a34', 0.0, 0.5, ctx.night), edge = [shine('#7fb4ff', 0.02, 2.6, ctx.night), shine('#8fe0c4', 0.02, 2.2, ctx.night), shine('#ffcf8a', 0.02, 2.6, ctx.night)];
  const [ox, oz] = [-2000, -14000], up = 17;
  list.forEach((b, q) => {
    const w = b[0]!, rail = b[1] === 1;
    let run = 0;
    for (let i = 2; i + 3 < b.length; i += 2) {
      const x0 = b[i]!, z0 = b[i + 1]!, x1 = b[i + 2]!, z1 = b[i + 3]!, l = Math.hypot(x1 - x0, z1 - z0);
      if (l < 1) continue;
      const dx = (x1 - x0) / l, dz = (z1 - z0) / l, a = Math.atan2(-dz, dx), cx = (x0 + x1) / 2 - ox, cz = (z0 + z1) / 2 - oz, y = ctx.height(-1500, -14300) + up;
      k.box(deck, l + 1, 2.2, w, cx, y - 2.2, cz, a);
      if (!rail) { k.box(flow, l, 0.12, w * 0.3, cx - dz * w * 0.22, y + 0.02, cz + dx * w * 0.22, a); k.box(tail, l, 0.12, w * 0.3, cx + dz * w * 0.22, y + 0.02, cz - dx * w * 0.22, a); }
      for (const s of [-1, 1]) k.box(edge[q % 3]!, l, 0.5, 0.35, cx - dz * s * (w / 2 + 0.1), y - 1.5, cz + dx * s * (w / 2 + 0.1), a);
      const step = 34;
      for (let d = step - (run % step); d < l; d += step) {
        const px = x0 + dx * d - ox, pz = z0 + dz * d - oz;
        if (!rail) for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(0.55, 6, 5); g.translate(px - dz * s * w * 0.5, y + 9, pz + dx * s * w * 0.5); k.put(bulb, g); }
        if (Math.round((run + d) / step) % 2 === 0) k.box(pier, 3, up + 8, w * 0.7, px, y - up - 9, pz, a);
      }
      run += l;
    }
  });
  const g = k.finish(false);
  g.position.set(ox, 0, oz);
  const holder = new THREE.Group(); holder.add(g);
  return holder;
}
