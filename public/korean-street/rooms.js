// The rooms on the street, each described as steps for Room.run. The tent bar is only shown (tent.js).
const Rooms = (() => {
  const { seedOf, turn, mix } = Room;
  const IVL = [0, 1, 2, 4, 8, 16, 32], DAY = 864e5;
  const dayNo = k => Math.floor(Date.parse(k + 'T00:00:00Z') / DAY), now = () => dayNo(Store.today());
  const weekOf = n => Math.min(8, Math.max(1, Math.floor((n - dayNo(Store.start)) / 7) + 1));
  function plan(n = now()) {
    const wk = weekOf(n), wd = (n + 3) % 7, w = DATA.roadmap[wk - 1];
    return { n, wd, week: w, scene: w.parts[wd < 3 ? 0 : wd < 6 ? 1 : n % 2], sound: DATA.sounds[n % DATA.sounds.length] };
  }
  const CARD = Object.fromEntries(DATA.cards.map(c => [c.ko, c]));
  // words kept in the photo shop are cards too
  const own = () => Object.entries(Store.box('photo').all()).filter(([, v]) => !v.gone).map(([ko, v]) => ({ ko, en: v.en, ex: v.ex, read: v.ex, wk: 1 })), cardOf = id => CARD[id] || own().find(c => c.ko === id);
  const cardsDue = () => { const b = Store.box('cards').all(), n = now(); return [...DATA.cards, ...own()].filter(c => b[c.ko] && b[c.ko].due <= n).sort((a, c) => b[a.ko].due - b[c.ko].due); };
  const grade = (id, ok) => { const box = Store.box('cards'), o = box.all()[id], b = ok ? Math.min(6, (o?.b ?? 0) + 1) : 0; box.set(id, { b, due: now() + IVL[b] }); };
  const phrases = () => { // today's five, or five from the weeks before on rehearsal weeks
    const p = plan(); if (p.scene.phrases) return p.scene.phrases;
    const all = DATA.roadmap.flatMap(w => w.parts.flatMap(x => x.phrases || [])); return turn(all, p.n * 5 % all.length).slice(0, 5);
  };
  // mistakes: kept until they are said right on two different days
  const Mist = {
    open: () => Object.entries(Store.box('mistakes').all()).filter(([, m]) => !m.gone).sort((a, b) => (a[1].last || 0) - (b[1].last || 0)),
    today: () => Mist.open().filter(([, m]) => m.day === Store.today()),
    add(better, m) { const o = Store.box('mistakes').all()[better]; Store.box('mistakes').set(better, { day: Store.today(), n: 0, ...m, en: m.en || o?.en || '' }); },
    said(better, score) { const o = Store.box('mistakes').all()[better]; if (!o || score < 80 || o.last === now()) return; const n = (o.n || 0) + 1; Store.box('mistakes').set(better, { ...o, n, last: now(), gone: n >= 2 }); }
  };
  const line = (ko, en, o = {}) => ({ k: 'say', s: [ko, en], ...o, after: r => { if (r < 70) Mist.add(ko, { en, why: 'Some syllables didn’t come through.' }); else Mist.said(ko, r); } });
  const good = v => v == null ? 0 : v;

  const R = {
    review: {
      make(p) {
        const wk = weekOf(now()), seen = Store.box('cards').all();
        if (!p) { const due = cardsDue().slice(0, 15), fresh = mix(DATA.cards.filter(c => !seen[c.ko] && c.wk <= wk), seedOf(Store.today())); p = [...due, ...fresh.slice(0, Math.max(0, 10 - due.length))].map(c => c.ko); if (!p.length) p = mix(DATA.cards, now()).slice(0, 10).map(c => c.ko); }
        const due = p.filter(id => seen[id]).length, fresh = p.length - due;
        p = p.filter(cardOf); return { plan: p, steps: [{ k: 'intro', title: '책방', sub: 'Cards come back just before you forget them.', rows: [['Coming back today', due], ['New cards', fresh]], steps: ['Read the Korean out loud, or say it from the English.', 'Turn the card and be honest.', 'A card you missed comes back at the end.'] },
          ...p.map(id => ({ k: 'card', c: cardOf(id), flip: (seen[id]?.b ?? 0) >= 2, grade: ok => { grade(id, ok); return ok ? null : id; } }))] };
      },
      end({ avg, count, pc, plan }) { const n = new Set(plan).size, a = avg('card'); return { lit: count('card') >= Math.min(5, n), ko: '책방 불이 켜졌어요', en: 'The bookshop is lit.', rows: [['Cards', n], ['Knew it first try', pc(a)], ['Due tomorrow', DATA.cards.filter(c => Store.box('cards').all()[c.ko]?.due === now() + 1).length]], note: { score: a } }; },
      again: 'Ten more cards'
    },
    pronunciation: {
      make() { // 4 listening rounds, 4 single words, then the sentences
        const set = plan().sound, seed = seedOf(Store.today()), flat = set.ear.flatMap(p => [[p[0], p[1]], [p[1], p[0]]]), fair = flat.filter(p => !DATA.unsure.includes(p[0]) && !DATA.unsure.includes(p[1]));
        return { steps: [{ k: 'intro', mic: true, title: set.name.replace(/ *\(.*\)/, ''), sub: set.name.match(/\((.*)\)/)?.[1], say: set.tip, steps: ['Tell two close words apart, 4 times.', 'Say one word clearly, 4 times.', `Say ${set.say.length} full sentences.`] },
          ...turn(flat, seed % flat.length).slice(0, 4).map(p => ({ k: 'ear', p })), ...turn(fair, (seed + 1) % fair.length).slice(0, 4).map(p => ({ k: 'word', p })), ...set.say.map(s => line(s[0], s[1]))] };
      },
      end({ avg, count, pc }) { const e = avg('ear'), w = avg('word'), s = avg('say'), lit = count('word', 'say') >= 4; return { lit, ko: lit ? '노래방 불이 켜졌어요' : '아직 어두워요', en: lit ? 'The singing room is lit.' : 'Say at least 4 words or lines out loud to light the singing room.', rows: [['Heard the difference', pc(e)], ['Single words', pc(w)], ['Sentences', pc(s)]], note: { ear: e, word: w, say: s, score: avg('ear', 'word', 'say') } }; }
    },
    cafe: {
      make(p) {
        p ||= { i: now() % DATA.scenes.length }; const s = DATA.scenes[p.i];
        return { plan: p, steps: [{ k: 'intro', mic: true, title: '창가 카페', sub: 'The next table is worth listening to.', steps: ['Hear a short drama scene without any text.', 'Answer 3 questions about it.', 'Read the lines and see how the sounds change.', 'Shadow 4 lines like the actors.'], cta: 'Sit by the window' },
          { k: 'scene', s }, ...s.q.map(q => ({ k: 'pick', q: q[0], en: q[1], options: q[2], why: q[3] })), { k: 'script', s }, ...s.shadow.map(i => line(s.lines[i][2], s.lines[i][3]))] };
      },
      end({ avg, count, pc, plan }) { const q = avg('pick'), s = avg('say'), lit = count('pick') === 3 && count('say') >= 2; return { lit, ko: lit ? '카페 불이 켜졌어요' : '아직 어두워요', en: lit ? 'The café is lit.' : 'Answer the questions and shadow at least 2 lines to light the café.', rows: [['Scene', DATA.scenes[plan.i].title, 1], ['Understood', pc(q)], ['Shadowing', pc(s)]], note: { score: avg('pick', 'say') } }; },
      again: 'Another scene', nextPlan: p => ({ i: (p.i + 1) % DATA.scenes.length })
    },
    phrases: {
      make() {
        const ps = phrases(), all = DATA.roadmap.flatMap(w => w.parts.flatMap(x => x.phrases || [])), sc = plan().scene;
        const ears = mix(ps, now()).slice(0, 3).map(([ko, en]) => ({ k: 'pick', hear: ko, q: 'What did she say?', options: [en, ...mix(all.filter(x => x[1] !== en), seedOf(ko)).slice(0, 3).map(x => x[1])], why: `${ko} means “${en}”` }));
        return { steps: [{ k: 'intro', mic: true, title: '편의점', sub: sc.theme, say: sc.scene, steps: [`Hear and copy ${ps.length} phrases.`, 'Catch 3 of them by ear.', `Say all ${ps.length} from memory.`] },
          ...ps.map(p => line(...p)), ...ears, ...mix(ps, now() + 3).map(p => line(p[0], p[1], { hide: true }))] };
      },
      end({ avg, count, pc, steps, res }) {
        const mem = steps.map((s, i) => s.hide ? res[i] : null).filter(v => v != null), m = mem.length ? Math.round(mem.reduce((a, b) => a + b, 0) / mem.length) : null, lit = count('say') >= 5;
        if (lit) phrases().forEach(([ko]) => { if (CARD[ko] && !Store.box('cards').all()[ko]) Store.box('cards').set(ko, { b: 1, due: now() + 1 }); });
        return { lit, ko: lit ? '편의점 불이 켜졌어요' : '아직 어두워요', en: lit ? 'The store is lit. These phrases join your cards tomorrow.' : 'Say at least 5 phrases out loud to light the store.', rows: [['Copied and said', count('say')], ['Caught by ear', pc(avg('pick'))], ['From memory', pc(m)]], note: { score: avg('pick', 'say') } };
      }
    },
    fix: {
      make(p) {
        if (!p) { const own = Mist.open().slice(0, 5).map(([b]) => ({ b })), n = Math.max(2, 7 - own.length); p = [...own, ...turn(DATA.fixes, now() * 5 % DATA.fixes.length).slice(0, n).map(f => ({ f: DATA.fixes.indexOf(f) }))]; }
        const box = Store.box('mistakes').all(), own = p.filter(x => x.b && box[x.b]), seeds = p.filter(x => x.f != null);
        return { plan: p, steps: [{ k: 'intro', mic: true, title: '수선집', sub: own.length ? 'Your own mistakes first, then common ones.' : 'No mistakes of yours yet, so today is the ones learners make most.', rows: [['Yours', own.length], ['Common ones', seeds.length]], steps: ['Pick the right sentence and read why.', 'Say it correctly.', 'One of yours is mended once you say it right on two days.'] },
          ...own.map(x => { const m = box[x.b]; return line(x.b, m.en, { before: m.said, why: m.why, hide: !!m.en && !m.said }); }),
          ...seeds.flatMap(({ f }) => { const [bad, right, en, why] = DATA.fixes[f]; return [{ k: 'pick', ko: true, q: en, options: [right, bad], why, sayAfter: right, on: v => { if (!v) Mist.add(right, { said: bad, en, why }); } }, line(right, en)]; })] };
      },
      end({ avg, count, pc }) { const lit = count('say') >= 4; return { lit, ko: lit ? '수선집 불이 켜졌어요' : '아직 어두워요', en: lit ? 'The mending shop is lit.' : 'Say at least 4 corrected lines to light the mending shop.', rows: [['Picked right', pc(avg('pick'))], ['Said right', pc(avg('say'))], ['Still to mend', Mist.open().length]], note: { score: avg('pick', 'say') } }; }
    },
    close: {
      make() {
        const p = plan(), sunday = p.wd === 6, bad = Mist.today().slice(0, 3), left = App.TASKS.filter(t => t.k !== 'close' && !t.shut && !Store.isDone(t.k));
        const known = DATA.cards.filter(c => Store.box('cards').all()[c.ko]), pool = known.length >= 8 ? known : DATA.cards.filter(c => c.wk <= weekOf(p.n));
        const check = sunday ? mix(pool, p.n).slice(0, 8).map((c, i) => i < 5 ? { k: 'pick', hear: c.read || c.ko, q: 'What does it mean?', options: [c.en, ...mix(DATA.cards.filter(x => x.en !== c.en), seedOf(c.ko)).slice(0, 3).map(x => x.en)], why: `${c.ko} means “${c.en}”` } : line(c.ko, c.en, { hide: true })) : [];
        return { steps: [{ k: 'intro', mic: true, title: '옥탑방', sub: 'Up on the roof, the day is over.', rows: [['Shops lit', `${5 - left.length} of 5`], ...(left.length ? [['Still to light', left.map(t => t.ko).join(', '), 1]] : []), ['Mistakes today', Mist.today().length]], steps: [...(bad.length ? [`Say today’s ${bad.length > 1 ? bad.length + ' mistakes' : 'mistake'} correctly.`] : []), ...(sunday ? ['Sunday check: 8 things from your cards.'] : []), 'Say one sentence about your day.', 'See your score and tomorrow’s plan.'] },
          ...bad.map(([b, m]) => line(b, m.en, { before: m.said, why: m.why })), ...check, { k: 'free', q: '오늘 뭐 했어요?', en: 'What did you do today?' }] };
      },
      end({ avg, count, pc }) {
        const t = plan(now() + 1), done = App.TASKS.filter(x => x.k !== 'close' && Store.isDone(x.k)), sc = done.map(x => Store.note(x.k)?.score).filter(v => v != null), a = sc.length ? Math.round(sc.reduce((x, y) => x + y, 0) / sc.length) : null;
        const score = Math.round((done.length / 5 * 5 + good(a) / 100 * 5)), lit = count('free') > 0;
        return { lit, ko: lit ? '오늘도 수고했어요' : '한 문장만 말해 주세요', en: lit ? 'Good work today.' : 'Say one sentence about your day to close it.', rows: [['Today', `${score}/10`], ['Shops lit', `${done.length} of 5`], ['Average in the rooms', pc(a)], ...(avg('pick') != null ? [['Sunday check', pc(avg('pick', 'say'))]] : []), ['Tomorrow’s sound', t.sound.name.replace(/ *\(.*\)/, ''), 1], ['Tomorrow’s scene', t.scene.theme, 1], ['Cards waiting', DATA.cards.filter(c => Store.box('cards').all()[c.ko]?.due <= now() + 1).length]], note: { score: score * 10 } };
      },
      again: false
    }
  };
  const open = (root, id, onDone, onClose) => Room.run(root, { id, ...R[id], onDone, onClose });
  return { open, line, plan, Mist, dayNo, cardsDue, phrases };
})();
