/**
 * Streets drawn from their mapped centre lines: asphalt with lanes, crossings and wear, a kerb and
 * pavement beside it, and at night the pools under the lamps and the lights of moving traffic.
 * Everything on the road is worked out in the shader, so it stays sharp at any distance.
 */
import * as THREE from 'three';
import type { Land, Rect } from './atlas';
import type { RoadList } from './load';
import type { Assets } from './assets';
import { carGeometry, carMaterial, farCar, kindOf } from './places/car';
import { PAINT } from './streets';

export interface RoadShared { uNight: { value: number }; uTime: { value: number }; uNoise: { value: THREE.Texture } }
type Surface = (x: number, z: number) => number;
type Lane = { x: Float32Array; y: Float32Array; z: Float32Array; at: Float32Array; long: number; off: number; speed: number };
type Trip = { lane: Lane; from: number };
/** Where a car is now: nose along the road, kept to the right, shrinking away at either end of its stretch. */
function drive({ lane: l, from }: Trip, time: number, m: THREE.Matrix4) {
  const d = (from + time * l.speed) % l.long;
  let k = 1;
  while (l.at[k]! < d) k++;
  const a = l.at[k - 1]!, t = (d - a) / (l.at[k]! - a || 1), dx = l.x[k]! - l.x[k - 1]!, dz = l.z[k]! - l.z[k - 1]!, dy = l.y[k]! - l.y[k - 1]!, q = Math.hypot(dx, dz) || 1, fx = dx / q, fz = dz / q, s = Math.min(1, d / 6, (l.long - d) / 6);
  return m.set(fz * s, 0, fx * s, l.x[k - 1]! + dx * t - fz * l.off, 0, s, (dy / q) * s, l.y[k - 1]! + dy * t, -fx * s, 0, fz * s, l.z[k - 1]! + dz * t + fx * l.off, 0, 0, 0, 1);
}
/** Slowest rank with painted lanes. */
const PAINTED = 5;

export class Roads {
  group = new THREE.Group();
  private road: THREE.Material;
  private walk: THREE.Material;
  private lanes: Lane[] = [];
  private cars: { mesh: THREE.InstancedMesh; far: THREE.InstancedMesh; trips: Trip[]; x: number; z: number }[] = [];
  private night: { value: number };
  constructor(private land: Land, assets: Assets, shared: RoadShared, private fine: boolean) {
    this.night = shared.uNight;
    this.road = material(assets, shared, land, false);
    this.walk = material(assets, shared, land, true);
  }

  add(list: RoadList, rect: Rect, surface: Surface, keep: (x: number, z: number) => boolean, near: (x: number, z: number) => boolean, split = 3) {
    const ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2, w = rect[1] - rect[0], d = rect[3] - rect[2];
    const road = Array.from({ length: split * split }, () => new Strip()), walk = Array.from({ length: split * split }, () => new Strip());
    for (let r = 0, at = 0; r < list.count; r++) {
      const n = list.points[r]!, rank = list.rank[r]!, half = list.width[r]! / 8, first = at;
      at += n;
      if (!this.fine && rank < 3 && !near(list.xy[first * 2]! / 4 + ox, list.xy[first * 2 + 1]! / 4 + oz)) continue;
      const P = (k: number) => [list.xy[(first + k) * 2]! / 4, list.xy[(first + k) * 2 + 1]! / 4] as const;
      const mid = P(n >> 1), tile = Math.min(split - 1, Math.max(0, ((mid[0] / w + 0.5) * split) | 0)) + split * Math.min(split - 1, Math.max(0, ((mid[1] / d + 0.5) * split) | 0));
      const paved = this.fine && rank >= 3 && this.land === 'uz' ? near(mid[0] + ox, mid[1] + oz) || rank >= PAINTED : this.fine && rank >= 3 && near(mid[0] + ox, mid[1] + oz);
      if (rank >= 4 && list.width[r]! >= 24 && near(mid[0] + ox, mid[1] + oz)) this.lane(Array.from({ length: n }, (_, k) => P(k)), ox, oz, surface, keep, half, rank);
      let run = 0, open = false;
      for (let k = 0; k < n; k++) {
        const [x, z] = P(k), [ax, az] = P(Math.max(0, k - 1)), [bx, bz] = P(Math.min(n - 1, k + 1));
        if (k) run += Math.hypot(x - ax, z - az);
        if (!keep(x + ox, z + oz)) { open = false; continue; }
        // the side direction, a little longer at corners so the width holds
        let nx = 0, nz = 0;
        const l0 = Math.hypot(x - ax, z - az), l1 = Math.hypot(bx - x, bz - z);
        if (l0 > 0.01) { nx -= (z - az) / l0; nz += (x - ax) / l0; }
        if (l1 > 0.01) { nx -= (bz - z) / l1; nz += (bx - x) / l1; }
        const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        const stretch = l0 > 0.01 && l1 > 0.01 ? Math.min(1.6, 2 / l) : 1;
        const put = (s: Strip, reach: number, lift: number, cols: number) => {
          for (let c = 0; c < cols; c++) {
            const u = (c / (cols - 1)) * 2 - 1, e = u * reach * stretch, px = x + nx * e, pz = z + nz * e;
            s.pos.push(px, surface(px + ox, pz + oz) + lift, pz); s.uv.push(u * reach, run); s.dir.push(-nz * -127, nx * -127);
            s.info.push(Math.round(half * 8), list.near[first + k]!, rank, (r * 53) & 255);
          }
          if (open) for (let c = 0; c + 1 < cols; c++) { const b = s.count + c, a = b - cols; s.idx.push(a, a + 1, b, a + 1, b + 1, b); }
          s.count += cols;
        };
        put(road[tile]!, half, 0.17 + rank * 0.016, half > 6 ? 5 : 3);
        if (paved) put(walk[tile]!, half + 3.2, 0.1, half > 6 ? 5 : 3);
        open = true;
      }
    }
    const make = (s: Strip, mat: THREE.Material, order: number) => {
      if (!s.idx.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
      g.setAttribute('aRoad', new THREE.Float32BufferAttribute(s.uv, 2));
      g.setAttribute('aDir', new THREE.BufferAttribute(Int8Array.from(s.dir), 2, true));
      g.setAttribute('aInfo', new THREE.BufferAttribute(Uint8Array.from(s.info), 4));
      g.setIndex(s.idx);
      const m = new THREE.Mesh(g, mat);
      m.position.set(ox, 0, oz); m.receiveShadow = true; m.renderOrder = order;
      m.matrixAutoUpdate = false; m.updateMatrix();
      this.group.add(m);
    };
    walk.forEach((s) => make(s, this.walk, 1)); road.forEach((s) => make(s, this.road, 2));
  }

  /** A stretch of road that daytime cars drive along, one lane each way. */
  private lane(pts: (readonly [number, number])[], ox: number, oz: number, surface: Surface, keep: (x: number, z: number) => boolean, half: number, rank: number) {
    if (pts.some(([x, z]) => !keep(x + ox, z + oz))) return;
    for (const way of [1, -1]) {
      const p = way > 0 ? pts : [...pts].reverse(), n = p.length, l: Lane = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), at: new Float32Array(n), long: 0, off: Math.min(half - 1.6, half * 0.5), speed: 7 + rank * 1.4 + way };
      p.forEach(([x, z], i) => { l.x[i] = x + ox; l.z[i] = z + oz; l.y[i] = surface(x + ox, z + oz) + 0.17 + rank * 0.016; if (i) l.long += Math.hypot(x - p[i - 1]![0], z - p[i - 1]![1]); l.at[i] = l.long; });
      if (l.long > 70) this.lanes.push(l);
    }
  }
  /** Puts the cars on the road, once every town is in. They are grouped by square kilometre, so only those around the camera are drawn. */
  traffic(max: number) {
    const all = this.lanes.reduce((s, l) => s + l.long, 0), n = Math.min(max, Math.round(all / 48)), cells = new Map<string, Trip[]>();
    let seed = 41;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      let d = rnd() * all;
      const lane = this.lanes.find((l) => (d -= l.long) < 0) ?? this.lanes[0]!, key = `${Math.round(lane.x[0]! / 1000)},${Math.round(lane.z[0]! / 1000)}`;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push({ lane, from: rnd() * lane.long });
    }
    const mat = carMaterial(), c = new THREE.Color(), sort = new Map<string, Trip[]>();
    for (const [key, trips] of cells) trips.forEach((t, i) => { const k = `${key},${kindOf(this.land, i + key.length * 7)}`; (sort.get(k) ?? sort.set(k, []).get(k)!).push(t); });
    for (const [key, trips] of sort) {
      const kind = key.split(',')[2], [x, z] = key.split(',').map((v) => +v * 1000) as [number, number];
      const fill = (g: THREE.BufferGeometry) => {
        const o = new THREE.InstancedMesh(g, mat, trips.length);
        trips.forEach((_, i) => o.setColorAt(i, c.set(PAINT[(i * 5) % PAINT.length]!)));
        o.frustumCulled = false; o.receiveShadow = true; o.userData['soft'] = true;
        this.group.add(o);
        return o;
      };
      this.cars.push({ mesh: fill(carGeometry(false, kind)), far: fill(farCar(kind)), trips, x, z });
    }
  }
  private m = new THREE.Matrix4();
  private paint = new THREE.Color();
  /** Cars near the eye keep their shape; the rest, a few pixels long, are boxes. */
  tick = (time: number, focus: THREE.Vector3, eye: THREE.Vector3 = focus) => {
    const reach = (this.fine ? 600 : 260) ** 2;
    for (const { mesh, far, trips, x, z } of this.cars) {
      mesh.visible = far.visible = this.night.value < 0.6 && Math.hypot(x - focus.x, z - focus.z) < 1300;
      if (!mesh.visible) continue;
      let near = 0, rest = 0;
      trips.forEach((t, i) => {
        const e = drive(t, time, this.m).elements, close = (e[12]! - eye.x) ** 2 + (e[13]! - eye.y) ** 2 + (e[14]! - eye.z) ** 2 < reach;
        const o = close ? mesh : far, k = close ? near++ : rest++;
        o.setMatrixAt(k, this.m); o.setColorAt(k, this.paint.set(PAINT[(i * 5) % PAINT.length]!));
      });
      for (const [o, n] of [[mesh, near], [far, rest]] as const) { o.count = n; o.instanceMatrix.needsUpdate = true; o.instanceColor!.needsUpdate = true; }
    }
  };
}

class Strip { pos: number[] = []; uv: number[] = []; dir: number[] = []; info: number[] = []; idx: number[] = []; count = 0; }

function material(a: Assets, shared: RoadShared, land: Land, walk: boolean) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0, polygonOffset: true, polygonOffsetFactor: walk ? -1 : -2, polygonOffsetUnits: walk ? -8 : -16 });
  m.alphaToCoverage = true;
  m.customProgramCacheKey = () => `road${land}${walk}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uPhoto: { value: a.ground } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aRoad, aDir; attribute vec4 aInfo; varying vec2 vRoad, vDir; varying vec4 vInfo; varying vec3 vWorld;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', /* glsl */ `
        vec3 transformed = position;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz; vRoad = aRoad; vDir = aDir; vInfo = aInfo;
        float curve = max(0.0, distance(vWorld.xz, cameraPosition.xz) - 9000.0);
        transformed.y -= curve * curve / 12742000.0;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
#define SNOW_K 0.42

varying vec2 vRoad, vDir; varying vec4 vInfo; varying vec3 vWorld;
uniform mediump sampler2DArray uPhoto; uniform sampler2D uNoise; uniform float uNight, uTime;
float hash1(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 gGlow;
// a painted stripe of half width h at distance d, one pixel soft, fading as it gets thinner than a pixel
float stripe(float d, float h, float px){ return clamp((h - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * h / px); }`)
      .replace('#include <map_fragment>', /* glsl */ `
        float u = vRoad.x, v = vRoad.y, halfW = vInfo.x / 8.0, near = vInfo.y / 2.0, rank = floor(vInfo.z + 0.5), seed = floor(vInfo.w + 0.5);
        float pu = max(fwidth(u), 1e-4), pv = max(fwidth(v), 1e-4), n1 = texture2D(uNoise, vWorld.xz / 41.0).g, n2 = texture2D(uNoise, vWorld.xz / 7.3).b, n3 = texture2D(uNoise, vWorld.xz / 170.0).r;
        float side = abs(u), alpha = 1.0;
        gGlow = vec3(0.0);
        vec3 col;
${walk ? /* glsl */ `
        // kerb, then paving slabs that break up into the ground
        float out_ = side - halfW;
        vec3 slab = texture(uPhoto, vec3(vWorld.xz / 3.2, 3.0)).rgb;
        vec2 cell = vec2(u, v) / 0.5; vec2 e = abs(fract(cell) - 0.5);
        float joint = smoothstep(0.42, 0.5, max(e.x, e.y)) * (1.0 - smoothstep(0.1, 0.5, max(pu, pv)));
        col = mix(vec3(${land === 'uz' ? '0.36, 0.325, 0.28' : '0.30, 0.285, 0.27'}), slab, 0.35) * (0.72 + 0.5 * n1) * (1.0 - 0.35 * joint) * (0.94 + 0.12 * hash1(vec3(floor(cell), seed)));
        col = mix(col, vec3(0.52, 0.5, 0.46) * (0.8 + 0.3 * n2), stripe(out_ - 0.14, 0.14, pu));
        alpha = 1.0 - smoothstep(2.0, 3.1, out_ + (n1 - 0.5) * 1.6 + (n2 - 0.5) * 0.7);
        float grass = smoothstep(1.7, 2.0, out_);
        col = mix(col, col * 0.72, grass);` : /* glsl */ `
        bool painted = rank > ${PAINTED - 0.5};
        float lanes = max(2.0, 2.0 * floor(halfW / 3.1)), laneW = (halfW - 0.5) / (lanes * 0.5), lane = floor(side / laneW), inLane = fract(side / laneW);
        vec3 tar = texture(uPhoto, vec3(vWorld.xz / 3.7, 2.0)).rgb, tar2 = texture(uPhoto, vec3(vWorld.zx / 13.0, 2.0)).rgb;
        float grain = dot(tar + tar2, vec3(0.1667)) / max(dot(textureLod(uPhoto, vec3(0.5, 0.5, 2.0), 12.0).rgb, vec3(0.3333)), 0.02);
        col = ${land === 'uz' ? 'mix(vec3(0.098, 0.094, 0.090), vec3(0.15, 0.135, 0.115), clamp(1.2 - rank * 0.17, 0.0, 1.0))' : 'vec3(0.072, 0.073, 0.077)'} * clamp(grain, 0.5, 1.7);
        col *= 0.78 + 0.5 * n3;
        // worn wheel tracks, an oil line down the middle of a lane, patches and joints
        if (painted) {
          float track = exp(-pow((abs(inLane - 0.5) - 0.24) / 0.11, 2.0)), oil = exp(-pow((inLane - 0.5) / 0.1, 2.0));
          col *= 1.0 + 0.16 * track - 0.2 * oil * (0.5 + n1);
        }
        float patchy = step(0.86, hash1(vec3(floor(vec2(u + n1 * 0.4, v) / vec2(2.6, 9.0)), seed)));
        col *= 1.0 - 0.22 * patchy * (1.0 - smoothstep(0.5, 2.0, pv));
        float crack = smoothstep(0.045, 0.0, abs(texture2D(uNoise, vWorld.xz / 23.0).g - 0.5)) * (1.0 - smoothstep(0.06, 0.35, pv));
        col *= 1.0 - 0.3 * crack;
        // dust gathers at the edges
        float edge = halfW - side;
        vec3 dust = ${land === 'uz' ? 'vec3(0.30, 0.255, 0.20)' : 'vec3(0.16, 0.15, 0.135)'};
        col = mix(col, dust, (1.0 - smoothstep(0.0, painted ? 1.1 : 1.9, edge + (n1 - 0.5) * 1.5)) * (painted ? 0.45 : 0.75));
        if (!painted) { alpha = smoothstep(-0.1, 0.45, edge + (n2 - 0.5) * 0.7); }
        if (painted) {
          float wear = smoothstep(0.25, 0.6, n2 * 0.55 + n1 * 0.6), away = step(0.5, near), paint = 0.0;
          float dash = smoothstep(0.0, pv, 1.5 - abs(mod(v, 8.0) - 1.5)) * min(1.0, 3.0 / pv);
          if (pv > 3.0) dash = 0.375;
          bool wide = lanes > 3.5;
          float mid = wide ? stripe(side - 0.17, 0.07, pu) : stripe(u, 0.07, pu) * dash;
          paint = mid * away;
          float yellow = ${land === 'kr' ? 'paint' : '0.0'};
          for (float k = 1.0; k < lanes * 0.5; k += 1.0) paint = max(paint, stripe(side - k * laneW, 0.065, pu) * dash * away);
          paint = max(paint, stripe(side - halfW + 0.45, 0.06, pu) * away);
          // stop line and zebra where a junction begins
          float zebra = smoothstep(-pv, pv, near - 1.2) * smoothstep(-pv, pv, 4.8 - near);
          float bars = pu > 0.5 ? 0.5 : smoothstep(-pu, pu, 0.27 - abs(mod(u, 1.1) - 0.55));
          if (near < 63.0) {
            paint = mix(paint, bars * step(side, halfW - 0.4), zebra);
            paint = max(paint, stripe(near - 6.6, 0.2, pv) * step(0.0, u) * step(side, halfW - 0.5));
          }
          col = mix(col, mix(vec3(0.62, 0.61, 0.58), vec3(0.62, 0.42, 0.08), yellow), paint * (0.45 + 0.45 * wear));
        }
        if (uNight > 0.02) {
          // sodium lamps down the road, then the cars: two white points coming, two red ones going
          float every = 34.0, at = (fract(v / every) - 0.5) * every, lampy = exp(-(at * at) / 90.0) * exp(-pow((side - halfW * 0.7) / (halfW * 0.8), 2.0));
          float flat_ = smoothstep(12.0, 40.0, pv);
          gGlow += vec3(1.0, 0.52, 0.2) * mix(0.05 + 0.5 * lampy, 0.17, flat_) * (0.35 + 0.1 * rank);
          if (painted) {
            float way = u > 0.0 ? 1.0 : -1.0, speed = (9.0 + 1.3 * rank + 2.0 * hash1(vec3(lane, seed, 3.0))), gap = 34.0 - 1.5 * rank;
            float s0 = v * way - uTime * speed, id = floor(s0 / gap), h = hash1(vec3(id, lane * 7.0 + way, seed)), there = step(h, 0.18 + 0.07 * rank);
            float ds = (fract(s0 / gap) - 0.3 - 0.4 * fract(h * 17.0)) * gap, du = (inLane - 0.5) * laneW;
            float su = max(0.28, pu * 0.55), sv = max(0.34, pv * 0.55), dim_ = min(1.0, 0.75 / su) * min(1.0, 1.4 / sv);
            float lights = (exp(-pow((du - 0.68) / su, 2.0)) + exp(-pow((du + 0.68) / su, 2.0))) * exp(-(ds * ds) / (sv * sv)) * dim_;
            float beam = exp(-pow(du / 1.3, 2.0)) * smoothstep(0.0, 1.5, ds) * exp(-max(ds, 0.0) / 6.0) * (1.0 - flat_);
            vec2 go = normalize(vDir) * way; float coming = smoothstep(-0.25, 0.25, dot(go, normalize(cameraPosition.xz - vWorld.xz)));
            vec3 front = vec3(1.0, 0.86, 0.66), back = vec3(1.0, 0.07, 0.03);
            gGlow += there * (mix(back * 5.0, front * 13.0, coming) * lights + front * beam * 0.55);
            // far off the single cars run together into a stream
            gGlow = mix(gGlow, vec3(1.0, 0.52, 0.2) * 0.12 + mix(back * 0.7, front * 0.95, coming) * (0.12 + 0.07 * rank), smoothstep(9.0, 26.0, pv) * 0.75);
          }
        }`}
        if (alpha < 0.03) discard;
        diffuseColor = vec4(col, alpha);`)
      .replace('#include <alphatest_fragment>', '')
      .replace('#include <emissivemap_fragment>', walk ? 'totalEmissiveRadiance += uNight * diffuseColor.rgb * vec3(1.0, 0.55, 0.25) * 0.5;' : 'totalEmissiveRadiance += uNight * uNight * gGlow;');
  };
  return m;
}
