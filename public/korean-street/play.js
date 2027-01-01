// The games: dubbing a scene, the Friday tiger, listening through noise, a room to furnish, and words from photos.
const Coins = (() => { // earned by studying only, counted from what is already saved, so old days count too
  const PAY = { dub: 20, noise: 15, boss: 60 }, full = 50;
  const earned = () => {
    let n = 0;
    for (const d of Object.values(Store.days())) { let k = 0; for (const t of App.TASKS) if (d.tasks?.[t.k]?.on) { n += t.min; k++; } if (k === App.TASKS.filter(t => !t.shut).length) n += full; }
    for (const g in PAY) n += PAY[g] * Object.values(Store.box(g).all()).filter(v => v.won).length;
    return n;
  };
  const spent = () => Object.entries(Store.box('home').all()).reduce((a, [k, v]) => a + (v.own ? NEW.ROOM.find(r => r[0] === k)?.[3] || 0 : 0), 0);
  return { PAY, earned, have: () => Math.max(0, earned() - spent()) };
})();

const Play = (() => {
  const { Mic } = Voice, { esc, ICON, turn, mix, seedOf } = Room, day = () => Rooms.dayNo(Store.today()), wd = () => (new Date().getDay() + 6) % 7;
  const wait = ms => new Promise(r => setTimeout(r, ms)), buzz = v => navigator.vibrate?.(v);
  // one answer out loud, shared by the three games. Says what went wrong in words.
  const trouble = () => Mic.off() ? Mic.words() : 'The speech checker didn’t load. Check your connection and tap again.';
  const pay = (box, id, extra = {}) => { const o = Store.box(box).all()[id]; Store.box(box).set(id, { ...o, ...extra, won: true }); return o?.won ? 0 : Coins.PAY[box]; };

  // ---------- dubbing
  const takes = {}; // his voice for each line of the scene that is open
  const scene = id => NEW.DUB.find(d => d.id === id), mineOf = s => s.turns.map((t, i) => [t, i]).filter(([t]) => t[0] === 'you');
  const names = s => [...new Set(s.turns.map(t => t[0] === 'you' ? '나' : s.cast[t[0]]))];
  const castRow = s => `<div class="cast">${names(s).map(n => `<span data-n="${esc(n)}">${esc(n)}</span>`).join('')}</div>`;
  const light = (root, n) => root.querySelectorAll('.cast span').forEach(e => e.classList.toggle('on', e.dataset.n === n));
  async function roll(root, s, live, own) { // plays the whole scene, with his lines where there are any
    for (const [i, t] of s.turns.entries()) {
      if (!live()) return false; const n = t[0] === 'you' ? '나' : s.cast[t[0]]; light(root, n); Look.face(t[0] === 'you' ? 'me' : Look.named(n)); const sub = root.querySelector('#sub'); if (sub) sub.innerHTML = `<b class="ko">${esc(t[1])}</b><span>${esc(t[2])}</span>`;
      const ok = own && takes[i] ? await Voice.play(takes[i].url) : own && Mic.off() && t[0] === 'you' ? (root.querySelector('#sub')?.classList.add('yours'), await wait(1000 * await Voice.secs(t[1]).catch(() => 2.5) + 500), root.querySelector('#sub')?.classList.remove('yours'), true) : await Voice.say(t[1]); if (!ok) { light(root); return false; } await wait(220);
    }
    light(root); return true;
  }
  Room.more.dubwatch = ({ s }, { shell, $, on, next, root }) => {
    let my = 0; shell(`<div class="line">${esc(s.title)}</div><div class="sec">${esc(s.where)}</div>${castRow(s)}<div class="sub" id="sub"></div>`, `<p class="under" id="msg">You are <b class="ko">나</b>. Hear how it goes first.</p><div class="row"><button class="chip" id="play">${ICON.play}Play the scene</button></div><button class="btn wide push" id="go">Start dubbing</button>`);
    const go = async () => { const t = ++my; const ok = await roll(root, s, () => t === my && $('#sub')); if (!ok && t === my && $('#msg')) $('#msg').textContent = 'Tap Play to hear the scene.'; };
    on('#play', go); on('#go', () => { my++; next(); }); go();
  };
  Room.more.dubline = ({ s, i }, { shell, $, on, next, score, lyric, st, root }) => {
    const t = s.turns[i], before = s.turns[i - 1]; let busy = false; const at = st().at, here = () => st().at === at && $('#mic');
    shell(`${before ? `<div class="sec ko">${esc(s.cast[before[0]])}: ${esc(before[1])}</div>` : ''}<div class="line" id="l">${lyric(t[1])}</div><div class="sec">${esc(t[2])}</div><div class="how">${esc(t[3])}</div><div class="beat" aria-hidden="true"><i></i></div>`, `<div class="row"><button class="chip" id="her">${ICON.play}The actor</button><button class="chip" id="me" ${takes[i] ? '' : 'hidden'}>${ICON.play}You</button></div><div id="out" aria-live="polite"></div><div class="push" style="display:grid;gap:10px"><div id="self" class="self" hidden></div><button class="mic" id="mic" aria-label="Record your line">${ICON.mic}</button><p class="under" id="msg" aria-live="polite">Tap, hear the line before yours, then act</p><button class="btn ${takes[i] ? '' : 'plain '}wide" id="go">${takes[i] ? 'Next' : 'Skip'}</button></div>`);
    const msg = x => { if (here()) $('#msg').textContent = x; };
    on('#her', () => Voice.say(t[1])); on('#me', () => takes[i] && Voice.play(takes[i].url)); on('#go', () => { Voice.stopRecording(); next(); });
    // without a microphone: act on cue with the bar, hear the actor, and say honestly how it went
    const alone = () => {
      const box = $('#self'), mic = $('#mic'); if (!box) return; mic.hidden = true; box.hidden = false; const first = !st().told; st().told = st().self = true;
      box.innerHTML = `${first ? '<div class="micnote" id="mn"></div>' : ''}<button class="btn wide" id="cue">Act it out loud</button>${first || Mic.app ? '' : '<button class="more" id="re">Use the microphone</button>'}`; const again = () => { Mic.reset(); box.hidden = true; mic.hidden = false; mic.click(); };
      if (first) Room.micNote($('#mn'), Mic.words(), again); on('#re', again); msg(before ? 'You hear the line before yours, then it’s your turn' : 'Tap, then act while the bar runs');
      on('#cue', async () => { const b = $('#cue'); b.disabled = true; if (before) { msg(`${s.cast[before[0]]} is talking…`); Look.face(Look.named(s.cast[before[0]])); await Voice.say(before[1]); if (!here()) return; }
        const secs = await Voice.secs(t[1]).catch(() => 2.5); if (!here()) return; msg('Your line, now'); buzz(10); beat(secs + .5); await wait(1000 * (secs + .7)); if (!here()) return; msg('This is the actor'); await Voice.say(t[1]); if (!here()) return; msg('Did yours sound the same?');
        box.innerHTML = '<div class="two"><button class="btn plain" id="sno">Not yet</button><button class="btn" id="syes">Yes</button></div>'; const close = v => { score(v); if (v < 70) Rooms.Mist.add(t[1], { en: t[2], why: 'You said it wasn’t there yet.' }); $('#go').textContent = 'Next'; $('#go').classList.remove('plain'); box.innerHTML = '<button class="more" id="rep">Act it again</button>'; on('#rep', alone); msg(v > 70 ? 'That’s a take. Go on when you’re ready.' : 'Act it again, or go on.'); }; on('#sno', () => close(50)); on('#syes', () => close(100)); });
    };
    const beat = secs => { const bar = $('.beat i'); bar.style.transition = 'none'; bar.style.transform = 'scaleX(0)'; bar.offsetWidth; bar.style.transition = `transform ${secs}s linear`; bar.style.transform = 'scaleX(1)'; };
    if (Mic.off()) alone();
    on('#mic', async () => {
      if (busy) return void Voice.stopRecording(); if (!await Voice.agree()) { if (here()) { Mic.self(); alone(); } return; } if (!here()) return; busy = true; const mic = $('#mic'); if (!await Mic.ready()) { busy = false; if (here()) alone(); return; }
      try {
        if (before) { msg(`${s.cast[before[0]]} is talking…`); Look.face(Look.named(s.cast[before[0]])); await Voice.say(before[1]); if (!here()) return; }
        const secs = await Voice.secs(t[1]).catch(() => 2.5); mic.classList.add('on'); msg('Your line'); buzz(10); beat(secs + .5);
        const take = await Voice.record(v => mic.style.setProperty('--lv', v)); mic.classList.remove('on'); if (!here()) return;
        if (take.quiet) return void msg('I couldn’t hear you. Come closer and try again.');
        if (takes[i]) URL.revokeObjectURL(takes[i].url); takes[i] = take; $('#me').hidden = false; msg('Checking…'); mic.disabled = true;
        const heard = await Voice.hear(take.samples), r = Room.missed(t[1], heard); if (!here()) return; if (!r.bad.size) r.score = 100;
        $('#l').innerHTML = lyric(t[1], r.bad); const d = take.samples.length / 16000 - .9, off = d / secs;
        $('#out').innerHTML = `<p class="under">${r.score < 30 ? 'The words didn’t come through. Say the whole line once more.' : r.bad.size ? `<span class="mono">${r.score}%</span> came through.` : 'Every syllable came through.'} ${r.score >= 30 ? off > 1.5 ? 'You were slower than the actor.' : off < .6 ? 'You were faster than the actor.' : 'The timing fits.' : ''}</p>`;
        if (r.score >= 30) { score(r.score); if (r.score < 70) Rooms.Mist.add(t[1], { en: t[2], why: 'Some syllables didn’t come through.' }); $('#go').textContent = 'Next'; $('#go').classList.remove('plain'); } else { URL.revokeObjectURL(take.url); delete takes[i]; $('#me').hidden = true; }
        msg('Tap to act it again');
      } catch (e) { if (here()) { mic.classList.remove('on'); if (Mic.off()) alone(); else { msg(trouble(e)); if (!$('#solo')) { $('#msg').insertAdjacentHTML('afterend', '<button class="more" id="solo">Check myself</button>'); on('#solo', () => { $('#solo').remove(); Mic.self(); alone(); }); } } } } finally { busy = false; if ($('#mic')) $('#mic').disabled = false; }
    });
  };
  Room.more.dubshow = ({ s }, { shell, $, on, next, root }) => {
    let my = 0; const n = Object.keys(takes).length, own = Mic.off();
    shell(`<div class="line">${esc(s.title)}</div><div class="sec">${own ? 'Act your lines live' : n ? 'With your voice' : 'No lines recorded yet'}</div>${castRow(s)}<div class="sub" id="sub"></div>`, `<div class="row"><button class="chip" id="play">${ICON.play}${own ? 'Start the scene' : 'Play it again'}</button></div><p class="under" id="msg">${own ? 'The actors leave your lines empty. Fill them in out loud.' : n ? '' : 'Go back in and record at least one line.'}</p><button class="btn wide push" id="go">Finish</button>`);
    const go = async () => { const t = ++my; await roll(root, s, () => t === my && $('#sub'), true); }; on('#play', go); on('#go', () => { my++; next(); }); if (n && !own) go();
  };
  const dubToday = () => NEW.DUB[day() % NEW.DUB.length];
  const dub = (root, onClose) => { for (const k in takes) { URL.revokeObjectURL(takes[k].url); delete takes[k]; } Room.run(root, {
    id: 'dub', back: 'Back to the street',
    make: p => { p ||= { id: dubToday().id }; const s = scene(p.id), mine = mineOf(s); return { plan: p, steps: [{ k: 'intro', mic: true, more: true, title: '더빙실', sub: `${s.title}. ${s.where}.`, steps: ['Hear the scene once.', `Act ${mine.length} lines in your own voice.`, Mic.app || Mic.off() ? 'Play it again and act your lines live.' : 'Watch it back with you in it.'], cta: 'Step up to the mic' }, { k: 'dubwatch', s }, ...mine.map(([, i]) => ({ k: 'dubline', s, i })), { k: 'dubshow', s }] }; },
    end({ avg, count, pc, plan }) { const s = scene(plan.id), lit = count('dubline') >= 2, c = lit ? pay('dub', Store.today() + ':' + plan.id) : 0; return { lit, ko: lit ? '컷! 좋았어요' : '한 번 더 해 봐요', en: lit ? 'That’s a take.' : 'Record at least 2 lines to finish the scene.', rows: [['Scene', s.title], ['Lines', `${count('dubline')} of ${mineOf(s).length}`], ['Came through', pc(avg('dubline'))], ...(c ? [['Coins', '+' + c]] : [])], note: {} }; },
    onDone() { buzz(14); }, onClose, again: 'Another scene', nextPlan: p => ({ id: NEW.DUB[(NEW.DUB.findIndex(d => d.id === p.id) + 1) % NEW.DUB.length].id })
  }); };

  // ---------- the tiger comes down on Fridays
  const weekId = (d = new Date()) => Store.ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - wd())), beaten = () => !!Store.box('boss').all()[weekId()]?.won, bossDay = () => wd() === 4;
  function boss(root, onClose) {
    const $ = q => root.querySelector(q), real = bossDay() && !beaten(); let gone = false, hp = 100, hearts = 3, no = 0, busy = false, stopBar = () => {}; const log = [];
    const w = Math.floor(day() / 7), mine = Rooms.Mist.open().slice(0, 2).filter(([, m]) => m.en).map(([ko, m]) => ({ ask: `“${m.en}”`, sub: 'Say it in Korean', need: null, model: ko, mist: true })), qs = [...turn(NEW.BOSS, w * 5 % NEW.BOSS.length).slice(0, 10 - mine.length).map(q => ({ say: q[0], ask: q[0], sub: q[1], need: q[2], model: q[3] }))]; mine.forEach((m, i) => qs.splice(3 + i * 3, 0, m));
    const leave = () => { gone = true; stopBar(); Voice.quiet(); Voice.stopRecording(); onClose(); }, here = () => !gone && $('.boss');
    const line = t => { if ($('#tig')) $('#tig').textContent = t; };
    function door() {
      const left = (4 - wd() + 7) % 7; root.innerHTML = `<section class="boss room"><div class="bar"><button class="icon" id="x" aria-label="Back to the street">${ICON.close}</button></div>${Art.tiger()}<div class="body"><h1>${beaten() && bossDay() ? 'You beat him this week.' : bossDay() ? 'The tiger is here.' : `The tiger comes in ${left} day${left > 1 ? 's' : ''}.`}</h1><p class="say">${bossDay() ? 'Answer him out loud before the bar runs out. A fast answer hits harder.' : 'He comes down every Friday night. You can spar with him today, without coins.'}</p><ol class="steps"><li>He asks. You answer in Korean.</li><li>You have 3 hearts.</li>${mine.length ? '<li>Some questions come from your own mistakes.</li>' : ''}</ol><div class="sec" id="dl" style="font-size:14px">&nbsp;</div><button class="btn wide push" id="go">${real ? 'Face him' : 'Spar'}</button></div></section>`;
      $('#x').onclick = leave; $('#go').onclick = async () => { const on = () => { Voice.warmEar(); fight(); }; if (!await Voice.agree()) Mic.self(); if (!here()) return; Mic.state() === 'ask' ? Room.askMic($('#go'), on) : on(); }; Voice.warm([NEW.TIGER, qs]); scrollTo(0, 0);
      if (Mic.app || Mic.off()) Room.micNote($('#dl'), Mic.app && !Mic.off() ? 'You opened this inside another app, which may not give the page a microphone. If it doesn’t, you answer out loud and judge your own answers.' : Mic.words()); else (async () => { if (!Voice.earReady() && !await Voice.earKept() && $('#dl')) $('#dl').textContent = `The first time, a speech checker downloads, about 80 MB. The page asks before it does.`; })();
    }
    async function fight() {
      root.innerHTML = `<section class="boss room"><div class="bar"><button class="icon" id="x" aria-label="Leave">${ICON.close}</button><div class="track" role="progressbar" aria-label="The tiger’s strength" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i id="hp" style="width:100%"></i></div><span class="hearts" id="hearts" aria-label="3 hearts"></span></div>${Art.tiger()}<div class="body"><p class="say ko" id="tig" style="text-align:center"></p><div class="ask"><div class="line ko" id="q"></div><div class="sec" id="qs"></div></div><div class="beat" id="bar" aria-hidden="true"><i></i></div><div class="push" style="display:grid;gap:10px"><div id="self" class="self" hidden></div><button class="mic" id="mic" aria-label="Answer">${ICON.mic}</button><p class="under" id="msg" aria-live="polite"></p></div></div></section>`;
      $('#x').onclick = leave; draw(); scrollTo(0, 0); line(NEW.TIGER.start); await Voice.say(NEW.TIGER.start); if (here()) ask();
    }
    const draw = () => { $('#hp').style.width = hp + '%'; $('#hp').parentNode.setAttribute('aria-valuenow', hp); $('#hearts').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 20 18" class="${i < hearts ? '' : 'out'}" aria-hidden="true"><path d="M10 16C4 11.500 1.500 8.500 1.500 5.500a4 4 0 0 1 8.500-2 4 4 0 0 1 8.500 2c0 3-2.500 6-8.500 10.500z"/></svg>`).join(''); $('#hearts').setAttribute('aria-label', `${hearts} heart${hearts === 1 ? '' : 's'}`); };
    async function ask() {
      if (hp <= 0 || !hearts || no >= qs.length) return over();
      const q = qs[no++]; line(''); $('#q').textContent = q.ask; $('#qs').textContent = q.sub; $('#msg').textContent = ''; $('#mic').disabled = true; if (q.say) { await Voice.say(q.say); if (!here()) return; }
      const LIMIT = 9000, t0 = performance.now(), bar = $('#bar i'); let done = false; $('#mic').disabled = false; $('#msg').textContent = 'Tap and answer'; bar.style.transition = 'none'; bar.style.transform = 'scaleX(1)'; bar.offsetWidth; bar.style.transition = `transform ${LIMIT}ms linear`; bar.style.transform = 'scaleX(0)';
      const late = setTimeout(() => { if (!done && !busy) { done = true; miss(q, NEW.TIGER.late); } }, LIMIT); stopBar = () => { clearTimeout(late); const w = getComputedStyle(bar).transform; bar.style.transition = 'none'; bar.style.transform = w; };
      if (Mic.off()) { // his own ear is the judge
        const box = $('#self'); $('#mic').hidden = true; box.hidden = false; box.innerHTML = '<button class="btn wide" id="did">I answered out loud</button>'; $('#msg').textContent = 'Answer before the bar runs out';
        return void ($('#did').onclick = async () => { if (done) return; done = true; const fast = 1 - (performance.now() - t0) / LIMIT; stopBar(); box.innerHTML = '<div class="two"><button class="btn plain" id="sno">Not yet</button><button class="btn" id="syes">Yes</button></div>'; $('#msg').innerHTML = `Did you say this, or something like it? <b class="ko">${esc(q.model)}</b>`; let told = false;
          const close = ok => { if (told) return; told = true; box.innerHTML = ''; Voice.quiet(); log.push([q, ok ? q.model : '']); if (q.mist) Rooms.Mist.said(q.model, ok ? 100 : 0); ok ? hit(q, '', fast) : miss(q, NEW.TIGER.miss); }; $('#sno').onclick = () => close(false); $('#syes').onclick = () => close(true); Voice.say(q.model); });
      }
      $('#mic').onclick = async () => {
        if (done) return; if (busy) return void Voice.stopRecording(); busy = true; const fast = 1 - (performance.now() - t0) / LIMIT, mic = $('#mic'); stopBar(); mic.classList.add('on'); $('#msg').textContent = 'Listening…'; buzz(10);
        try {
          const take = await Voice.record(v => mic.style.setProperty('--lv', v), { max: 8000, wait: 4000 }); if (!here()) return; mic.classList.remove('on'); mic.disabled = true; done = true; $('#msg').textContent = 'Checking…';
          const heard = take.quiet ? '' : await Voice.hear(take.samples); if (!here()) return; busy = false; log.push([q, heard]);
          const ok = q.need ? Room.fits(heard, [q.need]) : Room.missed(q.model, heard).score >= 72; if (q.mist) Rooms.Mist.said(q.model, ok ? 100 : 0); ok ? hit(q, heard, fast) : miss(q, NEW.TIGER.miss, heard);
        } catch (e) { busy = false; done = true; if (here()) { mic.classList.remove('on'); if (Mic.off()) { no--; return ask(); } $('#msg').textContent = trouble(e); mic.disabled = false; mic.onclick = () => { no--; ask(); }; } }
      };
    }
    const shake = c => { const e = $('.tiger'); e.classList.remove('ouch', 'roar'); void e.getBoundingClientRect(); e.classList.add(c); };
    async function hit(q, heard, fast) { const d = Math.round(13 + 9 * Math.max(0, fast)); hp = Math.max(0, hp - d); shake('ouch'); Sfx.play('right', .5); buzz([20, 30, 40]); draw(); $('#msg').innerHTML = `${heard ? `“<span class="ko">${esc(heard)}</span>” hit` : 'A hit'} for <span class="mono">${d}</span>`; if (hp > 0) { line(NEW.TIGER.hit); await Voice.say(NEW.TIGER.hit); } await wait(350); if (here()) ask(); }
    async function miss(q, t, heard) { hearts--; shake('roar'); Sfx.play('wrong', .9); buzz([60, 40, 60]); draw(); line(t); $('#mic').disabled = true; $('#msg').innerHTML = `${heard ? `I heard “<span class="ko">${esc(heard)}</span>”. ` : ''}You could say <b class="ko">${esc(q.model)}</b>`; await Voice.say(t); if (here()) await Voice.say(q.model); await wait(500); if (here()) ask(); }
    async function over() {
      const won = hp <= 0, t = won ? NEW.TIGER.lose : NEW.TIGER.win, c = won && real ? pay('boss', weekId()) : 0, bad = log.filter(([q, h]) => q.need ? !Room.fits(h, [q.need]) : Room.missed(q.model, h).score < 72);
      root.innerHTML = `<section class="boss room"><div class="bar"><button class="icon" id="x" aria-label="Back to the street">${ICON.close}</button></div>${Art.tiger(won)}<div class="body"><div class="line ko" style="text-align:center">${esc(t)}</div><p class="under">${won ? 'You won.' : 'He won this time.'}${c ? ` <span class="mono">+${c}</span> coins.` : ''}</p>${bad.length ? `<h2>Answers to keep</h2><ul class="lines">${bad.slice(0, 4).map(([q]) => `<li><button data-t="${esc(q.model)}"><small>${esc(q.ask)}</small><b>${esc(q.model)}</b></button></li>`).join('')}</ul>` : ''}<button class="btn wide push" id="again">Fight again</button><button class="btn plain wide" id="go">Back to the street</button></div></section>`;
      $('#x').onclick = $('#go').onclick = leave; $('#again').onclick = () => { hp = 100; hearts = 3; no = 0; log.length = 0; fight(); }; root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => Voice.say(b.dataset.t)); if (won) { buzz([14, 60, 14, 60, 30]); Sfx.play('win', .8); } scrollTo(0, 0); Voice.say(t);
    }
    door();
  }

  // ---------- listening through noise: right answers turn the noise up, wrong ones turn it down
  const SPOT = { subway: ['지하철역', 'On the subway', 'speaker'], market: ['시장', 'At the market', ''], phone: ['전화', 'On the phone', 'phone'], cafe: ['카페', 'In a café', 'far'], bus: ['버스', 'On the bus', ''], street: ['길거리', 'On the street', ''], canteen: ['학생 식당', 'In the canteen', 'far'] };
  let loud = .5; const gain = () => .05 + loud * .42;
  Room.more.noisy = ({ n }, { shell, $, on, next, score, root, st }) => {
    const [where, , line, en, q, ...ans] = n, [ko, place, how] = SPOT[where], opts = mix(ans.map((t, i) => [t, !i]), seedOf(line + st().day)); let answered = false, set = null; const at = st().at, here = () => st().at === at && $('#hear');
    shell(`<div class="row"><button class="mic" id="hear" aria-label="Hear it again">${ICON.play}</button></div><div class="sec"><span class="ko">${ko}</span>, ${esc(place.toLowerCase())}</div><div class="hum" role="img" aria-label="Noise level ${Math.round(loud * 100)}%">${Array.from({ length: 12 }, (_, i) => `<i class="${i / 12 < loud ? 'on' : ''}"></i>`).join('')}</div>`, `<h2 style="margin:0">${esc(q)}</h2><div class="opts">${opts.map(([t], i) => `<button class="opt" data-i="${i}">${esc(t)}</button>`).join('')}</div><div id="out" aria-live="polite"></div><button class="btn wide push" id="go" disabled>Next</button>`);
    const play = async () => { if (!set) try { set = await Voice.place(where, gain()); } catch {} if (!here() || answered) return; const ok = await Voice.through(line, how); if (!ok && here() && !answered) $('#out').innerHTML = '<p class="under">Tap play to hear it.</p>'; };
    (async () => { if (here()) { await wait(700); if (here() && !answered) play(); } })();
    on('#hear', async () => { if (answered) return Voice.say(line); play(); });
    root.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      answered = true; const ok = opts[b.dataset.i][1]; score(ok ? 100 : 0); loud = Math.max(.15, Math.min(1, loud + (ok ? .14 : -.18))); set?.(.02); buzz(ok ? 12 : [12, 60, 12]);
      root.querySelectorAll('.opt').forEach(e => { e.disabled = true; if (opts[e.dataset.i][1]) e.classList.add('right'); }); if (!ok) b.classList.add('wrong');
      $('#out').innerHTML = `<ul class="lines"><li><button id="clear"><small>Without the noise</small><b>${esc(line)}</b><span>${esc(en)}</span></button></li></ul>`; on('#clear', () => Voice.say(line)); $('#go').disabled = false; Voice.hushBed(.8); Voice.say(line); set = null;
    });
    on('#go', next);
  };
  const noise = (root, onClose) => { loud = .5; Room.run(root, {
    id: 'noise', make: p => { p ||= { at: day() * 3 % NEW.NOISE.length }; return { plan: p, steps: [{ k: 'intro', more: true, title: '시끄러운 거리', sub: 'Korea is louder than a lesson.', steps: ['Hear 6 short lines in real places.', 'Answer one question about each.', 'Get it right and the next place is louder.'] }, ...turn(NEW.NOISE, p.at).slice(0, 6).map(n => ({ k: 'noisy', n }))] }; },
    end({ avg, count, pc }) { const lit = count('noisy') >= 5, c = lit ? pay('noise', Store.today()) : 0; return { lit, ko: lit ? '귀가 밝아졌어요' : '조금 더 들어 봐요', en: lit ? 'Your ears are sharper.' : 'Answer at least 5 to finish.', rows: [['Understood', pc(avg('noisy'))], ['Noise at the end', Math.round(loud * 100) + '%'], ...(c ? [['Coins', '+' + c]] : [])], note: {} }; },
    onDone() { buzz(14); }, onClose, again: 'More places', nextPlan: p => ({ at: (p.at + 6) % NEW.NOISE.length })
  }); };

  // ---------- his own room, furnished with coins
  function room(root, onClose) {
    const $ = q => root.querySelector(q), own = () => Store.box('home').all(); let sel = null, just = null;
    const leave = () => { Voice.quiet(); onClose(); };
    function draw() {
      const have = Coins.have(), it = sel && NEW.ROOM.find(r => r[0] === sel), mine = it && own()[sel]?.own;
      root.innerHTML = `<section class="mine-room"><header><button class="icon" id="x" aria-label="Back to the street">${ICON.close}</button><h1 class="ko">내 방</h1><span class="coins"><span class="mono">${have}</span> coins</span></header><div class="stage">${Art.room(id => own()[id]?.own, just)}</div><div class="shelf" role="list">${NEW.ROOM.filter(r => r[3] || own()[r[0]]?.own).map(([id, ko, en, c]) => `<button role="listitem" data-id="${id}" class="${own()[id]?.own ? 'own' : have < c ? 'dear' : ''}" aria-pressed="${sel === id}"><svg viewBox="0 0 60 60" aria-hidden="true">${Art.item(id)}</svg><b class="ko">${ko}</b><span class="mono">${own()[id]?.own ? 'Yours' : c}</span></button>`).join('')}</div><div class="panel glass" aria-live="polite"><div><h2>${it ? `<span class="ko">${it[1]}</span> ${it[2]}` : 'Your room'}</h2><p>${it ? mine ? 'Tap it in the room to hear its name.' : have >= it[3] ? `${it[3]} coins` : `${it[3] - have} more coins. Light a shop to earn them.` : 'Coins come from studying: one for each minute.'}</p></div>${it && !mine ? `<button class="btn" id="buy" ${have < it[3] ? 'disabled' : ''}>Get it</button>` : it ? `<button class="chip" id="hear" aria-label="Hear ${it[1]}">${ICON.play}</button>` : ''}</div></section>`;
      just = null; $('#x').onclick = leave; const shelf = $('.shelf'); shelf.scrollLeft = keep; shelf.onscroll = () => { keep = shelf.scrollLeft; };
      root.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { sel = b.dataset.id; draw(); hear(sel); }); if ($('#hear')) $('#hear').onclick = () => hear(sel);
      if ($('#buy')) $('#buy').onclick = () => { if (Coins.have() < it[3]) return; Store.box('home').set(sel, { own: true }); just = sel; buzz([12, 50, 20]); Sfx.play('coins', .7); Sfx.play('pop', .6); draw(); hear(sel); };
    }
    let keep = 0; const hear = id => { const r = NEW.ROOM.find(r => r[0] === id); Voice.say(r[4] || r[1]); };
    Voice.warm(NEW.ROOM); draw(); scrollTo(0, 0);
  }

  // ---------- photo to Korean. The maker's own version reads a real photo with an AI; here one example picture shows how it goes
  const SHOT = ['lamp', 'plant', 'kettle', 'rug', 'poster'];
  function photo(root, onClose) {
    const $ = q => root.querySelector(q), found = SHOT.map(id => NEW.ROOM.find(r => r[0] === id)).map(([id, ko, en, , ex]) => ({ id, ko, en, ex })), has = w => !!Store.box('photo').all()[w.ko];
    root.innerHTML = `<section class="then photo">${Look.strip("street", "sua")}<button class="icon" id="x" aria-label="Back to the street" style="margin-left:-11px">${ICON.close}</button><h1><span class="ko">사진관</span><br><span>A picture goes in, Korean words come out.</span></h1><div class="shot pic-room">${Art.room(id => SHOT.includes(id))}</div><p class="under" id="msg" aria-live="polite">Tap a word to hear it in a sentence</p><div id="out"></div><p class="sec" style="font-size:14px">In my own version I take a photo and an AI names what’s in it. Here you get one example picture, and no photo is asked for.</p><button class="btn plain wide" id="go">Back to the street</button></section>`;
    $('#out').innerHTML = `<ul class="lines">${found.map((w, i) => `<li class="found"><button data-i="${i}"><b>${esc(w.ko)}</b><span>${esc(w.en)}</span><small>${esc(w.ex)}</small></button><button class="btn small" data-k="${i}" ${has(w) ? 'disabled' : ''}>${has(w) ? 'Kept' : 'Keep'}</button></li>`).join('')}</ul>`;
    $('#x').onclick = $('#go').onclick = () => { Voice.quiet(); onClose(); };
    root.querySelectorAll('[data-i]').forEach(b => b.onclick = () => Voice.say(found[b.dataset.i].ex));
    root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const w = found[b.dataset.k]; Store.box('photo').set(w.ko, { en: w.en, ex: w.ex }); if (!Store.box('cards').all()[w.ko]) Store.box('cards').set(w.ko, { b: 0, due: day() + 1 }); buzz(12); b.disabled = true; b.textContent = 'Kept'; $('#msg').textContent = `${w.ko} comes back in the bookshop tomorrow.`; });
    scrollTo(0, 0);
  }

  // what the street shows for each of them
  const LIST = [
    { ko: '더빙실', en: 'Dubbing', cta: 'Go in', go: 'dub', line: () => dubToday().title, on: () => !Store.box('dub').all()[Store.today() + ':' + dubToday().id]?.won, open: dub },
    { ko: '호랑이', en: 'Friday boss', cta: 'Go up', go: 'boss', line: () => beaten() ? 'You beat him this week' : bossDay() ? 'He is waiting for you tonight' : 'Comes down on Friday', on: () => bossDay() && !beaten(), open: boss },
    { ko: '시끄러운 거리', en: 'Noisy listening', cta: 'Listen', go: 'noise', line: () => Store.box('noise').all()[Store.today()]?.won ? 'Done for today' : 'Six lines in loud places', on: () => !Store.box('noise').all()[Store.today()]?.won, open: noise },
    { ko: '사진관', en: 'Photo to Korean', cta: 'Open', go: 'photo', line: () => { const n = kn(); return n ? `${n} word${n > 1 ? 's' : ''} kept` : 'See how a photo becomes words'; }, on: () => false, open: photo },
    { ko: '내 방', en: 'My room', cta: 'Go up', go: 'room', line: () => `${Coins.have()} coins`, on: () => NEW.ROOM.some(r => r[3] && !Store.box('home').all()[r[0]]?.own && Coins.have() >= r[3]), open: room }], kn = () => Object.values(Store.box('photo').all()).filter(v => !v.gone).length;
  return { LIST, dub, boss, noise, room, photo };
})();
