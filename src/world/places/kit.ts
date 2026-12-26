/** Small tools the hand-made places share: collect shapes per material, then draw each material once. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface PlaceContext {
  /** Terrain height at world x, z. */
  height: (x: number, z: number) => number;
  /** Height of the drawn ground, for things that lie flat on it. */
  surface: (x: number, z: number) => number;
  /** Shared switch: 0 by day, 1 at night. Lamps and windows follow it. */
  night: { value: number };
  noise: THREE.Texture;
  /** Photographed grass, earth, asphalt and paving, one per layer. */
  ground: THREE.DataArrayTexture;
  /** False on phones: skip the finest parts. */
  fine: boolean;
  renderer: THREE.WebGLRenderer;
  /** Middle of a town's map, where its lists of roads and trees count from. */
  townCentre: (id: string) => [number, number];
  /** Plants trees at these map positions, x and z in turn. */
  plant: (at: number[], season: 'uz' | 'kr' | 'winter', size: [number, number], bush?: boolean) => THREE.Object3D;
  /** Walls with real windows (facade.ts) for shapes whose uv is in metres: the style, a number that varies it, floors. */
  wall: (style: number, seed: number, floors?: number) => THREE.MeshStandardMaterial;
  /** The driving lane nearest to x, z on a road wide enough for a bus, with the way it runs. */
  lane: (x: number, z: number) => { x: number; z: number; dx: number; dz: number } | undefined;
}

export class Kit {
  group = new THREE.Group();
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  constructor(public ctx: PlaceContext) {}

  /** Adds a shape. Everything is brought to position + normal + uv so shapes can be joined. */
  put(mat: THREE.Material, g: THREE.BufferGeometry, mx?: THREE.Matrix4) {
    if (mx) g.applyMatrix4(mx);
    const p = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') p.deleteAttribute(k);
    if (!p.attributes.uv) p.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((p.attributes.position!.count) * 2), 2));
    (this.buckets.get(mat) ?? this.buckets.set(mat, []).get(mat)!).push(p);
  }
  at(x: number, y: number, z: number, ry = 0) {
    return this.m.compose(new THREE.Vector3(x, y, z), this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1)).clone();
  }
  /** A box standing on y, centred on x and z, with uvs in metres. */
  box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv!, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 24; i++) uv.setXY(i, uv.getX(i) * s[i >> 2]![0]!, uv.getY(i) * s[i >> 2]![1]!);
    g.translate(0, h / 2, 0);
    this.put(mat, g, this.at(x, y, z, ry));
  }
  tube(mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 20, open = false) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open);
    const uv = g.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6.283 * Math.max(r0, r1), uv.getY(i) * h);
    g.translate(x, y + h / 2, z);
    this.put(mat, g);
  }
  /** A straight member between two points. */
  beam(mat: THREE.Material, a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r: number, seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true);
    g.applyQuaternion(this.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    this.put(mat, g);
  }
  /** A turned shape from [radius, height] points. */
  lathe(mat: THREE.Material, pts: [number, number][], x: number, y: number, z: number, seg = 32) {
    const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg);
    g.translate(x, y, z);
    this.put(mat, g);
  }
  /** Joins everything collected so far into one mesh per material. */
  finish(shadow = true) {
    for (const [mat, list] of this.buckets) {
      const g = mergeGeometries(list);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = shadow && !mat.transparent; mesh.receiveShadow = shadow;
      this.group.add(mesh);
      list.forEach((x) => x.dispose());
    }
    this.buckets.clear();
    return this.group;
  }
}

/** A flat sheet that follows the ground: a grid cut from x0..x1, z0..z1 round `at`, turned by `ry`, lifted by `lift`. uv is in metres. */
export function drape(ctx: PlaceContext, at: readonly [number, number], x0: number, x1: number, z0: number, z1: number, ry: number, lift: number, step = 4) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step)), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz), p = g.attributes.position!, u = g.attributes.uv!, base = ctx.height(...at), c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) + (x0 + x1) / 2, b = -p.getY(i) + (z0 + z1) / 2, x = a * c + b * s, z = -a * s + b * c;
    u.setXY(i, a - x0, b - z0); p.setXYZ(i, x, ctx.surface(x + at[0], z + at[1]) - base + lift, z);
  }
  g.computeVertexNormals();
  return g;
}

export const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = true, color = true) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

/** A material whose glow follows the night: `glow` is a colour, and may carry a picture of what is lit. */
export function lamp(m: THREE.MeshStandardMaterial, night: { value: number }, glow: string, power: number, map?: THREE.Texture) {
  m.emissive.set(glow);
  if (map) m.emissiveMap = map;
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = night;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uNight * ${power.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `lamp${power}${map ? 'm' : ''}`;
  return m;
}
