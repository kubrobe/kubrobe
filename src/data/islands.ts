/**
 * The home page: five places as islands, and what can be opened on each one's map.
 * Personal facts come from profile.ts, projects and the certificate from the content collections.
 * Notes on places are public facts only, and no home is marked.
 */
import type { Land } from '@/world/atlas';
import type { Track } from '@/scripts/air';
import { races } from './races';

/** Metres in the local map (see src/world/atlas.ts), and how the camera looks at it. */
export interface View { at: readonly [x: number, z: number]; h: number; dist: number; az: number; el: number }

export interface Spot extends View {
  /** Also the address: /#id opens the island and goes there. */
  id: string;
  /** On the marker and the button. */
  name: string;
  /** Height of the marker above the ground. */
  pin: number;
  /** Name in the menu; leave out for places without a page of their own. */
  menu?: string;
  /** The headline when it is open. The second part is set dimmer. */
  line: [string, string?];
  /** For places whose text is one sentence. */
  note?: string;
}

export interface Island {
  id: string;
  name: string;
  /** Under the name on the open map. */
  sub: string;
  land: Land;
  mood: string;
  /** Radius of the land that floats, in metres. */
  r: number;
  /** How the island is seen on the home page: must match scripts/world/render/isle.mjs. */
  home: View;
  /** How its map is first seen. */
  open: View;
  /** Where Walk begins, and which way one looks first (0 north, 90 east); without it, wherever the map stands. */
  walk?: { at: readonly [x: number, z: number]; way: number; up: number };
  /** Centre and width on phones, in hundredths of the window's width, and on wide screens: centre in hundredths of the picture, width in hundredths of the window. */
  phone: [x: number, y: number, w: number];
  wide: [x: number, y: number, w: number];
  /** The drone race here. */
  race: Track;
  spots: Spot[];
}

const HOOD = [-9690, 59277] as const, CAMPUS = [3219.5, -58747] as const, SQUARE = [-1713, -62474] as const, SUWON = [-350, 13050] as const, NAMSAN = [-5455, -16832] as const;
const on = (c: readonly [number, number], x: number, z: number) => [c[0] + x, c[1] + z] as const;

/** From north to south, as they float down the page. */
export const islands: Island[] = [
  {
    id: 'seoul', name: 'Seoul', sub: 'Next: work here', land: 'kr', mood: 'dusk', race: races.seoul, r: 430,
    home: { at: NAMSAN, h: -52, dist: 1806, az: -44, el: 16 }, open: { at: NAMSAN, h: 60, dist: 900, az: -44, el: 26 }, walk: { at: on(NAMSAN, 74, -2), way: 268, up: 16 },
    phone: [69, 31.6, 64.5], wide: [87, 66, 27],
    spots: [
      { id: 'contact', name: 'Namsan', menu: 'Seoul', at: NAMSAN, h: 110, dist: 520, az: -30, el: 12, pin: 244, line: ['Next:', 'work in Seoul.'] },
      { id: 'lotte', name: 'Lotte World Tower', at: [4645, -12535], h: 240, dist: 1500, az: -60, el: 14, pin: 560, line: ['Lotte World Tower'], note: '123 floors, the tallest building in Korea.' },
    ],
  },
  {
    id: 'suwon', name: 'Suwon', sub: 'My exchange is coming up', land: 'kr', mood: 'sunset', race: races.suwon, r: 330,
    home: { at: SUWON, h: -73, dist: 1287, az: -190, el: 28 }, open: { at: SUWON, h: 0, dist: 640, az: -190, el: 36 }, walk: { at: on(SUWON, -40, -58), way: 325, up: 4 },
    phone: [30, 64.5, 60.5], wide: [76, 26, 26],
    spots: [
      { id: 'exchange', name: 'Ajou University', menu: 'Suwon', at: on(SUWON, -40, -30), h: 8, dist: 330, az: -205, el: 24, pin: 40, line: ['Ajou University', 'in Suwon.'] },
      { id: 'pitch', name: 'Football field', at: on(SUWON, -141, 224), h: 2, dist: 170, az: -170, el: 26, pin: 14, line: ['Football field'], note: 'On the lower side of the campus.' },
    ],
  },
  {
    id: 'tashkent', name: 'Tashkent', sub: 'The city I study in', land: 'uz', mood: 'afternoon', race: races.tashkent, r: 235,
    home: { at: SQUARE, h: -42, dist: 917, az: -100, el: 24 }, open: { at: on(SQUARE, 70, 20), h: 8, dist: 420, az: -100, el: 30 },
    phone: [69, 99.3, 63], wide: [60, 73, 28],
    spots: [
      { id: 'city', name: 'Amir Temur square', menu: 'Tashkent', at: SQUARE, h: 6, dist: 130, az: -70, el: 22, pin: 20, line: ['The city', 'I study in.'], note: 'Amir Temur square is the middle of it. The university is a drive to the south east.' },
      { id: 'hotel', name: 'Hotel Uzbekistan', at: on(SQUARE, 262, -21), h: 34, dist: 330, az: -98, el: 13, pin: 82, line: ['Hotel Uzbekistan'], note: 'The open-book building on Amir Temur square.' },
      { id: 'tv', name: 'TV Tower', at: [-1295, -66296], h: 150, dist: 900, az: -150, el: 12, pin: 380, line: ['Tashkent TV Tower'], note: '375 metres from the ground to the tip.' },
    ],
  },
  {
    id: 'campus', name: 'Campus', sub: 'Where I study and build', land: 'uz', mood: 'day', race: races.campus, r: 175,
    home: { at: CAMPUS, h: -38, dist: 682, az: 114, el: 27 }, open: { at: on(CAMPUS, 14, -28), h: 4, dist: 300, az: 114, el: 36 }, walk: { at: on(CAMPUS, 101, -27), way: 288, up: 5 },
    phone: [30, 132.9, 63], wide: [47, 28, 26],
    spots: [
      { id: 'studies', name: 'My studies', menu: 'Ajou University in Tashkent', at: on(CAMPUS, 58, -34), h: 8, dist: 120, az: 110, el: 16, pin: 22, line: ['Ajou University', 'in Tashkent.'] },
      { id: 'skillswap', name: 'SkillSwap', menu: 'SkillSwap', at: on(CAMPUS, 16, -26), h: 6, dist: 130, az: 140, el: 24, pin: 18, line: ['SkillSwap.'] },
      { id: 'doran', name: 'Doran', menu: 'Doran', at: on(CAMPUS, 39, -62), h: 8, dist: 130, az: 60, el: 24, pin: 24, line: ['Doran.'] },
      { id: 'tools', name: 'What I build with', menu: 'What I build with', at: on(CAMPUS, -34, 4), h: 6, dist: 140, az: 170, el: 26, pin: 18, line: ['What I', 'build with.'] },
      { id: 'ielts', name: 'IELTS', menu: 'IELTS', at: on(CAMPUS, 94, -34), h: 4, dist: 74, az: 100, el: 18, pin: 9, line: ['IELTS.', 'Ready to go.'] },
    ],
  },
  {
    id: 'bekobod', name: 'Bekobod', sub: 'I’m from here', land: 'uz', mood: 'morning', race: races.bekobod, r: 74,
    home: { at: HOOD, h: -16, dist: 289, az: 148, el: 25 }, open: { at: HOOD, h: 0, dist: 165, az: 148, el: 34 },
    phone: [60, 175, 81.5], wide: [21, 68, 38],
    spots: [
      { id: 'about', name: 'Navro‘z', menu: 'Bekobod', at: HOOD, h: 2, dist: 58, az: 140, el: 20, pin: 9, line: ['Bekobod.', 'I’m from here.'] },
      { id: 'dam', name: 'Farkhad dam', at: [445, 61950], h: 14, dist: 470, az: 168, el: 14, pin: 34, line: ['Farkhad dam'], note: 'It holds back the Syr Darya at Bekobod.' },
    ],
  },
];
export const spots = islands.flatMap((i) => i.spots.map((s) => ({ ...s, island: i.id })));
/** The menu: the places in the order I lived them. */
export const journey = [...islands].reverse().flatMap((i) => i.spots.filter((s) => s.menu).map((s) => ({ id: s.id, label: s.menu! })));
