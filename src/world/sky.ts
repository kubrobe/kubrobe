/** Air: the sky dome, the haze every surface fades into, and the shared noise texture. */
import * as THREE from 'three';
import type { Light, SkyName } from './moods';

/** The column of each photograph where its sun sits, from the left edge. */
const SUN_AT: Record<SkyName, number> = { sunrise: 0.54, day: 0.5, sunset: 0.5, dusk: 0.5 };
/** The photographs cover this band of the sky, in degrees. */
const LOW = -4, HIGH = 62;
export type Skies = Record<SkyName, THREE.Texture>;

/**
 * How far the land reaches while an island opens: centre x and z, radius, and how steeply the rest falls away.
 * Every lit material shares this one object. Radius 0 means the whole map is there.
 */
export const EDGE = { x: 0, y: 0, z: 0, w: 1 };

/** What the air does to every surface: seconds for the wind in the leaves, how much of the sky has drifting clouds, lying snow, wetness. */
export const AIR = { x: 0, y: 0, z: 0, w: 0 };

/** How far into the night it is (x): street light then reaches up onto whatever stands about. */
export const NIGHT = { x: 0, y: 0, z: 0, w: 0 };

/** For vertex shaders, after mvPosition is known. */
export const EDGE_GLSL = /* glsl */ `
#ifdef USE_FOG
  vGone = 0.0;
  if (uEdge.z > 0.0) {
    vec3 edgeV = mvPosition.xyz - viewMatrix[3].xyz;
    float edgeD = max(0.0, length(vec2(dot(viewMatrix[0].xyz, edgeV), dot(viewMatrix[2].xyz, edgeV)) - uEdge.xy) - uEdge.z) / (uEdge.z * uEdge.w);
    float drop = min(edgeD * edgeD, 9.0) * 0.9;
    vGone = drop * 3.6; // grows evenly with depth, also inside one long triangle
    mvPosition.xyz -= viewMatrix[1].xyz * drop * uEdge.z;
    gl_Position = projectionMatrix * mvPosition;
  }
#endif`;

/** Haze replaces three's fog: it thickens smoothly and glows on the side of the sun. Call once, before any material compiles. */
let installed = false;
export function installHaze() {
  if (installed) return;
  installed = true;
  for (const lib of Object.values(THREE.ShaderLib)) if ('fogColor' in lib.uniforms) { const u = lib.uniforms as Record<string, THREE.IUniform>; u.uEdge = { value: EDGE }; u.uAir = { value: AIR }; u.uNightFill = { value: NIGHT }; }
  THREE.ShaderChunk.fog_pars_vertex += '\n#ifdef USE_FOG\nuniform vec4 uEdge, uAir; varying float vGone;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying float vGone; uniform vec4 uAir, uNightFill;\n#endif';
  // trees, people and walls after sunset: warm light off the streets on their sides, a little moon on top
  THREE.ShaderChunk.lights_fragment_end += /* glsl */ `
#ifdef USE_FOG
  if (uNightFill.x > 0.0) {
    float skyward = clamp(dot(normal, viewMatrix[1].xyz), 0.0, 1.0);
    reflectedLight.indirectDiffuse += (material.diffuseColor * 1.25 + 0.024) * uNightFill.x * mix(vec3(0.62, 0.42, 0.25), vec3(0.14, 0.18, 0.3), skyward);
  }
#endif`;
  // past the edge the ground drops into the dark, and everything standing on it goes with it
  THREE.ShaderChunk.project_vertex += EDGE_GLSL;
  // soft shadows of clouds drift over the land
  THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', /* glsl */ `getDirectionalLightInfo( directionalLight, directLight );
#ifdef USE_FOG
    if (uAir.y > 0.0) {
      vec2 cq = (cameraPosition.xz - vec2(dot(viewMatrix[0].xyz, vViewPosition), dot(viewMatrix[2].xyz, vViewPosition))) * 0.0042 + vec2(uAir.x * 0.012, uAir.x * 0.005);
      float cn = sin(cq.x + sin(cq.y * 1.3)) + sin(cq.y * 1.1 + sin(cq.x * 0.9 + 1.7)) + 0.55 * sin(cq.x * 2.9 + cq.y * 1.7 + sin(cq.y * 3.1)) + 0.3 * sin(cq.y * 6.1 - cq.x * 4.3);
      directLight.color *= 1.0 - uAir.y * smoothstep(0.35, 1.5, cn);
    }
#endif`);
  // snow lies on whatever faces up; rain darkens it, and flat hard ground turns into a mirror in patches
  THREE.ShaderChunk.lights_physical_fragment = /* glsl */ `
#ifdef USE_FOG
#ifndef SNOW_K
#define SNOW_K 1.0
#endif
#ifndef WET_K
#define WET_K 1.0
#endif
  float wetK = 0.0;
  if (uAir.z + uAir.w > 0.0) {
    vec3 upV = viewMatrix[1].xyz, wq = -vViewPosition;
    vec2 wp = cameraPosition.xz + vec2(dot(viewMatrix[0].xyz, wq), dot(viewMatrix[2].xyz, wq));
    float up = dot(normal, upV), fine = 1.0 / (1.0 + length(wq) * 0.004);
    float n1 = sin(wp.x * 0.31 + sin(wp.y * 0.23) * 1.7) * sin(wp.y * 0.29 + sin(wp.x * 0.19) * 1.9), n2 = sin(wp.x * 1.7 + sin(wp.y * 1.3)) * sin(wp.y * 1.9 + sin(wp.x * 1.1)), n3 = sin(wp.x * 7.3 + sin(wp.y * 5.1)) * sin(wp.y * 6.7);
    float rough_ = n1 * 0.5 + (n2 * 0.35 + n3 * 0.15) * fine;
    if (uAir.z > 0.0) {
      float s = smoothstep(0.92 - uAir.z * 0.62, 1.08 - uAir.z * 0.5, up + rough_ * 0.16) * min(1.0, uAir.z * 1.6) * SNOW_K;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.79, 0.86) * (1.0 + rough_ * 0.07), s * 0.94); roughnessFactor = mix(roughnessFactor, 0.94, s); metalnessFactor *= 1.0 - s;
      normal = normalize(mix(normal, upV, s * 0.35));
    }
    if (uAir.w > 0.0) {
      float flatK = smoothstep(0.72, 0.97, up), pool = smoothstep(-0.05, 0.42, rough_) * flatK;
      diffuseColor.rgb *= 1.0 - uAir.w * mix(0.22, 0.45, pool);
      roughnessFactor = mix(roughnessFactor, mix(0.42, 0.07, pool), uAir.w * max(flatK, 0.35) * WET_K);
      normal = normalize(mix(normal, upV + vec3(sin(wp.x * 9.0 + uAir.x * 5.0), 0.0, cos(wp.y * 8.0 + uAir.x * 4.3)) * 0.012 * fine, pool * uAir.w * WET_K));
      wetK = uAir.w * flatK * mix(0.35, 1.0, pool) * WET_K;
    }
  }
#endif
` + THREE.ShaderChunk.lights_physical_fragment;
  THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  float hazeD = max(0.0, vFogDepth - fogNear) / fogFar;
  float hazeK = 1.0 - exp(-hazeD * (0.55 + 0.45 * smoothstep(0.0, 1.0, hazeD)));
  vec3 hazeC = fogColor;
  #if defined( STANDARD ) && NUM_DIR_LIGHTS > 0
    float toSun = max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0);
    hazeC += directionalLights[0].color * (0.10 * pow(toSun, 5.0) + 0.03 * toSun);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeC, min(hazeK, 0.96));
  #if defined( STANDARD ) && defined( OPAQUE ) // how wet it is rides along for the last pass, which draws the reflections of lights
    gl_FragColor.a = 1.0 - wetK * (1.0 - hazeK);
  #endif
  if (vGone > 0.0) { // the broken edge is earth, and it goes dark further down
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.62, 0.47, 0.34) * (0.05 + 0.5 * dot(gl_FragColor.rgb, vec3(0.3333))), smoothstep(0.01, 0.12, vGone));
    gl_FragColor.rgb *= 1.0 - smoothstep(0.1, 1.0, vGone);
  }
#endif`;
}

/** 256 px tiling noise: r and g smooth at two scales, b fine grain, a sparse points. */
export function noiseTexture(): THREE.DataTexture {
  const S = 256, out = new Uint8Array(S * S * 4);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layer = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, rnd), a = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = (x / S) * cells, fy = (y / S) * cells, ix = fx | 0, iy = fy | 0;
      const u = fx - ix, v = fy - iy, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      const p = (i: number, j: number) => g[((iy + j) % cells) * cells + ((ix + i) % cells)]!;
      a[y * S + x] = (p(0, 0) * (1 - su) + p(1, 0) * su) * (1 - sv) + (p(0, 1) * (1 - su) + p(1, 1) * su) * sv;
    }
    return a;
  };
  const mix = (list: [number, number][]) => {
    const parts = list.map(([c, w]) => [layer(c), w] as const);
    return (i: number) => parts.reduce((s, [a, w]) => s + a[i]! * w, 0);
  };
  const a = mix([[4, 0.4], [8, 0.27], [16, 0.17], [32, 0.1], [64, 0.06]]), b = mix([[16, 0.45], [32, 0.3], [64, 0.25]]), c = mix([[128, 0.6], [256, 0.4]]);
  for (let i = 0; i < S * S; i++) {
    out[i * 4] = a(i) * 255; out[i * 4 + 1] = b(i) * 255; out[i * 4 + 2] = c(i) * 255; out[i * 4 + 3] = rnd() * 255;
  }
  const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export class Sky {
  mesh: THREE.Mesh;
  private u;
  constructor(noise: THREE.Texture, private skies: Skies) {
    this.u = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uGlowPower: { value: 1 }, uNight: { value: 0 }, uHigh: { value: 0 }, uDisc: { value: 1 },
      uTime: { value: 0 }, uShow: { value: 1 }, uCover: { value: 0 }, uGround: { value: new THREE.Vector4() }, uNoise: { value: noise },
      uA: { value: skies.day }, uB: { value: skies.day }, uOff: { value: new THREE.Vector2() }, uBlend: { value: 0 }, uGain: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */ `
varying vec3 vD;
uniform sampler2D uA, uB; uniform vec2 uOff; uniform float uBlend, uGain, uShow, uCover;
uniform vec3 uTop, uHorizon, uGlow, uHaze, uSun, uSunColor; uniform vec4 uGround; uniform float uGlowPower, uNight, uHigh, uDisc, uTime; uniform sampler2D uNoise;
void main(){
  vec3 d = normalize(vD);
  float y = d.y, s = max(dot(d, uSun), 0.0);
  float up = pow(clamp(y, 0.0, 1.0), 0.52);
  vec3 grad = mix(uHorizon, uTop, smoothstep(0.0, 0.85, up));
  // the photograph of a real sky, turned so its sun stands where ours does
  float el = asin(clamp(y, -1.0, 1.0)) * 57.29578, az = atan(d.x, -d.z) - atan(uSun.x, -uSun.z);
  float u = az / 6.2831853, v = clamp((${HIGH}.0 - el) / (${HIGH}.0 - ${LOW}.0), 0.002, 0.998);
  // no seam where the picture wraps: keep its mip level steady
  vec3 pa = textureLod(uA, vec2(fract(u + uOff.x), v), 0.0).rgb, pb = textureLod(uB, vec2(fract(u + uOff.y), v), 0.0).rgb;
  vec3 photo = mix(pa, pb, uBlend) * uGain;
  if (uCover > 0.0) { // one low grey layer, a little uneven
    vec2 cq = d.xz / (0.18 + max(y, 0.0)) * 0.11 + uTime * 0.0012; float cn = texture2D(uNoise, cq).r * 0.6 + texture2D(uNoise, cq * 2.7).g * 0.4;
    grad *= 0.72 + 0.56 * cn; photo = mix(photo, grad, uCover);
  }
  vec3 c = mix(photo, grad, max(smoothstep(40.0, ${HIGH}.0, el), 0.12));
  c = mix(c, uHaze, exp(-max(y, 0.0) * 22.0) * 0.8);
  float low = exp(-abs(y) * 5.0);
  c += uGlow * uGlowPower * (0.20 * pow(s, 6.0) * low + 0.12 * pow(s, 40.0) + 0.04 * s * low);
  // stars
  if (uNight > 0.3 && y > 0.0) {
    vec2 q = vec2(atan(d.z, d.x) * 6.0, y * 14.0);
    float st = step(0.996, texture2D(uNoise, q * 0.31).a) * step(0.6, texture2D(uNoise, q * 0.13).a);
    c += vec3(0.8, 0.88, 1.0) * st * uNight * smoothstep(0.1, 0.5, y) * 0.7 * (1.0 - uCover);
  }
  c = mix(c, vec3(0.002, 0.004, 0.012), uHigh * smoothstep(-0.02, 0.10, y));
  if (y < 0.0) c = mix(c, uHaze, smoothstep(0.0, -0.05, y));
  if (uGround.a > 0.5) { // what lights the shade: a paler sky above, sunlit ground below
    c = mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(1.03, 1.0, 0.98), c, 0.55); c = mix(c, uGround.rgb, smoothstep(0.02, -0.2, y));
  }
  float disc = smoothstep(0.99975, 0.99992, s) * uDisc * step(-0.01, y) * (1.0 - uCover);
  c += uSunColor * disc * mix(22.0, 2.0, uNight);
  gl_FragColor = vec4(c * uShow, 1.0);
}`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }
  update(l: Light, altitude: number, time: number, disc = true, show = 1) {
    const u = this.u;
    u.uTop.value.copy(l.top); u.uHorizon.value.copy(l.horizon); u.uGlow.value.copy(l.glow); u.uHaze.value.copy(l.haze);
    u.uSun.value.copy(l.sunDir); u.uSunColor.value.copy(l.sunColor); u.uGlowPower.value = l.glowPower; u.uNight.value = l.night;
    u.uA.value = this.skies[l.skyA]; u.uB.value = this.skies[l.skyB]; u.uOff.value.set(SUN_AT[l.skyA], SUN_AT[l.skyB]); u.uBlend.value = l.skyMix; u.uGain.value = l.gain;
    u.uHigh.value = THREE.MathUtils.smoothstep(altitude, 14000, 90000); u.uTime.value = time; u.uDisc.value = disc ? 1 : 0; u.uShow.value = show; u.uCover.value = l.cover;
    const k = (l.sunPower * Math.max(0, l.sunDir.y) * 0.62) / (3.14159 * l.fill * 1.1); u.uGround.value.set(l.sunColor.r * k * 0.27 + l.haze.r * 0.16, l.sunColor.g * k * 0.25 + l.haze.g * 0.16, l.sunColor.b * k * 0.19 + l.haze.b * 0.15, disc ? 0 : 1);
  }
}
