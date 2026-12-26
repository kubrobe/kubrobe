import createGL from 'gl';
import { createCanvas, loadImage, ImageData as ID } from '@napi-rs/canvas';
import sharp from 'sharp';
import fs from 'node:fs';
export const PUB = process.env.PUB ?? new URL('../../../public', import.meta.url).pathname;
const g = globalThis;
class Bmp { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } close() {} }
g.ImageBitmap = Bmp;
g.HTMLImageElement ??= class {}; g.HTMLCanvasElement ??= class {}; g.HTMLVideoElement ??= class {}; g.OffscreenCanvas = undefined; g.VideoFrame = undefined;
g.self = g; g.window = g;
g.document = { createElement: (t) => { if (t !== 'canvas') return {}; return wrapCanvas(createCanvas(1, 1)); }, createElementNS: (_, t) => g.document.createElement(t), documentElement: { dataset: {} } };
function wrapCanvas(c) { c.style ??= {}; c.addEventListener ??= () => {}; const gc = c.getContext.bind(c); c.getContext = (t, o) => { const x = gc(t, o); if (x && !x.__w) { x.__w = 1; const di = x.drawImage.bind(x); x.drawImage = (im, ...a) => { if (im instanceof Bmp) { const t2 = createCanvas(im.width, im.height); t2.getContext('2d').putImageData(new ID(new Uint8ClampedArray(im.data.buffer, im.data.byteOffset, im.data.length), im.width, im.height), 0, 0); return di(t2, ...a); } return di(im, ...a); }; } return x; }; return c; }
g.createImageBitmap = async (b, o = {}) => { let s = sharp(Buffer.from(await b.arrayBuffer()), { limitInputPixels: false }).ensureAlpha(); if (o.resizeWidth) s = s.resize(o.resizeWidth, o.resizeHeight, { fit: 'fill' }); const { data, info } = await s.raw().toBuffer({ resolveWithObject: true }); return new Bmp(data, info.width, info.height); };
export const fetched = {};
const nf = g.fetch; const NR = g.Request; g.Request = class { constructor(u, o) { if (String(u).startsWith('/')) { this.url = String(u); return; } return new NR(u, o); } }; g.ProgressEvent ??= class { constructor(t, o) { Object.assign(this, o); } };
g.fetch = async (u) => { const p = String(u.url ?? u).split('?')[0]; if (!p.startsWith('/')) return nf(u); const f = PUB + p; if (!fs.existsSync(f)) return new Response('', { status: 404 }); const d = fs.readFileSync(f); fetched[p] = d.length; return new Response(d); };
g.requestAnimationFrame ??= (f) => setTimeout(() => f(performance.now()), 0);
export function makeCanvas(w, h) {
  const gl = createGL(w, h, { createWebGL2Context: true, preserveDrawingBuffer: true, antialias: false });
  const px = (s) => s instanceof Bmp ? s.data : s && s.getContext ? s.getContext('2d').getImageData(0, 0, s.width, s.height).data : null;
  const flip = (d, w, h) => { const o = new Uint8Array(d.length), r = w * 4; for (let y = 0; y < h; y++) o.set(d.subarray(y * r, y * r + r), (h - 1 - y) * r); return o; };
  const u8 = (d) => new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
  let fy = false; const ps = gl.pixelStorei.bind(gl); gl.pixelStorei = (p, v) => { if (p === 0x9240) { fy = !!v; return ps(p, false); } if (p === 0x9241 || p === 0x9243) return; ps(p, v); };
  const ti = gl.texImage2D.bind(gl), ts = gl.texSubImage2D.bind(gl);
  gl.texImage2D = (...a) => { if (a.length === 6) { const s = a[5], d = px(s); let q = u8(d); if (fy) q = flip(q, s.width, s.height); return ti(a[0], a[1], a[2], s.width, s.height, 0, a[3], a[4], q); } return ti(...a); };
  gl.texSubImage2D = (...a) => { if (a.length === 7) { const s = a[6], d = px(s); let q = u8(d); if (fy) q = flip(q, s.width, s.height); return ts(a[0], a[1], a[2], a[3], s.width, s.height, a[4], a[5], q); } if (a.length === 9 && a[8] && a[8].width) { const s = a[8]; let q = u8(px(s)); if (fy) q = flip(q, s.width, s.height); return ts(...a.slice(0, 8), q); } return ts(...a); };
  const ge = gl.getExtension.bind(gl); gl.getExtension = (n) => ge(n);
  g.WebGL2RenderingContext ??= gl.constructor;
  const attrs = { alpha: false, antialias: false, depth: false, stencil: false }; gl.getContextAttributes ??= () => attrs;
  const cv = { width: w, height: h, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl, clientWidth: w, clientHeight: h, setAttribute() {} };
  try { gl.canvas = cv; } catch {}
  return { cv, gl };
}
export const save = async (gl, w, h, file) => { const b = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); await sharp(b, { raw: { width: w, height: h, channels: 4 } }).flip().removeAlpha().jpeg({ quality: 90 }).toFile(file); };
