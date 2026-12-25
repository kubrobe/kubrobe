/** Tashkent on the way out of town: Amir Temur square with Hotel Uzbekistan, and the TV Tower. */
import * as THREE from 'three';
import { Kit, canvasTexture, lamp, type PlaceContext } from './kit';

/** The hotel, the statue in the middle of the square, and the tower, in the local map. */
export const HOTEL: [number, number] = [-1440, -62495];
export const SQUARE: [number, number] = [-1713, -62474];
export const TOWER: [number, number] = [-1295, -66296];

export function square(ctx: PlaceContext) {
  const k = new Kit(ctx), g0 = ctx.height(...SQUARE), hx = HOTEL[0] - SQUARE[0], hz = HOTEL[1] - SQUARE[1], hy = ctx.height(...HOTEL) - g0;
  const white = new THREE.MeshStandardMaterial({ color: '#e4ddcd', roughness: 0.8 });
  const shade = new THREE.MeshStandardMaterial({ color: '#b9ad97', roughness: 0.85 });
  const glass = lamp(new THREE.MeshStandardMaterial({ color: '#27343e', roughness: 0.18, metalness: 0.4 }), ctx.night, '#ffcf8f', 1.4);
  const bronze = new THREE.MeshStandardMaterial({ color: '#4d4a35', roughness: 0.42, metalness: 0.75 });
  const granite = new THREE.MeshStandardMaterial({ color: '#8a4a3c', roughness: 0.4 });
  // Hotel Uzbekistan stands like an open book: two leaves of seventeen floors behind a carved concrete screen.
  const screen = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#2c3236'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#e6decc'; g.fillRect(0, 0, 256, 34); g.fillRect(0, 0, 30, 256); g.fillRect(226, 0, 30, 256); g.fillRect(118, 34, 20, 222);
    for (const x of [30, 138]) { g.beginPath(); g.moveTo(x, 34); g.lineTo(x + 88, 34); g.lineTo(x + 88, 92); g.quadraticCurveTo(x + 62, 74, x + 44, 44); g.quadraticCurveTo(x + 26, 74, x, 92); g.fill(); }
    g.fillStyle = 'rgba(80,66,46,.3)'; g.fillRect(0, 30, 256, 6); g.fillRect(224, 0, 4, 256); g.fillRect(28, 34, 4, 222);
  });
  screen.repeat.set(1 / 3.4, 1 / 3.5);
  const facade = new THREE.MeshStandardMaterial({ map: screen, roughness: 0.75 });
  const H = 60, leaf = 47, D = 13, face = Math.PI; // the open side looks west, over the square
  for (const s of [-1, 1]) {
    const a = face + s * 0.24, ry = Math.PI / 2 + s * 0.24, cx = hx + Math.sin(0) + Math.cos(a) * 0 + (s === -1 ? 0 : 0), ux = -Math.sin(s * 0.24) * -1, uz = Math.cos(s * 0.24);
    const mx = cx + (s * leaf / 2) * ux * s * -1, mz = hz + (s * leaf) / 2 * uz;
    k.box(facade, leaf, H, D, mx, hy + 8, mz, ry);
    k.box(white, leaf + 0.6, 3.4, D + 1.2, mx, hy + 8 + H, mz, ry); k.box(white, leaf + 0.6, 1.2, D + 1.2, mx, hy + 7.4, mz, ry);
    k.box(glass, leaf - 2, 6.6, D - 1.4, mx, hy + 0.6, mz, ry);
    for (let i = 0; i <= 9; i++) { const o = (i / 9 - 0.5) * (leaf - 1); k.box(white, 0.9, 8, D + 1, mx + Math.cos(ry) * o, hy, mz - Math.sin(ry) * o, ry); }
    const ex = mx + Math.cos(ry) * -s * (leaf / 2 + 0.3), ez = mz - Math.sin(ry) * -s * (leaf / 2 + 0.3); k.box(white, 0.9, H + 9, D + 1.4, ex, hy, ez, ry);
  }
  k.box(white, 7, H + 13, 15, hx + 1, hy, hz); k.box(shade, 16, 5, 22, hx + 3, hy + H + 11, hz);
  k.box(white, 34, 0.9, 58, hx - 16, hy + 6.6, hz); k.box(glass, 30, 6, 54, hx - 15, hy + 0.5, hz);
  // the rider in the middle of the square, on his tall base
  k.tube(granite, 13, 12, 0.6, 0, 0, 0, 48); k.tube(granite, 9, 9, 0.6, 0, 0.6, 0, 48);
  k.box(granite, 6.5, 6.4, 3.8, 0, 1.2, 0); k.box(shade, 7.4, 0.5, 4.6, 0, 7.6, 0);
  const cap = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r0: number, r1: number) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), 12, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); k.put(bronze, g);
  };
  const ball = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const g = new THREE.SphereGeometry(1, 16, 12); g.scale(sx, sy, sz); g.translate(x, y, z); k.put(bronze, g); };
  ball(0, 11.2, 0, 2.2, 1.0, 0.85); ball(-1.5, 11.4, 0, 1.0, 1.05, 0.85); ball(1.4, 11.3, 0, 1.05, 1.1, 0.9);
  cap([1.9, 11.7, 0], [3.0, 13.6, 0], 0.75, 0.42); cap([2.8, 13.7, 0], [4.0, 13.1, 0], 0.42, 0.22);
  for (const [x, z, y, f] of [[-1.7, 0.5, 8.1, -0.2], [-1.8, -0.5, 8.1, 0.5], [1.7, 0.5, 8.1, 0.4], [1.8, -0.5, 9.4, 1.2]] as const) cap([x, 10.8, z], [x + f, y, z], 0.36, 0.17);
  cap([-2.4, 11.6, 0], [-3.4, 9.6, 0], 0.3, 0.1);
  cap([0, 11.6, 0], [0.1, 13.9, 0], 0.62, 0.52); ball(0.15, 14.5, 0, 0.36, 0.44, 0.36); cap([0.1, 13.5, 0.4], [1.5, 13.8, 0.9], 0.2, 0.14); cap([0, 13.8, 0], [-1.6, 11.4, 0], 0.6, 1.0);
  return k.finish();
}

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
