/** Flying: a plane from one island to the next, and a drone race through rings. */
import * as THREE from 'three';
import type { World } from '@/world/world';
import type { Land } from '@/world/atlas';
import { airliner, clouds, drone, ring } from '@/world/craft';
import { THIN } from '@/world/trees';
import { Cover } from './walk';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), RAD = Math.PI / 180, V = THREE.Vector3;
const ease = (u: number) => { u = clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
/** Where the camera is and what it looks at. */
export interface Shot { eye: THREE.Vector3; at: THREE.Vector3; roll: number; fov: number; dist: number }
type Spot = readonly [x: number, z: number];
const tidy = (o: THREE.Object3D) => { o.removeFromParent(); o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); };

/** Seconds the camera takes to join the plane, and to leave it. */
const JOIN = 2.8, PART = 3.2;
/**
 * A flight. `over` goes from one place to another in the same country; `out` climbs into the clouds, `in` comes down out of them,
 * and what happens between those two is up to the page.
 */
export class Trip {
  t = 0; time: number;
  /** How deep in cloud the camera is, 0 to 1. */
  fog = 0;
  private plane = airliner(); private sky: ReturnType<typeof clouds>; private len: number; private dir: THREE.Vector3; private side: THREE.Vector3; private y0: number; private y1: number; private high: number;
  private p = new V(); private q = new V(); private ahead = new V(); private bank = 0; private tall = innerWidth < innerHeight;
  constructor(private world: World, private land: Land, private kind: 'over' | 'out' | 'in', private a: Spot, b: Spot, private first: Shot | null, private last: Shot | null) {
    const dx = b[0] - a[0], dz = b[1] - a[1], g = (s: Spot) => world.heightAt(land, s[0], s[1]);
    this.len = Math.hypot(dx, dz); this.dir = new V(dx / this.len, 0, dz / this.len); this.side = new V(-this.dir.z, 0, this.dir.x);
    this.time = kind === 'over' ? 9 + Math.min(8, this.len / 12_000) : 6.2; this.high = kind === 'over' ? clamp(this.len * 0.05, 330, 5200) : 1500;
    this.y0 = g(a) + (kind === 'in' ? 1700 : 210); this.y1 = g(b) + (kind === 'out' ? 1700 : 210);
    const list: [number, number, number, number][] = [], big = clamp(this.high * 0.24, 110, 900); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (kind === 'over') for (let i = 0; i < 15; i++) { const u = 0.16 + (i / 14) * 0.68, c = this.track(this.time * this.at(u), new V()), o = (i % 5 === 2 ? 0.1 : i % 2 ? 1 : -1) * big * (1.5 + rnd() * 2.6); list.push([c.x + this.side.x * o, c.y - big * (i % 5 === 2 ? 0.05 : 0.5 + rnd() * 0.9), c.z + this.side.z * o, big * (0.7 + rnd() * 0.8)]); }
    else for (let i = 0; i < 9; i++) { const c = this.track(kind === 'out' ? this.time * (0.72 + 0.05 * i) : this.time * (0.26 - 0.05 * i), new V()), o = (rnd() - 0.5) * 520; list.push([c.x + this.side.x * o, c.y - 60 + (rnd() - 0.5) * 160, c.z + this.side.z * o, 210 + rnd() * 160]); }
    this.sky = clouds(list, world.q.fine); this.plane.scale.setScalar(1); world.stage(land).add(this.plane, this.sky);
  }
  /** The moment, as a part of the whole, at which a part of the way is done. */
  private at(u: number) { let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (ease(m) < u) a = m; else b = m; } return (a + b) / 2; }
  private track(t: number, out: THREE.Vector3) {
    const T = this.time, k = clamp(t / T, 0, 1); let s: number, y: number, bow = 0;
    const come = -640 * (Math.max(0, 1 - t / JOIN) ** 2), go = 60 * (Math.max(0, t - (T - PART)) ** 2);
    if (this.kind === 'over') { const u = ease(k); s = u * this.len + come + go; y = this.y0 + (this.y1 - this.y0) * u + this.high * (16 * u * u * (1 - u) * (1 - u)) ** 0.75 + Math.max(0, t - (T - PART)) ** 2 * 9; bow = Math.sin(u * Math.PI * 2) * this.len * 0.035; }
    else if (this.kind === 'out') { s = come + 60 * t + 22 * t * t; y = this.y0 + (this.y1 - this.y0) * k * k * (3 - 2 * k); bow = 0; }
    else { const l = T - PART * 0.4 - t; s = this.len - (l > 0 ? 60 * l + 26 * l * l : 60 * l); y = this.y1 + (this.y0 - this.y1) * (1 - ease(k * 1.12)) + Math.max(0, t - (T - PART * 0.8)) ** 2 * 12; }
    out.set(this.a[0] + this.dir.x * s + this.side.x * bow, y, this.a[1] + this.dir.z * s + this.side.z * bow);
    if (this.kind === 'over') out.y = Math.max(out.y, this.world.heightAt(this.land, out.x, out.z) + 150);
    return out;
  }
  /** How far along, 0 to 1. */
  get part() { return ease(clamp(this.t / this.time, 0, 1)); }
  get done() { return this.t >= this.time; }
  /** Straight to the last seconds. */
  skip() { this.t = Math.max(this.t, this.time - PART); if (this.kind === 'out') this.t = this.time; }
  step(dt: number): Shot {
    this.t = Math.min(this.time, this.t + dt); const t = this.t, T = this.time, e = 0.06;
    this.track(t, this.p); this.track(t + e, this.ahead); this.track(t - e, this.q); const go = this.ahead.sub(this.q); if (go.lengthSq() < 1e-6) go.copy(this.dir); go.normalize();
    const flat = new V(go.x, 0, go.z).normalize(), nose = Math.asin(clamp(go.y, -1, 1)) * 0.75;
    this.track(t + 0.5, this.q); const turn = this.q.sub(this.p).setY(0).normalize().cross(flat).y; this.bank += (clamp(turn * 9, -0.5, 0.5) + Math.sin(t * 0.9) * 0.05 - this.bank) * (1 - Math.exp(-dt * 2.4));
    this.plane.position.copy(this.p); this.plane.rotation.set(nose, Math.atan2(-flat.x, -flat.z), this.bank, 'YXZ'); (this.plane.userData['tick'] as (t: number) => void)(t);
    // the camera follows a little to one side and drifts round to the other
    const D = this.tall ? 92 : 66, k = clamp(t / T, 0, 1), phi = (this.kind === 'in' ? -34 + 30 * k : 38 - 74 * ease(k)) * RAD, back = flat.clone().multiplyScalar(-Math.cos(phi)).addScaledVector(new V(-flat.z, 0, flat.x), Math.sin(phi));
    const eye = this.p.clone().addScaledVector(back, D); eye.y += D * (0.2 + 0.1 * Math.sin(k * 3.1)); const at = this.p.clone().addScaledVector(flat, D * 0.22); at.y -= D * (this.tall ? 0.06 : 0.03);
    const shot: Shot = { eye, at, roll: this.bank * 0.22, fov: this.tall ? 54 : 42, dist: D };
    const mix = (o: Shot, u: number) => { shot.eye.lerp(o.eye, u); shot.at.lerp(o.at, u); shot.fov += (o.fov - shot.fov) * u; shot.roll *= 1 - u; shot.dist = Math.min(shot.dist + (o.dist - shot.dist) * u, o.dist); };
    if (this.first && t < JOIN) mix(this.first, 1 - ease(t / JOIN)); if (this.last && t > T - PART) mix(this.last, ease((t - (T - PART)) / PART));
    this.fog = this.kind === 'out' ? clamp((t - (T - 1.3)) / 1.1, 0, 1) : this.kind === 'in' ? clamp(1 - t / 1.4, 0, 1) : 0;
    const l = this.world.light, u = this.sky.material.uniforms, day = 1 - l.night; u['uDir']!.value.copy(l.sunDir); u['uSun']!.value.copy(l.sunColor).multiplyScalar(0.1 + 0.42 * day); u['uSky']!.value.copy(l.haze).multiplyScalar(0.5 + 0.35 * day);
    return shot;
  }
  end() { tidy(this.plane); tidy(this.sky); }
}

/** Where a course goes: metres from its middle, and height over the ground. */
export type Course = readonly (readonly [x: number, z: number, h: number])[];
export interface Track { at: Spot; rings: Course; r: number; speed: number }

export class Race {
  /** x to the right, y up, each up to 1. */
  push = { x: 0, y: 0 }; boost = false;
  /** Seconds before the start, then the race's own clock. */
  wait = 3; clock = 0; next = 0; over = false;
  /** Set for a moment when something was hit, or a ring was passed. */
  hit = false; passed = false;
  x = 0; y = 0; z = 0; private way = 0; private see = 0; private seeY = 0; private speed = 0; private turn = 0; private climb = 0; private stun = 0; private t = 0;
  private map: Cover; private craft = drone(); private hoops: { m: ReturnType<typeof ring>; p: THREE.Vector3; n: THREE.Vector3; gone: number }[]; private tall = innerWidth < innerHeight;
  constructor(private world: World, private land: Land, private track: Track, private calm: boolean) {
    const at = track.at, far = Math.max(...track.rings.map(([x, z]) => Math.max(Math.abs(x), Math.abs(z)))) + 90;
    this.map = new Cover(world, land, at[0], at[1], far, 1024);
    const p = track.rings.map(([x, z, h]) => new V(at[0] + x, world.heightAt(land, at[0] + x, at[1] + z) + h, at[1] + z));
    this.hoops = p.map((o, i) => { const n = (p[i + 1] ?? o).clone().sub(p[i - 1] ?? o); n.y *= 0.5; n.normalize(); const m = ring(track.r); m.position.copy(o); m.lookAt(o.clone().add(n)); world.stage(land).add(m); return { m, p: o, n, gone: 0 }; });
    world.stage(land).add(this.craft); this.reset(); THIN.value = 8.5;
  }
  /** Back to the line, for another go. */
  reset() {
    const h = this.hoops[0]!; this.next = 0; this.clock = 0; this.wait = 3; this.over = false; this.speed = this.turn = this.climb = this.stun = 0;
    const d = this.track.speed * 1.5; this.x = h.p.x - h.n.x * d; this.z = h.p.z - h.n.z * d; this.y = Math.max(h.p.y, this.map.top(this.x, this.z) + 2.2);
    this.way = this.see = Math.atan2(h.n.x, -h.n.z) / RAD; this.seeY = this.y; for (const o of this.hoops) { o.gone = 0; o.m.visible = true; }
  }
  get total() { return this.hoops.length; }
  /** The middle of the next ring. */
  get goal() { return this.hoops[Math.min(this.next, this.total - 1)]!.p; }
  step(dt: number): Shot {
    this.t += dt; this.hit = this.passed = false; const go = this.wait <= 0;
    if (!go) this.wait -= dt; else if (!this.over) this.clock += dt;
    const V0 = this.track.speed, k = (r: number) => 1 - Math.exp(-dt * r), g = this.goal, dx = g.x - this.x, dz = g.z - this.z, flat = Math.hypot(dx, dz) || 1;
    // a light hand toward the next ring when the thumb is off, so that a straight run stays easy
    const off = ((Math.atan2(dx, -dz) / RAD - this.way + 540) % 360) - 180, near = Math.abs(off) < 40 && !this.over, want = this.over ? 0.35 : this.push.x + (near ? clamp(off / 22, -1, 1) * 0.42 * (1 - Math.abs(this.push.x)) : 0);
    const rise = clamp(((g.y - this.y) / flat) * 2.2, -1, 1), lift = this.over ? 0.25 : this.push.y + (near ? rise * 0.55 * (1 - Math.abs(this.push.y)) : 0);
    this.turn += (want - this.turn) * k(7); this.climb += (lift - this.climb) * k(6);
    const top = go ? V0 * (this.over ? 0.35 : this.boost ? 1.5 : 1) : 0; this.speed += (top - this.speed) * k(this.stun > 0 ? 0.6 : 1.9); this.stun -= dt;
    if (go) this.way += this.turn * 98 * dt;
    const a = this.way * RAD, fx = Math.sin(a), fz = -Math.cos(a), x0 = this.x, y0 = this.y, z0 = this.z; let x = x0 + fx * this.speed * dt, z = z0 + fz * this.speed * dt; this.y += this.climb * Math.max(this.speed, go ? V0 * 0.4 : 0) * 0.62 * dt;
    // the edge of the course
    const c = this.map, m = c.r - 14; x = clamp(x, c.x - m, c.x + m); z = clamp(z, c.z - m, c.z + m);
    const low = Math.max(c.top(x, z), c.top(x + fx * 0.7, z + fz * 0.7)) + 0.45;
    if (this.y < low - 2.4) { x = x0; z = z0; if (this.speed > 5) { this.hit = true; this.stun = 0.5; } this.speed = Math.min(this.speed, 1.5); this.y += 11 * dt; } // a wall: stop, and go up along it
    else if (this.y < low) { this.y = low; this.climb = Math.max(this.climb, 0.12); }
    this.y = Math.min(this.y, this.world.heightAt(this.land, x, z) + 420); this.x = x; this.z = z;
    // through the ring?
    const h = this.hoops[this.next];
    if (h && go && !this.over) {
      const s0 = (x0 - h.p.x) * h.n.x + (y0 - h.p.y) * h.n.y + (z0 - h.p.z) * h.n.z, s1 = (x - h.p.x) * h.n.x + (this.y - h.p.y) * h.n.y + (z - h.p.z) * h.n.z;
      if (s0 * s1 <= 0 && s0 !== s1) { const u = s0 / (s0 - s1), l = Math.hypot(x0 + (x - x0) * u - h.p.x, y0 + (this.y - y0) * u - h.p.y, z0 + (z - z0) * u - h.p.z); if (l < this.track.r * 1.12) { this.passed = true; h.gone = 0.001; if (++this.next === this.total) this.over = true; } }
    }
    this.hoops.forEach((o, i) => { const u = o.m.material.uniforms; u['t']!.value = this.t; u['glow']!.value += ((i === this.next ? 1 : 0) - u['glow']!.value) * k(8); if (o.gone) o.gone += dt * 3; u['gone']!.value = Math.min(1, o.gone); o.m.visible = o.gone < 1; });
    // the drone leans into what it does; the camera comes after it
    const f = this.craft; f.position.set(x, this.y + (this.calm ? 0 : Math.sin(this.t * 3) * 0.03), z); f.rotation.set(-0.34 * (this.speed / V0) + this.climb * 0.3, -a, -this.turn * 0.75, 'YXZ'); (f.userData['tick'] as (t: number) => void)(this.t);
    this.see += (((this.way - this.see + 540) % 360) - 180) * k(5.5); this.seeY += (this.y - this.seeY) * k(8);
    const b = this.see * RAD, D = this.tall ? 3.1 : 2.7, eye = new V(x - Math.sin(b) * D, this.seeY + 0.85, z + Math.cos(b) * D); eye.y = Math.max(eye.y, c.top(eye.x, eye.z) + 0.35);
    const at = new V(x + Math.sin(b) * 7, this.seeY + 0.55 + this.climb * 1.6, z - Math.cos(b) * 7), shake = this.stun > 0 && !this.calm ? this.stun * 0.12 : 0; eye.y += Math.sin(this.t * 60) * shake;
    return { eye, at, roll: this.calm ? 0 : -this.turn * 0.16, fov: (this.tall ? 76 : 60) + 9 * clamp(this.speed / V0 - 1, 0, 0.5) * 2, dist: D };
  }
  end() { THIN.value = 4; tidy(this.craft); for (const o of this.hoops) tidy(o.m); }
}
