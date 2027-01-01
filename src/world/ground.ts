/** The land itself: nested terrain, from a whole region down to one town, painted with satellite images. */
import * as THREE from 'three';
import type { Level, Rect } from './atlas';
import type { Heights } from './load';

export interface LevelData { level: Level; heights: Heights; map: THREE.Texture; details: { rect: Rect; map: THREE.Texture; mask: THREE.Texture }[]; }
/** A levelled building site: x, z, radius, height, and how far it takes to meet the slope. */
export interface Pad { x: number; z: number; r: number; blend: number; }

const inside = (r: Rect, x: number, z: number, m = 0) => x > r[0] + m && x < r[1] - m && z > r[2] + m && z < r[3] - m;

export function sample(g: Heights, x: number, z: number): number {
  const r = g.rect;
  const fx = Math.min(Math.max(((x - r[0]) / (r[1] - r[0])) * g.w - 0.5, 0), g.w - 1.001), fz = Math.min(Math.max(((z - r[2]) / (r[3] - r[2])) * g.h - 0.5, 0), g.h - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, d = g.data, k = j * g.w + i;
  return (d[k]! * (1 - u) + d[k + 1]! * u) * (1 - v) + (d[k + g.w]! * (1 - u) + d[k + g.w + 1]! * u) * v;
}

const uvOf = (r: Rect) => new THREE.Vector4(r[0], r[2], 1 / (r[1] - r[0]), 1 / (r[3] - r[2]));

export class Ground {
  group = new THREE.Group();
  shared: { uNight: { value: number }; uTime: { value: number }; uNoise: { value: THREE.Texture } };
  private levels: LevelData[];
  private lite: boolean;

  constructor(levels: LevelData[], noise: THREE.Texture, private photos: THREE.DataArrayTexture, pads: Pad[], step: number, private lush = 0) {
    this.levels = levels;
    this.lite = step > 1; // phones
    this.shared = { uNight: { value: 0 }, uTime: { value: 0 }, uNoise: { value: noise } };
    // Finer grids meet the coarser ground at their rim, so there is no cliff between levels.
    levels.forEach((l, i) => {
      if (i === 0) return;
      const g = l.heights, r = g.rect, m = Math.min(r[1] - r[0], r[3] - r[2]) * 0.1, up = levels.slice(0, i).reverse();
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const wx = r[0] + ((x + 0.5) / g.w) * (r[1] - r[0]), wz = r[2] + ((y + 0.5) / g.h) * (r[3] - r[2]);
        const e = Math.min(wx - r[0], r[1] - wx, wz - r[2], r[3] - wz) / m;
        if (e >= 1) continue;
        const k = Math.max(0, e) ** 2 * (3 - 2 * Math.max(0, e)), p = up.find((q) => inside(q.heights.rect, wx, wz))!;
        g.data[y * g.w + x] = sample(p.heights, wx, wz) * (1 - k) + g.data[y * g.w + x]! * k;
      }
    });
    for (const p of pads) {
      const l = this.finest(p.x, p.z), g = l.heights, r = g.rect, at = sample(g, p.x, p.z), R = p.r + p.blend;
      const cx = (r[1] - r[0]) / g.w, cz = (r[3] - r[2]) / g.h;
      for (let y = Math.max(0, ((p.z - R - r[2]) / cz) | 0); y <= Math.min(g.h - 1, ((p.z + R - r[2]) / cz) | 0); y++)
        for (let x = Math.max(0, ((p.x - R - r[0]) / cx) | 0); x <= Math.min(g.w - 1, ((p.x + R - r[0]) / cx) | 0); x++) {
          const d = Math.hypot(r[0] + (x + 0.5) * cx - p.x, r[2] + (y + 0.5) * cz - p.z), k = 1 - THREE.MathUtils.smoothstep(d, p.r, R);
          g.data[y * g.w + x] = g.data[y * g.w + x]! * (1 - k) + at * k;
        }
    }
    levels.forEach((l, i) => this.group.add(this.mesh(l, i, i === 0 ? step * 3 : i === 1 ? step * 2 : step)));
  }

  private finest(x: number, z: number): LevelData {
    for (let i = this.levels.length - 1; i > 0; i--) if (inside(this.levels[i]!.heights.rect, x, z)) return this.levels[i]!;
    return this.levels[0]!;
  }
  /** Terrain height at a point, in metres. */
  height = (x: number, z: number) => sample(this.finest(x, z).heights, x, z);

  private grids: { r: Rect; nx: number; nz: number; h: (i: number, j: number) => number }[] = [];
  /** Height of the drawn surface itself, triangle by triangle, for things that lie flat on it. */
  surface = (x: number, z: number) => {
    const g = this.grids[this.levels.indexOf(this.finest(x, z))]!, r = g.r;
    const fx = Math.min(Math.max(((x - r[0]) / (r[1] - r[0])) * g.nx, 0), g.nx - 1e-3), fz = Math.min(Math.max(((z - r[2]) / (r[3] - r[2])) * g.nz, 0), g.nz - 1e-3);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, b = g.h(i + 1, j), c = g.h(i, j + 1);
    if (u + v <= 1) { const a = g.h(i, j); return a + u * (b - a) + v * (c - a); }
    const d = g.h(i + 1, j + 1);
    return d + (1 - u) * (c - d) + (1 - v) * (b - d);
  };

  private mesh(l: LevelData, index: number, step: number) {
    const g = l.heights, r = g.rect, nx = Math.floor((g.w - 1) / step), nz = Math.floor((g.h - 1) / step);
    const kids = this.levels.filter((k, i) => i > index && (index === 0 ? i === 1 : inside(r, (k.heights.rect[0] + k.heights.rect[1]) / 2, (k.heights.rect[2] + k.heights.rect[3]) / 2)));
    const sink = index === 0 ? 260 : 90;
    const W = nx + 3, H = nz + 3, pos = new Float32Array(W * H * 3), nor = new Int8Array(W * H * 4);
    const cx = (r[1] - r[0]) / nx, cz = (r[3] - r[2]) / nz;
    const hAt = (i: number, j: number) => g.data[Math.min(g.h - 1, Math.round((j / nz) * (g.h - 1))) * g.w + Math.min(g.w - 1, Math.round((i / nx) * (g.w - 1)))]!;
    this.grids[index] = { r, nx, nz, h: hAt };
    for (let j = -1, k = 0; j <= nz + 1; j++) for (let i = -1; i <= nx + 1; i++, k++) {
      const ci = Math.min(Math.max(i, 0), nx), cj = Math.min(Math.max(j, 0), nz), x = r[0] + ci * cx, z = r[2] + cj * cz;
      let y = hAt(ci, cj);
      const nxv = (hAt(Math.max(ci - 1, 0), cj) - hAt(Math.min(ci + 1, nx), cj)) / (2 * cx), nzv = (hAt(ci, Math.max(cj - 1, 0)) - hAt(ci, Math.min(cj + 1, nz))) / (2 * cz), len = Math.hypot(nxv, 1, nzv);
      if (i !== ci || j !== cj) y -= index === 0 ? 3000 : 160; // skirt
      else if (kids.some((c) => inside(c.heights.rect, x, z, Math.max(cx, cz) * 1.2))) y -= sink;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      nor[k * 4] = (nxv / len) * 127; nor[k * 4 + 1] = 127 / len; nor[k * 4 + 2] = (nzv / len) * 127;
    }
    const idx = new Uint32Array((W - 1) * (H - 1) * 6);
    for (let j = 0, k = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.material(l, index));
    mesh.receiveShadow = index > 1;
    mesh.frustumCulled = index > 0;
    return mesh;
  }

  private material(l: LevelData, index: number) {
    const parent = index > 0 ? this.levels[Math.min(index, 2) - 1]! : null, n = l.details.length, shared = this.shared;
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    if (this.lite) (m as unknown as { defines: Record<string, string> }).defines = { STANDARD: '', LITE: '' };
    m.customProgramCacheKey = () => `ground${n}${parent ? 'p' : ''}${index > 1 ? 'n' : ''}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, {
        uPhoto: { value: this.photos }, uLush: { value: this.lush },
        uBase: { value: l.map }, uBaseR: { value: uvOf(l.level.rect) },
        ...(parent && { uParent: { value: parent.map }, uParentR: { value: uvOf(parent.level.rect) } }),
        ...Object.fromEntries(l.details.flatMap((d, i) => [[`uDet${i}`, { value: d.map }], [`uMask${i}`, { value: d.mask }], [`uDetR${i}`, { value: uvOf(d.rect) }]])),
      });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', /* glsl */ `
        vec3 transformed = position;
        vW = position;
        float far = max(0.0, distance(position.xz, cameraPosition.xz) - 9000.0);
        transformed.y -= far * far / 12742000.0; // the Earth curves away`);
      const decl = l.details.map((_, i) => `uniform sampler2D uDet${i}, uMask${i}; uniform vec4 uDetR${i};`).join('\n');
      const paint = l.details.map((_, i) => /* glsl */ `
        { vec2 q = (wp - uDetR${i}.xy) * uDetR${i}.zw; float k = rim(q, 0.045);
          if (k > 0.0) { vec4 c = texture2D(uDet${i}, q); vec4 a = texture2D(uMask${i}, q); land = mix(land, c.rgb, k); mask = mix(mask, a.rgb, k); near = max(near, k); } }`).join('');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', /* glsl */ `#include <common>
varying vec3 vW;

#define SNOW_K (1.0 - gWater)
#define WET_K (0.45 * (1.0 - gWater))
uniform sampler2D uBase, uNoise; uniform vec4 uBaseR; uniform mediump sampler2DArray uPhoto;
// how a photographed surface varies around its own average
vec3 grit(float layer, float metres){ vec2 q = vW.xz / metres; return texture(uPhoto, vec3(q, layer)).rgb / max(textureLod(uPhoto, vec3(q, layer), 12.0).rgb, vec3(0.02)); } uniform float uNight, uTime, uLush;
${parent ? 'uniform sampler2D uParent; uniform vec4 uParentR;' : ''}
${decl}
float h1(vec2 p){ return fract(sin(dot(p, vec2(12.71, 31.17))) * 4375.85); }
// what the picture from orbit is too coarse for: fields with their furrows, tracks and rows of trees between them, and villages
vec3 fields(vec3 land, vec2 p, float px){
  vec2 c = floor(p / 3700.0 + (texture2D(uNoise, p / 21000.0).rg - 0.5) * 1.6); float a = (h1(c) - 0.5) * 1.5; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
  float row = floor(q.y / 260.0), w = 250.0 + 330.0 * h1(vec2(row, c.x)); q.x += h1(vec2(row, 3.0)) * 900.0; vec2 cell = vec2(floor(q.x / w), row), f = vec2(fract(q.x / w) * w, fract(q.y / 260.0) * 260.0);
  float id = h1(cell + c * 7.0), id2 = h1(cell * 1.7 + 9.0), soft = clamp(px, 2.0, 60.0), lum = mix(0.12, dot(land, vec3(0.3, 0.56, 0.14)), 0.62);
  vec3 crop = id < 0.3 ? vec3(0.84, 1.1, 0.6) : id < 0.55 ? vec3(1.22, 1.05, 0.74) : id < 0.8 ? vec3(0.74, 0.7, 0.68) : vec3(1.02, 1.0, 0.9); crop *= 0.82 + 0.36 * id2;
  float along = id2 > 0.5 ? f.x : f.y; crop *= 1.0 + 0.16 * sin(along * 0.7) * (1.0 - smoothstep(0.8, 3.5, px)) + 0.1 * sin(along * 0.11 + id * 9.0) * (1.0 - smoothstep(8.0, 26.0, px));
  vec3 o = mix(max(land, lum * 0.5), lum * mix(vec3(1.08, 1.0, 0.84), vec3(1.0), 0.3), 0.35) * crop; o = mix(o, vec3(0.06, 0.088, 0.034) * (0.5 + lum * 3.0), id < 0.3 ? 0.42 : 0.0);
  float e = min(min(f.x, w - f.x), min(f.y, 260.0 - f.y)), path = 1.0 - smoothstep(3.0, 3.0 + soft, e), rowed = step(0.55, h1(vec2(row, 5.0))) * (1.0 - smoothstep(9.0, 9.0 + soft, f.y));
  o = mix(o, vec3(lum) * vec3(1.35, 1.2, 1.0), path * 0.55 * min(1.0, 14.0 / soft));
  float tree = smoothstep(0.35, 0.6, texture2D(uNoise, p / 34.0).b); o = mix(o, vec3(0.03, 0.045, 0.018) + lum * 0.12, rowed * mix(0.75, tree, 1.0 - smoothstep(4.0, 14.0, px)) * min(1.0, 22.0 / soft));
  if (id > 0.93 && px < 40.0 && px > 1.0) { vec2 k = q / vec2(27.0, 34.0), i = floor(k), g = fract(k) - 0.5 + (vec2(h1(i), h1(i + 5.0)) - 0.5) * 0.3; float hs = step(0.25, h1(i + 2.0)) * (1.0 - smoothstep(0.24, 0.24 + soft / 27.0, abs(g.x))) * (1.0 - smoothstep(0.17, 0.17 + soft / 34.0, abs(g.y))); float t = h1(i + 8.0); vec3 roof = t < 0.6 ? vec3(0.42, 0.42, 0.41) : t < 0.8 ? vec3(0.36, 0.13, 0.08) : vec3(0.2, 0.28, 0.33); o = mix(o * 0.9, roof * (0.8 + 0.4 * step(0.0, g.y)), hs * 0.9 * smoothstep(1.0, 2.0, px)); }
  return o;
}
float rim(vec2 q, float w){ vec2 e = smoothstep(vec2(0.0), vec2(w), q) * smoothstep(vec2(0.0), vec2(w), 1.0 - q); return e.x * e.y; }
float gWater, gLamp, gShore, gRelief, gClose;
float lampAt(vec2 w, float lod){ float s = 0.0; vec2 q; ${l.details.map((_, i) => `q = (w - uDetR${i}.xy) * uDetR${i}.zw; if (rim(q, 0.01) > 0.0) s += textureLod(uMask${i}, q, lod).b;`).join(' ')} return s; }`)
        .replace('#include <map_fragment>', /* glsl */ `
        // the satellite's soft borders get a natural, broken line close to the camera
        gClose = 1.0 - smoothstep(350.0, 1500.0, length(vViewPosition)); gRelief = 0.0;
        vec2 wp = vW.xz;
        if (gClose > 0.0) wp += ((texture2D(uNoise, vW.xz / 97.0).rg - 0.5) * 7.0 + (texture2D(uNoise, vW.zx / 19.0).rg - 0.5) * 3.0 + (texture2D(uNoise, vW.xz / 3.3).gb - 0.5) * 0.9) * gClose;
        vec2 q0 = (vW.xz - uBaseR.xy) * uBaseR.zw;
        vec3 land = texture2D(uBase, q0).rgb, mask = vec3(0.0);
        float near = 0.0;
        ${parent ? 'land = mix(texture2D(uParent, (vW.xz - uParentR.xy) * uParentR.zw).rgb, land, rim(q0, 0.12));' : ''}
        ${paint}
        // the pictures from orbit are a little gaudy: bring them back to dust and dry grass
        land = mix(vec3(dot(land, vec3(0.3, 0.56, 0.14))) * vec3(1.05, 1.0, 0.88), land, 0.62) * mix(0.8, 1.0, near);
        float px = max(length(dFdx(vW.xz)), length(dFdy(vW.xz)));
        if (near < 0.99 && px < 130.0) {
          vec3 up = normalize(cross(dFdx(vW), dFdy(vW))); float flat_ = smoothstep(0.985, 0.997, abs(up.y)), open_ = smoothstep(-0.004, 0.006, max(land.r, land.g) - land.b * 1.02);
          land = mix(land, fields(land, vW.xz, px), flat_ * open_ * ${index > 1 ? '0.35' : '1.0'} * (1.0 - near) * (1.0 - smoothstep(50.0, 130.0, px)));
        }
        // grain at three scales keeps the ground alive close up; it averages out far away
        float g1 = texture2D(uNoise, vW.xz / 310.0).g, g2 = texture2D(uNoise, vW.xz / 47.0).g, g3 = texture2D(uNoise, vW.xz / 9.0).b;
        gWater = smoothstep(0.42, 0.6, mask.r);
        land *= mix(1.0 + (g1 - 0.5) * 0.35 + (g2 - 0.5) * 0.4 + (g3 - 0.5) * 0.34, 1.0, gWater * 0.9);
        // close to the camera, real grass, earth and paving take over from the satellite picture
        if (gClose > 0.0 && near > 0.0 && gWater < 0.99) {
          float lumL = dot(land, vec3(0.3, 0.56, 0.14)), hi = max(max(land.r, land.g), land.b), lo = min(min(land.r, land.g), land.b);
          float green = smoothstep(-0.012, 0.03, land.g - max(land.r, land.b) * 0.97), grey = (1.0 - smoothstep(0.02, 0.07, hi - lo)) * (1.0 - green) * mix(smoothstep(0.13, 0.25, lumL), smoothstep(0.3, 0.45, lumL), step(0.2, uLush)), wood = smoothstep(0.25, 0.7, mask.g);
          float c1 = texture2D(uNoise, vW.xz / 53.0).g, c2 = texture2D(uNoise, vW.zx / 14.0).g, c3 = texture2D(uNoise, vW.xz / 2.1).b;
          // grass grows in clumps, thins to dry stalks and gives way to trodden earth and gravel
          float turfK = smoothstep(0.32, 0.72, green * 0.86 + (c1 - 0.5) * 0.9 + (c2 - 0.5) * 0.7 + (c3 - 0.5) * 0.35 + 0.12 + uLush * (1.0 - 0.75 * step(20000.0, vW.z)));
          #ifndef LITE
          float stony = smoothstep(0.52, 0.72, c2 * 0.6 + texture2D(uNoise, vW.zx / 31.0).g * 0.5) * (1.0 - turfK);
#endif
          float lushK = uLush * (1.0 - 0.75 * step(20000.0, vW.z)); // Bekobod lies far to the south and is seen in winter
#ifdef LITE // a phone reads each surface once
          vec3 turf = texture(uPhoto, vec3(vW.xz / 2.6, 0.0)).rgb, clover = turf * vec3(0.92, 0.84, 1.3);
          vec3 soil = texture(uPhoto, vec3(vW.xz / 3.3, 1.0)).rgb;
          soil = mix(vec3(dot(soil, vec3(0.35, 0.5, 0.15))), soil, 0.62) * vec3(1.32, 1.27, 1.2);
#else
          vec3 turf = mix(texture(uPhoto, vec3(vW.xz / 2.6, 0.0)).rgb, texture(uPhoto, vec3(vW.zx / 9.7, 0.0)).rgb, 0.35), clover = texture(uPhoto, vec3(vW.xz / 3.7 + 0.31, 4.0)).rgb * vec3(0.9, 0.78, 1.5);
          vec3 soil = mix(texture(uPhoto, vec3(vW.xz / 3.3, 1.0)).rgb, texture(uPhoto, vec3(vW.zx / 13.0, 1.0)).rgb, 0.4); soil = mix(vec3(dot(soil, vec3(0.35, 0.5, 0.15))), soil, 0.62) * vec3(1.32, 1.27, 1.2);
#endif
          turf = mix(turf, clover, smoothstep(0.42, 0.68, c2 * 0.7 + c1 * 0.35) * smoothstep(0.1, 0.3, lushK)) * vec3(0.98, 0.94, 1.0);
          turf = mix(turf, dot(turf, vec3(0.33)) * vec3(1.5, 1.28, 0.74), smoothstep(0.42, 0.75, c1 * 0.7 + c3 * 0.35) * (0.85 - lushK * 1.3)); // straw
          turf *= 0.8 + 0.4 * c2; soil *= 0.82 + 0.36 * c1;
#ifdef LITE
          vec3 real = soil;
#else
          vec3 real = mix(soil, texture(uPhoto, vec3(vW.xz / 1.9, 2.0)).rgb * vec3(1.9, 1.8, 1.65), stony * 0.55);
#endif
          real = mix(real, turf, turfK);
          real = mix(real, texture(uPhoto, vec3(vW.xz / 3.2, 3.0)).rgb * 0.95, grey * 0.7 * (1.0 - turfK) * (1.0 - wood));
          // under trees: fallen leaves over dark earth, with moss and thin grass between
          vec3 litter = soil * mix(vec3(0.78, 0.74, 0.6), vec3(1.15, 0.92, 0.6), smoothstep(0.4, 0.7, c3 * 0.6 + c2 * 0.5));
          real = mix(real, mix(litter, turf * 0.85, smoothstep(0.34, 0.62, c1 * 0.5 + c2 * 0.4 + c3 * 0.25) * 0.85), wood * 0.9);
          gRelief = dot(real, vec3(0.33));
          float lumR = max(dot(real, vec3(0.3, 0.56, 0.14)), 0.01);
          real *= clamp(pow(lumL / mix(lumR, 0.12, 0.75), 0.4), 0.72, 1.3);
          land = mix(land, real, gClose * near * (1.0 - gWater) * 0.92);
        }
        diffuseColor.rgb = mix(land, vec3(0.012, 0.034, 0.034) + land * 0.22, gWater);
        // street lamps where the roads are; farther out, a scatter of lights where the image shows a town
        float lum = dot(land, vec3(0.33)), sat = max(max(land.r, land.g), land.b) - min(min(land.r, land.g), land.b);
        float town = 0.0, spark = 0.0, dots = 0.0;
        if (uNight > 0.0) { // nothing to light by day
        town = smoothstep(0.075, 0.19, lum) * smoothstep(0.07, 0.02, sat);
        spark = smoothstep(0.72, 0.95, texture2D(uNoise, vW.xz / 2600.0).a) * 3.0 + 0.16;
        spark *= 0.25 + 1.7 * smoothstep(0.4, 0.66, texture2D(uNoise, vW.xz / 5300.0).g) * smoothstep(0.3, 0.62, texture2D(uNoise, vW.xz / 900.0).g);
        // single lamps and headlights, dissolving into an even glow with distance
        dots = smoothstep(0.62, 0.92, texture2D(uNoise, vW.xz / 1500.0).a);
        }
        gLamp = mask.b * mask.b * (0.22 + 3.2 * dots) + (1.0 - near) * town * spark * 1.1;
        gShore = 0.0;
        if (gWater > 0.01 && uNight > 0.05) { // lights on the bank draw long streaks on the river
          vec2 away = normalize(vW.xz - cameraPosition.xz);
          float wob = texture2D(uNoise, vW.xz / 37.0 + uTime * 0.012).g - 0.5;
          for (int i = 1; i < 9; i++) { vec2 p = vW.xz + (away + vec2(-away.y, away.x) * wob * 0.16) * float(i * i) * 9.0; gShore += lampAt(p, 2.5 + float(i) * 0.25) * (1.0 - float(i) / 10.0); }
          gShore *= 0.16 * (0.55 + 0.9 * texture2D(uNoise, vW.xz / vec2(19.0, 7.0) + uTime * 0.02).b);
        }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.17, gWater);')
        .replace('#include <normal_fragment_maps>', /* glsl */ `
        if (gRelief > 0.0) { // pebbles and tufts catch the light
          float fine_ = 1.0 - smoothstep(0.05, 0.5, max(fwidth(vW.x), fwidth(vW.z)));
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
          vec2 dh = vec2(dFdx(gRelief), dFdy(gRelief)) * 0.24 * fine_;
          normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }
        if (gWater > 0.01) {
          vec2 w = texture2D(uNoise, vW.xz / 61.0 + uTime * vec2(0.010, 0.006)).rg + texture2D(uNoise, vW.zx / 23.0 - uTime * vec2(0.012, 0.017)).gb + texture2D(uNoise, vW.xz / 240.0 + uTime * 0.002).gr - 1.5;
          float calm = 0.16 / (1.0 + length(vViewPosition) / 2600.0);
          vec3 wn = normalize(vec3(w.x * calm, 1.0, w.y * calm));
          normal = normalize(mix(normal, (viewMatrix * vec4(wn, 0.0)).xyz, gWater));
        }`)
        .replace('#include <emissivemap_fragment>', /* glsl */ `
        totalEmissiveRadiance += uNight * (1.0 - gWater) * (vec3(1.0, 0.56, 0.24) * gLamp * 1.5 + land * vec3(0.10, 0.075, 0.06));
        totalEmissiveRadiance += uNight * gWater * vec3(1.0, 0.62, 0.32) * gShore;`);
    };
    return m;
  }
}
