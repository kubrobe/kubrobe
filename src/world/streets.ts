/** What stands about on real streets: parked cars and lamp posts, placed along the mapped roads. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rect } from './atlas';
import { carGeometry } from './places/car';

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
const post = () => mergeGeometries([box(0.16, 8, 0.16, 0), box(0.1, 0.1, 1.5, 7.9, 0.7)])!;

export function furnish(things: { cars: Int16Array; lamps: Int16Array }, rect: Rect, height: (x: number, z: number) => number, night: { value: number }, limit: number, skip: (x: number, z: number) => boolean, near: (x: number, z: number) => boolean) {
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
  // cars by the places the flight stops at are modelled, the rest are simple shapes
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35 }), cars = spots(things.cars, limit), here = cars.filter(([x, , z]) => near(x + ox, z + oz));
  stand(carGeometry(false), paint, here, 0.2, true); stand(car(), paint, cars.filter((c) => !here.includes(c)), 0.2, true);
  const lamps = spots(things.lamps, limit);
  stand(post(), new THREE.MeshStandardMaterial({ color: '#55585a', roughness: 0.6, metalness: 0.6 }), lamps, 0);
  // the lit head, and the pool of light it throws on the road
  const head = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.8) });
  const pool = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: night }, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float uNight; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.55, 0.2) * pow(max(0.0, 1.0 - d), 2.0) * 0.55 * uNight, 1.0); }',
  });
  const bulbs = new THREE.Group(), before = group.children.length;
  stand(box(0.5, 0.16, 0.7, 7.75, 1.45), head, lamps, 0);
  stand(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(0, 0, 2), pool, lamps, 0.5);
  for (const o of group.children.slice(before)) { o.castShadow = o.receiveShadow = false; bulbs.add(o); }
  group.add(bulbs);
  return { group, tick: () => { bulbs.visible = night.value > 0.2; } };
}
