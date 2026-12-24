/**
 * Pixel art for the journey map, drawn in code: a night landscape with a river at Bekobod, mountains and
 * the TV tower at Tashkent, the university, and a flag at graduation. A sketch of a route, not a real map:
 * no distances or directions are meant.
 */
export const MAP = { w: 360, h: 112 };
/** The road, as points on the map. */
export const PATH: [number, number][] = [[40, 92], [72, 92], [92, 84], [128, 84], [146, 90], [190, 90], [206, 84], [236, 84], [262, 84], [284, 72], [322, 72]];
/** Index in PATH of each stop. */
export const STOPS = [0, 5, 7, 10];

type Ctx = CanvasRenderingContext2D;
const box = (c: Ctx, x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
/** A repeatable scatter, so the picture is the same on every visit. */
const rand = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const peak = (c: Ctx, x: number, base: number, h: number, color: string, snow: string) => {
  for (let i = 0; i < h; i += 2) {
    const half = i;
    box(c, x - half, base - h + i, half * 2 + 2, 2, i < h * 0.28 ? snow : color);
  }
};
const house = (c: Ctx, x: number, y: number, roof: string) => {
  box(c, x, y + 6, 14, 9, '#c9b79a');
  for (let i = 0; i < 6; i += 2) box(c, x + 4 - i, y + i, 6 + i * 2, 2, roof);
  box(c, x + 3, y + 9, 3, 3, '#ffd76a');
  box(c, x + 9, y + 9, 3, 6, '#4a3526');
};
const tree = (c: Ctx, x: number, y: number) => {
  box(c, x + 2, y + 6, 2, 4, '#5a4030');
  box(c, x, y + 2, 6, 5, '#2d5a49');
  box(c, x + 1, y, 4, 2, '#2d5a49');
};
const block = (c: Ctx, x: number, y: number, w: number, h: number, r: () => number) => {
  box(c, x, y, w, h, '#34343a');
  for (let wy = y + 3; wy < y + h - 3; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) box(c, wx, wy, 2, 2, r() > 0.45 ? '#ffd76a' : '#1c1c22');
};

/** Everything that never moves. */
export function scenery(c: Ctx) {
  const r = rand(11);
  box(c, 0, 0, MAP.w, MAP.h, '#0a0d14');
  for (let i = 0; i < 80; i++) box(c, r() * MAP.w, r() * 46, 1, 1, r() > 0.8 ? '#f2f2f0' : '#5c6272');
  box(c, 330, 12, 10, 10, '#f2eeda'); box(c, 327, 10, 8, 8, '#0a0d14');
  peak(c, 108, 66, 30, '#1c2433', '#8d97ab');
  peak(c, 140, 66, 42, '#222b3c', '#c4ccda');
  peak(c, 178, 66, 28, '#1c2433', '#8d97ab');
  peak(c, 300, 66, 24, '#1a2130', '#6c768a');
  // Ground.
  box(c, 0, 64, MAP.w, MAP.h - 64, '#152a20');
  for (let i = 0; i < 260; i++) box(c, r() * MAP.w, 66 + r() * (MAP.h - 68), r() > 0.5 ? 2 : 1, 1, r() > 0.6 ? '#24473a' : '#1c3a2c');
  // The river at Bekobod, with a bridge where the road crosses.
  for (let y = 64; y < MAP.h; y += 2) {
    const x = 56 + Math.round(Math.sin(y / 9) * 3);
    box(c, x, y, 11, 2, '#2a6d8f');
    if (y % 6 === 0) box(c, x + 3, y, 4, 1, '#7fc0da');
  }
  // Road: a dirt track; the part still ahead is only dotted.
  for (let i = 1; i < PATH.length; i++) {
    const [ax, ay] = PATH[i - 1]!, [bx, by] = PATH[i]!;
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let s = 0; s <= steps; s++) {
      const x = ax + ((bx - ax) * s) / steps, y = ay + ((by - ay) * s) / steps;
      if (i <= STOPS[2]!) box(c, x - 1, y - 1, 3, 4, '#8a7452');
      else if (s % 6 < 3) box(c, x - 1, y, 3, 2, '#8a7452');
    }
  }
  box(c, 54, 90, 16, 6, '#6d5135'); box(c, 54, 88, 16, 1, '#c9b79a'); box(c, 54, 97, 16, 1, '#c9b79a');
  // Bekobod.
  house(c, 12, 70, '#a4503c'); house(c, 30, 66, '#63b393');
  tree(c, 4, 96); tree(c, 44, 70); tree(c, 76, 98); tree(c, 92, 66); tree(c, 112, 96);
  // Tashkent, with the TV tower.
  block(c, 152, 58, 14, 24, r); block(c, 170, 48, 16, 34, r); block(c, 202, 60, 12, 16, r);
  box(c, 195, 30, 2, 46, '#c9c9c4'); box(c, 192, 46, 8, 4, '#c9c9c4'); box(c, 193, 58, 6, 3, '#c9c9c4');
  box(c, 196, 22, 1, 8, '#c9c9c4'); box(c, 196, 21, 1, 1, '#ff6a5a');
  box(c, 190, 72, 3, 8, '#8f8f8a'); box(c, 199, 72, 3, 8, '#8f8f8a');
  // The university: steps, columns, roof.
  box(c, 222, 74, 34, 3, '#c9c9c4');
  for (let x = 224; x <= 252; x += 7) box(c, x, 62, 3, 12, '#e6e4dc');
  box(c, 222, 59, 34, 3, '#c9c9c4');
  for (let i = 0; i < 8; i += 2) box(c, 237 - i * 2, 51 + i, 4 + i * 4, 2, '#63b393');
  tree(c, 214, 96); tree(c, 258, 94); tree(c, 272, 52); tree(c, 296, 88); tree(c, 340, 82); tree(c, 350, 96);
  // Graduation: a flag and a cap.
  box(c, 332, 44, 2, 28, '#c9c9c4'); box(c, 334, 44, 16, 10, '#63b393'); box(c, 334, 54, 10, 2, '#2d5a49');
  box(c, 311, 46, 14, 3, '#f2f2f0'); box(c, 314, 49, 8, 4, '#f2f2f0'); box(c, 324, 48, 1, 7, '#ffd76a');
}

/** The traveller: an original little figure with a backpack. Feet at (x, y). */
export function walker(c: Ctx, x: number, y: number, step: number, left: boolean) {
  const px = Math.round(x) - 4, py = Math.round(y) - 13;
  const p = (dx: number, dy: number, w: number, h: number, color: string) => box(c, px + (left ? 8 - dx - w : dx), py + dy, w, h, color);
  p(2, 0, 5, 2, '#2b1d14'); p(2, 2, 5, 3, '#e4bd96'); p(5, 3, 1, 1, '#111111');
  p(2, 5, 5, 5, '#63b393'); p(0, 5, 2, 4, '#c9a46a'); p(7, 6, 1, 3, '#e4bd96');
  if (step === 1) { p(1, 10, 2, 3, '#e6e4dc'); p(6, 10, 2, 3, '#e6e4dc'); }
  else { p(2, 10, 2, 3, '#e6e4dc'); p(5, 10, 2, 3, '#e6e4dc'); }
}
