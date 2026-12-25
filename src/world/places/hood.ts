/**
 * A corner of the neighbourhood: the renewed children's playground, the two-storey orange building
 * behind it, the lane with its kerbs and the poles that carry the wires. Laid out from a street view,
 * set on a neutral spot, with no house marked.
 */
import * as THREE from 'three';
import { Kit, lamp, type PlaceContext } from './kit';

export const HOOD: [number, number] = [-9308, 59178];

export function hood(ctx: PlaceContext) {
  const k = new Kit(ctx);
  const mat = (color: string, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const asphalt = mat('#6a6864', 0.95), yard = mat('#9c9385', 0.95), kerb = mat('#bdb6a8'), grass = mat('#6d6844', 1);
  const orange = mat('#b9795a'), trim = mat('#e8e0d2'), slate = mat('#77787a', 0.7), brick = mat('#8d5540');
  const glass = lamp(new THREE.MeshStandardMaterial({ color: '#26353f', roughness: 0.12, metalness: 0.5 }), ctx.night, '#ffc47a', 1.6);
  const red = mat('#c63a2c', 0.45, 0.3), blue = mat('#2a67b5', 0.45, 0.3), white = mat('#e9e6de', 0.5, 0.2), yellow = mat('#e3a51f', 0.45, 0.2), chute = mat('#c9582f', 0.3, 0.4);
  const wood = mat('#6d5c49'), wire = mat('#2a2a2c', 0.6, 0.4);

  // the yard, and the lane along its near side with a concrete gutter
  k.box(yard, 46, 0.16, 30, 0, 0, -2);
  k.box(asphalt, 130, 0.2, 5.2, 0, 0, 17);
  for (const z of [14.2, 19.8]) k.box(kerb, 130, 0.34, 0.3, 0, 0, z);
  for (const [x, z, w, d] of [[-20, 11, 11, 3.4], [17, 11.5, 15, 3], [-34, 22, 26, 3.6], [30, 22.4, 30, 4]] as const) k.box(grass, w, 0.18, d * 0.6, x, 0, z);

  // two floors, orange render, white frames, a grey roof with its chimneys
  const front = -19, W = 46;
  k.box(orange, W, 7.4, 11, 0, 0, front - 5.5);
  k.box(brick, W + 0.1, 0.9, 11.1, 0, 0, front - 5.5);
  k.box(trim, W + 0.4, 0.35, 11.4, 0, 7.4, front - 5.5);
  for (let i = 0; i < 14; i++) for (const y of [1.35, 4.75]) {
    const x = -W / 2 + 2 + i * 3.23;
    k.box(trim, 1.7, 2.05, 0.14, x, y, front + 0.05);
    k.box(glass, 1.45, 1.8, 0.1, x, y + 0.12, front + 0.1);
    k.box(trim, 0.08, 1.8, 0.06, x, y + 0.12, front + 0.17);
    k.box(trim, 1.45, 0.07, 0.06, x, y + 1.35, front + 0.17);
  }
  for (const s of [-1, 1]) { // the two roof slopes
    const g = new THREE.BoxGeometry(W + 1, 0.18, 6.5);
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(s * 0.42));
    g.translate(0, 9.05, front - 5.5 + s * 2.95);
    k.put(slate, g);
  }
  for (const x of [-W / 2, W / 2]) {
    const tri = new THREE.Shape([new THREE.Vector2(-5.5, 0), new THREE.Vector2(5.5, 0), new THREE.Vector2(0, 2.5)]);
    const g = new THREE.ShapeGeometry(tri); g.rotateY(x > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(x, 7.7, front - 5.5); k.put(orange, g);
  }
  for (const x of [-14, -2, 15]) { k.box(brick, 0.8, 2.3, 0.8, x, 8.6, front - 6.5); k.box(kerb, 1.05, 0.15, 1.05, x, 10.9, front - 6.5); }

  // the playground, freshly painted
  const bar = (m: THREE.Material, a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, r = 0.07) => k.beam(m, a, b, r, 8);
  // slide tower with a little roof
  for (const x of [-11, -9]) for (const z of [-6, -4]) bar(red, [x, 0, z], [x, 3.6, z], 0.09);
  k.box(yellow, 2.2, 0.14, 2.2, -10, 1.7, -5);
  for (const z of [-6, -4]) { bar(blue, [-11, 2.5, z], [-9, 2.5, z]); }
  { const g = new THREE.ConeGeometry(1.75, 0.9, 4); g.rotateY(Math.PI / 4); g.translate(-10, 4.05, -5); k.put(blue, g); }
  { const g = new THREE.BoxGeometry(3.4, 0.12, 0.9); g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.5)); g.translate(-7.5, 0.95, -5); k.put(chute, g); }
  for (const z of [-5.48, -4.52]) bar(red, [-9, 1.95, z], [-6, 0.35, z], 0.06);
  for (let i = 0; i < 5; i++) bar(white, [-11.9 + i * 0.18, 0.3 + i * 0.33, -5.5], [-11.9 + i * 0.18, 0.3 + i * 0.33, -4.5], 0.05);
  // climbing frame
  for (const x of [-1.6, 0, 1.6]) for (const z of [-7.5, -5.5]) bar(blue, [x, 0, z], [x, 2.8, z], 0.08);
  for (const y of [0.95, 1.9, 2.8]) { for (const z of [-7.5, -5.5]) bar(y > 2 ? yellow : blue, [-1.6, y, z], [1.6, y, z]); for (const x of [-1.6, 0, 1.6]) bar(blue, [x, y, -7.5], [x, y, -5.5]); }
  // swing on two A frames
  for (const x of [5.5, 10.5]) for (const z of [-6.4, -3.6]) bar(red, [x, 0, z], [x, 3.3, -5], 0.09);
  bar(red, [5.5, 3.3, -5], [10.5, 3.3, -5], 0.1);
  for (const x of [6.8, 9.2]) { for (const o of [-0.3, 0.3]) bar(wire, [x + o, 3.3, -5], [x + o, 0.75, -5], 0.02); k.box(yellow, 0.75, 0.08, 0.32, x, 0.68, -5); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) bar(white, [5.5 + s * 0.02, 0.4 + i * 0.4, -5 - 1.4 * (1 - i / 7)], [5.5, 0.4 + i * 0.4, -5 + 1.4 * (1 - i / 7)], 0.035);
  // benches and a low fence behind
  for (const x of [-4, 4]) { k.box(wood, 2.2, 0.1, 0.5, x, 0.55, 4); k.box(wood, 2.2, 0.45, 0.08, x, 0.75, 3.75); for (const o of [-0.9, 0.9]) k.box(wire, 0.1, 0.55, 0.45, x + o, 0, 4); }
  for (let x = -22; x <= 22; x += 2) bar(blue, [x, 0, -16], [x, 1.1, -16], 0.05);
  for (const y of [0.55, 1.05]) bar(blue, [-22, y, -16], [22, y, -16], 0.035);

  // poles and the sagging wires between them
  const poles = [-52, -24, 2, 28, 56];
  for (const x of poles) { k.tube(wood, 0.17, 0.11, 10, x, 0, 12.6, 10); for (const y of [9.3, 9.85]) k.box(wood, 0.12, 0.12, 1.5, x, y, 12.6); }
  for (let i = 0; i + 1 < poles.length; i++) for (const [y, z] of [[9.42, 11.95], [9.42, 13.25], [9.97, 12.6]] as const) {
    const a = poles[i]!, b = poles[i + 1]!;
    for (let j = 0; j < 6; j++) { const t0 = j / 6, t1 = (j + 1) / 6, at = (t: number): THREE.Vector3Tuple => [a + (b - a) * t, y - 1.6 * t * (1 - t), z]; bar(wire, at(t0), at(t1), 0.025); }
  }
  // dry grass, low bushes and loose stones along the lane and over the open ground
  const straw = mat('#a08c4e', 1), olive = mat('#59622e', 1), stone = mat('#9a938a', 0.95);
  let seed = 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const many = ctx.fine ? 1100 : 300;
  for (let i = 0; i < many; i++) {
    const near = i % 3 === 0, x = (rnd() - 0.5) * 90, z = near ? (rnd() < 0.5 ? 13.2 : 20.8) + rnd() * 1.6 : 22 + rnd() * rnd() * 55;
    const clump = Math.sin(x * 0.21) + Math.cos(z * 0.17 + x * 0.05);
    if (!near && clump < 0.1) continue;
    const r = 0.12 + rnd() * 0.3;
    if (i % 11 === 5) { const g = new THREE.DodecahedronGeometry(r * 0.45); g.translate(x, r * 0.2, z); k.put(stone, g); continue; }
    const blades: number[] = [], h = r * (i % 7 ? 1.1 : 2.2);
    for (let b = 0; b < 14; b++) {
      const a = rnd() * 6.283, out = rnd() * r * 1.4, bx = x + Math.cos(a) * out * 0.5, bz = z + Math.sin(a) * out * 0.5, wx = Math.cos(a + 1.57) * 0.025, wz = Math.sin(a + 1.57) * 0.025;
      blades.push(bx - wx, 0, bz - wz, bx + wx, 0, bz + wz, bx + Math.cos(a) * out, h * (0.6 + 0.6 * rnd()), bz + Math.sin(a) * out);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(blades.map((_, j) => (j % 3 === 1 ? 1 : 0)), 3));
    k.put(i % 7 && clump < 1.1 ? straw : olive, g);
  }
  // a whitewashed yard wall and its blue gates, away to the left across the open ground
  straw.side = olive.side = THREE.DoubleSide;
  const wash = mat('#cfc8ba'), gate = mat('#35608c', 0.5, 0.4);
  for (let x = -70; x < -20; x += 4) { const door = x % 16 === -6 || x === -54; k.box(door ? gate : wash, door ? 3.4 : 3.9, door ? 2.3 : 2, door ? 0.12 : 0.3, x, 0, 34); k.box(kerb, 0.45, 2.4, 0.45, x + 2, 0, 34); }
  return k.finish();
}
