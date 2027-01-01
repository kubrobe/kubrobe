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
  const TELL = 'korean-street:room:', more = {}; // more: step kinds the newer rooms bring along

  const { Mic } = Voice, words = async take => take.text ?? await Voice.hear(take.samples);
  // asks for the microphone on the way in. If the question is not answered, the same button goes on without it.
  function askMic(b, go) {
    let over = false; const end = () => { if (over || !b.isConnected) return; over = true; clearTimeout(t); go(); }; b.disabled = true; b.textContent = 'Asking for the microphone…';
    const t = setTimeout(() => { if (over || !b.isConnected) return; b.disabled = false; b.textContent = 'Go on without the microphone'; b.onclick = () => { Mic.self(); end(); }; }, 2500); Mic.ready().then(end);
  }
  // says why the microphone is missing and inside another app, gives the address to open in the normal browser
  function micNote(box, text, retry) {
    if (!box) return; const link = Mic.app ? location.origin + location.pathname : ''; box.innerHTML = `<span>${esc(text)}</span><div class="row">${link ? '<button class="more" data-copy>Copy the link for my browser</button>' : ''}${retry ? '<button class="more" data-re>Try the microphone</button>' : ''}</div>`;
    const c = box.querySelector('[data-copy]'); if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(link); c.textContent = 'Copied. Paste it in your browser.'; } catch { const i = document.createElement('input'); i.value = link; i.readOnly = true; i.className = 'copy'; i.setAttribute('aria-label', 'The address of this page'); c.replaceWith(i); i.focus(); i.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} i.insertAdjacentHTML('afterend', `<small>${ok ? 'Copied. Paste it in your browser.' : 'Copy this address and open it in your browser.'}</small>`); } };
    if (retry) box.querySelector('[data-re]').onclick = retry;
  }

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
    const score = (v, extra) => { st.res[st.at] = Math.max(st.res[st.at] ?? 0, v); save(); steps[st.at].on?.(v, extra); react(v >= 70); };
    const react = ok => { Look.mood(ok ? 'happy' : 'sad'); Sfx.play(ok ? 'right' : 'wrong', ok ? .5 : .8); };
    const shell = (screen, body) => {
      off?.(); off = null; busy = false;
      const sx = steps[st.at].k === 'end' ? { k: 'end', who: conf.endWho } : steps[st.at], [pl, wh] = Look.at(conf.id), who = sx.who && Face.WHO[sx.who] ? sx.who : sx.k === 'act' ? Look.named(sx.a[1]) || wh : conf.who || wh;
      root.innerHTML = `<section class="room" data-room="${esc(conf.id)}">${Look.strip(conf.place || pl, who)}<div class="bar"><button class="icon" id="x" aria-label="${esc(conf.back || 'Back to the street')}">${ICON.close}</button><div class="track" role="progressbar" aria-label="Drill progress" aria-valuemin="0" aria-valuemax="${steps.length - 1}" aria-valuenow="${st.at}"><i style="width:${100 * st.at / (steps.length - 1)}%"></i></div></div><div class="screen">${screen}</div><div class="body">${body}</div></section>`;
      $('#x').onclick = () => { Voice.quiet(); Voice.stopRecording(); conf.onClose(); };
      scrollTo(0, 0);
    };
    const on = (q, f) => { const e = $(q); if (e) e.onclick = f; };
    const lyric = (text, bad) => [...text].map((c, i) => `<span class="syl${bad?.has(i) ? ' miss' : ''}" data-i="${i}">${esc(c)}</span>`).join('');
    async function sing(text, rate) { // the line lights up as she says it
      const box = $('.line'); if (!box) return Voice.say(text, { rate });
      const syl = [...box.children]; box.classList.add('sing');
      const ok = await Voice.say(text, { rate, onTime: t => { const u = (t - .04) / .86, h = $('#tune .head'); if (h) h.style.left = 100 * Math.max(0, Math.min(1, (t - .03) / .92)) + '%'; syl.forEach((e, i) => e.classList.toggle('on', i / syl.length < u)); } });
      box.classList.remove('sing'); return ok;
    }

    const SHOW = {
      async intro(s) {
        shell(`${s.art || ''}<div class="${[...s.title].length > 6 ? 'line' : 'big'}">${esc(s.title)}</div>${s.sub ? `<div class="sec">${esc(s.sub)}</div>` : ''}`, `${s.text ? `<p class="say">${esc(s.text)}</p>` : ''}${s.say ? `<p class="say ko">${esc(s.say)}</p>` : ''}${s.rows ? sum(s.rows) : ''}${s.facts ? `<ul class="facts-list">${s.facts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${s.src ? `<p class="sec" style="font-size:13px">${esc(s.src)}</p>` : ''}` : ''}${s.steps ? `<ol class="steps">${s.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}<div class="sec" id="dl" style="font-size:14px">&nbsp;</div><button class="btn wide push" id="go">${esc(s.cta || 'Start')}</button>`);
        on('#go', next);
        if (!s.mic) return; Voice.warmEar(); if (Mic.app || Mic.off()) { st.told = true; return void micNote($('#dl'), Mic.app && !Mic.off() ? 'You opened this inside another app, which may not give the page a microphone. If it doesn’t, listen, speak and check yourself.' : Mic.words()); }
        if (!Voice.earReady() && !await Voice.earKept() && $('#dl')) { $('#dl').innerHTML = 'To hear you, a speech checker downloads once, about 80 MB. The page asks before it does.<button class="more" id="lite">Go without it and check myself</button>'; on('#lite', () => { Mic.self(); next(); }); }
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
          const grade = ok => { navigator.vibrate?.(ok ? 12 : [12, 60, 12]); st.res[st.at] = ok ? 100 : 0; Sfx.play(ok ? 'right' : 'flip', .45); const id = s.grade(ok); if (id && st.plan.filter(x => x === id).length < 3) { st.plan.push(id); steps.splice(-1, 0, conf.make([id]).steps.at(-1)); } next(); };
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
        shell(`<div class="line">${esc(s.title)}</div><div class="sec">${esc(s.setting)}</div><div class="cast" aria-live="off">${[...new Set(s.lines.map(l => l[1]))].map(n => `<span data-n="${esc(n)}">${esc(n)}</span>`).join('')}</div>`, `<p class="under" id="msg">Just listen. The words come later.</p><div class="row"><button class="chip" data-r=".8">${ICON.slow}Slower</button><button class="chip" data-r="1">${ICON.play}Play</button><button class="chip" data-r="1.25">${ICON.play}TV speed</button></div><button class="btn wide push" id="go" disabled>I’ve listened</button>`);
        let turnNo = 0;
        const playAll = async rate => {
          const my = ++turnNo, live = () => my === turnNo && $('.cast');
          for (const l of s.lines) {
            if (!live()) return;
            root.querySelectorAll('.cast span').forEach(e => e.classList.toggle('on', e.dataset.n === l[1]));
            if (!await Voice.say(l[2], { rate })) { if (live()) { $('#msg').textContent = 'Tap Play to hear the scene, or go on without it.'; $('#go').disabled = false; } return; }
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
      // a real situation: they talk, he has a goal and finds his own words
      act({ a }) {
        const [v, who, line, en, goal, need, model, modelEn, level] = a; let tries = 0, open = false;
        speak(`<div class="who ko">${esc(who)}</div><div class="line" id="theirs" hidden>${esc(line)}</div><div class="sec" id="theirs-en" hidden>${esc(en)}</div><div class="goal">${esc(goal)}</div>`, line, async take => {
          const heard = await words(take), fit = fits(heard, need); tries++;
          const said = `<p class="under">${take.text ? 'You wrote' : 'I heard'} ${heard ? `“<span class="ko">${esc(heard)}</span>”` : 'nothing clear'}</p>`;
          if (!fit) {
            if (tries < 2) { setTimeout(() => $('#mic') && Voice.say(TOWN.again[v][0]), 150); return { skip: true, html: `${said}<p class="under">${esc(who)}: “<span class="ko">${esc(TOWN.again[v][0])}</span>” Try it once more.</p>` }; }
            return { score: 40, html: `${said}<p class="say">That didn’t get across. Listen to this one and say it.</p>${modelCard(model, modelEn)}`, wire: wireModel };
          }
          const lv = levelNote(heard, level);
          return { score: (tries > 1 ? 75 : 100) - (lv ? 15 : 0), html: `${said}<p class="say">${lv ? esc(lv) : 'They understood you.'}</p>${modelCard(model, modelEn)}`, wire: wireModel };
        }, false, { act: true, model, modelEn, type: true, peek: () => { open = !open; ['#theirs', '#theirs-en'].forEach(q => { $(q).hidden = !open; }); $('#words').textContent = open ? 'Hide the words' : 'Show the words'; } });
        const wireModel = () => on('#model', () => Voice.say(model));
      },
      // one free sentence, no right answer
      free(s) {
        speak(`<div class="line">${esc(s.q)}</div><div class="sec">${esc(s.en)}</div>`, s.q, async take => {
          const heard = await words(take);
          if ([...heard].filter(isKo).length < 4) return { html: `<p class="under">I heard ${heard ? `“<span class="ko">${esc(heard)}</span>”` : 'nothing clear'}. Try one full sentence.</p>`, skip: true };
          return { score: 100, html: `<p class="say ko" style="text-align:center">“${esc(heard)}”</p>` };
        }, false, { free: true, type: true });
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
          st.res[st.at] = ok ? 100 : 0; save(); react(ok);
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
          const heard = await words(take), r = missed(s[0], heard);
          (DATA.deaf[s[0]] || TOWN.deaf[s[0]] || []).forEach(i => r.bad.delete(i));
          if (!r.bad.size) r.score = 100;
          if (r.score < 30) return { html: `<p class="under">I heard ${heard ? `“<span class="ko">${esc(heard)}</span>”` : 'nothing clear'}. Say the whole line once more.</p>`, skip: true };
          $('.line').innerHTML = lyric(s[0], r.bad); reveal();
          const text = r.bad.size ? `<span class="mono">${r.score}%</span> came through. The underlined parts didn’t.` : 'Every syllable came through.';
          return { score: r.score, wire: () => take.samples && tuneUp(s[0], take.samples), html: `<p class="under">${text}</p><div id="tune"></div>${r.bad.size ? `<p class="under">I heard “<span class="ko">${esc(heard || '…')}</span>”</p>` : ''}` };
        }, x.hide);
      },
      end() {
        const avg = (...k) => { const v = steps.map((x, i) => k.includes(x.k) ? st.res[i] : null).filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
        const count = (...k) => steps.filter((x, i) => k.includes(x.k) && st.res[i] != null).length;
        const tips = steps.map((x, i) => [x, st.res[i]]).filter(([x, r]) => r != null && r < 70 && ['ear', 'word', 'say', 'act'].includes(x.k)).map(([x]) => x.p ? x.p[0] : x.a ? x.a[6] : x.s[0]).filter((t, i, a) => a.indexOf(t) === i).slice(0, 3);
        const r = conf.end({ avg, count, steps, res: st.res, plan: st.plan, pc: v => v == null ? 'Skipped' : v + '%' });
        const more = conf.nextPlan?.(st.plan), rows = [...r.rows, ...(st.self ? [['Checked by', 'Your own ear']] : []), ...(tips.length ? [['Practise again', tips.join('\n'), 1]] : [])];
        shell(`${r.lit ? ICON.check : ''}<div class="line">${esc(r.ko)}</div><div class="sec">${esc(r.en)}</div>`, `${sum(rows)}<button class="btn wide push" id="go">${esc(conf.back || 'Back to the street')}</button>${conf.again === false ? '' : `<button class="btn plain wide" id="again">${esc(conf.again || 'Do it again')}</button>`}`);
        Look.mood(r.lit ? 'happy' : 'sad', false, 4000); if (r.lit) { conf.onDone(r.note); Sfx.play('win', .8); const sc = $('.screen'); Look.burst($('.room'), sc.offsetWidth / 2 + 16, sc.offsetTop + 60, 16, 130); if (r.rows.some(x => x[0] === 'Coins')) setTimeout(() => Sfx.play('coins', .7), 900); }
        try { localStorage.removeItem(KEY); } catch {}
        on('#go', conf.onClose); on('#again', () => { st = { day: Store.today(), at: 0, res: {} }; lay(more); st.at = more || steps[0].k !== 'intro' ? 0 : 1; save(); show(); });
      }
    };
    const sum = rows => `<dl class="sum">${rows.map(([a, b, ko]) => `<div><dt>${esc(a)}</dt><dd class="${ko ? 'ko' : 'mono'}">${esc(b).replace(/\n/g, '<br>').replace(/&#10;/g, '<br>')}</dd></div>`).join('')}</dl>`;
    // the learner's pitch and rhythm over the teacher's, once the words are checked
    async function tuneUp(text, samples) {
      const box = $('#tune'); if (!box || !Voice.has(text)) return;
      try { const t = await Voice.tune(text, samples); if (box.isConnected && t) box.innerHTML = tuneCard(t); } catch {}
    }
    const msgIn = t => { if ($('#msg')) $('#msg').textContent = t; };
    const reveal = () => { const l = $('.line[hidden]'); if (l) l.hidden = false; root.querySelectorAll('.row .chip[data-late]').forEach(e => { e.hidden = false; }); $('#peek')?.remove(); };
    // shared by single words and sentences: listen, record, check, compare
    function speak(screen, text, judge, hide, act) {
      shell(screen, `<div class="row">${act?.act ? '<button class="chip" id="words">Show the words</button>' : ''}${hide ? '<button class="chip" id="peek">Show the Korean</button>' : ''}<button class="chip" id="her" ${hide ? 'data-late hidden' : ''}>${ICON.play}Listen</button><button class="chip" id="slow" ${hide ? 'data-late hidden' : ''}>${ICON.slow}Slow</button><button class="chip" id="me" hidden>${ICON.play}You</button></div><div id="out" aria-live="polite" style="display:grid;gap:8px"></div><div class="push" style="display:grid;gap:10px"><div id="self" class="self" hidden></div><button class="mic" id="mic" aria-label="Record yourself">${ICON.mic}</button><p class="under" id="msg" aria-live="polite">${hide ? 'Say it in Korean from memory' : act?.act ? 'Answer in Korean' : 'Tap and say it'}</p><button class="btn plain wide" id="go">Skip</button></div>`);
      const mine = st.at, here = () => st.at === mine && $('#mic'), msg = t => { if (here()) $('#msg').textContent = t; };
      on('#her', () => sing(text)); on('#slow', () => sing(text, .7)); on('#go', () => { Voice.stopRecording(); next(); });
      on('#peek', () => { reveal(); sing(text); }); if (act?.act) on('#words', act.peek);
      if (!hide) sing(text).then(ok => { if (ok === false && act?.act) msg('Tap Listen to hear them, or show the words.'); });
      const alone = () => selfPanel({ here, msg, text, hide, act, judge });
      if (Mic.off()) alone();
      on('#mic', async () => {
        const mic = $('#mic');
        if (busy) return void Voice.stopRecording();
        if (!await Voice.agree()) { if (here()) { Mic.self(); alone(); } return; } if (!here()) return;
        busy = true;
        try {
          mic.classList.add('on'); mic.setAttribute('aria-label', 'Stop recording'); msg('Listening…'); navigator.vibrate?.(10);
          const take = await Voice.record(v => mic.style.setProperty('--lv', v));
          mic.classList.remove('on'); mic.setAttribute('aria-label', 'Record yourself');
          if (!here()) return;
          if (take.quiet) return void msg('I couldn’t hear you. Come closer and try again.');
          if (url) URL.revokeObjectURL(url); url = take.url;
          $('#me').hidden = false; on('#me', () => Voice.play(url));
          Mic.state() === 'on' && Voice.warmEar(); mic.disabled = true;
          off = Voice.earReady() ? null : Voice.watchEar(p => msg(p >= 0 && p < 1 ? `Getting the speech checker, ${Math.round(p * 100)}%` : 'Checking…'));
          if (!off) msg('Checking…');
          const r = await judge(take); off?.(); off = null;
          if (!here()) return;
          $('#out').innerHTML = r.html; r.wire?.();
          if (!r.skip) { score(r.score); $('#go').textContent = 'Next'; $('#go').classList.remove('plain'); }
          msg('Tap to try again');
        } catch (e) {
          off?.(); off = null; if (!here()) return; mic.classList.remove('on');
          if (Mic.off()) return alone();
          msg('The speech checker didn’t load. Tap to try again, or check yourself.'); if (!$('#solo')) { $('#msg').insertAdjacentHTML('afterend', '<button class="more" id="solo">Check myself</button>'); on('#solo', () => { $('#solo').remove(); Mic.self(); alone(); }); }
        } finally { busy = false; if ($('#mic')) $('#mic').disabled = false; }
      });
    }
    // the way on without a microphone: say it, hear how it should sound, and be honest about it
    function selfPanel({ here, msg, text, hide, act, judge }) {
      const box = $('#self'), mic = $('#mic'); if (!box) return; mic.hidden = true; box.hidden = false; const first = !st.told; st.told = true; st.self = true; save(); $('#solo')?.remove();
      const target = act?.model || text, start = () => {
        box.innerHTML = `${first ? '<div class="micnote" id="mn"></div>' : ''}<button class="btn wide" id="did">I said it out loud</button>${act?.type ? '<button class="btn plain wide" id="typ">Type it instead</button>' : ''}${first || Mic.app ? '' : '<button class="more" id="re">Use the microphone</button>'}`;
        if (first) micNote($('#mn'), Mic.words(), () => { Mic.reset(); again(); }); on('#re', () => { Mic.reset(); again(); });
        msg(hide ? 'Say it in Korean from memory' : act?.act ? 'Answer out loud in Korean' : act?.free ? 'Answer out loud in one full sentence' : 'Say it out loud'); on('#did', check); on('#typ', type);
      };
      const again = () => { box.hidden = true; mic.hidden = false; msg('Tap and say it'); mic.click(); };
      const close = (v, ok) => { score(v); $('#go').textContent = 'Next'; $('#go').classList.remove('plain'); box.innerHTML = '<button class="more" id="rep">Say it again</button>'; on('#rep', start); msg(ok ? 'Good. Go on when you’re ready.' : 'Listen once more, then say it again or go on.'); };
      function check() {
        if (act?.free) return close(100, true); reveal(); if (act?.model) { $('#out').innerHTML = modelCard(act.model, act.modelEn); on('#model', () => Voice.say(act.model)); Voice.say(act.model); } else sing(text);
        msg(act?.act ? 'Would they have understood you?' : 'Did yours sound the same?'); box.innerHTML = '<div class="two"><button class="btn plain" id="sno">Not yet</button><button class="btn" id="syes">Yes</button></div>'; on('#sno', () => close(50, false)); on('#syes', () => close(100, true));
      }
      function type() {
        box.innerHTML = '<div class="write"><input id="line" class="ko" lang="ko" aria-label="Your answer in Korean" placeholder="…" autocomplete="off"><button class="btn" id="chk">Check</button></div>'; const i = $('#line'); i.focus(); msg('Write your answer in Korean');
        const send = async () => { const v = i.value.trim().slice(0, 200); if (!v) return; const r = await judge({ text: v }); if (!here()) return; $('#out').innerHTML = r.html.replace('I heard', 'You wrote'); r.wire?.(); if (r.skip) return void i.select(); close(r.score, r.score >= 70); };
        on('#chk', send); i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) send(); };
      }
      start();
    }
    const tools = { shell, $, on, next, score, sum, msg: msgIn, root, conf, st: () => st, steps: () => steps, lyric, speak, drop: () => st.at };
    const show = () => { const s = steps[st.at]; Voice.warm(steps.slice(st.at, st.at + 4)); (SHOW[s.k] || more[s.k])(s, tools); };
    show();
  }
  // did the answer carry the meaning? One word of each group has to be there, give or take what the checker mishears.
  function has(heard, word) {
    const flat = s => korean(s).replace(/[^가-힣]/g, ''), h = flat(heard), w = flat(word); if (h.includes(w)) return true; if (w.length < 2) return false;
    const a = jamo(w), b = jamo(h), slack = Math.floor(a.length / 4); if (!slack) return false;
    let p = new Array(b.length + 1).fill(0); // the word may sit anywhere in the sentence
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
    return Math.min(...p) <= slack;
  }
  const fits = (heard, need) => [...heard].filter(isKo).length > 0 && need.every(g => g.some(w => has(heard, w)));
  function levelNote(heard, level) {
    const s = heard.replace(/[^가-힣]/g, ''), formal = /(니다|니까|시오)$/.test(s), polite = formal || /[요죠]$/.test(s) || /^(네|예)$/.test(s);
    if (level === 'formal' && !formal) return 'The meaning came through. I didn’t hear 니다 or 니까 at the end, and a professor expects it.';
    if (level === 'polite' && !polite) return 'The meaning came through. I didn’t hear 요 or 니다 at the end, and without it this is 반말.';
    if (level === 'casual' && polite) return 'The meaning came through, but I heard 요 or 니다 at the end. You two agreed on 반말.';
    return '';
  }
  const modelCard = (ko, en) => `<ul class="lines"><li><button id="model"><small>One natural way</small><b>${esc(ko)}</b><span>${esc(en)}</span></button></li></ul>`;

  // the two voices, drawn in the teacher's time, with one thing to change
  function tuneCard(t) {
    if (!t.ok) return '<p class="under">Your pitch was hard to read this time. Hold the phone closer, away from noise.</p>';
    const all = [...t.hers, ...t.mine].flat().map(q => q[1]).sort((a, b) => a - b), lo = all[Math.floor(all.length * .01)], hi = all[Math.floor(all.length * .99)], pad = Math.max(0, 8 - (hi - lo)) / 2;
    const W = 340, H = 92, y = v => (H - 5 - (Math.max(lo, Math.min(hi, v)) - lo + pad) / (hi - lo + 2 * pad) * (H - 10)).toFixed(1), x = u => (u * W).toFixed(1);
    const path = (runs, c) => runs.map(r => `<path class="${c}" d="M${r.map(([u, v]) => x(u) + ' ' + y(v)).join('L')}"/>`).join('');
    const secs = v => v.toFixed(1) + ' s', q = w => w ? `“<b class="ko">${esc(w.replace(/[.,!?]/g, ''))}</b>”` : '';
    const SAY = {
      stop: p => p.w ? `You stopped before ${q(p.w)}. Run the words together, like the teacher.` : 'You stopped in the middle of the sentence. Say it in one breath.',
      rise: () => 'The teacher goes up at the end and you stay level. Lift the last syllable so it sounds like a question.',
      fall: () => 'You went up at the end, like a question. Let the last syllable drop.',
      flat: p => `Your voice stays flatter than the teacher’s. Lift it on ${q(p.w)}.`,
      slow: p => `You took ${secs(p.me)}, the teacher ${secs(p.her)}. Say it again a little faster.`,
      fast: p => `You took ${secs(p.me)}, the teacher ${secs(p.her)}. Slow down and give each syllable its time.`
    };
    const tip = t.tips[0] ? SAY[t.tips[0].k](t.tips[0]) : t.same > .65 ? 'Your voice rises and falls where the teacher’s does.' : `The two lines part in places. Listen for where the teacher climbs, on ${q(t.high)}.`;
    return `<figure class="tune"><figcaption><span class="t">Teacher</span><span class="y">You</span></figcaption><div class="plot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Your pitch drawn over the teacher’s">${t.words.slice(1).map(([, u]) => `<path class="word" d="M${x(u)} 0V${H}"/>`).join('')}${path(t.hers, 't')}${path(t.mine, 'y')}</svg>${t.stops.map(u => `<i class="stop" style="left:${100 * u}%"></i>`).join('')}<i class="head"></i></div><div class="words ko">${t.words.map(([w, u], i) => `<span style="flex:${Math.max(.04, (t.words[i + 1]?.[1] ?? 1) - u).toFixed(3)}">${esc(w)}</span>`).join('')}</div><p class="say">${tip}</p></figure>`;
  }
  return { run, more, askMic, micNote, missed, near, fits, has, levelNote, tuneCard, esc, ICON, seedOf, turn, mix };
})();
