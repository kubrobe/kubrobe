/** Moves the world with the page: scroll to time, words, tap markers, drag to spin, and the pace of drawing. */
import * as THREE from 'three';
import { World, quality } from '@/world/world';
import { PLACES } from '@/world/places';
import { END, landAt, path } from '@/world/journey';
import { toXZ, type Land } from '@/world/atlas';
import { progress } from '@/world/load';
import { pins } from '@/data/journey';

const START = [69.186, 40.2175] as const;
/** Rough size of what each stage of loading fetches, for the bar only. */
const STAGE = { globe: 4.5e6, uz: 8.6e6, kr: 7e6 }, STAGE_PHONE = { globe: 1.8e6, uz: 4.6e6, kr: 4e6 };
/** Until a country has arrived the camera waits above it. */
const WAIT = { uz: 1.28, kr: 13.72 };
/** The stretch of the route high above both countries. */
const SPACE = [12.15, 13.6] as const;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;

/** Kilometres from the camera to Bekobod: along the ground, and up. */
function toBekobod(lon: number, lat: number, dist: number) {
  const a = Math.sin(((lat - START[1]) * RAD) / 2) ** 2 + Math.cos(lat * RAD) * Math.cos(START[1] * RAD) * Math.sin(((lon - START[0]) * RAD) / 2) ** 2;
  return Math.hypot(12742 * Math.asin(Math.sqrt(a)), dist > 40_000 ? dist / 1000 : 0);
}

export async function start() {
  const root = document.querySelector<HTMLElement>('[data-fl]');
  if (!root) return;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  let canvas = $<HTMLCanvasElement>('[data-fl-canvas]');
  const shade = $('[data-fl-shade]'), bar = $('[data-fl-bar]');
  const load = $('[data-fl-load]'), loadText = $('[data-fl-load-t]'), loadBar = $('[data-fl-load-b]');
  const km = document.querySelector<HTMLElement>('[data-km]');
  const narrow = matchMedia('(max-width: 59.99rem)');

  // ---- the page's length as time ----
  const stops = [...root.querySelectorAll<HTMLElement>('.fl-stop')].map((el) => {
    const [t0, t1] = el.dataset['t']!.split(' ').map(Number) as [number, number];
    return { el, t0, t1, top: 0, len: 1, stage: el.querySelector<HTMLElement>('[data-fl-stage]')!, prop: Boolean(el.querySelector('[data-fl-prop]')) };
  });
  let end = 1;
  const measure = () => {
    const off = scrollY;
    for (const s of stops) { const r = s.el.getBoundingClientRect(); s.top = r.top + off; s.len = r.height; }
    // the last stop is only finished when its bottom edge meets the bottom of the window
    const last = stops[stops.length - 1]!;
    end = last.top + last.len - innerHeight;
  };
  const span = (i: number) => (i === stops.length - 1 ? Math.max(1, end - stops[i]!.top) : stops[i]!.len);
  const timeAt = (y: number) => {
    let i = stops.length - 1;
    while (i > 0 && y < stops[i]!.top) i--;
    const s = stops[i]!;
    return s.t0 + clamp((y - s.top) / span(i), 0, 1) * (s.t1 - s.t0);
  };
  /** The scroll position where a stop's words are on screen. */
  const rest = (i: number, part = 0.4) => stops[i]!.top + span(i) * (i === 0 ? 0 : part);

  // ---- words ----
  let shown = -1;
  const words = (t: number) => {
    let i = stops.length - 1;
    while (i > 0 && t < stops[i]!.t0) i--;
    const s = stops[i]!, u = (t - s.t0) / (s.t1 - s.t0);
    const on = (i === 0 || u > 0.14) && (i === stops.length - 1 || u < (i === 0 ? 0.62 : 0.86)) ? i : -1;
    if (s.prop) s.stage.dataset['part'] = u < 0.46 ? 'words' : 'prop';
    if (on === shown) return;
    if (shown >= 0) delete stops[shown]!.stage.dataset['on'];
    shown = on;
    if (on >= 0) {
      stops[on]!.stage.dataset['on'] = '';
      const side = /fl-stop--(\w+)/.exec(stops[on]!.el.className)![1]!;
      if (on) shade.dataset['side'] = side; else delete shade.dataset['side'];
    } else delete shade.dataset['side'];
  };

  // ---- the world ----
  let q = quality(), run = 0;
  const phone = !q.fine;
  let world: World;
  const lost = (e: Event) => {
    e.preventDefault();
    // phones take the picture away from pages in the background: draw it again on return, as it was
    if (document.hidden) { run++; document.addEventListener('visibilitychange', () => again(Boolean(q.lite)), { once: true }); }
    else if (phone && !q.lite) again(true);
    else giveUp('memory');
  };
  const open3d = (lite: boolean) => { q = quality(lite); world = new World(canvas, q); canvas.addEventListener('webglcontextlost', lost); };
  let dead = false;
  /** Leaves the page as pictures and words. `why` is shown to the visitor (see Flight.astro). */
  function giveUp(why: 'start' | 'memory' | 'files') { dead = true; run++; const d = document.documentElement.dataset; delete d['flight']; d['still'] = why; }
  try { open3d(false); } catch { giveUp('start'); return; }

  let scale = 1, drawing = false;
  const size = () => { world.size(innerWidth, canvas.clientHeight || innerHeight, q.dpr * scale); measure(); stale = true; };
  let stale = true, cur = 0, vel = 0, dim = 0, jumping = false, before = 0, lastDraw = 0, begun = performance.now();
  const spin = { az: 0, el: 0 }, want = { az: 0, el: 0 };
  let drag: { id: number; x: number; y: number; az: number; el: number; moved: boolean } | null = null;

  const held = (t: number) => {
    // between the two countries only the globe is drawn, so neither has to be there
    if (!world.ready.uz && t > WAIT.uz && t < SPACE[0]) return phone && t > 7 ? SPACE[0] : WAIT.uz;
    if (!world.ready.kr && t > WAIT.kr) return WAIT.kr;
    return t;
  };

  // ---- markers ----
  const pinEls = pins.map((p) => ({ p, el: root.querySelector<HTMLButtonElement>(`[data-pin="${p.id}"]`)!, x: 0, y: 0 }));
  const card = $('[data-fl-card]'), cardH = card.querySelector<HTMLElement>('h2')!, note = $('[data-fl-note]'), link = $<HTMLAnchorElement>('[data-fl-link]');
  let open: (typeof pinEls)[number] | null = null;
  const close = (focus = false) => {
    if (!open) return;
    card.hidden = true; open.el.setAttribute('aria-expanded', 'false');
    if (focus && !open.el.hidden) open.el.focus({ preventScroll: true });
    open = null;
  };
  for (const e of pinEls) e.el.addEventListener('click', () => {
    if (open === e) { close(true); return; }
    close();
    open = e; e.el.setAttribute('aria-expanded', 'true');
    cardH.textContent = e.p.title; note.textContent = e.p.note;
    link.hidden = !e.p.link;
    if (e.p.link) { link.href = e.p.link.href; link.textContent = e.p.link.label; }
    card.hidden = false;
    const w = card.offsetWidth, h = card.offsetHeight;
    card.style.left = `${clamp(e.x + 30 + w > innerWidth - 16 ? e.x - w - 30 : e.x + 30, 16, innerWidth - w - 16)}px`;
    card.style.top = `${clamp(e.y - h / 2, 84, innerHeight - h - 24)}px`;
    cardH.focus({ preventScroll: true });
  });
  $('[data-fl-close]').addEventListener('click', () => close(true));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(true); });

  const at = new THREE.Vector3(), ground: Record<string, number> = {};
  const place = (t: number) => {
    const w = innerWidth, h = canvas.clientHeight;
    for (const e of pinEls) {
      const { p } = e;
      let ok = t > p.t[0] && t < p.t[1] && world.land === p.land && world.ready[p.land] && !dim;
      if (ok) {
        const [x, z] = toXZ(p.land, p.lon, p.lat);
        at.set(x, (ground[p.id] ??= world.heightAt(p.land, x, z)) + p.h, z).project(world.camera);
        e.x = (at.x * 0.5 + 0.5) * w; e.y = (0.5 - at.y * 0.5) * h;
        ok = at.z < 1 && e.x > 24 && e.x < w - 24 && e.y > 84 && e.y < h - 40;
        // never on top of the words
        if (ok && shown >= 0) for (const b of stops[shown]!.stage.children) {
          const r = (b as HTMLElement).getBoundingClientRect();
          if (getComputedStyle(b).visibility !== 'hidden' && e.x > r.left - 20 && e.x < r.right + 12 && e.y > r.top - 12 && e.y < r.bottom + 12) { ok = false; break; }
        }
      }
      if (ok) e.el.style.transform = `translate3d(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px,0)`;
      if (e.el.hidden === ok) { e.el.hidden = !ok; if (!ok && open === e) close(); }
    }
  };

  // ---- one frame ----
  let slow = 0, frames = 0, crawl = 0;
  const frame = (now: number) => {
    if (dead) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - before) / 1000), gap = now - before;
    before = now;
    if (document.hidden || !world.ready.globe) return;
    // nothing to draw once the footer covers the picture
    if (scrollY > end + innerHeight) return;
    const target = timeAt(scrollY), far = Math.abs(target - cur) > 3.2;
    if (far && !jumping) jumping = true;
    if (jumping) {
      // a long way: fade out, move, fade in
      dim = Math.min(1, dim + dt * 4.5);
      if (dim === 1) { cur = target; vel = 0; jumping = false; want.az = want.el = spin.az = spin.el = 0; }
    } else {
      dim = Math.max(0, dim - dt * 2.4);
      const s = 1 - Math.exp(-dt * 5.5);
      cur += (target - cur) * s; vel = (target - cur) * s;
      if (Math.abs(target - cur) < 0.0004) cur = target;
    }
    if (!drag && Math.abs(vel) > 0.0006) { const k = Math.exp(-dt * 2.2); want.az *= k; want.el *= k; }
    const sp = 1 - Math.exp(-dt * 9);
    spin.az += (want.az - spin.az) * sp; spin.el += (want.el - spin.el) * sp;
    // waiting above for a country: the picture hardly changes, so leave the time to the loading
    const above = phone && held(cur) !== cur;
    if (above && !dim && now - lastDraw < 160) return;
    const moving = target !== cur || dim > 0 || Math.abs(want.az - spin.az) + Math.abs(want.el - spin.el) > 0.02;
    // still pictures only need water, smoke and cloud to move: half the pace is plenty
    if (!moving && !stale && now - lastDraw < 32) return;
    lastDraw = now; stale = false;
    const t = held(cur);
    world.draw(path, t, landAt(t), (now - begun) / 1000, spin, dim);
    words(jumping ? -1 : cur);
    place(t);
    bar.style.transform = `scaleX(${(cur / END).toFixed(4)})`;
    if (km) { const p = path.at(t), n = Math.round(toBekobod(p.lon, p.lat, p.dist)); km.textContent = `${n.toLocaleString('en-US')} km`; }
    waiting(t !== cur);
    // far too heavy: do not wait for a second's worth of frames
    if (phone && moving && !above && gap > 90 && gap < 2000) { if (++crawl >= 5 && scale > 0.42) { scale = Math.max(0.42, scale * 0.7); world.size(innerWidth, canvas.clientHeight, q.dpr * scale); crawl = 0; } } else if (gap < 60) crawl = 0;
    // too heavy for this device: draw fewer pixels
    if (moving && !above && gap < 250) {
      frames++; if (gap > 27) slow++;
      if (frames >= 45) { if (slow > 24 && scale > 0.5) { scale *= 0.82; world.size(innerWidth, canvas.clientHeight, q.dpr * scale); } frames = slow = 0; }
    }
  };

  // ---- loading ----
  let stage: keyof typeof STAGE = 'globe', from = 0;
  const waiting = (w: boolean) => {
    if (load.hidden === !w) return;
    load.hidden = !w;
  };
  const say = () => { loadText.textContent = stage === 'globe' ? 'Loading the Earth' : stage === 'uz' ? 'Building Bekobod and Tashkent' : 'Building Suwon and Seoul'; };
  progress.on = () => { loadBar.style.transform = `scaleX(${clamp((progress.bytes - from) / (phone ? STAGE_PHONE : STAGE)[stage], 0.03, 0.96)})`; };

  addEventListener('scroll', () => { close(); if (!world.ready.globe) words(timeAt(scrollY)); }, { passive: true });
  addEventListener('resize', size);
  narrow.addEventListener('change', size);
  measure();
  cur = timeAt(scrollY);
  words(cur);
  say(); waiting(true);

  // Tab can reach words that are not on screen yet: go to them.
  root.addEventListener('focusin', (e) => {
    const i = stops.findIndex((s) => s.stage.contains(e.target as Node));
    if (i < 0 || i === shown) return;
    scrollTo(0, rest(i, (e.target as Element).closest('[data-fl-prop]') && narrow.matches ? 0.65 : 0.35));
  });
  // Links to a stop land where its words are, not at its edge.
  const go = (hash: string) => {
    const i = stops.findIndex((s) => `#${s.el.id}` === hash);
    if (i < 0) return false;
    scrollTo({ top: rest(i), behavior: Math.abs(timeAt(rest(i)) - cur) > 3.2 ? 'instant' : 'smooth' });
    return true;
  };
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
    if (a && a.pathname === location.pathname && a.hash && go(a.hash)) { e.preventDefault(); history.replaceState(null, '', a.hash); }
  });
  addEventListener('hashchange', () => go(location.hash));
  if (location.hash) requestAnimationFrame(() => go(location.hash));

  // ---- drag to spin ----
  root.addEventListener('pointerdown', (e) => {
    if (e.button || !(e.target as Element).matches('.fl-stop, .fl-stage, .fl-words, canvas')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, az: want.az, el: want.el, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) { drag.moved = true; close(); root.dataset['drag'] = ''; }
    const high = world.altitude > 60_000;
    want.az = drag.az - (dx / innerWidth) * (high ? 60 : 190);
    want.el = clamp(drag.el + (e.pointerType === 'mouse' ? (dy / innerHeight) * 50 : 0), -14, 40);
  });
  const drop = (e: PointerEvent) => { if (drag?.id === e.pointerId) { drag = null; delete root.dataset['drag']; } };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

  /** Phones: fetch Korea's files ahead of time, so they are at hand when Uzbekistan has been put away. */
  const ahead = async (mine: number) => {
    while (mine === run && cur < 8) await pause(400);
    for (const f of world.files('kr')) { if (mine !== run || cur > SPACE[0]) return; try { await (await fetch(f)).arrayBuffer(); } catch { return; } }
  };
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const fetchLand = async (land: Land) => { stage = land; from = progress.bytes; say(); await world.loadLand(land, PLACES[land]); stale = true; };
  const fly = async () => {
    const mine = ++run;
    try {
      stage = 'globe'; from = progress.bytes; say(); waiting(true);
      size();
      await world.loadGlobe();
      if (mine !== run) return;
      root.dataset['live'] = '';
      begun = performance.now();
      if (!drawing) { drawing = true; requestAnimationFrame(frame); }
      if (phone) {
        void ahead(mine);
        // one country at a time: a phone does not have the memory for two
        while (mine === run) {
          // changed over on the way across, where only the globe is drawn
          const land: Land = cur < (world.ready.kr ? 12.45 : 12.55) ? 'uz' : 'kr';
          if (!world.ready[land]) { world.leave(land === 'uz' ? 'kr' : 'uz'); await fetchLand(land); }
          await pause(250);
        }
        return;
      }
      const order: Land[] = cur > 12.9 ? ['kr', 'uz'] : ['uz', 'kr'];
      for (const land of order) {
        // Korea is several megabytes: fetch it once the visitor has travelled as far as Tashkent.
        while (land === 'kr' && Math.max(cur, timeAt(scrollY)) < 5) await pause(400);
        await fetchLand(land);
      }
    } catch (err) {
      if (mine !== run) return;
      console.error(err);
      if (phone && !q.lite) again(true); else giveUp('files');
    }
  };
  /** Starts over on a fresh canvas; `lite` with a lighter world, when the phone ran out of memory. */
  function again(lite: boolean) {
    run++;
    delete root!.dataset['live'];
    const fresh = canvas.cloneNode() as HTMLCanvasElement;
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.replaceWith(fresh); canvas = fresh;
    try { open3d(lite); } catch { giveUp('start'); return; }
    scale = 1;
    void fly();
  }
  await fly();
}
