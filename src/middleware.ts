import { defineMiddleware } from 'astro:middleware';
import { langOf, missing } from '@/i18n';
import { translatePage } from '@/i18n/page';

let told = 0;
/** Korean and Uzbek pages are the English ones with their text swapped, at build time. See src/i18n/index.ts. */
export const onRequest = defineMiddleware(async (context, next) => {
  const lang = langOf(context.url.pathname);
  const page = await next();
  if (lang === 'en' || !page.headers.get('content-type')?.includes('text/html')) return page;
  const html = translatePage(await page.text(), lang);
  if (missing.size > told) {
    const lines = [...missing].slice(told).map(([text, l]) => `  ${[...l].join()} ${JSON.stringify(text)}`);
    console.warn(['[i18n] No translation yet for:', ...lines].join('\n'));
    told = missing.size;
  }
  return new Response(html, { status: page.status, headers: page.headers });
});
