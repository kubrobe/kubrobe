/**
 * The home page's islands. Each floats as a short film; opening one brings its land up from the dark until it is a whole map:
 * drag to move, pinch or wheel to come closer, two fingers or the right button to turn. A slider moves the sun, and Walk goes down to the street.
 * A plane flies from one island to the next, a drone races through rings, and it can rain or snow.
 */
import { tr } from '@/i18n/client';
import * as THREE from 'three';
import { World, quality } from '@/world/world';
import { PLACES } from '@/world/places';
import { K, ORIGIN, type Land } from '@/world/atlas';
import { hourOf } from '@/world/moods';
import { progress } from '@/world/load';
import { Walk } from './walk';
import { Race, Trip, type Shot } from './air';
import { islands, type Island, type Spot, type View } from '@/data/islands';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), RAD = Math.PI / 180, FOV = 34;
const ease = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
/** Rough size of what a country fetches, for the bar only. */
const SIZE = { wide: { uz: 11e6, kr: 10e6 }, phone: { uz: 6.2e6, kr: 5.6e6 } };
const EYES = 1.7;
interface Cam { x: number; z: number; h: number; dist: number; az: number; el: number; oy: number; ox: number; fov: number }

export function start(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!, page = document.documentElement;
  const map = $('[data-map]'), title = $('[data-map-title]'), sub = $('[data-map-sub]'), load = $('[data-map-load]'), bar = $('[data-map-bar]'), why = $('[data-map-why]');
  const sheet = $('[data-sheet]'), body = $('[data-sheet-body]'), panels = $('[data-panels]'), chips = $('[data-chips]'), hint = $('[data-map-hint]');
  let canvas = $<HTMLCanvasElement>('[data-map-canvas]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 59.99rem)');
  const cards = new Map(islands.map((i) => [i.id, $(`[data-island="${i.id}"]`)]));

  // ---- the world, made on the first opening ----
  let world: World | undefined, q = quality(), scale = 1, run = 0;
  const phone = !q.fine, sizes = SIZE[phone ? 'phone' : 'wide'];
  const lost = (e: Event) => {
    e.preventDefault(); run++; world = undefined;
    if (document.hidden) document.addEventListener('visibilitychange', () => { if (now) void raise(now); }, { once: true });
    else if (!q.lite) { q = quality(true); if (now) void raise(now); }
    else still('memory');
  };
  const make = () => {
    if (world) return world;
    const fresh = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(fresh); canvas = fresh;
    world = new World(canvas, q); scale = 1;
    canvas.addEventListener('webglcontextlost', lost);
    return world;
  };
  const size = () => { if (world && now) { world.size(innerWidth, innerHeight, q.dpr * scale); stale = true; } };

  // ---- the camera ----
  let now: Island | null = null, spot: Spot | null = null, live = false, stale = true, touched = false;
  const cam: Cam = { x: 0, z: 0, h: 0, dist: 1, az: 0, el: 30, ox: 0, oy: 0, fov: FOV }, push = { x: 0, z: 0, az: 0, el: 0, zoom: 0 };
  const from = (v: View): Cam => ({ x: v.at[0], z: v.at[1], h: v.h, dist: v.dist * (innerWidth < innerHeight ? 1.28 : 1), az: v.az, el: v.el, fov: FOV, ...slide() });
  /** Leaves room for the words: below on phones, on the left on wide screens. */
  const slide = () => (sheet.hidden ? { ox: 0, oy: 0 } : narrow.matches ? { ox: 0, oy: 0.42 } : { ox: 0.26, oy: 0 });
  let fly: { a: Cam; b: Cam; t: number; time: number; up: number; steep?: 1 | -1; edge?: [number, number]; done?: () => void } | null = null;
  const go = (b: Cam, time?: number, edge?: [number, number], done?: () => void) => {
    const a = { ...cam }, far = Math.hypot(b.x - a.x, b.z - a.z);
    b.az = a.az + ((((b.az - a.az) % 360) + 540) % 360) - 180;
    push.x = push.z = push.az = push.el = push.zoom = 0;
    fly = { a, b, t: 0, time: calm.matches ? 0.01 : time ?? clamp(1.1 + Math.log10(1 + far / 60) * 1.1, 1.1, 4), up: Math.max(0, Math.log((far * 0.9) / Math.max(a.dist, b.dist) || 1)), ...(edge && { edge }), ...(done && { done }) };
  };
  /** The place on the map a card on the home page shows, at the size it has on screen. */
  const asCard = (i: Island): Cam => {
    const r = cards.get(i.id)!.querySelector('[data-film]')!.getBoundingClientRect(); // the film is the full width of a square picture seen through 30 degrees
    return { x: i.home.at[0], z: i.home.at[1], h: i.home.h, dist: (i.home.dist * Math.tan(15 * RAD) * innerHeight) / (r.width * Math.tan((FOV / 2) * RAD)), az: i.home.az, el: i.home.el, ox: ((r.left + r.width / 2) * 2) / innerWidth - 1, oy: 1 - ((r.top + r.height / 2 - r.width * 0.01) * 2) / innerHeight, fov: FOV };
  };

  // ---- markers ----
  const pins = new Map(islands.flatMap((i) => i.spots.map((s) => [s.id, $<HTMLButtonElement>(`[data-spot="${s.id}"]`)] as const))), wide = new Map<string, number>(), ground: Record<string, number> = {}, at = new THREE.Vector3();
  const place = () => {
    const taken: [number, number, number, number][] = [];
    for (const i of islands) for (const s of i.spots) {
      const el = pins.get(s.id)!;
      let ok = i === now && live && !walk && !trip && !race && (!fly || !fly.edge) && world!.ready[i.land];
      if (ok) {
        at.set(s.at[0], (ground[s.id] ??= world!.heightAt(i.land, s.at[0], s.at[1])) + s.pin, s.at[1]).project(world!.camera);
        const x = (at.x * 0.5 + 0.5) * innerWidth, y = (0.5 - at.y * 0.5) * innerHeight, floor = sheet.hidden || !narrow.matches ? innerHeight - (narrow.matches ? 250 : 210) : innerHeight * 0.46;
        let w = wide.get(s.id); if (!w) { el.hidden = false; w = el.offsetWidth; if (w) wide.set(s.id, w); }
        const box: [number, number, number, number] = [x - w / 2, y - 62, x + w / 2, y];
        ok = at.z < 1 && x > 8 && x < innerWidth - 8 && y > 124 && y < floor && (sheet.hidden || narrow.matches || x - w / 2 > sheet.getBoundingClientRect().right + 8) && !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
        if (ok) { taken.push(box); el.style.transform = `translate3d(${clamp(x, w / 2 + 8, innerWidth - w / 2 - 8).toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`; }
      }
      if (el.hidden === ok) el.hidden = !ok;
    }
  };

  // ---- one frame ----
  let before = 0, last = 0, begun = performance.now(), frames = 0, slow = 0, crawl = 0, ticking = false;
  const frame = (t: number) => {
    if (!now || !live || !world) { ticking = false; return; }
    requestAnimationFrame(frame);
    const gap = t - before, dt = Math.min(0.09, gap / 1000); before = t;
    if (document.hidden) return;
    let moving = Boolean(fly || trip || race); if (sky(dt)) moving = true;
    if (fly) {
      const f = fly; f.t = Math.min(1, f.t + dt / f.time);
      const u = ease(f.t), m = (a: number, b: number) => a + (b - a) * u;
      cam.x = m(f.a.x, f.b.x); cam.z = m(f.a.z, f.b.z); cam.h = m(f.a.h, f.b.h); cam.az = m(f.a.az, f.b.az); cam.ox = m(f.a.ox, f.b.ox); cam.oy = m(f.a.oy, f.b.oy); cam.fov = m(f.a.fov, f.b.fov);
      const arc = Math.sin(Math.PI * u) * f.up; cam.dist = Math.exp(m(Math.log(f.a.dist), Math.log(f.b.dist)) + arc); cam.el = m(f.a.el, f.b.el) + arc * 9; if (f.steep) cam.el = f.a.el + (f.b.el - f.a.el) * (f.steep > 0 ? u ** 5 : 1 - (1 - u) ** 5); // down to the street from above, not through the houses
      if (f.edge) {
        // the land grows outwards while the camera comes down to it; the sky comes last
        const e = f.edge[0] + (f.edge[1] - f.edge[0]) * f.t, r = now.r * Math.pow(60, ease(clamp(e, 0, 1)));
        world.edge(now.home.at[0], now.home.at[1], e >= 1 ? 0 : r, 0.14 + 0.36 * clamp(e * 2, 0, 1)); world.show = ease(clamp((e - 0.3) / 0.6, 0, 1));
      }
      if (f.t >= 1) { fly = null; f.done?.(); }
    } else {
      const k = Math.exp(-dt * 4.5);
      if (Math.abs(push.x) + Math.abs(push.z) > cam.dist * 0.002 || Math.abs(push.az) + Math.abs(push.el) > 0.3 || Math.abs(push.zoom) > 0.004) {
        moving = true; cam.x += push.x * dt; cam.z += push.z * dt; cam.az += push.az * dt; cam.el += push.el * dt; cam.dist *= Math.exp(push.zoom * dt);
        push.x *= k; push.z *= k; push.az *= k; push.el *= k; push.zoom *= k; keep();
      } else if (!walk && !touched && !calm.matches && !trip && !race && !fingers.size && performance.now() - begun < 16_000) { cam.az += dt * 1.6; moving = true; } // a slow turn until a hand takes over
    }
    const w = walk && !fly ? walk : null;
    if (w) { w.step(dt, inside); if (w.going) moving = true; }
    if (!moving && !stale && !fingers.size && t - last < 40) return;
    last = t; stale = false;
    const shot = trip ? trip.step(dt) : race ? race.step(dt) : null; if (trip) { veil(trip.fog); if (air) setHour(((air.from + air.by * trip.part) % 24 + 24) % 24); }
    const land = now.land, z0 = cam.z, lat = ORIGIN[land][1] - z0 / K;
    world.light.hour(hour); world.walker(land, race ? { x: race.x, z: race.z, r: 150 } : walk && { x: walk.x, z: walk.z, r: 120 });
    // the sky's own light and the shadows follow the hour in small steps, a few times a second
    const shut = Math.round(world.light.cover * 4), wish = hour === hourOf(now.mood) && !shut ? now.mood : `h${Math.round(hour * 8)}w${shut}`; if (wish !== lit && (t - litAt > 140 || !lit)) { lit = wish; litAt = t; } if (wish !== lit) stale = true;
    if (shot) world.look(land, shot.eye, shot.at, shot.roll, shot.fov, shot.dist, (t - begun) / 1000, lit);
    else if (w) world.stand(land, w.x, w.y, w.z, w.way, w.up, lens(), (t - begun) / 1000, lit);
    else world.shoot({ lon: ORIGIN[land][0] + cam.x / (K * Math.cos(lat * RAD)), lat, h: cam.h, dist: cam.dist, az: cam.az, el: cam.el, ox: cam.ox, oy: cam.oy, fov: cam.fov, free: true, low: cam.fov > FOV + 1 ? 1.2 : 3 }, land, (t - begun) / 1000, { az: 0, el: 0 }, 0, lit);
    place(); if (race) score(dt);
    if (trip?.done) { const f = air?.done; f?.(); }
    // too heavy for this device: draw fewer pixels
    const lower = (by: number, least: number) => { if (scale > least) { scale = Math.max(least, scale * by); world!.size(innerWidth, innerHeight, q.dpr * scale); } };
    if (gap > 90 && gap < 2000) { if (++crawl >= 5) { lower(0.7, 0.42); crawl = 0; } } else if (gap < 60) crawl = 0;
    if (moving && gap < 250) { frames++; if (gap > 27) slow++; if (frames >= 45) { if (slow > 24) lower(0.82, 0.5); frames = slow = 0; } }
  };
  const tick = () => { if (!ticking) { ticking = true; before = performance.now(); requestAnimationFrame(frame); } };

  // ---- the hour ----
  let hour = 12.5, lit = '', litAt = 0;
  const clock = $<HTMLInputElement>('[data-hour]'), told = $('[data-hour-text]');
  const setHour = (h: number) => { hour = h; clock.value = String(h); const m = Math.round(h * 60) % 1440, s = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; told.textContent = s; clock.setAttribute('aria-valuetext', s); stale = true; };
  clock.addEventListener('input', () => { touched = true; setHour(+clock.value); });

  // ---- on foot ----
  let walk: Walk | null = null, soon: (() => void) | null = null; const keys = new Set<string>();
  const lens = () => (innerWidth < innerHeight ? 66 : 54);
  /** How far one may walk from what was built. */
  const inside = (x: number, z: number) => now!.spots.some((s) => Math.hypot(x - s.at[0], z - s.at[1]) < 460) || Math.hypot(x - now!.home.at[0], z - now!.home.at[1]) < 460;
  const down = () => {
    if (!now || !live || !world || walk || trip || race || going) return;
    if (fly?.edge) { soon = down; return; } // the land is still rising: go down as soon as it is there
    fold(); const w = new Walk(world, now.land, calm.matches), first = now.walk, close = first && Math.hypot(cam.x - first.at[0], cam.z - first.at[1]) < now.r, here = close ? first.at : inside(cam.x, cam.z) ? [cam.x, cam.z] as const : now.open.at;
    if (!w.find(here[0], here[1], close)) return;
    walk = w; touched = true; map.dataset['walk'] = ''; w.way = close ? first.way : w.open(((180 + cam.az) % 360 + 360) % 360);
    const a = w.way * RAD; // the camera lands with its eye where the walker stands, looking at a point a few steps on
    const x = w.x + Math.sin(a) * 6, z = w.z - Math.cos(a) * 6;
    go({ x, z, h: w.y - world.heightAt(now.land, x, z), dist: 6, az: w.way + 180, el: 0, ox: 0, oy: 0, fov: lens() }, 2.8, undefined, () => { stale = true; if (close) w.spin.up = first.up * 5; }); fly!.up = 0; fly!.steep = 1;
    canvas.focus({ preventScroll: true });
  };
  const rise = () => {
    const w = walk; if (!w) return; walk = null; keys.clear(); delete map.dataset['walk'];
    if (!live || !now) return;
    const a = w.way * RAD; Object.assign(cam, { x: w.x + Math.sin(a) * 6, z: w.z - Math.cos(a) * 6, h: EYES, dist: 6, az: w.way + 180, el: 0, ox: 0, oy: 0, fov: lens() });
    go({ x: w.x, z: w.z, h: 2, dist: 190 * (innerWidth < innerHeight ? 1.28 : 1), az: w.way + 180, el: 36, fov: FOV, ...slide() }, 1.8); fly!.up = 0; fly!.steep = -1;
  };
  $('[data-walk]').addEventListener('click', down); $('[data-walk-end]').addEventListener('click', () => { if (race) { land(); return; } rise(); $<HTMLElement>('[data-walk]').focus({ preventScroll: true }); });
  const stick = $('[data-stick]'), knob = $('[data-knob]'); let thumb = -1;
  const lead = (e: PointerEvent) => { const r = stick.getBoundingClientRect(), q = r.width * 0.36; let x = (e.clientX - r.left - r.width / 2) / q, y = (e.clientY - r.top - r.height / 2) / q; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob.style.transform = `translate(${(x * q).toFixed(1)}px,${(y * q).toFixed(1)}px)`; aimBy(x, -y); if (walk) walk.run = l > 1.25; };
  stick.addEventListener('pointerdown', (e) => { if (thumb >= 0) return; thumb = e.pointerId; stick.setPointerCapture(thumb); e.preventDefault(); lead(e); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === thumb) lead(e); });
  const loose = (e: PointerEvent) => { if (e.pointerId !== thumb) return; thumb = -1; knob.style.transform = ''; aimBy(0, 0); if (walk) walk.run = false; };
  stick.addEventListener('pointerup', loose); stick.addEventListener('pointercancel', loose);
  const WASD: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
  const steer = () => { if (!walk && !race) return; let x = 0, y = 0; for (const k of keys) { const d = WASD[k] ?? (race && TURN[k]); if (d) { x += d[0]; y += d[1]; } } const l = Math.hypot(x, y) || 1; aimBy(x / l, y / l); };
  const TURN: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  addEventListener('keydown', (e) => {
    if (race && (e.target === canvas || e.target === document.body)) { race.boost = e.shiftKey || e.code === 'Space'; if (WASD[e.code] || TURN[e.code]) { e.preventDefault(); keys.add(e.code); steer(); } else if (e.code === 'Space') e.preventDefault(); return; }
    if (!walk || (e.target !== canvas && e.target !== document.body)) return; walk.run = e.shiftKey;
    if (WASD[e.code]) { e.preventDefault(); keys.add(e.code); steer(); } else if (e.code === 'ArrowLeft' || e.code === 'KeyQ') { e.preventDefault(); walk.spin.way = -110; } else if (e.code === 'ArrowRight' || e.code === 'KeyE') { e.preventDefault(); walk.spin.way = 110; }
  });
  addEventListener('keyup', (e) => { if (keys.delete(e.code)) steer(); if (walk && e.key === 'Shift') walk.run = false; if (race && (e.key === 'Shift' || e.code === 'Space')) race.boost = false; }); addEventListener('blur', () => { keys.clear(); steer(); });

  // ---- through the air ----
  let trip: Trip | null = null, race: Race | null = null;
  /** The hour during a flight, and what comes when it has arrived. */
  let air: { from: number; by: number; done: () => void } | null = null;
  /** What the thumb or the keys ask of whoever is moving. */
  const aimBy = (x: number, y: number) => { const p = walk?.push ?? race?.push; if (p) { p.x = x; p.y = y; } };
  const cross = $('[data-cross]'), white = $('[data-cross-veil]'), film = $<HTMLVideoElement>('[data-cross-film]'), wayTo = $('[data-ways]'), saying = $('[data-map-load] span'), usual = saying.textContent;
  const veil = (k: number) => { white.style.opacity = k.toFixed(3); };
  const shotOf = (c: Cam): Shot => {
    const g = world!.heightAt(now!.land, c.x, c.z), a = c.az * RAD, e = Math.min(c.el, 89.4) * RAD, at = new THREE.Vector3(c.x, g + c.h, c.z);
    return { at, eye: new THREE.Vector3(c.x + c.dist * Math.sin(a) * Math.cos(e), at.y + c.dist * Math.sin(e), c.z - c.dist * Math.cos(a) * Math.cos(e)), roll: 0, fov: c.fov, dist: c.dist };
  };
  const grounded = () => Boolean(now && live && world && !walk && !race && !trip && !going && !fly?.edge);
  const calmDown = () => { trip?.end(); trip = null; air = null; race?.end(); race = null; crossed?.(); crossed = null; cross.hidden = true; veil(0); film.pause(); saying.textContent = usual; keys.clear(); delete map.dataset['trip']; delete map.dataset['race']; };
  /** On the ground at the other end: the same page, about another place. */
  const arrive = (i: Island) => {
    trip?.end(); trip = null; air = null; veil(0); cross.hidden = true; delete map.dataset['trip']; if (now !== i) dress(i);
    fly = null; Object.assign(cam, from(i.open)); push.x = push.z = push.az = push.el = push.zoom = 0; setHour(hourOf(i.mood)); begun = performance.now(); touched = false; stale = true; note(`#${i.id}`); setSky(SKY[i.id] ?? 'clear');
  };
  /** Ends the wait in the clouds between two countries. */
  let crossed: (() => void) | null = null;
  const hurry = () => { if (crossed) crossed(); else trip?.skip(); };
  const visitBy = async (i: Island) => {
    if (live && fly?.edge && !going) { soon = () => void visitBy(i); return; } if (!grounded() || i === now) return;
    ways(false); fold(); const w = world!, old = now!, start = shotOf({ ...cam, ox: 0, oy: 0 });
    if (calm.matches) { leave(true); note(`#${i.id}`); enter(i, null); return; }
    fly = null; map.dataset['trip'] = ''; canvas.focus({ preventScroll: true }); saying.textContent = tr('Flying to {0}', tr(i.name)); setSky('clear');
    if (i.land === old.land) {
      dress(i); // the words change at once, the ground follows
      const by = hourOf(i.mood) - hour; trip = new Trip(w, i.land, 'over', [cam.x, cam.z], i.home.at, start, shotOf({ ...from(i.open), ox: 0, oy: 0 })); air = { from: hour, by, done: () => arrive(i) }; setHour(hour); tick(); return;
    }
    const mine = ++run, east = i.land === 'kr', far = (a: number): [number, number] => [cam.x + Math.sin(a * RAD) * 6000, cam.z - Math.cos(a * RAD) * 6000];
    cross.hidden = false; veil(0); film.src = film.dataset[`${east ? 'east' : 'west'}${innerWidth < innerHeight ? 'Tall' : 'Wide'}`]!; film.load(); film.hidden = true;
    await new Promise<void>((ok) => { trip = new Trip(w, old.land, 'out', [cam.x, cam.z], far(east ? 78 : 285), start, null); air = { from: hour, by: 0, done: ok }; tick(); });
    if (mine !== run) return;
    veil(1); trip!.end(); trip = null; air = null; live = false; now = i; dress(i);
    try {
      const shown = new Promise<void>((ok) => { const end = () => { film.onended = film.onerror = null; ok(); }; crossed = end; film.onended = film.onerror = end; film.hidden = false; film.play().catch(end); });
      base = progress.bytes; bar.style.transform = 'scaleX(0.04)'; busy(!w.ready[i.land]);
      const load = (async () => { if (w.ready[i.land]) return; if (phone) w.leave(old.land); await w.loadBase(i.land); if (mine !== run) return; await w.loadLand(i.land, PLACES[i.land]); })();
      await Promise.all([load, shown]); crossed = null; if (mine !== run) return;
      busy(false); film.pause(); film.hidden = true; film.removeAttribute('src'); film.load(); lit = '';
      const a = east ? 250 : 95, b = i.home.at; Object.assign(w.weather, { snow: 0, rain: 0, white: 0, wet: 0 });
      trip = new Trip(w, i.land, 'in', [b[0] + Math.sin(a * RAD) * 6000, b[1] - Math.cos(a * RAD) * 6000], b, null, shotOf({ ...from(i.open), ox: 0, oy: 0 })); air = { from: hourOf(i.mood), by: 0, done: () => arrive(i) }; live = true; tick();
    } catch (err) { if (mine !== run) return; console.error(err); calmDown(); still('files'); }
  };
  $('[data-hurry]').addEventListener('click', hurry);
  const flyTo = $<HTMLButtonElement>('[data-fly]');
  /** The other islands take the place of the chips. */
  const ways = (on: boolean) => {
    flyTo.setAttribute('aria-expanded', String(on)); wayTo.hidden = !on; chips.hidden = on; if (!on) return;
    wayTo.replaceChildren(...islands.filter((i) => i !== now).map((i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'isl-chip'; b.dataset['way'] = i.id; b.textContent = tr(i.name); b.addEventListener('click', () => void visitBy(i)); return b; }));
    wayTo.querySelector<HTMLElement>('button')!.focus({ preventScroll: true });
  };
  flyTo.addEventListener('click', () => { if (live && !trip && !race && !walk) ways(Boolean(wayTo.hidden)); });

  // ---- the race ----
  const clockEl = $('[data-race-clock]'), countEl = $('[data-race-count]'), big = $('[data-race-big]'), arrow = $('[data-race-arrow]'), end = $('[data-race-end]'), told2 = $('[data-race-told]'), goal = new THREE.Vector3();
  const secs = (t: number) => `${t >= 60 ? `${Math.floor(t / 60)}:` : ''}${(t % 60).toFixed(1).padStart(t >= 60 ? 4 : 1, '0')}`;
  let bigFor = 0, finished = false;
  const say = (t: string, time = 0.9) => { if (big.textContent !== t) { big.textContent = t; delete big.dataset['pop']; void big.offsetWidth; big.dataset['pop'] = ''; } bigFor = time; };
  const start2 = () => {
    if (race) { race.reset(); finished = false; end.hidden = true; canvas.focus({ preventScroll: true }); return; }
    if (live && fly?.edge && !going) { soon = start2; return; } if (!grounded()) return;
    ways(false); fold(); fly = null; touched = true; finished = false; end.hidden = true; race = new Race(world!, now!.land, now!.race, calm.matches); map.dataset['race'] = ''; canvas.focus({ preventScroll: true }); tick();
  };
  const land = () => {
    const w = race; if (!w || !now) return; race = null; keys.clear(); delete map.dataset['race']; const g = world!.heightAt(now.land, w.x, w.z); w.end();
    Object.assign(cam, { x: w.x, z: w.z, h: w.y - g, dist: 30, el: 24, ox: 0, oy: 0, fov: FOV }); go(from(now.open), 2.2); $<HTMLElement>('[data-race-go]').focus({ preventScroll: true });
  };
  const score = (dt: number) => {
    const w = race!, id = now!.id; clockEl.textContent = secs(w.clock); countEl.textContent = tr('{0} of {1}', w.next, w.total);
    if (w.wait > 0) say(String(Math.ceil(w.wait)), 0.5); else if (w.clock < 0.1) say(tr('Go')); else if (w.passed && !w.over) say(String(w.total - w.next), 0.5);
    if ((bigFor -= dt) < 0 && big.textContent) big.textContent = '';
    if (w.hit) navigator.vibrate?.(40); else if (w.passed) navigator.vibrate?.(12);
    // an arrow at the edge shows the way while the next ring is out of sight
    goal.copy(w.goal).project(world!.camera); const back = goal.z > 1, x = back ? -goal.x : goal.x, y = back ? -goal.y : goal.y, seen = !back && Math.abs(x) < 0.86 && Math.abs(y) < 0.86;
    arrow.hidden = seen || w.over; if (!arrow.hidden) { const l = Math.max(Math.abs(x), Math.abs(y)) || 1; arrow.style.transform = `translate(${((x / l) * 0.8 * innerWidth) / 2}px,${((-y / l) * 0.5 * innerHeight) / 2}px) rotate(${Math.atan2(-y * innerHeight, x * innerWidth)}rad)`; }
    if (w.over && !finished) {
      finished = true; let best = 0; try { best = Number(localStorage.getItem(`race:${id}`)) || 0; if (!best || w.clock < best) localStorage.setItem(`race:${id}`, w.clock.toFixed(2)); } catch { /* no store here */ }
      told2.textContent = !best ? tr('Your first time here.') : w.clock < best ? tr('Your best yet, {0} s faster.', (best - w.clock).toFixed(1)) : tr('Your best is {0} s.', secs(best)); end.hidden = false; end.querySelector<HTMLElement>('button')!.focus({ preventScroll: true });
    }
  };
  $('[data-race-go]').addEventListener('click', start2); $('[data-race-again]').addEventListener('click', start2);
  const boost = $('[data-boost]'); boost.addEventListener('pointerdown', (e) => { e.preventDefault(); boost.setPointerCapture(e.pointerId); if (race) race.boost = true; }); for (const e of ['pointerup', 'pointercancel'] as const) boost.addEventListener(e, () => { if (race) race.boost = false; });

  // ---- the weather ----
  type Sky = 'clear' | 'rain' | 'snow';
  /** What is falling where, on arriving. */
  const SKY: Record<string, Sky> = { bekobod: 'snow', seoul: 'rain' }, NAMES: Record<Sky, string> = { clear: 'Clear', rain: 'Rain', snow: 'Snow' };
  let above: Sky = 'clear'; const skyEl = $('[data-sky]');
  const setSky = (k: Sky) => { above = k; skyEl.textContent = tr(NAMES[k]); skyEl.setAttribute('aria-label', tr('Weather: {0}. Change it', tr(NAMES[k]))); stale = true; };
  skyEl.addEventListener('click', () => { touched = true; setSky(above === 'clear' ? 'rain' : above === 'rain' ? 'snow' : 'clear'); });
  /** Lets the weather come and go; says whether it is still changing. */
  const sky = (dt: number) => {
    const w = world!.weather, to = { rain: above === 'rain' ? 1 : 0, snow: above === 'snow' ? 1 : 0, white: above === 'snow' ? 0.62 : 0, wet: above === 'rain' ? 1 : 0 }, rate = { rain: 0.6, snow: 0.6, white: 0.17, wet: above === 'rain' ? 0.34 : 0.14 }; let on = false;
    for (const k of ['rain', 'snow', 'white', 'wet'] as const) { const d = to[k] - w[k]; if (Math.abs(d) < 1e-3) { w[k] = to[k]; continue; } w[k] += Math.sign(d) * Math.min(Math.abs(d), rate[k] * dt * (calm.matches ? 20 : 1)); on = true; }
    return on;
  };

  // ---- hands ----
  const fingers = new Map<number, { x: number; y: number }>();
  let hold: { x: number; y: number; d: number; a: number; t: number; turn: boolean } | null = null;
  /** Keeps the camera near what was built. */
  const keep = () => {
    if (!now) return;
    cam.dist = clamp(cam.dist, 26, 2600); cam.el = clamp(cam.el, 11, 84);
    let best = Infinity, bx = 0, bz = 0; for (const s of now.spots) { const d = Math.hypot(cam.x - s.at[0], cam.z - s.at[1]); if (d < best) { best = d; bx = s.at[0]; bz = s.at[1]; } }
    const most = Math.max(420, now.r * 2.4); if (best > most) { cam.x = bx + ((cam.x - bx) * most) / best; cam.z = bz + ((cam.z - bz) * most) / best; push.x = push.z = 0; }
  };
  const pan = (dx: number, dy: number) => {
    const m = (2 * cam.dist * Math.tan((FOV / 2) * RAD)) / innerHeight, a = cam.az * RAD, f = (dy * m) / Math.max(0.35, Math.sin(cam.el * RAD)), r = dx * m;
    // right on screen is (-cos, -sin) on the map, away from the camera is (-sin, cos); the map follows the finger
    return [r * Math.cos(a) - f * Math.sin(a), r * Math.sin(a) + f * Math.cos(a)] as const;
  };
  const span = () => { const [a, b] = [...fingers.values()]; return b ? { x: (a!.x + b.x) / 2, y: (a!.y + b.y) / 2, d: Math.hypot(b.x - a!.x, b.y - a!.y), a: Math.atan2(b.y - a!.y, b.x - a!.x) } : { x: a!.x, y: a!.y, d: 0, a: 0 }; };
  const take = () => { touched = true; hint.dataset['off'] = ''; if (fly && !fly.edge && !walk) fly = null; };
  map.addEventListener('pointerdown', (e) => {
    if (!live || trip || race || fly?.edge || e.target !== canvas || (walk && fly)) return;
    if (walk) { walk.spin.way = walk.spin.up = 0; walk.halt(); began = { x: e.clientX, y: e.clientY, t: performance.now() }; }
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); take();
    push.x = push.z = push.az = push.el = push.zoom = 0;
    hold = { ...span(), t: performance.now(), turn: e.button === 2 || e.shiftKey };
  });
  map.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId); if (!f || !hold) return;
    f.x = e.clientX; f.y = e.clientY;
    const s = span(), t = performance.now(), dt = Math.max(0.008, (t - hold.t) / 1000), dx = s.x - hold.x, dy = s.y - hold.y, soft = (o: number, v: number) => o * 0.6 + (v / dt) * 0.4;
    if (walk) { const p = lens() / innerHeight, a = -dx * p * 1.15, b = dy * p * 1.15; walk.way += a; walk.up = clamp(walk.up + b, -70, 70); walk.spin.way = soft(walk.spin.way, a); walk.spin.up = soft(walk.spin.up, b); hold = { ...s, t, turn: false }; stale = true; return; }
    if (hold.turn) { const a = (-dx / innerWidth) * 200, b = (dy / innerHeight) * 90; cam.az += a; cam.el += b; push.az = soft(push.az, a); push.el = soft(push.el, b); }
    else if (fingers.size > 1 && hold.d) {
      const z = hold.d / s.d; let a = (s.a - hold.a) / RAD; a = ((a + 540) % 360) - 180;
      cam.dist *= z; cam.az -= a; cam.el += (dy / innerHeight) * 70;
    } else { const [x, z] = pan(dx, dy); cam.x += x; cam.z += z; push.x = soft(push.x, x); push.z = soft(push.z, z); }
    hold = { ...s, t, turn: hold.turn }; keep(); stale = true;
  });
  let began = { x: 0, y: 0, t: 0 };
  const drop = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    if (walk) { if (performance.now() - began.t < 320 && Math.hypot(e.clientX - began.x, e.clientY - began.y) < 9) { walk.spin.way = walk.spin.up = 0; walk.aim((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, lens(), innerWidth / innerHeight); } else if (hold && performance.now() - hold.t > 90) walk.spin.way = walk.spin.up = 0; hold = fingers.size ? { ...span(), t: performance.now(), turn: false } : null; return; }
    if (hold && performance.now() - hold.t > 90) push.x = push.z = push.az = push.el = 0; hold = fingers.size ? { ...span(), t: performance.now(), turn: false } : null; if (fingers.size) push.x = push.z = 0; };
  map.addEventListener('pointerup', drop); map.addEventListener('pointercancel', drop);
  map.addEventListener('contextmenu', (e) => { if (e.target === canvas) e.preventDefault(); });
  map.addEventListener('wheel', (e) => { if (e.target !== canvas || !live || fly?.edge || walk || trip || race) return; e.preventDefault(); take(); const d = e.deltaMode ? e.deltaY * 32 : e.deltaY; push.zoom = clamp(push.zoom + d * (e.ctrlKey ? 0.03 : 0.006), -5, 5); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!now) return;
    if (e.key === 'Escape') { e.preventDefault(); if (going) return; if (trip) { hurry(); return; } if (race) land(); else if (walk) rise(); else if (!sheet.hidden) fold(true); else shut(); return; }
    if (e.target !== canvas || !live || fly?.edge || walk || trip || race) return;
    const step: Record<string, () => void> = { ArrowLeft: () => slideBy(90, 0), ArrowRight: () => slideBy(-90, 0), ArrowUp: () => slideBy(0, 90), ArrowDown: () => slideBy(0, -90), '+': () => { push.zoom = -2; }, '=': () => { push.zoom = -2; }, '-': () => { push.zoom = 2; }, q: () => { push.az = 70; }, e: () => { push.az = -70; } };
    const f = step[e.key]; if (f) { e.preventDefault(); take(); f(); }
  });
  const slideBy = (dx: number, dy: number) => { const [x, z] = pan(dx, dy); push.x = x * 4; push.z = z * 4; };

  // ---- words ----
  let closing = false, pushed = false;
  /** The address follows what is open. Some frames don't allow it, and then the map works without. */
  const note = (hash: string, push = false) => { try { if (push) { history.pushState({ isle: true }, '', hash); pushed = true; } else history.replaceState(history.state, '', hash); } catch { /* stays as it is */ } };
  const shut = () => { const i = now; if (!pushed) { leave(); return; } history.back(); setTimeout(() => { if (i && now === i && pushed) leave(); }, 500); };
  let home: { panel: HTMLElement; next: Node | null } | null = null;
  const putBack = () => { if (home) { panels.insertBefore(home.panel, home.next); home = null; } };
  const mark = () => chips.querySelectorAll<HTMLElement>('[data-chip]').forEach((c) => { c.toggleAttribute('aria-current', c.dataset['chip'] === spot?.id); });
  /** Opens a spot's words and flies to it. */
  const visit = (s: Spot, focus = true) => {
    if (trip || race) return; ways(false);
    if (walk) { walk = null; delete map.dataset['walk']; cam.fov = FOV; }
    putBack(); spot = s; mark();
    const panel = document.getElementById(s.id)!;
    home = { panel, next: panel.nextSibling }; body.replaceChildren(panel); body.scrollTop = 0; sheet.hidden = false; map.dataset['sheet'] = '';
    if (focus) panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    note(`#${s.id}`);
    if (live && !fly?.edge) { touched = true; go(from(s)); }
  };
  const fold = (focus = false) => { if (sheet.hidden) return; const s = spot; putBack(); sheet.hidden = true; delete map.dataset['sheet']; spot = null; mark(); if (live && !fly?.edge) go({ ...cam, ox: 0, oy: 0 }, 0.7); if (focus && s) chips.querySelector<HTMLElement>(`[data-chip="${s.id}"]`)?.focus({ preventScroll: true }); if (now && !closing) note(`#${now.id}`); };
  $('[data-sheet-close]').addEventListener('click', () => fold(true));

  // ---- opening and closing ----
  /** No 3D here: a picture of the place behind the same words. */
  const still = (reason: 'start' | 'memory' | 'files' | 'slow') => { live = false; walk = null; delete map.dataset['walk']; map.removeAttribute('data-live'); for (const p of pins.values()) p.hidden = true; map.dataset['still'] = reason; why.textContent = why.dataset[reason]!; load.hidden = true; };
  const busy = (w: boolean) => { load.hidden = !w; };
  let base = 0;
  progress.on = () => { if (now) bar.style.transform = `scaleX(${clamp((progress.bytes - base) / sizes[now.land], 0.04, 0.85)})`; };
  progress.step = (done, says) => { bar.style.transform = `scaleX(${done})`; load.querySelector('span')!.textContent = tr(says); };
  /** Loads what the island needs, then lets the land rise. */
  const raise = async (i: Island) => {
    calmDown(); const mine = ++run; live = false; lit = ''; walk = null; soon = null; delete map.dataset['walk']; delete map.dataset['still']; map.removeAttribute('data-live');
    try {
      const w = make(), land: Land = i.land;
      if (!w.ready[land]) {
        base = progress.bytes; bar.style.transform = 'scaleX(0.04)'; busy(true);
        if (phone) w.leave(land === 'uz' ? 'kr' : 'uz');
        // a long wait gets a picture to look at; the map still opens when it is ready
        const patience = setTimeout(() => { if (mine === run && !live) still('slow'); }, 45_000);
        try {
          await w.loadBase(land); if (mine !== run) return;
          await w.loadLand(land, PLACES[land]); if (mine !== run) return;
        } finally { clearTimeout(patience); }
        delete map.dataset['still'];
      }
      busy(false);
      world!.size(innerWidth, innerHeight, q.dpr * scale);
      Object.assign(cam, asCard(i)); live = true; touched = false; begun = performance.now(); stale = true;
      w.edge(i.home.at[0], i.home.at[1], i.r, 0.14); w.show = 0; setSky('clear'); Object.assign(w.weather, { rain: 0, snow: 0, white: 0, wet: 0 });
      const first = spot;
      go(from(first ?? i.open), 3.2, [0, 1], () => { w.edge(0, 0, 0); w.show = 1; stale = true; setSky(SKY[i.id] ?? 'clear'); if (soon) { const f = soon; soon = null; f(); return; } if (spot !== first) go(spot ? from(spot) : { ...cam, ox: 0, oy: 0 }); });
      tick(); map.dataset['live'] = '';
    } catch (err) {
      if (mine !== run) return;
      console.error(err);
      if (phone && !q.lite) { world?.dispose(); world = undefined; q = quality(true); void raise(i); } else still(world ? 'files' : 'start');
    }
  };
  const outside = (off: boolean) => document.querySelectorAll<HTMLElement>('[data-sea], .kb-header, .kb-foot').forEach((e) => { e.inert = off; });
  let back: HTMLElement | null = null;
  /** Puts an island's words on the page and its card in the middle, ready to grow or to go back to. */
  const dress = (i: Island) => {
    if (back && back !== cards.get(i.id)) { delete back.dataset['up']; back = cards.get(i.id)!; back.scrollIntoView({ block: 'center', behavior: 'instant' }); }
    now = i; back = cards.get(i.id)!;
    setHour(hourOf(i.mood)); title.textContent = tr(i.name); sub.textContent = tr(i.sub); map.setAttribute('aria-label', tr(i.name));
    chips.replaceChildren(...i.spots.map((x) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'isl-chip'; b.dataset['chip'] = x.id; b.textContent = tr(x.name); b.addEventListener('click', () => visit(x)); return b; }));
    map.querySelectorAll<HTMLElement>('[data-pic]').forEach((p) => { p.hidden = p.dataset['pic'] !== i.id; });
    delete hint.dataset['off'];
    // the island comes to the middle of the window and grows; the others step back
    const card = back, r = card.querySelector('[data-film]')!.getBoundingClientRect(), k = Math.min((innerWidth * (narrow.matches ? 1.25 : 0.62)) / r.width, (innerHeight * 0.95) / r.height);
    card.style.setProperty('--dx', `${innerWidth / 2 - r.left - r.width / 2}px`); card.style.setProperty('--dy', `${innerHeight * (narrow.matches ? 0.44 : 0.47) - r.top - r.height / 2}px`); card.style.setProperty('--k', k.toFixed(3));
    card.dataset['up'] = ''; root.dataset['open'] = i.id; return card;
  };
  const enter = (i: Island, s: Spot | null) => {
    if (going) leave(true);
    if (now === i) { if (s && s !== spot) visit(s); else if (!s) fold(); return; }
    if (now) leave(true);
    const card = dress(i);
    root.dataset['open'] = i.id; card.dataset['up'] = ''; map.hidden = false; page.style.overflow = 'hidden';
    outside(true);
    if (s) visit(s, false);
    $<HTMLElement>('[data-map-close]').focus({ preventScroll: true });
    if ('still' in page.dataset) still('start'); else setTimeout(() => { if (now === i) void raise(i); }, calm.matches ? 0 : 620);
  };
  /** Set while an island goes back to its place. */
  let going: { end: () => void; timer: number } | null = null;
  const leave = (quick = false) => {
    if (going) { if (quick) going.end(); return; }
    if (!now) return;
    const i = now, card = back!; run++; if (trip || race || crossed) { quick = true; calmDown(); } ways(false);
    if (walk) { quick = true; walk = null; delete map.dataset['walk']; }
    closing = true; fold(); closing = false; map.removeAttribute('data-live');
    const end = () => {
      if (going) { clearTimeout(going.timer); going = null; }
      live = false; now = null; fly = null; map.hidden = true; delete map.dataset['still']; busy(false); for (const p of pins.values()) p.hidden = true;
      back = null; delete root.dataset['open']; delete card.dataset['up']; page.style.overflow = ''; outside(false);
      card.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
    };
    if (quick || !live || calm.matches) { end(); return; }
    world!.edge(i.home.at[0], i.home.at[1], i.r * 60, 0.5);
    go(asCard(i), 1.1, [1, 0.02]); fly!.up = 0;
    going = { end, timer: window.setTimeout(end, 900) };
  };
  $('[data-map-close]').addEventListener('click', shut);

  // ---- the address: every island and every spot has one, and Back closes the map ----
  const find = (hash: string) => { const id = decodeURIComponent(hash.slice(1)), i = islands.find((x) => x.id === id || x.spots.some((s) => s.id === id)); return i ? { i, s: i.spots.find((s) => s.id === id) ?? null } : null; };
  const follow = (hash: string) => { const f = find(hash); if (!f) return false; if (going) leave(true); if (!now) note(hash, true); enter(f.i, f.s); return true; };
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
    if (!a || a.pathname !== location.pathname || e.metaKey || e.ctrlKey) return;
    if (follow(a.hash)) e.preventDefault();
  });
  root.addEventListener('isle', (e) => follow(`#${(e as CustomEvent<string>).detail}`));
  for (const [id, el] of pins) el.addEventListener('click', () => { const s = now?.spots.find((x) => x.id === id); if (s) visit(s); });
  addEventListener('popstate', () => { pushed = Boolean(history.state?.isle); const f = find(location.hash); if (history.state?.isle && f) enter(f.i, f.s); else leave(); });
  addEventListener('resize', size);
  addEventListener('hashchange', () => { if (!now) follow(location.hash); });
  if (location.hash) { const h = location.hash, f = find(h); if (f) { note(location.pathname + location.search); follow(h); } }
}
