// Sound: the teacher's clips, the microphone, and the speech checker.
const Voice = (() => {
  const audio = () => Snd.ctx(), wait = ms => new Promise(r => setTimeout(r, ms));
  // ---- the recordings: one small file for each line, fetched when the line is near
  const find = text => { const i = DATA.clips[text]; if (i != null) return { key: 'c' + i, url: `clips/${i}.mp3` }; };
  const has = text => text in DATA.clips;
  const pieces = {}, share = {}, heard = new Map(); let urgent = 0;
  const load = ({ key, url }) => pieces[key] ||= Snd.get(url, (n, size) => { if (size) share[key] = n / size; }).catch(e => { delete pieces[key]; delete share[key]; throw e; });
  // one line, ready to play
  async function buffer(text) {
    const old = heard.get(text); if (old) return old; const p = find(text); urgent++;
    try { const b = await audio().decodeAudioData((await load(p)).slice(0)).catch(e => { delete pieces[p.key]; throw e; }); heard.set(text, b); if (heard.size > 24) heard.delete(heard.keys().next().value); return b; } finally { urgent--; }
  }
  // gets the next lines while nothing else is loading, one piece at a time
  let queue = [], working = false;
  async function warm(texts) {
    const want = [...new Map(texts.map(find).filter(Boolean).filter(p => !pieces[p.key]).map(p => [p.key, p])).values()].slice(0, 8); queue = want; if (working) return; working = true;
    try { while (queue.length) { while (urgent) await wait(200); const p = queue.shift(); if (p) await load(p).catch(() => { queue = []; }); } } finally { working = false; }
  }
  const korean = (x, out = []) => { if (typeof x === 'string') { if (has(x)) out.push(x); } else if (x && typeof x === 'object' && !x.nodeType) for (const v of Object.values(x)) korean(v, out); return out; };

  // ---- one small note on the screen whenever a voice is late, lost or locked, so silence always has a reason and a way on
  const Note = (() => {
    let box, give = null, late;
    const draw = (html, kind) => { box ||= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'voice-note' })); box.setAttribute('role', 'status'); box.dataset.kind = kind; box.innerHTML = html; box.hidden = false; };
    const hide = v => { clearTimeout(late); if (box) box.hidden = true; const g = give; give = null; g?.(v); };
    const ask = (html, kind) => new Promise(r => { hide(false); give = r; draw(html, kind); box.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); if (b.dataset.v === '1') Snd.wake(); hide(b.dataset.v === '1'); }); });
    return {
      hide,
      loading(key) { clearTimeout(late); late = setTimeout(function tick() { const p = Math.min(.98, share[key] || 0); if (box?.dataset.kind === 'load' && !box.hidden) box.querySelector('i').style.transform = `scaleX(${p})`; else draw(`<span>Loading the voice</span><em><i style="transform:scaleX(${p})"></i></em>`, 'load'); late = setTimeout(tick, 250); }, 450); },
      failed: () => ask(`<span>${navigator.onLine === false ? 'You’re offline, so the voice can’t load.' : 'The voice didn’t load.'}</span><button data-v="1">Try again</button><button data-v="0" class="skip">Skip</button>`, 'fail'),
      locked: () => ask('<button data-v="1" class="whole">Tap to hear</button>', 'tap'),
      tell(t, ms = 3600) { hide(false); draw(`<span>${t}</span>`, 'tell'); late = setTimeout(() => hide(), ms); }
    };
  })();
  async function down(raw) { // to one channel at 16,000 a second, the way the speech checker wants it
    const off = new OfflineAudioContext(1, Math.ceil(raw.duration * 16000), 16000), node = off.createBufferSource(); node.buffer = raw; node.connect(off.destination); node.start(); return (await off.startRendering()).getChannelData(0).slice();
  }
  const to16k = async b => down(await audio().decodeAudioData(b));
  let stopNow = null, asked = 0;
  // opens the sound if the phone has locked it: first by itself, then by asking for a tap. False when the learner went on without it.
  async function unlock(mine) {
    if (await Snd.ready()) return true;
    for (let k = 0; mine === asked; k++) { stopNow = () => Note.hide(false); const tap = await Note.locked(); stopNow = null; if (!tap || mine !== asked) return false; if (await Snd.ready(1500)) return true; if (k) Snd.renew(); }
    return false;
  }
  // slower or faster without changing how high the voice is: short overlapping slices, each laid where it fits best
  const bent = new WeakMap();
  function bend(b, rate) {
    const done = bent.get(b)?.[rate]; if (done) return done; const x = b.getChannelData(0), sr = b.sampleRate, N = Math.round(sr * .034) & ~1, H = N / 2, S = Math.round(sr * .009), n = Math.ceil(x.length / rate) + N, y = new Float32Array(n), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
    let last = 0; for (let k = 0; ; k++) {
      const out = k * H, aim = Math.round(out * rate); if (aim + N >= x.length || out + N >= n) break; let best = aim;
      if (k) { const want = last + H; let top = -Infinity; for (let p = Math.max(0, aim - S); p <= Math.min(x.length - N, aim + S); p += 3) { let c = 0; for (let i = 0; i < H; i += 6) c += x[p + i] * (x[want + i] || 0); if (c > top) { top = c; best = p; } } }
      for (let i = 0; i < N; i++) y[out + i] += x[best + i] * (k || i >= H ? win[i] : 1); last = best;
    }
    const r = audio().createBuffer(1, n, sr); r.copyToChannel(y, 0); bent.set(b, { ...bent.get(b), [rate]: r }); return r;
  }
  // plays a ready sound to the end. If the phone locks the sound halfway, it asks for a tap and goes on.
  async function run(b, { rate = 1, onTime, onStart, how } = {}, mine) {
    if (!await unlock(mine)) return mine !== asked; if (mine !== asked) return true; if (rate !== 1) b = bend(b, rate);
    return new Promise(done => {
      const ac = audio(), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; let t0 = 0, raf, watch, over = false;
      if (how != null) {
        const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(); hp.type = 'highpass'; lp.type = 'lowpass'; hp.frequency.value = how === 'phone' ? 420 : how === 'speaker' ? 300 : 90; lp.frequency.value = how === 'phone' ? 3000 : how === 'speaker' ? 4200 : 9000; g.gain.value = how === 'far' ? .7 : 1; s.connect(hp).connect(lp).connect(g);
        if (how === 'speaker') { const d = ac.createDelay(), w = ac.createGain(); d.delayTime.value = .11; w.gain.value = .32; g.connect(d).connect(w).connect(ac.destination); w.connect(d); }
      } else s.connect(g);
      g.connect(ac.destination); Look.talk(true); const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); clearInterval(watch); stopNow = null; Look.talk(false); done(true); };
      s.onended = end; stopNow = () => { s.onended = null; try { s.stop(); } catch {} Note.hide(false); end(); }; s.start(); t0 = ac.currentTime; onStart?.();
      if (onTime) (function tick() { onTime(Math.min(1, Math.max(0, (ac.currentTime - t0 - (ac.outputLatency || 0)) / b.duration))); raf = requestAnimationFrame(tick); })();
      let asking = false; watch = setInterval(async () => { if (over || asking || document.hidden || Snd.on()) return; asking = true; if (!await Snd.ready() && !over && !document.hidden) { const go = await Note.locked(); if (!go && !over) { try { s.stop(); } catch {} end(); } } asking = false; }, 700);
    });
  }
  // a recording of the learner's own voice, as the sound itself
  const blobs = {};
  async function play(src, opt) { const mine = ++asked; stopNow?.(); Note.hide(false); let b; try { const f = typeof src === 'string' ? blobs[src] : src; b = await audio().decodeAudioData(await f.arrayBuffer()); } catch { return mine !== asked; } return mine === asked ? run(b, opt, mine) : true; }
  // a line inside a real place: the noise runs under it, and a phone or a loudspeaker colours the voice
  const beds = {}; let bedOff = null;
  const bed = n => beds[n] ||= Snd.get(`noise/${n}.mp3`).then(b => audio().decodeAudioData(b)).catch(e => { delete beds[n]; throw e; });
  function hushBed(s = .5) { bedOff?.(s); bedOff = null; }
  async function place(n, level) { // starts the noise and returns a way to change how loud it is
    const mine = asked; if (!await unlock(mine)) throw new Error('locked'); Note.loading('bed'); let b; try { b = await bed(n); } finally { if (mine === asked) Note.hide(); } if (mine !== asked) throw new Error('left'); const ac = audio(); hushBed(.2); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(ac.destination); s.start(0, Math.random() * b.duration); g.gain.setTargetAtTime(level, ac.currentTime, .25);
    bedOff = t => { g.gain.setTargetAtTime(0, ac.currentTime, t / 3); s.stop(ac.currentTime + t + .1); }; return v => g.gain.setTargetAtTime(v, ac.currentTime, .15);
  }
  const through = (text, how) => speak(text, { how });
  // a line without a recording: the device's own Korean voice
  function phoneVoice(text, rate) {
    return new Promise(done => {
      const s = window.speechSynthesis, ko = s?.getVoices().filter(v => /^ko/i.test(v.lang)); if (!s) return done(false);
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = rate; const v = ko.find(v => /google|natural|neural/i.test(v.name)) || ko[0]; if (v) u.voice = v;
      const t = setTimeout(() => done(false), 2500); setTimeout(() => done(false), 4000 + text.length * 500); u.onstart = () => clearTimeout(t); u.onend = () => done(true); u.onerror = () => { clearTimeout(t); done(false); };
      s.cancel(); s.speak(u);
    });
  }
  async function live(text, rate = 1) {
    stopNow = () => window.speechSynthesis?.cancel(); try { return await phoneVoice(text, rate); } finally { stopNow = null; }
  }
  const say = (text, opt) => speak(text, opt);
  // says one line to the end. Waits for a slow connection, offers another try when it fails, and returns false only when the line stayed silent.
  async function speak(text, opt = {}) {
    const mine = ++asked; stopNow?.(); Note.hide(false);
    if (!has(text)) { Look.talk(true); const ok = await live(text, opt.rate); if (mine !== asked) return true; Look.talk(false); if (!ok && !opt.still) Note.tell('No voice for this line here. Read it out loud.'); return ok; }
    for (;;) {
      let b = heard.get(text); if (!b) { Note.loading(find(text).key); try { b = await buffer(text); } catch {} if (mine !== asked) return true; Note.hide(); }
      if (b) return run(b, opt, mine);
      const again = await Note.failed(); if (mine !== asked) return true; if (!again) return false;
    }
  }

  // Records until it hears about a second of quiet after speech, a second tap, or 9 seconds. The weekly recording and the phone set their own limits.
  let finish = null; const quietly = () => { asked++; stopNow?.(); Note.hide(false); Look.talk(false); };
  // The microphone. Some apps never give it to a page they show, so every speaking room also works without it.
  const Mic = (() => {
    const app = /; wv\)|(iPhone|iPad).*AppleWebKit(?!.*Safari)/.test(navigator.userAgent); let state = 'ask', why = '';
    const lost = e => ['NotAllowedError', 'SecurityError', 'NotFoundError', 'NotSupportedError', 'OverconstrainedError', 'NotReadableError', 'AbortError', 'TypeError'].includes(e?.name);
    async function open() {
      try {
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw Object.assign(new Error('no mic'), { name: 'NotSupportedError' });
        const ask = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); let gone = false; ask.then(s => gone && s.getTracks().forEach(t => t.stop()), () => {});
        const s = await Promise.race([ask, wait(app ? 6000 : 45000).then(() => { gone = true; throw Object.assign(new Error('no answer'), { name: 'NotAllowedError' }); })]); if (state !== 'self') state = 'on'; why = ''; return s;
      } catch (e) { if (lost(e) && state !== 'self') { state = 'off'; why = e.name; } throw e; }
    }
    return {
      open, lost, app, state: () => state, off: () => state === 'off' || state === 'self', self() { state = 'self'; }, reset() { state = 'ask'; },
      ready: async () => { if (state === 'on') return true; if (state !== 'ask') return false; try { (await open()).getTracks().forEach(t => t.stop()); return true; } catch { return false; } },
      words: () => state === 'self' ? 'You’re checking yourself, so nothing is recorded.' : app ? 'This app doesn’t give the page a microphone. You can still practise: say it, listen, and check yourself.' : why === 'NotFoundError' || why === 'NotSupportedError' ? 'I can’t find a microphone here. You can still practise: say it, listen, and check yourself.' : 'The microphone is blocked here. You can still practise: say it, listen, and check yourself.'
    };
  })();
  async function record(onLevel, { max = 9000, hush = 1100, wait = 6000, bits } = {}) {
    quietly();
    const stream = await Mic.open();
    await Snd.ready(1500); const ac = audio(), an = ac.createAnalyser(), src = ac.createMediaStreamSource(stream), buf = new Float32Array(1024), chunks = [];
    an.fftSize = 1024; src.connect(an);
    const rec = new MediaRecorder(stream, bits ? { audioBitsPerSecond: bits } : {}); rec.ondataavailable = e => chunks.push(e.data);
    const t0 = performance.now(); let spoke = 0, last = 0, floor = 1, peak = 0, timer;
    const stopped = new Promise(r => rec.onstop = r);
    finish = () => { if (rec.state !== 'inactive') rec.stop(); };
    rec.start();
    timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const v = Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length), t = performance.now() - t0;
      if (t > 120) floor = Math.min(floor, Math.max(v, .002));
      peak = Math.max(peak, v);
      onLevel?.(Math.min(1, v * 9));
      if (v > Math.max(.012, floor * 3.5)) { spoke ||= t; last = t; }
      if (t > max || (spoke && t - last > hush) || (!spoke && t > wait)) finish();
    }, 50);
    await stopped;
    clearInterval(timer); finish = null; onLevel?.(0); src.disconnect(); stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(chunks, { type: rec.mimeType });
    if (!spoke) return { quiet: true };
    const link = URL.createObjectURL(blob); blobs[link] = blob;
    return { blob, url: link, samples: await to16k(await blob.arrayBuffer()) };
  }

  // ---- speech checker files: fetched once from the model's own page (k2-fsa on Hugging Face, Apache-2.0), then kept on the device ----
  const FROM = 'https://huggingface.co/k2-fsa/sherpa-onnx-zipformer-korean-2024-06-24/resolve/4eecf29bd7799383116985ee57ec79239dbab8b4/', FILES = { encoder: 3, decoder: 1, joiner: 1 }, PIECE = 25e6;
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open('korean-street-ear', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
  const inTime = (p, ms) => Promise.race([p, wait(ms).then(() => undefined)]);
  const kept = (k, ms = 9000) => inTime((async () => { try { const d = await idb(); return await new Promise(r => { const q = d.transaction('files').objectStore('files').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(); }); } catch {} })(), ms);
  const keep = (k, v, ms = 20000) => inTime((async () => { try { const d = await idb(); await new Promise(r => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = t.onerror = t.onabort = r; }); } catch {} })(), ms);
  const drop = async k => { try { const d = await idb(); await new Promise(r => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').delete(k); t.oncomplete = t.onerror = t.onabort = r; }); } catch {} };
  const TOTAL = DATA.earBytes;
  let ear = null, ready = false, pct = 0; const watchers = new Set();
  const tell = p => { pct = p; watchers.forEach(f => f(p)); };
  async function part(name, got) {
    const old = await kept(name);
    if (old) { got(old.byteLength); return old; }
    // in pieces, so a broken download goes on where it stopped
    const [file, i] = name.split('.'), at0 = i * PIECE, from = FILES[file] > 1 ? { at: at0, to: at0 + PIECE - 1 } : null; let had = 0; const b = await Snd.get(`${FROM}${file}-epoch-99-avg-1.int8.onnx`, (n, size, more, again) => { if (again) { got(-had); had = 0; } else { had += more; got(more); } }, { from });
    await keep(name, b); return b;
  }
  async function boot() {
    let seen = 0; const got = n => { seen += n; tell(Math.min(.97, seen / TOTAL)); };
    const parts = {};
    for (const f in FILES) {
      const bufs = []; for (let i = 0; i < FILES[f]; i++) bufs.push(await part(`${f}.${i}`, got));
      const all = new Uint8Array(bufs.reduce((a, b) => a + b.byteLength, 0)); let at = 0;
      for (const b of bufs) { all.set(new Uint8Array(b), at); at += b.byteLength; }
      parts[f] = all;
    }
    const tokens = new TextDecoder().decode(await Snd.get('asr/tokens.txt')), base = new URL('ort/', document.baseURI).href;
    let call;
    try {
      const w = new Worker('ear-worker.js'), wait = new Map(); let id = 0;
      w.onmessage = ({ data: m }) => { const p = wait.get(m.id); wait.delete(m.id); m.error ? p[1](new Error(m.error)) : p[0](m.out); };
      w.onerror = e => { wait.forEach(p => p[1](new Error(e.message || 'worker failed'))); wait.clear(); };
      call = (type, args) => new Promise((ok, no) => { wait.set(++id, [ok, no]); w.postMessage({ id, type, args }); });
      await call('load', { parts, tokens, base });
    } catch { // no worker here: run it on the page itself
      for (const s of ['ort/ort.wasm.min.js', 'asr.js', 'tune.js']) await new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = no; document.head.append(e); });
      ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = base;
      await KoreanEar.load(ort, parts, tokens);
      call = (type, args) => KoreanEar[type](...args);
    }
    ready = true; tell(1); return call;
  }
  // the voice line for one sentence: null when there is no recording of the teacher to lay it over
  async function tune(text, samples) {
    if (!has(text)) return null;
    const call = await loadEar(), at = TOWN.beats[text], n = text.length; let i = 0;
    const words = text.split(' ').map((w, k) => { const r = [w, at ? at[k] : .06 + .86 * i / n]; i += w.length + 1; return r; });
    return call('tune', [await down(await buffer(text)), samples, words, /\?$/.test(text) && !/어디|뭐|무엇|무슨|언제|누구|누가|몇|얼마|왜|어떻게|어떤|어느/.test(text)]);
  }
  // 80 MB is the visitor's choice: asked once, before the first recording that needs the checker. A no means they check themselves.
  let agreed = false;
  async function agree() {
    if (agreed || ready || Mic.off() || await kept('joiner.0')) { agreed = true; Mic.off() || loadEar().catch(() => {}); return true; }
    return new Promise(done => {
      const e = document.createElement('div'), back = document.activeElement; e.className = 'sheet';
      e.innerHTML = '<div class="big-card ask-ear" role="dialog" aria-modal="true" aria-labelledby="ear-h"><h2 id="ear-h">Check your voice?</h2><p>Your voice is checked on this device. The checker downloads once, about 80 MB, so Wi-Fi is best.</p><button class="btn wide" id="ear-yes">Download and speak</button><button class="btn plain wide" id="ear-no">Check myself instead</button></div>';
      const end = ok => { e.remove(); removeEventListener('hashchange', no); document.removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }); if (ok) { agreed = true; loadEar().catch(() => {}); } done(ok); }, no = () => end(false), key = k => { if (k.key === 'Escape') no(); };
      document.body.append(e); e.onclick = k => { if (k.target === e) no(); }; e.querySelector('#ear-no').onclick = no; e.querySelector('#ear-yes').onclick = () => end(true); addEventListener('hashchange', no); document.addEventListener('keydown', key); e.querySelector('#ear-yes').focus({ preventScroll: true });
    });
  }
  const loadEar = () => ear ||= boot().catch(e => { ear = null; tell(-1); throw e; });
  return {
    say, play, record, tune, has, kept, keep, drop, warm: x => { warm(korean(x)); }, place, through, hushBed, Mic, note: t => Note.tell(t), secs: async t => (await buffer(t)).duration, stopRecording: () => finish?.(), quiet: () => { quietly(); hushBed(); }, loadEar,
    agree, warmEar: () => { if (agreed && Mic.state() === 'on') loadEar().catch(() => {}); },
    earReady: () => ready, earKept: async () => !!(await kept('joiner.0')),
    watchEar: f => { watchers.add(f); f(pct); return () => watchers.delete(f); },
    hear: async s => (await loadEar())('hear', [s]), compare: async (s, w) => (await loadEar())('compare', [s, w])
  };
})();
