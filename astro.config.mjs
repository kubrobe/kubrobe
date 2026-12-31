// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { readdirSync, readFileSync } from 'node:fs';

// Sections with no published entries stay reachable but are not advertised in the sitemap.
/** @param {string} dir */
const published = (dir) => {
  try {
    return readdirSync(`src/content/${dir}`).filter((f) => {
      const t = readFileSync(`src/content/${dir}/${f}`, 'utf8');
      return !/^draft:\s*true/m.test(t) && !/^placeholder:\s*true/m.test(t);
    }).length;
  } catch { return 0; }
};
const empty = ['writing', 'certifications'].filter((d) => published(d) === 0);

// Canonical production origin. SITE_URL overrides it (for example a staging build); never a preview URL.
const site = process.env.SITE_URL || 'https://www.kubrobe.uz';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [sitemap({ i18n: { defaultLocale: 'en', locales: { en: 'en', ko: 'ko', uz: 'uz' } }, filter: (page) => !/\/404\/?$/.test(page) && !empty.some((d) => new URL(page).pathname.replace(/^\/(ko|uz)(?=\/)/, '').startsWith(`/${d}`)) })],
  vite: { plugins: [tailwindcss()] },
  build: { inlineStylesheets: 'always' },
});
