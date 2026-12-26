/** Where the camera stands and how it aims on the flat local map. */
import * as THREE from 'three';
import { toXZ, type Land } from './atlas';

export interface Pose {
  lon: number;
  lat: number;
  /** Height of the point looked at, metres above the ground. */
  h: number;
  /** Metres from that point to the camera. */
  dist: number;
  /** Which side the camera stands on: 0 north, 90 east. */
  az: number;
  el: number;
  /** Slides the picture, in half screens, to leave room for words. Ignored on narrow screens unless `free`. */
  ox: number;
  oy: number;
  fov: number;
  /** Take the lens and the slide as they are, whatever the shape of the window. */
  free?: boolean;
  /** How close to the ground the camera may come, in metres. */
  low?: number;
}

const RAD = Math.PI / 180;
const v = new THREE.Vector3();

/** Aim a camera on the flat local map. `ground` is the terrain height under the point looked at. */
export function aimLocal(cam: THREE.PerspectiveCamera, land: Land, p: Pose, ground: number, floor: (x: number, z: number) => number) {
  const [x, z] = toXZ(land, p.lon, p.lat), a = p.az * RAD, e = Math.min(p.el, 89.4) * RAD;
  const y = ground + p.h;
  cam.position.set(x + p.dist * Math.sin(a) * Math.cos(e), y + p.dist * Math.sin(e), z - p.dist * Math.cos(a) * Math.cos(e));
  cam.position.y = Math.max(cam.position.y, floor(cam.position.x, cam.position.z) + (p.low ?? 3));
  cam.up.set(0, 1, 0);
  cam.lookAt(v.set(x, y, z));
}
