/** Walking on a map at eye height: a thumb on the stick or the keys to go, a drag to look, a tap to be taken to a spot. */
import type { World } from '@/world/world';
import type { Land } from '@/world/atlas';

const RAD = Math.PI / 180, EYE = 1.68, STEP = 0.55, BODY = 0.38;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Walk {
  x = 0; z = 0; way = 0; up = 0; y = 0;
  /** Where the stick or the keys point: x to the right, y ahead, each up to 1. */
  push = { x: 0, y: 0 }; run = false;
  /** Looking on after the finger has left. */
  spin = { way: 0, up: 0 };
  private to: { x: number; z: number; t: number } | null = null;
  private map: { x: number; z: number; r: number; n: number; top: Float32Array } | null = null;
  private feet = 0; private pace = 0; private speed = { x: 0, z: 0 };
  constructor(private world: World, private land: Land, private calm: boolean) {}

  private scan() { const r = this.world.q.fine ? 240 : 170, n = this.world.q.fine ? 1024 : 768; this.map = { x: this.x, z: this.z, r, n, top: this.world.tops(this.land, this.x, this.z, r, n) }; }
  /** Height of whatever covers this spot, or of the ground. */
  private top(x: number, z: number) {
    const m = this.map!, i = Math.floor(((x - m.x + m.r) / (2 * m.r)) * m.n), j = Math.floor(((m.z + m.r - z) / (2 * m.r)) * m.n), g = this.world.heightAt(this.land, x, z);
    if (i < 1 || j < 1 || i > m.n - 2 || j > m.n - 2) return g;
    const at = j * m.n + i, h = m.top[at]!;
    // a single dot high up is a lamp or a branch
    if (h > g + 2.4) { let k = 0; for (const o of [1, -1, m.n, -m.n]) if (m.top[at + o]! > g + 0.6) k++; if (k < 2) return g; }
    return Math.max(g, h);
  }
  private free(x: number, z: number, feet: number, body = BODY) { for (const [a, b] of [[0, 0], [body, 0], [-body, 0], [0, body], [0, -body]] as const) if (this.top(x + a, z + b) > feet + STEP) return false; return true; }

  /** Finds the nearest open ground to x, z. */
  find(x: number, z: number, exact = false) {
    this.x = x; this.z = z; this.scan();
    if (exact) { const h = this.top(x, z); if (this.free(x, z, h)) { this.feet = h; this.y = h + EYE; return true; } }
    for (let r = 0; r < 120; r += 1.5) for (let k = 0, n = Math.max(1, Math.round(r * 2)); k < n; k++) {
      const a = (k / n) * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, g = this.world.heightAt(this.land, px, pz);
      if (this.top(px, pz) < g + 0.4 && this.free(px, pz, g, 1.6)) { this.x = px; this.z = pz; this.feet = Math.max(g, this.top(px, pz)); this.y = this.feet + EYE; return true; }
    }
    return false;
  }
  /** The widest open direction, so that the first look is not at a wall. */
  open(want: number) {
    let best = -1, way = want;
    for (let a = 0; a < 360; a += 15) {
      let d = 1; const dx = Math.sin(a * RAD), dz = -Math.cos(a * RAD); while (d < 60 && this.top(this.x + dx * d, this.z + dz * d) < this.world.heightAt(this.land, this.x + dx * d, this.z + dz * d) + 1) d += 1.5;
      const off = Math.abs(((a - want + 540) % 360) - 180), s = d - off * 0.12; if (s > best) { best = s; way = a; }
    }
    return way;
  }
  /** Walks to the point of the ground under this place on screen: -1 to 1 across, -1 to 1 up. */
  aim(sx: number, sy: number, fov: number, aspect: number) {
    const t = Math.tan((fov / 2) * RAD), a = this.way * RAD, e = this.up * RAD, r = sx * t * aspect, u = sy * t;
    const f = Math.cos(e) - u * Math.sin(e), dy = Math.sin(e) + u * Math.cos(e); if (dy > -0.03) return false;
    const d = EYE / -dy, x = this.x + (Math.sin(a) * f + Math.cos(a) * r) * d, z = this.z + (-Math.cos(a) * f + Math.sin(a) * r) * d;
    if (Math.hypot(x - this.x, z - this.z) > 90) return false;
    this.to = { x, z, t: 0 }; return true;
  }
  halt() { this.to = null; }
  get going() { return Boolean(this.to) || Math.abs(this.push.x) + Math.abs(this.push.y) > 0.02 || Math.hypot(this.speed.x, this.speed.z) > 0.05 || Math.abs(this.spin.way) + Math.abs(this.spin.up) > 0.5; }

  step(dt: number, stay: (x: number, z: number) => boolean) {
    const k = Math.exp(-dt * 5); this.way += this.spin.way * dt; this.up = clamp(this.up + this.spin.up * dt, -70, 70); this.spin.way *= k; this.spin.up *= k;
    const a = this.way * RAD; let vx = 0, vz = 0;
    const far = Math.hypot(this.push.x, this.push.y);
    if (far > 0.02) { this.to = null; const v = (this.run ? 7.5 : 4.2) * Math.min(1, far) / far; vx = (Math.sin(a) * this.push.y + Math.cos(a) * this.push.x) * v; vz = (-Math.cos(a) * this.push.y + Math.sin(a) * this.push.x) * v; }
    else if (this.to) { const dx = this.to.x - this.x, dz = this.to.z - this.z, d = Math.hypot(dx, dz), v = Math.min(5, 1.5 + d); this.to.t += dt; if (d < 0.5 || this.to.t > 30) this.to = null; else { vx = (dx / d) * v; vz = (dz / d) * v; } }
    const s = 1 - Math.exp(-dt * 9); this.speed.x += (vx - this.speed.x) * s; this.speed.z += (vz - this.speed.z) * s;
    let mx = this.speed.x * dt, mz = this.speed.z * dt; const x0 = this.x, z0 = this.z, ok = (x: number, z: number) => stay(x, z) && this.free(x, z, this.feet);
    // along a wall, slide
    if (ok(this.x + mx, this.z + mz)) { this.x += mx; this.z += mz; }
    else if (ok(this.x + mx, this.z)) { this.x += mx; mz = 0; } else if (ok(this.x, this.z + mz)) { this.z += mz; mx = 0; } else { this.to = null; this.speed.x = this.speed.z = 0; }
    const went = Math.hypot(this.x - x0, this.z - z0); if (this.to && went < dt * 0.5) this.to = null;
    this.feet += (this.top(this.x, this.z) - this.feet) * (1 - Math.exp(-dt * 12)); this.pace += went;
    this.y = this.feet + EYE + (this.calm ? 0 : Math.sin(this.pace * 4.2) * 0.028 * Math.min(1, went / dt / 2));
    if (this.map && Math.hypot(this.x - this.map.x, this.z - this.map.z) > this.map.r * 0.7) this.scan();
  }
}
