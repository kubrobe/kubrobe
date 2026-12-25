/** Street trees and woods: clumps of leaf cards, one shape repeated in many places. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rect } from './atlas';

let leaf: THREE.Texture | undefined;
function leafCard() {
  if (leaf) return leaf;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 1500; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 112, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = 55 + rnd() * 75 + (128 - y) * 0.25;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.283);
    g.fillStyle = `rgb(${(l * 0.78) | 0},${l | 0},${(l * 0.46) | 0})`;
    g.beginPath(); g.ellipse(0, 0, 5 + rnd() * 4, 2.4 + rnd() * 2, 0, 0, 6.283); g.fill(); g.restore();
  }
  leaf = new THREE.CanvasTexture(c);
  leaf.colorSpace = THREE.SRGBColorSpace;
  leaf.anisotropy = 4;
  return leaf;
}

function clump(cards: number, big = 1) {
  const parts: THREE.BufferGeometry[] = [];
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < cards; i++) {
    const y = 1 - (2 * (i + 0.5)) / cards, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    v.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const g = new THREE.PlaneGeometry(1.35 * big, 1.35 * big);
    g.applyQuaternion(q.setFromUnitVectors(z, v.clone().add(new THREE.Vector3(Math.sin(i * 7.1), Math.cos(i * 3.7), Math.sin(i * 5.3)).multiplyScalar(0.7)).normalize()));
    g.translate(v.x * 0.52, v.y * 0.5 + 0.98, v.z * 0.52);
    const p = g.attributes.position!, n = g.attributes.normal!;
    for (let k = 0; k < p.count; k++) { v.set(p.getX(k), p.getY(k) - 0.82, p.getZ(k)).normalize(); n.setXYZ(k, v.x, v.y, v.z); }
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

export function plant(cards: number, spots: Int16Array, rect: Rect, count: number, height: (x: number, z: number) => number, size: [number, number], tint: string, skip: (x: number, z: number) => boolean) {
  const n = Math.min(count, spots.length / 2), ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2;
  const mat = new THREE.MeshStandardMaterial({ map: leafCard(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9 });
  // both faces of a card use the outward normal, so a crown shades like a crown
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  // cut into tiles, so what is off screen is skipped and what is far away is drawn with fewer leaves
  const S = 5, w = rect[1] - rect[0], d = rect[3] - rect[2], tiles: number[][] = Array.from({ length: S * S }, () => []);
  for (let i = 0; i < n; i++) {
    const x = spots[i * 2]! / 4, z = spots[i * 2 + 1]! / 4;
    if (!skip(x + ox, z + oz)) tiles[Math.min(S - 1, Math.max(0, ((x / w + 0.5) * S) | 0)) + S * Math.min(S - 1, Math.max(0, ((z / d + 0.5) * S) | 0))]!.push(i);
  }
  const near = clump(cards), far = clump(5, 1.9), group = new THREE.Group(), pairs: { near: THREE.Mesh; far: THREE.Mesh; x: number; z: number; r: number }[] = [];
  const m = new THREE.Matrix4(), c = new THREE.Color(), base = new THREE.Color(tint);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const list of tiles) {
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(near, mat, list.length);
    list.forEach((i, k) => {
    const x = spots[i * 2]! / 4, z = spots[i * 2 + 1]! / 4;
    const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r2 = (r * 7.13) % 1, h = size[0] + (size[1] - size[0]) * r;
    p.set(x, height(x + ox, z + oz) - 0.2, z); q.setFromAxisAngle(up, r2 * 6.283); s.set(h * (0.42 + 0.16 * r2), h * 0.56, h * (0.42 + 0.16 * r));
    mesh.setMatrixAt(k, m.compose(p, q, s));
    mesh.setColorAt(k, c.copy(base).offsetHSL((r2 - 0.5) * 0.05, (r - 0.5) * 0.12, (r2 - 0.5) * 0.12));
    });
    const thin = new THREE.InstancedMesh(far, mat, list.length);
    thin.instanceMatrix = mesh.instanceMatrix; thin.instanceColor = mesh.instanceColor;
    for (const o of [mesh, thin]) { o.position.set(ox, 0, oz); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); group.add(o); }
    const b = mesh.boundingSphere!;
    pairs.push({ near: mesh, far: thin, x: b.center.x + ox, z: b.center.z + oz, r: b.radius });
  }
  /** Swaps full crowns for thin ones beyond `reach` metres from the camera. */
  const lod = (cam: THREE.Vector3, reach: number) => {
    for (const p of pairs) { const close = Math.hypot(cam.x - p.x, cam.y, cam.z - p.z) - p.r < reach; p.near.visible = close; p.far.visible = !close; }
  };
  return { group, lod };
}
