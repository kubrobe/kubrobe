/** Snow and rain that fall round the camera, whatever it looks at. */
import * as THREE from 'three';
import type { Light } from './moods';

/** What the weather is now, each 0 to 1: flakes and drops in the air, snow lying, and how wet the ground is. */
export interface Weather { snow: number; rain: number; white: number; wet: number }

export class Fall {
  private one(kind: 0 | 1, count: number) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    let s = 5 + kind; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, seed = new Float32Array(count * 4); for (let i = 0; i < seed.length; i++) seed[i] = rnd();
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, fog: false, defines: { KIND: kind }, uniforms: { uAt: { value: new THREE.Vector3() }, uBox: { value: 30 }, uT: { value: 0 }, uK: { value: 0 }, uTint: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `
attribute vec4 aSeed; uniform vec3 uAt; uniform float uBox, uT, uK; varying vec2 vQ; varying float vA;
void main(){
  float far = uBox / 30.0; vec3 box = vec3(uBox, uBox * 0.8, uBox);
#if KIND == 0
  vec3 v = vec3(0.9, -1.5 - aSeed.w * 0.9, 0.5); vec3 sway = vec3(sin(uT * 0.9 + aSeed.x * 40.0), 0.0, cos(uT * 0.7 + aSeed.z * 40.0)) * 0.55;
#else
  vec3 v = vec3(1.5, -17.0 - aSeed.w * 4.0, 0.7), sway = vec3(0.0);
#endif
  vec3 p = mod(aSeed.xyz * box + (v * uT + sway) * far - uAt + box * 0.5, box) - box * 0.5;
  vec4 mv = viewMatrix * vec4(uAt + p, 1.0); vQ = position.xy;
  float d = length(p) / (uBox * 0.5), on = step(aSeed.w * 0.999, uK);
  vA = on * smoothstep(1.0, 0.7, d) * smoothstep(0.03, 0.12, d);
#if KIND == 0
  mv.xy += position.xy * (0.016 + 0.022 * aSeed.w) * far;
#else
  vec3 ax = normalize((viewMatrix * vec4(v, 0.0)).xyz), side = normalize(cross(ax, normalize(mv.xyz)));
  mv.xyz += (ax * position.y * 0.42 + side * position.x * 0.006) * far;
#endif
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */ `
varying vec2 vQ; varying float vA; uniform vec3 uTint;
void main(){
#if KIND == 0
  float a = smoothstep(1.0, 0.25, length(vQ)) * 0.85;
#else
  float a = (1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y) * 0.3;
#endif
  gl_FragColor = vec4(uTint, a * vA); if (gl_FragColor.a < 0.004) discard;
}` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; o.visible = false; o.userData['soft'] = true;
    return o;
  }
  private snow; private rain;
  group = new THREE.Group();
  constructor(fine: boolean) { this.snow = this.one(0, fine ? 5200 : 2400); this.rain = this.one(1, fine ? 4200 : 1900); this.group.add(this.snow, this.rain); }
  update(w: Weather, cam: THREE.PerspectiveCamera, dist: number, time: number, l: Light) {
    for (const [o, k] of [[this.snow, w.snow], [this.rain, w.rain]] as const) {
      o.visible = k > 0.01; if (!o.visible) continue;
      const u = o.material.uniforms; u['uAt']!.value.copy(cam.position); u['uBox']!.value = THREE.MathUtils.clamp(dist * 0.55, 26, 320); u['uT']!.value = time; u['uK']!.value = k;
      u['uTint']!.value.copy(l.haze).multiplyScalar(o === this.snow ? 1.5 : 1.3).addScalar(0.05 + 0.1 * (1 - l.night));
    }
  }
}
