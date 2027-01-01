// Drawings for the games. Every colour is a variable, so the look can change in one place (style.css).
const Art = (() => {
  const p = (d, f = 'none', w = 1.6, x = '') => `<path d="${d}" fill="${f}" stroke="var(--ink)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const c = (x, y, r, f, w = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="var(--ink)" stroke-width="${w}"/>`;
  const v = n => `var(--p-${n})`;
  // each thing sits in a 60 by 60 box, standing on y 56
  const ITEM = {
    lamp: () => `<ellipse class="glow" cx="30" cy="30" rx="26" ry="24" fill="${v('glow')}" opacity=".35"/>` + p('M18 24L24 8h12l6 16z', v('sun')) + p('M30 24v28M20 56h20q0-4-10-4t-10 4z', v('wood')),
    rug: () => `<ellipse cx="30" cy="48" rx="28" ry="9" fill="${v('rose')}" stroke="var(--ink)" stroke-width="1.6"/><ellipse cx="30" cy="48" rx="19" ry="5.500" fill="none" stroke="${v('cream')}" stroke-width="2" stroke-dasharray="3 3"/>`,
    plant: () => p('M30 38Q12 36 12 18q16 0 18 20Q30 14 46 10q4 22-16 28M30 38q-2-18-8-28', v('leaf')) + p('M19 38h22l-3 18H22z', v('clay')),
    poster: () => p('M12 6h36v46H12z', v('cream')) + `<circle cx="30" cy="22" r="8" fill="${v('sun')}"/>` + p('M12 42l11-12 8 8 7-6 10 10', v('sky')) + p('M12 52V42h36v10z', v('leaf')),
    kettle: () => p('M14 30q0-12 16-12t16 12v14q0 12-16 12T14 44z', v('sky')) + p('M46 30l9-6M20 18q10-14 20 0M26 18q4-5 8 0', 'none') + p('M14 40h32', 'none', 1.2),
    lights: () => p('M2 14Q16 30 30 18T58 14', 'none') + [[9, 22], [20, 25], [31, 19], [42, 18], [52, 18]].map(([x, y], i) => `<circle class="glow" cx="${x}" cy="${y + 4}" r="4.500" fill="${v(['sun', 'rose', 'glow', 'leaf', 'sun'][i])}" stroke="var(--ink)" stroke-width="1.200"/>`).join(''),
    shelf: () => p('M8 6h44v50H8z', v('wood')) + p('M8 22h44M8 39h44', 'none') + [[12, 10, 'rose'], [17, 12, 'sky'], [22, 9, 'sun'], [34, 11, 'leaf'], [39, 10, 'cream'], [12, 27, 'leaf'], [17, 26, 'sun'], [30, 27, 'rose'], [35, 25, 'sky'], [40, 28, 'clay']].map(([x, y, k]) => p(`M${x} ${y}h5v${(y < 20 ? 22 : 39) - y}h-5z`, v(k), 1)).join('') + p('M30 56v-10h14v10z', v('clay'), 1.2),
    blanket: () => p('M6 40q4-12 24-12t24 12v14q-6 4-12 0t-12 0-12 0-12 0z', v('mint')) + p('M6 44q6 4 12 0t12 0 12 0 12 0M16 31v20M30 28v24M44 31v20', 'none', 1.1),
    table: () => p('M4 36q26-8 52 0l-4 5q-22 6-44 0z', v('wood')) + p('M12 41v13M48 41v13M22 43v8M38 43v8', 'none', 2.4) + p('M22 30h12q0 7-6 7t-6-7z', v('cream'), 1.2) + p('M26 27q2-3 0-6M30 27q2-3 0-6', 'none', 1.1) + c(42, 34, 3, v('rose'), 1.1),
    radio: () => p('M8 24h44v30H8z', v('clay')) + c(21, 39, 9, v('cream')) + c(21, 39, 4, v('wood'), 1) + p('M36 32h11M36 38h11M36 46h3M44 46h3M16 24L34 8', 'none'),
    heater: () => p('M12 16h36v36H12z', v('sky')) + p('M17 22h26v20H17z', v('glow')) + p('M22 26v12M30 26v12M38 26v12', 'none', 1.8, 'class="glow"') + p('M14 52v4M46 52v4M26 16q0-8 8-8', 'none'),
    cat: () => `<ellipse cx="30" cy="50" rx="25" ry="7" fill="${v('rose')}" stroke="var(--ink)" stroke-width="1.600"/>` + p('M14 46q-2-14 12-14 2 0 6 1l4-6 4 5h5l4-5 2 8q4 10-6 13-18 4-31-2z', v('sun')) + p('M14 46q-8-2-4-9M41 37h.1M47 37h.1M43 41q1 1 2 0', 'none')
  };
  ITEM.scope = () => p('M12 26l28-16 6 10-28 16z', v('sky')) + p('M40 10l7-4 8 14-7 4z', v('sun')) + p('M30 30L20 56M32 30l10 26M31 30v26', 'none', 2.6);
  // where each thing goes: x, y of its foot, size
  const AT = { rug: [195, 372, 3.4], lights: [195, 92, 4.6], poster: [84, 178, 1.15], shelf: [326, 292, 2.05], lamp: [60, 300, 1.5], blanket: [140, 300, 2.5], plant: [268, 292, 1.15], table: [206, 366, 1.9], kettle: [200, 330, .62], radio: [326, 200, .0], heater: [330, 384, 1.35], cat: [84, 384, 1.35] };
  AT.scope = [292, 384, 1.9]; AT.radio = [318, 204, .85];
  const ORDER = ['lights', 'poster', 'shelf', 'radio', 'lamp', 'blanket', 'plant', 'rug', 'table', 'kettle', 'heater', 'cat', 'scope'];
  const item = id => ITEM[id]();
  function room(has, just) {
    const wall = `<rect width="390" height="292" fill="${v('wall')}"/><rect y="292" width="390" height="128" fill="${v('floor')}"/>` + [0, 1, 2, 3, 4].map(i => p(`M${i * 97} 420L${117 + i * 39} 292`, 'none', .8, 'opacity=".35"')).join('') + p('M0 292h390', 'none', 1.4) + p('M0 300h390', 'none', .8, 'opacity=".4"');
    const win = p('M128 104h134v104H128z', v('sky')) + `<circle cx="226" cy="132" r="11" fill="${v('orb')}"/>` + p('M128 186q24-22 48-12t40-6 46 10v30H128z', v('leaf'), 1.1) + p('M146 208v-16h18v16M170 208v-24h20v24M220 208v-14h22v14M143 192l12-8 12 8M167 184l13-9 13 9', v('cream'), 1.1) + p('M128 104h134v104H128zM195 104v104M128 152h134', 'none', 2.2) + p('M118 210h154v7H118z', v('wood'));
    const bed = p('M30 272q0-10 10-10h150q12 0 12 12v22H30z', v('cream')) + p('M24 296h186v18H24zM30 314v12M204 314v12', v('wood')) + p('M38 266q0-12 20-12t20 12q0 8-20 8t-20-8z', v('mint'), 1.3);
    return `<svg viewBox="0 30 390 390" class="my-room" role="img" aria-label="Your room">${wall}${win}${bed}${ORDER.filter(has).map(id => { const [x, y, k] = AT[id]; return `<g transform="translate(${x - 30 * k} ${y - 56 * k}) scale(${k})"><g class="${id === just ? 'pop' : ''}" data-item="${id}">${item(id)}</g></g>`; }).join('')}</svg>`;
  }
  // the Friday tiger, drawn after the friendly tigers of old Korean folk painting
  function tiger(down) {
    const s = (d, w = 5) => `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="${w}" stroke-linecap="round"/>`, eye = x => down ? s(`M${x - 11} 96q11 9 22 0`, 3.4) : `<circle cx="${x}" cy="94" r="13" fill="${v('cream')}" stroke="var(--ink)" stroke-width="2.400"/><circle class="look" cx="${x}" cy="95" r="6" fill="var(--ink)"/><circle cx="${x + 2}" cy="92" r="2" fill="${v('cream')}"/>`;
    return `<svg viewBox="0 0 300 220" class="tiger${down ? ' down' : ''}" role="img" aria-label="${down ? 'The tiger, smiling and beaten' : 'The tiger'}"><g class="t-body">` + `<path class="tail" d="M238 190q52-4 44-58-4-22-22-16" fill="none" stroke="var(--ink)" stroke-width="21" stroke-linecap="round"/><path class="tail" d="M238 190q52-4 44-58-4-22-22-16" fill="none" stroke="${v('sun')}" stroke-width="16" stroke-linecap="round"/>` + p('M68 216q-6-70 40-86h84q46 16 40 86z', v('sun'), 2.4) + p('M112 216q-4-50 38-52 42 2 38 52z', v('cream'), 1.8) + s('M76 176q12 2 16 8M74 196q12 2 16 8M224 176q-12 2-16 8M226 196q-12 2-16 8') + `</g><g class="t-head">` + p('M84 62Q74 26 98 22q18 0 26 20M216 62q10-36-14-40-18 0-26 20', v('sun'), 2.4) + p('M92 54q-4-18 8-20M208 54q4-18-8-20', v('rose'), 1.4) + p('M78 92q-2-54 72-56 74 2 72 56-2 54-72 56-70-2-72-56z', v('sun'), 2.4) + p('M110 118q0-22 40-22t40 22q-2 26-40 28-38-2-40-28z', v('cream'), 1.8) + s('M150 42v16M134 46q2 10 8 12M166 46q-2 10-8 12M142 66h16M83 84q10 0 15 6M82 102q9 0 14 5M217 84q-10 0-15 6M218 102q-9 0-14 5') + eye(118) + eye(182) + p('M140 106h20q-2 10-10 12-8-2-10-12z', v('rose'), 1.8) + (down ? s('M150 118v6M132 124q18 16 36 0', 2.6) : s('M150 118v6M128 126q11 9 22-2 11 11 22 2', 2.6) + p('M134 129l3 8 5-6M166 129l-3 8-5-6', '#fff', 1.4)) + s('M96 122l-26-4M96 130l-24 6M204 122l26-4M204 130l24 6', 1.6) + '</g></svg>';
  }
  return { item, room, tiger };
})();
