/**
 * Walls with real depth, worked out for each point on the screen: windows sit back in their openings
 * and are shaded by them, rooms and curtains lie behind the glass, loggias go a metre into the house.
 * Nothing here is a picture of a window, so edges stay sharp however close you come.
 */
import * as THREE from 'three';

export interface Style {
  /** Metres: one window and the wall round it, one floor. */
  bay: number; floor: number;
  /** The window: width as a share of the bay, height, height above the floor, how far it sits back. */
  win: number; tall: number; sill: number; deep: number;
  /** Panes side by side, and where the crossbar is (0 none). */
  panes: number; bar: number;
  /** Photographed skins of the wall and of the bands between windows; `band` 0 none, 1 between floors, 2 piers between windows. */
  skin: number; skin2: number; band: number;
  /** Share of window columns that are loggias, and whether slab joints show. */
  loggia: number; joints: number;
  /** Street floor: 0 like the rest, 1 shops, 2 bare stone. */
  street: number;
  wall: string; accent: string; frame: string;
  /** Colours of the glass: how strongly it mirrors, and its tint. */
  mirror: number;
}
/** Skins: 0 painted plaster, 1 weathered plaster, 2 concrete, 3 pale brick, 4 red brick, 5 small tiles, 6 granite, 7 profiled metal. */
const S = (bay: number, floor: number, win: number, tall: number, sill: number, deep: number, panes: number, bar: number, skin: number, skin2: number, band: number, loggia: number, joints: number, street: number, wall: string, accent: string, frame: string, mirror = 0.12): Style =>
  ({ bay, floor, win, tall, sill, deep, panes, bar, skin, skin2, band, loggia, joints, street, wall, accent, frame, mirror });
export const STYLES: Style[] = [
  /* 0 panel block with loggias   */ S(3.3, 2.9, 0.5, 1.5, 0.85, 0.2, 2, 0, 5, 0, 0, 0.42, 1, 0, '#c9bda6', '#b8a98f', '#e6e2da'),
  /* 1 one-storey house           */ S(3.2, 3.1, 0.42, 1.45, 0.95, 0.22, 2, 0.3, 1, 0, 0, 0, 0, 0, '#ddcfb6', '#b9a68a', '#e9e5dc'),
  /* 2 school or office of plaster*/ S(3.4, 3.7, 0.56, 2.05, 0.9, 0.3, 3, 0.32, 0, 6, 2, 0, 0, 2, '#e2d8c4', '#cdbfa6', '#efece6'),
  /* 3 workshop                   */ S(6, 6, 0.72, 1.5, 3.4, 0.12, 6, 0.5, 7, 7, 0, 0, 0, 0, '#c4c3bb', '#a7a8a2', '#9a9d9c'),
  /* 4 white high-rise flats      */ S(4.2, 2.85, 0.74, 1.75, 0.55, 0.24, 3, 0.26, 0, 0, 1, 0.3, 0, 2, '#e4e1da', '#b8b4ac', '#d9dadb', 0.16),
  /* 5 brick villa                */ S(3.1, 3, 0.5, 1.5, 0.85, 0.18, 2, 0, 4, 6, 1, 0, 0, 1, '#a8644c', '#b9b0a2', '#ececea'),
  /* 6 glass tower                */ S(1.55, 3.9, 0.955, 3.0, 0.72, 0.07, 1, 0, 6, 6, 1, 0, 0, 1, '#59646e', '#48525b', '#7b858c', 0.3),
  /* 7 office in stone            */ S(3.3, 3.8, 0.62, 2.35, 0.75, 0.42, 2, 0.24, 6, 6, 0, 0, 0, 1, '#c9beae', '#a99c8a', '#4a4c4e', 0.22),
  /* 8 brick block of flats       */ S(3.1, 2.9, 0.5, 1.5, 0.85, 0.2, 2, 0, 3, 2, 1, 0, 0, 0, '#cbb48e', '#c4bdb0', '#e8e4dc'),
  /* 9 new flats, two colours     */ S(3.6, 3.1, 0.62, 1.8, 0.7, 0.26, 2, 0, 0, 5, 2, 0.24, 0, 1, '#e3d9c8', '#a7815f', '#3f4246', 0.18),
  /* 10 old town front, tall windows */ S(3.0, 4.2, 0.46, 2.6, 0.8, 0.36, 2, 0.28, 0, 0, 1, 0, 0, 0, '#dcc4a0', '#efe7d8', '#f0ece4'),
  /* 11 ribbon office             */ S(1.8, 3.5, 0.94, 1.85, 0.95, 0.16, 1, 0.3, 5, 5, 1, 0, 0, 1, '#d6d2c8', '#bdb7ab', '#6f757a', 0.26),
  /* 12 grey concrete flats       */ S(3.3, 2.9, 0.48, 1.5, 0.85, 0.2, 3, 0, 2, 5, 2, 0.35, 1, 0, '#bcb6aa', '#a9b3b6', '#dcd9d2'),
  /* 13 tiled shop house          */ S(2.9, 3.3, 0.72, 1.7, 0.8, 0.16, 2, 0, 5, 4, 0, 0, 0, 1, '#cfc7ba', '#8b5a44', '#5d6164', 0.2),
  /* 14 a wall of glass           */ S(1.6, 3.6, 0.965, 3.42, 0.09, 0.05, 1, 0.3, 6, 6, 0, 0, 0, 0, '#777c80', '#5d6266', '#a9adaf', 0.15),
  /* 15 glazing on its own        */ S(0.78, 1.7, 0.93, 1.6, 0.05, 0.05, 1, 0.3, 0, 0, 0, 0, 0, 0, '#d8d5cd', '#d8d5cd', '#d8d5cd', 0.16),
];
/** Metres that one picture of each skin covers. */
const COVER = [3.2, 3.6, 4, 1.9, 1.5, 2.2, 1.7, 2.4];

export const facadeUniforms = () => {
  const c = (h: string) => new THREE.Color(h), v = (f: (s: Style) => THREE.Vector4) => ({ value: STYLES.map(f) });
  return {
    uFa: v((s) => new THREE.Vector4(s.bay, s.floor, (s.win * s.bay) / 2, s.tall)), uFb: v((s) => new THREE.Vector4(s.sill, s.deep, s.panes, s.bar)),
    uFc: v((s) => new THREE.Vector4(s.skin + s.skin2 * 16, s.band, s.loggia, s.joints + s.street * 4)),
    uFd: v((s) => { const k = c(s.wall); return new THREE.Vector4(k.r, k.g, k.b, s.mirror); }), uFe: v((s) => { const k = c(s.accent); return new THREE.Vector4(k.r, k.g, k.b, 0); }), uFf: v((s) => { const k = c(s.frame); return new THREE.Vector4(k.r, k.g, k.b, 0); }),
    uCover: { value: COVER },
  };
};

/** Needs: vWall (metres along and up the wall), vInfo (style, seed, floors, windows on this wall), vN, vWorldP; writes gCol, gN, gGlass, gLit, gSun, gRough. */
export const FACADE_HEAD = /* glsl */ `
uniform mediump sampler2DArray uSkins, uSkinN; uniform vec4 uFa[16], uFb[16], uFc[16], uFd[16], uFe[16], uFf[16]; uniform float uCover[8]; uniform vec3 uSunW;
float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** How much of a point lies between a and b, one point soft. */
float span(float x, float a, float b, float px){ return clamp((x - a) / px + 0.5, 0.0, 1.0) * clamp((b - x) / px + 0.5, 0.0, 1.0); }
float inRect(vec2 q, vec2 lo, vec2 hi, vec2 px){ return span(q.x, lo.x, hi.x, px.x) * span(q.y, lo.y, hi.y, px.y); }
vec3 gCol, gN, gLit; float gGlass, gSun, gRough, gMirror;
void facade(){
  int i = int(vInfo.x + 0.5); float seed = floor(vInfo.y + 0.5), floors = floor(vInfo.z + 0.5), wide = floor(vInfo.w + 0.5);
  vec4 A = uFa[i], B = uFb[i], C = uFc[i], D = uFd[i], E = uFe[i], F = uFf[i];
  float skin = mod(C.x, 16.0), skin2 = floor(C.x / 16.0), joints = mod(C.w, 4.0), street = floor(C.w / 4.0);
  vec2 p = vWall, px = max(fwidth(vWall), vec2(1e-4)); float soft = max(px.x, px.y);
  vec2 cell = vec2(floor(p.x / A.x), floor(p.y / A.y)); vec2 q = vec2(p.x - (cell.x + 0.5) * A.x, p.y - cell.y * A.y);
  vec3 wn = normalize(vN), tg = vec3(-wn.z, 0.0, wn.x), V = vWorldP - cameraPosition;
  vec3 r = vec3(dot(V, tg), V.y, dot(V, wn)); vec2 rd = r.xy / max(-r.z, 0.04 * length(V)); rd = clamp(rd, -9.0, 9.0);
  vec3 sun = vec3(dot(uSunW, tg), uSunW.y, dot(uSunW, wn)); vec2 sd = sun.xy / max(sun.z, 0.03);
  float h1 = hash2(cell + seed * 1.7), h2 = hash2(cell.yx + seed * 3.1 + 7.0), hc = hash2(vec2(cell.x, seed));
  bool ground = cell.y < 0.5, attic = cell.y > floors - 0.5 || p.y < 0.0;
  // the wall itself
  vec4 s1 = texture(uSkins, vec3(p / uCover[int(skin)] + seed * 0.37, skin)), s2 = texture(uSkins, vec3(p / uCover[int(skin2)] + seed * 0.21, skin2));
  vec3 n1 = texture(uSkinN, vec3(p / uCover[int(skin)] + seed * 0.37, skin)).rgb, n2 = texture(uSkinN, vec3(p / uCover[int(skin2)] + seed * 0.21, skin2)).rgb;
  float tone = hash2(vec2(seed, 3.0)), warm = hash2(vec2(seed, 9.0));
  vec3 wash = mix(vec3(0.90, 0.94, 1.0), vec3(1.08, 1.0, 0.90), warm) * mix(0.62, 1.04, tone);
  vec3 base = D.rgb * wash, acc = mix(E.rgb, E.rgb * vec3(hash2(vec2(seed, 21.0)), hash2(vec2(seed, 22.0)), hash2(vec2(seed, 23.0))) * 1.7, 0.22) * wash;
  // openings: a window, a loggia, a shop, or none
  bool loggia = C.z > 0.0 && hc < C.z && !(ground && street > 0.5), shop = ground && street > 0.5 && street < 1.5, blank = (wide < 1.5 && hash2(vec2(seed, 5.0)) < 0.6 && floors > 2.5) || attic;
  float half_ = A.z, lo = B.x, hi = B.x + A.w, deep = B.y, panes = B.z, bar = B.w; bool glazed = true;
  if (loggia) { half_ = A.x * 0.47; lo = 1.02; hi = A.y - 0.22; deep = 1.25; glazed = h1 < 0.55; panes = 4.0; bar = 0.0; }
  if (shop) { half_ = A.x * 0.46; lo = 0.35; hi = min(A.y - 0.75, 2.9); deep = 0.35; panes = max(1.0, floor(A.x / 1.4)); bar = 0.0; }
  float band = 0.0;
  if (C.y > 1.5) band = 1.0 - span(abs(q.x), -1.0, half_ + 0.22, px.x); // piers
  else if (C.y > 0.5) band = 1.0 - span(q.y, lo - 0.3, min(hi + 0.18, A.y - 0.02), px.y); // between floors
  if (attic) band = C.y > 0.5 ? 1.0 : 0.0;
  if (ground && street > 1.5) band = 1.0;
  if (loggia && q.y < lo && !ground) band = 1.0;
  vec3 col = mix(base * s1.rgb, acc * s2.rgb, band); vec3 nm = mix(n1, n2, band) * 2.0 - 1.0; nm.xy *= 1.0 - smoothstep(0.02, 0.09, soft); gRough = mix(s1.a, s2.a, band);
  float n = texture2D(uNoise, p / vec2(9.0, 17.0) + seed * 0.013).g, st = texture2D(uNoise, vec2(p.x * 0.9, p.y * 0.035) + seed * 0.11).g;
  col *= 0.86 + 0.28 * n;
  if (joints > 0.5) { // slab joints, tarred by hand
    vec2 e = vec2(min(mod(p.x, A.x), A.x - mod(p.x, A.x)), min(q.y, A.y - q.y)); float w = 0.022 + 0.05 * smoothstep(0.55, 0.8, texture2D(uNoise, p * 0.31 + seed).b);
    float j = max(clamp((w - e.x) / px.x + 0.5, 0.0, 1.0), clamp((w - e.y) / px.y + 0.5, 0.0, 1.0)) * min(1.0, 0.05 / soft); col *= 1.0 - 0.55 * j;
  }
  gGlass = 0.0; gLit = vec3(0.0); gSun = 1.0; gN = normalize(vec3(nm.xy * 0.9, 1.0)); gMirror = D.w;
  float hole = blank ? 0.0 : inRect(q, vec2(-half_, lo), vec2(half_, hi), px);
  // the sill sticks out, rain leaves streaks under it
  if (!blank && !shop) {
    float under = span(abs(q.x), -1.0, half_ + 0.03, 0.1 + px.x) * smoothstep(lo - 1.4, lo - 0.05, q.y) * step(q.y, lo); col *= 1.0 - 0.34 * under * smoothstep(0.42, 0.62, st);
    float sillS = inRect(q, vec2(-half_ - 0.08, lo - 0.075), vec2(half_ + 0.08, lo), px); float sh = inRect(q + vec2(-sd.x, sd.y) * vec2(1.0, 1.0) * 0.07, vec2(-half_ - 0.08, lo - 0.075), vec2(half_ + 0.08, lo), px) * step(0.02, sun.z) * step(q.y, lo - 0.05);
    col = mix(col, mix(F.rgb, acc, 0.35) * 0.85, sillS * (loggia ? 0.4 : 1.0)); gSun *= 1.0 - 0.85 * sh * (1.0 - sillS) * min(1.0, 0.06 / soft);
  }
  col *= mix(0.62, 1.0, smoothstep(-0.2, 1.3 + n, p.y)) * (1.0 - 0.22 * smoothstep(0.5, 0.75, st) * smoothstep(floors * A.y - 4.0, floors * A.y + 0.6, p.y));
  if (hole > 0.0) {
    vec2 g = q + rd * deep; vec2 lim = vec2(rd.x > 0.0 ? half_ : -half_, rd.y > 0.0 ? hi : lo);
    vec2 tt = (lim - q) / (abs(rd) + 1e-4) * sign(rd + 1e-6) * sign(lim - q) * sign(lim - q); tt = abs(lim - q) / (abs(rd) + 1e-4);
    float t = min(tt.x, tt.y), back = smoothstep(-0.5, 0.5, (t - deep) / max(0.006, soft * (abs(rd.x) + abs(rd.y)) * 0.35 + 0.004));
    float far = smoothstep(0.35, 1.1, soft); back = mix(back, 0.85, far);
    // the cheeks of the opening
    vec2 at = q + rd * min(t, deep); bool side = tt.x < tt.y;
    vec3 cheek = base * 0.92 * (loggia ? 0.75 : 1.0) * mix(1.0, 0.72, min(t, deep) / deep); vec3 cn = side ? vec3(-sign(rd.x), 0.0, 0.0) : vec3(0.0, -sign(rd.y), 0.0);
    // sun that reaches this deep
    vec2 ex = at + sd * min(t, deep); float sunIn = sun.z > 0.02 ? inRect(ex, vec2(-half_, lo), vec2(half_, hi), vec2(0.02) + px) : 0.0; sunIn = mix(sunIn, 0.55, far);
    vec3 c2 = cheek, N2 = cn; float gl = 0.0, ro = 0.9; vec3 lit = vec3(0.0);
    vec2 size = vec2(half_ * 2.0, hi - lo), u = vec2(g.x + half_, g.y - lo), pg = px + vec2(0.002);
    float late = step(h2, mix(0.18, 0.62, tone)); vec3 lamp = mix(vec3(1.0, 0.60, 0.28), vec3(1.0, 0.84, 0.62), h1); if (h1 > 0.86) lamp = vec3(0.72, 0.86, 1.0);
    if (!loggia) {
      float fw = shop ? 0.05 : 0.065, pw = size.x / panes; float fx = min(mod(u.x, pw), pw - mod(u.x, pw)); float edge = min(u.y, size.y - u.y);
      float fr = max(clamp((fw * 0.75 - fx) / pg.x + 0.5, 0.0, 1.0), clamp((fw - edge) / pg.y + 0.5, 0.0, 1.0)); if (bar > 0.0) fr = max(fr, span(u.y, size.y * (1.0 - bar) - fw * 0.5, size.y * (1.0 - bar) + fw * 0.5, pg.y));
      fr = mix(fr, 0.22, smoothstep(0.08, 0.4, soft));
      // behind the glass: curtains close by, then the room
      vec2 pane = floor(u / vec2(pw, size.y)); float rnd = hash2(cell + pane.x * 0.31 * step(2.5, panes) + seed);
      vec2 cu = u + rd * 0.14; float open = mix(0.12, 0.5, rnd), fold = 0.78 + 0.22 * sin(cu.x * 46.0 + rnd * 9.0) * (1.0 - smoothstep(0.02, 0.08, soft));
      float cloth = h2 < (B.z < 1.5 ? 0.24 : 0.62) && !shop ? step(abs(cu.x - size.x * 0.5), size.x * 0.5) * (1.0 - span(abs(cu.x - size.x * 0.5), -1.0, size.x * open, 0.05 + px.x)) : 0.0; if (h2 > 0.62 && h2 < 0.74) cloth = smoothstep(size.y * rnd - 0.02, size.y * rnd + 0.02, cu.y);
      vec3 clothC = mix(vec3(0.62, 0.58, 0.50), vec3(0.75, 0.75, 0.74), rnd) * (h1 > 0.8 ? vec3(0.75, 0.6, 0.5) : vec3(1.0)) * fold;
      vec3 ro3 = vec3(u.x + (h1 - 0.5), u.y + lo, 0.0), rr = vec3(rd, 1.0), room = vec3(A.x * (shop ? 1.0 : 0.95), A.y - 0.2, shop ? 7.0 : 4.2); vec3 inv = 1.0 / (abs(rr) + 1e-3);
      vec3 far3 = vec3(rr.x > 0.0 ? room.x - ro3.x : ro3.x, rr.y > 0.0 ? room.y - ro3.y : ro3.y, room.z) * inv; float rt = max(0.0, min(far3.x, min(far3.y, far3.z))); vec3 hp = ro3 + rr * rt;
      vec3 rc = mix(vec3(0.42, 0.38, 0.32), vec3(0.40, 0.42, 0.42), h1); if (far3.y <= far3.x && far3.y <= far3.z) rc *= rr.y > 0.0 ? 1.35 : 0.5; else if (far3.x < far3.z) rc *= 0.85;
      rc *= 1.0 - 0.5 * step(0.55, hash2(floor(hp.xy * vec2(1.1, 0.9)) + cell + seed)) * step(hp.y, 1.7); // furniture
      vec3 day = rc * 0.20 * (0.25 + 1.2 * exp(-rt * 0.45)); day = mix(day, vec3(0.055, 0.06, 0.066), smoothstep(0.1, 0.5, soft));
      vec3 inside = mix(day, clothC * 0.42, cloth);
      lit = late * lamp * mix(rc * 1.5 * (0.45 + 0.75 * exp(-rt * 0.25)), clothC * 0.85, cloth); if (shop) lit = mix(lamp, vec3(1.0, 0.92, 0.82), 0.6) * (rc * 2.4 + 0.12) * step(0.12, h2);
      c2 = mix(inside, F.rgb * 0.9, fr); gl = 1.0 - fr; lit *= gl; ro = mix(0.045, 0.5, fr);
      N2 = normalize(vec3((hash2(cell + pane + seed) - 0.5) * 0.035, (hash2(cell + pane.yx + seed + 4.0) - 0.5) * 0.03, 1.0));
    } else {
      // the back wall of the loggia: a door and a window, or glass across the front
      float dw = inRect(u, vec2(0.35, -1.0), vec2(1.1, size.y - 0.32), pg), ww = inRect(u, vec2(1.3, -0.1), vec2(size.x - 0.4, size.y - 0.32), pg), op = max(dw, ww);
      c2 = mix(base * 0.62, vec3(0.05, 0.055, 0.062), op); vec3 stuff = mix(vec3(0.42, 0.18, 0.12), vec3(0.16, 0.26, 0.40), h2); c2 = mix(c2, stuff * 0.6, inRect(u, vec2(size.x * h1 * 0.6, 0.0), vec2(size.x * h1 * 0.6 + 0.8, 0.45 + h2 * 0.5), pg) * step(0.4, h2));
      N2 = vec3(0.0, 0.0, 1.0); gl = op * 0.8; ro = mix(0.9, 0.1, op); lit = late * lamp * op * 0.55;
    }
    c2 = mix(cheek, c2, back); N2 = normalize(mix(cn, N2, back)); gl *= back; ro = mix(0.9, ro, back); lit *= back;
    if (loggia && glazed) { // glazed in by its owner, white plastic frames
      vec2 u0 = vec2(q.x + half_, q.y - lo); float pw = size.x / panes, fx = min(mod(u0.x, pw), pw - mod(u0.x, pw)), edge = min(u0.y, size.y - u0.y);
      float fr = max(clamp((0.035 - fx) / px.x + 0.5, 0.0, 1.0), clamp((0.05 - edge) / px.y + 0.5, 0.0, 1.0)); fr = mix(fr, 0.2, smoothstep(0.08, 0.4, soft));
      c2 = mix(c2 * 0.62, F.rgb * 0.9, fr); gl = max(gl * (1.0 - fr), (1.0 - fr) * 0.9); N2 = normalize(mix(N2, vec3((hash2(cell + floor(u0.x / pw)) - 0.5) * 0.04, 0.0, 1.0), 0.95)); ro = mix(0.05, 0.5, fr); sunIn = mix(sunIn, 1.0, fr); lit *= 1.0 - fr;
    }
    col = mix(col, c2, hole); gN = normalize(mix(gN, N2, hole)); gGlass = gl * hole; gRough = mix(gRough, ro, hole); gSun = mix(gSun, sunIn, hole); gLit = lit * hole * 1.5;
  }
  if (shop && !blank) { // a sign over every shop
    float sg = inRect(q, vec2(-A.x * 0.5, hi + 0.12), vec2(A.x * 0.5, A.y - 0.08), px); float k = hash2(vec2(floor(p.x / (A.x * 3.0)), seed + 2.0));
    vec3 sc = k < 0.2 ? vec3(0.10, 0.18, 0.36) : k < 0.4 ? vec3(0.40, 0.08, 0.07) : k < 0.55 ? vec3(0.06, 0.28, 0.20) : k < 0.75 ? vec3(0.78, 0.76, 0.72) : vec3(0.09);
    col = mix(col, sc, sg); gRough = mix(gRough, 0.4, sg); gN = normalize(mix(gN, vec3(0.0, 0.0, 1.0), sg)); gLit += sc * sg * 0.9;
  }
  if (attic && p.y > 0.0) { float cap = smoothstep(0.42, 0.40, p.y - floors * A.y); col *= mix(1.0, 1.12, 1.0 - cap); col *= 1.0 - 0.4 * span(p.y, floors * A.y - 0.05, floors * A.y + 0.03, px.y) * min(1.0, 0.08 / soft); }
  gCol = col;
}`;
