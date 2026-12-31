// The hillside alley, drawn from today's progress. Each shop is one task.
const Street = (() => {
  const CR = '#EDE3CF', AM = '#E3BE82';
  const P = (d, op = 1, fill = 'none', sw = 1.5, col = CR) => `<path d="${d}" fill="${fill}" stroke="${col}" stroke-width="${sw}" opacity="${op}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const R = (x, y, w, h, fill = 'none', op = 1, st = 'none', rx = 0, sw = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${st}" stroke-width="${sw}" opacity="${op}"/>`;
  const loop = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const SPOTS = [[20, 672], [222, 672], [20, 538], [222, 538], [20, 404], [222, 404], [110, 270]];
  const SIGNS = ['책방', '노래방', '창가 카페', '편의점', '수선집', '포장마차', '옥탑방'];

  function roof(x, y, w, op) {
    const l = x - 9, r = x + w + 9, n = 13;
    return P(`M${l} ${y} Q${l + 10} ${y - 4} ${x + 12} ${y - 20} H${x + w - 12} Q${r - 10} ${y - 4} ${r} ${y} Z`, op, '#15130f')
      + loop(n + 1, i => { const t = i / n; return P(`M${x + 16 + t * (w - 32)} ${y - 19} Q${x + 4 + t * (w - 8)} ${y - 9} ${x - 3 + t * (w + 6)} ${y - 1}`, op * .38, 'none', 1); })
      + P(`M${l + 2} ${y} ` + 'a4.9 4 0 0 0 9.8 0 '.repeat(16), op * .75, 'none', 1.1) + P(`M${x + 8} ${y - 22} H${x + w - 8}`, op, 'none', 3);
  }
  // what stands in each window; k = ink colour, o = ink strength
  const GOODS = [
    (x, y, k, o) => { const d = dice(11); let s = ''; for (const r of [0, 1]) { let c = x + 5; while (c < x + 81) { const w = 3 + Math.floor(d() * 4), h = 11 + Math.floor(d() * 4); s += R(c, y + 17 + r * 18 - h, w, h, k, o * (.55 + d() * .4)); c += w + 1.4; } s += P(`M${x + 2} ${y + 17.8 + r * 18} h84`, o * .8, 'none', 1, k); } return s; },
    (x, y, k, o) => { const c = x + 44; return `<rect x="${c - 5}" y="${y + 6}" width="10" height="17" rx="5" fill="${k}" opacity="${o}"/>` + P(`M${c - 9} ${y + 17} a9 9 0 0 0 18 0 M${c} ${y + 26} v7 M${c - 6} ${y + 33} h12`, o, 'none', 1.5, k) + [6, 12, 18, 10].map((h, i) => P(`M${c - 17 - i * 7} ${y + 19 - h / 2} v${h} M${c + 17 + i * 7} ${y + 19 - h / 2} v${h}`, o * .8, 'none', 1.5, k)).join(''); },
    (x, y, k, o) => P(`M${x + 44} ${y} v38 M${x} ${y + 29} h88`, o * .7, 'none', 1, k) + P(`M${x + 14} ${y + 17} h15 v7 q0 5 -5 5 h-5 q-5 0 -5 -5z M${x + 29} ${y + 19} q6 0 5 4 q-1 3 -5 3 M${x + 18} ${y + 13} q3 -3 0 -6 M${x + 24} ${y + 13} q3 -3 0 -6`, o, 'none', 1.2, k) + loop(9, i => P(`M${x + 52 + (i * 13) % 33} ${y + 4 + (i * 7) % 18} l-1.5 5`, o * .7, 'none', 1, k)),
    (x, y, k, o) => loop(2, r => P(`M${x + 3} ${y + 17 + r * 17} h82`, o, 'none', 1, k) + loop(9, i => (i + r) % 2 ? R(x + 6 + i * 9, y + 7 + r * 17, 5, 10, 'none', o, k, 1.5, 1) : P(`M${x + 6 + i * 9} ${y + 17 + r * 17} l1 -8 h4 l1 8`, o, 'none', 1, k))),
    (x, y, k, o) => loop(3, i => { const a = x + 18 + i * 26, h = [17, 20, 14][i]; return P(`M${a} ${y + 8} v-3 M${a} ${y + 8} l-10 6 h20z M${a - 8} ${y + 14} v${h} h16 v-${h}`, o, 'none', 1.1, k); }) + P(`M${x} ${y + 5} h88`, o, 'none', 1, k),
    (x, y, k, o) => [26, 62].map(a => P(`M${x + a - 9} ${y + 24} h18 q-2 9 -9 9 q-7 0 -9 -9z M${x + a - 3} ${y + 20} q3 -3 0 -6 M${x + a + 4} ${y + 20} q3 -3 0 -6`, o, 'none', 1.2, k)).join('') + P(`M${x} ${y + 34.5} h88`, o * .7, 'none', 1, k),
    (x, y, k, o) => P(`M${x + 44} ${y} v38 M${x} ${y + 19} h88`, o * .6, 'none', 1, k) + P(`M${x + 62} ${y + 38} v-9 h12 v9 M${x + 68} ${y + 29} q-7 -4 -6 -11 q6 2 6 11 q1 -8 7 -10 q0 7 -7 10`, o, 'none', 1.1, k)];

  function shop(i, lit, next) {
    const [x, g] = SPOTS[i], w = 148, h = 74, y = g - h, on = lit || next, op = on ? .95 : .55;
    const glow = lit ? 'url(#lit)' : next ? 'url(#ember)' : '#0b0a09', k = lit ? '#241a0e' : next ? AM : CR, o = lit ? .95 : next ? .9 : .45;
    let s = on ? `<ellipse cx="${x + w / 2}" cy="${g - 20}" rx="${lit ? 104 : 84}" ry="${lit ? 68 : 52}" fill="url(#halo)" opacity="${lit ? .9 : .5}"/>` : '';
    s += R(x, y, w, h, '#0f0d0b') + P(`M${x} ${y} V${g} H${x + w} V${y}`, op);
    if (i === 3 || i === 5) { // awnings: plain for the store, striped tent for the 포장마차
      const n = i === 5 ? 10 : 12, u = (w + 10) / n;
      if (i === 5) s += loop(n, j => `<path d="M${x + 8 + j * (w - 16) / n} ${y - 20} h${(w - 16) / n} L${x - 5 + (j + 1) * u} ${y + 6} h${-u}z" fill="${j % 2 ? (on ? '#b9a47c' : '#2a251d') : (on ? '#74402f' : '#1a100c')}"/>`) + P(`M${x + 8} ${y - 20} h${w - 16} L${x + w + 5} ${y + 6} H${x - 5}z`, op);
      else s += R(x - 5, y - 18, w + 10, 18, '#15130f', op, CR, 2) + loop(n - 1, j => P(`M${x - 5 + (j + 1) * u} ${y} v7`, op * .6, 'none', 1));
      s += P(`M${x - 5} ${y + 7} ` + `a${u / 2} 5 0 0 0 ${u} 0 `.repeat(n), op * .8, 'none', 1.2);
    } else s += roof(x, y, w, op);
    const wx = x + 10, wy = y + 27;
    s += R(wx, wy, 88, 38, glow, 1, 'none', 2) + GOODS[i](wx, wy, k, o) + P(`M${wx} ${wy} h88 v38 h-88z`, op, 'none', 1.3);
    const dx = x + 108;
    s += R(dx, wy, 30, g - wy, glow, on ? .75 : 1) + P(`M${dx} ${g} V${wy} h30 V${g} M${dx + 15} ${wy} V${g} M${dx} ${wy + 24} h30`, op, 'none', 1.2);
    s += R(wx, y + 5, 88, 17, next ? CR : '#1d1812', 1, next ? 'none' : CR, 2, 1) + `<text x="${wx + 44}" y="${y + 18}" text-anchor="middle" font-family="Pretendard,sans-serif" font-weight="700" font-size="12.5" letter-spacing="2" fill="${next ? '#14110d' : CR}" opacity="${on ? 1 : .75}">${SIGNS[i]}</text>`;
    if (on) s += P(`M${x + 123} ${y + 2} v5`, 1, 'none', 1) + `<ellipse cx="${x + 123}" cy="${y + 14}" rx="7" ry="8" fill="${AM}"/>` + P(`M${x + 123} ${y + 22} v3`, 1, 'none', 1, AM);
    return s;
  }
  function draw(done, next) {
    const d = dice(77);
    let s = `<svg viewBox="0 128 390 584" aria-hidden="true"><defs>
<linearGradient id="lit" x2="0" y2="1"><stop stop-color="#E8C991"/><stop offset="1" stop-color="#B98A4E"/></linearGradient>
<linearGradient id="ember" x2="0" y2="1"><stop stop-color="#4a341a"/><stop offset="1" stop-color="#241809"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#C9A46A" stop-opacity=".42"/><stop offset="1" stop-color="#C9A46A" stop-opacity="0"/></radialGradient>
<radialGradient id="moon"><stop stop-color="${CR}" stop-opacity=".2"/><stop offset="1" stop-color="${CR}" stop-opacity="0"/></radialGradient>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#000"/><stop offset="1" stop-color="#14120e"/></linearGradient>
<linearGradient id="wall" x2="0" y2="1"><stop stop-color="#1a1713"/><stop offset="1" stop-color="#0c0b09"/></linearGradient></defs>`;
    s += R(0, 128, 390, 292, 'url(#sky)') + '<circle cx="334" cy="196" r="58" fill="url(#moon)"/>' + P('M340 180 a17 17 0 1 0 12 26 a14 14 0 1 1 -12 -26z', .9, CR, 0);
    s += loop(26, () => `<circle cx="${8 + d() * 374}" cy="${140 + d() * 95}" r="${.6 + d() * .5}" fill="${CR}" opacity="${.25 + d() * .4}"/>`);
    s += P('M-4 270 Q40 226 84 224 Q150 226 200 262 Q300 230 394 268 V300 H-4z', .4, '#0e0d0a', 1.2) + P('M56 230 l3 -26 h6 l3 26 M54 204 h16 l-3 -9 h-10z M62 195 v-24', .55, '#0e0d0a', 1.2);
    for (const g of [270, 404, 538, 672]) {
      const x0 = g === 270 ? 96 : 0, w = g === 270 ? 198 : 390;
      s += R(x0, g, w, 40, 'url(#wall)') + P(`M${x0} ${g} h${w}`, .7);
      for (let r = 0; r < 2; r++) for (let x = x0 + d() * 14; x < x0 + w - 12;) { const b = 20 + d() * 18; s += P(`M${x} ${g + 26 + r * 9} h${Math.min(b, x0 + w - x) - 4}`, .1, 'none', 1); x += b; }
    }
    // the stairs warm up once both shops below them are lit
    [[672, 538, 0, 1], [538, 404, 2, 3], [404, 270, 4, 5]].forEach(([a, b, p, q]) => {
      const lit = done[p] && done[q];
      s += `<path d="M172 ${a} L180 ${b} H210 L218 ${a}z" fill="${lit ? '#2a2115' : '#0e0c0a'}"/>` + loop(16, k => { const y = a - (a - b) * k / 15, e = 8 * k / 15; return P(`M${172 + e} ${y} H${218 - e}`, lit ? .75 : .35, 'none', 1.2, lit ? AM : CR); }) + P(`M172 ${a} L180 ${b} M218 ${a} L210 ${b}`, lit ? .8 : .4, 'none', 1.2);
    });
    return s + SPOTS.map((_, i) => `<g data-shop="${i}">${shop(i, done[i], i === next)}</g>`).join('') + '</svg>';
  }
  // tap areas in % of the picture, label included
  const hits = SPOTS.map(([x, g], i) => ({ left: (x - (i === 6 ? 14 : 6)) / 3.9, top: (g - 100 - 128) / 5.84, width: 42, height: 126 / 5.84 }));
  return { draw, hits };
})();
