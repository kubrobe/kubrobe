/** Ajou University in Suwon: every campus building on its mapped footprint, floor by floor. */
import * as THREE from 'three';
import { file } from '../atlas';
import { Kit, canvasTexture, lamp, type PlaceContext } from './kit';

export const SUWON: [number, number] = [-350, 13050];

export async function suwon(ctx: PlaceContext) {
  const list = (await (await fetch(file('campus.json'))).json()) as number[][], k = new Kit(ctx), base = ctx.height(...SUWON);
  const grain = (a: string, b: string) => { const t = canvasTexture(256, 256, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 256); let s = 6; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? b : 'rgba(255,250,240,.08)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 5, 1 + r() * 3); } }); t.repeat.set(1 / 8, 1 / 8); return t; };
  const bands = [['#b7a58f', 'rgba(70,50,36,.13)'], ['#a98672', 'rgba(60,34,24,.16)'], ['#c4bcae', 'rgba(60,50,40,.12)'], ['#9c7560', 'rgba(50,28,20,.18)']].map(([a, b]) => new THREE.MeshStandardMaterial({ map: grain(a!, b!), roughness: 0.88 }));
  const pillar = bands.map((b) => { const m = b.clone(); m.color.set('#e6e0d8'); return m; });
  const roof = new THREE.MeshStandardMaterial({ map: grain('#7d807a', 'rgba(40,44,40,.16)'), roughness: 0.95 });
  const plant = new THREE.MeshStandardMaterial({ color: '#b9b7b0', roughness: 0.7, metalness: 0.2 });
  // a room behind each pane: some lit, some with blinds down
  const cells = (lit: boolean) => { const t = canvasTexture(512, 256, (g) => {
    let s = 21; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) {
      const on = r(), X = x * 32, Yy = y * 64;
      if (lit) { g.fillStyle = on < 0.55 ? `rgb(${255},${190 + ((r() * 50) | 0)},${120 + ((r() * 90) | 0)})` : '#080a0c'; g.fillRect(X, Yy, 32, 64); if (on < 0.55) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X, Yy + 40, 32, 24); } }
      else { const v = 34 + r() * 34; g.fillStyle = `rgb(${v | 0},${(v * 1.16) | 0},${(v * 1.26) | 0})`; g.fillRect(X, Yy, 32, 64); if (r() < 0.35) { g.fillStyle = 'rgba(206,200,186,.75)'; g.fillRect(X, Yy, 32, 12 + r() * 40); } }
      g.fillStyle = lit ? '#050505' : '#8f8c86'; g.fillRect(X, Yy, 2, 64); g.fillRect(X, Yy + 20, 32, 2);
    }
  }); t.repeat.set(1 / 25.6, 1 / 14.4); return t; };
  const glass = lamp(new THREE.MeshStandardMaterial({ map: cells(false), roughness: 0.14, metalness: 0.45 }), ctx.night, '#ffffff', 2.6, cells(true));

  const wallAlong = (m: THREE.Material, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, out: number, thick: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, nx = dz, nz = -dx, o = out - thick / 2;
    k.box(m, l + thick * 0.9, y1 - y0, thick, (x0 + x1) / 2 + nx * o, y0, (z0 + z1) / 2 + nz * o, Math.atan2(-dz, dx));
  };
  list.forEach((b, i) => {
    const floors = b[0]!, n = (b.length - 1) / 2, P = Array.from({ length: n }, (_, j) => [b[1 + j * 2]! / 10, b[2 + j * 2]! / 10] as const), F = 3.6, h = floors * F, q = i % 4;
    let lo = Infinity, hi = -Infinity;
    for (const [x, z] of P) { const y = ctx.height(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const y0 = lo - base - 1, foot = hi - base + 0.3, L = P.map(([x, z]) => [x - SUWON[0], z - SUWON[1]] as const);
    // core with glass all the way up, then the floor bands and pillars in front of it
    const shape = new THREE.Shape(L.map(([x, z]) => new THREE.Vector2(x, -z))), top = foot + h;
    const cap = new THREE.ShapeGeometry(shape); cap.rotateX(-Math.PI / 2); cap.translate(0, top + 0.02, 0); k.put(roof, cap);
    for (let e = 0; e < n; e++) {
      const [x0, z0] = L[e]!, [x1, z1] = L[(e + 1) % n]!, l = Math.hypot(x1 - x0, z1 - z0);
      if (l < 0.6) continue;
      const g = new THREE.PlaneGeometry(l, top - y0), uv = g.attributes.uv!;
      for (let v = 0; v < 4; v++) uv.setXY(v, uv.getX(v) * l, uv.getY(v) * (top - y0) - (foot - y0) + 0.9);
      g.applyMatrix4(k.at((x0 + x1) / 2, (y0 + top) / 2, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
      k.put(glass, g);
      wallAlong(bands[q]!, x0, z0, x1, z1, y0, foot + 0.5, 0.35, 0.5);
      if (ctx.fine || l > 9) for (let f = 1; f <= floors; f++) wallAlong(bands[q]!, x0, z0, x1, z1, foot + f * F - 0.75, foot + f * F + (f === floors ? 1.0 : 0.62), 0.5, 0.62);
      const bays = Math.max(1, Math.round(l / (ctx.fine ? 5.4 : 9)));
      for (let c = 0; c <= bays; c++) { const t = c / bays, a = Math.atan2(-(z1 - z0), x1 - x0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l; k.box(pillar[q]!, 0.55, top - y0 - 0.6, 0.62, x0 + (x1 - x0) * t + nx * 0.36, y0, z0 + (z1 - z0) * t + nz * 0.36, a); }
    }
    // machine rooms on the roof
    const cx = L.reduce((s, p) => s + p[0], 0) / n, cz = L.reduce((s, p) => s + p[1], 0) / n;
    if (floors > 3) { const [x0, z0] = L[0]!, [x1, z1] = L[1]!, a = Math.atan2(-(z1 - z0), x1 - x0); k.box(bands[q]!, 9, 3.4, 6, cx, top, cz, a); for (let j = 0; j < 4; j++) k.box(plant, 1.8, 1.4, 1.2, cx + Math.cos(a) * (8 + j * 2.4), top, cz - Math.sin(a) * (8 + j * 2.4), a); }
  });
  return k.finish();
}
