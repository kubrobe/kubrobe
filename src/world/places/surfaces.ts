/** Worn surfaces worked out in the shader: painted plaster that peels, corrugated roof sheets, mixed ground. */
import * as THREE from 'three';

type Uniforms = Record<string, THREE.IUniform>;
/** Adds code to a standard material. `P` is the point in the model's own metres, `N` its own surface direction. */
function worn(p: THREE.MeshStandardMaterialParameters, key: string, uniforms: Uniforms, colour: string, normal = '', head = '') {
  const m = new THREE.MeshStandardMaterial(p);
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN0; varying vec2 vQ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN0 = normal; vQ = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vP, vN0; varying vec2 vQ; uniform sampler2D uNoise;
float speck(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// tilts the surface by a height that changes across the screen
vec3 bump(vec3 n, float h){ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); if (abs(det) < 1e-7) return n; return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }
float gBump;
${head}`)
      .replace('#include <map_fragment>', `gBump = 0.0; vec3 col = diffuseColor.rgb;\n${colour}\ndiffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', `${normal || 'if (gBump != 0.0) normal = bump(normal, gBump);'}`);
  };
  return m;
}

/** Limewash and paint over plaster. `peel` is how much has come off, `under` what shows there. */
export function plaster(noise: THREE.Texture, color: string, under = '#cfc6b6', peel = 0.35, rough = 0.93) {
  return worn({ color, roughness: rough }, 'plaster', { uNoise: { value: noise }, uUnder: { value: new THREE.Color(under) }, uPeel: { value: peel } }, /* glsl */ `
    vec2 w = abs(vN0.x) > abs(vN0.z) ? vP.zy : vP.xy; w += vec2(vN0.x + vN0.z) * 3.7;
    float a = texture2D(uNoise, w / 23.0).g, b = texture2D(uNoise, w / 6.1).g, c = texture2D(uNoise, w / 1.7).b, d = texture2D(uNoise, w / vec2(1.3, 19.0)).g;
    float away = smoothstep(0.0, 0.035, (a * 0.5 + b * 0.38 + c * 0.14) - (1.0 - uPeel * 0.62) * 0.74);
    col *= 0.86 + 0.28 * b;
    col = mix(col, uUnder * (0.8 + 0.35 * c), away * 0.85);
    col *= 0.9 + 0.2 * c;
    // rain runs down, dirt splashes up
    col *= 1.0 - 0.3 * smoothstep(0.5, 0.75, d) * smoothstep(0.2, 0.7, a);
    col = mix(col, vec3(0.17, 0.14, 0.11), 0.5 * smoothstep(0.7, 0.0, vP.y + (b - 0.5) * 0.9));
    gBump = (-away * 0.012 + c * 0.006) * (1.0 - smoothstep(0.02, 0.12, fwidth(w.x) + fwidth(w.y)));`, '', 'uniform vec3 uUnder; uniform float uPeel;');
}

/** Corrugated sheets: uv.x runs along the ridge, uv.y up the slope, in metres. `rust` 0 cement, 1 old iron. */
export function sheets(noise: THREE.Texture, color: string, rust = 0, wave = 0.16) {
  return worn({ color, roughness: 0.85 - rust * 0.25, metalness: rust * 0.35 }, 'sheets', { uNoise: { value: noise }, uRust: { value: rust }, uWave: { value: wave } }, /* glsl */ `
    float fw = fwidth(vQ.x), keep = 1.0 - smoothstep(uWave * 0.25, uWave * 0.7, fw), ph = vQ.x / uWave * 6.2831853;
    vec2 cell = floor(vQ / vec2(1.05, 1.62));
    float n = texture2D(uNoise, vP.xz / 9.0).g, f = texture2D(uNoise, vQ / 2.3).b, big = texture2D(uNoise, vP.xz / 31.0).r;
    col *= 0.78 + 0.26 * speck(cell) + 0.3 * (n - 0.5);
    float lap = fract(vQ.y / 1.62), line = smoothstep(0.045, 0.0, lap) * (1.0 - smoothstep(0.05, 0.4, fwidth(vQ.y)));
    col *= 1.0 - 0.45 * line;
    col *= 1.0 - 0.3 * keep * (0.5 - 0.5 * cos(ph));
    col = mix(col, vec3(0.115, 0.105, 0.075), (1.0 - uRust) * 0.55 * smoothstep(0.5, 0.72, n * 0.6 + f * 0.4 + big * 0.12));
    col = mix(col, vec3(0.19, 0.085, 0.04) * (0.7 + f), uRust * smoothstep(0.52, 0.66, n * 0.55 + f * 0.25 + (1.0 - smoothstep(0.0, 1.0, vQ.y)) * 0.22));
    gBump = keep * uWave * 0.05 * sin(ph) + lap * 0.02 * keep;`, '', 'uniform float uRust, uWave;');
}

/** Sawn or weathered wood and other plain things that only need a little life. */
export function rough(noise: THREE.Texture, color: string, amount = 0.5, roughness = 0.85, metalness = 0) {
  return worn({ color, roughness, metalness }, 'rough', { uNoise: { value: noise }, uAmount: { value: amount } }, /* glsl */ `
    vec2 w = abs(vN0.y) > 0.7 ? vP.xz : abs(vN0.x) > abs(vN0.z) ? vP.zy : vP.xy;
    col *= 1.0 + uAmount * ((texture2D(uNoise, w / 3.1).g - 0.5) + 0.7 * (texture2D(uNoise, w / 0.9).b - 0.5) + 0.8 * (texture2D(uNoise, w / 17.0).g - 0.5));`, '', 'uniform float uAmount;');
}

/** Pavers in courses, mixed light and dark, with a ribbed yellow guide strip where uv.y is near zero. */
export function pavers(noise: THREE.Texture) {
  return worn({ color: '#a9a59c', roughness: 0.88 }, 'pavers', { uNoise: { value: noise } }, /* glsl */ `
    vec2 b = vec2(0.2, 0.2), q = vP.xz / b; q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
    vec2 id = floor(q), e = abs(fract(q) - 0.5) * b, fw2 = fwidth(vP.xz);
    float sharp = 1.0 - smoothstep(0.03, 0.14, max(fw2.x, fw2.y)), h = speck(id);
    float strip = step(abs(vQ.y), 0.2);
    vec3 light = mix(vec3(0.42, 0.42, 0.41), mix(vec3(0.62, 0.61, 0.58), vec3(0.27, 0.28, 0.30), step(0.62, h)), step(0.3, h));
    col = mix(vec3(0.44, 0.44, 0.43), light, 0.35 + 0.65 * sharp);
    float rib = 0.5 + 0.5 * cos(vQ.y / 0.05 * 6.2831853);
    col = mix(col, vec3(0.60, 0.42, 0.21) * (0.85 + 0.2 * rib * sharp), strip);
    col *= 1.0 - 0.5 * sharp * smoothstep(0.012, 0.004, min(b.x * 0.5 - e.x, b.y * 0.5 - e.y));
    col *= 0.8 + 0.4 * texture2D(uNoise, vP.xz / 5.0).g;
    col = mix(col, vec3(0.25, 0.2, 0.15), 0.35 * smoothstep(0.55, 0.75, texture2D(uNoise, vP.xz / 11.0).g));`);
}

/** Poured rubber: two colours of crumb, a little dusty. */
export function rubber(noise: THREE.Texture, color: string) {
  return worn({ color, roughness: 0.95 }, 'rubber', { uNoise: { value: noise } }, /* glsl */ `
    float g = speck(floor(vP.xz / 0.02)), keep = 1.0 - smoothstep(0.02, 0.08, fwidth(vP.x) + fwidth(vP.z));
    col *= 0.88 + 0.3 * texture2D(uNoise, vP.xz / 13.0).g + 0.5 * keep * (g - 0.5);
    col = mix(col, vec3(0.30, 0.26, 0.21), 0.42 * smoothstep(0.45, 0.8, texture2D(uNoise, vP.xz / 7.0).g * 0.6 + texture2D(uNoise, vP.xz / 1.9).b * 0.4));`);
}

/** Reads a photographed ground as light and dark only, so the colour stays ours. */
const GRAIN = /* glsl */ `uniform mediump sampler2DArray uPhoto;
vec3 grain(float layer, float m){ vec2 q = vP.xz / m; vec3 c = texture(uPhoto, vec3(q, layer)).rgb / max(textureLod(uPhoto, vec3(q, layer), 12.0).rgb, vec3(0.02)); return clamp(mix(vec3(dot(c, vec3(0.333))), c, 0.5), 0.3, 2.2); }`;

/** Kept grass late in the year: olive, thin in places, with leaves blown over it. */
export function lawn(noise: THREE.Texture, photos: THREE.Texture) {
  return worn({ color: '#fff', roughness: 1 }, 'lawn', { uNoise: { value: noise }, uPhoto: { value: photos } }, /* glsl */ `
    vec2 g = vP.xz; float n1 = texture2D(uNoise, g / 31.0).g, n2 = texture2D(uNoise, g / 6.1).g, n3 = texture2D(uNoise, g / 1.6).b;
    float detail = 1.0 - smoothstep(0.03, 0.2, fwidth(g.x) + fwidth(g.y));
    col = grain(0.0, 2.6) * mix(vec3(0.088, 0.118, 0.034), vec3(0.165, 0.165, 0.062), smoothstep(0.3, 0.7, n1 * 0.6 + n2 * 0.4));
    float bald = smoothstep(0.60, 0.74, n2 * 0.55 + n1 * 0.25 + n3 * 0.2);
    col = mix(col, grain(1.0, 2.9) * vec3(0.215, 0.17, 0.12), bald * 0.8);
    vec2 c = floor(g / 0.09); float leaf = step(0.965 - 0.10 * smoothstep(0.5, 0.75, n2), speck(c)) * detail;
    col = mix(col, mix(vec3(0.33, 0.19, 0.06), vec3(0.40, 0.29, 0.10), speck(c + 3.0)), leaf);
    gBump = (n3 * 0.03 + speck(floor(g / 0.05)) * 0.012) * detail;`, '', GRAIN);
}

/** Artificial grass: mown bands across the pitch, filled seams, darker where the goals wear it. */
export function pitch(noise: THREE.Texture, dir: [number, number]) {
  return worn({ color: '#fff', roughness: 0.95 }, 'pitch', { uNoise: { value: noise }, uDir: { value: new THREE.Vector2(...dir) } }, /* glsl */ `
    float a = dot(vP.xz, uDir), band = smoothstep(-0.12, 0.12, sin(a * 3.14159 / 4.0)), n = texture2D(uNoise, vP.xz / 9.0).g;
    col = mix(vec3(0.052, 0.115, 0.034), vec3(0.075, 0.150, 0.045), band) * (0.75 + 0.5 * n);
    col *= 0.9 + 0.25 * speck(floor(vP.xz / 0.05)) * (1.0 - smoothstep(0.02, 0.1, fwidth(vP.x)));`, '', 'uniform vec2 uDir;');
}

/** Old asphalt: cracks, cut-out patches, oil where cars stand. */
export function tarmac(noise: THREE.Texture, photos: THREE.Texture) {
  return worn({ color: '#fff', roughness: 0.93 }, 'tarmac', { uNoise: { value: noise }, uPhoto: { value: photos } }, /* glsl */ `
    vec2 g = vP.xz; float n1 = texture2D(uNoise, g / 27.0).g, n2 = texture2D(uNoise, g / 5.3).g, n4 = texture2D(uNoise, g / 1.1).b;
    float detail = 1.0 - smoothstep(0.03, 0.22, fwidth(g.x) + fwidth(g.y));
    col = grain(2.0, 2.9) * mix(vec3(0.118, 0.117, 0.115), vec3(0.185, 0.18, 0.17), n1 * 0.7 + n2 * 0.3) * mix(1.0, 0.8 + 0.4 * speck(floor(g / 0.02)), detail);
    vec2 c = floor(g / vec2(7.0, 5.0)); float cut = step(0.82, speck(c)); vec2 f = abs(fract(g / vec2(7.0, 5.0)) - 0.5);
    col *= 1.0 - 0.28 * cut * step(max(f.x * 1.3, f.y * 1.1), 0.36);
    float crack = smoothstep(0.022, 0.0, abs(texture2D(uNoise, g / 11.0).g - 0.5)) * smoothstep(0.4, 0.6, n1);
    col *= 1.0 - 0.5 * crack; col *= 1.0 - 0.35 * smoothstep(0.62, 0.8, n4 * 0.6 + n2 * 0.4);`, '', GRAIN);
}

/**
 * Mixed ground. Two pictures say what lies where: `where` holds asphalt, gravel and turned soil, `more` holds
 * leaf litter, snow and concrete. Their soft edges are broken up by noise, so nothing ends in a straight line.
 */
export function mixedGround(noise: THREE.Texture, photos: THREE.Texture, where: THREE.Texture, more: THREE.Texture, size: [number, number], at: [number, number]) {
  const m = worn({ color: '#fff', roughness: 1 }, 'mixed', { uNoise: { value: noise }, uPhoto: { value: photos }, uWhere: { value: where }, uMore: { value: more }, uBox: { value: new THREE.Vector4(at[0] - size[0] / 2, at[1] - size[1] / 2, 1 / size[0], 1 / size[1]) } }, /* glsl */ `
    vec2 g = vP.xz, q = (g - uBox.xy) * uBox.zw;
    vec3 a = texture2D(uWhere, q).rgb, b = texture2D(uMore, q).rgb;
    float n1 = texture2D(uNoise, g / 27.0).g, n2 = texture2D(uNoise, g / 5.3).g, n3 = texture2D(uNoise, g / 1.4).b, n4 = texture2D(uNoise, g / 0.37).b, n0 = texture2D(uNoise, g / 90.0).r;
    float frag = n2 * 0.5 + n3 * 0.3 + n4 * 0.2 - 0.5, detail = 1.0 - smoothstep(0.03, 0.22, max(fwidth(g.x), fwidth(g.y)));
    vec3 earth = grain(1.0, 3.1) * mix(vec3(0.185, 0.145, 0.105), vec3(0.26, 0.21, 0.155), n1);
    float green = smoothstep(0.46, 0.62, n1 * 0.55 + n2 * 0.3 + n0 * 0.25 + (n3 - 0.5) * 0.2);
    col = mix(earth, grain(0.0, 2.6) * mix(vec3(0.115, 0.125, 0.045), vec3(0.23, 0.19, 0.09), n2), green * 0.85);
    float hgt = n3 * 0.03 + green * n4 * 0.03;
    // turned soil: dark, lumpy
    float k = smoothstep(0.4, 0.6, a.b + frag * 0.7);
    col = mix(col, grain(1.0, 1.7) * vec3(0.115, 0.085, 0.062) * (0.6 + 0.9 * n3), k); hgt = mix(hgt, n3 * 0.16 + n4 * 0.06, k);
    // gravel: every stone its own grey
    k = smoothstep(0.42, 0.58, a.g + frag * 0.65);
    vec2 s = g / 0.045 + n4; float stone = speck(floor(s));
    vec3 gr = mix(vec3(0.235, 0.215, 0.19), vec3(0.30, 0.285, 0.265), n1) * (0.82 + 0.4 * n2);
    gr *= mix(1.0, 0.55 + 0.9 * stone, detail * 0.75) * mix(vec3(1.0), grain(2.0, 2.2), 0.7);
    gr = mix(gr, earth * 1.15, 0.6 * smoothstep(0.55, 0.7, n1 * 0.5 + n2 * 0.5));
    col = mix(col, gr, k); hgt = mix(hgt, stone * 0.012 * detail, k);
    // asphalt: pale with age, patched and cracked, crumbling at the rim
    k = smoothstep(0.44, 0.56, a.r + frag * 0.32);
    vec3 as = grain(2.0, 2.9) * mix(vec3(0.165, 0.16, 0.152), vec3(0.23, 0.22, 0.205), n1 * 0.7 + n2 * 0.3) * mix(1.0, 0.8 + 0.4 * speck(floor(g / 0.02)), detail);
    float crack = smoothstep(0.03, 0.0, abs(texture2D(uNoise, g / 11.0).g - 0.5)) * smoothstep(0.4, 0.6, n1) * detail;
    as *= 1.0 - 0.55 * crack; as = mix(as, earth, 0.4 * smoothstep(0.62, 0.45, a.r + frag * 0.32));
    col = mix(col, as, k); hgt = mix(hgt, -crack * 0.02, k);
    k = smoothstep(0.45, 0.55, b.b + frag * 0.12);
    col = mix(col, grain(3.0, 6.0) * vec3(0.33, 0.315, 0.29) * (0.75 + 0.5 * n2), k);
    // fallen leaves, then the last of the snow in the shade
    k = smoothstep(0.42, 0.62, b.r + frag * 0.9);
    float lf = speck(floor(g / 0.07 + n4 * 2.0));
    col = mix(col, mix(vec3(0.20, 0.135, 0.085), vec3(0.34, 0.24, 0.15), lf) * (0.6 + 0.7 * n4), k * 0.85); hgt = mix(hgt, lf * 0.03 * detail, k);
    k = smoothstep(0.47, 0.6, b.g + frag * 0.75);
    col = mix(col, vec3(0.74, 0.78, 0.84) * (0.86 + 0.2 * n3), k); hgt = mix(hgt, 0.05 + n2 * 0.05, k);
    col *= 0.88 + 0.26 * n0;
    vec2 e = min(q, 1.0 - q) * vec2(1.0 / uBox.z, 1.0 / uBox.w); float rimK = min(e.x, e.y) + frag * 14.0;
    diffuseColor.a = smoothstep(4.0, 11.0, rimK) * smoothstep(0.40, 0.55, texture2D(uWhere, q).a + frag * 0.5);
    gBump = hgt * detail;`, '', `uniform sampler2D uWhere, uMore; uniform vec4 uBox;\n${GRAIN}`);
  m.alphaToCoverage = true;
  return m;
}
