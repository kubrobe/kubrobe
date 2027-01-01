// The street: prepared pictures for the town, the lit shops laid over it, and a few small things that move.
const Street = (() => {
  const TOP = 140, H = 732, SPOTS = [[20, 672], [222, 672], [20, 538], [222, 538], [20, 404], [222, 404], [110, 270]], ROAD = 812, FOOT = [[4, 112], [122, 82], [210, 82], [298, 88]], NEED = { 0: [0, 1], 1: [2, 3], 2: [4, 5] }, STAIR = [[672, 538], [538, 404], [404, 270]];
  const px = (l, t, w, h) => `left:${l / 3.9}%;top:${(t - TOP) / H * 100}%;width:${w / 3.9}%;height:${h / H * 100}%`, cut = (x0, y0, x1, y1) => { x0 = Math.max(0, x0); x1 = Math.min(390, x1); return px(x0, y0, x1 - x0, y1 - y0); };
  const shopAt = i => cut(SPOTS[i][0] - 30, SPOTS[i][1] - 104, SPOTS[i][0] + 172, SPOTS[i][1] + 18), pic = (n, at, x = '') => `<img src="${Look.img(n)}" alt="" style="${at}" ${x}>`;
  const INK = '#1d2f5e', CAT = `<svg viewBox="0 0 40 36" aria-hidden="true"><ellipse cx="18" cy="34" rx="14" ry="2" fill="${INK}" opacity=".22"/><path class="cat-tail" d="M28 32q9-1 7-12" fill="none" stroke="${INK}" stroke-width="6.500" stroke-linecap="round"/><path class="cat-tail" d="M28 32q9-1 7-12" fill="none" stroke="#ffb04a" stroke-width="3.800" stroke-linecap="round"/><g stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"><path d="M11 34q-3-13 6-15h5q8 3 7 15z" fill="#ffb04a"/><path d="M6 16L7 5l6 4h8l6-4 1 11q0 9-11 9T6 16z" fill="#ffb04a"/></g><path d="M12 10l1 4M17 9v4M22 10l-1 4" stroke="#e5803a" stroke-width="1.600" stroke-linecap="round"/><g class="lid"><ellipse cx="12.500" cy="17" rx="1.700" ry="2.300" fill="${INK}"/><ellipse cx="21.500" cy="17" rx="1.700" ry="2.300" fill="${INK}"/></g><path d="M15.500 20.500q1.500 1.500 1.500 0 0 1.500 1.500 0" fill="none" stroke="${INK}" stroke-width="1.100" stroke-linecap="round"/></svg>`;
  const BUS = `<svg viewBox="0 0 120 52" aria-hidden="true"><g stroke="${INK}" stroke-width="1.600" stroke-linejoin="round"><path d="M4 42V12q0-8 8-8h88q9 0 11 8l5 20v10z" fill="#fff"/><path d="M4 30h111l1 12H4z" fill="#2f74e0"/><g class="bus-win">${[11, 31, 51, 71].map(x => `<rect x="${x}" y="11" width="16" height="13" rx="2"/>`).join('')}<path d="M92 11h9q3 0 4 3l3 10H92z"/></g><circle cx="26" cy="43" r="7" fill="${INK}"/><circle cx="92" cy="43" r="7" fill="${INK}"/></g><circle cx="26" cy="43" r="3" fill="#dfe6f5"/><circle cx="92" cy="43" r="3" fill="#dfe6f5"/></svg>`;
  const PUFF = '<svg class="cloud c2" viewBox="0 0 200 92" aria-hidden="true"><g fill="#cfe4fb"><circle cx="50" cy="56" r="27"/><circle cx="88" cy="40" r="34"/><circle cx="130" cy="49" r="29"/><circle cx="160" cy="62" r="20"/><rect x="12" y="52" width="176" height="36" rx="18"/></g><g fill="#fff"><circle cx="54" cy="52" r="24"/><circle cx="91" cy="37" r="31"/><circle cx="132" cy="46" r="26"/><circle cx="161" cy="59" r="17"/><rect x="22" y="50" width="156" height="27" rx="13.500"/></g></svg>';
  const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  // what the day brings: most days are clear, some have snow, a sun shower with a rainbow, or leaves in the wind
  function weather(d = new Date()) { const k = (d.getDate() * 7 + d.getMonth() * 3) % 5, winter = [11, 0, 1].includes(d.getMonth()); return k === 1 || k === 4 ? winter ? 'snow' : 'shower' : k === 2 ? 'rainbow' : 'clear'; }
  // the sky behind the heading: sun or moon, clouds that drift, a rainbow on some days
  function sky() {
    const night = Look.time() === 'night', w = weather(), d = dice(17);
    return `<div class="sky" aria-hidden="true">${night ? `<div class="stars">${Array.from({ length: 34 }, (_, i) => `<i style="left:${(d() * 100).toFixed(1)}%;top:${(d() * 92).toFixed(1)}%;scale:${(.5 + d()).toFixed(2)}" class="${i % 5 ? '' : 'tw'}"></i>`).join('')}</div>` : '<div class="beam"></div>'}${!night && (w === 'rainbow' || w === 'shower') ? '<svg class="rainbow" viewBox="0 0 390 200">' + ['#ff8fa8', '#ffc27a', '#fff09a', '#a8f0b8', '#9fd4ff', '#c9b2ff'].map((c, i) => `<path d="M${-60 + i * 6} 220A${250 - i * 6} ${190 - i * 6} 0 0 1 ${440 - i * 6} 220" fill="none" stroke="${c}" stroke-width="6.500"/>`).join('') + '</svg>' : ''}${PUFF}</div>`;
  }
  // flakes, rain, petals or fireflies: a handful of small things on their own slow loops
  function air() {
    const w = weather(), night = Look.time() === 'night', d = dice(9), kind = w === 'snow' ? 'flake' : w === 'shower' ? 'drop' : night ? 'fly' : 'petal', n = { flake: 16, drop: 14, fly: 9, petal: 7 }[kind];
    return `<div class="air${kind === 'fly' ? ' near' : ''}" aria-hidden="true">${Array.from({ length: n }, () => `<i class="${kind}" style="left:${(kind === 'fly' ? 44 + d() * 11 : d() * 100).toFixed(1)}%;${kind === 'fly' ? `top:${(44 + d() * 46).toFixed(1)}%;` : ''}animation-delay:${(-d() * 14).toFixed(1)}s;animation-duration:${(kind === 'drop' ? 1.1 + d() * .5 : 9 + d() * 7).toFixed(1)}s;scale:${(.7 + d() * .6).toFixed(2)}"></i>`).join('')}</div>`;
  }
  const who = () => Look.named(Neighbor.today()[1]) || 'sua';
  function draw(done, next, lights) {
    return `<img class="cloud c1" src="${Look.img('cloud')}" alt="">${air()}<img class="town" src="${Look.img('town')}" alt="" width="1080" height="2028" fetchpriority="high">${STAIR.map(([a, b], k) => NEED[k].every(i => done[i]) ? pic('st' + k, cut(166, b + 2, 224, a)) : '').join('')}<div class="shops">${SPOTS.map((_, i) => done[i] ? pic('lit' + i, shopAt(i), `data-shop="${i}"`) : i === next ? pic('next' + i, shopAt(i), `data-shop="${i}"`) : '').join('')}</div>`
      + `<div class="bus-by" style="${px(0, ROAD + 2, 120, 52)}" aria-hidden="true">${BUS}</div><div class="folk" id="friend" aria-hidden="true" style="${px(224, ROAD - 73, 46, 76)}">${Face.body(who(), '', true)}</div><button class="folk cat" id="cat" style="${px(270, ROAD - 27, 32, 29)}" aria-label="Pet the cat">${CAT}</button>${lights[1] ? `<i class="rings" style="${px(140, ROAD - 92, 44, 30)}" aria-hidden="true"></i>` : ''}<div class="me" aria-hidden="true"><div class="me-in">${Face.body('me')}</div></div>`;
  }
  const box = (l, t, w, h) => ({ left: l / 3.9, top: (t - TOP) / H * 100, width: w / 3.9, height: h / H * 100 });
  const hits = SPOTS.map(([x, g], i) => box(x - (i === 6 ? 14 : 6), g - 100, 163.8, 126)), extras = FOOT.map(([x, w]) => box(x, ROAD - 88, w, 114));

  // ---- the learner's own little person: along the terrace, up the stairs, over to the door
  let spot = null, run = 0; const ROWS = [672, 672, 538, 538, 404, 404, 270], doorOf = k => k < 7 ? [SPOTS[k][0] + (k === 6 ? 96 : 94), ROWS[k] + 1] : [[70, 812], [122, 812], [214, 812], [300, 812]][k - 7];
  const ME = [46, 77];
  function place(scene, k) { const m = scene.querySelector('.me'), u = scene.clientWidth / 390; spot = doorOf(k); m.style.width = ME[0] * u + 'px'; m.style.height = ME[1] * u + 'px'; m.style.transform = at(spot, u); }
  const at = ([x, y], u) => `translate(${((x - ME[0] / 2) * u).toFixed(1)}px,${((y - TOP - ME[1] + 2) * u).toFixed(1)}px)`;
  async function walk(scene, k) {
    const m = scene.querySelector('.me'); if (!m || !spot) return; const u = scene.clientWidth / 390, to = doorOf(k), my = ++run, now = m.getBoundingClientRect(), s = scene.getBoundingClientRect(), from = [(now.left - s.left) / u + ME[0] / 2, (now.top - s.top) / u + TOP + ME[1] - 2];
    m.getAnimations().forEach(a => a.cancel()); if (Look.calm()) return place(scene, k); m.style.transform = at(from, u);
    const low = from[1] > 720, toLow = to[1] > 720, P = [from]; if (low && !toLow) P.push([195, 712, 'hop']); if (Math.abs(P.at(-1)[1] - to[1]) > 4) { if (Math.abs(P.at(-1)[0] - 195) > 4) P.push([195, P.at(-1)[1]]); if (!low || !toLow) P.push([195, toLow ? 712 : to[1]]); } P.push(toLow && !low ? [...to, 'hop'] : to);
    const len = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])), total = len.reduce((a, b) => a + b, 0), speed = Math.max(.24, total / 1500); m.classList.add('walking'); let step = 0; const tick = setInterval(() => { if (my === run) Sfx.play('step' + step++ % 4, .22); }, 230);
    for (let i = 1; i < P.length; i++) {
      if (my !== run || !m.isConnected) break; if (len[i - 1] < 2) continue; if (Math.abs(P[i][0] - P[i - 1][0]) > 3) m.style.setProperty('--face', P[i][0] < P[i - 1][0] ? -1 : 1);
      const a = at(P[i - 1], u), b = at(P[i], u), f = P[i][2] ? [{ transform: a }, { transform: at([(P[i][0] + P[i - 1][0]) / 2, Math.min(P[i][1], P[i - 1][1]) - 34], u), easing: 'ease-in' }, { transform: b }] : [{ transform: a }, { transform: b }];
      try { await m.animate(f, { duration: P[i][2] ? 420 : len[i - 1] / speed, easing: P[i][2] ? 'ease-out' : 'linear', fill: 'forwards' }).finished; } catch { break; }
      if (my === run) { m.style.transform = b; m.getAnimations().forEach(a => a.id || a.cancel()); }
    }
    clearInterval(tick); if (my === run) { m.classList.remove('walking'); spot = to; }
  }
  const hop = (e, c = 'hop') => { if (!e) return; e.classList.remove(c); void e.offsetWidth; e.classList.add(c); setTimeout(() => e.classList.remove(c), 800); };
  function bubble(scene, k, text, ms = 2600) { scene.querySelector('.say-it')?.remove(); const b = document.createElement('b'), [x, y] = typeof k === 'number' ? doorOf(k) : k; b.className = 'say-it ko'; b.textContent = text; b.style.cssText = `left:${x / 3.9}%;top:${(y - TOP) / H * 100}%`; scene.append(b); setTimeout(() => b.remove(), ms); }
  // the moment a shop lights up
  function shine(scene, i, all) {
    const e = scene.querySelector(`[data-shop="${i}"]`), [x, g] = SPOTS[i], u = scene.clientWidth / 390; if (!e) return; e.classList.add('lit'); const r = document.createElement('i'); r.className = 'ring'; r.style.cssText = px(x - 20, g - 112, 188, 188); scene.append(r); setTimeout(() => r.remove(), 1300);
    setTimeout(() => { Sfx.play(all ? 'win' : 'light', .9); if (all) Sfx.play('cheer', .6); Look.burst(scene, (x + 74) * u, (g - TOP - 40) * u, 18, 110 * u); if (all) SPOTS.forEach(([a, b], k) => setTimeout(() => scene.isConnected && Look.burst(scene, (a + 74) * u, (b - TOP - 50) * u, 14, 100 * u), 200 + k * 170)); hop(scene.querySelector('.me-in'), 'cheer'); hop(scene.querySelector('#friend'), 'cheer'); }, 260);
  }
  function life(scene) { const f = scene.querySelector('#friend'), c = scene.querySelector('#cat'); if (c) c.onclick = () => { Sfx.play(Math.random() > .4 ? 'meow0' : 'purr', .8); hop(c, 'hop'); bubble(scene, [286, ROAD - 32], '야옹'); }; return f; }
  return { draw, sky, air, hits, extras, place, walk, hop, bubble, shine, life, weather, doorOf };
})();
