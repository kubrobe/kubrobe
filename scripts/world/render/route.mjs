import './env.mjs';
import { makeCanvas } from './shim.mjs';
import { build } from 'esbuild';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
// Films the crossing between Uzbekistan and Korea; for the opening film see earth.mjs.
//   EARTH=folder xvfb-run -a node route.mjs tall|wide [first step]     then     node route.mjs tall|wide pack
// EARTH holds day, night, data, uz_wide, kr_wide, uz_region and kr_region .webp: the big pictures of the Earth left the site
// with the old flight, `git show 23c39fc~1:public/world/earth_day.webp` brings them back.
const HERE = import.meta.dirname, SITE = process.env.SITE ?? path.resolve(HERE, '../../..'), out = process.env.OUT ?? 'out', E = process.env.EARTH ?? 'earth';
const [shape = 'tall', first = '0', step = '1'] = process.argv.slice(2), dir = `${out}/${shape}`, [W, H] = shape === 'tall' ? [720, 1560] : [1600, 900], N = 186, FPS = 30;
fs.mkdirSync(dir, { recursive: true });
const pack = () => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.png`, '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-profile:v', 'high', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', `${out}/${shape}.mp4`]);
if (first === 'pack') { pack(); process.exit(0); }
const bundle = `${HERE}/.e-${process.pid}.mjs`;
await build({ stdin: { contents: "export * as THREE from 'three'; export { Globe, onGlobe } from './globe'; export { noiseTexture } from '@/world/sky';", resolveDir: HERE, loader: 'ts' }, bundle: true, format: 'esm', platform: 'browser', outfile: bundle, alias: { '@': SITE + '/src', three: SITE + '/node_modules/three/build/three.module.js' }, nodePaths: [SITE + '/node_modules'], logLevel: 'error' });
const { THREE, Globe, onGlobe, noiseTexture } = await import(bundle); fs.unlinkSync(bundle);
const { cv, gl } = makeCanvas(W, H), r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(W, H, false);
const pic = async (f, color = true) => { const { data, info } = await sharp(`${E}/${f}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const t = new THREE.DataTexture(new Uint8Array(data), info.width, info.height, THREE.RGBAFormat); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
const noise = noiseTexture(), globe = new Globe({ day: await pic('day'), night: await pic('night'), data: await pic('data', false), uz: await pic('uz_region'), kr: await pic('kr_region'), uzWide: await pic('uz_wide'), krWide: await pic('kr_wide') }, noise);
const S = 2, room = new THREE.WebGLRenderTarget(W * S, H * S, { type: THREE.HalfFloatType, samples: 0, minFilter: THREE.LinearFilter }), cam = new THREE.PerspectiveCamera(30, W / H, 0.0005, 200);
const last = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: room.texture }, n: { value: noise }, px: { value: new THREE.Vector2(0.5 / W, 0.5 / H) }, a: { value: W / H }, veil: { value: 0 }, fall: { value: 0 }, dark: { value: 0 }, blur: { value: 0 }, i: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 u; uniform sampler2D t, n; uniform vec2 px; uniform float a, veil, fall, dark, blur, i;
    vec3 film(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float puff(vec2 p){ return textureLod(n, p, 2.0).g * 0.5 + textureLod(n, p * 2.3 + 0.3, 2.5).g * 0.32 + textureLod(n, p * 5.1 + 0.7, 3.0).g * 0.18; }
    void main(){
      vec2 c = u - 0.5; vec3 s = vec3(0.0); for (int k = 0; k < 10; k++) { vec2 q = 0.5 + c * (1.0 - blur * (float(k) / 10.0)); s += texture2D(t, q + px * vec2(-1.0, -1.0)).rgb + texture2D(t, q + px * vec2(1.0, -1.0)).rgb + texture2D(t, q + px * vec2(-1.0, 1.0)).rgb + texture2D(t, q + px).rgb; }
      s /= 40.0;
      // clouds rush past: three layers that grow from the middle
      vec2 q = c * vec2(a, 1.0); float d = length(q), m = 0.0, lum = 0.0;
      for (int k = 0; k < 4; k++) { float z = fract(fall + float(k) * 0.25), w = sin(z * 3.1416); vec2 p = q / (0.05 + z * z * 1.6) * 0.16 + float(k) * 0.37; float f = smoothstep(0.62 - veil * 0.42, 0.9 - veil * 0.35, puff(p)) * w; m = max(m, f); lum += f * (0.7 + 0.5 * puff(p + 0.04)); }
      m = clamp(m * 1.25 * smoothstep(0.0, 0.25, veil), 0.0, 1.0); m = mix(m, 1.0, smoothstep(0.7, 1.0, veil) * 0.8);
      s = mix(s, vec3(0.80, 0.87, 0.97) * (0.34 + 0.8 * puff(q * 0.3 / (0.4 + fall) + 0.2)), m);
      s = film(s * 0.72); s = mix(s * 12.92, 1.055 * pow(max(s, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), s));
      s *= 1.0 - dark; s *= 1.0 - 0.25 * smoothstep(0.4, 1.0, length(c * vec2(min(a, 1.2), 1.0)));
      gl_FragColor = vec4(s, 1.0); }` })), flat = new THREE.Scene(); flat.add(last); last.frustumCulled = false;
const ease = (u) => u * u * (3 - 2 * u), clamp = (v) => Math.min(1, Math.max(0, v)), mix = (a, b, u) => a + (b - a) * u, px = new Uint8Array(W * H * 4);

// the flight between the two countries: along the great circle, from afternoon into dusk; the way back is the same film backwards
const A = onGlobe(69.25, 41.0), B = onGlobe(127.0, 37.45), all = A.angleTo(B), at = (k) => new THREE.Vector3().addScaledVector(A, Math.sin((1 - k) * all) / Math.sin(all)).addScaledVector(B, Math.sin(k * all) / Math.sin(all));
const sun = new THREE.Vector3().copy(onGlobe(44, -8)).normalize();
const pts = []; for (let k = 0; k <= 200; k++) pts.push(at(k / 200).multiplyScalar(1.004 + 0.03 * Math.sin(Math.PI * k / 200)));
const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.0013, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec2 q; uniform float k; void main(){ float back = step(q.x, k); float a = back * (0.35 + 0.65 * smoothstep(k - 0.3, k, q.x)) + (1.0 - back) * 0.32 * step(0.5, fract(q.x * 60.0)); gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * a * 1.6, 1.0); }' }));
const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.8, 4.4) })); globe.scene.add(line, dot);
for (let i = +first; i < N; i += +step) {
  const t = i / (N - 1), k = ease(clamp((t - 0.06) / 0.86)), here = at(k), next = at(k + 0.002).sub(at(k - 0.002)).normalize(), side = new THREE.Vector3().crossVectors(next, here).normalize();
  // it follows from behind, a little to the south, and swings over to the other side; low at both ends, high in the middle
  const high = shape === 'tall' ? mix(0.13, 0.52, Math.sin(Math.PI * t)) : mix(0.11, 0.36, Math.sin(Math.PI * t)), behind = high * 1.15, off = mix(0.5, -0.35, t) * high;
  cam.position.copy(here).multiplyScalar(1 + high).addScaledVector(next, -behind).addScaledVector(side, off); cam.up.copy(here);
  const aim = here.clone().multiplyScalar(shape === 'tall' ? 1.03 : 1.012).addScaledVector(next, high * 0.25); cam.lookAt(aim); cam.near = 0.004; cam.far = 80; cam.updateProjectionMatrix();
  dot.position.copy(pts[0]).lerp(pts[0], 0); { const f = k * 200, a = Math.min(199, Math.floor(f)); dot.position.copy(pts[a]).lerp(pts[a + 1], f - a); } dot.scale.setScalar(high * 2.2); line.material.uniforms.k.value = k;
  globe.sun.uSun.value.copy(sun); globe.u.uTime.value = 40 + t * 200; globe.u.uCloud.value = 0.85;
  const q = last.material.uniforms, end = Math.max(clamp(1 - t / 0.13), clamp((t - 0.87) / 0.13)); q.veil.value = ease(end); q.fall.value = t < 0.5 ? 1.2 - clamp(t / 0.13) * 0.6 : clamp((t - 0.87) / 0.13) * 0.9; q.dark.value = 0; q.blur.value = 0.03 * end; q.i.value = i;
  r.setRenderTarget(room); r.setClearColor(0, 1); r.clear(); r.render(globe.scene, cam); r.setRenderTarget(null); r.render(flat, cam); gl.finish(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  await sharp(px, { raw: { width: W, height: H, channels: 4 } }).flip().removeAlpha().png({ compressionLevel: 3 }).toFile(`${dir}/${String(i).padStart(4, '0')}.png`);
}
process.exit(0);
