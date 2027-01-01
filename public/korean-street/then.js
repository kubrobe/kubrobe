// Then and now: the same half minute once a week, so the first one and the newest one can be played side by side.
const Then = (() => {
  const { esc, ICON } = Room, box = () => Store.box('voice'), LINES = TOWN.P, TEXT = LINES.map(l => l[0]).join(' ');
  const monday = (d = new Date()) => Store.ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7));
  const all = () => Object.entries(box().all()).filter(([, v]) => !v.gone).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const date = id => { const [y, m, d] = id.split('-'); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const TRASH = '<svg class="i" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 6.500h14M9 6V4h4v2M6 6.500l1 11.500h8l1-11.500"/></svg>';
  const pack = async b => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { type: b.type, data: btoa(s) }; };
  const unpack = s => { const u = Uint8Array.from(atob(s.data), c => c.charCodeAt(0)); return new Blob([u], { type: /^audio\//.test(s.type) ? s.type : 'audio/webm' }); };

  // seconds from the first sound to the last, and stops longer than half a second
  function measure(s) {
    const F = 320, e = []; for (let i = 0; i + F <= s.length; i += F) { let v = 0; for (let k = 0; k < F; k++) v += s[i + k] ** 2; e.push(10 * Math.log10(v / F + 1e-10)); }
    const top = [...e].sort((a, b) => a - b)[Math.floor(e.length * .95)], on = e.map(v => v > top - 28), a = on.indexOf(true), b = on.lastIndexOf(true), cuts = []; let from = -1;
    for (let i = a; i <= b; i++) { if (!on[i]) { if (from < 0) from = i; } else if (from >= 0) { if (i - from >= 12) cuts.push([from, i]); from = -1; } }
    return { secs: Math.round((b - a) * .2) / 10, stops: cuts.filter(([p, q]) => q - p >= 25).length, a: a * F, b: (b + 1) * F, cuts: cuts.map(([p, q]) => (p + q) / 2 * F) };
  }
  // how much of the text came through; the checker works best on pieces of a few seconds, cut where he paused
  async function check(s, m) {
    const parts = []; let at = m.a; const cuts = [...m.cuts, m.b];
    while (at < m.b) { const ok = cuts.filter(c => c > at + 16000 && c <= at + 12 * 16000), to = Math.min(m.b, ok.length ? ok.at(-1) : at + 10 * 16000); parts.push(s.slice(Math.max(0, at - 1600), to + 1600)); at = to; }
    let heard = ''; for (const p of parts) heard += ' ' + await Voice.hear(p);
    return Room.missed(TEXT, heard).score;
  }

  function open(root, onClose) {
    const $ = q => root.querySelector(q); let gone = false, url = null, playing = null;
    const leave = () => { gone = true; Voice.quiet(); Voice.stopRecording(); onClose(); };
    const bar = `<button class="icon" id="x" aria-label="Back to the street" style="margin-left:-11px">${ICON.close}</button>`;
    const stop = () => { playing = null; Voice.quiet(); root.querySelectorAll('.playing').forEach(e => e.classList.remove('playing')); };
    async function play(ids) {
      const my = playing = {}; Voice.quiet();
      for (const id of ids) {
        const s = await Store.sound(id); if (playing !== my || gone) return;
        root.querySelectorAll('[data-p]').forEach(e => e.classList.toggle('playing', e.dataset.p === id));
        if (!s) { $('#msg').textContent = `The recording from ${date(id)} isn’t on this device any more.`; break; }
        const ok = await Voice.play(unpack(s)); if (playing !== my || gone) return;
        if (!ok) { $('#msg').textContent = 'This device can’t play that recording.'; break; }
      }
      if (playing === my) stop();
    }
    const facts = v => `<dl><div><dt>Time</dt><dd class="mono">${v.secs} s</dd></div><div><dt>Long stops</dt><dd class="mono">${v.stops}</dd></div>${v.share != null ? `<div><dt>Came through</dt><dd class="mono">${v.share}%</dd></div>` : ''}</dl>`;
    function home(note = '') {
      const list = all(), wk = monday(), mine = list.find(([id]) => id === wk), a = list[0], b = list.at(-1), two = list.length > 1;
      root.innerHTML = `<section class="then">${Look.strip("post", null)}${bar}<h1>Same words, every week.<br><span>${two ? 'Hear what changed.' : 'Start with today’s you.'}</span></h1>
        ${list.length ? `<div class="pair">${(two ? [['Then', a], ['Now', b]] : [['Then', a]]).map(([w, [id, v]], i) => `<button class="glass${i ? ' now-card' : ''}" data-p="${id}"><span class="top"><b>${w}</b>${ICON.play}</span><span class="sec" style="font-size:14px">${date(id)}</span>${facts(v)}</button>`).join('')}${two ? '' : `<p class="sec" style="font-size:15px;align-self:center">Next Monday opens the second one. Then you can play them back to back.</p>`}</div>${two ? '<button class="btn wide" id="both">Play both</button>' : ''}` : `<p>Read five short lines out loud, about twenty seconds. In a few weeks you’ll hear how you sound today.</p>`}
        <p class="under" id="msg" aria-live="polite">${esc(note)}</p>
        <button class="btn wide" id="rec">${mine ? 'Record this week again' : 'Record this week'}</button>
        ${list.length ? `<ul class="weeks">${[...list].reverse().map(([id, v]) => `<li><span>${date(id)}</span><button class="icon" data-p="${id}" aria-label="Play ${date(id)}">${ICON.play}</button><button class="icon sec" data-d="${id}" aria-label="Delete ${date(id)}">${TRASH}</button></li>`).join('')}</ul>` : ''}
        <p class="sec" style="font-size:14px">Your recordings stay on this device. They aren’t sent anywhere.</p></section>`;
      $('#x').onclick = leave; $('#rec').onclick = () => { stop(); recorder(); };
      if ($('#both')) $('#both').onclick = () => playing ? stop() : play([a[0], b[0]]);
      root.querySelectorAll('[data-p]').forEach(e => e.onclick = () => e.classList.contains('playing') ? stop() : play([e.dataset.p]));
      root.querySelectorAll('[data-d]').forEach(e => e.onclick = () => { // a second tap deletes
        if (!e.dataset.sure) { e.dataset.sure = 1; e.className = 'btn small'; e.textContent = 'Delete for good'; e.style.color = 'var(--clay)'; return void setTimeout(() => e.isConnected && home(), 4000); }
        const id = e.dataset.d, v = box().all()[id]; stop(); Voice.drop('voice:' + id); box().set(id, { gone: true }); home(`The recording from ${date(id)} is deleted.`);
      });
      scrollTo(0, 0);
    }
    function recorder() {
      let going = false, tick;
      root.innerHTML = `<section class="then">${Look.strip("post", null)}${bar}<p class="sec">Tap a line to hear it. Then read all five in one go.</p><div class="passage">${LINES.map(([k], i) => `<button data-i="${i}">${esc(k)}</button>`).join('')}</div><div class="dock" style="margin:auto -20px -28px"><p class="under" id="msg" aria-live="polite">Tap the mic and read</p><button class="mic" id="mic" aria-label="Start recording">${ICON.mic}</button></div></section>`;
      $('#x').onclick = () => { going = false; clearInterval(tick); Voice.stopRecording(); Voice.quiet(); home(); };
      Voice.warm(LINES); if (Voice.Mic.app || Voice.Mic.off()) noMic(); else if (!Voice.earReady()) Voice.earKept().then(k => k && Voice.warmEar());
      function noMic() { const d = root.querySelector('.dock'); d.innerHTML = '<div class="micnote" id="mn"></div>'; Room.micNote($('#mn'), Voice.Mic.app ? 'You opened this inside another app, which may not give the page a microphone. You can hear and practise the five lines without it.' : 'This needs your microphone, because it records you. You can hear and practise the five lines without it.', async () => { Voice.Mic.reset(); if (await Voice.Mic.ready()) recorder(); else noMic(); }); }
      root.querySelectorAll('[data-i]').forEach(b => b.onclick = async () => { if (going) return; root.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); await Voice.say(LINES[b.dataset.i][0]); b.classList.remove('on'); });
      const mic = $('#mic'); if (mic) mic.onclick = async () => {
        if (going) return Voice.stopRecording();
        going = true; root.querySelectorAll('.on').forEach(e => e.classList.remove('on')); mic.classList.add('on'); mic.setAttribute('aria-label', 'Stop recording'); $('#msg').textContent = 'Starting…';
        const t0 = Date.now(); tick = setInterval(() => { if ($('#msg') && going) $('#msg').textContent = `Recording, ${Math.floor((Date.now() - t0) / 1000)} s. Tap to stop.`; }, 250);
        try {
          const take = await Voice.record(v => mic.style.setProperty('--lv', v), { max: 60000, hush: 6000, wait: 10000, bits: 20000 });
          clearInterval(tick); if (gone || !mic.isConnected) return; mic.classList.remove('on');
          const m = take.quiet ? null : measure(take.samples);
          if (!m || m.secs < 6) { going = false; mic.setAttribute('aria-label', 'Start recording'); $('#msg').textContent = 'That was too short. Read all five lines, then tap to stop.'; return; }
          keep(take, m);
        } catch (e) { clearInterval(tick); going = false; if (!mic.isConnected) return; mic.classList.remove('on'); if (Voice.Mic.off()) return noMic(); $('#msg').textContent = ['NotAllowedError', 'SecurityError'].includes(e.name) ? 'The mic is blocked here. Allow it for this site in your browser, then tap again.' : e.name === 'NotFoundError' ? 'No microphone found on this device.' : 'The recording didn’t work. Tap to try again.'; }
      };
      scrollTo(0, 0);
    }
    function keep(take, m) {
      const id = monday(), old = box().all()[id], has = old && !old.gone;
      root.innerHTML = `<section class="then">${Look.strip("post", null)}${bar}<h1>${m.secs} seconds.<br><span>Keep this one?</span></h1><button class="chip" id="hear" style="justify-self:start;align-self:flex-start">${ICON.play}Listen</button><p class="under" id="msg" aria-live="polite">${has ? 'It replaces the one from this week.' : ''}</p><div class="two"><button class="btn plain" id="again">Read again</button><button class="btn" id="yes">Keep it</button></div></section>`;
      if (url) URL.revokeObjectURL(url); url = take.url;
      $('#x').onclick = () => { Voice.quiet(); home(); }; $('#hear').onclick = () => Voice.play(url); $('#again').onclick = () => { Voice.quiet(); recorder(); };
      $('#yes').onclick = async () => {
        Voice.quiet(); $('#yes').disabled = $('#again').disabled = true; const s = await pack(take.blob); await Voice.keep('voice:' + id, s);
        const safe = await Voice.kept('voice:' + id), base = { secs: m.secs, stops: m.stops, gone: false };
        if (!safe) { $('#yes').disabled = $('#again').disabled = false; return void ($('#msg').textContent = 'There’s no room to save it on this phone. Free some space and try again.'); }
        box().set(id, base); navigator.vibrate?.(14);
        if (Voice.earReady() || await Voice.earKept()) { if ($('#msg')) $('#msg').textContent = 'Kept. Checking how much came through…'; try { const share = await check(take.samples, m), v = box().all()[id]; box().set(id, { ...v, share }); } catch {} }
        if (!gone) home('Kept.');
      };
    }
    home();
  }
  return { open, done: () => { const v = box().all()[monday()]; return !!v && !v.gone; }, count: () => all().length, measure, check };
})();
