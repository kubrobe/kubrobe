// The people of the street, drawn in code: one head, many hairstyles, and a few moods they can change into.
const Face = (() => {
  const INK = '#1d2f5e';
  const P = (d, f = 'none', w = 2, s = INK, x = '') => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`, F = (d, f, o = 1) => `<path d="${d}" fill="${f}" opacity="${o}"/>`, L = (d, c, w = 2, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`, E = (x, y, a, b, f, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" opacity="${o}"/>`;
  const puff = (A, f, hi) => A.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 2}" fill="${INK}"/>`).join('') + A.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`).join('') + A.map(([x, y, r]) => L(`M${x - r * .5} ${y - r * .15} q${r * .2} ${-r * .55} ${r * .75} ${-r * .5}`, hi, 1.8, .8)).join('');
  // hair, skin, eyes, clothes. hi = the light on the hair, lo = the shade
  const WHO = {
    me: { hair: 'messy', h: '#2b2f4f', hi: '#5f74b8', eye: '#3f6fe0', top: 'hoodie', t: '#ffffff', t2: '#3f8cff', boy: 1, pack: '#ff7a3d' },
    sua: { hair: 'bob', h: '#4a2f63', hi: '#9a6fc8', eye: '#4f7bf0', top: 'hoodie', t: '#ff7a59', t2: '#ffe066', clip: '#ffd23e' },
    granny: { hair: 'perm', h: '#c9d2e6', hi: '#ffffff', eye: '#6b5a8a', top: 'cardigan', t: '#a55fd0', t2: '#ffe3f0', old: 1, glass: '#d9685c' },
    guard: { hair: 'cap', h: '#7f8aa6', hi: '#b9c2da', eye: '#41588f', top: 'uniform', t: '#2f63c4', t2: '#dbe8ff', cap: '#244a9a', old: 1, boy: 1 },
    jihun: { hair: 'short', h: '#8a5530', hi: '#dca060', eye: '#2f9c86', top: 'vest', t: '#1f8fe0', t2: '#ffffff', boy: 1 },
    keeper: { hair: 'long', h: '#2f4a5f', hi: '#6fa3c4', eye: '#3c9b8a', top: 'cardigan', t: '#2f9c6a', t2: '#fff3d8', glass: '#1d2f5e' },
    barista: { hair: 'bun', h: '#7a3b2e', hi: '#d98263', eye: '#a8642f', top: 'apron', t: '#fff3e0', t2: '#7b4a2c' },
    singer: { hair: 'twin', h: '#ff7fb2', hi: '#ffd0e4', eye: '#8a4fe0', top: 'tee', t: '#7a3fd0', t2: '#ffe066', phones: '#ffd23e' },
    tailor: { hair: 'side', h: '#e6ebf7', hi: '#ffffff', eye: '#4a6a8f', top: 'vest', t: '#2c8c5a', t2: '#fff3d8', old: 1, boy: 1, glass: '#8a5a3c', tape: 1 },
    auntie: { hair: 'perm', h: '#4f2e2a', hi: '#b06a4f', eye: '#7a4420', top: 'apron', t: '#ffd25a', t2: '#e8453c', band: '#e8453c' },
    sky: { hair: 'soft', h: '#8fb4e8', hi: '#e3f1ff', eye: '#5a6fe8', top: 'scarf', t: '#3c4f9a', t2: '#ffd98a' },
    minjun: { hair: 'messy', h: '#3a2f2a', hi: '#8a6a55', eye: '#3f7f5f', top: 'tee', t: '#ffc53a', t2: '#ff7a3d', boy: 1 },
    officer: { hair: 'cap', h: '#2b2f4f', hi: '#5f74b8', eye: '#3a5a9f', top: 'uniform', t: '#24407f', t2: '#eef4ff', cap: '#1d3570', boy: 1 },
    clerk: { hair: 'bun', h: '#3b2a3a', hi: '#8a6a8a', eye: '#5a5fb0', top: 'suit', t: '#4f6fc0', t2: '#ffffff' },
    prof: { hair: 'side', h: '#5f6478', hi: '#aab0c8', eye: '#4a5a7f', top: 'suit', t: '#7a5a46', t2: '#ffffff', boy: 1, glass: '#3a3f5f' },
    driver: { hair: 'cap', h: '#3a2f2a', hi: '#8a6a55', eye: '#6a5040', top: 'vest', t: '#2ca06a', t2: '#ffffff', cap: '#2ca06a', boy: 1 },
    student: { hair: 'soft', h: '#8a4b3a', hi: '#e09a78', eye: '#c0653a', top: 'hoodie', t: '#8fd0ff', t2: '#ffffff' }
  };
  const SKIN = '#ffe0c8', SHADE = '#f6b89c';
  const BACK = {
    bob: w => P('M25 52C20 14 100 14 95 52C98 70 97 86 92 97Q84 101 76 97H44Q36 101 28 97C23 86 22 70 25 52z', w.h), long: w => P('M25 52C20 12 100 12 95 52C98 78 101 100 98 124Q86 130 78 122H42Q34 130 22 124C19 100 22 78 25 52z', w.h),
    bun: w => P('M60 2a14 13 0 1 1 -.1 0z', w.h) + L('M51 11q4-6 11-6', w.hi, 2.4) + P('M27 56C22 16 98 16 93 56L88 78H32z', w.h), twin: w => P('M28 40C6 34 2 62 8 88Q12 104 22 108Q20 92 26 78Q32 62 32 48z', w.h) + P('M92 40C114 34 118 62 112 88Q108 104 98 108Q100 92 94 78Q88 62 88 48z', w.h) + L('M14 58q-3 18 2 32M106 58q3 18-2 32', w.hi, 2.6, .8) + P('M27 56C22 16 98 16 93 56L88 74H32z', w.h),
    short: w => P('M28 60C20 14 100 14 92 60L87 76H33z', w.h), messy: w => P('M26 62L22 50 28 46C26 12 96 12 92 46L98 50 94 62 87 78H33z', w.h), soft: w => P('M25 54C20 14 100 14 95 54C97 68 95 78 91 86L84 82 78 90H42L36 82 29 86C25 78 23 68 25 54z', w.h),
    side: w => P('M28 62C22 18 98 18 92 62L87 72H33z', w.h), cap: w => P('M29 62C26 30 94 30 91 62L87 76H33z', w.h), perm: w => puff([[28, 44, 12], [26, 60, 10], [92, 44, 12], [94, 60, 10], [40, 28, 13], [80, 28, 13], [60, 22, 14]], w.h, w.hi)
  };
  const FRONT = {
    bob: w => P('M30 60C26 26 44 18 60 18C78 18 94 26 90 60Q87 50 84 44Q76 52 66 42Q56 54 40 50Q34 52 30 60z', w.h), long: w => P('M30 64C26 26 44 18 60 18C78 18 94 26 90 64Q88 46 72 34Q66 46 46 50Q34 52 30 64z', w.h),
    bun: w => P('M31 58C26 26 44 19 60 19C78 19 94 26 89 58Q86 46 74 36Q62 40 54 34Q46 48 34 50z', w.h), twin: w => P('M31 60C27 26 44 18 60 18C78 18 93 26 89 60L84 46 76 52 70 42 60 53 51 42 44 52 36 46z', w.h),
    short: w => P('M30 60C26 24 46 16 62 17C82 17 95 30 90 60L85 48 79 52 75 39 65 50 58 38 50 51 43 42 37 54 34 50z', w.h), messy: w => P('M30 60L27 46 31 32 40 22 50 20 56 13 66 18 78 18 84 27 92 34 91 46 90 60 84 47 77 54 73 41 62 53 55 40 46 53 41 45 35 54z', w.h),
    soft: w => P('M30 62C25 24 46 15 63 17C83 18 96 30 90 62Q86 50 78 42Q76 50 70 54Q64 48 62 39Q56 50 46 53Q44 48 44 44Q36 50 30 62z', w.h), side: w => P('M30 56C28 28 46 20 64 20C84 22 93 36 90 56Q86 44 78 38Q56 42 42 32Q36 40 30 56z', w.h),
    cap: w => P('M32 60Q32 52 36 47H84Q88 52 88 60L84 54H36z', w.h) + P('M27 46C25 20 42 12 60 12C78 12 95 20 93 46Q60 36 27 46z', w.cap) + P('M25 47Q60 34 95 47Q92 55 86 54Q60 44 34 54Q28 55 25 47z', w.cap) + P('M60 20l3 5 5 1-4 4 1 5-5-3-5 3 1-5-4-4 5-1z', '#ffd23e', 1.4),
    perm: w => puff([[38, 38, 9], [50, 32, 10], [63, 31, 10], [76, 35, 9], [85, 43, 7], [33, 48, 6]], w.h, w.hi)
  };
  const SHINE = w => /perm|cap/.test(w.hair) ? '' : L('M39 33Q47 25 57 25M64 25q5 0 9 2', w.hi, 3.2, .9);
  const eyes = (w, mood) => [46, 74].map((x, i) => { const s = i ? 1 : -1, y = 64;
    if (mood === 'happy') return L(`M${x - 8} ${y + 2}q8-10 16 0`, INK, 3);
    if (w.old) return L(`M${x - 6.5} ${y}q6.500-7 13 0`, INK, 2.8) + E(x, y + 2, 3, 3.6, w.eye) + E(x, y + 1.4, 2, 2.4, INK) + `<circle cx="${x + 1}" cy="${y + .6}" r="1" fill="#fff"/>` + L(`M${x + s * 7} ${y + 4}l${s * 3} 2`, SHADE, 1.5);
    return `<g class="lid">` + E(x, y + 1, 8, 9.6, '#fff') + E(x + .2, y + 1.4, 6.1, 8.4, w.eye) + `<path d="M${x - 5.9} ${y - .6}a6.100 8.400 0 0 1 12.200 0z" fill="${INK}" opacity=".62"/>` + E(x + .2, y + 1.2, 2.7, 4, INK) + E(x + .2, y + 6.4, 3.4, 2, '#fff', .45) + `<circle cx="${x + 2.4}" cy="${y - 2.6}" r="2.300" fill="#fff"/><circle cx="${x - 2.400}" cy="${y + 4}" r="1.100" fill="#fff"/>` + L(`M${x - 8} ${y - 3}Q${x} ${y - 12.5} ${x + 8} ${y - 3}`, INK, 3.2) + (w.boy ? '' : L(s < 0 ? `M${x - 8} ${y - 3}l-3-2.500` : `M${x + 8} ${y - 3}l3-2.500`, INK, 2.2)) + '</g>'; }).join('');
  const brows = (w, mood) => { const c = w.h === '#c9d2e6' || w.h === '#e6ebf7' ? '#8f9bb8' : w.h, d = mood === 'sad' ? 'M39 50q6-6 12-5M69 45q6-1 12 5' : mood === 'wow' ? 'M39 45q7-5 13-1M68 44q6-4 13 1' : mood === 'mad' ? 'M39 46l13 5M68 51l13-5' : 'M39 49q7-5 13-2M68 47q6-3 13 2'; return L(d, c, w.boy ? 3 : 2.2); };
  const mouth = mood => mood === 'happy' ? P('M51 78Q60 81 69 78Q68 90 60 90Q52 90 51 78z', '#c43d4f', 1.8) + F('M55 86q5-3.500 10 0-2 3.500-5 3.500t-5-3.500z', '#ff8f9c') : mood === 'sad' ? L('M54 84q6-5 12 0', INK, 2.2) : mood === 'wow' ? P('M60 79q5 0 5 5t-5 5-5-5 5-5z', '#c43d4f', 1.8) : mood === 'mad' ? L('M53 83q7-4 14 0', INK, 2.4) : `<g class="mouth"><path class="m0" d="M53 80q7 5.500 14 0" fill="none" stroke="${INK}" stroke-width="2.200" stroke-linecap="round"/><g class="m1">${P('M54 79q6 1.500 12 0-1 8-6 8t-6-8z', '#c43d4f', 1.8)}</g></g>`;
  const TOP = {
    hoodie: w => P('M12 134C14 114 30 106 46 103Q60 114 74 103C90 106 106 114 108 134z', w.t) + P('M42 101Q34 108 42 116Q60 128 78 116Q86 108 78 101Q60 116 42 101z', w.t2) + L('M52 119v10M68 119v10', w.t2 === '#ffffff' ? '#9db4e0' : '#fff', 2.4),
    tee: w => P('M12 134C14 114 30 106 48 102Q60 112 72 102C90 106 106 114 108 134z', w.t) + P('M47 102Q60 116 73 102', 'none', 2) + P('M60 116l3.500 7 7.500 1-5.500 5 1.500 7H53l1.500-7-5.500-5 7.500-1z', w.t2, 1.5),
    cardigan: w => P('M12 134C14 114 30 106 48 102Q60 112 72 102C90 106 106 114 108 134z', w.t2) + P('M12 134C14 114 30 106 46 103Q50 118 56 134z', w.t) + P('M108 134C106 114 90 106 74 103Q70 118 64 134z', w.t) + `<circle cx="51" cy="126" r="2" fill="#fff"/>`,
    vest: w => P('M12 134C14 114 30 106 48 102L60 114 72 102C90 106 106 114 108 134z', w.t2) + P('M26 134V109L46 103 60 128 74 103 94 109V134z', w.t) + P('M46 102L60 114 54 120zM74 102L60 114 66 120z', w.t2, 1.8) + P('M74 120h12v7H74z', '#fff', 1.4),
    apron: w => P('M12 134C14 114 30 106 48 102Q60 112 72 102C90 106 106 114 108 134z', w.t) + P('M38 134V116Q60 122 82 116V134z', w.t2) + L('M38 116L44 103M82 116L76 103', w.t2, 4),
    uniform: w => P('M12 134C14 114 30 106 48 102L60 112 72 102C90 106 106 114 108 134z', w.t) + P('M48 102L60 112 50 120 44 104zM72 102L60 112 70 120 76 104z', w.t2, 1.8) + P('M57 112h6l2 22H55z', INK, 1.2) + P('M78 118h10v6H78z', '#ffd23e', 1.2) + L('M18 116l10-5M102 116l-10-5', '#ffd23e', 2.6),
    suit: w => P('M12 134C14 114 30 106 48 102L60 112 72 102C90 106 106 114 108 134z', w.t) + P('M47 102L60 130 73 102 60 110z', w.t2, 1.8) + P('M47 102L58 132 40 118zM73 102L62 132 80 118z', w.t, 1.8),
    scarf: w => P('M12 134C14 114 30 106 48 102Q60 112 72 102C90 106 106 114 108 134z', w.t) + P('M38 99Q60 116 82 99Q88 108 80 114Q60 124 40 114Q32 108 38 99z', w.t2) + P('M66 116l14-3 2 21H70z', w.t2) + L('M70 128h11M44 110q14 8 30 2', '#e0a04a', 1.8)
  };
  function head(w, mood) {
    return (w.hair === 'side' ? '' : '') + P('M31 60q-7-3-6 5 2 8 8 7zM89 60q7-3 6 5-2 8-8 7z', SKIN) + P('M32 52C32 28 88 28 88 52C89 74 79 86 67 92Q60 95.5 53 92C41 86 31 74 32 52z', SKIN) + F('M34 54Q60 44 86 54L88 44Q60 30 32 44z', SHADE, .55)
      + E(40, 77, 5.5, 3.2, '#ff8f8f', .55) + E(80, 77, 5.5, 3.2, '#ff8f8f', .55) + L('M59 73.500q1.500 1.500 2.500 0', '#d98a70', 1.8) + eyes(w, mood) + brows(w, mood) + mouth(mood)
      + (w.old ? L('M44 84q2-3 1-6M76 84q-2-3-1-6', SHADE, 1.6) : '') + (w.glass ? `<g fill="#fff" fill-opacity=".18" stroke="${w.glass}" stroke-width="2.200"><circle cx="46" cy="65" r="11.500"/><circle cx="74" cy="65" r="11.500"/><path d="M57.500 64q2.500-2 5 0" fill="none"/></g>` : '')
      + FRONT[w.hair](w) + SHINE(w) + (w.clip ? P('M80 40l8-3 2 6-8 3z', w.clip, 1.6) : '') + (w.band ? P('M30 42Q60 18 90 42L88 34Q60 8 32 34z', w.band) + `<g fill="#fff">${[40, 51, 63, 75].map((x, i) => `<circle cx="${x}" cy="${[27, 22, 21, 24][i]}" r="1.800"/>`).join('')}</g>` : '')
      + (w.phones ? `<path d="M28 58C24 6 96 6 92 58" fill="none" stroke="${INK}" stroke-width="8"/><path d="M28 58C24 6 96 6 92 58" fill="none" stroke="${w.phones}" stroke-width="4.500"/>` + P('M22 52h9v20h-9q-4-10 0-20zM98 52h-9v20h9q4-10 0-20z', w.phones) : '');
  }
  const of = id => WHO[id] || WHO.student;
  const top = w => P('M52 84h16v22q-8 8-16 0z', SKIN) + F('M52 92q8 6 16-2v8q-8 6-16 0z', SHADE, .9) + TOP[w.top](w) + (w.tape ? L('M44 104q-3 14-1 30M76 104q3 14 1 30', '#ffe066', 5) + L('M43 112h3M43 120h3M43 128h3M77 112h-3M77 120h-3M77 128h-3', INK, 1) : '');
  // head and shoulders
  const bust = (id, mood = '', label = '') => { const w = of(id); return `<svg class="bust ${mood}" viewBox="0 0 120 134" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><g class="b-all">${BACK[w.hair](w)}${top(w)}<g class="b-head">${head(w, mood)}</g></g></svg>`; };
  // the whole little person, 60 wide and 100 tall, feet on y 98
  function body(id, mood = '', wave) {
    const w = of(id), pant = w.boy ? '#3a5aa8' : '#2c3f78', sleeve = w.top === 'apron' || w.top === 'vest' ? (w.top === 'vest' ? w.t2 : w.t) : w.t;
    const leg = (x, c) => `<g class="${c}">` + P(`M${x - 3.5} 78h7.500v15h-7.500z`, pant, 1.5) + P(`M${x - 5} 98q-.5-6 4-6h4q3 1 2.500 6z`, w.boy ? '#fff' : '#e8453c', 1.5) + '</g>';
    return `<svg class="doll ${mood}" viewBox="0 0 60 100" aria-hidden="true">${E(30, 97.5, 15, 2.6, '#1d2f5e', .22)}<g class="p-all">${w.pack ? P('M17 62q-3 0-3 5v9q0 4 4 4h24q4 0 4-4v-9q0-5-3-5z', w.pack, 1.5) : ''}<g transform="translate(-4.800 1) scale(.58)">${BACK[w.hair](w)}</g>${leg(25.5, 'leg-a')}${leg(34.5, 'leg-b')}`
      + `<g class="arm-b">${P('M38 60q8 3 8 15', 'none', 7.5)}<path d="M38 60q8 3 8 15" fill="none" stroke="${sleeve}" stroke-width="4.800" stroke-linecap="round"/>${`<circle cx="46" cy="76.500" r="2.600" fill="${SKIN}" stroke="${INK}" stroke-width="1.300"/>`}</g>`
      + P('M21 81q-1.500-19 4-24h10q5.500 5 4 24-9 3-18 0z', w.t, 1.5) + (w.top === 'apron' ? P('M24 82V66q6 2 12 0V82q-6 2-12 0z', w.t2, 1.2) : w.top === 'cardigan' ? P('M28 58h4l1 24h-6z', w.t2, 1) : L('M25 80q5 1.500 10 0', w.t2, 2.4))
      + `<g class="arm-a${wave ? ' wave' : ''}">${wave ? `<path d="M22 61q-10-3-9-16" fill="none" stroke="${INK}" stroke-width="7.500" stroke-linecap="round"/><path d="M22 61q-10-3-9-16" fill="none" stroke="${sleeve}" stroke-width="4.800" stroke-linecap="round"/><circle cx="13" cy="43" r="3" fill="${SKIN}" stroke="${INK}" stroke-width="1.300"/>` : `<path d="M22 60q-8 3-8 15" fill="none" stroke="${INK}" stroke-width="7.500" stroke-linecap="round"/><path d="M22 60q-8 3-8 15" fill="none" stroke="${sleeve}" stroke-width="4.800" stroke-linecap="round"/><circle cx="14" cy="76.500" r="2.600" fill="${SKIN}" stroke="${INK}" stroke-width="1.300"/>`}</g>`
      + `<g transform="translate(-4.800 1) scale(.58)" class="p-head">${head(w, mood)}</g></g></svg>`;
  }
  return { bust, body, WHO };
})();
