import './env.mjs';
import { makeCanvas } from './shim.mjs';
import { build } from 'esbuild';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
// Films the opening: the Earth from space, then a fall through the clouds into the dark where the islands float.
//   EARTH=folder xvfb-run -a node earth.mjs tall|wide [first step]     then     node earth.mjs tall|wide pack
// EARTH holds day, night, data, uz_wide, kr_wide, uz_region and kr_region .webp: the big pictures of the Earth left the site
// with the old flight, `git show 23c39fc~1:public/world/earth_day.webp` brings them back.
const HERE = import.meta.dirname, SITE = process.env.SITE ?? path.resolve(HERE, '../../..'), out = process.env.OUT ?? 'out', E = process.env.EARTH ?? 'earth';
const [shape = 'tall', first = '0', step = '1'] = process.argv.slice(2), dir = `${out}/${shape}`, [W, H] = shape === 'tall' ? [720, 1560] : [1600, 900], N = 132, FPS = 30;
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
const sun = new THREE.Vector3().copy(onGlobe(133, 17)).normalize();
for (let i = +first; i < N; i += +step) {
  const t = i / FPS, u = clamp((t - 0.35) / 3.6), turn = ease(clamp(t / 3.1)), lon = mix(100, 69.3, turn), lat = mix(16, 41.2, turn);
  const near = shape === 'tall' ? 7.6 : 4.6, alt = Math.exp(mix(Math.log(near), Math.log(0.028), Math.pow(u, 2.1))), up = onGlobe(lon, lat), north = new THREE.Vector3(0, 1, 0).addScaledVector(up, -up.y).normalize();
  // it drops straight, nose tilted a little towards the horizon until the clouds come
  const tilt = 0.16 * Math.sin(Math.PI * clamp(u * 1.05)) * Math.min(1, alt * 2); cam.position.copy(up).multiplyScalar(1 + alt); cam.up.copy(north).applyAxisAngle(up, mix(0.42, 0, turn));
  cam.lookAt(new THREE.Vector3().addScaledVector(north, tilt)); cam.near = alt * 0.2; cam.far = 80; cam.updateProjectionMatrix();
  globe.sun.uSun.value.copy(sun); globe.u.uTime.value = 40 + t * 60; globe.u.uCloud.value = 1 - clamp((u - 0.72) / 0.28) * 0.6;
  const q = last.material.uniforms; q.veil.value = ease(clamp((t - 3.05) / 0.75)); q.fall.value = Math.pow(clamp((t - 2.8) / 1.6), 1.2) * 1.7; q.dark.value = ease(clamp((t - 3.72) / 0.6)); q.blur.value = 0.055 * ease(clamp((u - 0.35) / 0.5)); q.i.value = i;
  r.setRenderTarget(room); r.setClearColor(0, 1); r.clear(); r.render(globe.scene, cam); r.setRenderTarget(null); r.render(flat, cam); gl.finish(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  await sharp(px, { raw: { width: W, height: H, channels: 4 } }).flip().removeAlpha().png({ compressionLevel: 3 }).toFile(`${dir}/${String(i).padStart(4, '0')}.png`);
}
if (step === '1') pack();
process.exit(0);
