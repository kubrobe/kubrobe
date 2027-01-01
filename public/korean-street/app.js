// The street (home) and the way into each shop.
const App = { TASKS: [] };
{
  const app = document.getElementById('app');
  const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'], GOAL = 3, ALL = 6; // shops that make a day count; the tent bar is only shown
  const plan = () => Rooms.plan();
  const weekNo = () => Math.min(8, Math.floor((Rooms.dayNo(Store.today()) - Rooms.dayNo(Store.start)) / 7) + 1);
  // back to the project page, in the language the visitor came from
  const HOME = (() => { let l = ''; try { const r = document.referrer && new URL(document.referrer), k = 'korean-street:lang'; if (r && r.origin === location.origin) sessionStorage.setItem(k, /^\/(ko|uz)\//.exec(r.pathname)?.[0].slice(0, 3) || ''); l = sessionStorage.getItem(k) || ''; } catch {} return `${l}/work/korean-street/`; })();
  const TASKS = App.TASKS = [
    { k: 'review', ko: '복습', en: 'Review', min: 15, go: 'review', line: () => { const n = Rooms.cardsDue().length; return n ? `${n} card${n > 1 ? 's' : ''} came back today` : '10 cards, before anything new'; } },
    { k: 'pron', ko: '발음', en: 'Pronunciation', min: 25, go: 'pronunciation', line: p => `Today’s sound: ${p.sound.name}` },
    { k: 'listen', ko: '듣기', en: 'Listening', min: 35, go: 'cafe', line: p => `Drama scene: ${DATA.scenes[p.n % DATA.scenes.length].title}` },
    { k: 'new', ko: '새 표현', en: 'New phrases', min: 20, go: 'phrases', line: () => { const x = Rooms.phrases(); return `${x[0][0]} and ${x.length - 1} more`; } },
    { k: 'fix', ko: '실수', en: 'Fix mistakes', min: 30, go: 'fix', line: () => { const n = Rooms.Mist.open().length; return n ? `${n} of yours to mend` : 'The mistakes learners make most'; } },
    { k: 'role', ko: '롤플레이', en: 'Role-play', min: 45, go: 'tent', line: () => 'Closed here. Have a look inside', shut: true },
    { k: 'close', ko: '마무리', en: 'Close the day', min: 10, go: 'close', line: () => 'Score today, plan tomorrow' }];
  const total = TASKS.reduce((a, t) => a + (t.shut ? 0 : t.min), 0), minutes = k => TASKS.reduce((a, t) => a + (Store.isDone(t.k, k) ? t.min : 0), 0);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const CHECK = '<svg class="i" viewBox="0 0 13 13" role="img" aria-label="Done" ><path d="M2 7l3.5 3.5L11 3"/></svg>';
  // the foot of the hill: things to do at any time, outside the daily plan
  const FOOT = [
    { ko: '수원 버스', en: 'Bus to Suwon', cta: 'Get on', go: 'suwon', line: () => { const n = Suwon.next(), left = Suwon.places.filter(s => !Suwon.lit(s.id)).length; return n < 0 ? 'All five stops are lit' : left === 5 ? 'Five situations to talk through' : `${5 - left} of 5 lit, next is ${Suwon.places[n].en}`; }, on: () => Suwon.next() >= 0 },
    { ko: '전화', en: 'Phone', cta: 'Pick up', go: 'phone', line: () => { const c = Call.today(); return c ? `You talked today, ${c.score}/10` : `${Call.caller().en} is calling`; }, on: () => !Call.today() },
    { ko: () => Neighbor.today()[1], en: '', cta: 'Answer', go: 'hello', line: () => Neighbor.today()[2], play: () => Voice.say(Neighbor.today()[2]), on: () => false },
    { ko: '우체통', en: 'Then and now', cta: 'Open', go: 'then', line: () => Then.done() ? `This week is recorded` : Then.count() ? 'This week’s recording is waiting' : 'Record a few lines for later', on: () => !Then.done() }];
  const name = x => typeof x.ko === 'function' ? x.ko() : x.ko;
  let sel = null, was = null;

  function street() {
    const p = plan(), done = TASKS.map(t => Store.isDone(t.k)), n = done.filter(Boolean).length, next = done.findIndex((d, i) => !d && !TASKS[i].shut);
    if (sel == null) sel = Math.max(0, next);
    const head = n === ALL ? ['Every open shop is lit.', '오늘도 수고했어요.'] : n ? [`${NUM[n]} shop${n > 1 ? 's are' : ' is'} lit.`, `${NUM[ALL - n]} to go.`] : ['No shops are lit yet.', 'Light the first one.'];
    // the week is a climb: Monday at the bottom, Sunday on the hill
    const now = new Date(), wd = (now.getDay() + 6) % 7, days = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - wd + i));
    const at = i => [6 + i * 14.67, 74 - i * 9 - (i % 2 ? 4 : 0)];
    const week = `<div class="week"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 84 ${days.map((_, i) => 'L' + at(i).join(' ')).join(' ')} L100 12"/><path class="lit-path" d="M0 84 ${days.slice(0, wd + 1).map((_, i) => 'L' + at(i).join(' ')).join(' ')}"/></svg><ul>${days.map((d, i) => { const m = minutes(Store.ymd(d)), [x, y] = at(i); return `<li class="${i === wd ? 'now' : i > wd ? 'later' : ''}" style="left:${x}%;top:${y}%" aria-label="${d.toLocaleDateString('en', { weekday: 'long' })}: ${i > wd ? 'still to come' : m + ' minutes'}"><span class="lamp"><i style="height:${100 * m / total}%"></i></span><span class="ko">${'월화수목금토일'[i]}</span></li>`; }).join('')}</ul></div>`;
    let run = 0; for (let i = 1; Store.count(Store.ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))) >= GOAL; i++) run++;
    const need = GOAL - n, row = need > 0 ? `${need} ${n ? "more " : ""}shop${need > 1 ? "s" : ""} make${need > 1 ? '' : 's'} ${run ? `day ${run + 1} in a row` : 'today count'}` : run ? `${run + 1} days in a row` : 'Today counts';
    const q = Extra.quest, qd = q.done(), SPEAK = '<svg class="i" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 9v4h3l5 4V5L7 9z"/>';
    let dots = 0; // two red dots at most, so they still mean something
    app.innerHTML = `<section class="home">${Street.sky()}<header><a class="site-back" href="${HOME}">← kubrobe.uz</a><h1>${head[0]}<br><span>${head[1]}</span></h1><div class="facts"><span>Week <b class="mono">${weekNo()}</b> of <span class="mono">8</span></span><span><b class="mono">${minutes(Store.today())}</b> of <span class="mono">${total}</span> min</span></div><p class="run">${row}</p>${week}<div class="quick"><a class="quest liquid${qd ? ' done' : ''}" href="#quest">${Pix.icon('bolt')}<span><b class="ko">오늘의 퀘스트</b>${qd ? `${q.streak()} in a row` : '5 minutes'}</span></a><button class="round liquid" id="snd" aria-pressed="${Sfx.on()}" aria-label="Sound">${SPEAK}${Sfx.on() ? '<path d="M15 8q2.500 3 0 6M17.500 5.500q4.500 5.500 0 11"/>' : '<path d="M15 8.500l5 5M20 8.500l-5 5"/>'}</svg></button><button class="round liquid orb" id="orb" aria-label="${Look.time() === 'day' ? 'Look at the night' : 'Look at the day'}"></button></div></header><div class="scene">${Street.draw(done, next, FOOT.map(x => x.on()))}</div><nav class="tiles" aria-label="More to do">${Extra.LIST.map(g => `<a class="tile${g.hot() && dots++ < 2 ? ' hot' : ''}" href="#${g.go}" style="--t:${g.c}"><span class="pic">${g.art()}</span><b class="ko">${g.ko}</b><span class="en">${g.en}</span><small>${g.line()}</small></a>`).join('')}</nav><div class="panel glass" aria-live="polite"><div><h2></h2><p></p></div></div></section>`;
    app.querySelectorAll('.liquid').forEach(Look.liquid);
    const scene = app.querySelector('.scene'), before = was; was = done;
    TASKS.forEach((t, i) => {
      const h = Street.hits[i], b = el('button', 'hit'); b.setAttribute('aria-pressed', i === sel); b.setAttribute('aria-label', `${t.ko} ${t.en}, ${t.shut ? 'closed' : t.min + ' minutes'}${done[i] ? ', done' : ''}`);
      b.style.cssText = `left:${h.left}%;top:${h.top}%;width:${h.width}%;height:${h.height}%`;
      b.innerHTML = `<span><b>${t.ko}</b>${done[i] ? CHECK : `<i class="mono">${t.shut ? 'closed' : t.min + 'm'}</i>`}</span>`;
      b.onclick = () => pick(i, true); scene.append(b);
    });
    FOOT.forEach((x, i) => {
      const h = Street.extras[i], b = el('button', 'hit foot'), k = 7 + i; b.setAttribute('aria-pressed', k === sel); b.setAttribute('aria-label', `${name(x)} ${x.en}`);
      b.style.cssText = `left:${h.left}%;top:${h.top}%;width:${h.width}%;height:${h.height}%`; b.append(el('span')); b.firstChild.append(el('b', 'ko', name(x)));
      b.onclick = () => { const fresh = sel !== k; pick(k, true); if (i === 2) { Street.hop(scene.querySelector('#friend'), 'cheer'); Street.bubble(scene, [247, 740], '안녕!'); } if (i === 1 && fresh) Sfx.play('tick0', .6); if (x.play && fresh) x.play(); }; scene.append(b);
    });
    Street.life(scene); Street.place(scene, came ?? sel); came = null; panel(p);
    app.querySelector('#snd').onclick = e => { Sfx.set(!Sfx.on()); const y = scrollY; street(); scrollTo(0, y); setTimeout(() => Sfx.play('pop', .6), 60); };
    app.querySelector('#orb').onclick = () => { Look.flip(); Sfx.play('tick0', .6); const y = scrollY; street(); scrollTo(0, y); };
    app.querySelectorAll('.tile,.quest').forEach(a => a.onclick = e => { if (e.metaKey || e.ctrlKey || e.button) return; e.preventDefault(); Sfx.play('pop', .5); go(a.getAttribute('href').slice(1)); });
    Sfx.amb(true);
    if (before) { const fresh = done.map((d, i) => d && !before[i] ? i : -1).filter(i => i >= 0); if (fresh.length) celebrate(scene, fresh[0], n === ALL); }
  }
  // back from a shop that has just been lit: show it, let it shine, say what it earned
  function celebrate(scene, i, all) {
    const h = Street.hits[i], r = scene.getBoundingClientRect(), y = scrollY + r.top + r.height * (h.top + h.height / 2) / 100 - innerHeight * .42; scrollTo({ top: Math.max(0, y), behavior: 'instant' }); Street.shine(scene, i, all);
    const b = el('div', 'banner'); b.setAttribute('role', 'status'); b.innerHTML = `<b class="ko">${all ? '온 거리가 밝아졌어요!' : `${SHOP[i]} 불이 켜졌어요`}</b><span class="mono">+${TASKS[i].min + (all ? 50 : 0)}</span>`; app.firstChild.append(b); setTimeout(() => Sfx.play('coins', .6), 900); setTimeout(() => b.remove(), 3600);
  }
  const SHOP = ['책방', '노래방', '카페', '편의점', '수선집', '포장마차', '옥탑방'];
  let came = null;
  const go = v => Look.door(() => { Sfx.amb(false); scrollTo(0, 0); location.hash = v; });
  // a tap moves the highlight and the words under the street; the picture is not drawn again
  function pick(k, tap) { sel = k; const scene = app.querySelector('.scene'); scene.querySelectorAll('.hit').forEach((b, i) => b.setAttribute('aria-pressed', i === k)); panel(plan()); if (tap) { Sfx.play('tap', .7); Street.walk(scene, k); } }
  function panel(p) {
    const box = app.querySelector('.panel'), x = sel > 6 ? FOOT[sel - 7] : TASKS[sel], t = sel < 7 && x; box.querySelectorAll('button').forEach(b => b.remove());
    box.querySelector('h2').textContent = `${name(x)} ${x.en}`.trim(); box.querySelector('p').textContent = x.line(p);
    if (x.play) { const c = el('button', 'chip'); c.innerHTML = Room.ICON.play; c.setAttribute('aria-label', 'Hear it again'); c.onclick = x.play; box.append(c); }
    const b = el('button', 'btn', t ? (t.shut ? 'Look in' : Store.isDone(t.k) ? 'Go again' : 'Go in') : x.cta); b.onclick = () => { came = sel; go(x.go); }; box.append(b);
  }
  let stop = null;
  function suwon() {
    const n = Suwon.places.filter(s => Suwon.lit(s.id)).length, nx = Suwon.next(), fresh = stop == null; if (fresh) stop = Math.max(0, nx);
    const head = n === 5 ? ['Suwon is lit.', 'You know what to say.'] : n ? [`${NUM[n]} stop${n > 1 ? 's are' : ' is'} lit.`, `${NUM[5 - n]} to go.`] : ['Nobody in Suwon knows you yet.', 'Talk your way in.'];
    app.innerHTML = `<section class="home suwon"><header><button class="icon back" aria-label="Back to the street">${Room.ICON.close}</button><h1>${head[0]}<br><span>${head[1]}</span></h1></header><div class="scene" style="margin-top:0">${Suwon.draw()}</div><div class="panel glass" aria-live="polite"><div><h2></h2><p></p></div></div></section>`;
    app.querySelector('.back').onclick = () => { stop = null; home(); };
    const scene = app.querySelector('.scene');
    Suwon.places.forEach((s, i) => {
      const h = Suwon.hits[i], b = el('button', 'hit'), on = Suwon.lit(s.id); b.setAttribute('aria-pressed', i === stop); b.setAttribute('aria-label', `${s.ko} ${s.en}${on ? ', done' : ''}`);
      b.style.cssText = `left:${h.left}%;top:${h.top}%;width:${h.width}%;height:${h.height}%`; b.innerHTML = `<span><b class="ko">${s.ko}</b>${on ? CHECK : ''}</span>`; b.onclick = () => { stop = i; scene.querySelectorAll('.hit').forEach((b, j) => b.setAttribute('aria-pressed', j === i)); stopPanel(); }; scene.append(b);
    });
    if (fresh) scene.querySelectorAll('.hit')[stop].scrollIntoView({ block: 'center' }); // the journey starts at the bottom
    Sfx.amb(true); stopPanel();
  }
  function stopPanel() {
    const s = Suwon.places[stop], panel = app.querySelector('.panel'); panel.querySelectorAll('button').forEach(b => b.remove()); panel.querySelector('h2').textContent = `${s.ko} ${s.en}`; panel.querySelector('p').textContent = s.who;
    const b = el('button', 'btn', Suwon.lit(s.id) ? 'Go again' : 'Go in'); b.onclick = () => go('suwon-' + s.id); panel.append(b);
  }
  const home = () => { if (location.hash.length > 1) location.hash = 'street'; else route(); };
  const view = () => location.hash.slice(1);
  function route() {
    Voice.quiet(); Look.dress(); document.querySelectorAll('.doors').length || scrollTo(0, 0);
    const v = view(), back = () => { sel = null; Sfx.play('tap', .6); home(); }; if (v && v !== 'street' && v !== 'suwon') Sfx.amb(false);
    if (v === 'suwon') return suwon();
    if (v.startsWith('suwon-') && Suwon.places.some(s => 'suwon-' + s.id === v)) return Suwon.open(app, v.slice(6), () => { stop = null; location.hash = 'suwon'; });
    if (v === 'phone') return Call.open(app, back);
    if (v === 'then') return Then.open(app, back);
    if (v === 'hello') return Neighbor.open(app, back);
    const g = Extra.find(v); if (g) return g.open(app, back);
    const t = TASKS.find(t => t.go === v); if (!t) return street();
    const lit = note => { navigator.vibrate?.(14); Store.set(t.k, true, note); }, out = () => { sel = null; home(); };
    t.k === 'role' ? Tent.open(app, out) : Rooms.open(app, t.go, lit, out);
  }
  addEventListener('hashchange', route);
  Store.listen(() => { const v = view(); if (v === 'suwon') suwon(); else if (!v || v === 'street') street(); });
  let day = Store.today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (!view() || view() === 'street') && document.documentElement.dataset.time !== Look.time()) street(); if (!document.hidden && day !== Store.today()) { day = Store.today(); sel = null; was = null; route(); } });
  route();
}
