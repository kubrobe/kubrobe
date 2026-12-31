/**
 * Three languages. English is written in the components and content files, as before. Korean and Uzbek live in
 * ko.json and uz.json: { "the English text": "the translation" }. src/middleware.ts swaps the text in the finished
 * page, so /ko/about/ is an ordinary static page like /about/.
 *
 * To change a translation, edit the JSON. New English text shows in English on the other pages until it has a line
 * there; the build prints what is missing. Numbers are matched as #, so "All # entries" covers every count.
 * Inside a sentence, <1>…</1> marks the first link, bold or italic part, <2>…</2> the second, and so on.
 */
import ko from './ko.json';
import uz from './uz.json';
import same from './same.json';

export const langs = ['en', 'ko', 'uz'] as const;
export type Lang = (typeof langs)[number];
/** Name in its own language, the short form in the header, and the locale for dates and metadata. */
export const langInfo: Record<Lang, { name: string; short: string; locale: string }> = {
  en: { name: 'English', short: 'EN', locale: 'en' },
  ko: { name: '한국어', short: '한', locale: 'ko-KR' },
  uz: { name: 'O‘zbekcha', short: 'UZ', locale: 'uz-UZ' },
};
const dict: Record<Exclude<Lang, 'en'>, Record<string, string>> = { ko, uz };
const untranslated = new Set<string>(same);

/** For getStaticPaths in every page under src/pages/[...lang]. */
export const langPaths = () => langs.map((l) => ({ params: { lang: l === 'en' ? undefined : l } }));
export const langOf = (path: string): Lang => (/^\/(ko|uz)(\/|$)/.exec(path)?.[1] as Lang | undefined) ?? 'en';
/** The address without its language: /ko/about/ becomes /about/. */
export const plain = (path: string) => path.replace(/^\/(ko|uz)(?=\/|$)/, '') || '/';
/** A page's address in a language. Files and other sites are left alone. */
export const local = (href: string, lang: Lang) =>
  lang !== 'en' && /^\/(?:(?:work|about|contact|writing|certifications|islands)(?:[/?#]|$)|[?#]|$)/.test(href) ? `/${lang}${href}` : href;

export const missing = new Map<string, Set<string>>();
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
/** One piece of text in the given language. Falls back to the English. */
export function tx(text: string, lang: Lang): string {
  if (lang === 'en') return text;
  const key = flat(text);
  if (!/\p{L}/u.test(key) || untranslated.has(key)) return text;
  const d = dict[lang], pad = (t: string) => (/^\s/.test(text) ? ' ' : '') + t + (/\s$/.test(text) ? ' ' : '');
  if (key in d) return pad(d[key]!);
  const nums: string[] = [], shape = key.replace(/\d+/g, (n) => (nums.push(n), '#'));
  if (nums.length && shape in d) return pad(d[shape]!.replace(/#(\d)?/g, (_, at?: string) => (at ? nums[Number(at) - 1] : nums.shift()) ?? ''));
  if (untranslated.has(shape)) return text;
  (missing.get(key) ?? missing.set(key, new Set()).get(key)!).add(lang);
  return text;
}
