/** Every other building in town, raised from its real footprint, with windows drawn by the shader. */
import * as THREE from 'three';
import type { Land, Rect } from './atlas';
import type { Footprints } from './load';

/** Wall, second wall and roof tints (sRGB) per kind: house, flats, offices, works, public. */
const PALETTE: Record<Land, string[][]> = {
  uz: [
    ['#cfc4b0', '#b9a78e', '#d9d2c4', '#a8957c'], ['#cfc5b4', '#c2b39c', '#d8d2c6', '#b9b3a8'], ['#b9b7b2', '#cbc4b6', '#a39c92', '#d5d0c6'],
    ['#a9a49b', '#8f8a82', '#b7ab98', '#7f8a92'], ['#d2c5ab', '#c7b592', '#dad4c8', '#bca98a'],
  ],
  kr: [
    ['#b08a72', '#c7bfb3', '#9d7a66', '#d2ccc2'], ['#dcd8d0', '#cfcac2', '#e2dfd9', '#c4beb6'], ['#a9b0b6', '#c3c2be', '#8d959c', '#d0cdc6'],
    ['#a3a7a8', '#8d9294', '#b8b6b0', '#9aa7ad'], ['#a8755c', '#c9c2b6', '#8f6a58', '#d6d1c8'],
  ],
};
const ROOFS: Record<Land, string[]> = {
  uz: ['#8d8880', '#9b8f80', '#7c4a3c', '#6f7f78', '#a59c8e', '#86705c'],
  kr: ['#7f8583', '#6f7f72', '#8c8a84', '#787c80', '#93908a', '#667a6c'],
};

const linear = (list: string[]) => list.map((c) => new THREE.Color(c));

export class City {
  group = new THREE.Group();
  constructor(private land: Land, private shared: { uNight: { value: number }; uNoise: { value: THREE.Texture } }) {
    this.mat = this.material();
  }
  private mat: THREE.MeshStandardMaterial;

  /** Adds one town. `keep` can leave buildings out; `split` cuts it into tiles so what is off screen is skipped. */
  add(fp: Footprints, rect: Rect, height: (x: number, z: number) => number, keep: (x: number, z: number, h: number) => boolean, split = 3) {
    const ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2, w = rect[1] - rect[0], d = rect[3] - rect[2];
    const tiles = Array.from({ length: split * split }, () => ({ list: [] as [number, number][], v: 0, i: 0 }));
    let at = 0;
    for (let b = 0; b < fp.count; b++) {
      const n = fp.n[b]!, p = at;
      at += n;
      const x = fp.xy[p * 2]! / 4, z = fp.xy[p * 2 + 1]! / 4;
      if (!keep(x + ox, z + oz, fp.height[b]! / 10)) continue;
      const t = tiles[Math.min(split - 1, ((x / w + 0.5) * split) | 0) + split * Math.min(split - 1, ((z / d + 0.5) * split) | 0)]!;
      t.list.push([b, p]); t.v += n * 5; t.i += n * 6 + (n - 2) * 3;
    }
    for (const t of tiles) {
      if (!t.list.length) continue;
      const pos = new Float32Array(t.v * 3), nor = new Int8Array(t.v * 4), uv = new Uint16Array(t.v * 2), kin = new Uint8Array(t.v * 4), idx = new Uint32Array(t.i);
      let v = 0, i = 0;
      const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, a: number, h: number, seed: number, kind: number, tall: number, roof: number) => {
        pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
        nor[v * 4] = nx * 127; nor[v * 4 + 1] = ny * 127; nor[v * 4 + 2] = nz * 127;
        uv[v * 2] = a * 20; uv[v * 2 + 1] = h * 20;
        kin[v * 4] = seed; kin[v * 4 + 1] = kind; kin[v * 4 + 2] = tall; kin[v * 4 + 3] = roof;
        v++;
      };
      for (const [b, p] of t.list) {
        const n = fp.n[b]!, h = fp.height[b]! / 10, kind = fp.kind[b]!, seed = (b * 73 + p * 31) & 255, tall = Math.min(255, h);
        let lo = Infinity;
        for (let k = 0; k < n; k++) lo = Math.min(lo, height(fp.xy[(p + k) * 2]! / 4 + ox, fp.xy[(p + k) * 2 + 1]! / 4 + oz));
        const top = lo + h, X = (k: number) => fp.xy[(p + (k % n)) * 2]! / 4, Z = (k: number) => fp.xy[(p + (k % n)) * 2 + 1]! / 4;
        for (let k = 0; k < n; k++) {
          const x0 = X(k), z0 = Z(k), x1 = X(k + 1), z1 = Z(k + 1), l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l, nz = -(x1 - x0) / l, s = v;
          put(x0, lo - 1.5, z0, nx, 0, nz, 0, 0, seed, kind, tall, 0); put(x1, lo - 1.5, z1, nx, 0, nz, l, 0, seed, kind, tall, 0);
          put(x1, top, z1, nx, 0, nz, l, h + 1.5, seed, kind, tall, 0); put(x0, top, z0, nx, 0, nz, 0, h + 1.5, seed, kind, tall, 0);
          idx[i++] = s; idx[i++] = s + 2; idx[i++] = s + 1; idx[i++] = s; idx[i++] = s + 3; idx[i++] = s + 2;
        }
        const s = v;
        for (let k = 0; k < n; k++) put(X(k), top, Z(k), 0, 1, 0, X(k) + 400, Z(k) + 400, seed, kind, tall, 255);
        if (n === 4) { idx[i++] = s; idx[i++] = s + 2; idx[i++] = s + 1; idx[i++] = s; idx[i++] = s + 3; idx[i++] = s + 2; }
        else {
          const ring = Array.from({ length: n }, (_, k) => new THREE.Vector2(X(k), Z(k)));
          for (const f of THREE.ShapeUtils.triangulateShape(ring, [])) { idx[i++] = s + f[0]!; idx[i++] = s + f[2]!; idx[i++] = s + f[1]!; }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
      g.setAttribute('aWall', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('aKind', new THREE.BufferAttribute(kin, 4));
      g.setIndex(new THREE.BufferAttribute(idx.subarray(0, i), 1));
      const m = new THREE.Mesh(g, this.mat);
      m.position.set(ox, 0, oz);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false; m.updateMatrix();
      this.group.add(m);
    }
  }

  private material() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), land = this.land, shared = this.shared;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uWalls: { value: PALETTE[land].flatMap(linear) }, uRoofs: { value: linear(ROOFS[land]) } });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aWall; attribute vec4 aKind; varying vec2 vWall; varying vec4 vKind; varying vec2 vAt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall / 20.0; vKind = aKind; vAt = position.xz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', /* glsl */ `#include <common>
varying vec2 vWall, vAt; varying vec4 vKind;
uniform vec3 uWalls[20], uRoofs[6]; uniform float uNight; uniform sampler2D uNoise;
float hash(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float slab(float f, float a, float b, float w){ return mix(clamp((f - a) / w + 0.5, 0.0, 1.0) * clamp((b - f) / w + 0.5, 0.0, 1.0), b - a, smoothstep(0.45, 1.1, w)); }
float gGlass; vec3 gLit;`)
        .replace('#include <map_fragment>', /* glsl */ `
        float seed = floor(vKind.x + 0.5), tall = vKind.z; int kind = int(vKind.y + 0.5);
        float r1 = fract(seed * 0.618), r2 = fract(seed * 0.3819 + 0.2);
        gGlass = 0.0; gLit = vec3(0.0);
        vec3 col;
        if (vKind.w > 127.0) {
          col = uRoofs[int(r1 * 5.99)] * (0.8 + 0.35 * r2);
          vec4 n = texture2D(uNoise, vAt / 23.0);
          col *= 0.72 + 0.56 * n.g;
          float cell = hash(vec3(floor(vAt / 3.2), seed)); // plant and patches on the big flat roofs
          if (tall > 11.0) col *= 1.0 - 0.3 * step(0.86, cell) * (1.0 - smoothstep(0.2, 0.9, fwidth(vAt.x)));
        } else {
          col = uWalls[kind * 4 + int(r1 * 3.99)] * (0.86 + 0.24 * r2);
          float fh = kind == 3 ? 5.2 : 3.1, cw = kind == 1 ? 3.3 : kind == 2 ? 1.9 : kind == 3 ? 6.0 : 3.0;
          vec2 p = vec2(vWall.x / cw, (vWall.y - 1.5) / fh), w = max(fwidth(p), vec2(1e-4)), id = floor(p), f = fract(p);
          vec4 b = kind == 1 ? vec4(0.16, 0.84, 0.30, 0.86) : kind == 2 ? vec4(0.06, 0.94, 0.16, 0.95) : kind == 3 ? vec4(0.12, 0.88, 0.60, 0.88) : vec4(0.24, 0.76, 0.32, 0.80);
          float on = step(0.0, p.y) * (1.0 - smoothstep(tall / fh - 0.35, tall / fh - 0.25, p.y));
          float win = slab(f.x, b.x, b.y, w.x) * slab(f.y, b.z, b.w, w.y) * on;
          if (kind == 0 && tall < 7.0) win *= 0.55;
          float h = hash(vec3(id, seed));
          // floor bands and balcony shade give the flat wall some depth
          if (kind == 1) col *= 1.0 - 0.22 * slab(f.y, 0.0, 0.12, w.y) - 0.1 * step(0.5, fract(id.x * 0.5));
          if (kind == 3) col *= 0.9 + 0.1 * slab(fract(vWall.x / 0.8), 0.0, 0.5, fwidth(vWall.x / 0.8));
          col *= 0.9 + 0.2 * texture2D(uNoise, vWall / 19.0).g;
          col *= 0.62 + 0.38 * smoothstep(0.0, 9.0, vWall.y); // darker near the street
          gGlass = win;
          col = mix(col, vec3(0.030, 0.042, 0.052) * (0.7 + 0.8 * h), win * 0.93);
          float busy = kind == 3 ? 0.3 : kind == 2 ? mix(0.12, 0.6, r2) : mix(0.1, 0.46, r2);
          float far = smoothstep(0.5, 1.4, max(w.x, w.y));
          float lit = mix(step(1.0 - busy, h), busy, far);
          vec3 tone = mix(vec3(1.0, 0.58, 0.26), kind == 2 ? vec3(0.78, 0.88, 1.0) : vec3(1.0, 0.80, 0.55), fract(h * 7.0 + r1));
          gLit = tone * lit * win * (0.45 + 0.9 * fract(h * 13.0));
        }
        diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.12, gGlass);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gGlass * 0.35;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gLit * uNight * uNight * vec3(1.12, 0.98, 0.8) * (0.9 + 1.6 * fract(vKind.x * 0.173));');
    };
    return m;
  }
}
