// The phone. In the maker's own version the caller is an AI; here Minjun asks three written questions and the visitor answers out loud.
const Call = (() => {
  const { esc, ICON } = Room, who = { id: 'minjun', name: '민준', en: 'Minjun, your roommate', face: 'minjun', level: '반말' };
  const PHONE = '<svg class="i" viewBox="0 0 30 30" aria-hidden="true"><path d="M8 4l4 6-3 3c1.500 4 4 6.500 8 8l3-3 6 4c0 3-2 5-5 5C12 26 4 18 3 9c0-3 2-5 5-5z"/></svg>';
  const asks = () => TOWN.S.find(s => s.id === 'campus').turns.filter(a => a[1] === '민준');
  function open(root, onClose) {
    const $ = q => root.querySelector(q); let gone = false, tone;
    // a soft two-note ring
    const ring = () => { try { const ac = Snd.ctx(); if (!Snd.on()) return navigator.vibrate?.([60, 90, 60]); [0, .22, .44].forEach((d, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + d; o.frequency.value = [659, 784, 988][i]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .02); g.gain.exponentialRampToValueAtTime(.0005, t + .5); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .55); }); } catch {} navigator.vibrate?.([60, 90, 60]); };
    const stop = () => { gone = true; clearInterval(tone); Voice.quiet(); };
    root.innerHTML = `<section class="phone"><button class="icon" id="x" aria-label="Back to the street">${ICON.close}</button><div class="face ko ring">${Face.bust(who.face)}</div><h1 class="ko">${esc(who.name)}</h1><p class="sec">${esc(who.en)}</p><div class="low"><p class="under">He asks three things. The words stay hidden, so listen and answer out loud in ${who.level}.</p><div class="keys"><div><button class="key end" id="no" aria-label="Decline">${PHONE}</button><small>Decline</small></div><div><button class="key" id="yes" aria-label="Answer">${PHONE}</button><small>Answer</small></div></div><p class="sec" style="font-size:14px">Here his questions are written in advance. In my own version the caller is an AI, and the call can go anywhere.</p></div></section>`;
    $('#x').onclick = $('#no').onclick = () => { stop(); onClose(); };
    $('#yes').onclick = () => { stop(); navigator.vibrate?.(20); Room.run(root, {
      id: 'call', who: who.face, onClose, again: 'Call him back', make: () => ({ steps: asks().map(a => ({ k: 'act', a })) }),
      end: ({ avg, count, pc }) => { const n = count('act'), a = avg('act'); return { lit: n >= 2, ko: n >= 2 ? '그럼 이따 봐!' : '여보세요?', en: n >= 2 ? 'He hangs up happy.' : 'Answer at least two of his questions.', rows: [['Understood', pc(a)], ['Answers', `${n} of ${asks().length}`]], note: { score: a } }; },
      onDone: n => Store.box('calls').set(Store.today(), { who: who.id, score: Math.max(1, Math.round(n.score / 10)), turns: asks().length }) }); };
    ring(); tone = setInterval(() => gone || document.hidden ? 0 : ring(), 3200); scrollTo(0, 0);
  }
  return { open, caller: () => who, today: () => Store.box('calls').all()[Store.today()] };
})();
