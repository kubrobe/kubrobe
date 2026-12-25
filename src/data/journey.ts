/**
 * The words of the home page, stop by stop. The flight itself is in src/world/journey.ts; `t` ties
 * the two together. Personal facts come from profile.ts, projects and the certificate from the
 * content collections. Notes on places are public facts only.
 */
import type { Land } from '@/world/atlas';

export interface Stop {
  id: string;
  /** Name in the menu; leave out for the stretches between places. */
  menu?: string;
  t: [from: number, to: number];
  /** Length of the scroll, in screens. */
  screens: number;
  /** One short line. The second part is set dimmer. */
  line: [string, string?];
  /** Which half of the picture the words may use on wide screens. */
  side: 'left' | 'right' | 'center';
}

export const stops: Stop[] = [
  { id: 'start', menu: 'Start', t: [0, 1.2], screens: 1.1, line: ['Najmiddin Kurganov'], side: 'center' },
  { id: 'dive', t: [1.2, 2.5], screens: 1.4, line: ['It starts on', 'the Syr Darya.'], side: 'center' },
  { id: 'bekobod', menu: 'Bekobod', t: [2.5, 3.75], screens: 1.9, line: ['Bekobod.', 'I’m from here.'], side: 'left' },
  { id: 'north', t: [3.75, 5.85], screens: 1.9, line: ['120 km north,', 'Tashkent.'], side: 'center' },
  { id: 'tashkent', menu: 'Ajou University in Tashkent', t: [5.85, 6.75], screens: 1.6, line: ['Ajou University', 'in Tashkent.'], side: 'left' },
  { id: 'skillswap', menu: 'SkillSwap', t: [6.75, 7.95], screens: 2.3, line: ['SkillSwap.'], side: 'left' },
  { id: 'doran', menu: 'Doran', t: [7.95, 9.15], screens: 2.3, line: ['Doran.'], side: 'right' },
  { id: 'tools', menu: 'What I build with', t: [9.15, 10.3], screens: 1.5, line: ['What I', 'build with.'], side: 'left' },
  { id: 'city', t: [10.3, 11.5], screens: 1.8, line: ['The city', 'I study in.'], side: 'left' },
  { id: 'ielts', menu: 'IELTS', t: [11.5, 13.7], screens: 2.6, line: ['Ready for', 'the next flight.'], side: 'left' },
  { id: 'suwon', menu: 'Ajou University in Suwon', t: [13.7, 16.1], screens: 2.2, line: ['Ajou University', 'in Suwon.'], side: 'left' },
  { id: 'dusk', t: [16.1, 17.6], screens: 1.5, line: ['30 km north,', 'Seoul.'], side: 'center' },
  { id: 'seoul', menu: 'Seoul', t: [17.6, 20], screens: 2, line: ['Next:', 'work in Seoul.'], side: 'left' },
];

/** Points in the world a visitor can tap. */
export interface Pin {
  id: string;
  land: Land;
  lon: number;
  lat: number;
  /** Metres above the ground. */
  h: number;
  t: [from: number, to: number];
  title: string;
  note: string;
  link?: { label: string; href: string };
}

export const pins: Pin[] = [
  { id: 'dam', land: 'uz', lon: 69.3052, lat: 40.1935, h: 30, t: [2.45, 3.7], title: 'Farkhad dam', note: 'It holds back the Syr Darya at Bekobod.' },
  { id: 'river', land: 'uz', lon: 69.3078, lat: 40.1895, h: 2, t: [2.6, 3.6], title: 'Syr Darya', note: 'The river Bekobod is built along.' },
  { id: 'works', land: 'uz', lon: 69.29, lat: 40.2353, h: 55, t: [3.8, 4.6], title: 'Steel works', note: 'The metallurgical plant of Bekobod.' },
  { id: 'aut', land: 'uz', lon: 69.33935, lat: 41.27752, h: 24, t: [5.7, 6.85], title: 'Ajou University in Tashkent', note: 'Where I study IT-Business. Third year, graduating in May 2028.', link: { label: 'About me', href: '/about/' } },
  { id: 'hotel', land: 'uz', lon: 69.2828, lat: 41.3114, h: 66, t: [10.5, 11.02], title: 'Hotel Uzbekistan', note: 'The open-book building on Amir Temur square.' },
  { id: 'tv', land: 'uz', lon: 69.2845, lat: 41.3455, h: 240, t: [11.1, 11.6], title: 'Tashkent TV Tower', note: '375 metres from the ground to the tip.' },
  { id: 'ajou', land: 'kr', lon: 127.0458, lat: 37.2825, h: 40, t: [14.45, 16.15], title: 'Ajou University', note: 'The main campus, in Suwon. My exchange here is coming up.' },
  { id: 'namsan', land: 'kr', lon: 126.9882, lat: 37.5512, h: 150, t: [17.7, 19.9], title: 'N Seoul Tower', note: 'On top of Namsan, in the middle of the city.' },
  { id: 'lotte', land: 'kr', lon: 127.1025, lat: 37.5126, h: 560, t: [17.9, 19.6], title: 'Lotte World Tower', note: '123 floors, the tallest building in Korea.' },
];
