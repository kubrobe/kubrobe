/**
 * A corner of a small Uzbek town: a new playground on the old open lot, two-storey houses painted
 * orange, mint and yellow around it, wires over everything, winter trees. Set on a neutral spot and
 * turned to suit the light; no house is marked.
 */
import * as THREE from 'three';
import { Kit, canvasTexture, lamp, type PlaceContext } from './kit';
import { Threads, threadMaterial, watch } from './threads';
import { bare, conifer, random, scrub, stand } from './plants';
import { mixedGround, pavers, plaster, rough, rubber, sheets } from './surfaces';
import { balcony, brick, chimney, fill, hip, wall, wallAt, type Opening, type Skin } from './house';
import { carGeometry } from './car';
import { glow } from '../streets';

export const HOOD: [number, number] = [-9690, 59277];
/** How the block is turned, and the box it fills: x0, x1, z0, z1 in its own metres. */
const TURN = 2.13, BOX = [-104, 78, -66, 84] as const;
/** From the map to the block's own directions. */
const inBlock = (x: number, z: number) => [x * Math.cos(TURN) - z * Math.sin(TURN), x * Math.sin(TURN) + z * Math.cos(TURN)] as const;
export const offHood = (x: number, z: number) => { const [a, b] = inBlock(x, z), m = 5; return a < BOX[0] - m || a > BOX[1] + m || b < BOX[2] - m || b > BOX[3] + m; };

const BAYS: Record<string, NonNullable<Opening['kind']>> = { w: 'window', o: 'old', g: 'gap', b: 'balcony', d: 'door' };

type P2 = [number, number];
type P3 = THREE.Vector3Tuple;

export function hood(ctx: PlaceContext) {
  const k = new Kit(ctx), { noise, fine } = ctx, rnd = random(77);
  const mat = (color: string, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const old = (color: string, amount = 0.6, r = 0.88, m = 0) => rough(noise, color, amount, r, m);

  // ---- ground ------------------------------------------------------------
  const W = BOX[1] - BOX[0], D = BOX[3] - BOX[2], mid: P2 = [(BOX[0] + BOX[1]) / 2, (BOX[2] + BOX[3]) / 2], px = fine ? 8 : 5;
  const north: P2[] = [[-104, -12], [-50, -12.6], [-13, -14], [19, -15], [48, -18], [78, -20]], east: P2[] = [[19, -14], [18.2, 5], [18, 26], [19, 50], [21, 84]], up: P2[] = [[-13, -14], [-13.6, -40], [-17, -52], [-22, -66]], south: P2[] = [[18.5, 13.2], [6, 13], [-20, 13.6], [-46, 12], [-49, 3], [-48, -12]];
  const paint = (fill_: (g: CanvasRenderingContext2D, line: (c: string, w: number, p: P2[]) => void, blob: (c: string, x: number, z: number, r: number, s?: number) => void) => void) => {
    const t = canvasTexture(W * px, D * px, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W * px, D * px);
      g.setTransform(px, 0, 0, px, -BOX[0] * px, -BOX[2] * px);
      g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
      const line = (c: string, w: number, p: P2[]) => { for (const [e, a] of [[0.9, 0.34], [0.45, 0.33], [0, 0.33]] as const) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w + e; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); } g.globalAlpha = 1; };
      const blob = (c: string, x: number, z: number, r: number, s = 1) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, c); q.addColorStop(0.55, c); q.addColorStop(1, '#000'); g.save(); g.translate(x, z); g.scale(1, s); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); };
      fill_(g, line, blob);
    }, false, false);
    t.flipY = false;
    return t;
  };
  const R = '#f00', G = '#0f0', B = '#00f';
  const bigTrees: [number, number, number, boolean][] = [
    // x, z, height, cut back
    [4.5, -21, 11, true], [11.5, -21.5, 12.5, true], [-3.5, -22.5, 10, true], [18.5, -23, 9, false], [-19, -21, 12, false], [25.5, 1, 11.5, false], [26, 14, 9, true], [25.5, 27, 8, true],
    [24.5, 38, 12, false], [25, 47, 13, false], [24, 56, 12.5, false], [25.5, 66, 11, true], [13.5, 34, 7, true], [13, 45, 7.5, true], [12.5, 59, 8, true], [-34, -19, 9, false], [-58, -19, 8, true], [-28, 19, 7, false],
    [-52, 26, 8, true], [-90, -20, 9, false], [-98, 24, 8, true], [44, -26, 9, true], [55, 0, 10, false], [57, 20, 9, true], [-45, -28, 8, false], [2, -48, 8, false], [-27, -46, 9, true], [60, 60, 9, false], [-14, 60, 8, true], [-70, 40, 9, false],
  ];
  const where = paint((g, line, blob) => {
    line(R, 5.2, north); line(R, 4.4, east); line(R, 3.4, up);
    g.fillStyle = G; g.beginPath(); [[-48, -10.5], [14.5, -11.5], [16, 14.5], [-20, 17.5], [-49, 15]].forEach((p, i) => (i ? g.lineTo(p[0]!, p[1]!) : g.moveTo(p[0]!, p[1]!))); g.fill();
    line(G, 3.6, south); line(G, 3, [[20, -16], [24, -30], [23, -60]]); line(G, 3, [[-49, 10], [-48, 40], [-47, 84]]); blob(G, 40, -24, 5, 0.7); blob(G, -44, 12, 7);
    // the soil thrown up round the new paving
    for (const [a, b] of [[[-23.2, -9.8], [-23.2, 10.6]], [[-23, 10.9], [13.6, 10.6]], [[14.2, -4], [14.2, 10.4]]] as [P2, P2][]) line(B, 1.7, [a, b]);
    blob(B, 14.5, 9.5, 2.4); blob(B, -23.5, 10.4, 2.6); blob(B, 24, 31, 2.4, 1.8); blob(B, -36, 24, 4); blob(B, 5, -52, 7, 0.7); blob(B, 40, 38, 5, 1.6);
  });
  const more = paint((_, line, blob) => {
    for (const [x, z, h] of bigTrees) blob('#b00', x, z, h * 0.42);
    line('#c00', 1.4, [[20.9, 2], [20.6, 26], [21.4, 50], [23.2, 80]]); line('#a00', 1.2, [[-104, -9], [-50, -9.4], [-26, -10.4]]);
    for (const [x, z, r, s] of [[-13, 17.6, 2.6, 0.5], [-6, 17.4, 2.2, 0.5], [27, -28.5, 3, 0.5], [47, 18, 3, 1.4], [-60, -26, 3, 0.4], [-40, 40, 3, 0.7], [33, 28, 2, 0.6], [10, 72, 4, 0.6], [-88, 17, 3, 0.4]] as const) blob('#080', x, z, r * 1.25, s);
    line(B, 1.2, [[-19, -26.6], [32, -27.6]]); line(B, 1, [[30.6, -7.6], [30.6, 26.4]]); line(B, 0.9, [[-104, 0.2], [-51, 0.2]]); line(B, 1.6, [[20.4, 27.6], [30, 27.8]]); line(B, 2.4, [[8, -17], [8, -26]]);
  });
  const land = new THREE.Mesh(new THREE.PlaneGeometry(W, D, 40, 34).rotateX(-Math.PI / 2).translate(mid[0], 0.16, mid[1]), mixedGround(noise, ctx.ground, where, more, [W, D], mid));
  land.receiveShadow = true;

  // ---- houses ------------------------------------------------------------
  const pvc = mat('#d9d8d3', 0.5), glassA = mat('#1d2830', 0.08, 0.55), glassB = lamp(mat('#55606a', 0.12, 0.3), ctx.night, '#ffc47a', 1.4), glassC = lamp(mat('#9a9a94', 0.2, 0.1), ctx.night, '#ffb066', 0.75);
  const concrete = old('#9b958b'), iron = mat('#4c4a47', 0.6, 0.5), wood = old('#5d4a38'), dark = mat('#0d0c0c', 1), slate = sheets(noise, '#8f8f8a'), tin = sheets(noise, '#8d9498', 1, 0.2), rust = sheets(noise, '#8a6f60', 1), navy = sheets(noise, '#26314a', 0.25, 0.24), green = sheets(noise, '#4a6b52', 0.4, 0.24), burgundy = sheets(noise, '#5b2a2c', 0.35, 0.24);
  const board = old('#76695a'), clay = old('#8a5a44', 0.8);
  const skin = (surround: THREE.Material): Skin => ({ wall: concrete, frame: pvc, surround, glass: [glassA, glassB, glassA, glassC], dark, wood, iron, concrete });
  const cream = plaster(noise, '#cfc7b4', '#a8a090', 0.3), seams = skin(cream);
  /**
   * Two floors on a plinth. Each side lists its bays from left to right as seen from outside, upper floor then lower:
   * w window, o old wooden window, g empty opening, b balcony door, d door, - blank.
   */
  const two = (cx: number, cz: number, w: number, d: number, turn: number, o: { walls: (THREE.Material | [low: THREE.Material, high: THREE.Material])[]; plinth: THREE.Material; corner?: THREE.Material; roof: THREE.Material; sides: [string, string][]; H?: number; canopy?: THREE.Material; stacks?: number[]; dish?: boolean }) => {
    const H = o.H ?? 6.7, split = 3.35, base = wallAt(cx, 0.1, cz, turn), S = seams;
    const spots: [number, number, number, number][] = [[-w / 2, d / 2, 0, w], [w / 2, d / 2, Math.PI / 2, d], [w / 2, -d / 2, Math.PI, w], [-w / 2, -d / 2, -Math.PI / 2, d]];
    spots.forEach(([x, z, a, len], side) => {
      const mx = base.clone().multiply(wallAt(x, 0, z, a)), [upper, lower] = o.sides[side]!, open: Opening[] = [];
      const row = (bays: string, floor: number) => [...bays].forEach((c, i) => {
        const step = (len - 1.4) / bays.length, at = 0.7 + step * (i + 0.5);
        if (c === '-') return;
        const kind = BAYS[c]!, tall = kind === 'balcony' || kind === 'door';
        const ww = tall ? 1.05 : 1.3, hh = tall ? 2.25 : 1.55;
        open.push({ x: at - ww / 2, y: floor + (tall ? 0.12 : 0.95), w: ww, h: hh, kind });
      });
      row(lower, 0.55); row(upper, 3.6);
      const m = o.walls[side % o.walls.length]!, [lo, hi] = Array.isArray(m) ? m : [m, m];
      if (lo === hi) wall(k, lo, mx, len, 0, H, open); else { wall(k, lo, mx, len, 0, split, open); wall(k, hi, mx, len, split, H, open); }
      open.forEach((q, i) => fill(k, S, mx, q, i * 7 + side * 3 + (cx | 0), fine));
      brick(k, o.plinth, mx, -0.06, 0, -0.1, len + 0.12, 0.62, 0.17);
      if (o.corner) { for (const X of [-0.03, len - 0.97]) brick(k, o.corner, mx, X, 0.6, -0.1, 1, H - 0.62, 0.15); }
      brick(k, o.corner ? concrete : hi, mx, -0.05, H - 0.32, -0.1, len + 0.1, 0.3, 0.26);
      for (const q of open) {
        if (q.kind === 'balcony') balcony(k, S, mx, q.x - 0.85, q.y - 0.06, 2.75, rnd() < 0.5 ? rust : undefined);
        if (q.kind === 'door') { brick(k, concrete, mx, q.x - 0.5, 0, 0, 2.05, 0.3, 1.5); brick(k, concrete, mx, q.x - 0.5, 0, 1.5, 2.05, 0.15, 0.4); const g = new THREE.BoxGeometry(2.4, 0.05, 1.5); g.rotateX(0.16); g.translate(q.x + 0.5, q.y + 2.6, 0.7); k.put(rust, g, mx); for (const X of [q.x - 0.55, q.x + 1.55]) { const g2 = new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5); g2.rotateX(1); g2.translate(X, q.y + 2.2, 0.62); k.put(iron, g2, mx); } }
      }
      if (fine) {
        for (const X of [0.18, len - 0.24]) { brick(k, concrete, mx, X, 0.3, 0.07, 0.1, H - 0.5, 0.1); }
        // air conditioners, meter boxes, a gas pipe along the wall
        const free = open.filter((q) => q.kind === 'window' && q.y > 3);
        free.forEach((q, i) => { if ((i * 5 + side + (cx | 0)) % 3 !== 0) return; const X = q.x + q.w + 0.35; brick(k, pvc, mx, X, q.y - 0.1, 0.05, 0.8, 0.55, 0.28); const f = new THREE.CylinderGeometry(0.21, 0.21, 0.02, 12); f.rotateX(Math.PI / 2); f.translate(X + 0.32, q.y + 0.17, 0.34); k.put(iron, f, mx); });
      }
    });
    hip(k, o.roof, board, base, w, d, H, 2.7, 0.7);
    for (const x of o.stacks ?? []) chimney(k, clay, concrete, base, x, H + 1.5, (x * 1.7) % 1.6, 1.7);
    if (o.dish && fine) for (const x of [-w * 0.3, w * 0.18]) { const g = new THREE.SphereGeometry(0.55, 12, 5, 0, 6.283, 0, 0.75); g.rotateX(1.1); g.translate(x, H + 0.55, d / 2 + 0.3); k.put(concrete, g, base); }
  };
  const orange = plaster(noise, '#ad7350', '#c9b298', 0.24), terra = plaster(noise, '#87483a', '#b98a72', 0.32), mint = plaster(noise, '#a9c2b0', '#c0a58f', 0.42), straw = plaster(noise, '#c6ab7e', '#bfae93', 0.3), amber = plaster(noise, '#a06a42', '#a98b68', 0.25), yellow = plaster(noise, '#b89d5e', '#c9b88f', 0.15), brown = plaster(noise, '#8f5a40', '#b58d6c', 0.35), white = plaster(noise, '#cfccc2', '#9f988a', 0.36), grey = plaster(noise, '#a89d8f', '#8d8375', 0.22);
  // mint over straw, facing the lot
  two(15.5, -35.5, 34, 12.5, 0, { walls: [[mint, mint], [mint, mint], [mint, mint], [straw, mint]], plinth: concrete, roof: slate, sides: [['wwbwwbww', 'ww--wwww'], ['ww', 'ww'], ['wwbwwbww', 'wwdwwdww'], ['ww', 'wwd']], stacks: [-11, -4.5, 3, 9.5], dish: true });
  { // the ground-floor flat that grew a porch
    const mx = wallAt(-1.5 + 6.6, 0.1, -29.25, 0);
    brick(k, amber, mx, 0, 0, 0, 8.6, 2.9, 0.12);
    for (const [x, w, h, y] of [[0.9, 1.3, 1.4, 1.1], [3.4, 1, 2.1, 0.3], [6, 1.5, 1.4, 1.1]] as const) { brick(k, dark, mx, x, y, 0.1, w, h, 0.06); for (const q of [0, w / 2 - 0.03, w - 0.06]) brick(k, wood, mx, x + q, y, 0.14, 0.06, h, 0.05); }
    const g = new THREE.BoxGeometry(9, 0.05, 2.7); g.rotateX(0.13); g.translate(4.3, 3.0, 1.2); k.put(rust, g, mx);
    for (const x of [0.1, 2.9, 5.7, 8.5]) brick(k, iron, mx, x, 0, 2.3, 0.07, 2.8, 0.07);
    brick(k, concrete, mx, 0, 0, 0, 8.6, 0.28, 2.5);
    for (let x = 0.1; x < 8.5; x += 0.28) if (x < 3.2 || x > 4.4) brick(k, iron, mx, x, 0.25, 2.35, 0.02, 0.85, 0.02);
    brick(k, iron, mx, 0.1, 1.08, 2.34, 3.1, 0.04, 0.04); brick(k, iron, mx, 4.4, 1.08, 2.34, 4.1, 0.04, 0.04);
  }
  // the two orange ones along the lane; their long side looks at the lot
  two(38, 9.6, 33.5, 12.5, -Math.PI / 2, { walls: [orange], plinth: terra, corner: terra, roof: slate, sides: [['wobwwbww', 'ggwwwbww'], ['ww', 'ww'], ['wwbwwbww', 'wwdwwdww'], ['ww', 'ww']], stacks: [-9, 0.5, 7, 9], dish: true });
  two(41, 52, 38, 12.5, -Math.PI / 2, { walls: [brown], plinth: terra, corner: terra, roof: slate, sides: [['wwbwwwbww', 'wwwwdwwww'], ['ww', 'ww'], ['wwbwwwbww', 'wwdwwwdww'], ['ww', 'ww']], stacks: [-12, -3, 8], dish: true });
  // yellow, at the far end of the lot
  two(-76, 7, 47, 12.5, -0.03, { walls: [yellow], plinth: terra, corner: terra, roof: sheets(noise, '#87918a'), sides: [['wwwbwwwwbwww', 'wwwwdwwwdwww'], ['--', '--'], ['wwwbwwwwbwww', 'wwwwwwwwwwww'], ['ww', 'ww']], stacks: [-16, -5, 8, 17] });
  { const mx = wallAt(-52.4, 0.1, 13.2, Math.PI / 2 - 0.03); brick(k, terra, mx, 0.1, 6.0, 0.01, 12.2, 0.55, 0.06); for (const x of [3, 7]) brick(k, dark, mx, x, 4.4, 0.02, 0.3, 0.2, 0.02); const p = new THREE.CylinderGeometry(0.035, 0.035, 5.6, 6); p.translate(5.2, 3, 0.12); k.put(mat('#b8902c', 0.6), p, mx); brick(k, mat('#3e7f63', 0.5), mx, 3.1, 0, 1, 0.95, 2.2, 0.9); brick(k, glassC, mx, 3.25, 0.9, 1.9, 0.65, 1.0, 0.02); }

  /** One floor: grey plaster, small brown windows, an iron roof. */
  const one = (cx: number, cz: number, w: number, d: number, turn: number, m: THREE.Material, roof: THREE.Material, o: { H?: number; rise?: number; gable?: boolean; bays?: [number, number]; plinth?: boolean } = {}) => {
    const H = o.H ?? 3.2, base = wallAt(cx, 0.1, cz, turn), S: Skin = { ...seams, surround: m };
    ([[-w / 2, d / 2, 0, w], [w / 2, d / 2, Math.PI / 2, d], [w / 2, -d / 2, Math.PI, w], [-w / 2, -d / 2, -Math.PI / 2, d]] as const).forEach(([x, z, a, len], side) => {
      const mx = base.clone().multiply(wallAt(x, 0, z, a)), n = o.bays?.[side % 2] ?? Math.max(1, Math.round(len / 4)), open: Opening[] = [];
      for (let i = 0; i < n; i++) { const door = side === 2 && i === 0; open.push({ x: (len * (i + 0.5)) / n - 0.5, y: door ? 0.35 : 1.25, w: 1, h: door ? 2.1 : 1.3, kind: door ? 'door' : 'old' }); }
      wall(k, m, mx, len, 0, H, open);
      open.forEach((q, i) => fill(k, S, mx, q, i * 2, false));
      if (o.plinth !== false) brick(k, concrete, mx, -0.07, 0, -0.1, len + 0.14, 0.55, 0.19);
    });
    hip(k, roof, board, base, w, d, H, o.rise ?? 2, 0.55, o.gable);
  };
  one(-4, 24.5, 13.5, 10.5, 0, grey, tin, { bays: [2, 2] });
  one(-38, 31, 24, 8.5, Math.PI / 2, white, slate); one(-51, 24.5, 13, 8, 0, grey, tin); one(-64, 33, 16, 9, Math.PI / 2, white, slate); one(-64, 52, 13, 12, 0, grey, tin); one(-20, 56, 20, 9, 0, white, slate); one(-60, 71, 20, 9, 0, grey, slate);
  one(-90, 45, 24, 10, Math.PI / 2, white, green); one(62, -37, 21, 14, 0, white, navy, { H: 3.6, rise: 3 }); one(-41, -40, 14, 13, 0, white, burgundy, { H: 3.6, rise: 3 }); one(-51.5, -29, 20, 5.5, Math.PI / 2, grey, sheets(noise, '#8d2f33', 0.3, 0.24), { gable: true, rise: 1.2 });
  one(-62, -59, 32, 10, 0, white, slate, { gable: true, rise: 2.4 }); one(-29, -60, 13, 9, 0, grey, slate); one(-88, -34, 15, 9, 0, white, tin); one(64, 6, 17, 10, Math.PI / 2, white, slate); one(66, 30, 14, 8, 0, grey, rust); one(65, 63, 20, 9, Math.PI / 2, white, slate); one(48, -58, 13, 8, 0, grey, sheets(noise, '#8d3a30', 0.4, 0.24)); one(68, -60, 14, 8, 0, white, sheets(noise, '#6f8fb0', 0.2, 0.24));
  one(8, 74, 16, 8, 0, grey, slate); one(-20, 34, 8, 6, 0, grey, rust, { bays: [1, 1], H: 2.6, rise: 1.2 });

  // yard walls, gates, picket and iron fences
  const wash = plaster(noise, '#c9c2b4', '#8f8474', 0.4), clayWall = old('#8d7a65', 0.9), gate = old('#3c668f', 0.35, 0.5, 0.4), leaf = old('#4e7a5b', 0.35, 0.5, 0.4);
  const run = (m: THREE.Material, h: number, t: number, p: P2[]) => { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i]!, p[i + 1]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); k.box(m, l + t, h, t, (a[0] + b[0]) / 2, 0.1, (a[1] + b[1]) / 2, ang); k.box(concrete, l + t + 0.1, 0.1, t + 0.12, (a[0] + b[0]) / 2, 0.1 + h, (a[1] + b[1]) / 2, ang); } };
  run(clayWall, 1.9, 0.3, [[-31, 19.5], [-14, 19.8], [-14, 48]]); run(wash, 2, 0.25, [[-32, -18], [-32, -34]]); run(wash, 2.1, 0.25, [[-86, -17.5], [-56, -17.8]]); run(clayWall, 1.8, 0.3, [[-31, 44], [12, 44], [12, 66]]); run(wash, 2, 0.25, [[50, -23.5], [78, -26]]); run(clayWall, 1.8, 0.3, [[-9, -18], [-9.5, -62]]); run(wash, 2, 0.25, [[54, -14], [54, 74]]); run(grey, 1.1, 0.25, [[-12, 18], [-19, 17.6], [-19, 27]]); run(clayWall, 1.9, 0.3, [[-74, 22], [-74, 80]]);
  k.box(gate, 3.4, 2.3, 0.1, -40, 0.1, -17.9, 0); k.box(gate, 3.2, 2.2, 0.12, 60, 0.1, -24.6, 0.09); k.box(leaf, 3, 2.2, 0.36, -22, 0.1, 19.6); k.box(leaf, 0.36, 2.1, 3, 12, 0.1, 52);
  const pickets = (m: THREE.Material, h: number, gap: number, p: P2[]) => { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i]!, p[i + 1]!], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const y of [0.25, h - 0.15]) k.beam(m, [a[0], y + 0.1, a[1]], [b[0], y + 0.1, b[1]], 0.022, 4); for (let s = 0; s <= l; s += gap) { const x = a[0] + ((b[0] - a[0]) * s) / l, z = a[1] + ((b[1] - a[1]) * s) / l; k.box(m, 0.03, h + 0.1, 0.03, x, 0.1, z); } } };
  if (fine) { pickets(iron, 1.05, 0.22, [[-1, -20], [16, -20.6]]); pickets(iron, 1.05, 0.22, [[21.5, -20.8], [32, -21.2]]); pickets(wood, 0.9, 0.35, [[24, 60], [24, 80]]); }

  // the concrete water channel beside the lane, the yellow gas pipe that loops over a gate
  for (const [dx, h] of [[0, 0.46], [0.85, 0.46]] as const) run(concrete, h, 0.13, [[21.9 + dx, -3], [21.7 + dx, 24]].map((p) => p as P2)), run(concrete, h, 0.13, [[21.8 + dx, 30], [22.6 + dx, 50], [24.2 + dx, 80]].map((p) => p as P2));
  k.box(dark, 0.7, 0.04, 27, 22.2, 0.14, 10.5);
  const gas = mat('#c98a1c', 0.5, 0.2);
  for (const [a, b] of [[[14, 0, 40], [14, 1, 40]], [[14, 1, 40], [14, 1, 42]], [[14, 1, 42], [14, 0, 42]], [[29.8, 0, 26.6], [29.8, 3.2, 26.6]], [[29.8, 3.2, 26.6], [29.8, 3.2, -7]]] as [P3, P3][]) k.beam(gas, a, b, 0.055, 8);

  // ---- the playground ------------------------------------------------------
  const py = 0.3, slab = (m: THREE.Material, x0: number, x1: number, z0: number, z1: number, y: number, h = 0.3, strip?: 'x' | 'z') => {
    const g = new THREE.BoxGeometry(x1 - x0, h, z1 - z0); g.translate((x0 + x1) / 2, y - h / 2, (z0 + z1) / 2);
    const p = g.attributes.position!, u = g.attributes.uv!;
    for (let i = 0; i < p.count; i++) u.setXY(i, 0, strip === 'x' ? p.getZ(i) - (z0 + z1) / 2 : strip === 'z' ? p.getX(i) - (x0 + x1) / 2 : 9);
    k.put(m, g);
  };
  const pave = pavers(noise), greenR = rubber(noise, '#2c453d'), redR = rubber(noise, '#5e2e2a'), kerb = old('#aaa69d', 0.3);
  slab(kerb, -21.6, 12.6, -8.8, 9.4, py - 0.02, 0.4);
  slab(pave, -21.45, 12.45, -8.65, -6.9, py + 0.005, 0.3, 'x'); slab(pave, -21.45, 12.45, 7.5, 9.25, py + 0.005, 0.3, 'x'); slab(pave, -21.45, -19.7, -6.9, 7.5, py + 0.005, 0.3, 'z'); slab(pave, 10.7, 12.45, -6.9, 7.5, py + 0.005, 0.3, 'z'); slab(pave, -4.2, -2.8, -6.9, 7.5, py + 0.005); slab(pave, 12.4, 17, -8.4, -7, py - 0.03);
  slab(greenR, -19.7, -4.2, -6.9, 7.5, py + 0.012); slab(redR, -2.8, 10.7, -6.9, 7.5, py + 0.012);
  slab(pave, -19.7, -15.2, -2.6, 3.4, py + 0.018);
  const red = mat('#a02a20', 0.4, 0.15), blue = mat('#24458f', 0.4, 0.15), sun = mat('#c8932a', 0.42, 0.1), scarlet = mat('#b8401f', 0.32, 0.1), coal = mat('#26282b', 0.5, 0.4), lime = mat('#2f8f3a', 0.42, 0.15), bone = mat('#cfc6a4', 0.5), slat = old('#bb7429', 0.5, 0.6), steel = mat('#9aa0a6', 0.35, 0.8);
  const bar = (m: THREE.Material, a: P3, b: P3, r = 0.045) => k.beam(m, [a[0], a[1] + py, a[2]], [b[0], b[1] + py, b[2]], r, 8);
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => k.box(m, w, h, d, x, y + py, z, ry);
  const arc = (m: THREE.Material, r: number, tube: number, mx: THREE.Matrix4, from = 0, to = Math.PI, seg = 18) => { const g = new THREE.TorusGeometry(r, tube, 6, seg, to - from); g.rotateZ(from); k.put(m, g, mx); };
  const tilt = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y + py, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
  /** A chute from (x, y, z) towards `a`, with raised sides. */
  const slide = (m: THREE.Material, x: number, y: number, z: number, a: number, run_: number, rails = true) => {
    const l = Math.hypot(run_, y - 0.25), p = Math.atan2(y - 0.25, run_), c = Math.cos(a), s = Math.sin(a), mx = tilt(x + (c * run_) / 2, (y + 0.25) / 2, z + (s * run_) / 2, 0, -a, -p);
    for (const [w, h, Z, Y] of [[0.62, 0.05, 0, 0], [0.05, 0.22, 0.32, 0.1], [0.05, 0.22, -0.32, 0.1]] as const) { const g = new THREE.BoxGeometry(l, h, w); g.translate(0, Y, Z); k.put(m, g, mx); }
    const e = new THREE.BoxGeometry(0.6, 0.05, 0.62); k.put(m, e, tilt(x + c * (run_ + 0.25), 0.24, z + s * (run_ + 0.25), 0, -a, 0));
    if (rails) for (const Z of [-0.34, 0.34]) for (const [Y, r] of [[0.55, 0.022], [0.32, 0.016]] as const) { const g = new THREE.CylinderGeometry(r, r, l * 0.86, 6); g.rotateZ(Math.PI / 2); g.translate(-l * 0.05, Y, Z); k.put(m, g, mx); }
  };
  { // the tower with the flat yellow hood, two chutes and blue corner posts
    const [x, z] = [-11.5, 4.2];
    for (const a of [-0.55, 0.55]) for (const b of [-0.55, 0.55]) bar(blue, [x + a, 0, z + b], [x + a, 3.1, z + b], 0.05);
    box(coal, 1.2, 0.08, 1.2, x, 1.35, z); box(sun, 1.35, 0.06, 0.8, x, 3.02, z + 0.2); k.put(sun, new THREE.BoxGeometry(1.35, 0.95, 0.06), tilt(x, 2.72, z - 0.42, 0.35, 0, 0)); k.put(sun, new THREE.BoxGeometry(1.35, 0.95, 0.06), tilt(x, 2.72, z + 0.42, -0.35, 0, 0));
    for (let i = 0; i < 5; i++) { box(i % 2 ? red : blue, 0.16, 0.78, 0.05, x - 0.42 + i * 0.21, 1.5, z - 0.6); box(i % 2 ? blue : red, 0.05, 0.78, 0.16, x - 0.6, 1.5, z - 0.42 + i * 0.21); }
    for (let i = 0; i < 5; i++) box(coal, 0.75, 0.05, 0.24, x, 0.22 + i * 0.25, z + 1.65 - i * 0.24); for (const s of [-0.42, 0.42]) { bar(red, [x + s, 0.7, z + 1.8], [x + s, 2.1, z + 0.6], 0.028); bar(red, [x + s, 0, z + 1.8], [x + s, 0.7, z + 1.8], 0.028); }
    slide(scarlet, x + 0.6, 1.4, z, 0.05, 2.6); slide(red, x - 0.2, 1.4, z - 0.6, -1.75, 2.4, false);
  }
  { // the one with a pitched roof, stairs and a yellow playhouse beside it
    const [x, z] = [-6.4, 2.4];
    for (const a of [-0.6, 0.6]) for (const b of [-0.6, 0.6]) bar(blue, [x + a, 0, z + b], [x + a, 3, z + b], 0.05);
    box(coal, 1.3, 0.08, 1.3, x, 1.3, z);
    for (const s of [-1, 1]) k.put(sun, new THREE.BoxGeometry(1.6, 0.06, 1.05), tilt(x, 3.3, z + s * 0.42, s * 0.78, 0, 0));
    for (const e of [-0.8, 0.8]) for (const s of [-1, 1]) k.put(red, new THREE.BoxGeometry(0.06, 0.16, 1.15), tilt(x + e, 3.3, z + s * 0.42, s * 0.78, 0, 0));
    for (let i = 0; i < 5; i++) box(i % 2 ? sun : red, 0.17, 0.75, 0.05, x - 0.44 + i * 0.22, 1.45, z + 0.64);
    slide(scarlet, x - 0.6, 1.35, z, Math.PI + 0.25, 2.5); slide(red, x, 1.35, z - 0.65, -1.35, 2.5, false);
    for (let i = 0; i < 5; i++) box(scarlet, 0.24, 0.06, 0.8, x + 1.75 - i * 0.24, 0.2 + i * 0.25, z); for (const s of [-0.44, 0.44]) bar(red, [x + 1.9, 0.9, z + s], [x + 0.7, 2.2, z + s], 0.028);
  }
  { // swing: pale A-frames, blue beam
    const z = -2.4; for (const x of [-13.4, -9.2]) for (const s of [-0.95, 0.95]) bar(x < -11 ? bone : sun, [x, 0, z + s], [x, 2.45, z], 0.05);
    bar(blue, [-13.6, 2.45, z], [-9, 2.45, z], 0.055);
    for (const x of [-12.3, -10.3]) { for (const s of [-0.24, 0.24]) bar(steel, [x + s, 2.42, z], [x + s, 0.5, z], 0.011); box(coal, 0.55, 0.05, 0.24, x, 0.46, z); }
  }
  { // seesaw
    const mx = tilt(-17.8, 0.55, -5, 0, 0.5, 0.2); k.put(bone, new THREE.BoxGeometry(2.7, 0.08, 0.16), mx);
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.5, 0.06, 0.36); g.translate(s * 1.15, 0.08, 0); k.put(s > 0 ? blue : red, g, mx); const h = new THREE.BoxGeometry(0.06, 0.45, 0.36); h.translate(s * 1.38, 0.25, 0); k.put(s > 0 ? blue : red, h, mx); arc(coal, 0.13, 0.018, mx.clone().multiply(wallAt(s * 0.82, 0.05, 0, Math.PI / 2))); }
    box(lime, 0.34, 0.5, 0.3, -17.8, 0, -5, 0.5);
  }
  { // merry-go-round
    const [x, z] = [-13.6, -5.2]; k.tube(coal, 0.95, 0.95, 0.08, x, py + 0.12, z, 20); k.tube(steel, 0.06, 0.06, 0.85, x, py, z, 8);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; arc(i % 2 ? blue : sun, 0.32, 0.024, tilt(x + Math.cos(a) * 0.6, 0.5, z + Math.sin(a) * 0.6, 0, -a, 0)); for (const s of [-0.32, 0.32]) bar(i % 2 ? blue : sun, [x + Math.cos(a) * (0.6 + s), 0.15, z + Math.sin(a) * (0.6 + s)], [x + Math.cos(a) * (0.6 + s), 0.5, z + Math.sin(a) * (0.6 + s)], 0.024); k.put(slat, new THREE.BoxGeometry(0.62, 0.05, 0.28), tilt(x + Math.cos(a + 0.78) * 0.6, 0.42, z + Math.sin(a + 0.78) * 0.6, 0, -a - 0.78, 0)); }
  }
  { // pull-up bars: blue posts, red rungs, yellow collars
    const xs = [-1.2, 0.3, 1.8, 3.4], zs = [1.2, 2.7];
    xs.forEach((x, i) => zs.forEach((z, j) => { const h = 2.3 + ((i + j) % 3) * 0.28; bar(blue, [x, 0, z], [x, h, z], 0.055); for (const y of [h - 0.25, h - 0.6]) k.tube(sun, 0.075, 0.075, 0.09, x, y + py, z, 10); k.tube(sun, 0.06, 0.06, 0.03, x, h + py, z, 10); }));
    for (let i = 0; i < 3; i++) for (const z of zs) bar(red, [xs[i]!, 2.05 + (i % 2) * 0.26, z], [xs[i + 1]!, 2.05 + (i % 2) * 0.26, z], 0.022);
    for (const y of [0.4, 0.75, 1.1, 1.45, 1.8]) bar(red, [-1.2, y, 1.2], [-1.2, y, 2.7], 0.02); bar(red, [3.4, 2, 1.2], [3.4, 2, 2.7], 0.022); bar(blue, [1.8, 1.25, 2.7], [1.8, 1.25, 4], 0.03); bar(blue, [2.4, 1.25, 2.7], [2.4, 1.25, 4], 0.03); for (const x of [1.8, 2.4]) bar(blue, [x, 0, 4], [x, 1.25, 4], 0.045);
  }
  for (const x of [6.1, 7.3]) arc(lime, 1.45, 0.045, tilt(x, 0, -4.4, 0, Math.PI / 2, 0), 0, Math.PI, 24); // climbing arch
  for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI; bar(lime, [6.1, Math.sin(a) * 1.45, -4.4 + Math.cos(a) * 1.45], [7.3, Math.sin(a) * 1.45, -4.4 + Math.cos(a) * 1.45], 0.022); }
  for (const [x, z] of [[8.7, 5.6], [8.9, 3.9]] as const) { // walkers
    bar(coal, [x, 0, z], [x, 1.25, z], 0.07); for (const s of [-0.32, 0.32]) for (const q of [-0.22, 0.22]) { bar(scarlet, [x + q * 2.4, 0.16, z + s], [x + q * 0.6, 1.15, z + s], 0.032); bar(scarlet, [x + q * 0.6, 1.15, z + s], [x + q * 1.2, 1.7, z + s], 0.028); } for (const s of [-0.32, 0.32]) box(scarlet, 1.7, 0.05, 0.17, x, 0.12, z + s); }
  for (const [x, z] of [[5.6, 4.9], [5.2, 0.2], [2.2, -4.8]] as const) { bar(coal, [x, 0, z], [x, 1.2, z], 0.055); bar(coal, [x - 0.45, 1.2, z], [x + 0.45, 1.2, z], 0.03); for (const s of [-0.45, 0.45]) { arc(coal, 0.24, 0.022, tilt(x + s, 1.25, z, 1.25, 0, 0), 0, 6.283, 16); for (const q of [0, 1.05, 2.1]) { const g = new THREE.CylinderGeometry(0.012, 0.012, 0.48, 4); g.rotateZ(q); k.put(coal, g, tilt(x + s, 1.25, z, 1.25, 0, 0)); } } }
  for (const [x, z] of [[9.2, 1.2], [-0.8, -4.6], [4.2, -1.6]] as const) { bar(coal, [x, 0, z], [x, 1.35, z], 0.055); bar(coal, [x, 0.45, z], [x - 0.75, 0.6, z], 0.035); box(coal, 0.32, 0.06, 0.26, x - 0.75, 0.6, z); arc(sun, 0.16, 0.02, tilt(x - 0.12, 1.1, z, 0, 0, 0), 0, 6.283, 12); bar(sun, [x, 1.28, z], [x + 0.55, 1.2, z], 0.025); }
  { // gazebo: six posts, shingles in six slopes, railings with crosses
    const [x, z, r] = [-17.4, 0.4, 2.15], tile = old('#3a4047', 0.5, 0.8), P = (i: number, q = r): P2 => [x + Math.cos((i * Math.PI) / 3 + 0.3) * q, z + Math.sin((i * Math.PI) / 3 + 0.3) * q];
    const g = new THREE.CylinderGeometry(0.06, r + 0.55, 0.85, 6, 5, true); g.rotateY(-0.3 + Math.PI / 2); g.translate(x, py + 2.75, z); k.put(tile, g); const u = new THREE.CircleGeometry(r + 0.52, 6); u.rotateX(Math.PI / 2); u.rotateY(-0.3); u.translate(x, py + 2.33, z); k.put(wood, u);
    for (let i = 0; i < 6; i++) {
      const [a, b] = [P(i), P(i + 1)], [c, d] = [P(i, r + 0.55), P(i + 1, r + 0.55)];
      bar(coal, [a[0], 0, a[1]], [a[0], 2.35, a[1]], 0.045); bar(coal, [c[0], 2.32, c[1]], [d[0], 2.32, d[1]], 0.03); bar(coal, [c[0], 2.34, c[1]], [x, 3.18, z], 0.035);
      if (i === 3) continue;
      for (const y of [0.18, 0.92]) bar(coal, [a[0], y, a[1]], [b[0], y, b[1]], 0.022);
      for (let j = 1; j < 9; j++) { const t = j / 9, e = (t + (j % 2 ? 0.05 : -0.05)); bar(coal, [a[0] + (b[0] - a[0]) * t, 0.18, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * e, 0.92, a[1] + (b[1] - a[1]) * e], 0.012); }
    }
    k.tube(slat, 0.45, 0.45, 0.06, x, py + 0.7, z, 14); k.tube(coal, 0.05, 0.05, 0.7, x, py, z, 8);
  }
  // benches of five slats with a small bin beside each
  const bins = [lime, blue, sun, steel];
  const bench = (x: number, z: number, ry: number, n: number) => {
    const mx = tilt(x, -0.1, z, 0, ry, 0), B = (m: THREE.Material, X: number, Y: number, Z: number, a: number, b: number, c: number) => brick(k, m, mx, X, Y, Z, a, b, c);
    B(pave, -1.05, -0.12, -0.5, 2.9, 0.16, 1); for (let i = 0; i < 4; i++) B(slat, -0.9, 0.47, -0.26 + i * 0.135, 1.8, 0.04, 0.105);
    for (const X of [-0.78, 0.72]) { for (const Z of [-0.24, 0.2]) B(coal, X, 0, Z, 0.05, 0.46, 0.05); B(coal, X, 0.43, -0.24, 0.05, 0.04, 0.48); }
    B(bins[n % 4]!, 1.2, 0.14, -0.17, 0.34, 0.5, 0.34); B(coal, 1.35, 0.6, -0.02, 0.04, 0.25, 0.04); B(coal, 1.12, 0.82, -0.2, 0.5, 0.03, 0.4);
  };
  [[9, 10.1], [3.2, 10.1], [-3, 10.1], [-9.5, 10.1], [-16, 10.1]].forEach(([x, z], i) => bench(x!, z!, 0, i)); [[-18, -9.3], [-8, -9.3], [0.5, -9.3], [8.5, -9.3]].forEach(([x, z], i) => bench(x!, z!, Math.PI, i + 1)); bench(13.1, 0, Math.PI / 2, 2); bench(13.1, -4.6, Math.PI / 2, 0);

  // ---- poles and wires -----------------------------------------------------
  const post = old('#a19b90', 0.35), timber = old('#54473a', 0.9), limewash = old('#d2cec3', 0.4), bulb = lamp(mat('#c9ccd0', 0.3), ctx.night, '#ffc980', 5);
  const pole = (x: number, z: number, h: number, m: THREE.Material, lx = 0, lz = 0) => { const r = m === post ? 0.13 : 0.115; k.beam(m, [x, 0, z], [x + lx, h, z + lz], r, m === post ? 4 : 9); k.beam(limewash, [x, 0, z], [x + (lx * 1.7) / h, 1.7, z + (lz * 1.7) / h], r + 0.012, m === post ? 4 : 9); };
  const arm = (x: number, y: number, z: number, a: number, w = 1.5) => { const c = Math.cos(a) * w * 0.5, s = Math.sin(a) * w * 0.5; k.beam(iron, [x - c, y, z - s], [x + c, y, z + s], 0.035, 4); for (const t of [-0.9, -0.45, 0.45, 0.9]) k.tube(limewash, 0.045, 0.03, 0.14, x + c * t, y + 0.03, z + s * t, 7); };
  type Top = [number, number, number];
  const T: Record<string, Top> = {};
  const set = (n: string, x: number, z: number, h: number, m: THREE.Material, lx = 0, lz = 0, a = 1.57) => { pole(x, z, h, m, lx, lz); T[n] = [x + lx * 0.96, h * 0.96, z + lz * 0.96]; arm(T[n]![0], T[n]![1], T[n]![2], a); };
  set('nw', -24, -11, 8.6, timber, 1.5, 0.4, 0.4); pole(-24.9, -10.2, 7, timber, 1.4, 0.1); set('nw2', -22.9, -11.5, 7.4, post); k.beam(post, [-20.9, 0, -11.2], [-22.8, 6.6, -11.5], 0.11, 4); k.beam(timber, [-23.6, 0, -9.2], [-23.1, 4.6, -10.9], 0.09, 8);
  set('ne', 15.3, -10.8, 8, post, 0.1, 0); set('ne2', 13.6, -11.3, 8.4, timber, 0.2, 0.1); set('n2', -4, -10.7, 7.8, timber, -0.3, 0.1); set('w', -48, -9.4, 8, post); set('w2', -78, -9, 7.8, timber, 0.3); set('w3', -103, -8.8, 8, post); set('e2', 47, -22.4, 8, timber, -0.2, 0.2); set('e3', 76, -24.6, 8, post);
  set('sw', -16.5, 18.6, 8.2, timber, 0.35, -0.2, 0.3); pole(-15.3, 18.2, 7.4, post); k.beam(post, [-14.1, 0, 17.4], [-15.2, 5.4, 18.1], 0.1, 4); set('sw2', -55, 19.4, 8, post); set('s1', 15.4, 21, 8, post, 0, 0, 0); set('s2', 15.2, 42, 8, post, 0, 0, 0); set('s3', 16.4, 63, 8, post, 0.1, 0, 0); set('s4', 18, 83, 8, post, 0, 0, 0); set('u1', -10.8, -38, 7.6, timber, 0.2, 0, 0); set('u2', -14, -62, 7.6, post, 0, 0, 0);
  for (const n of ['ne', 's2', 'w', 'sw2']) { const [x, y, z] = T[n]!; k.beam(iron, [x, y - 0.9, z], [x + 0.9, y - 0.5, z + 0.7], 0.03, 5); const g = new THREE.SphereGeometry(0.17, 10, 6); g.scale(1.5, 0.6, 1); g.translate(x + 1, y - 0.52, z + 0.78); k.put(bulb, g); }
  const lines = new Threads(), black = new THREE.Color(0.035, 0.035, 0.038);
  const link = (a: string, b: string, n = 4, thick = true) => { const A = T[a]!, B = T[b]!; for (let i = 0; i < n; i++) { const o = ((i + 0.5) / n - 0.5) * 1.3; lines.wire([A[0], A[1] + 0.12, A[2] + o], [B[0], B[1] + 0.12, B[2] + o], 0.35 + rnd() * 0.35, 0.008, black, 12); } if (thick) lines.wire([A[0], A[1] - 0.7, A[2]], [B[0], B[1] - 0.7, B[2]], 0.7 + rnd() * 0.7, 0.022, black, 14); };
  link('w3', 'w2'); link('w2', 'w'); link('w', 'nw'); link('nw', 'n2'); link('n2', 'ne2'); link('ne2', 'e2'); link('e2', 'e3'); link('nw', 'sw', 3); link('sw', 'sw2', 3); link('sw', 's1', 3); link('ne', 's1', 3); link('s1', 's2', 3); link('s2', 's3', 3); link('s3', 's4', 3); link('nw2', 'u1', 2); link('u1', 'u2', 2); link('nw2', 'ne', 2);
  const drop = (n: string, to: Top, sag = 0.5) => { const A = T[n]!; lines.wire([A[0], A[1] - 0.3, A[2]], to, sag, 0.012, black, 10); };
  drop('ne', [31.8, 6.2, -3]); drop('ne', [31.8, 6.1, 8]); drop('ne2', [9, 6.3, -29.2]); drop('n2', [1, 6.2, -29.2]); drop('n2', [-0.5, 6, -29.2], 0.9); drop('sw', [-10.5, 3.2, 20]); drop('sw', [-34, 3.4, 22]); drop('s2', [34.6, 6.1, 40]); drop('s2', [34.6, 6, 55]); drop('w', [-53, 6.2, 3]); drop('w2', [-78, 6.2, 0.4]); drop('nw', [-34, 3.8, -34], 1); drop('e2', [52, 3.7, -31]); drop('s1', [31.8, 6, 20]);

  // ---- stones, soil, grass ---------------------------------------------------
  const soil = plaster(noise, '#4d3f31', '#3c3026', 0.4), stone = old('#8d877c');
  const lump = (m: THREE.Material, x: number, z: number, r: number, h: number) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const q = 0.8 + 0.45 * Math.abs(Math.sin(p.getX(i) * 13.1 / r + x) * Math.cos(p.getZ(i) * 11.7 / r + z)); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q * h, p.getZ(i) * q); } g.computeVertexNormals(); g.translate(x, 0.14, z); k.put(m, g); };
  for (let i = 0; i < (fine ? 230 : 70); i++) { const s = i % 3, x = s === 0 ? -23.3 + rnd() * 1.3 : s === 1 ? -22 + rnd() * 35 : 13.7 + rnd() * 1.4, z = s === 1 ? 10.9 + rnd() * 1.1 : -9 + rnd() * 20; lump(soil, x, z, 0.1 + rnd() * rnd() * 0.34, 0.5); }
  for (let i = 0; i < (fine ? 260 : 60); i++) { const x = BOX[0] + rnd() * W, z = BOX[2] + rnd() * D, near = rnd() < 0.7; lump(stone, near ? -24 + rnd() * 46 : x, near ? -12 + rnd() * 32 : z, 0.05 + rnd() * rnd() * 0.24, 0.7); }
  const blades = new Threads(), c = new THREE.Color(), hard = (x: number, z: number) => (x > -24 && x < 15 && z > -10.5 && z < 12.3) || (x > 15.6 && x < 21) || (x > 31 && x < 45) || (z > -17.5 && z < -9.8) || (z > -42 && z < -28.8 && x > -2 && x < 33) || (x < -48 && z > 0 && z < 14) || (x > -11 && x < 3 && z > 19 && z < 30) || (x > -48 && x < 16 && z > 11 && z < 17.5);
  for (let i = 0; i < (fine ? 5200 : 900); i++) {
    const wide = i % 4 === 0, x = wide ? BOX[0] + 6 + rnd() * (W - 12) : -30 + rnd() * 62, z = wide ? BOX[2] + 6 + rnd() * (D - 12) : -30 + rnd() * 62;
    if (hard(x, z) || Math.sin(x * 0.31 + 1) + Math.cos(z * 0.27 + x * 0.11) < -0.5) continue;
    const dry = Math.sin(x * 0.7 + z * 0.4) + rnd() * 1.6 > 0.4, h = (dry ? 0.14 : 0.08) + rnd() * (dry ? 0.32 : 0.1);
    for (let b = 0; b < 8; b++) { const a = rnd() * 6.283, o = rnd() * 0.16, l = h * (0.5 + rnd()); dry ? c.setRGB(0.17 + rnd() * 0.06, 0.135 + rnd() * 0.035, 0.07) : c.setRGB(0.055 + rnd() * 0.03, 0.08 + rnd() * 0.035, 0.022); const p: P3 = [x + Math.cos(a) * o, 0.14, z + Math.sin(a) * o]; blades.add(p, [p[0] + Math.cos(a) * l * 0.5, 0.14 + l, p[2] + Math.sin(a) * l * 0.5], 0.008, 0.002, c); }
  }

  // ---- everything together -----------------------------------------------------
  const all = new THREE.Group(), thread = threadMaterial(), bark = old('#5c5145', 0.9, 0.95);
  const lights = glow([...Object.values(T).map(([x, y, z]) => ({ x, y: 0, z, a: 0.9, high: y - 0.6, out: 1.1, wide: 22 })), ...([[-8, 14], [16, -26], [34, 30], [-30, -30], [44, -8], [-46, 24]] as const).map(([x, z]) => ({ x, y: 0, z, a: 0, high: 2.6, out: 0, wide: 12 }))], ctx.night); all.add(lights);
  all.add(k.finish(), land);
  for (const t of [lines, blades]) all.add(watch(new THREE.Mesh(t.geometry(), thread)));
  const H = 10, kinds = [bare(5, H, false, fine), bare(29, H, false, fine), bare(83, H, true, fine), bare(41, H, true, fine)];
  kinds.forEach((plant, i) => { const at = bigTrees.filter((t, j) => (t[3] ? 2 : 0) + (j % 2) === i).map(([x, z, h]) => [x, z, h / H, 0.12] as [number, number, number, number]); if (at.length) all.add(stand(plant, at, bark, thread)); });
  const dark1 = old('#1d2616', 0.6, 1), pines: [number, number, number, number][] = [[26, -25, 1, 0.1], [29, -22.6, 0.82, 0.1], [23.6, -27, 0.75, 0.1], [-21, 24, 0.95, 0.1], [-25, 22, 0.7, 0.1], [-24, 27.5, 0.8, 0.1], [-33, 21.4, 0.6, 0.1], [52, -21, 0.7, 0.1], [56, -20.6, 0.55, 0.1], [23.8, 21, 0.4, 0.1], [24.4, 9, 0.3, 0.1], [-60, 24, 0.7, 0.1], [-96, -19, 1, 0.1], [-100, -22, 0.9, 0.1], [-82, 21, 0.8, 0.1], [12, 70, 0.8, 0.1]];
  all.add(stand(conifer(3, 7.5, 1.9, fine), pines.filter((_, i) => i % 2 === 0), dark1, thread), stand(conifer(19, 7.5, 1.7, fine), pines.filter((_, i) => i % 2 === 1), dark1, thread));
  const bushes: [number, number, number, number][] = []; for (let i = 0; i < (fine ? 90 : 34); i++) { const s = i % 5; bushes.push([s < 2 ? 23.6 + rnd() * 5 : s === 2 ? -2 + rnd() * 34 : s === 3 ? 9 + rnd() * 5 : -100 + rnd() * 50, s < 2 ? -4 + rnd() * 84 : s === 2 ? -28 + rnd() * 5 : s === 3 ? 26 + rnd() * 50 : -8 + rnd() * 3 * (rnd() < 0.5 ? 1 : 8), 0.6 + rnd() * 0.9, 0.12]); }
  all.add(stand(scrub(7, 1.6, fine), bushes, bark, thread));
  // parked cars: mostly white, one pale blue
  const cars: [number, number, number, string][] = [[27, -17.6, 1.75, '#e6e7e6'], [4, -18, 1.5, '#e9e9e7'], [-46.5, 3, 0.15, '#dfe2e2'], [-40, -14.8, 1.6, '#5f9ad0'], [-47, -15, 1.5, '#17181b'], [20.5, 33, 0.05, '#e4e5e5'], [36, -21, 1.3, '#d9dadb'], [-62, 17, 1.6, '#e9e9e7'], [-22, -16.6, 1.6, '#8a8e92'], [64, -22.4, 1.5, '#e9e9e7'], [-90, -15, 1.6, '#e4e5e5']];
  const body = new THREE.InstancedMesh(carGeometry(fine), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.25 }), cars.length), mm = new THREE.Matrix4();
  cars.forEach(([x, z, a, p], i) => { body.setMatrixAt(i, mm.makeRotationY(a).setPosition(x, 0.17, z)); body.setColorAt(i, new THREE.Color(p)); });
  body.castShadow = body.receiveShadow = true; body.computeBoundingSphere(); all.add(body);
  all.rotation.y = TURN;
  const out = new THREE.Group(); out.add(all);
  return out;
}
