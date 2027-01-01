// Sound: the teacher's clips, the microphone, and the speech checker.
const Voice = (() => {
  const player = new Audio();
  let ctx;
  const audio = () => ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  // one small file for each line, fetched only when it is played
  const has = text => text in DATA.clips, clip = text => `clips/${DATA.clips[text]}.mp3`, got = {};
  const bytes = text => got[text] ||= fetch(clip(text)).then(r => { if (!r.ok) throw new Error('no clip'); return r.arrayBuffer(); }).catch(e => { delete got[text]; throw e; });
  async function to16k(buffer) {
    const raw = await audio().decodeAudioData(buffer.slice(0)), off = new OfflineAudioContext(1, Math.ceil(raw.duration * 16000), 16000), node = off.createBufferSource();
    node.buffer = raw; node.connect(off.destination); node.start();
    return (await off.startRendering()).getChannelData(0).slice();
  }
  let stopNow = null;
  // plays to the end; resolves false if the sound could not start
  function play(src, { rate = 1, onTime } = {}) {
    stopNow?.();
    return new Promise(done => {
      let raf;
      const end = ok => { cancelAnimationFrame(raf); player.onended = player.onerror = null; stopNow = null; done(ok); };
      stopNow = () => { player.pause(); end(true); };
      player.src = src; player.playbackRate = rate; player.preservesPitch = true;
      player.onended = () => end(true); player.onerror = () => end(false);
      const tick = () => { if (player.duration) onTime?.(player.currentTime / player.duration); raf = requestAnimationFrame(tick); };
      player.play().then(tick, () => end(false));
    });
  }
  // a line inside a real place: the noise runs under it, and a phone or a loudspeaker colours the voice
  const beds = {}; let bedOff = null;
  const bed = n => beds[n] ||= fetch(`noise/${n}.mp3`).then(r => r.arrayBuffer()).then(b => audio().decodeAudioData(b)).catch(e => { delete beds[n]; throw e; });
  function hushBed(s = .5) { bedOff?.(s); bedOff = null; }
  async function place(n, level) { // starts the noise and returns a way to change how loud it is
    const ac = audio(); await ac.resume(); const b = await bed(n); hushBed(.2); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(ac.destination); s.start(0, Math.random() * b.duration); g.gain.setTargetAtTime(level, ac.currentTime, .25);
    bedOff = t => { g.gain.setTargetAtTime(0, ac.currentTime, t / 3); s.stop(ac.currentTime + t + .1); }; return v => g.gain.setTargetAtTime(v, ac.currentTime, .15);
  }
  async function through(text, how) {
    const mine = ++asked; stopNow?.(); const ac = audio(); await ac.resume(); let b; try { b = await ac.decodeAudioData((await bytes(text)).slice(0)); } catch { return false; } if (mine !== asked) return true;
    return new Promise(done => {
      const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; hp.type = 'highpass'; lp.type = 'lowpass'; hp.frequency.value = how === 'phone' ? 420 : how === 'speaker' ? 300 : 90; lp.frequency.value = how === 'phone' ? 3000 : how === 'speaker' ? 4200 : 9000; g.gain.value = how === 'far' ? .7 : 1;
      s.connect(hp).connect(lp).connect(g).connect(ac.destination);
      if (how === 'speaker') { const d = ac.createDelay(), w = ac.createGain(); d.delayTime.value = .11; w.gain.value = .32; g.connect(d).connect(w).connect(ac.destination); w.connect(d); }
      const end = () => { stopNow = null; done(true); }; s.onended = end; stopNow = () => { s.onended = null; try { s.stop(); } catch {} end(); }; s.start();
    });
  }
  let asked = 0;
  // a line without a recording: the device's own Korean voice
  function phoneVoice(text, rate) {
    return new Promise(done => {
      const s = window.speechSynthesis, ko = s?.getVoices().filter(v => /^ko/i.test(v.lang)); if (!s) return done(false);
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = rate; const v = ko.find(v => /google|natural|neural/i.test(v.name)) || ko[0]; if (v) u.voice = v;
      const t = setTimeout(() => done(false), 2500); u.onstart = () => clearTimeout(t); u.onend = () => done(true); u.onerror = () => { clearTimeout(t); done(false); };
      s.cancel(); s.speak(u);
    });
  }
  async function live(text, rate = 1) {
    stopNow = () => window.speechSynthesis?.cancel(); try { return await phoneVoice(text, rate); } finally { stopNow = null; }
  }
  const say = async (text, opt) => { Look.talk(true); const n = ++talking; try { return await speak(text, opt); } finally { if (n === talking) Look.talk(false); } }; let talking = 0;
  async function speak(text, opt) {
    const mine = ++asked; let src;
    if (!has(text)) { stopNow?.(); const ok = await live(text, opt?.rate); return ok || mine !== asked; }
    src = clip(text);
    return mine === asked ? play(src, opt) : true;
  }

  // Records until it hears about a second of quiet after speech, a second tap, or 9 seconds. The weekly recording and the phone set their own limits.
  let finish = null;
  async function record(onLevel, { max = 9000, hush = 1100, wait = 6000, bits } = {}) {
    asked++; stopNow?.();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no mic'), { name: 'NotAllowedError' });
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    const ac = audio(); await ac.resume();
    const an = ac.createAnalyser(), src = ac.createMediaStreamSource(stream), buf = new Float32Array(1024), chunks = [];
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
    return { blob, url: URL.createObjectURL(blob), samples: await to16k(await blob.arrayBuffer()) };
  }

  // ---- speech checker files: fetched once from the model's own page (k2-fsa on Hugging Face, Apache-2.0), then kept on the device ----
  const FROM = 'https://huggingface.co/k2-fsa/sherpa-onnx-zipformer-korean-2024-06-24/resolve/4eecf29bd7799383116985ee57ec79239dbab8b4/', FILES = { encoder: 3, decoder: 1, joiner: 1 }, PIECE = 25e6;
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open('korean-street-ear', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kept = async k => { try { const d = await idb(); return await new Promise(r => { const q = d.transaction('files').objectStore('files').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(); }); } catch {} };
  const keep = async (k, v) => { try { const d = await idb(); await new Promise(r => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = t.onerror = t.onabort = r; }); } catch {} };
  const drop = async k => { try { const d = await idb(); await new Promise(r => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').delete(k); t.oncomplete = t.onerror = t.onabort = r; }); } catch {} };
  const TOTAL = DATA.earBytes;
  let ear = null, ready = false, pct = 0; const watchers = new Set();
  const tell = p => { pct = p; watchers.forEach(f => f(p)); };
  async function part(name, got) {
    const old = await kept(name);
    if (old) { got(old.byteLength); return old; }
    // in pieces, so a broken download goes on where it stopped
    const [file, i] = name.split('.'), at0 = i * PIECE, whole = FILES[file] === 1;
    const res = await fetch(`${FROM}${file}-epoch-99-avg-1.int8.onnx`, whole ? {} : { headers: { Range: `bytes=${at0}-${at0 + PIECE - 1}` } });
    if (!res.ok || (!whole && res.status !== 206)) throw new Error('download failed');
    const rd = res.body.getReader(), bits = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); n += value.length; got(value.length); }
    const all = new Uint8Array(n); let at = 0; for (const b of bits) { all.set(b, at); at += b.length; }
    await keep(name, all.buffer); return all.buffer;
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
    const tokens = await (await fetch('asr/tokens.txt')).text(), base = new URL('ort/', document.baseURI).href;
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
    return call('tune', [await to16k(await bytes(text)), samples, words, /\?$/.test(text) && !/어디|뭐|무엇|무슨|언제|누구|누가|몇|얼마|왜|어떻게|어떤|어느/.test(text)]);
  }
  // 80 MB is the visitor's choice: asked once, before the first recording that needs the checker
  let agreed = false;
  async function agree() {
    if (agreed || ready || await kept('joiner.0')) { loadEar().catch(() => {}); return agreed = true; }
    return new Promise(done => {
      const e = document.createElement('div'), back = document.activeElement; e.className = 'sheet';
      e.innerHTML = '<div class="big-card ask-ear" role="dialog" aria-modal="true" aria-labelledby="ear-h"><h2 id="ear-h">Check your voice?</h2><p>Your voice is checked on this device. The checker downloads once, about 80 MB, so Wi-Fi is best.</p><button class="btn wide" id="ear-yes">Download and speak</button><button class="btn plain wide" id="ear-no">Not now</button></div>';
      const end = ok => { e.remove(); removeEventListener('hashchange', no); document.removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }); if (ok) { agreed = true; loadEar().catch(() => {}); } done(ok); }, no = () => end(false), key = k => { if (k.key === 'Escape') no(); };
      document.body.append(e); e.onclick = k => { if (k.target === e) no(); }; e.querySelector('#ear-no').onclick = no; e.querySelector('#ear-yes').onclick = () => end(true); addEventListener('hashchange', no); document.addEventListener('keydown', key); e.querySelector('#ear-yes').focus({ preventScroll: true });
    });
  }
  const loadEar = () => ear ||= boot().catch(e => { ear = null; tell(-1); throw e; });
  return {
    say, play, record, tune, has, kept, keep, drop, place, through, hushBed, secs: async t => (await audio().decodeAudioData((await bytes(t)).slice(0))).duration, stopRecording: () => finish?.(), quiet: () => { asked++; stopNow?.(); hushBed(); }, loadEar, agree,
    earReady: () => ready, earKept: async () => !!(await kept('joiner.0')),
    watchEar: f => { watchers.add(f); f(pct); return () => watchers.delete(f); },
    hear: async s => (await loadEar())('hear', [s]), compare: async (s, w) => (await loadEar())('compare', [s, w])
  };
})();
