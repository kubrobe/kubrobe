/**
 * The playable phones: real screenshots from the project repositories, wired together.
 * A spot is a tappable area on a screenshot, in percent of its width and height, placed over a control
 * that is really drawn there. Never add a screen or a spot the screenshot does not show.
 */
import type { ImageMetadata } from 'astro';
import webHome from '@/assets/work/skillswap/web-home.jpg';
import webBrowse from '@/assets/work/skillswap/web-browse.jpg';
import webLessons from '@/assets/work/skillswap/web-lessons.jpg';
import webSwaps from '@/assets/work/skillswap/web-swaps.jpg';
import andBrowse from '@/assets/work/skillswap/android-browse.jpg';
import andLessons from '@/assets/work/skillswap/android-lessons.jpg';
import andTeach from '@/assets/work/skillswap/android-teach.jpg';
import andProfile from '@/assets/work/skillswap/android-profile.jpg';
import doranPath from '@/assets/work/doran/learn-path.png';
import doranMatch from '@/assets/work/doran/match-pairs.png';
import doranSound from '@/assets/work/doran/build-korean.png';
import ksStreet from '@/assets/work/korean-street/street.png';
import ksWords from '@/assets/work/korean-street/two-words.png';
import ksScene from '@/assets/work/korean-street/scene.png';
import ksCard from '@/assets/work/korean-street/card.png';
import ksSpeak from '@/assets/work/korean-street/speak.png';

export interface Spot { x: number; y: number; w: number; h: number; to: string; label: string }
export interface Screen { id: string; label: string; src: ImageMetadata; alt: string; spots: Spot[] }
export interface Mode { id: string; label: string; screens: Screen[] }
export interface PlayApp {
  name: string;
  /** Screenshot shape, width / height, so the spots line up. */
  ratio: string;
  modes: Mode[];
  /** Screens shown in turn while the visitor scrolls, until they tap the phone themselves. */
  tour: string[];
}

/* SkillSwap website: the bar at the bottom of every screen. */
const webNav = ([
  ['web-home', 'Home', 4.8], ['web-browse', 'Browse', 23], ['web-lessons', 'Lessons', 40.8], ['web-swaps', 'Swaps', 58.8],
] as const).map(([to, label, x]): Spot => ({ to, label, x, y: 89.5, w: 18, h: 9 }));

/* SkillSwap Android: its own bottom bar. */
const andNav = ([
  ['and-browse', 'Browse', 5.5], ['and-lessons', 'Lessons', 27.7], ['and-teach', 'Teach', 49.9], ['and-profile', 'Profile', 72],
] as const).map(([to, label, x]): Spot => ({ to, label, x, y: 90, w: 22, h: 8.5 }));

export const apps: Record<string, PlayApp> = {
  skillswap: {
    name: 'SkillSwap',
    ratio: '450 / 954',
    tour: ['web-home', 'web-lessons', 'and-browse', 'and-lessons'],
    modes: [
      {
        id: 'web', label: 'Website',
        screens: [
          { id: 'web-home', label: 'Home', src: webHome, alt: 'SkillSwap website home screen with time-bank credits, open swaps and two-way matches.', spots: [{ to: 'web-browse', label: 'Find more', x: 66, y: 41.5, w: 31, h: 6 }, ...webNav] },
          { id: 'web-browse', label: 'Browse', src: webBrowse, alt: 'SkillSwap website browse screen with search, categories, most offered skills and members.', spots: webNav },
          { id: 'web-lessons', label: 'Lessons', src: webLessons, alt: 'SkillSwap website lessons screen with weekly free times and a book button that costs one credit.', spots: webNav },
          { id: 'web-swaps', label: 'Swaps', src: webSwaps, alt: 'SkillSwap website swap screen with status history and a review.', spots: webNav },
        ],
      },
      {
        id: 'android', label: 'Android app',
        screens: [
          { id: 'and-browse', label: 'Browse', src: andBrowse, alt: 'SkillSwap Android browse screen with search, live activity, swipe to swap and perfect matches.', spots: andNav },
          { id: 'and-lessons', label: 'Lessons', src: andLessons, alt: 'SkillSwap Android My lessons screen with upcoming lessons and check-in buttons.', spots: andNav },
          { id: 'and-teach', label: 'Teach', src: andTeach, alt: 'SkillSwap Android screen for publishing a skill to teach.', spots: andNav },
          { id: 'and-profile', label: 'Profile', src: andProfile, alt: 'SkillSwap Android profile screen of a demo member with lessons, reputation and level.', spots: andNav },
        ],
      },
    ],
  },
  doran: {
    name: 'Doran',
    ratio: '1080 / 2400',
    tour: ['learn', 'match', 'sound'],
    modes: [
      {
        id: 'app', label: 'Android app',
        screens: [
          { id: 'learn', label: 'Lesson path', src: doranPath, alt: 'Doran lesson path with Hangul unit 1, a start button and locked lessons.', spots: [{ to: 'match', label: 'Start the lesson', x: 38, y: 40.5, w: 24, h: 11.5 }] },
          { id: 'match', label: 'Match pairs', src: doranMatch, alt: 'Doran exercise: tap the matching pairs of Korean vowels and their romanisation.', spots: [{ to: 'sound', label: 'Answer the pairs', x: 5, y: 23, w: 90, h: 28 }, { to: 'learn', label: 'Close the lesson', x: 2, y: 5.5, w: 12, h: 6 }] },
          { id: 'sound', label: 'Name the sound', src: doranSound, alt: 'Doran exercise asking what sound a Hangul syllable makes, with four answers and the correct one marked.', spots: [{ to: 'learn', label: 'Continue', x: 5, y: 89.5, w: 90, h: 6 }, { to: 'learn', label: 'Close the lesson', x: 2, y: 5.5, w: 12, h: 6 }] },
        ],
      },
    ],
  },
  'korean-street': {
    name: 'Korean street',
    ratio: '401 / 870',
    tour: ['street', 'words', 'scene', 'speak'],
    modes: [
      {
        id: 'app', label: 'Website',
        screens: [
          { id: 'street', label: 'The street', src: ksStreet, alt: 'Korean street by day: small shops on a green hillside under a blue sky, with a panel for the next task.', spots: [{ to: 'card', label: 'Open the bookshop', x: 5, y: 67, w: 41, h: 12 }, { to: 'words', label: 'Open the singing room', x: 55, y: 67, w: 41, h: 12 }, { to: 'scene', label: 'Open the window café', x: 5, y: 51.5, w: 41, h: 12 }, { to: 'speak', label: 'Open the store', x: 55, y: 51.5, w: 41, h: 12 }] },
          { id: 'words', label: 'Two words', src: ksWords, alt: 'Korean street listening drill: a play button and two close Korean words to choose from.', spots: [{ to: 'street', label: 'Back to the street', x: 4, y: 1, w: 13, h: 7 }] },
          { id: 'scene', label: 'Drama scene', src: ksScene, alt: 'Korean street drama scene before the text is shown, with buttons to play it slower or at TV speed.', spots: [{ to: 'street', label: 'Back to the street', x: 4, y: 1, w: 13, h: 7 }] },
          { id: 'speak', label: 'Speaking', src: ksSpeak, alt: 'Korean street speaking step after a recording: every syllable came through.', spots: [{ to: 'street', label: 'Back to the street', x: 4, y: 1, w: 13, h: 7 }] },
          { id: 'card', label: 'Review card', src: ksCard, alt: 'Korean street review card turned over, asking whether you knew it.', spots: [{ to: 'street', label: 'Back to the street', x: 4, y: 1, w: 13, h: 7 }] },
        ],
      },
    ],
  },
};
