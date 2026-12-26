/** Earth from space: NASA imagery by day and night, moving cloud, a thin shell of air and the stars. */
import * as THREE from 'three';
import { LEVELS, ORIGIN } from '@/world/atlas';
import type { Light } from '@/world/moods';
const RAD = Math.PI / 180;
export const onGlobe = (lon: number, lat: number, out = new THREE.Vector3()) => out.set(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD));

const V = 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }';

export class Globe {
  scene = new THREE.Scene();
  private u;
  private sun = { uSun: { value: new THREE.Vector3(1, 0, 0) } };
  private stars: THREE.Points;
  constructor(tex: { day: THREE.Texture; night: THREE.Texture; data: THREE.Texture; uz: THREE.Texture; kr: THREE.Texture; uzWide: THREE.Texture; krWide: THREE.Texture }, noise: THREE.Texture) {
    tex.day.wrapS = tex.night.wrapS = tex.data.wrapS = THREE.RepeatWrapping;
    const box = (land: 'uz' | 'kr') => { const r = LEVELS[land][0]!.rect; return new THREE.Vector4(r[0], r[2], 1 / (r[1] - r[0]), 1 / (r[3] - r[2])); };
    this.u = {
      ...this.sun, uDay: { value: tex.day }, uNightMap: { value: tex.night }, uData: { value: tex.data }, uUz: { value: tex.uz }, uKr: { value: tex.kr }, uUzW: { value: tex.uzWide }, uKrW: { value: tex.krWide }, uNoise: { value: noise },
      uUzR: { value: box('uz') }, uKrR: { value: box('kr') }, uUzO: { value: new THREE.Vector2(...ORIGIN.uz) }, uKrO: { value: new THREE.Vector2(...ORIGIN.kr) },
      uTime: { value: 0 }, uCloud: { value: 1 },
    };
    const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 96), new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: V, fragmentShader: /* glsl */ `
varying vec3 vP;
uniform vec3 uSun; uniform sampler2D uDay, uNightMap, uData, uUz, uKr, uUzW, uKrW, uNoise; uniform vec4 uUzR, uKrR; uniform vec2 uUzO, uKrO; uniform float uTime, uCloud;
const float D = 57.29577951;
vec4 patchAt(sampler2D t, vec4 r, vec2 o, float lon, float lat){
  vec2 q = (vec2((lon - o.x) * cos(lat / D), o.y - lat) * 111319.49 - r.xy) * r.zw;
  vec2 e = smoothstep(vec2(0.0), vec2(0.2), q) * smoothstep(vec2(0.0), vec2(0.2), 1.0 - q);
  // the wide and the close pictures come from other days: give the close one the tone of the wide one
  vec3 tone = textureLod(t, clamp(q, 0.02, 0.98), 6.0).rgb + 0.012;
  return vec4(textureLod(t, clamp(q, 0.0, 1.0), max(0.0, log2(max(length(dFdx(q)), length(dFdy(q))) * 1536.0))).rgb / tone, e.x * e.y);
}
// west, south, east, north of each wide picture
const vec4 UZW = vec4(62.0, 36.5, 76.0, 45.5), KRW = vec4(122.5, 33.0, 131.5, 42.0);
vec4 wideAt(sampler2D t, vec4 b, float lon, float lat, out vec3 tone){
  vec2 q = vec2((lon - b.x) / (b.z - b.x), (b.w - lat) / (b.w - b.y));
  vec2 e = smoothstep(vec2(0.0), vec2(0.22), q) * smoothstep(vec2(0.0), vec2(0.22), 1.0 - q);
  float lod = max(0.0, log2(max(length(dFdx(q)), length(dFdy(q))) * 1280.0));
  q = clamp(q, 0.0, 1.0); tone = textureLod(t, q, 4.5).rgb + 0.012;
  return vec4(textureLod(t, q, lod).rgb, e.x * e.y);
}
float cloudAt(vec2 uv){ float c = texture2D(uData, uv).b; float f = texture2D(uNoise, uv * vec2(46.0, 23.0)).r; return smoothstep(0.16, 0.95, c * (0.72 + 0.56 * f)); }
void main(){
  vec3 n = normalize(vP), v = normalize(cameraPosition - vP);
  float lat = asin(clamp(n.y, -1.0, 1.0)) * D, lon = atan(-n.z, n.x) * D;
  vec2 uv = vec2(lon / 360.0 + 0.5, 0.5 - lat / 180.0);
  // the seam at the date line would pick the smallest mip; take the gentler derivative
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
  vec3 day = textureGrad(uDay, uv, dx, dy).rgb;
  vec3 data = textureGrad(uData, uv, dx, dy).rgb;
  float landK = smoothstep(0.25, 0.6, data.g);
  day = mix(vec3(0.003, 0.012, 0.030) + day * vec3(0.07, 0.10, 0.13), day * 0.92, landK);
  // relief from the height map
  vec2 px = vec2(1.0 / 3072.0, 1.0 / 1536.0);
  float hx = textureGrad(uData, uv + vec2(px.x, 0.0), dx, dy).r - textureGrad(uData, uv - vec2(px.x, 0.0), dx, dy).r;
  float hy = textureGrad(uData, uv + vec2(0.0, px.y), dx, dy).r - textureGrad(uData, uv - vec2(0.0, px.y), dx, dy).r;
  vec3 east = normalize(vec3(n.z, 0.0, -n.x) * -1.0), north = cross(n, east);
  east = normalize(cross(vec3(0.0, 1.0, 0.0), n)); north = cross(n, east);
  vec3 bn = normalize(n + (-east * hx + north * hy) * 1.6 * landK);
  vec4 a = patchAt(uUz, uUzR, uUzO, lon, lat), b = patchAt(uKr, uKrR, uKrO, lon, lat);
  vec3 ta, tb; vec4 wa = wideAt(uUzW, UZW, lon, lat, ta), wb = wideAt(uKrW, KRW, lon, lat, tb);
  wa.rgb = mix(wa.rgb, a.rgb * ta, a.a) * 0.8; wb.rgb = mix(wb.rgb, b.rgb * tb, b.a) * 2.2;
  float dry = smoothstep(1.5, 0.9, wb.b / (wb.r + 0.003)); wb.rgb = mix(day + wb.rgb * 0.35, wb.rgb, dry);
  day = mix(day, wa.rgb, wa.a); day = mix(day, wb.rgb, wb.a);
  landK = mix(landK, 1.0, wa.a); landK = mix(landK, dry, wb.a);
  // grain the picture cannot hold when it is seen from close by
  day *= 1.0 + (texture2D(uNoise, uv * vec2(260.0, 130.0)).r + texture2D(uNoise, uv * vec2(90.0, 45.0)).r - 1.0) * 0.5 * smoothstep(0.0009, 0.0002, length(dy)) * landK * (1.0 - max(wa.a, wb.a));
  float l = dot(bn, uSun), raw = dot(n, uSun);
  float lit = smoothstep(-0.02, 0.25, raw) * max(l, 0.0);
  float cloud = cloudAt(uv + vec2(uTime * 0.00002, 0.0)) * uCloud;
  float shade = cloudAt(uv + vec2(uTime * 0.00002, 0.0) + vec2(0.0016, 0.0009)) * uCloud;
  vec3 warm = mix(vec3(1.0, 0.45, 0.2), vec3(1.0, 0.965, 0.92), smoothstep(0.0, 0.35, raw));
  vec3 c = day * lit * warm * 3.1 * (1.0 - 0.55 * shade * (1.0 - cloud));
  // sun on the sea
  vec3 h = normalize(uSun + v);
  float spec = pow(max(dot(n, h), 0.0), 60.0) * 0.12 + pow(max(dot(n, h), 0.0), 10.0) * 0.045;
  c += warm * spec * (1.0 - landK) * (1.0 - cloud) * smoothstep(0.0, 0.2, raw);
  c = mix(c, warm * (0.05 + 0.95 * max(raw, 0.0)) * 2.3 * smoothstep(-0.08, 0.2, raw), cloud * 0.93);
  float dark = smoothstep(0.06, -0.16, raw);
  vec3 lights = textureGrad(uNightMap, uv, dx, dy).rgb;
  c += pow(max(lights - 0.03, 0.0), vec3(1.25)) * vec3(1.0, 0.72, 0.44) * 5.0 * dark * (1.0 - 0.7 * cloud);
  c += day * vec3(0.012, 0.018, 0.034) * dark;
  // air over the ground, thicker toward the limb
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
  c = mix(c, vec3(0.16, 0.36, 0.86) * 0.95 * smoothstep(-0.15, 0.4, raw) + vec3(0.5, 0.2, 0.08) * smoothstep(0.22, 0.0, abs(raw)) * 0.5, rim * 0.72 + 0.05 * smoothstep(0.0, 0.5, raw));
  gl_FragColor = vec4(c, 1.0);
}`,
    }));
    const air = new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 64), new THREE.ShaderMaterial({
      uniforms: this.sun, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: V, fragmentShader: /* glsl */ `
varying vec3 vP; uniform vec3 uSun;
void main(){
  vec3 d = normalize(vP - cameraPosition);
  float along = -dot(cameraPosition, d);
  vec3 p = cameraPosition + d * max(along, 0.0); // closest point of the ray to the Earth
  float h = length(p) - 1.0; vec3 n = normalize(p);
  if (h < -0.004) discard;
  h = max(h, 0.0);
  float s = dot(n, uSun), lit = smoothstep(-0.24, 0.22, s), low = smoothstep(0.32, -0.02, s) * lit;
  vec3 c = vec3(0.20, 0.46, 1.0) * exp(-h / 0.0105) * 1.25 + vec3(0.10, 0.22, 0.75) * exp(-h / 0.03) * 0.3;
  c = mix(c, vec3(1.0, 0.42, 0.14) * exp(-h / 0.006) * 2.2 + vec3(0.16, 0.24, 0.6) * exp(-h / 0.02), low * 0.8);
  gl_FragColor = vec4(c * lit, 1.0);
}`,
    }));
    const n = 2600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < n; i++) {
      const z = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - z * z), b = 0.12 + 0.9 * rnd() ** 7, w = rnd();
      pos.set([r * Math.cos(a) * 60, z * 60, r * Math.sin(a) * 60], i * 3); col.set([b * (0.85 + 0.15 * w), b * 0.93, b * (1.05 - 0.15 * w)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.scene.add(this.stars, earth, air);
  }
  /** The light uses the compass where the camera is looking, so space agrees with the ground below it. */
  update(l: Light, lon: number, lat: number, time: number, cloud: number) {
    const rad = Math.PI / 180, up = onGlobe(lon, lat), e = new THREE.Vector3(-Math.sin(lon * rad), 0, -Math.cos(lon * rad)), n = new THREE.Vector3().crossVectors(up, e);
    this.sun.uSun.value.set(0, 0, 0).addScaledVector(e, l.sunDir.x).addScaledVector(up, l.sunDir.y).addScaledVector(n, -l.sunDir.z).normalize();
    this.u.uTime.value = time; this.u.uCloud.value = cloud;
  }
}
