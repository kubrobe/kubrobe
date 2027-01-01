// The voice line: the pitch and rhythm of the learner's take, laid over the teacher's. Runs beside the speech checker.
// It compares shapes only. Each voice is measured from its own middle pitch, so a deep voice and a high voice can match.
{
  const SR = 16000, HOP = 160, WIN = 640, LO = 70, HI = 420;
  const median = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };

  // pitch in semitones around the speaker's own middle, one value per 10 ms, NaN where there is no clear tone
  function pitch(s) {
    const T = Math.max(0, Math.floor((s.length - WIN) / HOP) + 1), hz = new Float64Array(T).fill(NaN), db = new Float64Array(T), max = Math.floor(SR / LO), min = Math.floor(SR / HI), W = WIN - max;
    for (let t = 0; t < T; t++) { let e = 0; for (let i = 0; i < WIN; i++) e += s[t * HOP + i] ** 2; db[t] = 10 * Math.log10(e / WIN + 1e-10); }
    const top = pct(db, .95);
    for (let t = 0; t < T; t++) {
      if (db[t] < top - 30) continue;
      const o = t * HOP, d = new Float64Array(max + 1); let sum = 0, at = 0;
      for (let k = 1; k <= max; k++) { let v = 0; for (let i = 0; i < W; i++) { const x = s[o + i] - s[o + i + k]; v += x * x; } sum += v; d[k] = sum ? v * k / sum : 1; }
      for (let k = min; k < max; k++) if (d[k] < .15) { while (k + 1 < max && d[k + 1] < d[k]) k++; at = k; break; }
      if (!at) { let b = min; for (let k = min; k < max; k++) if (d[k] < d[b]) b = k; if (d[b] < .28) at = b; }
      if (at > 1 && at < max) { const a = d[at - 1], b = d[at], c = d[at + 1], q = a - 2 * b + c; hz[t] = SR / (at + (q ? .5 * (a - c) / q : 0)); }
    }
    const voiced = [...hz].filter(x => x), mid = median(voiced), st = Float64Array.from(hz, x => x ? 12 * Math.log2(x / mid) : NaN);
    // jumps of an octave and lonely points are the tracker's mistakes, not the voice
    const out = Float64Array.from(st, (x, t) => { if (Number.isNaN(x)) return x; const n = [...st.slice(Math.max(0, t - 4), t + 5)].filter(v => !Number.isNaN(v)); return n.length < 4 || Math.abs(x - median(n)) > 3 || Math.abs(x) > 14 ? NaN : median(n); });
    // a short burst far from everything around it is a slip of the tracker too
    for (let t = 0, from = -1; t <= T; t++) {
      const cut = t === T || Number.isNaN(out[t]) || (from >= 0 && Math.abs(out[t] - out[t - 1]) > 3);
      if (cut && from >= 0) { if (t - from < 9) { const near = [...out.slice(Math.max(0, from - 30), from), ...out.slice(t, t + 30)].filter(v => !Number.isNaN(v)); if (near.length && Math.abs(median(near) - out[from + ((t - from) >> 1)]) > 5) out.fill(NaN, from, t); } from = -1; }
      if (from < 0 && t < T && !Number.isNaN(out[t])) from = t;
    }
    let a = 0, b = T - 1; while (a < b && db[a] < top - 28) a++; while (b > a && db[b] < top - 28) b--;
    return { st: out, db, top, a, b, voiced: voiced.length / Math.max(1, db.filter(v => v > top - 26).length) };
  }

  // 12 cepstral values per 10 ms, levelled per speaker, to match sounds between two voices
  function timbre(s, a, b) {
    const { data, T } = KoreanEar.features(s), M = 80, C = 12, rows = [];
    for (let t = a; t <= Math.min(b, T - 1); t++) { const r = new Float64Array(C); for (let c = 0; c < C; c++) { let v = 0; for (let m = 0; m < M; m++) v += data[t * M + m] * Math.cos(Math.PI * (c + 1) * (m + .5) / M); r[c] = v; } rows.push(r); }
    for (let c = 0; c < C; c++) { const col = rows.map(r => r[c]), u = mean(col), sd = Math.sqrt(mean(col.map(x => (x - u) ** 2))) || 1; rows.forEach(r => { r[c] = (r[c] - u) / sd; }); }
    return rows;
  }
  // for each moment of mine, the matching moment of hers
  function align(H, M) {
    const n = M.length, m = H.length, D = new Float64Array(n * m).fill(Infinity), B = new Uint8Array(n * m), cost = (i, j) => { let v = 0; for (let c = 0; c < 12; c++) v += (M[i][c] - H[j][c]) ** 2; return Math.sqrt(v); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const c = cost(i, j); if (!i && !j) { D[0] = c; continue; }
      const x = i && j ? D[(i - 1) * m + j - 1] + c : Infinity, y = i ? D[(i - 1) * m + j] + c * 1.15 + .25 : Infinity, z = j ? D[i * m + j - 1] + c * 1.15 + .25 : Infinity, w = Math.min(x, y, z);
      D[i * m + j] = w; B[i * m + j] = w === x ? 0 : w === y ? 1 : 2;
    }
    const map = new Float64Array(n), cnt = new Uint16Array(n);
    for (let i = n - 1, j = m - 1; ;) { map[i] += j; cnt[i]++; if (!i && !j) break; const b = B[i * m + j]; if (b !== 2) i--; if (b !== 1) j--; }
    return map.map((v, i) => v / cnt[i]);
  }
  const gaps = (p, long) => { const out = []; let from = -1; for (let t = p.a; t <= p.b; t++) { if (p.db[t] < p.top - 26) { if (from < 0) from = t; } else if (from >= 0) { if (t - from >= long) out.push([from, t]); from = -1; } } return out; };
  // how far the voice moves at the very end, against the quarter second before it
  const ending = v => v.length < 18 ? null : mean(v.slice(-6)) - mean(v.slice(-34, -12));

  // words: [word, where it starts in the teacher's clip, 0 to 1]
  KoreanEar.tune = (hers, mine, words, question) => {
    const h = pitch(hers), m = pitch(mine), hv = h.st.filter(x => !Number.isNaN(x)), mv = m.st.filter(x => !Number.isNaN(x));
    if (m.b - m.a < 30 || h.b - h.a < 30 || m.voiced < .3 || mv.length < 20 || hv.length < 20) return { ok: false };
    const H = timbre(hers, h.a, h.b), M = timbre(mine, m.a, m.b), map = align(H, M), span = h.b - h.a, x = t => Math.max(0, Math.min(1, map[Math.min(map.length - 1, t - m.a)] / span));
    const line = (p, f) => { const out = []; let run = []; const end = () => { if (run.length > 4) out.push(run); run = []; }; for (let t = p.a; t <= p.b; t++) { if (Number.isNaN(p.st[t])) { if (Number.isNaN(p.st[t + 1]) && Number.isNaN(p.st[t + 2])) end(); } else run.push([+f(t).toFixed(4), +p.st[t].toFixed(2)]); } end(); return out; };
    const total = h.st.length, pos = words.map(([w, at]) => [w, Math.max(0, Math.min(1, (at * total - h.a) / span))]);
    const word = u => { let k = 0; pos.forEach(([, at], i) => { if (at <= u + .03) k = i; }); return pos[k]?.[0]; };
    const nextWord = u => { let k = 0, d = 9; pos.forEach(([, at], i) => { if (i && Math.abs(at - u) < d) { d = Math.abs(at - u); k = i; } }); return d < .14 ? pos[k][0] : null; };
    // a rest after a comma or a full stop is good speech, not a stumble
    const breath = u => pos.some(([, at], i) => i && /[.,!?]$/.test(pos[i - 1][0]) && Math.abs(at - u) < .16);
    const tips = [], hg = gaps(h, 14).map(([a, b]) => [(a - h.a) / span, (b - h.a) / span]), stops = [];
    for (const [a, b] of gaps(m, 30 * Math.max(1, (m.b - m.a) / span))) { const u = x(b), own = Math.max(0, ...hg.filter(([p, q]) => u > p - .08 && u < q + .08).map(([p, q]) => (q - p) * span)); if (b - a - own * Math.max(1, (m.b - m.a) / span) > 24 && !breath(u)) stops.push([u, b - a]); }
    if (stops.length) { const [u] = stops.sort((p, q) => q[1] - p[1])[0], w = nextWord(u); tips.push({ k: 'stop', w }); }
    // both voices at the same moments of the sentence
    const at = new Map(); for (let t = m.a; t <= m.b; t++) if (!Number.isNaN(m.st[t])) { const j = Math.round(x(t) * span) + h.a; if (!Number.isNaN(h.st[j])) at.set(j, [h.st[j], m.st[t]]); }
    const both = [...at].sort((p, q) => p[0] - q[0]).map(q => q[1]), he = ending(both.map(q => q[0])), me = ending(both.map(q => q[1]));
    if (he != null && me != null) { if (question && he > 2.5 && me < .8) tips.push({ k: 'rise' }); else if (!question && he < .5 && me > 3) tips.push({ k: 'fall' }); }
    const range = v => pct(v, .9) - pct(v, .1), hr = range(hv), mr = range(mv); let hi = 0, best = -99; for (let t = h.a; t <= h.b - 15; t++) if (h.st[t] > best) { best = h.st[t]; hi = (t - h.a) / span; }
    if (hr > 3.5 && mr < hr * .45) tips.push({ k: 'flat', w: word(hi) });
    const pace = (m.b - m.a) / span; if (pace > 1.5) tips.push({ k: 'slow', me: (m.b - m.a) / 100, her: span / 100 }); else if (pace < .66) tips.push({ k: 'fast', me: (m.b - m.a) / 100, her: span / 100 });
    // do the two shapes move together?
    const P = [...at.values()], a1 = mean(P.map(q => q[0])), b1 = mean(P.map(q => q[1])); let sab = 0, sa = 0, sb = 0; for (const [p, q] of P) { sab += (p - a1) * (q - b1); sa += (p - a1) ** 2; sb += (q - b1) ** 2; }
    const same = P.length > 25 ? sab / Math.sqrt(sa * sb || 1) : 0;
    return { ok: true, hers: line(h, t => (t - h.a) / span), mine: line(m, x), stops: stops.map(s => s[0]), words: pos, tips, same, high: word(hi), dbg: { he, me, hr, mr, pace } };
  };
}
