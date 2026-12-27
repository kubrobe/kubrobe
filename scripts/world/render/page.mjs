// runs the page's own script (isles.ts) on the built page: opens islands by tapping, visits spots, drags, pinches, loses the picture once, goes back
import './env.mjs';
import { makeCanvas, save, fetched } from './shim.mjs';
import { build } from 'esbuild'; import fs from 'node:fs'; import { JSDOM } from 'jsdom';
const SITE = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''), PHONE = process.env.WIDE ? false : true, [W, H] = PHONE ? [412, 830] : [1280, 720], out = 'out/' + (process.env.RUN ?? 'x'); fs.mkdirSync(out, { recursive: true });
const dom = new JSDOM(fs.readFileSync(SITE + '/dist/index.html', 'utf8'), { url: 'https://x.test/' + (process.env.HASH ?? ''), pretendToBeVisual: true }), w = dom.window, d = w.document; const g = globalThis;
const oldDoc = g.document; d.createElement = ((ce) => (t) => t === 'canvas' ? oldDoc.createElement('canvas') : ce(t))(d.createElement.bind(d));
if (process.env.STILL) d.documentElement.dataset.still = '';
g.document = d; Object.defineProperty(g, 'devicePixelRatio', { value: +(process.env.DPR ?? 1), configurable: true }); g.innerWidth = W; g.innerHeight = H; g.location = w.location; g.history = w.history; g.getComputedStyle = w.getComputedStyle.bind(w);
g.matchMedia = (q) => ({ matches: PHONE && /coarse|max-width/.test(q), addEventListener() {} });
g.cancelAnimationFrame ??= clearTimeout; g.window ??= g; const L = {}; g.addEventListener = (t, f) => { (L[t] ??= []).push(f); w.addEventListener(t, f); };
// jsdom has no layout: the same numbers as the style sheet
for (const li of d.querySelectorAll('[data-island]')) { const v = (n) => +new RegExp(`--${n}: *([\\d.]+)`).exec(li.getAttribute('style'))[1], film = li.querySelector('[data-film]'); film.getBoundingClientRect = () => {
  const ww = (PHONE ? v('pw') : v('ww')) / 100 * W, hh = ww * 0.64, sea = Math.max(H, 0.56 * W), sy = PHONE ? Math.max(0, v('py') / 100 * W - H * 0.45) : 0; let cx = PHONE ? v('px') / 100 * W : v('wx') / 100 * W, cy = PHONE ? v('py') / 100 * W - sy : v('wy') / 100 * sea, k = 1; const st = li.style, p = (n) => parseFloat(st.getPropertyValue(n)); if ('up' in li.dataset) { cx += p('--dx'); cy += p('--dy'); k = p('--k'); }
  return { left: cx - ww * k / 2, top: cy - hh * k / 2, width: ww * k, height: hh * k, right: cx + ww * k / 2, bottom: cy + hh * k / 2 }; }; }
for (const b of d.querySelectorAll('[data-spot]')) Object.defineProperty(b, 'offsetWidth', { get: () => 26 + b.textContent.length * 7.6 });
d.querySelector('[data-sheet]').getBoundingClientRect = () => PHONE ? { right: W } : { right: 480 };
let cur = null, n = 0; const setup = (c) => { const ls = {}; let m = null; c.getContext = () => (m ??= (() => { const q = makeCanvas(W, H); cur = { c, gl: q.gl, ls }; n++; return q; })()).gl; Object.defineProperty(c, 'clientHeight', { value: H, configurable: true }); const ae = c.addEventListener.bind(c); c.addEventListener = (t, f) => { (ls[t] ??= []).push(f); ae(t, f); }; c.setPointerCapture = () => {}; c.cloneNode = () => { const k = d.createElementNS('http://www.w3.org/1999/xhtml', 'canvas'); k.setAttribute('data-map-canvas', ''); setup(k); return k; }; };
setup(d.querySelector('[data-map-canvas]'));
const f = `${import.meta.dirname}/.p-${process.pid}.mjs`;
await build({ entryPoints: [SITE + '/src/scripts/isles.ts'], bundle: true, format: 'esm', platform: 'browser', outfile: f, alias: { '@': SITE + '/src', 'three/addons': SITE + '/node_modules/three/examples/jsm', three: SITE + '/node_modules/three/build/three.module.js' }, nodePaths: [SITE + '/node_modules'], logLevel: 'error' });
let src = fs.readFileSync(f, 'utf8');src = src.replace("< 320 &&", "< 5000 &&"); if (process.env.STEP) { const o = src; src = src.replace(/Math\.min\([\d.]+, gap\d* \/ (1e3|1000)\)/, process.env.STEP); if (o === src) throw new Error('step'); }; if (!process.env.LOWER) src = src.replace(/const lower = \(by, least\) => \{/, '$& return;'); fs.writeFileSync(f, src);
const m = await import(f); fs.unlinkSync(f); process.on('unhandledRejection', (e) => { console.log('REJECT', e?.stack ?? e); });
const T = Date.now(), root = d.querySelector('[data-isl]'), map = d.querySelector('[data-map]'), load = d.querySelector('[data-map-load]'), $ = (s) => d.querySelector(s);
const pins = () => [...d.querySelectorAll('[data-spot]')].filter((b) => !b.hidden).map((b) => b.textContent.trim() + ' ' + (/translate3d\((-?\d+)[^,]*,(-?\d+)/.exec(b.style.transform) ?? []).slice(1).join(','));
const say = (x) => console.log(((Date.now() - T) / 1000).toFixed(1).padStart(5), x, '| map', map.hidden ? 'closed' : 'live' in map.dataset ? 'live' : 'still' in map.dataset ? 'picture ' + map.dataset.still : 'waiting', '| loading', load.hidden ? '-' : $('[data-map-bar]').style.transform, '| card', $('[data-sheet]').hidden ? '-' : $('[data-sheet-body] h2')?.textContent.trim(), '| at', w.location.hash, '| pins', pins().join(' / ') || '-', '| canvases', n, '| focus', d.activeElement?.textContent.trim().slice(0, 20), '| panels', $('[data-panels]').children.length, '| MB', (Object.values(fetched).reduce((a, b) => a + b, 0) / 1e6).toFixed(1));
const sleep = (t) => new Promise((r) => setTimeout(r, t)), idle = async (max = 40000) => { const t = Date.now(); await sleep(750); while (!map.hidden && !('live' in map.dataset) && !('still' in map.dataset) && Date.now() - t < max) await sleep(100); };
let shot = 0; const pic = async (name) => { if (!cur) return; cur.gl.finish(); await save(cur.gl, cur.c.width, cur.c.height, `${out}/${String(++shot).padStart(2, '0')}-${name}.jpg`); };
const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
const ptr = (t, id, x, y, o = {}) => { const e = new w.MouseEvent(t, { bubbles: true, clientX: x, clientY: y, ...o }); Object.defineProperty(e, 'pointerId', { value: id }); d.querySelector('[data-map-canvas]').dispatchEvent(e); };
w.HTMLElement.prototype.scrollIntoView = () => {}; w.HTMLMediaElement.prototype.load = () => {}; w.HTMLMediaElement.prototype.pause = () => {}; w.HTMLMediaElement.prototype.play = function () { setTimeout(() => this.dispatchEvent(new w.Event('ended')), 1500); return Promise.resolve(); };
m.start(root); say('start');
for (const a of (process.argv[2] ?? 'open:bekobod').split(',')) { const [c, v, t2] = a.split(':');
  if (c === 'open') { root.dispatchEvent(new w.CustomEvent('isle', { detail: v })); await idle(); }
  else if (c === 'wait') await sleep(+v * 1000);
  else if (c === 'pic') await pic(v);
  else if (c === 'spot') click(d.querySelector(`[data-chip="${v}"]`));
  else if (c === 'pin') click(d.querySelector(`[data-spot="${v}"]`));
  else if (c === 'hour') { const r = $('[data-hour]'); r.value = v; r.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(500); console.log('told', $('[data-hour-text]').textContent); }
  else if (c === 'walk') { click($('[data-walk]')); await sleep(+(v ?? 4) * 1000); console.log('walking', 'walk' in map.dataset); }
  else if (c === 'push') { const k = $('[data-stick]'), [x, y] = v.split('.').map(Number), pe = (t) => { const e = new w.MouseEvent(t, { bubbles: true, cancelable: true, clientX: 90 + x, clientY: 740 + y }); Object.defineProperty(e, 'pointerId', { value: 7 }); k.dispatchEvent(e); }; k.setPointerCapture = () => {}; k.getBoundingClientRect = () => ({ left: 28, top: 678, width: 124, height: 124 }); pe('pointerdown'); await sleep(+(t2 ?? 2) * 1000); pe('pointerup'); await sleep(200); }
  else if (c === 'tap') { const [x, y] = v.split('.').map(Number); ptr('pointerdown', 1, W * x / 100, H * y / 100); await sleep(30); ptr('pointerup', 1, W * x / 100, H * y / 100); await sleep(+(t2 ?? 3) * 1000); }
  else if (c === 'key') { const e = new w.KeyboardEvent('keydown', { code: v, key: v, bubbles: true, cancelable: true }); d.querySelector('[data-map-canvas]').dispatchEvent(e); await sleep(+(t2 ?? 1) * 1000); g.dispatchEvent?.(new Event('blur')); (L.keyup ?? []).forEach((q) => q({ code: v, key: v })); await sleep(200); }
  else if (c === 'fly') { click($('[data-fly]')); const b = $(`[data-way="${v}"]`); if (!b) console.log('NO WAY'); else click(b); await sleep(+(t2 ?? 1) * 1000); }
  else if (c === 'race') { click($('[data-race-go]')); await sleep(+(v ?? 4) * 1000); console.log('race', 'race' in map.dataset, $('[data-race-clock]').textContent, $('[data-race-count]').textContent); }
  else if (c === 'again') { click($('[data-race-again]')); await sleep(500); }
  else if (c === 'sky') { click($('[data-sky]')); console.log('sky', $('[data-sky]').textContent); }
  else if (c === 'skip') { click($('[data-hurry]')); await sleep(500); }
  else if (c === 'state') console.log('state', JSON.stringify({ ...map.dataset }), 'title', $('[data-map-title]').textContent, 'hash', w.location.hash, 'race', $('[data-race-clock]').textContent, $('[data-race-count]').textContent, $('[data-race-big]').textContent, 'arrow', !$('[data-race-arrow]').hidden, 'end', !$('[data-race-end]').hidden, $('[data-race-told]').textContent, 'cross', !$('[data-cross]').hidden, $('[data-cross-veil]').style.opacity)
  else if (c === 'up') { click($('[data-walk-end]')); await sleep(2500); }
  else if (c === 'fold') click($('[data-sheet-close]'));
  else if (c === 'back') { click($('[data-map-close]')); await sleep(1600); }
  else if (c === 'esc') { const e = new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }); d.body.dispatchEvent(e); await sleep(300); }
  else if (c === 'link') { const k = d.createElement('a'); k.href = '/#' + v; root.append(k); click(k); k.remove(); await idle(); }
  else if (c === 'lose') { cur.ls.webglcontextlost.forEach((q) => q({ preventDefault() {} })); await idle(); }
  else if (c === 'drag') { const [x, y] = v.split('.').map(Number); ptr('pointerdown', 1, W / 2, H / 2); for (let i = 1; i <= 8; i++) { await sleep(20); ptr('pointermove', 1, W / 2 + x * i / 8, H / 2 + y * i / 8); } await sleep(150); ptr('pointerup', 1, W / 2 + x, H / 2 + y); await sleep(600); }
  else if (c === 'pinch') { ptr('pointerdown', 1, W / 2 - 60, H / 2); ptr('pointerdown', 2, W / 2 + 60, H / 2); for (let i = 1; i <= 8; i++) { await sleep(20); const r = 60 * (1 + (+v - 1) * i / 8), an = (+(t2 ?? 0)) * Math.PI / 180 * i / 8; ptr('pointermove', 1, W / 2 - r * Math.cos(an), H / 2 - r * Math.sin(an)); ptr('pointermove', 2, W / 2 + r * Math.cos(an), H / 2 + r * Math.sin(an)); } await sleep(150); ptr('pointerup', 1, 0, 0); ptr('pointerup', 2, 0, 0); await sleep(600); }
  say(a); }
process.exit(0);
