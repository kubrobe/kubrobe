import * as THREE from 'three'; import { Tree } from './ez.js';
export async function start(cv, W, H, v) {
  const r = new THREE.WebGLRenderer({ canvas: cv, preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false }); r.setSize(1024, 1024, false); r.setClearColor(0, 0);
  window.tile = async (name, seed, sq, az, el, mode, o = {}) => {
    const key = name + seed + JSON.stringify(o); if (window.last !== key) {
      const t = new Tree(); t.loadPreset(name); t.options.seed = seed; const deep = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object') deep(a[k], b[k]); else a[k] = b[k]; }; deep(t.options, o); t.generate(); await new Promise((o) => setTimeout(o, 1500)); window.T = t; window.last = key;
      const b = new THREE.Box3().setFromObject(t); window.B = b; }
    const t = window.T, b = window.B, s = new THREE.Scene(); t.scale.set(sq, 1, sq); t.updateMatrixWorld(); s.add(t);
    const base = (o.sink ?? 0) * b.max.y, hgt = b.max.y - base, rad = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * sq, half = Math.max(hgt * 0.5, rad) * 1.04, c = new THREE.Vector3(0, base + hgt * 0.5, 0);
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, half * 14), a = az * Math.PI / 180, e = el * Math.PI / 180;
    cam.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(half * 6).add(c); cam.lookAt(c); cam.updateMatrixWorld();
    const mk = (m, leaf) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: m.map }, tint: { value: m.color }, cc: { value: new THREE.Vector3(0, base + hgt * 0.55, 0) }, rr: { value: new THREE.Vector3(rad, hgt * 0.45, rad) } },
      vertexShader: 'varying vec2 u; varying vec3 n, p; void main(){ u = uv; n = normalize(mat3(modelMatrix) * normal); p = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: `varying vec2 u; varying vec3 n, p; uniform sampler2D m; uniform vec3 tint, cc, rr; void main(){ vec4 c = texture2D(m, u); ${leaf ? 'if (c.a < 0.5) discard;' : ''}
        vec3 q = (p - cc) / rr; vec3 o = normalize(q / rr); vec3 nn = normalize(gl_FrontFacing ? n : -n);
        ${mode === 'n' ? `vec3 k = ${leaf ? 'normalize(mix(nn * sign(dot(nn, o) + 1e-4), o, 0.62))' : 'nn'}; k = mat3(viewMatrix) * k; float ao = ${leaf ? 'clamp(0.12 + 0.95 * pow(clamp(length(q), 0.0, 1.0), 1.7), 0.0, 1.0) * clamp(0.72 + 0.4 * q.y, 0.35, 1.0)' : '0.45'}; gl_FragColor = vec4(k.xy * 0.5 + 0.5, ao, 1.0);`
          : `gl_FragColor = vec4(pow(c.rgb * tint, vec3(1.0 / 2.2)), 1.0);`} }` });
    const L = t.leavesMesh, Br = t.branchesMesh, k = [L.material, Br.material]; L.material = mk(k[0], true); Br.material = mk(k[1], false); if (k[0].map) k[0].map.colorSpace = THREE.SRGBColorSpace; if (k[1].map) k[1].map.colorSpace = THREE.SRGBColorSpace;
    r.render(s, cam); L.material = k[0]; Br.material = k[1]; return [cv.toDataURL('image/png'), half, hgt];
  };
  return () => 0;
}
