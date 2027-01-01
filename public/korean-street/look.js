// Day or night on Suwon time, the pictures that go with it, small sounds, and the people who stand in the rooms.
const Look = (() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)'); let peek = null;
  const hour = () => +new Date().toLocaleString('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false }).slice(0, 2) % 24, real = () => { const h = hour(); return h < 7 || h >= 18 ? 'night' : 'day'; }, time = () => peek || real();
  const dress = () => { const t = time(); document.documentElement.dataset.time = t; document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'day' ? '#0f5bd0' : '#22348f'); };
  const flip = () => { const t = time() === 'day' ? 'night' : 'day'; peek = t === real() ? null : t; dress(); };
  const img = (n, t = time()) => `art/${n}-${t}.webp`;
  // who works where
  const AT = { review: ['book', 'keeper'], pronunciation: ['sing', 'singer'], cafe: ['cafe', 'barista'], phrases: ['store', 'jihun'], fix: ['mend', 'tailor'], close: ['roof', 'sua'], repeat: ['tent', 'auntie'], hello: ['street', 'minjun'], dub: ['studio', 'minjun'], noise: ['street', 'student'], quest: ['roof', 'sua'], tone: ['campus', 'sua'], tale: ['street', 'sua'], 'suwon-airport': ['airport', 'officer'], 'suwon-bus': ['bus', 'clerk'], 'suwon-dorm': ['dorm', 'clerk'], 'suwon-immigration': ['office', 'clerk'], 'suwon-campus': ['campus', 'prof'] };
  const NAME = [[/심사관|세관/, 'officer'], [/기사/, 'driver'], [/룸메|친구|민준/, 'minjun'], [/교수/, 'prof'], [/할머니/, 'granny'], [/경비/, 'guard'], [/편의점|알바/, 'jihun'], [/책방/, 'keeper'], [/카페/, 'barista'], [/이모|포장마차/, 'auntie'], [/수아|서연/, 'sua'], [/부장/, 'prof'], [/매표|직원|선생|사무/, 'clerk']];
  const named = s => NAME.find(([r]) => r.test(s || ''))?.[1];
  const strip = (place, who, mood = '') => `<div class="strip"><img src="${img('in-' + place)}" alt="" width="936" height="552">${who ? `<div class="who-in" data-who="${who}">${Face.bust(who, mood)}<b class="bubble ko" hidden></b></div>` : ''}</div>`;
  // a face for a moment, then back to normal
  let back; const SAY = { happy: ['좋아요!', '잘했어요!', '완벽해요!', '바로 그거예요!'], sad: ['아쉬워요', '괜찮아요', '다시 해 봐요'], wow: ['우와!'] };
  function mood(m, say = true, ms = 1700) {
    const w = document.querySelector('.who-in'); if (!w) return; clearTimeout(back); const put = x => { w.querySelector('svg').outerHTML = Face.bust(w.dataset.who, x); }; put(m); w.classList.remove('hop', 'dip'); void w.offsetWidth; w.classList.add(m === 'sad' ? 'dip' : 'hop');
    const b = w.querySelector('.bubble'), a = SAY[m]; if (b && say && a) { b.textContent = a[Math.floor(Math.random() * a.length)]; b.hidden = false; }
    back = setTimeout(() => { if (w.isConnected) { put(''); w.classList.remove('hop', 'dip'); if (b) b.hidden = true; } }, ms);
  }
  const face = who => { const w = document.querySelector('.who-in'); if (!w || !Face.WHO[who] || w.dataset.who === who) return; w.dataset.who = who; w.querySelector('svg').outerHTML = Face.bust(who); };
  const talk = on => document.documentElement.classList.toggle('talking', on);
  // little stars that fly out of one point, moved with transforms only
  function burst(box, x, y, n = 14, far = 90) {
    if (calm.matches) return; const C = ['#ffe066', '#ff8a5c', '#8fe0ff', '#ffffff', '#ff9fc8'];
    for (let i = 0; i < n; i++) { const s = document.createElement('i'), a = i / n * 6.283 + Math.random() * .5, r = far * (.55 + Math.random() * .6); s.className = 'spark'; s.style.cssText = `left:${x}px;top:${y}px;background:${C[i % 5]}`; box.append(s);
      s.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(1) rotate(200deg)`, opacity: 1, offset: .6, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * r * 1.1}px,${Math.sin(a) * r * 1.1 + 46}px) scale(.3) rotate(320deg)`, opacity: 0 }], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.15,.8,.4,1)' }).onfinish = () => s.remove(); }
  }
  // the bend at the rim of a glass button: a small picture tells the browser how far to shift the sky at each point
  const lens = {}, bends = CSS.supports('backdrop-filter', 'url(#a)') && /Chrom/.test(navigator.userAgent);
  function liquid(e) {
    if (!bends) return; const w = Math.round(e.offsetWidth), h = Math.round(e.offsetHeight), id = `lens-${w}-${h}`; if (!w) return;
    if (!lens[id]) {
      const c = document.createElement('canvas'), R = h / 2, E = 17; c.width = w; c.height = h; const g = c.getContext('2d'), m = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const cx = Math.max(R, Math.min(w - R, x + .5)), dx = x + .5 - cx, dy = y + .5 - R, d = Math.hypot(dx, dy) || 1, k = Math.max(0, 1 - (R - d) / E) ** 2, i = (y * w + x) * 4; m.data[i] = 128 - 127 * k * dx / d; m.data[i + 1] = 128 - 127 * k * dy / d; m.data[i + 2] = 128; m.data[i + 3] = 255; }
      g.putImageData(m, 0, 0); let box = document.getElementById('lenses'); if (!box) { box = document.createElement('div'); box.id = 'lenses'; box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; document.body.append(box); }
      box.insertAdjacentHTML('beforeend', `<svg width="0" height="0"><filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="s"/><feDisplacementMap in="s" in2="m" scale="44" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`); lens[id] = true;
    }
    e.style.backdropFilter = `url(#${id}) saturate(1.45)`;
  }
  // the doors: shut over the screen, change what is behind them, open
  let moving = false;
  function door(go, color = '#b9683a') {
    if (calm.matches || moving) return go(); moving = true; const d = document.createElement('div'); d.className = 'doors'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = `<i style="--d:${color}"></i><i style="--d:${color}"></i>`; document.body.append(d); Sfx.play('open', .5);
    const [a, b] = d.children, o = { duration: 190, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'both' }; a.animate([{ transform: 'translateX(-101%)' }, { transform: 'none' }], o); const shut = b.animate([{ transform: 'translateX(101%)' }, { transform: 'none' }], o);
    const end = () => { moving = false; d.remove(); }; shut.onfinish = () => { go(); setTimeout(() => { const p = { duration: 330, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' }; a.animate([{ transform: 'none' }, { transform: 'translateX(-101%)' }], p); b.animate([{ transform: 'none' }, { transform: 'translateX(101%)' }], p).onfinish = end; }, 60); }; setTimeout(end, 1500);
  }
  return { calm: () => calm.matches, time, real, flip, dress, img, strip, mood, face, talk, burst, door, liquid, AT, named, at: id => AT[id] || ['street', 'sua'] };
})();
Look.dress();

// small sounds in one file, plus birds or wind over the street. Off means off for both.
// One sound engine for the voices and the effects. Phones keep sound locked until a real tap, so every tap tries to open it, and once open it stays open.
const Snd = (() => {
  let ac = null, primed = false; const make = () => ac ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
  const ctx = () => { try { return make(); } catch { return ac; } };
  function wake() { const c = ctx(); if (!c) return; if (c.state !== 'running' && !document.hidden) c.resume().catch(() => {}); if (!primed) { primed = true; try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 441, 44100); s.connect(c.destination); s.start(); } catch {} } }
  const on = () => ac?.state === 'running';
  // true as soon as sound can be heard, false if the phone still keeps it locked
  const ready = (ms = 600) => new Promise(r => { const c = ctx(); if (!c) return r(false); if (on()) return r(true); c.resume().catch(() => {}); const t0 = performance.now(), t = setInterval(() => { if (on() || performance.now() - t0 > ms) { clearInterval(t); r(on()); } }, 30); });
  const renew = () => { try { ac?.close(); } catch {} ac = null; primed = false; wake(); };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
  // fetches with three tries; a connection that stands still for 20 seconds counts as broken
  async function get(url, got, { tries = 3, stall = 20000, from } = {}) {
    for (let k = 1; ; k++) {
      const stop = new AbortController(); let t; const alive = () => { clearTimeout(t); t = setTimeout(() => stop.abort(), stall); };
      try {
        alive(); const r = await fetch(url, { signal: stop.signal, ...(from && { headers: { Range: `bytes=${from.at}-${from.to}` } }) }); if (!r.ok || (from && r.status !== 206)) throw new Error(url + ' ' + r.status); const size = +r.headers.get('content-length') || 0, rd = r.body?.getReader(); if (!rd) { const b = await r.arrayBuffer(); clearTimeout(t); return b; }
        const bits = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); bits.push(value); n += value.length; got?.(n, size, value.length); }
        clearTimeout(t); const all = new Uint8Array(n); let at = 0; for (const b of bits) { all.set(b, at); at += b.length; } return all.buffer;
      } catch (e) { clearTimeout(t); if (k >= tries) throw e; got?.(0, 0, 0, true); await new Promise(r => setTimeout(r, 500 * k)); }
    }
  }
  return { ctx, wake, on, ready, renew, get };
})();

const Sfx = (() => {
  const MAP = {"tap": [0.0, 0.11], "step0": [0.19, 0.28], "step1": [0.55, 0.28], "step2": [0.91, 0.28], "step3": [1.27, 0.28], "open": [1.63, 1.1], "power": [2.81, 0.9], "tick0": [3.79, 0.3], "coin": [4.17, 0.9], "coins": [5.15, 0.9], "clink2": [6.13, 0.7], "meow0": [6.91, 0.72], "purr": [7.71, 2.2], "cheer": [9.99, 2.4], "micpop": [12.47, 0.34], "flip": [12.89, 0.359], "wrong": [13.329, 0.257], "light": [13.666, 2.6], "pop": [16.346, 0.649], "right": [17.075, 1.846], "send": [19.002, 0.217], "win": [19.299, 2.6]};
  const KEY = 'korean-street:sound'; let buf, bed, want = false, on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
  const beds = {}, load = f => Snd.get(f).then(b => Snd.ctx().decodeAudioData(b));
  const wake = () => { if (!on) return; buf ||= load('sfx.mp3').then(b => buf = b).catch(() => { buf = null; }); if (want) amb(true); };
  function play(n, vol = 1, rate = 1) { const ac = Snd.ctx(); if (!on || !buf || buf.then || !MAP[n] || !Snd.on()) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol * .8; s.connect(g).connect(ac.destination); s.start(0, ...MAP[n]); }
  async function amb(go) {
    want = go; const ac = Snd.ctx(); if (!go || !on) { if (bed) { const { s, g } = bed; bed = null; g.gain.setTargetAtTime(0, ac.currentTime, .2); setTimeout(() => s.stop(), 900); } return; }
    const n = Look.time() === 'day' ? 'birds' : 'wind'; if (!Snd.on() || bed?.n === n) return; if (bed) { bed.s.stop(); bed = null; }
    try { const b = await (beds[n] ||= load(`noise/${n}.mp3`)); if (!want || !on || bed) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(ac.destination); s.start(); g.gain.setTargetAtTime(n === 'birds' ? .22 : .14, ac.currentTime, .8); bed = { s, g, n }; } catch { delete beds[n]; }
  }
  for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, wake, { passive: true });
  return { play, amb, on: () => on, set(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch {} if (v) { wake(); if (want) amb(true); } else amb.call(null, false); } };
})();

// blinks, waves and the cat's tail come in short moments, so the phone draws nothing in between
(() => { const a = document.getElementById('app') || document.body, go = (c, ms) => { if (document.hidden) return; a.classList.add(c); setTimeout(() => a.classList.remove(c), ms); };
  setInterval(() => go('blink', 260), 4300); setInterval(() => go('moving', 3400), 9000); setTimeout(() => go('moving', 3400), 900); })();
