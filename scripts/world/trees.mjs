import './render/env.mjs';
import { makeCanvas } from './render/shim.mjs';
import { build } from 'esbuild';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
const HERE = import.meta.dirname, SITE = path.resolve(HERE, '../..'), T = +(process.env.CELL ?? 320), UP = 4, only = process.argv.slice(2).map(Number), out = 'out/tr'; fs.mkdirSync(out, { recursive: true });
const b = `${HERE}/.t-${process.pid}.mjs`;
await build({ entryPoints: [HERE + '/trees.ts'], bundle: true, format: 'esm', platform: 'browser', outfile: b, alias: { '@': SITE + '/src', 'three/addons': SITE + '/node_modules/three/examples/jsm', three: SITE + '/node_modules/three/build/three.module.js' }, logLevel: 'error' });
const { photograph, THREE } = await import(b); fs.unlinkSync(b);
const { cv } = makeCanvas(16, 16), r = new THREE.WebGLRenderer({ canvas: cv, alpha: true });
const { data, info } = await sharp(SITE + '/public/world/sprigs.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true }), twigs = new THREE.DataTexture(new Uint8Array(data), info.width, info.height);
twigs.colorSpace = THREE.SRGBColorSpace; twigs.minFilter = THREE.LinearMipmapLinearFilter; twigs.magFilter = THREE.LinearFilter; twigs.generateMipmaps = true; twigs.needsUpdate = true;
for (const k of only) {
  const row = [new Float32Array(T * 8 * T * 4), new Float32Array(T * 8 * T * 4)];
  let cover;
  photograph(r, twigs, k, T * UP, (side, high, mode, d) => { // average blocks in linear light, weighted by alpha
    const R = row[mode], X = (side + high * 4) * T; if (mode === 0) cover = d;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = [0, 0, 0, 0]; for (let j = 0; j < UP; j++) for (let i = 0; i < UP; i++) { const q = ((T * UP - 1 - (y * UP + j)) * T * UP + x * UP + i) * 4; if (d[q + 3]) { s[3]++; for (let c = 0; c < 3; c++) s[c] += mode ? d[q + c] / 255 : (d[q + c] / 255) ** 2.2; } } R.set(s, (y * T * 8 + X + x) * 4); }
  });
  for (const m of [0, 1]) fs.writeFileSync(`${out}/${k}_${m}.f32`, Buffer.from(row[m].buffer));
}
process.exit(0);
