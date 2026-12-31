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
  const CHECK = '<svg class="i" viewBox="0 0 13 13" role="img" aria-label="Done" style="color:var(--sage);stroke-width:1.8"><path d="M2 7l3.5 3.5L11 3"/></svg>';
  let sel = null, was = null;

  function street() {
    const p = plan(), done = TASKS.map(t => Store.isDone(t.k)), n = done.filter(Boolean).length, next = done.findIndex((d, i) => !d && !TASKS[i].shut);
    if (sel == null) sel = Math.max(0, next);
    const head = n === ALL ? ['The whole street is lit.', '오늘도 수고했어요.'] : n ? [`${NUM[n]} shop${n > 1 ? 's are' : ' is'} lit.`, `${NUM[ALL - n]} to go.`] : ['The street is dark.', 'Light the first shop.'];
    // the week is a climb: Monday at the bottom, Sunday on the hill
    const now = new Date(), wd = (now.getDay() + 6) % 7, days = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - wd + i));
    const at = i => [6 + i * 14.67, 74 - i * 9 - (i % 2 ? 4 : 0)];
    const week = `<div class="week"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 84 ${days.map((_, i) => 'L' + at(i).join(' ')).join(' ')} L100 12"/><path class="lit-path" d="M0 84 ${days.slice(0, wd + 1).map((_, i) => 'L' + at(i).join(' ')).join(' ')}"/></svg><ul>${days.map((d, i) => { const m = minutes(Store.ymd(d)), [x, y] = at(i); return `<li class="${i === wd ? 'now' : i > wd ? 'later' : ''}" style="left:${x}%;top:${y}%" aria-label="${d.toLocaleDateString('en', { weekday: 'long' })}: ${i > wd ? 'still to come' : m + ' minutes'}"><span class="lamp"><i style="height:${100 * m / total}%"></i></span><span class="ko">${'월화수목금토일'[i]}</span></li>`; }).join('')}</ul></div>`;
    let run = 0; for (let i = 1; Store.count(Store.ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))) >= GOAL; i++) run++;
    const need = GOAL - n, row = need > 0 ? `${need} ${n ? "more " : ""}shop${need > 1 ? "s" : ""} make${need > 1 ? '' : 's'} ${run ? `day ${run + 1} in a row` : 'today count'}` : run ? `${run + 1} days in a row` : 'Today counts';
    app.innerHTML = `<section class="home"><header><a class="back" href="${HOME}">← kubrobe.uz</a><h1>${head[0]}<br><span>${head[1]}</span></h1><div class="facts"><span>Week <b class="mono">${weekNo()}</b> of <span class="mono">8</span></span><span><b class="mono">${minutes(Store.today())}</b> of <span class="mono">${total}</span> min</span></div><p class="run">${row}</p>${week}</header><div class="scene">${Street.draw(done, next)}</div><div class="panel glass" aria-live="polite"><div><h2></h2><p></p></div></div></section>`;
    const scene = app.querySelector('.scene');
    if (was) done.forEach((d, i) => { if (d && !was[i]) scene.querySelector(`[data-shop="${i}"]`).classList.add('lit'); });
    was = done;
    TASKS.forEach((t, i) => {
      const h = Street.hits[i], b = el('button', 'hit'); b.setAttribute('aria-pressed', i === sel); b.setAttribute('aria-label', `${t.ko} ${t.en}, ${t.shut ? 'closed' : t.min + ' minutes'}${done[i] ? ', done' : ''}`);
      b.style.cssText = `left:${h.left}%;top:${h.top}%;width:${h.width}%;height:${h.height}%`;
      b.innerHTML = `<span><b>${t.ko}</b>${done[i] ? CHECK : `<i class="mono sec" style="font-style:normal;font-size:12px">${t.shut ? 'closed' : t.min + 'm'}</i>`}</span>`;
      b.onclick = () => { sel = i; street(); }; scene.append(b);
    });
    const t = TASKS[sel], panel = app.querySelector('.panel');
    panel.querySelector('h2').textContent = `${t.ko} ${t.en}`;
    panel.querySelector('p').textContent = t.line(p);
    const b = el('button', 'btn', t.shut ? 'Look in' : done[sel] ? 'Go again' : 'Go in');
    b.onclick = () => { location.hash = t.go; };
    panel.append(b);
  }
  const home = () => { if (location.hash.length > 1) location.hash = 'street'; else route(); };
  const view = () => location.hash.slice(1);
  function route() {
    Voice.quiet();
    const t = TASKS.find(t => t.go === view()); if (!t) return street();
    const lit = note => { navigator.vibrate?.(14); Store.set(t.k, true, note); }, out = () => { sel = null; home(); };
    t.k === 'role' ? Tent.open(app, out) : Rooms.open(app, t.go, lit, out);
  }
  addEventListener('hashchange', route);
  Store.listen(() => { if (!TASKS.some(t => t.go === view())) street(); });
  let day = Store.today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && day !== Store.today()) { day = Store.today(); sel = null; was = null; route(); } });
  route();
}
