/**
 * Street trees and woods. The trees near the camera are real shapes (leafy.ts); each one further off is
 * an upright picture of the same shape that turns to the camera, chosen from four sides and two heights.
 */
import { EDGE_GLSL } from './sky';
import * as THREE from 'three';
import type { Rect } from './atlas';
import type { Assets } from './assets';
import { grow } from './leafy';

/** Half the picture's width against the tree's height, per kind: elm, plane, poplar, red pine, yellow autumn, bare, bush, fir. */
export const SPREAD = [0.56, 0.56, 0.52, 0.52, 0.56, 0.56, 0.8, 0.52];
/** How often each kind grows, and how tall against the town's usual tree. */
type Mix = [kind: number, share: number, tall: number][];
const MIX: Record<string, Mix> = {
  // Bekobod is seen in winter, Tashkent as the leaves begin to turn, Korea in full leaf
  winter: [[5, 0.67, 0.95], [7, 0.2, 0.8], [4, 0.03, 0.8], [3, 0.1, 0.95]],
  uz: [[0, 0.38, 0.95], [1, 0.28, 1], [2, 0.2, 1.35], [4, 0.09, 0.9], [7, 0.05, 0.8]],
  kr: [[0, 0.36, 1], [1, 0.13, 1], [2, 0.03, 1.2], [3, 0.42, 1], [4, 0.06, 0.9]],
};
export type Season = keyof typeof MIX;

/** How far from the camera twigs stop standing in the way, in metres. The race looks past more of them. */
export const THIN = { value: 4 };

/** The trees nearest the camera, drawn as real shapes. One per country; `plant` fills it. */
export class Grove {
  group = new THREE.Group();
  /** Pictures closer to the camera than this stay hidden. */
  near = { value: 0 };
  sun = { value: new THREE.Vector3(0, 1, 0) };
  private at: number[] = [];
  private cells = new Map<number, number[]>();
  private meshes: THREE.InstancedMesh[] = [];
  private seen = new THREE.Matrix4();
  private reach: number; private most: number;
  constructor(private a: Assets, private fine: boolean, lite: boolean) { this.reach = lite ? 0 : fine ? 300 : 130; this.most = fine ? 420 : 110; }
  add(x: number, y: number, z: number, h: number, kind: number, turn: number, r: number, g: number, b: number) {
    if (!this.reach) return;
    const i = this.at.length / 9, k = Math.floor(x / 48) * 65536 + Math.floor(z / 48); this.at.push(x, y, z, h, kind, turn, r, g, b); (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(i);
  }
  /** Makes the shapes; call once everything is planted. */
  ready() {
    if (!this.reach || !this.at.length) return;
    const kinds = new Set<number>(); for (let i = 4; i < this.at.length; i += 9) kinds.add(this.at[i]!);
    const mat = this.material();
    for (const k of kinds) {
      const m = new THREE.InstancedMesh(grow(k, this.fine ? 1 : 0), mat, this.most); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.most * 3), 3);
      m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData['soft'] = true; this.meshes[k] = m; this.group.add(m);
    }
  }
  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private ball = new THREE.Sphere(); private m4 = new THREE.Matrix4();
  update(cam: THREE.PerspectiveCamera, sun: THREE.Vector3) {
    this.sun.value.copy(sun);
    if (!this.meshes.length) return;
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (this.pv.equals(this.seen)) return;
    this.seen.copy(this.pv); this.frustum.setFromProjectionMatrix(this.pv);
    const { at, reach } = this, { x, y, z } = cam.position, found: [number, number][] = [], c0 = Math.floor((x - reach) / 48), c1 = Math.floor((x + reach) / 48), d0 = Math.floor((z - reach) / 48), d1 = Math.floor((z + reach) / 48);
    for (let c = c0; c <= c1; c++) for (let d = d0; d <= d1; d++) for (const i of this.cells.get(c * 65536 + d) ?? []) { const q = Math.hypot(at[i * 9]! - x, at[i * 9 + 1]! - y, at[i * 9 + 2]! - z); if (q < reach) found.push([q, i]); }
    let near = reach; if (found.length > this.most) { found.sort((p, q) => p[0] - q[0]); near = found[this.most]![0]; found.length = this.most; }
    this.near.value = near; for (const m of this.meshes) if (m) m.count = 0;
    for (const [, i] of found) {
      const [X, Y, Z, h, kind, turn, r, g, b] = at.slice(i * 9, i * 9 + 9) as [number, number, number, number, number, number, number, number, number], m = this.meshes[kind]!;
      if (!this.frustum.intersectsSphere(this.ball.set(this.v.set(X, Y + h * 0.5, Z), h * 0.72))) continue;
      const n = m.count++, c = Math.cos(turn), s = Math.sin(turn), w = h * (0.92 + 0.2 * ((turn * 3.7) % 1)), e = this.m4.elements;
      e[0] = c * w; e[1] = 0; e[2] = -s * w; e[3] = 0; e[4] = 0; e[5] = h; e[6] = 0; e[7] = 0; e[8] = s * w; e[9] = 0; e[10] = c * w; e[11] = 0; e[12] = X; e[13] = Y; e[14] = Z; e[15] = 1;
      m.setMatrixAt(n, this.m4); m.instanceColor!.setXYZ(n, r, g, b);
    }
    for (const m of this.meshes) if (m) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true; }
  }
  private v = new THREE.Vector3();
  private material() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaToCoverage: true });
    m.customProgramCacheKey = () => 'leafy';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTwigs: { value: this.a.sprigs }, uThin: THIN, uSunW: this.sun });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aLeaf; varying vec4 vLeafT; varying vec2 vTwig; varying vec3 vSunV; uniform vec3 uSunW;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vTwig = uv; vLeafT = aLeaf; vSunV = (viewMatrix * vec4(uSunW, 0.0)).xyz;
          float tall = instanceMatrix[1][1]; vec3 foot = instanceMatrix[3].xyz; float gust = 0.5 + 0.5 * sin(uAir.x * 0.35 + foot.x * 0.02 + foot.z * 0.015);
          transformed.xz += transformed.y * transformed.y * vec2(sin(uAir.x * 1.9 + foot.x * 0.7 + foot.z), cos(uAir.x * 1.6 + foot.z * 0.6)) * 0.012 * (0.4 + gust);
          transformed += aLeaf.w * vec3(sin(uAir.x * 3.1 + position.x * 31.0 + foot.x), sin(uAir.x * 3.7 + position.z * 37.0 + foot.z), cos(uAir.x * 2.9 + position.y * 29.0)) * (0.022 / tall) * (0.5 + gust);`)
        // its own picture casts the shadow, so look a little closer to the sun than that
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition.xyz += uSunW * instanceMatrix[1][1] * (aLeaf.w > 0.0 ? 0.42 : 0.1);\n#endif');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n#define SNOW_K 0.8\n#define WET_K 0.0\nuniform sampler2D uTwigs; uniform float uThin; varying vec4 vLeafT; varying vec2 vTwig; varying vec3 vSunV;')
        .replace('#include <map_fragment>', `
          vec4 leaf = texture2D(uTwigs, vTwig); bool wood = vLeafT.w <= 0.0;
          vec2 tx = vTwig * vec2(textureSize(uTwigs, 0)); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
          float alpha = wood ? 1.0 : leaf.a * (1.0 + lod * 0.3); alpha = clamp((alpha - 0.42) / max(fwidth(alpha), 1e-3) + 0.5, 0.0, 1.0); if (alpha < 0.06) discard;
          // twigs right in front of the camera thin out
          if (length(vViewPosition) < uThin * (0.35 + 0.65 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453))) discard;
          diffuseColor = vec4(leaf.rgb * vLeafT.rgb, alpha);`)
        .replace('#include <color_fragment>', 'if (!wood) diffuseColor.rgb *= vColor;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); if (!wood) normal = normalize(normal + vSunV * 0.22); vec3 nonPerturbedNormal = normal;')
        // sun shines through leaves seen against it
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (!wood) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.2, 0.55) * pow(max(0.0, dot(normalize(vViewPosition), -vSunV)), 3.0) * dot(reflectedLight.directDiffuse, vec3(1.2));');
    };
    return m;
  }
}

function material(a: Assets, shadow: boolean, near: { value: number }) {
  const m = shadow ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.side = THREE.DoubleSide;
  if (!shadow) m.alphaToCoverage = true;
  m.customProgramCacheKey = () => `tree${shadow ? 's' : ''}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTree: { value: a.trees }, uTreeN: { value: a.treeNormals }, uNear: near });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
attribute vec4 aTree; attribute vec3 aTint; uniform float uNear;
varying vec2 vLeaf; varying vec3 vTint, vRight, vUp; varying float vDepthIn;`)
      .replace('#include <project_vertex>', /* glsl */ `
        vec3 foot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float tall = aTree.x, kind = aTree.y, turn = aTree.z, half_ = aTree.w * tall;
        vec3 mid = foot + vec3(0.0, tall * 0.5, 0.0);
        ${shadow ? 'vec3 to = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);' : 'vec3 to = normalize(cameraPosition - mid);'}
        vec3 right = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4, 0.0, 0.0));
        vec3 upv = normalize(cross(to, right));
        float side = mod(floor((atan(to.x, to.z) + turn) / 6.2831853 * 4.0 + 0.5), 4.0);
        float high = step(0.38, asin(clamp(to.y, -1.0, 1.0)));
        vec3 world = mid + right * position.x * 2.0 * half_ + upv * position.y * 2.0 * half_;
        ${shadow ? '' : 'float gust = 0.5 + 0.5 * sin(uAir.x * 0.35 + foot.x * 0.02 + foot.z * 0.015); world += right * (position.y + 0.5) * (position.y + 0.5) * tall * (sin(uAir.x * 1.9 + foot.x * 0.7 + foot.z) * 0.012 + sin(uAir.x * 5.3 + foot.z * 1.3) * 0.004) * (0.4 + gust); // wind'}
        world += to * min(half_ * 0.5, 2.0); // stands a little proud, so it does not sink into slopes
        vLeaf = vec2((side + high * 4.0 + position.x + 0.5) / 8.0, (kind + 0.5 - position.y) / 8.0);
        vTint = aTint;
        vRight = (viewMatrix * vec4(right, 0.0)).xyz; vUp = (viewMatrix * vec4(upv, 0.0)).xyz;
        vDepthIn = position.y + 0.5;
        ${shadow ? '' : 'if (distance(cameraPosition, foot) < uNear) world = vec3(0.0, -1e6, 0.0); // a real shape stands here'}
        vec4 mvPosition = viewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mvPosition;
${EDGE_GLSL}`)
      .replace('#include <worldpos_vertex>', `
        #if defined( USE_SHADOWMAP )
          vec4 worldPosition = vec4(mid + right * position.x * half_ + vec3(0.0, position.y * tall * 0.6, 0.0) + to * half_, 1.0);
        #endif`)
      // the shadow lookup needs no surface normal offset on a flat card
      .replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace(/inverseTransformDirection\( transformedNormal, viewMatrix \)/g, 'vec3(0.0, 1.0, 0.0)'));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n#define SNOW_K 0.8\n#define WET_K 0.0\nuniform sampler2D uTree, uTreeN; varying vec2 vLeaf; varying vec3 vTint, vRight, vUp; varying float vDepthIn;')
      .replace('#include <map_fragment>', /* glsl */ `
        vec4 leaf = texture2D(uTree, vLeaf);
        // distant mip levels thin the crown out, so firm it up again
        vec2 tx = vLeaf * vec2(textureSize(uTree, 0)); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
        float alpha = leaf.a * (1.0 + lod * 0.22);
        ${shadow ? 'if (alpha < 0.45) discard;' : 'alpha = clamp((alpha - 0.45) / max(fwidth(alpha), 1e-3) + 0.5, 0.0, 1.0); if (alpha < 0.05) discard; diffuseColor = vec4(leaf.rgb * vTint, alpha);'}`)
      .replace('#include <normal_fragment_begin>', /* glsl */ `
        vec3 tn = texture2D(uTreeN, vLeaf).rgb;
        vec2 nxy = tn.xy * 2.0 - 1.0;
        vec3 normal = normalize(vRight * nxy.x + vUp * nxy.y + normalize(cross(vRight, vUp)) * sqrt(max(0.05, 1.0 - dot(nxy, nxy))));
        vec3 nonPerturbedNormal = normal;
        diffuseColor.rgb *= tn.b * 1.25; // shade inside the crown and near the ground`)
      .replace('#include <alphatest_fragment>', '');
  };
  return m;
}

export function plant(season: Season, assets: Assets, spots: Int16Array, rect: Rect, count: number, height: (x: number, z: number) => number, size: [number, number], tint: string, skip: (x: number, z: number) => boolean, grove: Grove, bush = false) {
  const n = Math.min(count, spots.length / 2), ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2;
  const mix = MIX[season]!, mat = material(assets, false, grove.near), depth = material(assets, true, grove.near);
  // cut into tiles, so what is off screen is skipped
  const S = 5, w = rect[1] - rect[0], d = rect[3] - rect[2], tiles: number[][] = Array.from({ length: S * S }, () => []);
  for (let i = 0; i < n; i++) {
    const x = spots[i * 2]! / 4, z = spots[i * 2 + 1]! / 4;
    if (!skip(x + ox, z + oz)) tiles[Math.min(S - 1, Math.max(0, ((x / w + 0.5) * S) | 0)) + S * Math.min(S - 1, Math.max(0, ((z / d + 0.5) * S) | 0))]!.push(i);
  }
  const group = new THREE.Group(), m = new THREE.Matrix4(), c = new THREE.Color(), base = new THREE.Color(tint), card = new THREE.PlaneGeometry(1, 1);
  for (const list of tiles) {
    if (!list.length) continue;
    const g = card.clone(), info = new Float32Array(list.length * 4), tints = new Float32Array(list.length * 3);
    const mesh = new THREE.InstancedMesh(g, mat, list.length); mesh.userData['soft'] = true;
    list.forEach((i, k) => {
      const x = spots[i * 2]! / 4, z = spots[i * 2 + 1]! / 4;
      const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r2 = (r * 7.13) % 1, r3 = (r * 131.7) % 1;
      let sum = 0;
      const [kind, , tall] = bush ? [6, 0, 1] as const : mix.find((t) => (sum += t[1]) >= r3) ?? mix[0]!;
      const h = (size[0] + (size[1] - size[0]) * r) * tall;
      mesh.setMatrixAt(k, m.makeTranslation(x, height(x + ox, z + oz) - 0.2, z));
      info.set([h, kind, r2 * 6.283, SPREAD[kind]!], k * 4);
      c.copy(base).offsetHSL((r2 - 0.5) * 0.05, (r - 0.5) * 0.1, (r2 - 0.5) * 0.2);
      tints.set([c.r, c.g, c.b], k * 3);
      grove.add(x + ox, height(x + ox, z + oz) - 0.05, z + oz, h, kind, r2 * 6.283, c.r, c.g, c.b);
    });
    g.setAttribute('aTree', new THREE.InstancedBufferAttribute(info, 4));
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
    mesh.position.set(ox, 0, oz);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 20;
    group.add(mesh);
  }
  return group;
}
