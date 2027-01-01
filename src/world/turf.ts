/** Grass you can stand in: tufts that follow the camera and grow only where the ground is open. */
import * as THREE from 'three';

/** One square place: which cells are open ground (0 no, 1 yes) and how high the land is there. */
export function turf(at: readonly [number, number], reach: number, n: number, open: (i: number, j: number) => number, height: (x: number, z: number) => number, twigs: THREE.Texture, noise: THREE.Texture, fine: boolean, winter: boolean) {
  const data = new Float32Array(n * n * 4), cell = (2 * reach) / n;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { data[k] = height(at[0] - reach + (i + 0.5) * cell, at[1] - reach + (j + 0.5) * cell); data[k + 1] = open(i, j); }
  const map = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
  const side = fine ? 150 : 84, step = fine ? 0.52 : 0.62, g = new THREE.InstancedBufferGeometry(), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let c = 0; c < 2; c++) { const a = c * 1.57 + 0.4, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, s = c * 4; pos.push(-x, 0, -z, x, 0, z, -x, 1, -z, x, 1, z); uv.push(0, 0, 1, 0, 0, 1, 1, 1); idx.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.instanceCount = side * side;
  const u = { uTwigs: { value: twigs }, uGrow: { value: map }, uNoise: { value: noise }, uEye: { value: new THREE.Vector3() }, uPlace: { value: new THREE.Vector4(at[0] - reach, at[1] - reach, 2 * reach, n) } };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, alphaToCoverage: true });
  m.customProgramCacheKey = () => `turf${side}${winter}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform sampler2D uGrow, uNoise; uniform vec3 uEye; uniform vec4 uPlace; varying vec2 vTwig; varying vec3 vHue; varying float vUp;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
        float N = ${side}.0, S = ${step.toFixed(2)}; vec2 id = vec2(mod(float(gl_InstanceID), N), floor(float(gl_InstanceID) / N)), c = floor(uEye.xz / S) - floor(N * 0.5);
        id = c + mod(id - c, N); float r1 = h2(id), r2 = h2(id.yx + 5.0), r3 = h2(id + 91.0); vec2 w = (id + vec2(r1, r2)) * S;
        vec2 q = (w - uPlace.xy) / uPlace.z; vec4 grown = texelFetch(uGrow, ivec2(clamp(q, 0.0, 0.9999) * uPlace.w), 0);
        vec2 f = q * uPlace.w - 0.5, fi = floor(f), ff = f - fi; ivec2 o = ivec2(clamp(fi, vec2(0.0), vec2(uPlace.w - 2.0)));
        float land = mix(mix(texelFetch(uGrow, o, 0).r, texelFetch(uGrow, o + ivec2(1, 0), 0).r, ff.x), mix(texelFetch(uGrow, o + ivec2(0, 1), 0).r, texelFetch(uGrow, o + ivec2(1, 1), 0).r, ff.x), ff.y);
        float c1 = texture2D(uNoise, w / 53.0).g, c2 = texture2D(uNoise, w.yx / 14.0).g, thick = smoothstep(0.34, 0.6, c1 * 0.5 + c2 * 0.5 + (r3 - 0.5) * 0.35 ${winter ? '- 0.1' : '+ 0.06'});
        float far = distance(w, uEye.xz) / (N * S * 0.5), here = grown.g * step(0.0, min(q.x, q.y)) * step(max(q.x, q.y), 1.0) * thick * smoothstep(1.0, 0.7, far);
        float tall = mix(0.12, 0.34, r2 * r2) * (0.6 + 0.8 * c2) * here, wide = tall * 1.3 + 0.16; if (here < 0.05) { tall = 0.0; wide = 0.0; }
        float a = r1 * 6.283; vec3 transformed = vec3(position.x * cos(a) - position.z * sin(a), position.y, position.x * sin(a) + position.z * cos(a)) * vec3(wide, tall, wide);
        transformed.xz += position.y * vec2(sin(uAir.x * 1.7 + w.x * 0.5 + w.y * 0.3), cos(uAir.x * 1.3 + w.y * 0.6)) * 0.12 * tall;
        transformed += vec3(w.x, land - 0.03, w.y);
        float pick = r3 > 0.94 ? 3.0 : ${winter ? 'r3 > 0.25 ? 2.0 : 1.0' : 'r3 > 0.8 ? 2.0 : r3 > 0.4 ? 1.0 : 0.0'};
        vTwig = vec2((pick + 0.02 + uv.x * 0.96) / 4.0, (3.0 + 0.985 - uv.y * 0.97) / 4.0); vHue = mix(vec3(1.2, 1.24, 1.05), vec3(1.6, 1.52, 1.25), r1) * ${winter ? 'vec3(1.0, 0.95, 0.9)' : '1.0'}; vUp = position.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#define SNOW_K 0.85\n#define WET_K 0.0\nuniform sampler2D uTwigs; varying vec2 vTwig; varying vec3 vHue; varying float vUp;')
      .replace('#include <map_fragment>', 'vec4 t = texture2D(uTwigs, vTwig); float al = clamp((t.a - 0.4) / max(fwidth(t.a), 1e-3) + 0.5, 0.0, 1.0); if (al < 0.06) discard; diffuseColor = vec4(t.rgb * vHue, al);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.userData['soft'] = true; mesh.visible = false;
  return { mesh, tick: (eye: THREE.Vector3) => {
    const x = eye.x - at[0], z = eye.z - at[1], inside = Math.max(Math.abs(x), Math.abs(z)) < reach;
    mesh.visible = inside && eye.y - height(eye.x, eye.z) < (fine ? 26 : 18); if (mesh.visible) u.uEye.value.copy(eye);
  } };
}
