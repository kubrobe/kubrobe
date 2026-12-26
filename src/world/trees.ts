/**
 * Street trees and woods. Each tree is one upright picture that turns to the camera, chosen from
 * four sides and two heights of a modelled tree, and lit with that side's own surface directions.
 */
import { EDGE_GLSL } from './sky';
import * as THREE from 'three';
import type { Rect } from './atlas';
import type { Assets } from './assets';

/** Half the picture's width against the tree's height, per kind: elm, ash, poplar, red pine, autumn elm, bare, bare and cut back, juniper. */
const SPREAD = [0.56, 0.56, 0.52, 0.52, 0.56, 0.56, 0.56, 0.52];
/** How often each kind grows, and how tall against the town's usual tree. */
type Mix = [kind: number, share: number, tall: number][];
const MIX: Record<string, Mix> = {
  // Bekobod is seen in winter, Tashkent as the leaves begin to turn, Korea in full leaf
  winter: [[5, 0.4, 0.95], [6, 0.27, 0.9], [7, 0.2, 0.8], [4, 0.03, 0.8], [3, 0.1, 0.95]],
  uz: [[0, 0.44, 0.95], [1, 0.2, 0.95], [2, 0.2, 1.35], [4, 0.09, 0.9], [7, 0.07, 0.8]],
  kr: [[0, 0.36, 1], [1, 0.13, 1], [2, 0.03, 1.2], [3, 0.42, 1], [4, 0.06, 0.9]],
};
export type Season = keyof typeof MIX;

function material(a: Assets, shadow: boolean) {
  const m = shadow ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.side = THREE.DoubleSide;
  if (!shadow) m.alphaToCoverage = true;
  m.customProgramCacheKey = () => `tree${shadow ? 's' : ''}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTree: { value: a.trees }, uTreeN: { value: a.treeNormals } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
attribute vec4 aTree; attribute vec3 aTint;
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
      .replace('#include <common>', '#include <common>\nuniform sampler2D uTree, uTreeN; varying vec2 vLeaf; varying vec3 vTint, vRight, vUp; varying float vDepthIn;')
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
        diffuseColor.rgb *= (0.6 + 0.7 * tn.b) * mix(0.7, 1.0, smoothstep(0.0, 0.6, vDepthIn)); // shade inside the crown and near the ground`)
      .replace('#include <alphatest_fragment>', '');
  };
  return m;
}

export function plant(season: Season, assets: Assets, spots: Int16Array, rect: Rect, count: number, height: (x: number, z: number) => number, size: [number, number], tint: string, skip: (x: number, z: number) => boolean) {
  const n = Math.min(count, spots.length / 2), ox = (rect[0] + rect[1]) / 2, oz = (rect[2] + rect[3]) / 2;
  const mix = MIX[season]!, mat = material(assets, false), depth = material(assets, true);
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
      const [kind, , tall] = mix.find((t) => (sum += t[1]) >= r3) ?? mix[0]!;
      const h = (size[0] + (size[1] - size[0]) * r) * tall;
      mesh.setMatrixAt(k, m.makeTranslation(x, height(x + ox, z + oz) - 0.2, z));
      info.set([h, kind, r2 * 6.283, SPREAD[kind]!], k * 4);
      c.copy(base).offsetHSL((r2 - 0.5) * 0.05, (r - 0.5) * 0.1, (r2 - 0.5) * 0.2);
      tints.set([c.r, c.g, c.b], k * 3);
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
