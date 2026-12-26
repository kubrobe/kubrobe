/** The route. `t` runs with the page: each section of the page owns a stretch of it (see Journey.astro). */
import type { Land } from './atlas';
import { Path, type Key } from './rig';

const BEKOBOD = { lon: 69.305233, lat: 40.193493 }, HOOD = { lon: 69.18600, lat: 40.21751 }, RIVER = { lon: 69.2705, lat: 40.2105 };
const HOTEL = { lon: 69.28155, lat: 41.31103 };
const CAMPUS = { lon: 69.33905, lat: 41.27775 }, TOWER = { lon: 69.2845, lat: 41.3455 };
const SUWON = { lon: 127.0458, lat: 37.2825 }, NAMSAN = { lon: 126.9882, lat: 37.5512 }, HAN = { lon: 127.015, lat: 37.53 };

export const KEYS: Key[] = [
  // space
  { t: 0, lon: 62, lat: 20, dist: 11_500_000, az: 180, el: 86, oy: -0.62, mood: 'space' },
  { t: 0.7, lon: 66, lat: 30, dist: 6_200_000, az: 180, el: 86, oy: -0.2, mood: 'space' },
  { t: 1.35, ...RIVER, dist: 620_000, az: 180, el: 88, mood: 'space' },
  { t: 1.75, ...RIVER, dist: 70_000, az: 196, el: 74, mood: 'morning' },
  // Bekobod
  { t: 2.2, ...HOOD, dist: 5_200, az: 186, el: 27, mood: 'sunrise' },
  { t: 2.7, ...HOOD, h: 2, dist: 128, az: 148, el: 21, ox: 0.28, mood: 'morning' },
  { t: 3.7, ...HOOD, h: 2.4, dist: 42, az: 127, el: 3.6, ox: 0.28, mood: 'morning' },
  { t: 3.8, ...HOOD, h: 4, dist: 120, az: 136, el: 24, ox: 0.2, mood: 'morning' },
  { t: 3.98, lon: 69.24, lat: 40.207, dist: 5_000, az: 152, el: 30, mood: 'morning' },
  { t: 4.22, ...BEKOBOD, h: 14, dist: 390, az: 166, el: 11.5, ox: 0.12, mood: 'morning' },
  { t: 4.42, ...BEKOBOD, h: 14, dist: 330, az: 174, el: 10, ox: 0.12, mood: 'morning' },
  { t: 4.8, lon: 69.3, lat: 40.45, dist: 24_000, az: 186, el: 24, mood: 'morning' },
  { t: 5.35, lon: 69.33, lat: 41.05, dist: 26_000, az: 184, el: 26, mood: 'day' },
  // the Tashkent campus
  { t: 5.95, ...CAMPUS, h: 6, dist: 620, az: 160, el: 24, mood: 'day' },
  { t: 6.4, ...CAMPUS, h: 8, dist: 178, az: 114, el: 9.5, ox: 0.28, mood: 'day' },
  { t: 6.95, ...CAMPUS, h: 8, dist: 158, az: 98, el: 8, ox: 0.4, mood: 'day' },
  { t: 7.7, ...CAMPUS, h: 8, dist: 150, az: 78, el: 8, ox: 0.4, mood: 'day' },
  { t: 8.25, ...CAMPUS, h: 6, dist: 215, az: 52, el: 14, ox: -0.4, mood: 'day' },
  { t: 8.95, ...CAMPUS, h: 6, dist: 190, az: 30, el: 13, ox: -0.4, mood: 'day' },
  { t: 9.5, ...CAMPUS, h: 8, dist: 185, az: 8, el: 12, ox: 0.3, mood: 'day' },
  { t: 10.2, ...CAMPUS, h: 8, dist: 215, az: -24, el: 16, ox: 0.3, mood: 'day' },
  // over the city and out
  { t: 10.4, lon: 69.31, lat: 41.295, dist: 7_500, az: -68, el: 40, mood: 'day' },
  { t: 10.62, ...HOTEL, h: 22, dist: 560, az: -84, el: 17, ox: 0.2, mood: 'afternoon' },
  { t: 10.95, ...HOTEL, h: 26, dist: 300, az: -106, el: 8, ox: 0.2, mood: 'afternoon' },
  { t: 11.3, ...TOWER, h: 150, dist: 900, az: -150, el: 9, ox: 0.2, mood: 'afternoon' },
  { t: 11.8, lon: 69.6, lat: 41.36, dist: 90_000, az: -174, el: 66, mood: 'afternoon' },
  { t: 12.1, lon: 70, lat: 41, dist: 1_000_000, az: -180, el: 84, mood: 'space' },
  { t: 12.9, lon: 98, lat: 34, dist: 7_400_000, az: -180, el: 84, ox: 0.3, mood: 'space' },
  { t: 13.7, lon: 122, lat: 37, dist: 2_300_000, az: -180, el: 85, ox: 0.12, mood: 'space' },
  // Suwon
  { t: 14.15, ...SUWON, dist: 80_000, az: -176, el: 78, mood: 'morning' },
  { t: 14.6, ...SUWON, h: 6, dist: 1_300, az: -160, el: 26, mood: 'sunset' },
  { t: 15.1, ...SUWON, h: 8, dist: 520, az: -168, el: 17, ox: 0.3, mood: 'sunset' },
  { t: 16.1, ...SUWON, h: 8, dist: 440, az: -215, el: 16, ox: 0.3, mood: 'sunset' },
  // Seoul
  { t: 16.4, lon: 127.04, lat: 37.33, dist: 9_000, az: -200, el: 27, mood: 'dusk' },
  { t: 16.7, lon: 127.02, lat: 37.42, dist: 14_000, az: -192, el: 22, mood: 'dusk' },
  { t: 17.3, ...HAN, h: 60, dist: 4_300, az: -186, el: 13, mood: 'night' },
  { t: 17.75, lon: 126.996, lat: 37.542, h: 90, dist: 2_400, az: -110, el: 14, ox: 0.2, mood: 'night' },
  { t: 18.2, ...NAMSAN, h: 120, dist: 600, az: -58, el: 5.5, ox: 0.3, mood: 'night' },
  { t: 19.0, ...NAMSAN, h: 128, dist: 430, az: -44, el: 4, ox: 0.3, mood: 'night' },
  { t: 20.0, ...NAMSAN, h: 135, dist: 520, az: -26, el: 4.5, ox: 0.32, mood: 'night' },
];

export const path = new Path(KEYS);
export const END = KEYS[KEYS.length - 1]!.t;
/** Where the flight leaves one country's map for the other's, high above both. */
const CROSS = 12.9;
export const landAt = (t: number): Land => (t < CROSS ? 'uz' : 'kr');
