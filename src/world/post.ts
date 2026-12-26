/** From light to picture: bloom, film-like tones, a little grain, and the dissolve between space and ground. */
import * as THREE from 'three';

const quad = new THREE.BufferGeometry();
quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

export class Post {
  /** The scene is drawn into `a`; while one world dissolves into the other, the second goes into `b`. */
  a: THREE.WebGLRenderTarget;
  private bTarget?: THREE.WebGLRenderTarget;
  private chain: THREE.WebGLRenderTarget[] = [];
  private mesh = new THREE.Mesh(quad);
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private down; private up; private out; private occlude;
  private ao: THREE.WebGLRenderTarget[] = [];

  constructor(private r: THREE.WebGLRenderer, samples: number, private levels: number) {
    this.a = this.scenePicture(samples);
    // some phones cannot draw into the usual kind of picture: take the next simpler kind until one works
    if (levels < 6) {
      const gl = r.getContext() as WebGL2RenderingContext, works = (t: THREE.WebGLRenderTarget) => { r.setRenderTarget(t); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && gl.getError() === gl.NO_ERROR; r.setRenderTarget(null); return ok; };
      while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()) { /* clear old errors */ }
      if (!works(this.a) && samples) { this.a.dispose(); this.a = this.scenePicture(0); }
      if (!works(this.a)) { this.a.dispose(); this.type = THREE.UnsignedByteType; this.a = this.scenePicture(0); }
    }
    this.ao = [this.target(2, 2, 0, false), this.target(2, 2, 0, false)];
    for (let i = 0; i < levels; i++) this.chain.push(this.target(2, 2, 0, false));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    // how shut in each point is, worked out from the depth picture alone
    this.occlude = pass(/* glsl */ `
varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uProj, uInv; uniform vec2 px;
vec3 at(vec2 q){ vec4 p = uInv * vec4(q * 2.0 - 1.0, texture2D(tDepth, q).x * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  // this picture is half the size: look at the middle of one depth point, not at the seam between two
  vec2 uv = (floor(vUv / px + 0.25) + 0.5) * px;
  float d = texture2D(tDepth, uv).x;
  if (d >= 0.999999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = at(uv);
  float far = -p.z;
  if (far > 2600.0) { gl_FragColor = vec4(1.0); return; }
  vec3 l = at(uv - vec2(px.x, 0.0)), r = at(uv + vec2(px.x, 0.0)), b = at(uv - vec2(0.0, px.y)), t = at(uv + vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b));
  float R = clamp(far * 0.02, 1.6, 14.0), spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  vec2 reach = min(vec2(uProj[0][0], uProj[1][1]) * R / far * 0.5, vec2(0.12));
  float sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + 0.5) / 12.0, a = spin + float(i) * 2.39996;
    vec2 q = uv + vec2(cos(a), sin(a)) * reach * k;
    vec3 v = at(q) - p;
    float len = length(v);
    sum += max(0.0, dot(n, v) / (len + 1e-3) - 0.12) * (1.0 - smoothstep(R, R * 2.2, len));
  }
  float ao = clamp(1.0 - sum / 12.0 * 2.3, 0.2, 1.0);
  gl_FragColor = vec4(vec3(mix(ao, 1.0, smoothstep(900.0, 2600.0, far))), 1.0);
}`, { tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } }, levels < 6 ? { defines: { PHONE: '' } } : {});
    this.down = pass(/* glsl */ `
varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 px; uniform float uMix, uFirst;
vec3 s(vec2 o){ vec2 q = vUv + o * px; vec3 c = texture2D(tA, q).rgb; if (uFirst > 0.5) { if (uMix > 0.0) c = mix(c, texture2D(tB, q).rgb, uMix); c = clamp(c, vec3(0.0), vec3(7.0)); float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - 0.95) / (l + 0.4) + 0.02; } return c; }
void main(){ gl_FragColor = vec4(s(vec2(0.0)) * 0.25 + (s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0))) * 0.125 + (s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0)) + s(vec2(0.0, -2.0)) + s(vec2(0.0, 2.0))) * 0.0625, 1.0); }`,
      { tA: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() }, uMix: { value: 0 }, uFirst: { value: 0 } });
    this.up = pass(/* glsl */ `
varying vec2 vUv; uniform sampler2D tA; uniform vec2 px;
void main(){ vec3 c = texture2D(tA, vUv).rgb * 4.0;
  c += (texture2D(tA, vUv + px * vec2(1.0, 0.0)).rgb + texture2D(tA, vUv - px * vec2(1.0, 0.0)).rgb + texture2D(tA, vUv + px * vec2(0.0, 1.0)).rgb + texture2D(tA, vUv - px * vec2(0.0, 1.0)).rgb) * 2.0;
  c += texture2D(tA, vUv + px).rgb + texture2D(tA, vUv - px).rgb + texture2D(tA, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(tA, vUv + px * vec2(-1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 16.0 * 0.85, 1.0); }`, { tA: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.out = pass(/* glsl */ `
varying vec2 vUv; uniform sampler2D tA, tB, tBloom, tAO; uniform vec2 aoPx; uniform float uAO, uMix, uExposure, uBloom, uTime, uAspect, uDim, uWet;
vec3 film(vec3 x){ // ACES fit (Hill)
  x = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * x;
  x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * x, 0.0, 1.0);
}
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec4 first = texture2D(tA, vUv); vec3 c = first.rgb;
  float wet = uWet > 0.0 ? clamp(1.0 - first.a, 0.0, 1.0) : 0.0;
  if (uAO > 0.0) {
    float ao = 0.0;
#ifdef PHONE // four reads that fall between points give the same average as sixteen
    for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) ao += texture2D(tAO, vUv + (vec2(float(x), float(y)) * 2.0 - 1.0) * aoPx).r;
    ao /= 4.0;
#else
    for (int x = -1; x < 3; x++) for (int y = -1; y < 3; y++) ao += texture2D(tAO, vUv + (vec2(float(x), float(y)) - 0.5) * aoPx).r;
    ao /= 16.0;
#endif
    // lamps and lit windows are not dimmed by corners
    c *= mix(1.0, ao, uAO * (1.0 - smoothstep(0.8, 2.0, max(c.r, max(c.g, c.b)))));
  }
  if (uMix > 0.0) c = mix(c, texture2D(tB, vUv).rgb, uMix);
  c += texture2D(tBloom, vUv).rgb * uBloom;
  if (wet > 0.02) { // lights stand upside down in the wet ground, drawn out and broken by ripples
    vec3 m = vec3(0.0); float sum = 0.0;
    for (int k = 0; k < 9; k++) {
      float t = (float(k) + 0.6) / 9.0, y = t * t * 0.34, w = 1.0 - t * 0.75;
      vec3 s = texture2D(tBloom, min(vUv + vec2(sin(vUv.y * 420.0 + uTime * 5.0 + float(k)) * 0.0022 * t, y), vec2(0.999))).rgb;
      m += max(s - 0.035, 0.0) * w; sum += w;
    }
    c += m / sum * wet * 2.6;
  }
  vec2 q = (vUv - 0.5) * vec2(min(uAspect, 1.4), 1.0);
  c *= 1.0 - 0.3 * smoothstep(0.35, 1.1, length(q));
  c = film(c * uExposure * 0.86);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(l), c, 1.05);
  c += mix(vec3(-0.012, 0.004, 0.018), vec3(0.016, 0.004, -0.014), smoothstep(0.15, 0.75, l)); // cool shadows, warm light
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.1);
  c *= 1.0 - uDim;
  c += (h(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * 0.014;
  gl_FragColor = vec4(c, 1.0);
}`, { tA: { value: null }, tB: { value: null }, tBloom: { value: null }, tAO: { value: null }, aoPx: { value: new THREE.Vector2() }, uAO: { value: 0 }, uMix: { value: 0 }, uExposure: { value: 1 }, uBloom: { value: 0.55 }, uTime: { value: 0 }, uAspect: { value: 1 }, uDim: { value: 0 }, uWet: { value: 0 } }, levels < 6 ? { defines: { PHONE: '' } } : {});
  }

  private type: THREE.TextureDataType = THREE.HalfFloatType;
  private scenePicture(samples: number) {
    const t = this.target(4, 4, samples, true);
    t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    return t;
  }
  private target(w: number, h: number, samples: number, depth: boolean) {
    return new THREE.WebGLRenderTarget(w, h, { type: this.type, samples, depthBuffer: depth, stencilBuffer: false, generateMipmaps: false });
  }
  get b() {
    if (!this.bTarget) this.bTarget = this.target(this.a.width, this.a.height, 0, true);
    return this.bTarget;
  }
  size(w: number, h: number) {
    this.a.setSize(w, h);
    this.bTarget?.setSize(w, h);
    this.ao.forEach((t) => t.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)));
    this.chain.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.out.uniforms.uAspect!.value = w / h;
  }
  private draw(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.mesh.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }
  /** `mix` 0 shows `a`, 1 shows `b`. */
  finish(mix: number, exposure: number, bloom: number, time: number, dim: number, ground?: THREE.PerspectiveCamera, wet = 0) {
    const auto = this.r.autoClear;
    this.r.autoClear = false;
    const ao = this.ao[0]!;
    if (ground) {
      const o = this.occlude.uniforms;
      o.tDepth!.value = this.a.depthTexture; o.uProj!.value.copy(ground.projectionMatrix); o.uInv!.value.copy(ground.projectionMatrixInverse); o.px!.value.set(1 / this.a.width, 1 / this.a.height);
      this.draw(this.occlude, ao);
      this.out.uniforms.tAO!.value = ao.texture; this.out.uniforms.aoPx!.value.set(1 / ao.width, 1 / ao.height);
    }
    this.out.uniforms.uAO!.value = ground ? 1 - mix : 0;
    const d = this.down.uniforms, u = this.up.uniforms, o = this.out.uniforms, b = mix > 0 ? this.b.texture : null;
    this.chain.forEach((t, i) => {
      const src = i ? this.chain[i - 1]! : this.a;
      d.tA!.value = src.texture; d.tB!.value = b; d.uMix!.value = i ? 0 : mix; d.uFirst!.value = i ? 0 : 1; d.px!.value.set(1 / src.width, 1 / src.height);
      this.draw(this.down, t);
    });
    for (let i = this.levels - 1; i > 0; i--) {
      const s = this.chain[i]!;
      u.tA!.value = s.texture; u.px!.value.set(1 / s.width, 1 / s.height);
      this.draw(this.up, this.chain[i - 1]!);
    }
    o.tA!.value = this.a.texture; o.tB!.value = b; o.tBloom!.value = this.chain[0]!.texture; o.uMix!.value = mix; o.uExposure!.value = exposure; o.uBloom!.value = bloom; o.uTime!.value = time; o.uDim!.value = dim; o.uWet!.value = wet;
    this.draw(this.out, null);
    this.r.autoClear = auto;
  }
}
