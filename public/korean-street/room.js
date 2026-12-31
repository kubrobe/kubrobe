// The engine every shop shares: a room is a list of steps, one screen each, with the microphone check built in.
const Room = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const isKo = c => c >= '가' && c <= '힣';
  const jamo = s => [...s].filter(isKo).join('').normalize('NFD');
  const DIGITS = { 0: '영', 1: '일', 2: '이', 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구' };
  const korean = s => s.replace(/\d/g, d => DIGITS[d]);
  function dist(a, b) {
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
    return p[b.length];
  }
  const near = (a, b) => { const x = jamo(a), y = jamo(b); return x.length ? Math.max(0, 1 - dist(x, y) / Math.max(x.length, y.length)) : 0; };
  // lines up what was heard with the sentence; returns the syllables that did not come through
  function missed(target, heard) {
    const a = [...target].map((c, i) => [c, i]).filter(x => isKo(x[0])), b = [...korean(heard)].filter(isKo), n = a.length, m = b.length;
    const cost = (i, j) => a[i][0] === b[j] ? 0 : .5 + .5 * (1 - near(a[i][0], b[j]));
    const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i ? j ? 0 : i : j));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + cost(i - 1, j - 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
    const bad = new Set();
    for (let i = n, j = m; i > 0;) {
      if (j && Math.abs(D[i][j] - D[i - 1][j - 1] - cost(i - 1, j - 1)) < 1e-9) { if (cost(i - 1, j - 1)) bad.add(a[i - 1][1]); i--; j--; }
      else if (j && Math.abs(D[i][j] - D[i][j - 1] - 1) < 1e-9) j--;
      else { bad.add(a[i - 1][1]); i--; }
    }
    return { bad, score: Math.round(100 * near(target, korean(heard))) };
  }

  const ICON = {
    close: '<svg class="i" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 5l12 12M17 5L5 17"/></svg>',
    play: '<svg class="i" viewBox="0 0 22 22" aria-hidden="true"><path d="M7 4.5l10 6.5-10 6.5z"/></svg>',
    slow: '<svg class="i" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="7.5"/><path d="M11 6.5V11l3 2"/></svg>',
    mic: '<svg class="i" viewBox="0 0 32 32" aria-hidden="true"><rect x="11.5" y="4" width="9" height="15" rx="4.5"/><path d="M7 15a9 9 0 0 0 18 0M16 24v5M11.5 29h9"/></svg>',
    check: '<svg class="i check" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 21l8 8 16-18"/></svg>'
  };
  const seedOf = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const turn = (a, k) => a.map((x, i) => a[(i + k) % a.length]);
  const mix = (a, s) => a.map((x, i) => [((s + 3) * (i + 7) * 7919) % 104729, x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  const TELL = 'korean-street:room:';
  let agreed = false;

  // One room = a list of steps. conf: id, make(plan) -> {plan, steps}, end(tools) -> result, onDone(note), onClose, again, nextPlan(plan)
  function run(root, conf) {
    const KEY = TELL + conf.id;
    let st = { day: Store.today(), at: 0, res: {} }, off = null, busy = false, url = null;
    try { const old = JSON.parse(localStorage.getItem(KEY)); if (old?.day === st.day) st = old; } catch {}
    let steps;
    const lay = plan => { const m = conf.make(plan); st.plan = m.plan; steps = [...m.steps, { k: 'end' }]; };
    lay(st.plan); if (st.at >= steps.length - 1) { st = { day: Store.today(), at: 0, res: {} }; lay(); }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
    const $ = q => root.querySelector(q);
    const next = () => { Voice.quiet(); const s = steps[st.at], r = st.res[st.at]; if (r != null) s.after?.(r); st.at++; save(); show(); };
    const score = (v, extra) => { st.res[st.at] = Math.max(st.res[st.at] ?? 0, v); save(); steps[st.at].on?.(v, extra); };
    const shell = (screen, body) => {
      off?.(); off = null; busy = false;
      root.innerHTML = `<section class="room"><div class="bar"><button class="icon" id="x" aria-label="Back to the street">${ICON.close}</button><div class="track" role="progressbar" aria-label="Drill progress" aria-valuemin="0" aria-valuemax="${steps.length - 1}" aria-valuenow="${st.at}"><i style="width:${100 * st.at / (steps.length - 1)}%"></i></div></div><div class="screen">${screen}</div><div class="body">${body}</div></section>`;
      $('#x').onclick = () => { Voice.quiet(); Voice.stopRecording(); conf.onClose(); };
      scrollTo(0, 0);
    };
    const on = (q, f) => { const e = $(q); if (e) e.onclick = f; };
    const lyric = (text, bad) => [...text].map((c, i) => `<span class="syl${bad?.has(i) ? ' miss' : ''}" data-i="${i}">${esc(c)}</span>`).join('');
    async function sing(text, rate) { // the line lights up as she says it
      const box = $('.line'); if (!box) return Voice.say(text, { rate });
      const syl = [...box.children]; box.classList.add('sing');
      const ok = await Voice.say(text, { rate, onTime: t => { const u = (t - .04) / .86; syl.forEach((e, i) => e.classList.toggle('on', i / syl.length < u)); } });
      box.classList.remove('sing'); return ok;
    }

    const SHOW = {
      async intro(s) {
        shell(`${s.art || ''}<div class="${[...s.title].length > 6 ? 'line' : 'big'}">${esc(s.title)}</div>${s.sub ? `<div class="sec">${esc(s.sub)}</div>` : ''}`, `${s.say ? `<p class="say ko">${esc(s.say)}</p>` : ''}${s.rows ? sum(s.rows) : ''}${s.steps ? `<ol class="steps">${s.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}<p class="sec" id="dl" style="font-size:14px">&nbsp;</p><button class="btn wide push" id="go">${esc(s.cta || 'Start')}</button>`);
        on('#go', () => { next(); });
        if (s.mic && !Voice.earReady() && !await Voice.earKept() && $('#dl')) $('#dl').textContent = `When you use the microphone, a speech checker downloads once, about 80 MB. Wi-Fi is best. Your voice stays on this device.`;
      },
      // a review card: say it, turn it, be honest
      card(s) {
        const c = s.c, front = s.flip ? c.en : c.ko, say = c.read || c.ko;
        shell(`<div class="${s.flip ? 'line en' : 'line'}">${esc(front)}</div><div id="back" hidden><div class="${s.flip ? 'line' : 'line en'}">${esc(s.flip ? c.ko : c.en)}</div>${c.ex ? `<div class="sec ko" style="margin-top:8px">${esc(c.ex)}</div>` : ''}</div>`, `<div class="row"><button class="chip" id="her" ${s.flip ? 'hidden' : ''}>${ICON.play}Listen</button></div><p class="under">${s.flip ? 'Say it in Korean, then turn the card.' : 'Read it out loud and say what it means.'}</p><div class="push" id="act"><button class="btn wide" id="turn">Turn the card</button></div>`);
        on('#her', () => Voice.say(say));
        if (!s.flip) Voice.say(say);
        on('#turn', () => {
          $('#back').hidden = false; $('#her').hidden = false; root.querySelector('.body .under').textContent = 'Did you know it?'; if (s.flip) Voice.say(say);
          $('#act').innerHTML = '<div class="two"><button class="btn plain" id="no">Not yet</button><button class="btn" id="yes">I knew it</button></div>';
          const grade = ok => { navigator.vibrate?.(ok ? 12 : [12, 60, 12]); st.res[st.at] = ok ? 100 : 0; const id = s.grade(ok); if (id && st.plan.filter(x => x === id).length < 3) { st.plan.push(id); steps.splice(-1, 0, conf.make([id]).steps.at(-1)); } next(); };
          on('#no', () => grade(false)); on('#yes', () => grade(true)); $('#yes').focus({ preventScroll: true });
        });
      },
      // one question, three or four answers, and the reason
      pick(s) {
        const opts = mix(s.options.map((t, i) => [t, i === 0]), seedOf(s.q + st.day));
        shell(s.hear ? `<div class="row"><button class="mic" id="hear" aria-label="Play it again">${ICON.play}</button></div><div class="sec">${esc(s.q)}</div>` : `<div class="line" style="font-size:24px">${esc(s.q)}</div>${s.en ? `<div class="sec">${esc(s.en)}</div>` : ''}`, `<div class="opts">${opts.map(([t], i) => `<button class="opt${s.ko ? ' ko' : ''}" data-i="${i}">${esc(t)}</button>`).join('')}</div><p class="say" id="msg" aria-live="polite"></p><button class="btn wide push" id="go" disabled>Next</button>`);
        if (s.hear) { on('#hear', () => Voice.say(s.hear)); Voice.say(s.hear); }
        root.querySelectorAll('.opt').forEach(b => b.onclick = () => {
          const ok = opts[b.dataset.i][1]; score(ok ? 100 : 0);
          root.querySelectorAll('.opt').forEach(e => { e.disabled = true; if (opts[e.dataset.i][1]) e.classList.add('right'); }); if (!ok) b.classList.add('wrong');
          $('#msg').textContent = (ok ? 'Right. ' : 'Not this one. ') + (s.why || ''); $('#go').disabled = false; navigator.vibrate?.(ok ? 12 : [12, 60, 12]);
          if (s.sayAfter) Voice.say(s.sayAfter);
        });
        on('#go', next);
      },
      // the café: hear the whole scene before seeing a word of it
      scene({ s }) {
        shell(`<div class="art" id="art"></div><div class="line">${esc(s.title)}</div><div class="sec">${esc(s.setting)}</div><div class="cast" aria-live="off">${[...new Set(s.lines.map(l => l[1]))].map(n => `<span data-n="${esc(n)}">${esc(n)}</span>`).join('')}</div>`, `<p class="under" id="msg">Just listen. The words come later.</p><div class="row"><button class="chip" data-r=".8">${ICON.slow}Slower</button><button class="chip" data-r="1">${ICON.play}Play</button><button class="chip" data-r="1.25">${ICON.play}TV speed</button></div><button class="btn wide push" id="go" disabled>I’ve listened</button>`);
        fetch('window.svg').then(r => r.text()).then(t => { if ($('#art')) $('#art').innerHTML = t; }).catch(() => {});
        let turnNo = 0;
        const playAll = async rate => {
          const my = ++turnNo, live = () => my === turnNo && $('.cast');
          for (const l of s.lines) {
            if (!live()) return;
            root.querySelectorAll('.cast span').forEach(e => e.classList.toggle('on', e.dataset.n === l[1]));
            if (!await Voice.say(l[2], { rate })) { if (live()) $('#msg').textContent = 'Tap Play to hear the scene.'; break; }
            await new Promise(r => setTimeout(r, 260 / rate));
          }
          if (live()) { root.querySelectorAll('.cast span').forEach(e => e.classList.remove('on')); $('#go').disabled = false; $('#msg').textContent = 'Play it again, or go on to the questions.'; }
        };
        root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => playAll(+b.dataset.r));
        on('#go', () => { turnNo++; next(); });
      },
      script({ s }) {
        shell(`<div class="line" style="font-size:22px">${esc(s.title)}</div><div class="sec">${esc(s.en)}</div>`, `<ul class="lines">${s.lines.map((l, i) => `<li><button data-i="${i}"><small>${esc(l[1])}</small><b>${esc(l[2])}</b><span>${esc(l[3])}</span></button></li>`).join('')}</ul><h2>Fast sounds</h2>${sum(s.fast.map(f => [f[2], `${f[0]} [${f[1]}]`, 1]))}<button class="btn wide" id="go">Shadow the actors</button>`);
        root.querySelectorAll('.lines button').forEach(b => b.onclick = () => Voice.say(s.lines[b.dataset.i][2]));
        on('#go', next);
      },
      // one free sentence, no right answer
      free(s) {
        speak(`<div class="line">${esc(s.q)}</div><div class="sec">${esc(s.en)}</div>`, s.q, async take => {
          const heard = await Voice.hear(take.samples);
          if ([...heard].filter(isKo).length < 4) return { html: `<p class="under">I heard ${heard ? `“<span class="ko">${esc(heard)}</span>”` : 'nothing clear'}. Try one full sentence.</p>`, skip: true };
          return { score: 100, html: `<p class="say ko" style="text-align:center">“${esc(heard)}”</p>` };
        });
      },
      ear({ p }) {
        const pair = [...p].sort();
        shell(`<div class="row"><button class="mic" id="hear" aria-label="Play the word again">${ICON.play}</button></div><div class="sec">Which word is this?</div>`, `<div class="two">${pair.map((w, i) => `<button class="pick" data-i="${i}">${esc(w)}</button>`).join('')}</div><p class="under" id="msg" aria-live="polite"></p><button class="btn wide push" id="go" disabled>Next</button>`);
        on('#hear', () => Voice.say(p[0]));
        Voice.say(p[0]).then(ok => { if (!ok && $('#msg')) $('#msg').textContent = 'Tap play to hear it.'; });
        let answered = false;
        root.querySelectorAll('.pick').forEach(b => b.onclick = () => {
          const w = pair[b.dataset.i];
          if (answered) return void Voice.say(w);
          answered = true; const ok = w === p[0];
          st.res[st.at] = ok ? 100 : 0; save();
          b.classList.add(ok ? 'right' : 'wrong');
          root.querySelectorAll('.pick').forEach(e => { if (pair[e.dataset.i] === p[0]) e.classList.add('right'); e.insertAdjacentHTML('beforeend', '<small>Play</small>'); });
          $('#msg').textContent = ok ? 'Right.' : `It was ${p[0]}. Play both and compare.`;
          $('#go').disabled = false; navigator.vibrate?.(ok ? 12 : [12, 60, 12]);
        });
        on('#go', next);
      },
      word({ p }) {
        speak(`<div class="big">${esc(p[0])}</div><div class="sec">Make it clearly different from <span class="ko">${esc(p[1])}</span></div>`, p[0], async take => {
          const r = await Voice.compare(take.samples, p), heard = korean(r.heard);
          if (Math.max(near(p[0], heard), near(p[1], heard)) < .34) return { html: `<p class="under">I heard ${heard ? `“<span class="ko">${esc(heard)}</span>”` : 'nothing clear'}. Say just the one word, close to the phone.</p>`, skip: true };
          const s = Math.round(100 * r.share[0]);
          const line = s >= 70 ? `Clear. That was ${p[0]}.` : s >= 40 ? `In between. Push it further from ${p[1]}.` : `That sounded like ${p[1]}. Listen again, then copy her.`;
          return { score: s, html: `<div class="duel"><span>${esc(p[1])}</span><div class="track" role="img" aria-label="${s}% ${esc(p[0])}"><i style="width:${s}%"></i></div><span>${esc(p[0])}</span></div><p class="under">${esc(line)}</p>` };
        });
      },
      say(x) {
        const s = x.s, top = x.before ? `<div class="sec">Before: <span class="ko was">${esc(x.before)}</span></div>` : '';
        speak(`${top}<div class="line" ${x.hide ? 'hidden' : ''}>${lyric(s[0])}</div><div class="${x.hide ? 'line en' : 'sec'}">${esc(s[1] || '')}</div>${x.why ? `<div class="sec">${esc(x.why)}</div>` : ''}`, s[0], async take => {
          const heard = await Voice.hear(take.samples), r = missed(s[0], heard);
          (DATA.deaf[s[0]] || []).forEach(i => r.bad.delete(i));
          if (!r.bad.size) r.score = 100;
          if (r.score < 30) return { html: `<p class="under">I heard ${heard ? `“<span class="ko">${esc(heard)}</span>”` : 'nothing clear'}. Say the whole line once more.</p>`, skip: true };
          $('.line').innerHTML = lyric(s[0], r.bad); reveal();
          const text = r.bad.size ? `<span class="mono">${r.score}%</span> came through. The underlined parts didn’t.` : 'Every syllable came through.';
          return { score: r.score, html: `<p class="under">${text}</p>${r.bad.size ? `<p class="under">I heard “<span class="ko">${esc(heard || '…')}</span>”</p>` : ''}` };
        }, x.hide);
      },
      end() {
        const avg = (...k) => { const v = steps.map((x, i) => k.includes(x.k) ? st.res[i] : null).filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
        const count = (...k) => steps.filter((x, i) => k.includes(x.k) && st.res[i] != null).length;
        const tips = steps.map((x, i) => [x, st.res[i]]).filter(([x, r]) => r != null && r < 70 && ['ear', 'word', 'say'].includes(x.k)).map(([x]) => x.p ? x.p[0] : x.s[0]).filter((t, i, a) => a.indexOf(t) === i).slice(0, 3);
        const r = conf.end({ avg, count, steps, res: st.res, plan: st.plan, pc: v => v == null ? 'Skipped' : v + '%' });
        const more = conf.nextPlan?.(st.plan), rows = [...r.rows, ...(tips.length ? [['Practise again', tips.join('\n'), 1]] : [])];
        shell(`${r.lit ? ICON.check : ''}<div class="line">${esc(r.ko)}</div><div class="sec">${esc(r.en)}</div>`, `${sum(rows)}<button class="btn wide push" id="go">Back to the street</button>${conf.again === false ? '' : `<button class="btn plain wide" id="again">${esc(conf.again || 'Do it again')}</button>`}`);
        if (r.lit) conf.onDone(r.note);
        try { localStorage.removeItem(KEY); } catch {}
        on('#go', conf.onClose); on('#again', () => { st = { day: Store.today(), at: 0, res: {} }; lay(more); st.at = more || steps[0].k !== 'intro' ? 0 : 1; save(); show(); });
      }
    };
    const sum = rows => `<dl class="sum">${rows.map(([a, b, ko]) => `<div><dt>${esc(a)}</dt><dd class="${ko ? 'ko' : 'mono'}">${esc(b).replace(/\n/g, '<br>').replace(/&#10;/g, '<br>')}</dd></div>`).join('')}</dl>`;
    const msgIn = t => { if ($('#msg')) $('#msg').textContent = t; };
    const reveal = () => { const l = $('.line[hidden]'); if (l) l.hidden = false; root.querySelectorAll('.row .chip[data-late]').forEach(e => { e.hidden = false; }); $('#peek')?.remove(); };
    // shared by single words and sentences: listen, record, check, compare
    function speak(screen, text, judge, hide) {
      shell(screen, `<div class="row">${hide ? '<button class="chip" id="peek">Show the Korean</button>' : ''}<button class="chip" id="her" ${hide ? 'data-late hidden' : ''}>${ICON.play}Listen</button><button class="chip" id="slow" ${hide ? 'data-late hidden' : ''}>${ICON.slow}Slow</button><button class="chip" id="me" hidden>${ICON.play}You</button></div><div id="out" aria-live="polite" style="display:grid;gap:8px"></div><div class="push" style="display:grid;gap:10px"><button class="mic" id="mic" aria-label="Record yourself">${ICON.mic}</button><p class="under" id="msg" aria-live="polite">${hide ? 'Say it in Korean from memory' : 'Tap and say it'}</p><button class="btn wide" id="go">Skip</button></div>`);
      const mine = st.at, here = () => st.at === mine && $('#mic'), msg = t => { if (here()) $('#msg').textContent = t; };
      on('#her', () => sing(text)); on('#slow', () => sing(text, .7)); on('#go', () => { Voice.stopRecording(); next(); });
      on('#peek', () => { reveal(); sing(text); });
      if (!hide) sing(text);
      on('#mic', async () => {
        const mic = $('#mic');
        if (busy) return void Voice.stopRecording();
        if (!agreed && !Voice.earReady() && !await Voice.earKept()) { // 80 MB is the visitor's choice
          if (!here()) return;
          $('#out').innerHTML = '<p class="under">Checking your voice needs a one-time download of about 80 MB. Wi-Fi is best. Your voice stays on this device.</p><button class="btn wide" id="yes">Download and speak</button>';
          msg(''); $('#yes').focus({ preventScroll: true });
          return void on('#yes', () => { agreed = true; $('#out').innerHTML = ''; Voice.loadEar().catch(() => {}); mic.click(); });
        }
        busy = true;
        try {
          mic.classList.add('on'); mic.setAttribute('aria-label', 'Stop recording'); msg('Listening…'); navigator.vibrate?.(10);
          const take = await Voice.record(v => mic.style.setProperty('--lv', v));
          mic.classList.remove('on'); mic.setAttribute('aria-label', 'Record yourself');
          if (!here()) return;
          if (take.quiet) return void msg('I couldn’t hear you. Come closer and try again.');
          if (url) URL.revokeObjectURL(url); url = take.url;
          $('#me').hidden = false; on('#me', () => Voice.play(url));
          mic.disabled = true;
          off = Voice.earReady() ? null : Voice.watchEar(p => msg(p >= 0 && p < 1 ? `Getting the speech checker, ${Math.round(p * 100)}%` : 'Checking…'));
          if (!off) msg('Checking…');
          const r = await judge(take); off?.(); off = null;
          if (!here()) return;
          $('#out').innerHTML = r.html; r.wire?.();
          if (!r.skip) { score(r.score); $('#go').textContent = 'Next'; }
          msg('Tap to try again');
        } catch (e) {
          off?.(); off = null; if (!here()) return; mic.classList.remove('on');
          if (e.name === 'NotAllowedError' || e.name === 'SecurityError') { $('#out').innerHTML = '<p class="under">The microphone is blocked here. Allow it for this site in your browser, or open the page in Chrome.</p>'; msg(''); }
          else if (e.name === 'NotFoundError') msg('No microphone found on this device.');
          else msg('The speech checker didn’t load. Check your connection and tap again.');
        } finally { busy = false; if ($('#mic')) $('#mic').disabled = false; }
      });
    }
    const show = () => { const s = steps[st.at]; SHOW[s.k](s); };
    show();
  }
  return { run, missed, near, esc, ICON, seedOf, turn, mix };
})();
