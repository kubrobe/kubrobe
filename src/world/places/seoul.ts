/** Seoul at night: N Seoul Tower on its hill, Lotte World Tower, and the bridges over the Han. */
import * as THREE from 'three';
import { file } from '../atlas';
import { Kit, canvasTexture, type PlaceContext } from './kit';

export const NAMSAN: [number, number] = [-5455, -16832];
export const LOTTE: [number, number] = [4645, -12535];

/** Light that shows even by day a little, as painted surfaces do, and shines at night. */
const shine = (color: string, day: number, power: number, night: { value: number }, map?: THREE.Texture) => {
  const m = new THREE.MeshStandardMaterial({ color: '#30343a', roughness: 0.4, metalness: 0.3, emissive: color, ...(map && { emissiveMap: map }) });
  m.onBeforeCompile = (s) => { s.uniforms.uNight = night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ${day.toFixed(3)} + uNight * ${power.toFixed(2)};`); };
  m.customProgramCacheKey = () => `shine${day}${power}${map ? 'm' : ''}`;
  return m;
};

export function namsan(ctx: PlaceContext) {
  const k = new Kit(ctx);
  const concrete = new THREE.MeshStandardMaterial({ color: '#cfccc4', roughness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: '#b9bdc2', roughness: 0.4, metalness: 0.6 });
  const wash = canvasTexture(8, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#777'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.fillRect(0, 0, 8, 256); }, false);
  const shaft = shine('#4f8dff', 0, 1.35, ctx.night, wash); shaft.color.set('#cfccc4'); shaft.roughness = 0.75; shaft.metalness = 0;
  const windows = shine('#ffd39a', 0.02, 2.4, ctx.night), rim = shine('#bfe0ff', 0.05, 5, ctx.night), beacon = shine('#ff3a28', 0.1, 9, ctx.night);
  const g = new THREE.CylinderGeometry(4.6, 6.4, 118, 32, 1, true); g.translate(0, 59, 0); k.put(shaft, g);
  // base building and terraces
  k.tube(concrete, 26, 26, 5, 0, -1, 0, 48); k.tube(windows, 20, 20, 4, 0, 4, 0, 48, true); k.tube(concrete, 22, 22, 0.9, 0, 8, 0, 48); k.tube(concrete, 34, 34, 1, 0, -2, 0, 48);
  // the stacked observation decks
  const deck = (y: number, r: number, h: number) => { k.lathe(concrete, [[4.6, y - 5], [r * 0.93, y], [r, y + 0.7]], 0, 0, 0, 48); k.tube(windows, r * 0.985, r, h, 0, y + 0.7, 0, 48, true); k.lathe(concrete, [[r, y + 0.7 + h], [r * 1.05, y + 1.3 + h], [r * 0.95, y + 2.6 + h], [4, y + 3.2 + h]], 0, 0, 0, 48); k.tube(rim, r * 1.055, r * 1.055, 0.3, 0, y + 1.1 + h, 0, 48, true); for (let i = 0; i < 32; i++) k.beam(concrete, [Math.cos(i * 0.19635) * r * 1.01, y + 0.7, Math.sin(i * 0.19635) * r * 1.01], [Math.cos(i * 0.19635) * r * 1.01, y + 0.7 + h, Math.sin(i * 0.19635) * r * 1.01], 0.13, 4); };
  deck(112, 12.5, 3); deck(119, 14, 3.4); deck(126.5, 13, 3);
  k.tube(concrete, 7.5, 6.5, 6, 0, 133, 0, 32); k.tube(steel, 3.2, 2.6, 14, 0, 139, 0, 20);
  for (const y of [143, 147, 151]) k.tube(steel, 4.4, 4.4, 0.5, 0, y, 0, 24);
  // mast
  const n = 4, at = (r: number, y: number, i: number): THREE.Vector3Tuple => [Math.cos(i * 1.5708 + 0.785) * r, y, Math.sin(i * 1.5708 + 0.785) * r];
  for (let s = 0; s < 16; s++) { const a = 153 + s * 4.4, b = a + 4.4, ra = 2.1 - s * 0.11, rb = ra - 0.11; for (let i = 0; i < n; i++) { k.beam(steel, at(ra, a, i), at(rb, b, i), 0.17, 4); k.beam(steel, at(ra, a, i), at(rb, b, i + 1), 0.09, 4); k.beam(steel, at(ra, a, i), at(ra, a, i + 1), 0.09, 4); } }
  k.tube(steel, 0.3, 0.12, 16, 0, 222, 0, 8);
  for (const y of [176, 200, 222, 236]) { const b = new THREE.SphereGeometry(0.75, 10, 8); b.translate(0, y, 0); k.put(beacon, b); }
  return k.finish();
}

export function lotte(ctx: PlaceContext) {
  const k = new Kit(ctx);
  const glow = canvasTexture(256, 1024, (g) => {
    let s = 17; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#05070a'; g.fillRect(0, 0, 256, 1024);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) if (r() < 0.34) { const v = 90 + r() * 165; g.fillStyle = `rgb(${v | 0},${(v * 0.86) | 0},${(v * 0.66) | 0})`; g.fillRect(x * 4, y * 4 + 1, 3, 2); }
  }, false);
  const glass = shine('#ffffff', 0, 1.7, ctx.night, glow); glass.color.set('#6f8aa0'); glass.roughness = 0.12; glass.metalness = 0.75;
  const seam = shine('#dfe9ff', 0.03, 1.3, ctx.night), beacon = shine('#ff3a28', 0.1, 10, ctx.night);
  const H = 555, half = (t: number) => 35 * Math.pow(1 - 0.93 * Math.pow(t, 2.2), 0.62), N = 40, S = 64, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= S; i++) { const t = j / N, a = (i / S) * 6.28319, c = Math.cos(a), s = Math.sin(a), e = 0.55, r = half(t); pos.push(Math.sign(c) * Math.pow(Math.abs(c), e) * r, H * t, Math.sign(s) * Math.pow(Math.abs(s), e) * r); uv.push(i / S, t); }
  for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.put(glass, g);
  // the bright seam that runs up two sides and splits the crown
  for (const s of [-1, 1]) for (let j = 0; j < N; j++) { const a = j / N, b = (j + 1) / N; k.beam(seam, [0, H * a, s * (half(a) + 0.35)], [0, H * b, s * (half(b) + 0.35)], 0.55, 6); }
  for (const y of [0.4, 0.62, 0.8]) { const r = half(y); for (const s of [-1, 1]) { k.beam(seam, [-r, H * y, s * (r + 0.2)], [r, H * y, s * (r + 0.2)], 0.3, 4); k.beam(seam, [s * (r + 0.2), H * y, -r], [s * (r + 0.2), H * y, r], 0.3, 4); } }
  const b = new THREE.SphereGeometry(1.6, 10, 8); b.translate(0, H + 2, 0); k.put(beacon, b);
  k.box(glass, 150, 42, 120, -120, 0, 30);
  return k.finish();
}

/** Decks, piers and strings of lamps along the mapped line of each bridge. Coordinates are the map's own. */
export async function bridges(ctx: PlaceContext) {
  const list = (await (await fetch(file('han.json'))).json()) as number[][], k = new Kit(ctx);
  const deck = new THREE.MeshStandardMaterial({ color: '#8b8a86', roughness: 0.85 }), pier = new THREE.MeshStandardMaterial({ color: '#a19d94', roughness: 0.9 });
  const bulb = shine('#ffbe78', 0.02, 7, ctx.night), flow = shine('#ffd9a8', 0.0, 0.55, ctx.night), tail = shine('#ff5a34', 0.0, 0.5, ctx.night), edge = [shine('#7fb4ff', 0.02, 2.6, ctx.night), shine('#8fe0c4', 0.02, 2.2, ctx.night), shine('#ffcf8a', 0.02, 2.6, ctx.night)];
  const [ox, oz] = [-2000, -14000], up = 17;
  list.forEach((b, q) => {
    const w = b[0]!, rail = b[1] === 1;
    let run = 0;
    for (let i = 2; i + 3 < b.length; i += 2) {
      const x0 = b[i]!, z0 = b[i + 1]!, x1 = b[i + 2]!, z1 = b[i + 3]!, l = Math.hypot(x1 - x0, z1 - z0);
      if (l < 1) continue;
      const dx = (x1 - x0) / l, dz = (z1 - z0) / l, a = Math.atan2(-dz, dx), cx = (x0 + x1) / 2 - ox, cz = (z0 + z1) / 2 - oz, y = ctx.height(-1500, -14300) + up;
      k.box(deck, l + 1, 2.2, w, cx, y - 2.2, cz, a);
      if (!rail) { k.box(flow, l, 0.12, w * 0.3, cx - dz * w * 0.22, y + 0.02, cz + dx * w * 0.22, a); k.box(tail, l, 0.12, w * 0.3, cx + dz * w * 0.22, y + 0.02, cz - dx * w * 0.22, a); }
      for (const s of [-1, 1]) k.box(edge[q % 3]!, l, 0.5, 0.35, cx - dz * s * (w / 2 + 0.1), y - 1.5, cz + dx * s * (w / 2 + 0.1), a);
      const step = 34;
      for (let d = step - (run % step); d < l; d += step) {
        const px = x0 + dx * d - ox, pz = z0 + dz * d - oz;
        if (!rail) for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(0.55, 6, 5); g.translate(px - dz * s * w * 0.5, y + 9, pz + dx * s * w * 0.5); k.put(bulb, g); }
        if (Math.round((run + d) / step) % 2 === 0) k.box(pier, 3, up + 8, w * 0.7, px, y - up - 9, pz, a);
      }
      run += l;
    }
  });
  const g = k.finish(false);
  g.position.set(ox, 0, oz);
  const holder = new THREE.Group(); holder.add(g);
  return holder;
}
