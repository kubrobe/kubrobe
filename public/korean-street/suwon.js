// The second street: five places in Suwon, each lit by handling a real situation out loud.
const Suwon = (() => {
  const { esc } = Room, { S } = TOWN;
  const box = () => Store.box('suwon').all(), lit = id => !!box()[id]?.lit;
  const next = () => S.findIndex(s => !lit(s.id));
  // where each place stands: [left, ground]
  const AT = [[16, 640], [214, 530], [16, 416], [214, 304], [110, 186]], HT = 700;

  const cut = (x0, y0, x1, y1) => { x0 = Math.max(0, x0); x1 = Math.min(390, x1); return `left:${x0 / 3.9}%;top:${(y0 - 40) / 6.6}%;width:${(x1 - x0) / 3.9}%;height:${(y1 - y0) / 6.6}%`; };
  function draw() { const n = next(); return `<img class="town" src="${Look.img('su')}" alt="" width="1080" height="1828">` + S.map((p, i) => { const [x, g] = AT[i]; return lit(p.id) ? `<img src="${Look.img('su' + i)}" alt="" style="${cut(x - 36, Math.max(44, g - 116), x + 180, g + 40)}">` : i === n ? `<i class="pin" style="left:${(x + 70) / 3.9}%;top:${(g - 118 - 40) / 6.6}%" aria-hidden="true"></i>` : ''; }).join(''); }
  const hits = AT.map(([x, g]) => ({ left: (x - 8) / 3.9, top: (g - 92 - 40) / (HT - 40) * 100, width: 44, height: 118 / (HT - 40) * 100 }));

  // six turns and two lines to polish
  const mission = s => ({
    id: 'suwon-' + s.id, back: 'Back to Suwon',
    make: () => ({ steps: [{ k: 'intro', mic: true, town: true, title: s.ko, sub: s.who, say: s.intro, facts: s.facts, src: s.src && `From ${s.src}. Check again before you travel.`, cta: 'Start talking' },
      ...s.turns.map(a => ({ k: 'act', a })), ...[...s.turns].sort((a, b) => b[6].length - a[6].length).slice(0, 2).map(a => Rooms.line(a[6], a[7]))] }),
    end({ avg, count, pc }) {
      const a = avg('act'), ok = count('act') >= 5 && a >= 60;
      return { lit: ok, ko: ok ? `${s.ko} 불이 켜졌어요` : '한 번 더 해 봐요', en: ok ? 'You talked your way through.' : 'Answer at least 5 of the 6, most of them understood, to light this stop.', rows: [['Understood', pc(a)], ['Polished lines', pc(avg('say'))]], note: { score: a } };
    }
  });
  const open = (root, id, onClose) => { const s = S.find(x => x.id === id); Room.run(root, { ...mission(s), onDone: n => { navigator.vibrate?.(14); Store.box('suwon').set(id, { lit: true, score: Math.max(n.score, box()[id]?.score || 0) }); }, onClose }); };
  return { draw, hits, open, lit, next, places: S };
})();

// the neighbor who is out today
const Neighbor = (() => {
  const today = () => TOWN.N[(new Date().getDay() + 6) % 7];
  const open = (root, onClose) => { const a = today(); Room.run(root, { id: 'hello', again: false, who: Look.named(a[1]), make: () => ({ steps: [{ k: 'act', a }, Rooms.line(a[6], a[7])] }), end: ({ avg, count, pc }) => ({ lit: count('act') > 0, ko: '또 만나요!', en: 'See you around.', rows: [['Understood', pc(avg('act'))]] }), onDone() { Store.box('calls').set('hello-' + Store.today(), { hello: 1 }); }, onClose }); };
  return { today, open, met: () => !!Store.box('calls').all()['hello-' + Store.today()] };
})();
