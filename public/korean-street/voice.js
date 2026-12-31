// Sound: the teacher's clips, the microphone, and the speech checker.
const Voice = (() => {
  const player = new Audio();
  let ctx;
  const audio = () => ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  const clip = text => `clips/${DATA.clips[text]}.mp3`;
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
  let asked = 0;
  // a line without a recording: the phone's own Korean voice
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
  async function say(text, opt) {
    const mine = ++asked; let src;
    if (!DATA.clips[text]) { stopNow?.(); const ok = await live(text, opt?.rate); return ok || mine !== asked; }
    src = clip(text);
    return mine === asked ? play(src, opt) : true;
  }

  // Records until it hears about a second of quiet after speech, a second tap, or 9 seconds.
  let finish = null;
  async function record(onLevel) {
    asked++; stopNow?.();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no mic'), { name: 'NotAllowedError' });
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    const ac = audio(); await ac.resume();
    const an = ac.createAnalyser(), src = ac.createMediaStreamSource(stream), buf = new Float32Array(1024), chunks = [];
    an.fftSize = 1024; src.connect(an);
    const rec = new MediaRecorder(stream); rec.ondataavailable = e => chunks.push(e.data);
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
      if (t > 9000 || (spoke && t - last > 1100) || (!spoke && t > 6000)) finish();
    }, 50);
    await stopped;
    clearInterval(timer); finish = null; onLevel?.(0); src.disconnect(); stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(chunks, { type: rec.mimeType });
    if (!spoke) return { quiet: true };
    const raw = await ac.decodeAudioData(await blob.arrayBuffer());
    const off = new OfflineAudioContext(1, Math.ceil(raw.duration * 16000), 16000), node = off.createBufferSource();
    node.buffer = raw; node.connect(off.destination); node.start();
    return { url: URL.createObjectURL(blob), samples: (await off.startRendering()).getChannelData(0).slice() };
  }

  // ---- speech checker files: fetched once from the model's own page (k2-fsa on Hugging Face, Apache-2.0), then kept on the device ----
  const FROM = 'https://huggingface.co/k2-fsa/sherpa-onnx-zipformer-korean-2024-06-24/resolve/4eecf29bd7799383116985ee57ec79239dbab8b4/', FILES = { encoder: 3, decoder: 1, joiner: 1 }, PIECE = 25e6;
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open('korean-street-ear', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kept = async k => { try { const d = await idb(); return await new Promise(r => { const q = d.transaction('files').objectStore('files').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(); }); } catch {} };
  const keep = async (k, v) => { try { const d = await idb(); await new Promise(r => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, k); t.oncomplete = t.onerror = t.onabort = r; }); } catch {} };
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
      for (const s of ['ort/ort.wasm.min.js', 'asr.js']) await new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = no; document.head.append(e); });
      ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = base;
      await KoreanEar.load(ort, parts, tokens);
      call = (type, args) => KoreanEar[type](...args);
    }
    ready = true; tell(1); return call;
  }
  const loadEar = () => ear ||= boot().catch(e => { ear = null; tell(-1); throw e; });
  return {
    say, play, record, stopRecording: () => finish?.(), quiet: () => { asked++; stopNow?.(); }, loadEar,
    earReady: () => ready, earKept: async () => !!(await kept('joiner.0')),
    watchEar: f => { watchers.add(f); f(pct); return () => watchers.delete(f); },
    hear: async s => (await loadEar())('hear', [s]), compare: async (s, w) => (await loadEar())('compare', [s, w])
  };
})();
