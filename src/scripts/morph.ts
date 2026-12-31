/**
 * Changing the language: the big letters break into dots, and on the next page the same dots fly into the new letters.
 * The old page leaves the dots' places in sessionStorage; Base.astro sees them before the first paint (html[data-morph]).
 * With reduced motion the page simply changes.
 */
const KEY = 'kb-morph', MOST = 2600;
type Left = { y: number; hero?: number[]; text?: number[] };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where an element's letters are on the page, as dots a few pixels apart, column by column. */
function dots(el: HTMLElement): { pts: number[]; step: number } {
  const box = el.getBoundingClientRect(), pad = 24, w = Math.ceil(box.width) + pad * 2, h = Math.ceil(box.height) + pad * 2;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const o = c.getContext('2d', { willReadFrequently: true });
  if (!o || !w || !h) return { pts: [], step: 3 };
  o.fillStyle = '#fff';
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const t = walk.currentNode as Text, s = getComputedStyle(t.parentElement!);
    o.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    let at = 0;
    for (const ch of t.data) {
      range.setStart(t, at); range.setEnd(t, at += ch.length);
      const r = range.getBoundingClientRect();
      if (ch.trim() && r.width) o.fillText(ch, r.left - box.left + pad, r.top - box.top + pad + o.measureText(ch).fontBoundingBoxAscent);
    }
  }
  const data = o.getImageData(0, 0, w, h).data, at = (step: number) => {
    const p: number[] = [];
    for (let x = 0; x < w; x += step) for (let y = 0; y < h; y += step) if (data[(y * w + x) * 4 + 3]! > 120) p.push(Math.round(x + box.left - pad), Math.round(y + box.top - pad + scrollY));
    return p;
  };
  let step = 2, pts = at(step);
  while (pts.length > MOST * 2) pts = at(++step);
  return { pts, step };
}

if (!calm) document.querySelectorAll<HTMLAnchorElement>('[data-lang-link]').forEach((a) => a.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('aria-current')) return;
  const left: Left = { y: Math.round(scrollY) }, el = document.querySelector<HTMLElement>('[data-morph]');
  if (el && el.getBoundingClientRect().bottom > 0) left.text = dots(el).pts;
  dispatchEvent(new CustomEvent('kb:morph', { detail: left }));
  try { sessionStorage.setItem(KEY, JSON.stringify(left)); } catch { /* the page just changes */ }
}));

/** The new page: dots leave the old letters and settle as the new ones, then the real text takes over. */
async function settle(el: HTMLElement, from: number[]) {
  const done = () => { delete document.documentElement.dataset['morph']; };
  const s = getComputedStyle(el);
  await Promise.race([Promise.all([document.fonts.load(`${s.fontWeight} 40px ${s.fontFamily}`, el.textContent ?? ''), document.fonts.ready]), new Promise((r) => setTimeout(r, 1200))]);
  const { pts, step } = dots(el), n = pts.length / 2, m = from.length / 2;
  if (!n || !m) { done(); return; }
  const c = document.createElement('canvas'), W = document.documentElement.clientWidth;
  let top = Infinity, end = 0;
  for (const p of [pts, from]) for (let i = 1; i < p.length; i += 2) { top = Math.min(top, p[i]!); end = Math.max(end, p[i]!); }
  top -= 60; const H = end - top + 60, dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = W * dpr; c.height = H * dpr;
  c.style.cssText = `position:absolute;left:0;top:${top}px;width:${W}px;height:${H}px;pointer-events:none;z-index:40`;
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  const o = c.getContext('2d')!, css = getComputedStyle(document.documentElement), ink = css.getPropertyValue('--kb-ink'), jade = css.getPropertyValue('--kb-jade');
  o.scale(dpr, dpr);
  const lean = Array.from({ length: n }, () => (Math.random() - 0.5) * 70), t0 = performance.now(), size = step * 0.86;
  const draw = (t: number) => {
    const k = (t - t0) / 1000;
    o.clearRect(0, 0, W + 2, H + 2);
    let going = false;
    for (let i = 0; i < n; i++) {
      const j = Math.floor((i * m) / n), p = Math.min(1, Math.max(0, (k - 0.28 * (pts[i * 2]! / W)) / 0.72)), q = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      if (p < 1) going = true;
      const x = from[j * 2]! + (pts[i * 2]! - from[j * 2]!) * q, y = from[j * 2 + 1]! + (pts[i * 2 + 1]! - from[j * 2 + 1]!) * q + Math.sin(q * Math.PI) * lean[i]!;
      o.fillStyle = p > 0.04 && p < 0.86 ? jade : ink;
      o.fillRect(x, y - top, size, size);
    }
    if (going) requestAnimationFrame(draw);
    else { done(); c.animate({ opacity: [1, 0] }, { duration: 160 }).finished.finally(() => c.remove()); }
  };
  requestAnimationFrame(draw);
}

const page = document.documentElement;
if ('morph' in page.dataset) {
  let left: Left = { y: 0 };
  try { left = JSON.parse(sessionStorage.getItem(KEY) ?? '') as Left; sessionStorage.removeItem(KEY); } catch { /* nothing left behind */ }
  const el = document.querySelector<HTMLElement>('[data-morph]:not(html)');
  if (left.y) scrollTo({ top: left.y, behavior: 'instant' });
  if (el && left.text?.length && !calm) void settle(el, left.text);
  else delete page.dataset['morph'];
}
