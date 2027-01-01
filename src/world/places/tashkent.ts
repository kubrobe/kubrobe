/** Tashkent on the way out of town: where Amir Temur square is, and the TV Tower. The square itself is in square.ts. */
import * as THREE from 'three';
import { Kit, lamp, type PlaceContext } from './kit';

/** The hotel, the statue in the middle of the square, and the tower, in the local map. */
export const HOTEL: [number, number] = [-1440, -62495];
export const SQUARE: [number, number] = [-1713, -62474];
export const TOWER: [number, number] = [-1295, -66296];

export function tower(ctx: PlaceContext) {
  const k = new Kit(ctx);
  const steel = new THREE.MeshStandardMaterial({ color: '#cfd2d4', roughness: 0.45, metalness: 0.55 });
  const white = new THREE.MeshStandardMaterial({ color: '#e9e6de', roughness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: '#b2382c', roughness: 0.6 });
  const glass = lamp(new THREE.MeshStandardMaterial({ color: '#25455c', roughness: 0.12, metalness: 0.6 }), ctx.night, '#ffd9a0', 1.6);
  const n = 6, ring = (r: number, y: number, i: number, o = 0): THREE.Vector3Tuple => [Math.cos(((i + o) / n) * 6.2832) * r, y, Math.sin(((i + o) / n) * 6.2832) * r];
  // lattice shaft, narrowing in steps
  const lattice = (r0: number, r1: number, y0: number, y1: number, steps: number, m: (i: number) => THREE.Material, w: number) => {
    for (let s = 0; s < steps; s++) {
      const a = y0 + ((y1 - y0) * s) / steps, b = y0 + ((y1 - y0) * (s + 1)) / steps, ra = r0 + ((r1 - r0) * s) / steps, rb = r0 + ((r1 - r0) * (s + 1)) / steps, mat = m(s);
      for (let i = 0; i < n; i++) {
        k.beam(mat, ring(ra, a, i), ring(rb, b, i), w, 6); k.beam(mat, ring(ra, a, i), ring(ra, a, i + 1), w * 0.6, 4);
        k.beam(mat, ring(ra, a, i), ring(rb, b, i + 1), w * 0.45, 4); k.beam(mat, ring(ra, a, i + 1), ring(rb, b, i), w * 0.45, 4);
      }
    }
  };
  lattice(8, 6.2, 0, 196, 22, () => steel, 0.55); k.tube(white, 3, 2.6, 196, 0, 0, 0, 16);
  lattice(4.4, 2.6, 196, 290, 13, (i) => (Math.floor(i / 2) % 2 ? white : red), 0.36);
  lattice(1.7, 0.9, 290, 345, 9, (i) => (Math.floor(i / 2) % 2 ? white : red), 0.24); k.tube(red, 0.5, 0.16, 30, 0, 345, 0, 8);
  // three raking legs that meet the shaft below the lower pod
  for (let q = 0; q < 3; q++) {
    const a = (q / 3) * 6.2832 + 0.5, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-dir.z, 0, dir.x);
    const pt = (t: number, s: number, o: number): THREE.Vector3Tuple => { const r = 46 * (1 - t) + 6 * t + o, w = 3.2 * (1 - t) + 1.6 * t; return [dir.x * r + side.x * s * w, 94 * t, dir.z * r + side.z * s * w]; };
    for (let i = 0; i < 12; i++) {
      const t0 = i / 12, t1 = (i + 1) / 12;
      for (const s of [-1, 1]) for (const o of [-2, 2]) k.beam(steel, pt(t0, s, o), pt(t1, s, o), 0.62, 6);
      k.beam(steel, pt(t0, -1, 2), pt(t1, 1, 2), 0.3, 4); k.beam(steel, pt(t0, 1, 2), pt(t1, -1, 2), 0.3, 4); k.beam(steel, pt(t0, 1, -2), pt(t1, 1, 2), 0.3, 4); k.beam(steel, pt(t0, -1, 2), pt(t1, -1, -2), 0.3, 4);
    }
  }
  const pod = (y: number, r: number, h: number) => {
    k.lathe(white, [[6, y - 3], [r * 0.86, y], [r, y + 0.8]], 0, 0, 0, 48); k.lathe(glass, [[r, y + 0.8], [r * 1.05, y + h * 0.7]], 0, 0, 0, 48);
    k.lathe(white, [[r * 1.05, y + h * 0.7], [r * 1.08, y + h * 0.78], [r * 0.9, y + h], [3, y + h + 1.4]], 0, 0, 0, 48);
    for (let i = 0; i < 24; i++) k.beam(white, [Math.cos(i * 0.2618) * r * 1.005, y + 0.8, Math.sin(i * 0.2618) * r * 1.005], [Math.cos(i * 0.2618) * r * 1.055, y + h * 0.7, Math.sin(i * 0.2618) * r * 1.055], 0.13, 4);
  };
  pod(94, 12, 6); pod(103, 14, 7); pod(112, 11, 6); pod(218, 6.5, 5);
  k.box(white, 34, 6, 34, 0, 0, 0); k.box(glass, 34.4, 3.4, 34.4, 0, 1.4, 0); k.tube(white, 40, 40, 0.8, 0, 0, 0, 64);
  return k.finish();
}
