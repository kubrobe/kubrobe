/** Text that scripts write while the page is open. The page carries its own translations (Tr.astro); English needs none. */
let words: Record<string, string> | undefined;
export const tr = (text: string, ...values: (string | number)[]) => {
  if (!words) { try { words = JSON.parse(document.getElementById('kb-tr')?.textContent || '{}') as Record<string, string>; } catch { words = {}; } }
  return (words[text] ?? text).replace(/\{(\d)\}/g, (_, i: string) => String(values[Number(i)] ?? ''));
};
/** '' on English pages, '/ko' or '/uz' on the others. */
export const base = () => /^\/(?:ko|uz)(?=\/|$)/.exec(location.pathname)?.[0] ?? '';
