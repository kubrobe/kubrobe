import './env.mjs';
import { makeCanvas, save, fetched } from './shim.mjs';
import { build } from 'esbuild';
import fs from 'node:fs';
import path_ from 'node:path';
// Draws moments of the flight without a browser, for checking looks and counting triangles:
//   xvfb-run -a node shot.mjs hotel:10.85 [PHONE=1 OUT=dir SIZE=1920x1080 DPR=1 ONLY=place,place]
// or any view: name=uz,x,z,height,distance,azimuth,elevation,mood. Times are for software rendering, so only compare them with each other.
const HERE = import.meta.dirname;
const SITE = process.env.SITE ?? path_.resolve(HERE, '../../..'), out = process.env.OUT ?? 'out', phone = process.env.PHONE === '1';
fs.mkdirSync(out, { recursive: true });
const bundle = `${HERE}/.b-${process.pid}.mjs`;
await build({ entryPoints: [HERE + '/entry.ts'], bundle: true, format: 'esm', platform: 'browser', outfile: bundle, alias: { '@': SITE + '/src', 'three/addons': SITE + '/node_modules/three/examples/jsm', three: SITE + '/node_modules/three/build/three.module.js' }, nodePaths: [SITE + '/node_modules'], logLevel: 'error', splitting: false });
const { World, PLACES, path, landAt, THREE, MOODS, ORIGIN, K } = await import(bundle); fs.unlinkSync(bundle);
const [W, H] = (process.env.SIZE ?? (phone ? '390x844' : '1280x720')).split('x').map(Number), dpr = Number(process.env.DPR ?? (phone ? 1.6 : 1.5));
const w = Math.round(W * dpr), h = Math.round(H * dpr), { cv, gl } = makeCanvas(w, h);
const q = phone ? { fine: false, dpr, samples: 2, shadow: 2048, trees: 0.35, step: 2, bloom: 5 } : { fine: true, dpr, samples: 4, shadow: 4096, trees: 1, step: 1, bloom: 6 };
const world = new World(cv, q);
world.size(W, H);
const T0 = Date.now(); await world.loadGlobe();
const list = process.argv.slice(2).map((a) => { if (a.includes('=')) { const [n, r] = a.split('='), [land, x, z, h, dist, az, el, mood = 'day', fov = 38] = r.split(','); return { n, land, mood, pose: { lon: ORIGIN[land][0] + x / (K * Math.cos((ORIGIN[land][1] - z / K) * Math.PI / 180)), lat: ORIGIN[land][1] - z / K, h: +h, dist: +dist, az: +az, el: +el, ox: 0, oy: 0, fov: +fov } }; } const [n, t, az, el] = a.split(':'); return { n, t: +t, az: +(az ?? 0), el: +(el ?? 0) }; });
const lands = new Set(list.map((l) => l.land ?? landAt(l.t)));
const only = process.env.ONLY?.split(',');
for (const l of lands) { await world.loadLand(l, only ? PLACES[l].map((p) => only.includes(p.id) ? p : { ...p, build: undefined }) : PLACES[l]); console.log('loaded', l, ((Date.now() - T0) / 1000).toFixed(1) + 's', (Object.values(fetched).reduce((a, b) => a + b, 0) / 1e6).toFixed(1) + 'MB'); }
const go = (s, d, time) => { if (s.pose) { world.light.mix(MOODS[s.mood], MOODS[s.mood], 0); world.shoot(s.pose, s.land, time, { az: 0, el: 0 }, 0, s.mood); } else world.draw(path, s.t + d, landAt(s.t), time, { az: s.az, el: s.el }); };
for (const s of list) {
  const t0 = Date.now(); go(s, 0, 12.3); gl.finish();
  await save(gl, w, h, `${out}/${s.n}.jpg`);
  const t1 = Date.now(); go(s, 0.001, 12.4); gl.finish(); const b = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
  console.log(s.n, 't=' + s.t, 'calls', world.info.calls, 'tris', (world.info.triangles / 1e6).toFixed(2) + 'M', 'first', t1 - t0, 'ms again', Date.now() - t1, 'ms', 'tex', world.renderer.info.memory.textures, 'geo', world.renderer.info.memory.geometries);
}
process.exit(0);
