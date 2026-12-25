/** The route. `t` runs with the page: each section of the page owns a stretch of it (see Journey.astro). */
import type { Land } from './atlas';
import { Path, type Key } from './rig';

const BEKOBOD = { lon: 69.305233, lat: 40.193493 }, RIVER = { lon: 69.2705, lat: 40.2105 }, WORKS = { lon: 69.29, lat: 40.2375 };
const CAMPUS = { lon: 69.33905, lat: 41.27775 }, SQUARE = { lon: 69.2812, lat: 41.3112 }, TOWER = { lon: 69.2845, lat: 41.3455 };
const SUWON = { lon: 127.0458, lat: 37.2825 }, NAMSAN = { lon: 126.9882, lat: 37.5512 }, HAN = { lon: 127.015, lat: 37.53 };

export const KEYS: Key[] = [
  // space
  { t: 0, lon: 62, lat: 20, dist: 11_500_000, az: 180, el: 86, oy: -0.62, mood: 'space' },
  { t: 0.7, lon: 66, lat: 30, dist: 6_200_000, az: 180, el: 86, oy: -0.2, mood: 'space' },
  { t: 1.35, ...RIVER, dist: 620_000, az: 180, el: 88, mood: 'space' },
  { t: 1.75, ...RIVER, dist: 70_000, az: 196, el: 74, mood: 'morning' },
  // Bekobod
  { t: 2.2, ...RIVER, dist: 9_000, az: 236, el: 24, mood: 'sunrise' },
  { t: 2.7, ...BEKOBOD, h: 10, dist: 640, az: 252, el: 13, ox: 0.3, mood: 'sunrise' },
  { t: 3.7, ...BEKOBOD, h: 12, dist: 560, az: 274, el: 15, ox: 0.3, mood: 'sunrise' },
  { t: 4.35, ...WORKS, h: 20, dist: 1_250, az: 205, el: 14, ox: 0.12, mood: 'sunrise' },
  { t: 4.8, lon: 69.3, lat: 40.45, dist: 24_000, az: 186, el: 24, mood: 'morning' },
  { t: 5.35, lon: 69.33, lat: 41.05, dist: 26_000, az: 184, el: 26, mood: 'day' },
  // the Tashkent campus
  { t: 5.95, ...CAMPUS, h: 6, dist: 620, az: 160, el: 24, mood: 'day' },
  { t: 6.4, ...CAMPUS, h: 8, dist: 290, az: 112, el: 14, ox: 0.28, mood: 'day' },
  { t: 6.95, ...CAMPUS, h: 8, dist: 280, az: 96, el: 13, ox: 0.4, mood: 'day' },
  { t: 7.7, ...CAMPUS, h: 8, dist: 265, az: 74, el: 14, ox: 0.4, mood: 'day' },
  { t: 8.25, ...CAMPUS, h: 8, dist: 280, az: 52, el: 18, ox: -0.4, mood: 'day' },
  { t: 8.95, ...CAMPUS, h: 8, dist: 265, az: 30, el: 18, ox: -0.4, mood: 'day' },
  { t: 9.5, ...CAMPUS, h: 8, dist: 230, az: 8, el: 17, ox: 0.3, mood: 'day' },
  { t: 10.2, ...CAMPUS, h: 8, dist: 250, az: -24, el: 20, ox: 0.3, mood: 'day' },
  // over the city and out
  { t: 10.4, lon: 69.31, lat: 41.295, dist: 7_500, az: -68, el: 40, mood: 'day' },
  { t: 10.66, ...SQUARE, h: 24, dist: 700, az: -84, el: 15, ox: 0.2, mood: 'day' },
  { t: 10.95, ...SQUARE, h: 24, dist: 580, az: -104, el: 12, ox: 0.2, mood: 'day' },
  { t: 11.3, ...TOWER, h: 150, dist: 900, az: -150, el: 9, ox: 0.2, mood: 'day' },
  { t: 11.8, lon: 69.6, lat: 41.36, dist: 90_000, az: -174, el: 66, mood: 'day' },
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
