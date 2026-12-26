/** Photographs the eight real trees (leafy.ts) from four sides and two heights: colour with alpha, then normal.xy with shade. */
import * as THREE from 'three';
import { grow } from '@/world/leafy';
import { SPREAD } from '@/world/trees';
export function photograph(r: THREE.WebGLRenderer, twigs: THREE.Texture, kind: number, px: number, each: (side: number, high: number, mode: number, data: Uint8Array) => void) {
  const g = grow(kind, 1), mode = { value: 0 }; g.computeBoundingBox(); const b = g.boundingBox!; console.log(kind, 'triangles', g.index!.count / 3, 'phone', grow(kind, 0).index!.count / 3, 'half width', Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z).toFixed(2));
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uMode: mode, uT: { value: twigs } },
    vertexShader: 'attribute vec4 aLeaf; varying vec4 l; varying vec2 q; varying vec3 n; void main(){ l = aLeaf; q = uv; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uMode; uniform sampler2D uT; varying vec4 l; varying vec2 q; varying vec3 n; void main(){ vec4 t = texture2D(uT, q); if (l.w > 0.0 && t.a < 0.42) discard; vec3 N = normalize(n); gl_FragColor = uMode < 0.5 ? vec4(pow(t.rgb * l.rgb / max(l.g, 0.01), vec3(1.0 / 2.2)), 1.0) : vec4(N.xy * 0.5 + 0.5, min(1.0, l.g * 0.8), 1.0); }' });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(g, m));
  const half = SPREAD[kind]!, cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 100), rt = new THREE.WebGLRenderTarget(px, px), buf = new Uint8Array(px * px * 4), aim = new THREE.Vector3(0, 0.5, 0);
  r.setClearColor(0, 0);
  for (let side = 0; side < 4; side++) for (let high = 0; high < 2; high++) {
    const a = (side / 4) * Math.PI * 2, e = high ? 0.75 : 0.14; cam.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(4).add(aim); cam.lookAt(aim); cam.updateMatrixWorld();
    for (mode.value = 0; mode.value < 2; mode.value++) { r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, px, px, buf); each(side, high, mode.value, buf); }
  }
}
export { THREE };
