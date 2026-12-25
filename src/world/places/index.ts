import type { Land } from '../atlas';
import type { Place } from '../world';
import { HOTEL, SQUARE, TOWER, square, tower } from './tashkent';
import { SUWON, suwon } from './suwon';
import { LOTTE, NAMSAN, bridges, lotte, namsan } from './seoul';
import { HOOD, hood } from './hood';
import { DAM, WORKS, dam, isHall, works } from './bekobod';

/** The paved base of the Tashkent campus, as in tashkent-campus.js. */
const BASE = [[50, -142], [-58, -138], [-134, -40], [-132, 58], [-27, 134], [150, -6], [106, -116]] as const;
/** Is a point on that base, or within `m` metres of it? */
const onCampus = (x: number, z: number, m: number) => BASE.every(([ax, az], i) => {
  const [bx, bz] = BASE[(i + 1) % BASE.length]!, l = Math.hypot(bx - ax, bz - az);
  return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / l < m;
});

/** The hand-made places, by country. Positions are metres in the local map (see atlas.ts). */
export const PLACES: Record<Land, Place[]> = {
  uz: [
    // the neighbourhood: nothing built by hand, the camera and the shadows just come here
    { id: 'hood', at: HOOD, shade: 190, lift: 0.05, pad: { r: 55, blend: 60 }, build: hood, clear: (x, z, tree) => (tree ? Math.abs(x) > 34 || z < -36 || (z > 27 && Math.abs(x) > 17) || z > 80 : Math.abs(x) > 40 || z < -48 || z > 34) },
    { id: 'dam', at: DAM, shade: 700, build: dam, clear: (x, z) => Math.hypot(x, z) > 60 || x + DAM[0] > 500 },
    { id: 'works', at: WORKS, shade: 1300, build: works, clear: (x, z) => !isHall(x + WORKS[0], z + WORKS[1]) },
    { id: 'campus', at: [3219.5, -58747], lift: 0.12, shade: 185, pad: { r: 175, blend: 120 }, clear: (x, z, tree) => !onCampus(x, z, tree ? 4 : 9), build: async (c) => (await import('./tashkent-campus.js')).campus(c) },
    { id: 'square', at: SQUARE, shade: 480, build: square, clear: (x, z) => Math.hypot(x + SQUARE[0] - HOTEL[0], z + SQUARE[1] - HOTEL[1]) > 58 && Math.hypot(x, z) > 20 },
    { id: 'tower', at: TOWER, shade: 420, build: tower, clear: (x, z) => Math.hypot(x, z) > 62 },
  ],
  kr: [
    { id: 'suwon', at: SUWON, shade: 430, build: suwon },
    { id: 'namsan', at: NAMSAN, shade: 700, build: namsan, clear: (x, z, tree) => Math.hypot(x, z) > (tree ? 40 : 520) },
    { id: 'lotte', at: LOTTE, shade: 700, focus: false, build: lotte, clear: (x, z) => Math.hypot(x, z) > 60 },
    { id: 'han', at: [0, 0], shade: 1, focus: false, flat: true, build: bridges },
  ],
};
