/**
 * Ajou University in Tashkent, modelled in metres around 69.3385 E, 41.27768 N (x east, z south).
 * Footprints come from Overture Maps / OpenStreetMap; the details were read off the photos on ajou.uz.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { file } from '../atlas';
import { lawn, mixedGround, pavers, pitch, rubber, tarmac } from './surfaces';
import { canvasTexture } from './kit';

/** The land the campus stands on. Mapped streets run along its two long sides. */
export const BASE = [[72, -142], [-58, -138], [-134, -40], [-132, 58], [-44, 124], [126, -16.7]];

const V3 = THREE.Vector3, V2 = THREE.Vector2, M4 = THREE.Matrix4;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rnd() * (b - a);
const pick = (a) => a[(rnd() * a.length) | 0];

// ---------- textures ----------
const canvasOf = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
const texOf = (c, { data = false, repeat = true } = {}) => {
  const t = new THREE.CanvasTexture(c); if (!data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const normalFrom = (hc, strength) => {
  const { width: w, height: h } = hc, d = hc.getContext('2d').getImageData(0, 0, w, h).data;
  return texOf(canvasOf(w, h, (g) => {
    const out = g.createImageData(w, h), H = (x, y) => d[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = -(H(x + 1, y) - H(x - 1, y)) * strength, ny = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      out.data[i] = (nx / l) * 127 + 128; out.data[i + 1] = (ny / l) * 127 + 128; out.data[i + 2] = (1 / l) * 127 + 128; out.data[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  }), { data: true });
};
const speckle = (g, w, h, n, colors, s0, s1) => { for (let i = 0; i < n; i++) { g.fillStyle = pick(colors); g.fillRect(rnd() * w, rnd() * h, rr(s0, s1), rr(s0, s1)); } };

function textures() {
  // cream stone cladding with horizontal grooves, one tile is 3.6 m
  const stone = (paint) => canvasOf(512, 512, (g) => {
    g.fillStyle = paint ? '#e9d7a9' : '#fff'; g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, 5200, paint ? ['rgba(255,249,226,.16)', 'rgba(150,120,70,.09)', 'rgba(255,255,255,.12)'] : ['rgba(0,0,0,.035)'], 1, 5);
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      g.fillStyle = paint ? 'rgba(128,100,56,.42)' : '#3a3a3a'; g.fillRect(0, y, 512, 4);
      g.fillStyle = paint ? 'rgba(255,250,230,.55)' : '#fff'; g.fillRect(0, y + 4, 512, 2);
      for (let x = (row % 2) * 85; x < 512; x += 170) { g.fillStyle = paint ? 'rgba(130,100,60,.2)' : '#888'; g.fillRect(x, y + 4, 2, 60); }
    }
  });
  const noisy = (base, colors, n, size = 512, s0 = 1, s1 = 4) => texOf(canvasOf(size, size, (g) => { g.fillStyle = base; g.fillRect(0, 0, size, size); speckle(g, size, size, n, colors, s0, s1); }));
  const ribs = canvasOf(256, 256, (g) => { g.fillStyle = '#777'; g.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 64) { g.fillStyle = '#fff'; g.fillRect(x, 0, 7, 256); g.fillStyle = '#222'; g.fillRect(x + 7, 0, 4, 256); } });
  const paverC = canvasOf(512, 512, (g) => {
    // 2 m of grey pavers laid in the zigzag seen in front of the entrance
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const band = Math.floor((y + Math.abs((x % 8) - 4)) / 2) % 2, v = (band ? 150 : 178) + rr(-10, 10);
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.fillRect(x * 32, y * 32, 32, 32);
      g.fillStyle = 'rgba(50,46,40,.5)'; g.fillRect(x * 32, y * 32, 32, 2); g.fillRect(x * 32, y * 32, 2, 32);
    }
    speckle(g, 512, 512, 3000, ['rgba(0,0,0,.06)', 'rgba(255,255,255,.08)'], 1, 4);
  });
  const marble = canvasOf(1024, 512, (g) => {
    g.fillStyle = '#e9e7e2'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 420; i++) {
      let x = rnd() * 1100 - 40, y = rnd() * 512; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rr(8, 30); y += rr(-2, 11); g.lineTo(x, y); }
      g.strokeStyle = `rgba(${rnd() < 0.5 ? '96,94,92' : '150,140,120'},${rr(0.12, 0.55)})`; g.lineWidth = rr(1.5, 7); g.stroke();
    }
    g.strokeStyle = 'rgba(100,96,90,.35)'; g.lineWidth = 2; for (let x = 0; x <= 1024; x += 341) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); } for (let y = 0; y <= 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  });
  const blinds = canvasOf(128, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 128, 256); gr.addColorStop(0, '#41586e'); gr.addColorStop(1, '#131c25'); g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 150; y += 14) { g.fillStyle = '#b9b6ac'; g.fillRect(0, y, 128, 9); g.fillStyle = 'rgba(60,60,60,.35)'; g.fillRect(0, y + 9, 128, 5); }
  });
  const room = canvasOf(128, 128, (g) => {
    g.fillStyle = '#4a3320'; g.fillRect(0, 0, 128, 128);
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ffe0a8'); gr.addColorStop(1, '#8a5a30'); g.fillStyle = gr; g.fillRect(8, 6, 112, 90);
    g.fillStyle = 'rgba(50,30,15,.6)'; for (let x = 0; x < 128; x += rr(20, 40)) g.fillRect(x, rr(70, 100), rr(12, 26), 60);
  });
  return {
    stoneMap: texOf(stone(true)), stoneN: normalFrom(stone(false), 2.2), ribsN: normalFrom(ribs, 1.6),
    paver: texOf(paverC), marble: texOf(marble), blinds: texOf(blinds, { repeat: false }), room: texOf(room, { repeat: false }),
    plaster: noisy('#ffffff', ['rgba(0,0,0,.035)', 'rgba(255,255,255,.3)'], 7000),
    granite: noisy('#6e5f57', ['rgba(20,14,12,.4)', 'rgba(190,170,160,.28)'], 9000, 512, 1, 3),
    asphalt: noisy('#43454a', ['rgba(10,10,12,.3)', 'rgba(170,170,175,.18)'], 14000, 512, 1, 3),
    grass: noisy('#55752f', ['rgba(34,62,20,.55)', 'rgba(122,150,62,.45)', 'rgba(150,140,80,.22)'], 16000, 512, 2, 6),
    walk: texOf(canvasOf(512, 512, (g) => { g.fillStyle = '#9f9a91'; g.fillRect(0, 0, 512, 512); speckle(g, 512, 512, 6000, ['rgba(0,0,0,.08)', 'rgba(255,255,255,.14)'], 1, 4); g.fillStyle = 'rgba(70,64,56,.35)'; for (let k = 0; k < 512; k += 128) { g.fillRect(k, 0, 2, 512); g.fillRect(0, k, 512, 2); } })),
    soil: texOf(canvasOf(512, 256, (g) => { [['#3f5a2a', 0, 12], ['#5a4030', 12, 60], ['#6e4f38', 60, 120], ['#4a382c', 120, 180], ['#2e2620', 180, 256]].forEach(([c, a, b]) => { g.fillStyle = c; g.fillRect(0, a, 512, b - a); }); speckle(g, 512, 256, 3500, ['rgba(0,0,0,.22)', 'rgba(255,225,190,.13)'], 2, 9); })),
  };
}

// Leaf, pine needle and juniper clusters drawn with real gaps, used on thousands of small cards.
function foliageTextures() {
  const clear = (draw) => texOf(canvasOf(256, 256, draw), { repeat: false });
  const leaves = clear((g) => {
    for (let i = 0; i < 260; i++) {
      const a = rnd() * 7, d = Math.sqrt(rnd()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      g.save(); g.translate(x, y); g.rotate(rnd() * 7); g.fillStyle = `rgb(${rr(56, 112)},${rr(88, 138)},${rr(32, 62)})`;
      g.beginPath(); g.ellipse(0, 0, rr(9, 15), rr(5, 8), 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,60,15,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); g.restore();
    }
  });
  const needles = clear((g) => {
    for (let i = 0; i < 70; i++) {
      const a = rnd() * 7, d = Math.sqrt(rnd()) * 84, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      for (let k = 0; k < 26; k++) { const b = rnd() * 7, l = rr(16, 34); g.strokeStyle = `rgb(${rr(45, 100)},${rr(85, 135)},${rr(40, 66)})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
    }
  });
  const juniper = clear((g) => {
    for (let i = 0; i < 1100; i++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * 116; g.fillStyle = `rgb(${rr(48, 104)},${rr(100, 150)},${rr(40, 72)})`; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, rr(3, 9), rr(2, 4), rnd() * 7, 0, 7); g.fill(); }
  });
  return { leaves, needles, juniper };
}

// ---------- the campus ----------
function build(scene, env, font, ctx) {
  const T = textures(), F = foliageTextures();
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const shiny = (color, roughness, metalness, envI = 1) => mat(color, { roughness, metalness, envMap: env, envMapIntensity: envI });
  const M = {
    stone: mat('#ffffff', { map: T.stoneMap, normalMap: T.stoneN }),
    stoneDorm: mat('#fff4e6', { map: T.stoneMap, normalMap: T.stoneN }),
    plaster: mat('#cfc8bb', { map: T.plaster }),
    trim: mat('#f3f0e8', { map: T.plaster, roughness: 0.6 }),
    roof: mat('#7c2a40', { roughness: 0.5, metalness: 0.25, normalMap: T.ribsN, envMap: env, envMapIntensity: 0.6 }),
    ridge: mat('#642135', { roughness: 0.45, metalness: 0.3 }),
    red: mat('#b4584f', { map: T.plaster }),
    granite: mat('#ffffff', { map: T.granite, roughness: 0.35, envMap: env, envMapIntensity: 0.4 }),
    plinth: mat('#cfc3b8', { map: T.granite, roughness: 0.7 }),
    brown: mat('#5b3a28', { roughness: 0.45, metalness: 0.2 }),
    pvc: mat('#eeece6', { roughness: 0.35 }),
    white: mat('#f0ede6', { roughness: 0.35 }),
    dark: shiny('#24282d', 0.35, 0.6, 0.6),
    black: mat('#141517', { roughness: 0.6 }),
    steel: shiny('#c9ced4', 0.18, 1, 1),
    pole: mat('#8d9298', { roughness: 0.4, metalness: 0.6 }),
    concrete: mat('#b9b3a8', { map: T.plaster }),
    gold: shiny('#b8902f', 0.22, 1, 1.2),
    blue: mat('#1c2a9e', { roughness: 0.35, metalness: 0.25 }),
    marble: mat('#ffffff', { map: T.marble, roughness: 0.22, envMap: env, envMapIntensity: 0.35 }),
    glass: shiny('#8fb0d2', 0.04, 0.95, 2.1),
    glass2: shiny('#64839f', 0.06, 0.92, 1.8),
    glassBlue: shiny('#5a93ee', 0.05, 0.92, 2),
    porchGlass: mat('#8aa6c2', { roughness: 0.03, metalness: 0.92, envMap: env, envMapIntensity: 2.4, emissive: '#ffffff', emissiveMap: T.room, emissiveIntensity: 0.09 }),
    clear: new THREE.MeshStandardMaterial({ color: '#9fc4cc', roughness: 0.03, metalness: 0.7, transparent: true, opacity: 0.45, envMap: env, envMapIntensity: 1.6 }),
    blinds: mat('#ffffff', { map: T.blinds, roughness: 0.14, metalness: 0.35, envMap: env, envMapIntensity: 0.8 }),
    lit: mat('#2a2018', { emissive: '#ffffff', emissiveMap: T.room, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2 }),
    paver: mat('#ffffff', { map: T.paver, roughness: 0.8 }),
    walk: mat('#ffffff', { map: T.walk, roughness: 0.9 }),
    asphalt: mat('#ffffff', { map: T.asphalt, roughness: 0.92 }),
    grass: mat('#c9c3a4', { map: T.grass, roughness: 1 }),
    paint: mat('#e9e6da', { roughness: 0.6 }),
    court: mat('#c87a6a', { map: T.plaster }),
    turf: mat('#c9e0a8', { map: T.grass }),
    track: mat('#d99a92', { map: T.plaster }),
    trunk: mat('#62493a', { map: T.granite }),
    bark: mat('#a89886', { map: T.granite }),
    wood: mat('#7a4a2c', { roughness: 0.55 }),
    lamp: mat('#fff8ea', { emissive: '#ffdcae', emissiveIntensity: 1.5, roughness: 0.2 }),
    tail: mat('#7a1414', { emissive: '#ff2a1a', emissiveIntensity: 0.6, roughness: 0.3 }),
    head: shiny('#e8eef2', 0.05, 0.9, 1.5),
  };

  // the ground is worked out in the shader, like the streets around it
  const { noise, ground } = ctx;
  Object.assign(M, { paver: pavers(noise), asphalt: tarmac(noise, ground), grass: lawn(noise, ground), turf: pitch(noise, [0.42, 0.907]), court: rubber(noise, '#8a4434'), track: rubber(noise, '#7d4236') });

  // Geometry is collected per material and merged once, so the whole campus stays a few dozen draw calls.
  const buckets = new Map();
  const put = (geo, m, mx) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (mx) g.applyMatrix4(mx);
    g.clearGroups();
    (buckets.get(m) || buckets.set(m, []).get(m)).push(g);
  };
  const place = (x, y, z, ry = 0, parent) => { const m = new M4().makeRotationY(ry).setPosition(x, y, z); return parent ? parent.clone().multiply(m) : m; };
  const bx = (m, w, h, d, x, y, z, mx, rz = 0, ry = 0, rxx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d); if (rxx) g.rotateX(rxx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); put(g, m, mx);
  };
  const cyl = (m, r0, r1, h, x, y, z, mx, seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(x, y, z); put(g, m, mx); };
  const rod = (m, a, b, r, mx, seg = 6) => {
    const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate(...A.add(B).multiplyScalar(0.5).toArray()); put(g, m, mx);
  };
  // flat polygon given by points with three or four corners
  const face = (m, pts, uvs, mx) => {
    const idx = pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(idx.flatMap((i) => pts[i]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(idx.flatMap((i) => uvs[i]), 2));
    g.computeVertexNormals(); put(g, m, mx);
  };
  const ground2 = (m, pts, y, tile = 4) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new V2(x, -z))));
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, -p.getZ(i) / tile + 99);
    put(g, m);
  };
  const strip = (m, a, b, w, y, tile = 4) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2);
    ground2(m, [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y, tile);
  };
  const flatLine = (m, a, b, w, y, h = 0.02) => { const dx = b[0] - a[0], dz = b[1] - a[1]; bx(m, Math.hypot(dx, dz), h, w, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, undefined, 0, -Math.atan2(dz, dx)); };
  const raised = (str, size, depth, m, mx, maxW) => {
    const g = new TextGeometry(str, { font, size, depth, curveSegments: 5, bevelEnabled: false });
    g.computeBoundingBox(); const b = g.boundingBox;
    g.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, 0);
    const w = b.max.x - b.min.x; if (maxW && w > maxW) g.scale(maxW / w, 1, 1);
    put(g, m, mx);
  };

  // ---------- the land under it all: thin grass, bare earth, leaves ----------
  {
    const w = 270, d = 276, at = [-4, -9], px = ctx.fine ? 6 : 3;
    const paint = (draw) => { const t = canvasTexture(w * px, d * px, (g) => { g.setTransform(px, 0, 0, px, (w / 2 - at[0]) * px, (d / 2 - at[1]) * px); g.lineCap = g.lineJoin = 'round'; draw(g); }, false, false); t.flipY = false; return t; };
    const path = (g, p, k = 1) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x * k, z * k)); };
    const worn = [[[-126, -34], [-124, 50], [-50, 112]], [[-54, -128], [-8, -126], [40, -132]], [[-60, -56], [-4, -80], [48, -98], [70, -104]], [[44, -128], [48, -100]], [[-58, -62], [-60, -118]]];
    const where = paint((g) => {
      for (let i = 0; i < 6; i++) { g.globalAlpha = 0.34; g.fillStyle = '#000'; path(g, BASE, 1 - i * 0.012); g.closePath(); g.fill(); }
      g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; g.strokeStyle = '#0f0';
      for (const q of worn) for (const k of [2.6, 1.7]) { g.lineWidth = k; path(g, q); g.stroke(); }
    });
    const more = paint((g) => { g.fillStyle = '#000'; g.fillRect(-400, -400, 800, 800); g.strokeStyle = '#b00'; g.globalAlpha = 0.45; for (const q of [[[-30, 96], [-103, 49]], [[-104, 38], [-104, -18]], [[-56, -50], [66, -100]], [[-112, -20], [-90, 28]], [[-98, -88], [-58, -60]]]) for (const k of [7, 4.5]) { g.lineWidth = k; path(g, q); g.stroke(); } });
    const land = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2).translate(at[0], 0.012, at[1]), mixedGround(noise, ground, where, more, [w, d], at));
    land.receiveShadow = true; scene.add(land);
  }

  // ---------- paving, lawns ----------
  ground2(M.paver, [[97, -13], [62, 14], [30, 20], [-6, 10], [-16, -18], [22, -62], [76, -84], [92, -53], [101, -40], [103, -24]], 0.03, 2);
  ground2(M.paver, [[99, -46], [110.6, -44], [116.5, -29], [101, -26]], 0.12, 2);
  const lawns = [
    [[30, -44], [46, -50], [52, -38], [36, -30]], [[6, -40], [24, -48], [30, -34], [12, -26]],
    [[84, -16], [97, -20], [101, -10], [82, 4], [66, 6], [68, 0], [88, -8]],
    [[-20, -6], [-6, 14], [-24, 24], [-34, 2]], [[-2, 24], [22, 34], [-20, 72], [-42, 50]],
    [[-80, -36], [-60, -52], [-52, -44], [-72, -24]], [[-118, -20], [-86, -24], [-84, 34], [-116, 44]],
    [[56, -96], [70, -101], [86, -62], [80, -60]],
  ];
  lawns.forEach((l, k) => {
    ground2(M.grass, l, 0.09, 4);
    if (k < 6) l.forEach((a, i) => { const b = l[(i + 1) % l.length]; flatLine(M.concrete, a, b, 0.28, 0.1, 0.2); });
  });
  for (const [a, b, w] of [[[-20, -21], [-20, 4], 4], [[-20, 4], [-10, 16], 4], [[-10, 16], [30, 20], 4], [[-20, -21], [72, -92], 4], [[-36, 14], [-12, 4], 3], [[-58, 58], [-2, 34], 5], [[-2, 34], [62, 12], 5]]) strip(M.walk, a, b, w, 0.05 + rnd() * 0.012, 3);
  // pavements beside the two mapped streets, with a kerb and a strip of planting
  const [NE, E, S] = [BASE[0], BASE[5], BASE[4]];
  for (const [a, b] of [[NE, E], [E, S]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], off = (p, k) => [p[0] + n[0] * k, p[1] + n[1] * k];
    ground2(M.paver, [off(a, 0), off(b, 0), off(b, 3.4), off(a, 3.4)], 0.075, 2);
    for (const k of [0, 3.4]) flatLine(M.concrete, off(a, k), off(b, k), k ? 0.14 : 0.3, 0.05, k ? 0.12 : 0.24);
  }
  // parking on the south-east side
  ground2(M.asphalt, [[98, 4], [26, 62], [8, 46], [78, -8]], 0.07, 6);
  for (let t = 0; t <= 1.001; t += 1 / 22) {
    flatLine(M.paint, [98 - 72 * t, 4 + 58 * t], [93 - 72 * t, -2 + 58 * t], 0.14, 0.085);
    flatLine(M.paint, [83 - 68 * t, -9 + 54 * t], [78 - 68 * t, -15 + 54 * t], 0.14, 0.085);
  }
  // courts, pitch and running track on the north-west side
  ground2(M.track, [[-52.6, -102.4], [-33.4, -60.8], [-8.6, -71.4], [-27.8, -113]], 0.05);
  ground2(M.turf, [[-47.7, -103.8], [-32.3, -67.2], [-14.1, -74.8], [-29.5, -111.4]], 0.07, 5);
  ground2(M.turf, [[-9.4, -82.5], [4.5, -88.2], [-6.1, -114.2], [-20, -108.5]], 0.07, 5);
  ground2(M.court, [[5.5, -117.8], [13.9, -95.7], [24.2, -99.6], [15.8, -121.7]], 0.07);
  ground2(M.court, [[22.1, -124.6], [30.5, -102.5], [40.8, -106.4], [32.4, -128.5]], 0.075);
  for (const q of [[[7.6, -115.6], [14.6, -97.6], [22.1, -100.5], [15.1, -118.5]], [[24.2, -122.4], [31.2, -104.4], [38.7, -107.3], [31.7, -125.3]], [[-44.9, -102.6], [-31.2, -70], [-16.9, -76], [-30.7, -108.6]]]) q.forEach((a, i) => flatLine(M.paint, a, q[(i + 1) % 4], 0.22, 0.085));
  flatLine(M.paint, [-38, -86.3], [-23.8, -92.3], 0.22, 0.086);
  { const g = new THREE.RingGeometry(5.6, 5.85, 48); g.rotateX(-Math.PI / 2); g.translate(-30.9, 0.09, -89.3); put(g, M.paint); }
  for (const [x, z, s] of [[-45.2, -101.5, 1], [-16.6, -77.1, -1]]) {
    const mx = place(x, 0, z, 0.4);
    for (const dz of [-3.6, 3.6]) rod(M.white, [0, 0, dz], [0, 2.4, dz], 0.1, mx);
    rod(M.white, [0, 2.4, -3.6], [0, 2.4, 3.6], 0.1, mx);
    for (let dz = -3.6; dz <= 3.6; dz += 0.9) rod(M.white, [0, 2.4, dz], [-s * 1.2, 0, dz], 0.025, mx, 4);
  }

  // ---------- buildings ----------
  const rect = (a, b, c) => {
    const A = new V2(...a), U = new V2(...b).sub(A), D = new V2(...c).sub(A);
    const len = U.length(), u = U.clone().normalize();
    let v = new V2(-u.y, u.x); if (v.dot(D) < 0) v.negate();
    const wid = D.dot(v), c0 = A.clone().addScaledVector(u, len / 2).addScaledVector(v, wid / 2);
    const R = { cx: c0.x, cz: c0.y, len, wid, ang: -Math.atan2(u.y, u.x) };
    R.m = place(R.cx, 0, R.cz, R.ang); return R;
  };
  // one wall with real openings: reveals, recessed glass, frames, mullions and sills
  const facade = (len, h, open, st, mx) => {
    const uniq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
    const xs = uniq([-len / 2, len / 2, ...open.flatMap((o) => [o.x0, o.x1])]), ys = uniq([0, h, ...open.flatMap((o) => [o.y0, o.y1])]);
    const uv = (x, y) => [(x + 40) / 3.6, y / 3.6];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (open.some((o) => cx > o.x0 && cx < o.x1 && cy > o.y0 && cy < o.y1)) continue;
      const p = [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]];
      face(st.wall, p.map(([x, y]) => [x, y, 0]), p.map(([x, y]) => uv(x, y)), mx);
    }
    const D = 0.34;
    for (const o of open) {
      const { x0, x1, y0, y1 } = o, w = x1 - x0, hh = y1 - y0, q = [[0, 0], [D / 3.6, 0], [D / 3.6, 0.3], [0, 0.3]];
      face(st.wall, [[x0, y0, 0], [x0, y0, -D], [x0, y1, -D], [x0, y1, 0]], q, mx);
      face(st.wall, [[x1, y0, -D], [x1, y0, 0], [x1, y1, 0], [x1, y1, -D]], q, mx);
      face(st.wall, [[x0, y0, 0], [x1, y0, 0], [x1, y0, -D], [x0, y0, -D]], q, mx);
      face(st.wall, [[x0, y1, -D], [x1, y1, -D], [x1, y1, 0], [x0, y1, 0]], q, mx);
      const roll = rnd(), glass = o.glass || (roll < 0.1 ? M.lit : roll < 0.3 ? M.blinds : roll < 0.65 ? M.glass : M.glass2);
      face(glass, [[x0, y0, -D + 0.02], [x1, y0, -D + 0.02], [x1, y1, -D + 0.02], [x0, y1, -D + 0.02]], [[0, 0], [1, 0], [1, 1], [0, 1]], mx);
      const fr = o.frame || st.frame, z = -D + 0.09, t = 0.09;
      bx(fr, w, t, 0.1, x0 + w / 2, y0 + t / 2, z, mx); bx(fr, w, t, 0.1, x0 + w / 2, y1 - t / 2, z, mx);
      bx(fr, t, hh, 0.1, x0 + t / 2, y0 + hh / 2, z, mx); bx(fr, t, hh, 0.1, x1 - t / 2, y0 + hh / 2, z, mx);
      const cols = o.cols ?? st.cols, rows = o.rows ?? st.rows;
      for (let c = 1; c < cols; c++) bx(fr, 0.06, hh, 0.07, x0 + (w * c) / cols, y0 + hh / 2, z - 0.01, mx);
      for (let r = 1; r < rows; r++) bx(fr, w, 0.06, 0.07, x0 + w / 2, y0 + hh * (rows === 2 ? 0.68 : r / rows), z - 0.01, mx);
      if (!o.noSill) bx(M.trim, w + 0.24, 0.1, D + 0.12, x0 + w / 2, y0 - 0.05, -D / 2 + 0.07, mx);
    }
  };
  const gridOpenings = (len, h, floors, st, skip) => {
    const fh = (h - 1.4) / floors, bays = Math.max(1, Math.floor((len - 1.6) / st.bay)), left = -(bays * st.bay) / 2, out = [];
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      const x0 = left + b * st.bay + (st.bay - st.ww) / 2, y0 = 1 + f * fh + (fh - st.wh * fh) / 2, o = { x0, x1: x0 + st.ww, y0, y1: y0 + st.wh * fh, bay: b, floor: f };
      if (!skip?.some((s) => o.x1 > s.x0 && o.x0 < s.x1 && o.y1 > s.y0 && o.y0 < s.y1)) out.push(o);
    }
    return out;
  };
  // faces: 0 local +z, 1 local -z, 2 local +x, 3 local -x
  const walls = (R, h, floors, st, extra = {}) => {
    const { len: L, wid: W, m: mx } = R;
    [[L, 0, W / 2, 0], [L, 0, -W / 2, Math.PI], [W, L / 2, 0, Math.PI / 2], [W, -L / 2, 0, -Math.PI / 2]].forEach(([len, x, z, ry], i) => {
      const fm = place(x, 0, z, ry, mx), e = extra[i] || {};
      const open = e.only || [...gridOpenings(len, h, floors, st, e.skip), ...(e.add || [])];
      facade(len, h, open, st, fm);
      if (st.strip) for (let b = 1; b < Math.floor((len - 1.6) / st.bay); b += 2) {
        const bays = Math.floor((len - 1.6) / st.bay), c = -(bays * st.bay) / 2 + (b + 0.5) * st.bay;
        for (let f = 0; f < floors; f++) { const fh = (h - 1.4) / floors, wh = st.wh * fh; bx(M.red, st.ww + 0.3, fh - wh - 0.02, 0.09, c, 1 + f * fh, 0.045, fm); }
        for (const s of [-1, 1]) bx(M.red, 0.18, h - 1.2, 0.09, c + s * (st.ww / 2 + 0.24), h / 2 + 0.4, 0.045, fm);
      }
    });
    // plinth, cornice, gutter and corner stones
    for (const [len, x, z, ry] of [[L, 0, W / 2, 0], [L, 0, -W / 2, Math.PI], [W, L / 2, 0, Math.PI / 2], [W, -L / 2, 0, -Math.PI / 2]]) {
      const fm = place(x, 0, z, ry, mx);
      bx(M.plinth, len + 0.3, 0.95, 0.16, 0, 0.47, 0.05, fm);
      bx(M.trim, len + 0.5, 0.22, 0.3, 0, h - 0.42, 0.1, fm);
      bx(M.trim, len + 0.9, 0.42, 0.55, 0, h + 0.02, 0.18, fm);
      bx(M.ridge, len + 1.2, 0.14, 0.2, 0, h + 0.28, 0.55, fm);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      bx(M.trim, 0.42, h - 0.4, 0.42, sx * (L / 2 - 0.08), h / 2, sz * (W / 2 - 0.08), mx);
      cyl(M.ridge, 0.09, 0.09, h, sx * (L / 2 - 0.55), h / 2, sz * (W / 2 + 0.16), mx, 8);
      bx(M.ridge, 0.28, 0.3, 0.28, sx * (L / 2 - 0.55), h - 0.05, sz * (W / 2 + 0.22), mx);
    }
    bx(M.plaster, L - 0.2, 0.2, W - 0.2, 0, h - 0.1, 0, mx);
  };
  const hip = (R, y, rise, over = 0.7, o = {}) => {
    const L = o.L ?? R.len, W = o.W ?? R.wid, l = L / 2 + over, w = W / 2 + over, k = Math.max(0.1, l - w), mx = R.m;
    const s = Math.hypot(w, rise) / 1.2, e = Math.hypot(l - k, rise) / 1.2, u = (v) => v / 1.2;
    face(M.roof, [[-l, y, w], [l, y, w], [k, y + rise, 0], [-k, y + rise, 0]], [[u(-l), 0], [u(l), 0], [u(k), s], [u(-k), s]], mx);
    face(M.roof, [[l, y, -w], [-l, y, -w], [-k, y + rise, 0], [k, y + rise, 0]], [[u(-l), 0], [u(l), 0], [u(k), s], [u(-k), s]], mx);
    face(M.roof, [[l, y, w], [l, y, -w], [k, y + rise, 0]], [[u(-w), 0], [u(w), 0], [0, e]], mx);
    face(M.roof, [[-l, y, -w], [-l, y, w], [-k, y + rise, 0]], [[u(-w), 0], [u(w), 0], [0, e]], mx);
    rod(M.ridge, [-k, y + rise, 0], [k, y + rise, 0], 0.2, mx, 8);
    for (let x = -k + 0.4; x < k; x += 1.15) for (const sz of [-1, 1]) rod(M.ridge, [x, y + 0.04, sz * w], [x, y + rise + 0.02, 0], 0.045, mx, 3);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(M.ridge, [sx * l, y + 0.03, sz * w], [sx * k, y + rise, 0], 0.13, mx);
    for (let x = -k + 3; x < k - 2; x += 9) for (const sz of [1]) {
      // little triangular attic vents
      const z = sz * w * 0.55, yy = y + rise * 0.45;
      face(M.dark, [[x - 0.7, yy, z + sz * 0.55], [x + 0.7, yy, z + sz * 0.55], [x, yy + 0.9, z + sz * 0.55]], [[0, 0], [1, 0], [0.5, 1]], mx);
      face(M.ridge, [[x - 0.85, yy - 0.05, z + sz * 0.65], [x, yy + 1.02, z + sz * 0.65], [x, yy + 1.02, z - 0.7], [x - 0.85, yy - 0.05, z + 0.2]], [[0, 0], [1, 0], [1, 1], [0, 1]], mx);
      face(M.ridge, [[x, yy + 1.02, z + sz * 0.65], [x + 0.85, yy - 0.05, z + sz * 0.65], [x + 0.85, yy - 0.05, z + 0.2], [x, yy + 1.02, z - 0.7]], [[0, 0], [1, 0], [1, 1], [0, 1]], mx);
    }
    if (o.rail) for (const sz of [-1, 1]) {
      for (let x = -l + 0.3; x <= l - 0.3; x += 1.4) rod(M.dark, [x, y + 0.1, sz * (w - 0.12)], [x, y + 1, sz * (w - 0.12)], 0.035, mx, 4);
      for (const hh of [0.62, 1]) rod(M.dark, [-l + 0.3, y + hh, sz * (w - 0.12)], [l - 0.3, y + hh, sz * (w - 0.12)], 0.035, mx, 4);
    }
  };
  // a small flat canopy on cables over a glass door
  const doorway = (fm, x, w = 4.6) => {
    bx(M.white, w, 0.35, 2.2, x, 3.7, 1.1, fm); bx(M.dark, w + 0.05, 0.08, 2.25, x, 3.9, 1.1, fm);
    for (const s of [-1, 1]) rod(M.steel, [x + s * (w / 2 - 0.3), 5.3, 0], [x + s * (w / 2 - 0.3), 3.9, 2], 0.025, fm, 4);
    bx(M.porchGlass, w - 1.2, 2.9, 0.1, x, 1.75, 0.06, fm);
    for (let i = 0; i <= 3; i++) bx(M.dark, 0.09, 2.9, 0.14, x - (w - 1.2) / 2 + ((w - 1.2) * i) / 3, 1.75, 0.09, fm);
    bx(M.dark, w - 1.1, 0.12, 0.16, x, 3.2, 0.1, fm);
    for (const s of [-1, 1]) rod(M.steel, [x + s * 0.12, 1.05, 0.22], [x + s * 0.12, 1.75, 0.22], 0.03, fm, 6);
    bx(M.granite, w, 0.18, 1.6, x, 0.09, 0.9, fm); bx(M.granite, w - 0.6, 0.18, 1, x, 0.27, 0.6, fm);
  };

  // 2: middle block, two tall floors
  const st2 = { wall: M.stone, frame: M.brown, cols: 3, rows: 2, bay: 3.6, ww: 1.9, wh: 0.68 };
  const r2 = rect([-10.8, -15.1], [40.3, -36.2], [-2.7, 4.6]);
  walls(r2, 9.6, 2, st2, { 0: { skip: [{ x0: -3, x1: 3, y0: 0, y1: 4.6 }] } });
  doorway(place(0, 0, r2.wid / 2, 0, r2.m), 0);
  hip(r2, 9.9, 4.2);

  // 3: four floors, tall blue curtain wall and the arched stair window
  const st3 = { wall: M.stone, frame: M.brown, cols: 4, rows: 2, bay: 3.3, ww: 2.35, wh: 0.6 };
  const r3 = rect([27.9, -46.9], [77.9, -67.5], [23, -58.8]);
  {
    const L = r3.len, south = Math.cos(r3.ang) > 0 ? 0 : 1;
    const cx = -L / 2 + L * 0.24, ax = -L / 2 + L * 0.62, top = 14.8 - 0.7;
    const curtain = { x0: cx - 3.6, x1: cx + 3.6, y0: 1, y1: top, cols: 6, rows: 9, glass: M.glassBlue, frame: M.pvc };
    const arch = { x0: ax - 1.7, x1: ax + 1.7, y0: 4.6, y1: 11.9, cols: 3, rows: 8, glass: M.glassBlue, frame: M.pvc, noSill: true };
    walls(r3, 14.8, 4, st3, { [south]: { skip: [curtain, { x0: ax - 2.9, x1: ax + 2.9, y0: 0, y1: 14.8 }], add: [curtain, arch] } });
    const fm = place(0, 0, (south ? -1 : 1) * (r3.wid / 2), south ? Math.PI : 0, r3.m);
    // white surround of the curtain wall
    for (const s of [-1, 1]) bx(M.white, 0.35, top - 0.8, 0.24, cx + s * 3.77, (top + 1) / 2, 0.08, fm);
    bx(M.white, 7.9, 0.35, 0.24, cx, top + 0.17, 0.08, fm); bx(M.white, 7.9, 0.35, 0.24, cx, 0.95, 0.08, fm);
    // arched head of the stair window
    const half = new THREE.CircleGeometry(1.7, 32, 0, Math.PI); half.translate(ax, 11.9, 0.03); put(half, M.glassBlue, fm);
    const ring = new THREE.TorusGeometry(1.78, 0.13, 6, 32, Math.PI); ring.translate(ax, 11.9, 0.06); put(ring, M.white, fm);
    for (const a of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) rod(M.pvc, [ax, 11.9, 0.07], [ax + Math.cos(a) * 1.7, 11.9 + Math.sin(a) * 1.7, 0.07], 0.04, fm, 4);
    for (const s of [-1, 1]) bx(M.white, 0.26, 7.3, 0.18, ax + s * 1.8, 8.25, 0.06, fm);
    doorway(fm, ax, 5);
  }
  hip(r3, 15.1, 3.6, 0.7, { rail: true });

  // links between the blocks
  for (const [a, b, c] of [[[45.3, -23.9], [57.5, -28.9], [43.6, -28.3]], [[55.7, -33.3], [51.2, -56.6], [61.5, -35.2]]]) {
    const R = rect(a, b, c); walls(R, 6.4, 2, { wall: M.stone, frame: M.brown, cols: 2, rows: 2, bay: 2.6, ww: 1.5, wh: 0.6 }); hip(R, 6.7, 1.3, 0.35);
  }

  // 4: main hall with the entrance, facing the street
  const r4 = rect([72.7, -47.9], [90.5, -4.9], [53, -39.8]);
  const st4 = { wall: M.stone, frame: M.brown, cols: 3, rows: 4, bay: 3.9, ww: 1.9, wh: 0.76 };
  const east = Math.sin(r4.ang) > 0 ? 1 : -1; // which local z side looks at the street
  const north = Math.sin(r4.ang) > 0 ? 1 : -1; // which local x end points north
  const eastFace = east > 0 ? 0 : 1, southEnd = north > 0 ? 3 : 2;
  const porchX = north * (r4.len / 2 - 9), ex = porchX * east; // porch centre in that face's own x
  {
    const h = 10.4;
    const endW = r4.wid, sgn = southEnd === 3 ? 1 : -1; // tall windows sit on the far side of the south end
    walls(r4, h, 2, st4, {
      [eastFace]: { skip: [{ x0: ex - 7.2, x1: ex + 7.2, y0: 0, y1: 5.6 }, { x0: ex - 2.6, x1: ex + 2.6, y0: 0, y1: h }] },
      [southEnd]: { only: gridOpenings(endW, h, 2, st4).filter((o) => sgn * o.x0 < -3.4) },
    });
    // pilasters and the white fascia with its row of small blocks
    for (let f = 0; f < 4; f++) {
      const len = f < 2 ? r4.len : r4.wid, z = f < 2 ? r4.wid / 2 : r4.len / 2, x = f === 2 ? r4.len / 2 : f === 3 ? -r4.len / 2 : 0;
      const fm = place(f < 2 ? 0 : x, 0, f < 2 ? (f ? -z : z) : 0, [0, Math.PI, Math.PI / 2, -Math.PI / 2][f], r4.m);
      if (f < 2) {
        const bays = Math.floor((len - 1.6) / st4.bay);
        for (let b = 0; b <= bays; b++) {
          const px = -(bays * st4.bay) / 2 + b * st4.bay;
          if (f === eastFace && Math.abs(px - ex) < 7.4) continue;
          bx(M.stone, 0.62, h - 1.4, 0.26, px, (h + 0.5) / 2, 0.12, fm); bx(M.trim, 0.82, 0.3, 0.36, px, h - 0.75, 0.15, fm); bx(M.plinth, 0.82, 0.4, 0.36, px, 1.1, 0.15, fm);
        }
      }
      bx(M.trim, len + 0.9, 1.5, 0.5, 0, h + 0.95, 0.06, fm);
      bx(M.trim, len + 1.3, 0.24, 0.75, 0, h + 1.8, 0.14, fm);
      bx(M.trim, len + 1.1, 0.18, 0.62, 0, h + 0.18, 0.12, fm);
      for (let px = -len / 2 + 0.3; px <= len / 2 - 0.3; px += 0.5) bx(M.trim, 0.22, 0.24, 0.2, px, h - 0.12, 0.2, fm);
    }
    const front = place(0, 0, east * (r4.wid / 2), east > 0 ? 0 : Math.PI, r4.m);
    raised('TOSHKENT SHAHRIDAGI ADJU UNIVERSITETI', 0.86, 0.14, M.blue, place(Math.max(-r4.len / 2 + 13, Math.min(r4.len / 2 - 13, ex - 6)), h + 0.98, 0.31, 0, front), 25);
    hip(r4, h + 1.7, 3.4, 0, { L: r4.len - 1, W: r4.wid - 1.2 });

    // the glass porch, its canopy and steps
    const P = place(ex, 0, 0, 0, front), depth = 4.2, pw = 13.6;
    bx(M.porchGlass, pw, 3.45, depth - 0.1, 0, 2.22, depth / 2, P);
    for (let x = -pw / 2; x <= pw / 2 + 0.01; x += pw / 12) bx(M.dark, 0.09, 3.5, 0.12, x, 2.22, depth, P);
    for (const y of [0.55, 2.95, 3.9]) bx(M.dark, pw + 0.1, 0.11, 0.13, 0, y, depth, P);
    for (const s of [-1, 1]) { for (let z = 0; z <= depth; z += depth / 4) bx(M.dark, 0.12, 3.5, 0.09, (s * pw) / 2, 2.22, z, P); for (const y of [0.55, 2.95, 3.9]) bx(M.dark, 0.13, 0.11, depth, (s * pw) / 2, y, depth / 2, P); }
    bx(M.granite, pw + 0.2, 0.55, depth + 0.1, 0, 0.27, depth / 2, P);
    // double door
    bx(M.brown, 2.7, 0.12, 0.2, 0, 3.05, depth + 0.03, P);
    for (const x of [-1.3, 0, 1.3]) bx(M.brown, 0.13, 2.5, 0.18, x, 1.8, depth + 0.03, P);
    for (const s of [-1, 1]) rod(M.steel, [s * 0.18, 1.35, depth + 0.2], [s * 0.18, 2.15, depth + 0.2], 0.035, P);
    // canopy
    bx(M.white, 16, 1.45, depth + 1.4, 0, 4.68, (depth + 1.4) / 2, P);
    bx(M.trim, 16.3, 0.16, depth + 1.55, 0, 5.45, (depth + 1.4) / 2, P);
    bx(M.ridge, 15.4, 0.1, depth + 0.9, 0, 5.57, (depth + 1.4) / 2, P);
    for (let x = -6.8; x <= 6.81; x += 2.27) bx(M.lamp, 0.32, 0.05, 0.32, x, 3.94, depth + 0.75, P);
    raised('AJOU UNIVERSITY IN TASHKENT', 0.82, 0.16, M.blue, place(0, 4.68, depth + 1.4, 0, P), 14.6);
    for (let i = 0; i < 3; i++) bx(M.granite, 9.6 + i * 0.9, 0.18, 0.55, 0, 0.45 - i * 0.18, depth + 0.3 + i * 0.45, P);
    for (const x of [-4.6, -1.8, 1.8, 4.6]) {
      for (const [z, y] of [[depth + 0.2, 0.55], [depth + 1.55, 0.05]]) rod(M.steel, [x, y, z], [x, y + 0.95, z], 0.035, P);
      for (const d of [0.95, 0.55]) rod(M.steel, [x, 0.55 + d, depth + 0.2], [x, 0.05 + d, depth + 1.55], 0.035, P);
    }
    // seal above the canopy
    seal(place(0, 8.1, 0.16, 0, P), 1.65);
    // blank south end with the seal and the Uzbek name, as in the photo
    const side = place((southEnd === 2 ? 1 : -1) * (r4.len / 2), 0, 0, southEnd === 2 ? Math.PI / 2 : -Math.PI / 2, r4.m);
    seal(place(sgn * 3, 7.5, 0.16, 0, side), 1.35);
    raised('ADJU', 1.25, 0.14, M.blue, place(sgn * 3, 4.9, 0.02, 0, side));
    raised('UNIVERSITETI', 0.56, 0.14, M.blue, place(sgn * 3, 3.75, 0.02, 0, side), 4.4);
  }

  function seal(mx, r) {
    const c = canvasOf(512, 512, (g) => {
      g.fillStyle = '#2b3bc4'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(256, 256, 244, 0, 7); g.fill();
      g.fillStyle = '#2b3bc4'; g.beginPath(); g.arc(256, 256, 168, 0, 7); g.fill();
      g.font = '700 27px "DejaVu Sans Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const ring = (str, mid, dir) => {
        const widths = [...str].map((ch) => g.measureText(ch).width + 2), total = widths.reduce((a, b) => a + b, 0) / 206;
        let a = mid - (dir * total) / 2;
        [...str].forEach((ch, i) => { const step = widths[i] / 206; a += (dir * step) / 2; g.save(); g.translate(256 + Math.cos(a) * 206, 256 + Math.sin(a) * 206); g.rotate(a + (dir * Math.PI) / 2); g.fillText(ch, 0, 0); g.restore(); a += (dir * step) / 2; });
      };
      ring('• AJOU UNIVERSITY IN TASHKENT •', -Math.PI / 2, 1); ring('TOSHKENT SHAHRIDAGI ADJU UNIVERSITETI', Math.PI / 2, -1);
      g.strokeStyle = '#ee6a2a'; g.lineWidth = 24; g.lineJoin = 'round'; g.lineCap = 'round';
      for (const f of [1, -1]) { g.beginPath(); [[0.16, -0.48], [0.5, -0.14], [0.5, 0.14], [0, 0.66], [-0.26, 0.4], [0.2, -0.06]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](256 + f * a * 150, 236 - f * b * 150)); g.stroke(); }
      g.fillStyle = '#fff'; g.font = '600 46px Arial, sans-serif'; g.fillText('2020', 256, 390);
    });
    const disc = new THREE.CylinderGeometry(r, r, 0.14, 56, 1, true); disc.rotateX(Math.PI / 2); put(disc, M.blue, mx.clone());
    const front = new THREE.CircleGeometry(r, 56); front.translate(0, 0, 0.075);
    put(front, mat('#ffffff', { map: texOf(c, { repeat: false }), roughness: 0.3, emissive: '#ffffff', emissiveMap: texOf(c, { repeat: false }), emissiveIntensity: 0.12 }), mx.clone());
  }

  // 5: the L shaped dormitory
  const st5 = { wall: M.stoneDorm, frame: M.pvc, cols: 2, rows: 2, bay: 3, ww: 1.4, wh: 0.56, strip: true };
  const d1 = rect([-64.8, 49.8], [-12.5, 27.5], [-72, 33]); d1.wid = 15.5;
  walls(d1, 13.6, 4, st5, { 1: { skip: [{ x0: -3, x1: 3, y0: 0, y1: 4.6 }] } }); hip(d1, 13.9, 3.8);
  doorway(place(0, 0, -d1.wid / 2, Math.PI, d1.m), 0, 5);
  for (const [a, b, c] of [[[-77.1, 21], [-64.8, 49.8], [-65.1, 15.9]], [[-24.5, -0.6], [-12.5, 27.5], [-36.1, 4.3]]]) {
    const R = rect(a, b, c); walls(R, 13.55, 4, st5); hip(R, 13.85, 3.5);
  }
  // small service buildings from the map
  for (const [a, b, c, h] of [[[-55.1, -13.6], [-67, -40.9], [-41.9, -19.4], 4.2], [[-35.6, -17.4], [-39.1, -25.3], [-28.9, -20.3], 3.2], [[-56.6, 0.4], [-60.7, -9.6], [-51.5, -1.7], 3.2], [[0.1, -40.4], [-3.4, -48.3], [6.7, -43.3], 3.2], [[-76, 50.7], [-81.7, 36.6], [-68.9, 47.8], 3.4]]) {
    const R = rect(a, b, c);
    walls(R, h, 1, { wall: M.plaster, frame: M.pvc, cols: 2, rows: 1, bay: 3.2, ww: 1.3, wh: 0.45 });
    bx(M.pole, R.len + 0.4, 0.3, R.wid + 0.4, 0, h + 0.4, 0, R.m);
    for (let i = 0; i < 3; i++) bx(M.concrete, 1.1, 0.7, 0.9, rr(-R.len / 3, R.len / 3), h + 0.9, rr(-R.wid / 4, R.wid / 4), R.m);
  }

  // ---------- the white entrance gate on Asalobod street (viewer on the street: local x = -u) ----------
  const G = place(97, 0, -37.5, -Math.atan2(43, 15));
  {
    const slabU = (m, pts, depth, z = 0) => {
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([u, y]) => new V2(-u, y))), { depth, bevelEnabled: false });
      geo.translate(0, 0, z - depth / 2);
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 6, p.getY(i) / 3);
      put(geo, m, G.clone());
    };
    const beam = (m, a, b, h, depth) => slabU(m, [a, b, [b[0], b[1] + h], [a[0], a[1] + h]], depth);
    slabU(M.marble, [[-8.4, 0], [-2.6, 0], [-2.6, 3.5], [-0.4, 3.5], [0.2, 5.0], [-8.4, 6]], 2.8);
    slabU(M.white, [[-15, 9.8], [-8.4, 5.9], [0.2, 4.9], [0.2, 5.25], [-8.4, 6.7], [-15, 10]], 3.4);
    beam(M.dark, [-15.2, 10.05], [-8.4, 6.7], 0.28, 3.55); beam(M.dark, [-8.4, 6.7], [0.3, 5.2], 0.28, 3.55);
    slabU(M.marble, [[1.2, 0], [5.8, 0], [5.8, 6.15], [-0.3, 5.35], [0.5, 3.6]], 3);
    beam(M.dark, [-0.45, 5.35], [5.9, 6.2], 0.22, 3.15);
    slabU(M.white, [[5.8, 5.55], [12.6, 6.75], [12.6, 7.35], [5.8, 6.15]], 2.2); beam(M.dark, [5.8, 6.15], [12.6, 7.35], 0.18, 2.3);
    bx(M.white, 0.45, 6.9, 0.45, -10.4, 3.45, 0, G);
    bx(M.plinth, 4.9, 0.3, 2.9, 5, 0.15, 0, G); bx(M.plinth, 6, 0.3, 3.1, 5.5, 0.15, 0, G);
    // glazed entrance with slanted mullions and turnstiles
    for (const [a, b] of [[[-2.6, 0], [-2.6, 3.5]], [[-1.2, 3.5], [0.7, 0]], [[-2.6, 2.5], [-0.6, 2.5]]]) rod(M.dark, [-a[0], a[1], 0.2], [-b[0], b[1], 0.2], 0.08, G);
    bx(M.clear, 3, 3.4, 0.05, 0.9, 1.7, 0.25, G);
    for (const u of [-1.9, -0.6]) { bx(M.steel, 0.45, 1.05, 1.1, -u, 0.53, -0.4, G); bx(M.dark, 0.25, 0.3, 0.06, -u, 1.35, -0.85, G); }
    for (const u of [-5.6, 1.9, 4.9]) bx(M.black, 0.6, 0.2, 0.08, -u, 2.3, -1.56, G);
    for (const [u0, y0, u1, y1] of [[-7.2, 5.3, -4.2, 3.9], [-4.4, 5.1, -2.2, 3.9], [0.7, 5.2, -0.5, 3.8], [2.6, 5.4, 1.6, 3.9]]) rod(M.steel, [-u0, y0, -1.75], [-u1, y1, -2.4], 0.022, G, 4);
    rod(M.steel, [4.4, 3.9, -2.4], [-2, 3.9, -2.4], 0.03, G);
    // gold mark, year and name
    const face180 = (u, y, z) => place(-u, y, z, Math.PI, G);
    const mark = (pts, m) => pts.slice(1).forEach((p, i) => rod(M.gold, [pts[i][0], pts[i][1], 0.06], [p[0], p[1], 0.06], 0.085, m, 8));
    const half = [[0.16, -0.48], [0.5, -0.14], [0.5, 0.14], [0, 0.66], [-0.26, 0.4], [0.2, -0.06]];
    mark(half, face180(3.3, 3.45, -1.52));
    mark(half.map(([a, b]) => [-a, -b]), face180(3.3, 3.45, -1.52));
    raised('2020', 0.36, 0.09, M.gold, face180(3.3, 2.42, -1.5));
    raised('AUT', 0.72, 0.11, M.gold, face180(3.3, 1.7, -1.5));
  }

  // ---------- fence ----------
  const fence = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / 0.28), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i <= n; i++) { const [x, z] = at(i / n); bx(M.black, 0.055, 2.1, 0.055, x, 1.1, z); }
    for (const y of [0.35, 1.85]) flatLine(M.black, a, b, 0.08, y, 0.08);
    const m = Math.max(1, Math.round(l / 7));
    for (let i = 0; i <= m; i++) { const [x, z] = at(i / m); bx(M.white, 0.5, 2.5, 0.5, x, 1.25, z); bx(M.dark, 0.62, 0.14, 0.62, x, 2.55, z); }
    flatLine(M.plinth, a, b, 0.4, 0.2, 0.4);
  };
  fence([73, -99], [91, -53]); fence([103, -22], [106, -10]); fence([106, -10], [-26.6, 103]); fence([-26.6, 103], [-108.7, 49]); fence([-108.7, 49], [-109.5, -22]); fence([-109.5, -22], [73, -99]);
  // street poles and wires along Asalobod street
  {
    const pts = [];
    for (let i = 0; i < 5; i++) {
      const t = i / 4, x = 80 + t * 38, z = -113 + t * 88;
      pts.push([x, z]); cyl(M.concrete, 0.14, 0.2, 9.5, x, 4.75, z); cyl(M.white, 0.21, 0.22, 1.6, x, 0.8, z); bx(M.dark, 1.8, 0.1, 0.1, x, 9.2, z, undefined, 0, -0.4);
    }
    for (let i = 0; i < 4; i++) for (const off of [-0.7, 0.7]) {
      const a = pts[i], b = pts[i + 1];
      for (let k = 0; k < 8; k++) { const P = (t) => [a[0] + (b[0] - a[0]) * t + off, 9.25 - Math.sin(Math.PI * t) * 0.45, a[1] + (b[1] - a[1]) * t]; rod(M.black, P(k / 8), P((k + 1) / 8), 0.018, undefined, 3); }
    }
  }

  // ---------- planting ----------
  const leafData = { leaves: [], needles: [], juniper: [] };
  const card = (kind, c, u, v, n, shade) => {
    const q = [c.clone().sub(u).sub(v), c.clone().add(u).sub(v), c.clone().add(u).add(v), c.clone().sub(u).add(v)], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) leafData[kind].push(q[i].x, q[i].y, q[i].z, n.x, n.y, n.z, uv[i][0], uv[i][1], shade[0], shade[1], shade[2]);
  };
  const crown = (kind, cx, cy, cz, rx, ry, count, size, tint) => {
    const q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const d = new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), r = Math.pow(rnd(), 0.35);
      const c = new V3(cx + d.x * rx * r, cy + d.y * ry * r, cz + d.z * rx * r);
      q.setFromEuler(new THREE.Euler(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3));
      const u = new V3(size, 0, 0).applyQuaternion(q), v = new V3(0, size, 0).applyQuaternion(q);
      const n = d.clone().add(new V3(0, 0.55, 0)).normalize(), k = (0.62 + 0.38 * (d.y * 0.5 + 0.5) * r + rr(-0.08, 0.14));
      card(kind, c, u, v, n, [tint[0] * k, tint[1] * k, tint[2] * k]);
    }
  };
  const tree = (x, z, s = 1) => {
    cyl(M.trunk, 0.16 * s, 0.3 * s, 4 * s, x, 2 * s, z, undefined, 8);
    cyl(M.white, 0.27 * s, 0.31 * s, 1.1 * s, x, 0.55 * s, z, undefined, 8); // whitewashed base, as on Tashkent streets
    for (let i = 0; i < 4; i++) rod(M.trunk, [x, 3 * s, z], [x + Math.cos(i * 1.7) * 1.5 * s, (4.6 + rnd()) * s, z + Math.sin(i * 1.7) * 1.5 * s], 0.08 * s);
    const tint = pick([[0.8, 0.78, 0.62], [1.35, 0.98, 0.5], [0.66, 0.72, 0.58], [1.7, 0.86, 0.42], [1.1, 0.92, 0.5]]);
    crown('leaves', x, 5.3 * s, z, 2.9 * s, 2.4 * s, Math.round(150 * Math.min(1, s)), 0.72 * s, tint);
  };
  const planeTree = (x, z, h) => {
    cyl(M.bark, 0.28, 0.55, h * 0.65, x, h * 0.325, z, undefined, 10); cyl(M.white, 0.5, 0.57, 1.3, x, 0.65, z, undefined, 10);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + rnd(), r = i ? rr(1.6, 3.4) : 0, y = h * (i ? rr(0.66, 0.85) : 0.9), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      rod(M.bark, [x, h * 0.5, z], [px, y, pz], 0.14);
      crown('leaves', px, y, pz, rr(2.3, 3), rr(1.8, 2.3), 110, 0.75, [1.3, 0.98, 0.52]);
    }
  };
  const pine = (x, z, s = 1) => {
    cyl(M.trunk, 0.08 * s, 0.24 * s, 6 * s, x, 3 * s, z, undefined, 7);
    const tint = pick([[0.9, 0.98, 0.95], [1.05, 1.05, 0.9], [0.8, 0.9, 0.95]]);
    for (let i = 0; i < 11; i++) {
      const y = (1.5 + i * 0.47 + rr(-0.12, 0.12)) * s, r = ((1 - i / 12) * 2.1 + 0.25) * s * rr(0.72, 1.22), n0 = Math.max(3, Math.round(9 - i * 0.55)), a0 = rnd() * 6;
      for (let k = 0; k < n0; k++) {
        const a = a0 + (k * 6.283) / n0 + rr(-0.25, 0.25), dir = new V3(Math.cos(a), 0, Math.sin(a)), side = new V3(-dir.z, 0, dir.x);
        const c = new V3(x, y + rr(-0.15, 0.15), z).addScaledVector(dir, r * 0.56);
        const u = dir.clone().multiplyScalar(r * 0.62).add(new V3(0, -0.16 * r, 0)), v = side.multiplyScalar(Math.max(0.35 * s, r * 0.42)).add(new V3(0, rr(-0.15, 0.15), 0));
        const n = dir.clone().multiplyScalar(0.55).add(new V3(0, 0.8, 0)).normalize(), k2 = 0.62 + (i / 11) * 0.4 + rr(-0.08, 0.1);
        card('needles', c, u, v, n, [tint[0] * k2, tint[1] * k2, tint[2] * k2]);
      }
      crown('needles', x, y, z, r * 0.55, 0.3 * s, 4, 0.42 * s, [tint[0] * 0.8, tint[1] * 0.8, tint[2] * 0.8]);
    }
    crown('needles', x, 6.8 * s, z, 0.35 * s, 0.55 * s, 8, 0.4 * s, tint);
  };
  const juniper = (x, z, s = 1) => {
    for (let i = 0; i < 5; i++) { const y = (0.45 + i * 0.36) * s, r = (0.85 - i * 0.14) * s; crown('juniper', x, y, z, r, 0.32 * s, Math.round(30 - i * 4), 0.34 * s, [0.95, 1, 0.92]); }
  };
  const shrub = (x, z, s = 1) => crown('juniper', x, 0.36 * s, z, 0.45 * s, 0.34 * s, 30, 0.22 * s, [1.05, 1.05, 0.85]);
  const row = (a, b, gap, fn, s = 1) => { const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap); for (let i = 0; i <= n; i++) fn(a[0] + ((b[0] - a[0]) * i) / n + rr(-0.5, 0.5), a[1] + ((b[1] - a[1]) * i) / n + rr(-0.5, 0.5), s * rr(0.85, 1.15)); };
  row([71, -93], [86, -55], 6, pine); row([101, -13], [68, 15], 6.5, pine); row([60, 22], [-22, 96], 7, pine);
  row([-30, 96], [-103, 49], 7, tree); row([-104, 38], [-104, -18], 8, tree); row([-102, -25], [-55, -46], 8, pine); row([-56, -50], [66, -100], 9, tree);
  row([-4, 17], [24, 27], 5.5, pine, 0.8); row([-58, 68], [-20, 52], 6, tree, 0.8); row([-2, 42], [20, 30], 6, pine, 0.75);
  row([-20, -8], [-28, -1], 6, tree, 0.8); row([10, -36], [26, -44], 6, pine, 0.65); row([35, -40], [45, -44], 5, tree, 0.6); row([-44, 2], [-34, -2], 5, pine, 0.7);
  row([66, 2], [58, 9], 5, pine, 0.7); row([-112, -12], [-92, 30], 10, tree, 0.9);
  for (let i = 0; i < 26; i++) { const x = rr(-116, -88), z = rr(-22, 30); (i % 3 ? tree : pine)(x, z, rr(0.55, 0.85)); }
  for (let i = 0; i < 14; i++) { const x = rr(-100, -55), z = rr(-92, -58); if (z > -0.6 * x - 118) continue; tree(x, z, rr(0.6, 0.9)); }
  pine(96.5, -17, 1.15); pine(90, -61, 1.2);
  planeTree(90, -54, 15); planeTree(101, -9, 10.5); planeTree(84, -71, 12);
  for (const [x, z] of [[104.5, -26.5], [103.2, -30], [106.6, -41], [105, -44.5], [95, -57]]) juniper(x, z, rr(0.95, 1.15));
  row([83, -19], [70, 3], 1.6, shrub); row([31, -45], [45, -50], 1.5, shrub); row([-18, -5], [-7, 12], 1.5, shrub);
  row([66.5, -44], [70.5, -37], 1.3, shrub); row([78, -20], [83.5, -7], 1.3, shrub);
  // young trees along the inner edge of the pavement
  {
    const l = Math.hypot(S[0] - E[0], S[1] - E[1]), ux = (S[0] - E[0]) / l, uz = (S[1] - E[1]) / l;
    for (let d = 26; d < l - 6; d += 9) tree(E[0] + ux * d - uz * 4.6, E[1] + uz * d + ux * 4.6, rr(0.62, 0.78));
  }

  for (const [kind, map] of Object.entries(F)) {
    const d = new THREE.InterleavedBuffer(new Float32Array(leafData[kind]), 11), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(d, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(d, 3, 3));
    g.setAttribute('uv', new THREE.InterleavedBufferAttribute(d, 2, 6)); g.setAttribute('color', new THREE.InterleavedBufferAttribute(d, 3, 8));
    const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.4 });
    // light both sides of a leaf card from the crown's outward normal, with a little light coming through
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.06;');
    };
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.foliage = true; scene.add(mesh);
  }
  // grass blades on the lawns
  {
    const blade = new THREE.BufferGeometry(), v = [];
    for (let i = 0; i < 4; i++) { const a = i * 1.6, x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09; v.push(x - 0.03, 0, z, x + 0.03, 0, z, x + rr(-0.08, 0.08), rr(0.16, 0.3), z + rr(-0.08, 0.08)); }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
    const at = [];
    for (const p of lawns) {
      const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const near = (x0 + x1) / 2 > 0; // denser where the camera gets close
      for (let i = 0; i < (x1 - x0) * (z1 - z0) * (near ? 7 : 2); i++) { const x = rr(x0, x1), z = rr(z0, z1); if (inside(x, z, p)) at.push([x, z]); }
    }
    const inst = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 1 }), at.length);
    const m = new M4(), c = new THREE.Color();
    at.forEach(([x, z], i) => { m.makeRotationY(rnd() * 6.3).setPosition(x, 0.09, z); inst.setMatrixAt(i, m); inst.setColorAt(i, c.setHSL(rr(0.17, 0.25), rr(0.32, 0.5), rr(0.16, 0.26))); });
    inst.receiveShadow = true; inst.userData.foliage = true; scene.add(inst);
  }

  // ---------- lamps, benches, bins, flags ----------
  for (const [x, z] of [[96, -20], [86, 0], [68, 16], [44, 16], [18, 19], [-8, 8], [24, -38], [50, -44], [92, -62], [-22, 30], [-44, 42], [88, -26], [93, -46], [62, -12], [66, -30]]) {
    cyl(M.pole, 0.07, 0.11, 4.3, x, 2.15, z); cyl(M.pole, 0.17, 0.2, 0.35, x, 0.17, z); cyl(M.dark, 0.22, 0.12, 0.18, x, 4.36, z);
    const g = new THREE.SphereGeometry(0.36, 20, 14); g.translate(x, 4.76, z); put(g, M.lamp);
  }
  const bench = (x, z, ry) => {
    const mx = place(x, 0, z, ry);
    for (const s of [-1.02, 1.02]) {
      const shape = new THREE.Shape(); shape.moveTo(-0.42, 0); shape.lineTo(-0.3, 0); shape.quadraticCurveTo(-0.05, 0.42, 0.22, 0); shape.lineTo(0.36, 0); shape.quadraticCurveTo(0.2, 0.34, 0.3, 0.5); shape.quadraticCurveTo(0.56, 1.0, 0.46, 1.08); shape.quadraticCurveTo(0.28, 1.1, 0.17, 0.52); shape.lineTo(-0.38, 0.5); shape.quadraticCurveTo(-0.52, 0.42, -0.34, 0.34); shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(s - 0.045, 0, 0); put(g, M.black, mx.clone());
    }
    for (let i = 0; i < 4; i++) bx(M.wood, 2.14, 0.05, 0.13, 0, 0.52, 0.34 - i * 0.17, mx);
    for (let i = 0; i < 4; i++) bx(M.wood, 2.14, 0.12, 0.05, 0, 0.64 + i * 0.13, -0.24 - i * 0.055, mx, 0, 0, -0.38);
  };
  for (const [x, z, ry] of [[89, -26, 1.9], [84, -3, 2.3], [60, -16, -1.2], [36, -27, 0.4], [44, 12, 3.1], [16, 15, 3.0], [28, -52, 0.6], [-14, 8, 2.4]]) { bench(x, z, ry); cyl(M.dark, 0.24, 0.2, 0.75, x + Math.cos(ry) * 1.7, 0.38, z - Math.sin(ry) * 1.7); }
  // flags: Uzbekistan, Korea and the two university flags
  {
    const uz = (g) => { g.fillStyle = '#0099b5'; g.fillRect(0, 0, 300, 64); g.fillStyle = '#ce1126'; g.fillRect(0, 64, 300, 72); g.fillStyle = '#fff'; g.fillRect(0, 68, 300, 64); g.fillStyle = '#1eb53a'; g.fillRect(0, 136, 300, 64); g.fillStyle = '#fff'; g.beginPath(); g.arc(46, 32, 22, 0, 7); g.fill(); g.fillStyle = '#0099b5'; g.beginPath(); g.arc(55, 32, 21, 0, 7); g.fill(); g.fillStyle = '#fff'; [3, 4, 5].forEach((n, r) => { for (let i = 0; i < n; i++) { g.beginPath(); g.arc(118 - i * 13 + (n - 5) * 0, 14 + r * 18, 3.2, 0, 7); g.fill(); } }); };
    const kr = (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 200); g.save(); g.translate(150, 100); g.rotate(0.59); g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(0, 0, 50, Math.PI, 0); g.fill(); g.fillStyle = '#0047a0'; g.beginPath(); g.arc(0, 0, 50, 0, Math.PI); g.fill(); g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(-25, 0, 25, 0, 7); g.fill(); g.fillStyle = '#0047a0'; g.beginPath(); g.arc(25, 0, 25, 0, 7); g.fill(); g.restore(); g.fillStyle = '#111'; for (const [a, broken] of [[-2.55, [0, 0, 0]], [-0.59, [1, 0, 1]], [2.55, [0, 1, 0]], [0.59, [1, 1, 1]]]) { g.save(); g.translate(150, 100); g.rotate(a); for (let i = 0; i < 3; i++) { if (broken[i]) { g.fillRect(70 + i * 11, -24, 7, 22); g.fillRect(70 + i * 11, 2, 7, 22); } else g.fillRect(70 + i * 11, -24, 7, 48); } g.restore(); } };
    const uni = (bg, fg) => (g) => { g.fillStyle = bg; g.fillRect(0, 0, 300, 200); g.strokeStyle = fg; g.lineWidth = 9; g.beginPath(); g.arc(150, 88, 46, 0, 7); g.stroke(); g.strokeStyle = '#ee6a2a'; g.lineWidth = 10; g.beginPath(); g.moveTo(150, 58); g.lineTo(178, 88); g.lineTo(150, 118); g.lineTo(122, 88); g.closePath(); g.stroke(); g.fillStyle = fg; g.font = '700 26px Arial'; g.textAlign = 'center'; g.fillText('AJOU UNIVERSITY', 150, 170); };
    const front = place(0, 0, east * (r4.wid / 2), east > 0 ? 0 : Math.PI, r4.m);
    [uz, kr, uni('#203aa8', '#ffffff'), uni('#f4f2ec', '#203aa8')].forEach((draw, i) => {
      const x = ex - east * north * (9.6 + i * 1.5), z = 7.6;
      cyl(M.steel, 0.06, 0.1, 12, x, 6, z, front, 10); bx(M.gold, 0.18, 0.18, 0.18, x, 12.08, z, front);
      const f = new THREE.PlaneGeometry(2.5, 1.66, 20, 6), p = f.attributes.position;
      for (let k = 0; k < p.count; k++) { const t = (p.getX(k) + 1.25) / 2.5; p.setZ(k, Math.sin(t * 8 + i * 1.7) * 0.2 * t); p.setY(k, p.getY(k) - t * t * 0.34); }
      f.computeVertexNormals(); f.translate(x + 1.33, 11.05, z);
      put(f, mat('#ffffff', { map: texOf(canvasOf(300, 200, draw), { repeat: false }), side: THREE.DoubleSide, roughness: 0.75 }), front.clone());
    });
    bx(M.granite, 6.6, 0.3, 1.4, ex - east * north * 11.85, 0.15, 7.6, front);
  }

  // ---------- cars ----------
  const paints = new Map();
  const paint = (c) => paints.get(c) || paints.set(c, shiny(c, 0.2, 0.55, 0.9)).get(c);
  const profile = (pts, depth, bevel) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new V2(...p))), { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
    g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
  };
  const car = (x, z, ry, color) => {
    const mx = place(x, 0, z, ry), p = paint(color);
    put(profile([[-2.2, 0.42], [-2.22, 0.9], [-1.6, 1.0], [-1.1, 1.02], [1.05, 0.98], [2.05, 0.8], [2.22, 0.6], [2.16, 0.42], [1.75, 0.36], [1.55, 0.72], [1.1, 0.72], [0.9, 0.36], [-0.9, 0.36], [-1.1, 0.72], [-1.55, 0.72], [-1.75, 0.36]], 1.82, 0.12), p, mx.clone());
    put(profile([[-1.42, 1.02], [-0.82, 1.5], [0.4, 1.52], [1.18, 1.0]], 1.66, 0.08), M.porchGlass, mx.clone());
    put(profile([[-0.9, 1.48], [-0.72, 1.57], [0.3, 1.59], [0.52, 1.47]], 1.62, 0.05), p, mx.clone());
    bx(p, 0.09, 0.5, 1.7, -0.22, 1.25, 0, mx);
    for (const a of [-1.33, 1.33]) for (const b of [-0.82, 0.82]) {
      const t = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20); t.rotateX(Math.PI / 2); t.translate(a, 0.36, b); put(t, M.black, mx.clone());
      const h = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16); h.rotateX(Math.PI / 2); h.translate(a, 0.36, b + Math.sign(b) * 0.14); put(h, M.steel, mx.clone());
    }
    for (const b of [-0.6, 0.6]) { bx(M.head, 0.08, 0.16, 0.42, 2.25, 0.66, b, mx); bx(M.tail, 0.08, 0.16, 0.36, -2.3, 0.82, b, mx); bx(p, 0.16, 0.13, 0.24, 0.95, 1.08, b * 1.65, mx); }
    bx(M.black, 0.06, 0.2, 0.8, 2.3, 0.52, 0, mx);
  };
  const colors = ['#f4f4f2', '#f4f4f2', '#f4f4f2', '#e6e8e8', '#15171a', '#8d9299', '#27406b', '#8e2424'];
  const bayAng = Math.atan2(6, 5);
  for (let i = 0; i < 22; i++) {
    const t = (i + 0.5) / 22;
    if (rnd() < 0.55) car(95.5 - 72 * t, 1 + 58 * t, bayAng, pick(colors));
    if (rnd() < 0.4) car(80.5 - 68 * t, -12 + 54 * t, bayAng, pick(colors));
  }
  // ---------- students ----------
  const cloth = new Map(), wear = (c) => cloth.get(c) || cloth.set(c, mat(c, { roughness: 0.8 })).get(c);
  const person = (x, z) => {
    const mx = place(x, 0.02, z, rnd() * 6.3), shirt = wear(pick(['#f2f2f0', '#22252a', '#3f6fb5', '#63b393', '#c9a45b', '#8b2f4b', '#d8d3c4'])), legs = wear(pick(['#23262d', '#35435c', '#4a4038'])), skin = wear(pick(['#d9ab85', '#c99a74', '#e6bd98'])), stride = rr(-0.18, 0.18);
    for (const s of [-1, 1]) { rod(legs, [s * 0.11, 0.92, 0], [s * 0.13, 0.05, s * stride], 0.095, mx, 8); bx(M.black, 0.14, 0.09, 0.28, s * 0.13, 0.05, s * stride + 0.06, mx); rod(shirt, [s * 0.28, 1.45, 0], [s * 0.34, 0.95, -s * stride * 0.6], 0.06, mx, 6); }
    const torso = new THREE.CapsuleGeometry(0.22, 0.38, 4, 10); torso.scale(1.1, 1, 0.72); torso.translate(0, 1.23, 0); put(torso, shirt, mx.clone());
    const head = new THREE.SphereGeometry(0.14, 14, 12); head.translate(0, 1.74, 0); put(head, skin, mx.clone());
    const hair = new THREE.SphereGeometry(0.152, 14, 8, 0, 6.3, 0, 1.7); hair.rotateX(-0.35); hair.translate(0, 1.755, -0.01); put(hair, wear('#241a14'), mx.clone());
    if (rnd() < 0.5) bx(wear(pick(['#1d1f24', '#6a2b2b', '#2c4a63'])), 0.32, 0.4, 0.16, 0, 1.25, -0.24, mx);
  };
  for (const [x, z] of [[92.5, -33], [91.5, -34.2], [86, -36], [84.5, -13], [85.5, -11.5], [88, -24], [63, 5], [40, 11], [38.5, 12], [20, 4], [2, -14], [34, -55], [-12, 14], [-13.5, 12], [70, -46], [68.8, -45], [101.5, -38.5], [61, -20], [57, -40], [56, -41.2], [79, -30], [105.8, -57]]) person(x, z);

  for (const [m, list] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(list), m);
    mesh.castShadow = !m.transparent; mesh.receiveShadow = true; scene.add(mesh);
  }
  return M;
}

// ---------- what the glass and polished stone reflect ----------
function environment(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;
      float n(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
      float s(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec3 d=normalize(p); float h=d.y; float a=atan(d.z,d.x);
        vec3 c=mix(vec3(1.25,1.05,.85),vec3(.32,.55,.95),smoothstep(0.,.5,h));
        float cl=s(vec2(a*3.,h*9.))*.6+s(vec2(a*9.,h*24.))*.4;
        c=mix(c,vec3(1.5,1.45,1.4),smoothstep(.55,.85,cl)*smoothstep(.04,.3,h));
        float tree=.06+s(vec2(a*14.,1.))*.16+s(vec2(a*55.,3.))*.06;
        c=mix(c,vec3(.04,.075,.03),step(h,tree));
        c=mix(c,vec3(.2,.17,.13),step(h,-.02));
        c+=vec3(9.,6.5,3.5)*pow(max(dot(d,normalize(vec3(.76,.5,.42))),0.),600.);
        gl_FragColor=vec4(c,1.);}`,
  })));
  return new THREE.PMREMGenerator(renderer).fromScene(env, 0.015).texture;
}


/** The campus as one object, ready to stand on the map. */
export async function campus(ctx) {
  const font = await new FontLoader().loadAsync(file('letters.json'));
  const group = new THREE.Group();
  const M = build(group, environment(ctx.renderer), font, ctx);
  // in the evening the rooms light up, and the glass has no bright sky left to show
  const dim = [M.glass, M.glass2, M.glassBlue, M.porchGlass, M.roof, M.steel].map((m) => [m, m.envMapIntensity]);
  for (const [m, c] of [[M.glass2, '#ffd9a6'], [M.glassBlue, '#ffe6c4']]) { m.emissive.set(c); m.emissiveMap = M.lit.emissiveMap; m.emissiveIntensity = 0; }
  group.userData.tick = () => { const n = ctx.night.value; for (const [m, v] of dim) m.envMapIntensity = v * (1 - 0.9 * n); M.lamp.emissiveIntensity = 0.12 + 7 * n; M.glass2.emissiveIntensity = 1.7 * n; M.glassBlue.emissiveIntensity = 0.8 * n; M.lit.emissiveIntensity = 0.5 + 1.8 * n; M.porchGlass.emissiveIntensity = 0.09 + 1.2 * n; };
  return group;
}
