import './env.mjs';
import { makeCanvas } from './shim.mjs';
import { build } from 'esbuild';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
// Films one island of the home page: cuts a place out of its map, gives it a rock below, and sways round it once.
//   xvfb-run -a node isle.mjs suwon            draws every frame into out/suwon, then packs suwon.mp4 and suwon.webp
//   xvfb-run -a node isle.mjs suwon 1 4        draws only frames 1, 5, 9 … so that four of these can run side by side
//   xvfb-run -a node isle.mjs suwon pack       packs frames that are already there
// The camera comes from src/data/islands.ts, so an opened map starts exactly where the film is. GAIN is how much brighter than the map.
const HERE = import.meta.dirname, SITE = process.env.SITE ?? path.resolve(HERE, '../../..'), out = process.env.OUT ?? 'out';
const [id, first = '0', step = '1'] = process.argv.slice(2), GAIN = { bekobod: 1.15, tashkent: 1.08, campus: 1.15, suwon: 1.3, seoul: 1.5 }[id], dir = `${out}/${id}`;
const W = 1000, H = 640, TOP = 190, LOOP = 144, FADE = 12; // a square picture, cut to its middle; the last frames run into the first
fs.mkdirSync(dir, { recursive: true });
const pack = () => {
  const src = ['-framerate', '24', '-i', `${dir}/%04d.png`];
  // frames LOOP… have the same camera as 0…, so they are blended over them and the loop has no seam
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...src, '-filter_complex', `[0]split=3[a][b][c];[a]trim=start_frame=0:end_frame=${FADE},setpts=PTS-STARTPTS[h];[b]trim=start_frame=${LOOP}:end_frame=${LOOP + FADE},setpts=PTS-STARTPTS[t];[t][h]blend=all_expr='A*(1-(N+0.5)/${FADE})+B*(N+0.5)/${FADE}'[m];[c]trim=start_frame=${FADE}:end_frame=${LOOP},setpts=PTS-STARTPTS[r];[m][r]concat=n=2,format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-profile:v', 'high', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', `${out}/${id}.mp4`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/${id}.mp4`, '-frames:v', '1', `${out}/${id}.png`]);
  return sharp(`${out}/${id}.png`).webp({ quality: 82 }).toFile(`${out}/${id}.webp`);
};
if (first === 'pack') { await pack(); process.exit(0); }

const bundle = `${HERE}/.i-${process.pid}.mjs`;
await build({ entryPoints: [HERE + '/entry.ts'], bundle: true, format: 'esm', platform: 'browser', outfile: bundle, alias: { '@': SITE + '/src', 'three/addons': SITE + '/node_modules/three/examples/jsm', three: SITE + '/node_modules/three/build/three.module.js' }, nodePaths: [SITE + '/node_modules'], logLevel: 'error' });
const { World, PLACES, THREE, MOODS, ORIGIN, K, islands } = await import(bundle); fs.unlinkSync(bundle);
const { land, mood, r: R, home } = islands.find((i) => i.id === id), [cx, cz] = home.at;

// ---- the cut: a wavy rim, the same in the shader and here ----
const WAVES = [[0.07, 3, 1], [0.05, 5, 2.3], [0.022, 11, 0], [0.013, 23, 1.7], [0.006, 47, 0]];
const rim = (a) => R * (1 + WAVES.reduce((s, [k, n, o]) => s + k * Math.sin(n * a + o), 0));
const cut = (p) => `{ vec2 q = ${p} - vec2(${cx.toFixed(2)}, ${cz.toFixed(2)}); float a = atan(q.y, q.x); if (length(q) > ${R.toFixed(1)} * (1.0 + ${WAVES.map(([k, n, o]) => `${k} * sin(${n.toFixed(1)} * a + ${o.toFixed(1)})`).join(' + ')})) discard; }`;
const C = THREE.ShaderChunk;
C.clipping_planes_pars_vertex = 'varying vec3 vIsl;'; C.clipping_planes_vertex = 'vIsl = (inverse(viewMatrix) * mvPosition).xyz;';
C.clipping_planes_pars_fragment = 'varying vec3 vIsl;'; C.clipping_planes_fragment = `#ifndef FREE\n${cut('vIsl.xz')}\n#endif`;

const { cv, gl } = makeCanvas(W, W), world = new World(cv, { fine: true, dpr: 1, samples: 4, shadow: 4096, trees: 1, step: 1, bloom: 6 });
world.size(W, W); await world.loadBase(land);
await world.loadLand(land, PLACES[land].map((p) => (Math.hypot(p.at[0] - cx, p.at[1] - cz) < R + 500 || p.flat ? p : { ...p, build: undefined })));
// true black around the island: no grain, no darker corners
const post = world.post.out, before = post.fragmentShader;
post.fragmentShader = before.replace(/c \*= 1\.0 - [\d.]+ \* smoothstep\([\d., ]+, length\(q\)\);/, '').replace(/c \+= \(h\(gl_FragCoord\.xy \+ fract\(uTime\) \* 91\.7\) - 0\.5\) \* [\d.]+;/, 'c = max(vec3(0.0), (c - 0.026) * 1.027);').replace('uExposure * 0.86', `uExposure * ${GAIN.toFixed(3)}`);
const c = world.c[land], scene = c.scene; c.sky.mesh.visible = false;
let fine = 0; c.ground.levels.forEach((l, i) => { const q = l.level.rect; if (cx > q[0] && cx < q[1] && cz > q[2] && cz < q[3]) fine = i; }); c.ground.group.children.forEach((g, i) => { g.visible = i === fine; });
const prep = c.prepare.bind(c); c.prepare = (...a) => { prep(...a); c.fog.near = 1e8; c.fog.far = 1e9; };

// ---- the rock ----
const S = c.ground.surface, h0 = S(cx, cz); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const lump = (i, j, k) => { const q = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return q - Math.floor(q); };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t)); let s = 0; for (let a = 0; a < 8; a++) { const p = a & 1, q = (a >> 1) & 1, r = a >> 2; s += lump(i + p, j + q, k + r) * (p ? f[0] : 1 - f[0]) * (q ? f[1] : 1 - f[1]) * (r ? f[2] : 1 - f[2]); } return s; };
const fbm = (x, y, z) => noise(x, y, z) * 0.5 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.27 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15 + noise(x * 9, y * 9, z * 9) * 0.08;
const free = (m) => { m.defines = { ...m.defines, FREE: '' }; return m; };
{
  const D = R * 0.86, na = 420, nk = 70, pos = [], col = [], ix = [];
  for (let j = 0; j <= nk; j++) for (let i = 0; i <= na; i++) {
    const k = j / nk, a = ((i % na) / na) * Math.PI * 2, r0 = rim(a), x = Math.cos(a), z = Math.sin(a), top = S(cx + x * r0, cz + z * r0) + 0.05, soil = Math.min(k / 0.06, 1);
    const n = fbm(x * 3.1 + 9, k * 2.2, z * 3.1 + 9), rib = Math.abs(fbm(x * 7 + 31, k * 0.9, z * 7 + 4) - 0.5) * 2, shape = Math.pow(1 - Math.pow(k, 1.6 + 0.9 * fbm(x * 2.3 + 40, 0, z * 2.3)), 0.85);
    const r = k === 0 ? r0 * 0.9995 : r0 * Math.max(0, shape * (0.985 - 0.05 * soil + (n - 0.5) * 0.5 * soil + (fbm(x * 14 + 5, k * 7, z * 14) - 0.5) * 0.2 * soil - rib * (0.12 + 0.3 * k) * soil) * (1 - 0.006 * Math.sin(k * 46 + n * 16) * soil));
    const y = k === 0 ? top : top * (1 - k) + (h0 - D * (0.5 + 0.75 * fbm(x * 2.6 + 3, 0, z * 2.6 + 8) * (1 - k * 0.55) + 0.2 * k)) * k - R * 0.012 * soil + (fbm(x * 9, k * 9 + 2, z * 9) - 0.5) * R * 0.05 * soil;
    const px = cx + x * r, pz = cz + z * r, m = fbm((px / R) * 7, (y / R) * 16, (pz / R) * 7), band = 0.5 + 0.5 * Math.sin((y / R) * 58 + m * 7);
    pos.push(px - cx, y, pz - cz); col.push(...(k < 0.035 ? [0.05, 0.06, 0.025] : k < 0.13 ? [0.2, 0.135, 0.085] : [0.2 + band * 0.07, 0.175 + band * 0.055, 0.15 + band * 0.04]).map((v) => v * (0.22 + m * 0.75)));
    if (j < nk && i < na) { const p = j * (na + 1) + i, q = p + na + 1; ix.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  const rock = new THREE.Mesh(flat, free(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.8 }))); rock.position.set(cx, 0, cz); rock.frustumCulled = false; scene.add(rock);
}
for (let i = 0; i < 16; i++) {
  const a = rnd() * 6.28, q = R * (0.35 + rnd() * 0.8), s = R * (0.012 + rnd() * rnd() * 0.07), g = new THREE.IcosahedronGeometry(s, 3), p = g.attributes.position;
  for (let j = 0; j < p.count; j++) { const x = p.getX(j) / s, y = p.getY(j) / s, z = p.getZ(j) / s, f = 0.62 + 0.75 * fbm(x * 1.6 + i * 7, y * 1.6, z * 1.6); p.setXYZ(j, x * s * f, y * s * f * 1.25, z * s * f); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, free(new THREE.MeshStandardMaterial({ color: '#4a4038', roughness: 1, flatShading: true }))); m.position.set(cx + Math.cos(a) * q, h0 - R * (0.45 + rnd() * 0.5), cz + Math.sin(a) * q); scene.add(m);
}
// lights with shaders of their own have no cut yet
const toMap = { value: new THREE.Matrix4() };
scene.traverse((o) => { const f = o.material; if (!f?.isShaderMaterial || o === c.sky.mesh) return; f.vertexShader = f.vertexShader.replace(/void main\(\)\s*\{/, 'varying vec4 vCl; void main(){').replace(/\}\s*$/, ' vCl = gl_Position; }'); f.uniforms.toMap = toMap; f.fragmentShader = f.fragmentShader.replace(/void main\(\)\s*\{/, `varying vec4 vCl; uniform mat4 toMap; void main(){ vec4 w = toMap * vCl; ${cut('w.xz / w.w')}`); f.needsUpdate = true; });
scene.onBeforeRender = (_, __, cam) => { toMap.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert(); };

// ---- the film ----
const lat = ORIGIN[land][1] - cz / K, lon = ORIGIN[land][0] + cx / (K * Math.cos((lat * Math.PI) / 180)), px = new Uint8Array(W * W * 4);
const draw = (i, late = 0) => { const w = (i / LOOP) * Math.PI * 2; world.light.mix(MOODS[mood], MOODS[mood], 0); world.shoot({ lon, lat, h: home.h, dist: home.dist, az: home.az + 5 * Math.sin(w), el: home.el + 1.1 * Math.sin(w + 1.2), ox: 0, oy: 0, fov: 30, free: true }, land, 12 + i / 24 + late, { az: 0, el: 0 }, 0, mood); gl.finish(); };
draw(+first);
for (let i = +first; i < LOOP + FADE; i += +step) {
  draw(i); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, W, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const whole = await sharp(px, { raw: { width: W, height: W, channels: 4 } }).flip().removeAlpha().raw().toBuffer();
  await sharp(whole, { raw: { width: W, height: W, channels: 3 } }).extract({ left: 0, top: TOP, width: W, height: H }).png({ compressionLevel: 3 }).toFile(`${dir}/${String(i).padStart(4, '0')}.png`);
}
if (step === '1') await pack();
process.exit(0);
