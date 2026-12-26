/** What stands about on real streets: parked cars and lamp posts, placed along the mapped roads. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rect } from './atlas';
import { lamp } from './places/kit';
import { park } from './places/car';

export const PAINT = ['#e9e9e6', '#e9e9e6', '#e9e9e6', '#d9dadb', '#8d9196', '#1c1d20', '#e9e9e6', '#33363a', '#5a1f1b', '#d9dadb', '#24405f', '#a89a80'];

function box(w: number, h: number, d: number, y: number, z = 0, taper = 1, color = 1) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * (1 - (1 - taper) * 0.4)); p.setZ(i, p.getZ(i) * taper); }
  g.translate(0, y + h / 2, z);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(p.count * 3).fill(color), 3));
  g.computeVertexNormals();
  return g;
}

/** A small saloon car, about 4.4 m long, nose along +z. */
const car = () => mergeGeometries([
  box(1.76, 0.62, 4.4, 0.28, 0, 0.97), box(1.64, 0.55, 2.3, 0.9, -0.2, 0.62, 0.12), box(1.3, 0.06, 1.35, 1.45, -0.22),
  ...[-1.35, 1.35].map((z) => box(1.84, 0.58, 0.64, 0, z, 0.8, 0.04)),
])!;
const post = () => mergeGeometries([box(0.3, 0.7, 0.3, 0, 0, 0.9, 0.8), new THREE.CylinderGeometry(0.045, 0.085, 7.9, 7).translate(0, 3.95, 0).toNonIndexed(), box(0.06, 0.06, 1.5, 7.86, 0.7)].map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of ['uv', 'color']) q.deleteAttribute(n); return q; }))!;

export function furnish(land: 'uz' | 'kr', things: { cars: Int16Array; lamps: Int16Array }, rect: Rect, height: (x: number, z: number) => number, night: { value: number }, limit: number, skip: (x: number, z: number) => boolean, near: (x: number, z: number) => boolean) {
  const ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2, group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const spots = (list: Int16Array, max: number) => {
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < list.length / 3 && out.length < max; i++) {
      const x = list[i * 3]! / 4, z = list[i * 3 + 1]! / 4;
      if (!skip(x + ox, z + oz)) out.push([x, height(x + ox, z + oz), z, (list[i * 3 + 2]! / 256) * Math.PI * 2]);
    }
    return out;
  };
  const stand = (geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number, number][], lift: number, paint?: boolean) => {
    if (!at.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, at.length);
    at.forEach(([x, y, z, a], i) => {
      mesh.setMatrixAt(i, m.compose(p.set(x, y + lift, z), q.setFromAxisAngle(up, a), one));
      if (paint) mesh.setColorAt(i, c.set(PAINT[(i * 7 + 3) % PAINT.length]!));
    });
    mesh.position.set(ox, 0, oz);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  };
  // cars by the places the maps open on are modelled, the rest are simple shapes
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.1 }), cars = spots(things.cars, limit), here = cars.filter(([x, , z]) => near(x + ox, z + oz));
  if (here.length) group.add(park(land, here.map(([x, y, z, a], i) => ({ m: new THREE.Matrix4().compose(new THREE.Vector3(x + ox, y + 0.16, z + oz), new THREE.Quaternion().setFromAxisAngle(up, a), one), c: new THREE.Color(PAINT[(i * 7 + 3) % PAINT.length]!) })), false));
  stand(car(), paint, cars.filter((c) => !here.includes(c)), 0.2, true);
  const lamps = spots(things.lamps, limit);
  stand(post(), new THREE.MeshStandardMaterial({ color: '#9a9ea1', roughness: 0.5, metalness: 0.3 }), lamps, 0);
  // the lit head, and the pool of light it throws on the road
  const bulbs = glow(lamps.map(([x, y, z, a]) => ({ x: x + ox, y, z: z + oz, a, high: 7.75, out: 1.45, wide: 17 })), night);
  group.add(bulbs);
  return { group, tick: () => { bulbs.visible = night.value > 0.12; } };
}

/** Lit lamps: each a bright head and a warm pool on the ground below it. `out` is how far the arm reaches along the lamp's heading. */
export function glow(at: { x: number; y: number; z: number; a: number; high: number; out: number; wide: number }[], night: { value: number }) {
  const all = new THREE.Group(); if (!at.length) return all;
  const head = lamp(new THREE.MeshStandardMaterial({ color: '#8a8d90', roughness: 0.5 }), night, '#ffbb70', 9);
  const pool = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: night }, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float uNight; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.55, 0.2) * pow(max(0.0, 1.0 - d), 2.0) * 0.95 * uNight, 1.0); }',
  });
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.13, 0.56), head, at.length), pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pool, at.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  at.forEach((l, i) => {
    const x = l.x + Math.sin(l.a) * l.out, z = l.z + Math.cos(l.a) * l.out; q.setFromAxisAngle(up, l.a);
    heads.setMatrixAt(i, m.compose(p.set(x, l.y + l.high, z), q, s.setScalar(l.wide > 12 ? 1 : 0.55))); pools.setMatrixAt(i, m.compose(p.set(x, l.y + 0.35, z), q, s.set(l.wide, 1, l.wide)));
  });
  for (const o of [heads, pools]) { o.computeBoundingSphere(); o.userData['soft'] = true; all.add(o); }
  return all;
}
