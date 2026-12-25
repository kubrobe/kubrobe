/**
 * The flight path. Each key says what the camera looks at (a real place on Earth), how far
 * away it is and from which side. The same key can be read on the globe or on the flat
 * local map, which is what lets one path run from space down to a front door.
 */
import * as THREE from 'three';
import { EARTH, toXZ, type Land } from './atlas';

export interface Key {
  t: number;
  lon: number;
  lat: number;
  /** Height of the point looked at, metres above the ground. */
  h?: number;
  /** Metres from that point to the camera. */
  dist: number;
  /** Which side the camera stands on: 0 north, 90 east. May run past 360 to keep turning. */
  az: number;
  el: number;
  /** Slides the picture, in half screens, to leave room for words. Ignored on narrow screens. */
  ox?: number;
  oy?: number;
  fov?: number;
  mood: string;
}

export interface Pose { lon: number; lat: number; h: number; dist: number; az: number; el: number; ox: number; oy: number; fov: number; }

const CHANNELS = ['lon', 'lat', 'h', 'dist', 'az', 'el', 'ox', 'oy', 'fov'] as const;

export class Path {
  private t: number[];
  private v: Record<(typeof CHANNELS)[number], { y: number[]; m: number[] }>;
  constructor(public keys: Key[]) {
    this.t = keys.map((k) => k.t);
    const def = { h: 0, ox: 0, oy: 0, fov: 38 };
    this.v = {} as typeof this.v;
    for (const c of CHANNELS) {
      const y = keys.map((k) => (c === 'dist' ? Math.log(k.dist) : ((k[c] ?? def[c as keyof typeof def]) as number)));
      this.v[c] = { y, m: slopes(this.t, y) };
    }
  }
  /** Which two keys t falls between, and how far along. */
  span(t: number): [number, number, number] {
    const ts = this.t;
    if (t <= ts[0]!) return [0, 0, 0];
    const last = ts.length - 1;
    if (t >= ts[last]!) return [last, last, 0];
    let i = 0;
    while (ts[i + 1]! <= t) i++;
    return [i, i + 1, (t - ts[i]!) / (ts[i + 1]! - ts[i]!)];
  }
  at(t: number): Pose {
    const [i, j, u] = this.span(t), out = {} as Pose, dt = this.t[j]! - this.t[i]!;
    for (const c of CHANNELS) {
      const { y, m } = this.v[c];
      const u2 = u * u, u3 = u2 * u;
      out[c] = i === j ? y[i]! : (2 * u3 - 3 * u2 + 1) * y[i]! + (u3 - 2 * u2 + u) * dt * m[i]! + (3 * u2 - 2 * u3) * y[j]! + (u3 - u2) * dt * m[j]!;
    }
    out.dist = Math.exp(out.dist);
    return out;
  }
}

/** Fritsch-Carlson slopes: smooth, and never past a key. */
function slopes(t: number[], y: number[]): number[] {
  const n = t.length, d: number[] = [], m = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1]! - y[i]!) / (t[i + 1]! - t[i]!));
  for (let i = 1; i < n - 1; i++) {
    const a = d[i - 1]!, b = d[i]!;
    if (a * b <= 0) continue;
    const h0 = t[i]! - t[i - 1]!, h1 = t[i + 1]! - t[i]!, w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    m[i] = (w1 + w2) / (w1 / a + w2 / b);
  }
  return m;
}

const RAD = Math.PI / 180;
const v = new THREE.Vector3(), up = new THREE.Vector3();

/** Aim a camera on the flat local map. `ground` is the terrain height under the point looked at. */
export function aimLocal(cam: THREE.PerspectiveCamera, land: Land, p: Pose, ground: number, floor: (x: number, z: number) => number) {
  const [x, z] = toXZ(land, p.lon, p.lat), a = p.az * RAD, e = Math.min(p.el, 89.4) * RAD;
  const y = ground + p.h;
  cam.position.set(x + p.dist * Math.sin(a) * Math.cos(e), y + p.dist * Math.sin(e), z - p.dist * Math.cos(a) * Math.cos(e));
  cam.position.y = Math.max(cam.position.y, floor(cam.position.x, cam.position.z) + 3);
  cam.up.set(0, 1, 0);
  cam.lookAt(v.set(x, y, z));
}

/** The globe is one unit in radius, north up, Greenwich on +x. */
export const onGlobe = (lon: number, lat: number, out = new THREE.Vector3()) =>
  out.set(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD));

const E = new THREE.Vector3(), N = new THREE.Vector3(), U = new THREE.Vector3();
export function aimGlobe(cam: THREE.PerspectiveCamera, p: Pose) {
  onGlobe(p.lon, p.lat, U);
  E.set(-Math.sin(p.lon * RAD), 0, -Math.cos(p.lon * RAD));
  N.crossVectors(U, E);
  const a = p.az * RAD, e = Math.min(p.el, 89.4) * RAD, d = p.dist / EARTH;
  cam.position.copy(U).multiplyScalar(1 + p.h / EARTH)
    .addScaledVector(E, d * Math.sin(a) * Math.cos(e)).addScaledVector(N, d * Math.cos(a) * Math.cos(e)).addScaledVector(U, d * Math.sin(e));
  up.copy(U);
  cam.up.copy(up);
  cam.lookAt(v.copy(U).multiplyScalar(1 + p.h / EARTH));
}
