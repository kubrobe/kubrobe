/**
 * The five islands shown on /work/islands/: a still from src/assets/work/islands/ and a six-second loop from public/islands/.
 * Notes are public facts only, and no home is marked or mentioned.
 */
export const islands = [
  { id: 'bekobod', name: 'Bekobod', note: 'The town I’m from.' },
  { id: 'campus', name: 'Campus', note: 'Ajou University in Tashkent, where I study.' },
  { id: 'tashkent', name: 'Tashkent', note: 'Amir Temur square, in the middle of the city.' },
  { id: 'suwon', name: 'Suwon', note: 'Ajou University in Suwon, where my exchange is coming up.' },
  { id: 'seoul', name: 'Seoul', note: 'Namsan at dusk. I want to work in this city next.' },
] as const;

/**
 * The full 3D version lives on its own branch for now. Its preview is linked from preview builds only,
 * so a production build never sends visitors there.
 */
export const live3d = process.env['VERCEL_ENV'] === 'production' ? undefined : 'https://kubrobe-git-claude-project-thread-paj5rb-najmiddinkurganov-2513.vercel.app/';
