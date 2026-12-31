// Korean speech checker. Runs on the phone: a zipformer transducer (k2-fsa, Apache-2.0) through onnxruntime.
// hear(samples) gives the text it heard. compare(samples, words) says which word the sound fits best.
const KoreanEar = (() => {
  const SR = 16000, WIN = 400, HOP = 160, FFT = 512, MEL = 80, BLANK = 0, UNK = 2;
  let ort, enc, dec, joi, tokens, ids, mel;

  // ---- 80 log-mel features, the same recipe as kaldi-native-fbank ----
  const toMel = f => 1127 * Math.log(1 + f / 700);
  function melBank() {
    const lo = toMel(20), hi = toMel(SR / 2 - 400), step = (hi - lo) / (MEL + 1), bank = [];
    for (let m = 0; m < MEL; m++) {
      const l = lo + m * step, c = l + step, r = c + step, w = [];
      let first = -1;
      for (let k = 0; k < FFT / 2; k++) {
        const x = toMel(k * SR / FFT);
        if (x > l && x < r) { if (first < 0) first = k; w.push(x <= c ? (x - l) / (c - l) : (r - x) / (r - c)); }
      }
      bank.push([first, w]);
    }
    return bank;
  }
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1;
      for (; j & b; b >>= 1) j ^= b;
      j ^= b;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len;
      for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2;
        const x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
        re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
      }
    }
  }
  function features(s) {
    mel ||= melBank();
    const T = Math.floor((s.length + HOP / 2) / HOP), out = new Float32Array(T * MEL), N = s.length;
    const win = Float64Array.from({ length: WIN }, (_, i) => Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * i / (WIN - 1)), 0.85));
    for (let t = 0; t < T; t++) {
      const re = new Float64Array(FFT), im = new Float64Array(FFT), start = Math.round(HOP * (t + 0.5) - WIN / 2);
      let mean = 0;
      for (let i = 0; i < WIN; i++) {
        let j = start + i;
        while (j < 0 || j >= N) j = j < 0 ? -j - 1 : 2 * N - 1 - j; // mirror at the edges
        re[i] = s[j]; mean += s[j];
      }
      mean /= WIN;
      for (let i = 0; i < WIN; i++) re[i] -= mean;
      for (let i = WIN - 1; i > 0; i--) re[i] -= 0.97 * re[i - 1];
      re[0] -= 0.97 * re[0];
      for (let i = 0; i < WIN; i++) re[i] *= win[i];
      fft(re, im);
      for (let m = 0; m < MEL; m++) {
        const [first, w] = mel[m];
        let e = 0;
        for (let k = 0; k < w.length; k++) e += w[k] * (re[first + k] ** 2 + im[first + k] ** 2);
        out[t * MEL + m] = Math.log(Math.max(e, 1.1920929e-7));
      }
    }
    return { data: out, T };
  }

  // ---- model ----
  async function load(ortLib, parts, tokenText) {
    ort = ortLib;
    const opt = { executionProviders: ['wasm'] };
    enc = await ort.InferenceSession.create(parts.encoder, opt);
    dec = await ort.InferenceSession.create(parts.decoder, opt);
    joi = await ort.InferenceSession.create(parts.joiner, opt);
    tokens = []; ids = new Map();
    for (const line of tokenText.split('\n')) {
      const cut = line.lastIndexOf(' ');
      if (cut < 0) continue;
      tokens[+line.slice(cut + 1)] = line.slice(0, cut); ids.set(line.slice(0, cut), +line.slice(cut + 1));
    }
  }
  async function encode(s) {
    const f = features(s);
    const r = await enc.run({ x: new ort.Tensor('float32', f.data, [1, f.T, MEL]), x_lens: new ort.Tensor('int64', BigInt64Array.of(BigInt(f.T)), [1]) });
    return { data: r.encoder_out.data, T: Number(r.encoder_out_lens.data[0]), D: r.encoder_out.dims[2] };
  }
  const context = async (a, b) => (await dec.run({ y: new ort.Tensor('int64', BigInt64Array.of(BigInt(a), BigInt(b)), [1, 2]) })).decoder_out.data;
  async function logits(encData, n, D, ctx) {
    const d = new Float32Array(n * D);
    for (let i = 0; i < n; i++) d.set(ctx, i * D);
    return (await joi.run({ encoder_out: new ort.Tensor('float32', encData, [n, D]), decoder_out: new ort.Tensor('float32', d, [n, D]) })).logit.data;
  }
  async function greedy(e) {
    let a = BLANK, b = BLANK, ctx = await context(a, b), text = '';
    for (let t = 0; t < e.T; t++) {
      const l = await logits(e.data.slice(t * e.D, (t + 1) * e.D), 1, e.D, ctx);
      let best = 0;
      for (let k = 1; k < l.length; k++) if (l[k] > l[best]) best = k;
      if (best !== BLANK && best !== UNK) { text += tokens[best]; a = b; b = best; ctx = await context(a, b); }
    }
    return text.replace(/▁/g, ' ').trim();
  }
  // every way to spell a short word with the model's pieces
  function spellings(word) {
    const s = '▁' + word, out = [];
    (function go(i, acc) {
      if (i === s.length) return void out.push(acc);
      for (let j = i + 1; j <= s.length; j++) if (ids.has(s.slice(i, j))) go(j, [...acc, ids.get(s.slice(i, j))]);
    })(0, []);
    return out;
  }
  const add = (x, y) => x === -Infinity ? y : y === -Infinity ? x : Math.max(x, y) + Math.log1p(Math.exp(-Math.abs(x - y)));
  // log probability that the sound is this word, summed over timings and spellings
  async function wordScore(e, word, cache) {
    let total = -Infinity;
    for (const y of spellings(word)) {
      const rows = [];
      for (let u = 0; u <= y.length; u++) {
        const a = u > 1 ? y[u - 2] : BLANK, b = u > 0 ? y[u - 1] : BLANK, key = a + ',' + b;
        if (!cache.has(key)) cache.set(key, await logits(e.data.slice(0, e.T * e.D), e.T, e.D, await context(a, b)));
        rows.push(cache.get(key));
      }
      let p = new Float64Array(y.length + 1).fill(-Infinity);
      p[0] = 0;
      const V = tokens.length, norm = cache.norm ||= new Map();
      const lp = (row, t, k) => {
        let m = norm.get(row);
        if (!m) {
          m = new Float64Array(e.T);
          for (let i = 0; i < e.T; i++) { let mx = -Infinity, z = 0; for (let j = 0; j < V; j++) mx = Math.max(mx, row[i * V + j]); for (let j = 0; j < V; j++) z += Math.exp(row[i * V + j] - mx); m[i] = mx + Math.log(z); }
          norm.set(row, m);
        }
        return row[t * V + k] - m[t];
      };
      for (let t = 0; t < e.T; t++) {
        const q = new Float64Array(y.length + 1).fill(-Infinity);
        for (let u = 0; u <= y.length; u++) {
          q[u] = p[u] + lp(rows[u], t, BLANK);
          if (u) q[u] = add(q[u], p[u - 1] + lp(rows[u - 1], t, y[u - 1]));
        }
        p = q;
      }
      total = add(total, p[y.length]);
    }
    return total;
  }
  async function hear(samples) { return greedy(await encode(samples)); }
  async function compare(samples, words) {
    const e = await encode(samples), cache = new Map(), score = [];
    for (const w of words) score.push(await wordScore(e, w, cache));
    const mx = Math.max(...score), z = score.reduce((a, x) => a + Math.exp(x - mx), 0);
    return { heard: await greedy(e), share: score.map(x => Math.exp(x - mx) / z), score };
  }
  return { load, hear, compare, features, spellings };
})();
if (typeof module !== 'undefined') module.exports = KoreanEar;
