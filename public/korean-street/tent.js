// 포장마차, the tent bar. Its owner only talks in the private version; here visitors look in and listen.
const Tent = (() => {
  const { esc, ICON } = Room;
  function open(root, onClose) {
    const $ = q => root.querySelector(q), sc = Rooms.plan().scene;
    root.innerHTML = `<section class="place tent"><button class="icon" id="x" aria-label="Back to the street">${ICON.close}</button><div class="art"></div><div class="words"><h1 class="ko">어서 와요! 여기 앉아요.</h1><p class="say">In my own version, an AI owner sits here and talks with you in Korean, then corrects you at the end. It runs on my personal plan, so on this site the tent stays closed.</p>${sc.phrases ? `<p class="sec">You can still listen to today’s lines: ${esc(sc.theme)}</p><ul class="lines">${sc.phrases.map(([a, e]) => `<li><button data-t="${esc(a)}"><b>${esc(a)}</b><span>${esc(e)}</span></button></li>`).join('')}</ul>` : ''}<button class="btn wide" id="go">Back to the street</button></div></section>`;
    const leave = () => { Voice.quiet(); onClose(); };
    $('#x').onclick = $('#go').onclick = leave;
    root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => Voice.say(b.dataset.t));
    fetch('tent.svg').then(r => r.text()).then(s => { if ($('.art')) $('.art').innerHTML = s; }).catch(() => {});
    scrollTo(0, 0); Voice.say('어서 와요! 여기 앉아요.');
  }
  return { open };
})();
