/** Puts a finished page into another language: its text, its spoken labels and its links. See index.ts. */
import { local, tx, type Lang } from './index';

const TOKEN = /<!--[\s\S]*?-->|<(script|style|pre)\b[\s\S]*?<\/\1>|<!doctype[^>]*>|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>/gi;
const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const INLINE = /^(?:a|em|strong|b|i|code|small)$/i;
const SPOKEN = /( (?:alt|aria-label|placeholder|data-label|data-start|data-memory|data-files|data-slow)=)"([^"]*)"/g;

interface El { tag: string; open: string; close: string; kids: Node[]; raw?: boolean }
type Node = string | El;

const decode = (s: string) => s.replace(/&(?:amp|lt|gt|quot|#39|#34|#38|nbsp|#160);/g, (e) => ({ '&amp;': '&', '&#38;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#34;': '"', '&#39;': "'", '&nbsp;': ' ', '&#160;': ' ' })[e]!);
const encode = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

function parse(html: string): El {
  const root: El = { tag: '', open: '', close: '', kids: [] }, stack = [root];
  const top = () => stack[stack.length - 1]!;
  let at = 0;
  for (const m of html.matchAll(TOKEN)) {
    if (m.index > at) top().kids.push(html.slice(at, m.index));
    const t = m[0];
    at = m.index + t.length;
    const tag = /^<\/?([a-zA-Z][\w-]*)/.exec(t)?.[1] ?? '';
    if (m[1] || !tag) top().kids.push({ tag: '', open: t, close: '', kids: [], raw: true });
    else if (t[1] === '/') {
      // Optional end tags can be missing, so close up to the matching element.
      let i = stack.length - 1;
      while (i > 0 && stack[i]!.tag !== tag) i--;
      if (i > 0) { stack[i]!.close = t; stack.length = i; }
    } else {
      const el: El = { tag, open: t, close: '', kids: [] };
      top().kids.push(el);
      if (!VOID.test(tag) && !t.endsWith('/>')) stack.push(el);
    }
  }
  if (at < html.length) root.kids.push(html.slice(at));
  return root;
}

export function translatePage(html: string, lang: Lang): string {
  if (lang === 'en') return html;
  const attr = (open: string) => {
    let o = open.replace(SPOKEN, (_, a: string, v: string) => `${a}"${encode(tx(decode(v), lang)).replace(/"/g, '&quot;')}"`);
    if (/^<meta /.test(o) && !o.includes(' data-done') && /(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"/.test(o)) o = o.replace(/ content="([^"]*)"/, (_, v: string) => ` content="${encode(tx(decode(v), lang)).replace(/"/g, '&quot;')}"`);
    // Links stay in the language, except the ones that change it.
    if (/^<a /.test(o) && !o.includes(' hreflang=')) o = o.replace(/ href="(\/[^"]*)"/, (_, h: string) => ` href="${local(h, lang)}"`);
    return o;
  };
  const text = (s: string) => (s.trim() ? encode(tx(decode(s), lang)) : s);
  const out = (n: Node): string => {
    if (typeof n === 'string') return text(n);
    if (n.raw) return n.open;
    if (/ data-tx[ =>]/.test(n.open) || n.tag === 'code') return n.open + n.kids.map(keep).join('') + n.close;
    return attr(n.open) + inner(n) + n.close;
  };
  const keep = (n: Node): string => (typeof n === 'string' ? n : n.open + n.kids.map(keep).join('') + n.close);
  /** A sentence with links, bold or italics in it is one piece of text, so its word order can change. */
  const inner = (el: El): string => {
    const words = el.kids.some((k) => typeof k === 'string' && /\p{L}/u.test(k));
    const parts: El[] = [];
    const simple = (n: Node): boolean => typeof n === 'string' || (INLINE.test(n.tag) && !n.raw && !/ data-tx|aria-hidden/.test(n.open) && n.kids.some((k) => typeof k !== 'string' || k.trim()) && n.kids.every(simple));
    if (!words || !el.kids.some((k) => typeof k !== 'string') || !el.kids.every(simple)) return el.kids.map(out).join('');
    const write = (n: Node): string => {
      if (typeof n === 'string') return decode(n);
      const i = parts.push(n);
      return `<${i}>${n.kids.map(write).join('')}</${i}>`;
    };
    const key = el.kids.map(write).join(''), done = tx(key, lang);
    if (done === key) return el.kids.map((k) => (typeof k === 'string' ? k : attr(k.open) + k.kids.map(keep).join('') + k.close)).join('');
    return encode(done).replace(/&lt;(\/?)(\d+)&gt;/g, (_, end: string, i: string) => { const p = parts[Number(i) - 1]!; return end ? p.close : attr(p.open); });
  };
  return parse(html).kids.map(out).join('');
}
