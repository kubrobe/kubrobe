import type { Land } from '../atlas';
import type { Place } from '../world';
import { SQUARE, TOWER, tower } from './tashkent';
import { offSquare, square } from './square';
import { SUWON, offPitch, suwon } from './suwon';
import { LOTTE, NAMSAN, bridges, lotte, namsan, offNamsan } from './seoul';
import { HOOD, hood, offHood } from './hood';
import { campusLife, hoodLife, namsanLife, squareLife, suwonLife } from './life';
import { DAM, WORKS, dam, isHall, works } from './bekobod';

/** The land of the Tashkent campus, as in tashkent-campus.js. */
const BASE = [[72, -142], [-58, -138], [-134, -40], [-132, 58], [-44, 124], [126, -16.7]] as const;
const CAMPUS = [3219.5, -58747] as const;
/** Is a point on that base, or within `m` metres of it? */
const onCampus = (x: number, z: number, m: number) => BASE.every(([ax, az], i) => {
  const [bx, bz] = BASE[(i + 1) % BASE.length]!, l = Math.hypot(bx - ax, bz - az);
  return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / l < m;
});

/** The hand-made places, by country. Positions are metres in the local map (see atlas.ts). */
export const PLACES: Record<Land, Place[]> = {
  uz: [
    // a corner of the town: its own houses, lanes and trees fill the box, so everything mapped steps aside
    { id: 'hood', fill: 420, at: HOOD, shade: 118, lift: 0.05, pad: { r: 118, blend: 70 }, build: hood, clear: offHood },
    { id: 'hood-life', at: HOOD, shade: 1, focus: false, lift: 0.05, build: hoodLife },
    { id: 'dam', at: DAM, shade: 700, build: dam, clear: (x, z) => Math.hypot(x, z) > 60 || x + DAM[0] > 500 },
    { id: 'works', at: WORKS, shade: 1300, build: works, clear: (x, z) => !isHall(x + WORKS[0], z + WORKS[1]) },
    { id: 'campus', fill: 470, at: CAMPUS, lift: 0.12, shade: 185, pad: { r: 175, blend: 120 }, clear: (x, z, tree) => !onCampus(x, z, tree ? 2 : 3), build: async (c) => (await import('./tashkent-campus.js')).campus(c) },
    { id: 'campus-life', at: CAMPUS, shade: 1, focus: false, lift: 0.12, build: (c) => campusLife(c, CAMPUS) },
    { id: 'square', fill: 470, at: SQUARE, shade: 330, pad: { r: 100, blend: 45 }, build: square, clear: offSquare },
    { id: 'square-life', at: SQUARE, shade: 1, focus: false, build: (c) => squareLife(c, SQUARE) },
    { id: 'tower', fill: 300, at: TOWER, shade: 420, build: tower, clear: (x, z) => Math.hypot(x, z) > 62 },
  ],
  kr: [
    { id: 'suwon', fill: 470, at: SUWON, shade: 430, build: suwon, clear: offPitch },
    { id: 'suwon-life', at: SUWON, shade: 1, focus: false, build: (c) => suwonLife(c, SUWON) },
    { id: 'namsan', at: NAMSAN, shade: 700, build: namsan, clear: offNamsan },
    { id: 'namsan-life', at: NAMSAN, shade: 1, focus: false, build: (c) => namsanLife(c, NAMSAN) },
    { id: 'lotte', fill: 360, at: LOTTE, shade: 700, focus: false, build: lotte, clear: (x, z) => Math.hypot(x, z) > 60 },
    { id: 'han', at: [0, 0], shade: 1, focus: false, flat: true, build: bridges },
  ],
};
