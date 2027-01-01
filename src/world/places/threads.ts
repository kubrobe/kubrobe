/**
 * Thin things: wires, twigs, needles, blades of grass. Each is a ribbon that faces the camera, never
 * drawn thinner than about a pixel; past that it fades instead, so nothing shimmers in the distance.
 */
import * as THREE from 'three';

type V3 = readonly [number, number, number];

export class Threads {
  private pos: number[] = []; private dir: number[] = []; private r: number[] = []; private col: number[] = [];
  count = 0;
  add(a: V3, b: V3, r0: number, r1: number, c: THREE.Color) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
    for (const [p, r] of [[a, r0], [b, r1]] as const) for (const s of [-1, 1]) {
      this.pos.push(p[0], p[1], p[2]); this.dir.push(dx / l, dy / l, dz / l); this.r.push(r * s); this.col.push(c.r, c.g, c.b);
    }
    this.count++;
  }
  /** A wire hanging between two points. */
  wire(a: V3, b: V3, sag: number, r: number, c: THREE.Color, n = 10) {
    const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) this.add(at(i / n), at((i + 1) / n), r, r, c);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), idx = new Uint32Array(this.count * 6);
    for (let i = 0; i < this.count; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.dir, (v) => v * 127), 3, true));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(this.r, 1));
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.col, (v) => Math.min(255, v * 255)), 3, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  }
}

const size = { value: 720 }, v2 = new THREE.Vector2();
export function threadMaterial(shine = 0) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => `thread${shine}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTall = size;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aR; uniform float uTall; varying float vCover;')
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(0.0, 0.7, 0.0, 0.0)).xyz + vec3(0.0, 0.0, 0.7));')
      .replace('#include <project_vertex>', /* glsl */ `
        mat4 mv = modelViewMatrix;
        #ifdef USE_INSTANCING
          mv = mv * instanceMatrix;
        #endif
        vec4 mvPosition = mv * vec4(transformed, 1.0);
        vec3 along = normalize((mv * vec4(normal, 0.0)).xyz), across = normalize(cross(along, normalize(mvPosition.xyz)) + vec3(1e-5));
        float grow = length(mv[1].xyz), thin = abs(aR) * grow, px = -mvPosition.z / (projectionMatrix[1][1] * uTall * 0.5), fat = max(thin, px * 0.62);
        vCover = min(1.0, thin / fat);
        mvPosition.xyz += across * sign(aR) * fat;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCover;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n// far away the ribbons are slivers, where values between the corners can shoot past them\ndiffuseColor = clamp(vec4(diffuseColor.rgb, vCover), 0.0, 1.0);');
  };
  return m;
}
/** Keep the line width right for the size of the picture. */
export function watch(mesh: THREE.Object3D) {
  mesh.onBeforeRender = (r) => { const t = r.getRenderTarget(); size.value = t ? t.height : r.getDrawingBufferSize(v2).y; };
  mesh.renderOrder = 5;
  return mesh;
}
