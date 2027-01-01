// 포장마차, the tent bar. In the private version the owner is played by an AI, on the maker's own plan, so here visitors only look in.
const Tent = (() => {
  const { esc, ICON } = Room;
  function open(root, onClose) {
    const $ = q => root.querySelector(q), sc = Rooms.plan().scene, hi = '어서 와요! 여기 앉아요.';
    root.innerHTML = `<section class="place tent">${Look.strip('tent', 'auntie', 'happy')}<button class="icon" id="x" aria-label="Back to the street">${ICON.close}</button><div class="words"><h1 class="ko">${hi}</h1><p class="say">In my own version, the owner is an AI who talks with me in Korean and corrects me at the end. It runs on my personal plan, so here the tent stays closed.</p>${sc.phrases ? `<p class="sec">You can still listen to today’s lines: ${esc(sc.theme)}</p><ul class="lines">${sc.phrases.map(([a, e]) => `<li><button data-t="${esc(a)}"><b>${esc(a)}</b><span>${esc(e)}</span></button></li>`).join('')}</ul>` : ''}<button class="btn wide" id="go">Back to the street</button></div></section>`;
    const leave = () => { Voice.quiet(); onClose(); };
    $('#x').onclick = $('#go').onclick = leave;
    root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => Voice.say(b.dataset.t));
    scrollTo(0, 0); Voice.say(hi);
  }
  return { open };
})();
