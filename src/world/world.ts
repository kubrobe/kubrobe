/** Puts it all together: loads each country when it is needed and draws one frame for a moment of the journey. */
import * as THREE from 'three';
import { LEVELS, TOWNS, file, toXZ, type Land } from './atlas';
import { breathe, footprints, heights, image, limit, roadLines, streetThings, treeSpots } from './load';
import { Ground, type LevelData, type Pad } from './ground';
import { City } from './city';
import { Roads } from './roads';
import { plant } from './trees';
import { loadAssets, type Assets } from './assets';
import { furnish } from './streets';
import { Sky, installHaze, noiseTexture, type Skies } from './sky';
import { Globe } from './globe';
import { Post } from './post';
import { Light, MOODS } from './moods';
import { aimGlobe, aimLocal, type Path, type Pose } from './rig';
import { path } from './journey';
import type { PlaceContext } from './places/kit';

export interface Quality { fine: boolean; dpr: number; samples: number; shadow: number; trees: number; step: number; bloom: number; /** The second try, after a phone ran out of memory. */ lite?: boolean; }

export const quality = (lite = false): Quality => {
  const small = matchMedia('(pointer: coarse)').matches || innerWidth < 820 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  if (lite) return { fine: false, dpr: 1, samples: 0, shadow: 1024, trees: 0.2, step: 2, bloom: 4, lite };
  return small
    ? { fine: false, dpr: Math.min(devicePixelRatio, 1.6), samples: 2, shadow: 2048, trees: 0.35, step: 2, bloom: 5 }
    : { fine: true, dpr: Math.min(devicePixelRatio, 1.75), samples: 4, shadow: 4096, trees: 1, step: 1, bloom: 6 };
};

/** A hand-made place and where it stands. */
export interface Place {
  id: string;
  /** Metres in the local map. */
  at: readonly [x: number, z: number];
  /** Raises the model above the ground, so a paved base covers the terrain. */
  lift?: number;
  /** The model brings its own map positions and heights. */
  flat?: boolean;
  /** Radius the shadows cover around it, in metres. */
  shade: number;
  /** Levels the ground beneath it. */
  pad?: { r: number; blend: number };
  /** Says where other buildings and trees may stay, measured from the place. */
  clear?: (x: number, z: number, tree: boolean) => boolean;
  /** Places that share a shadow map with an earlier one leave this out of the focus list. */
  focus?: boolean;
  build?: (ctx: PlaceContext) => Promise<THREE.Object3D> | THREE.Object3D;
}

class Country {
  scene = new THREE.Scene();
  sky: Sky;
  ground!: Ground;
  sun = new THREE.DirectionalLight('#fff', 1);
  fog = new THREE.Fog('#fff', 100, 10000);
  night = { value: 0 };
  spots: { x: number; z: number; r: number }[] = [];
  private ticks: ((time: number, focus: THREE.Vector3) => void)[] = [];
  /** Pieces that belong to one town: not drawn from the next one, 100 km away. */
  private local: { o: THREE.Object3D; x: number; z: number }[] = [];
  private envSky: Sky;
  private envScene = new THREE.Scene();
  private envTarget?: THREE.WebGLRenderTarget;
  private envKey = '';
  private shadeKey = '';
  /** The maps of this country, and the pictures every country shares. */
  private maps: THREE.Texture[] = [];
  private common = new Set<THREE.Texture>();

  constructor(public land: Land, private noise: THREE.Texture, private q: Quality, private skies: Skies) {
    this.sky = new Sky(noise, skies);
    this.envSky = new Sky(noise, skies);
    this.envScene.add(this.envSky.mesh);
    this.scene.add(this.sky.mesh, this.sun, this.sun.target);
    this.scene.fog = this.fog;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this.sun.shadow.bias = q.lite ? -0.002 : -0.0004;
    this.sun.shadow.radius = 2.5;
  }

  async load(renderer: THREE.WebGLRenderer, region: THREE.Texture, assets: Assets, places: Place[]) {
    const { land, q } = this, aniso = q.fine ? 8 : 4;
    const data: LevelData[] = await Promise.all(LEVELS[land].map(async (level, i) => ({
      level,
      heights: await heights(level.id, level.rect),
      map: i === 0 ? region : await image(`${level.id}.webp`, { aniso }),
      details: await Promise.all((level.details ?? []).map(async (d) => ({ rect: d.rect, map: await image(`${d.id}.webp`, { aniso }), mask: await image(`${d.id}_m.webp`, { color: false }) }))),
    })));
    this.maps = data.flatMap((d, i) => [...(i ? [d.map] : []), ...d.details.flatMap((x) => [x.map, x.mask])]);
    this.common = new Set([region, this.noise, ...Object.values(assets) as THREE.Texture[], ...Object.values(this.skies) as THREE.Texture[]]);
    await breathe();
    const at = places.map((p) => ({ p, x: p.at[0], z: p.at[1] }));
    const pads: Pad[] = at.filter((a) => a.p.pad).map((a) => ({ x: a.x, z: a.z, ...a.p.pad! }));
    this.ground = new Ground(data, this.noise, assets.ground, pads, q.step);
    this.ground.shared.uNight = this.night;
    this.scene.add(this.ground.group);
    this.spots = at.filter((a) => a.p.focus !== false).map((a) => ({ x: a.x, z: a.z, r: a.p.shade }));
    await breathe();
    const clear = at.filter((a) => a.p.clear), kept = (x: number, z: number, tree: boolean) => clear.every((c) => c.p.clear!(x - c.x, z - c.z, tree));
    const city = new City(land, assets, { uNight: this.night, uNoise: { value: this.noise } }, q.fine);
    const roads = new Roads(land, assets, this.ground.shared, q.fine);
    for (const t of TOWNS[land]) {
      const [fp, spots, things, lines] = await Promise.all([footprints(t.id), treeSpots(t.id), streetThings(t.id), roadLines(t.id)]);
      await breathe();
      const near = (x: number, z: number) => at.some((a) => Math.hypot(x - a.x, z - a.z) < 1500);
      roads.add(lines, t.rect, this.ground.surface, (x, z) => kept(x, z, false), near, t.id === 'seo' ? 4 : 3);
      await breathe();
      city.add(fp, t.rect, this.ground.height, (x, z, h) => kept(x, z, false) && (q.fine || h > 14 || near(x, z)), t.id === 'seo' ? 5 : 3);
      const trees = plant(t.id === 'mah' || t.id === 'bek' ? 'winter' : land, assets, spots, t.rect, Math.round((spots.length / 2) * q.trees), this.ground.height, land === 'uz' ? [7, 14] : [8, 15], '#e6e4de', (x, z) => !kept(x, z, true));
      const street = furnish(things, t.rect, this.ground.height, this.night, q.fine ? 3000 : 900, (x, z) => !kept(x, z, false), (x, z) => at.some((a) => Math.hypot(x - a.x, z - a.z) < (q.fine ? 520 : 260)));
      this.scene.add(trees, street.group); this.ticks.push(street.tick);
      await breathe();
    }
    roads.traffic(q.fine ? 260 : 90);
    this.ticks.push(roads.tick);
    this.scene.add(city.group, roads.group);
    for (const g of this.scene.children) for (const o of g.children) if ((o as THREE.Mesh).isMesh && o.frustumCulled && Math.hypot(o.position.x, o.position.z) > 1) this.local.push({ o, x: o.position.x, z: o.position.z });
    const ctx: PlaceContext = { height: this.ground.height, surface: this.ground.surface, night: this.night, noise: this.noise, ground: assets.ground, fine: q.fine, renderer,
      townCentre: (id) => { const r = TOWNS[land].find((t) => t.id === id)!.rect; return [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2]; },
      plant: (list, season, size) => {
        const rect = [list[0]! - 2000, list[0]! + 2000, list[1]! - 2000, list[1]! + 2000] as const, ox = list[0]!, oz = list[1]!;
        return plant(season, assets, Int16Array.from(list, (v, i) => (v - (i % 2 ? oz : ox)) * 4), rect, list.length, this.ground.height, size, '#e6e4de', () => false);
      } };
    for (const a of at) {
      if (!a.p.build) continue;
      const o = await a.p.build(ctx);
      o.position.set(a.x, this.ground.height(a.x, a.z) + (a.p.lift ?? 0), a.z);
      if (a.p.flat) o.position.set(0, 0, 0);
      this.scene.add(o);
      if (!a.p.flat) this.local.push({ o, x: a.x, z: a.z });
      if (o.userData.tick) this.ticks.push(o.userData.tick as (t: number) => void);
      await breathe();
    }
  }

  /** Phones: hand the shapes and pictures to the graphics card a few at a time, so the page never freezes, and keep no second copy. */
  async settle(r: THREE.WebGLRenderer, cam: THREE.Camera) {
    const pictures = this.owned(r), wait = async () => { await breathe(); };
    for (const t of pictures) { if (t.image && t.version > 0) r.initTexture(t); await wait(); }
    const drop = function (this: { array: unknown }) { this.array = null; };
    this.scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if ((o as THREE.InstancedMesh).isInstancedMesh && !(o as THREE.InstancedMesh).boundingSphere) (o as THREE.InstancedMesh).computeBoundingSphere();
      for (const a of [g.index, ...Object.values(g.attributes)]) if (a && (a as THREE.BufferAttribute).isBufferAttribute) (a as THREE.BufferAttribute).onUpload(drop as () => void);
    });
    await r.compileAsync(this.scene, cam);
  }
  /** Pictures that belong to this country alone. */
  private owned(r: THREE.WebGLRenderer) {
    const all = new Set<THREE.Texture>(this.maps);
    const look = (v: unknown) => { const t = v as THREE.Texture | null; if (t?.isTexture && !this.common.has(t) && !(t as unknown as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) all.add(t); };
    this.scene.traverse((o) => {
      for (const m of [(o as THREE.Mesh).material ?? []].flat()) {
        Object.values(m).forEach(look);
        const u = (r.properties.get(m) as { uniforms?: Record<string, THREE.IUniform> }).uniforms ?? (m as THREE.ShaderMaterial).uniforms;
        if (u) Object.values(u).forEach((x) => look(x?.value));
      }
    });
    return all;
  }
  /** Gives everything back to the graphics card's memory. */
  dispose(r: THREE.WebGLRenderer) {
    for (const t of this.owned(r)) t.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material ?? []].flat()) x.dispose();
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
    this.sun.dispose(); this.envTarget?.dispose();
    this.scene.clear(); this.envScene.clear();
  }

  /** Light, air and shadows for this moment. */
  prepare(r: THREE.WebGLRenderer, pmrem: THREE.PMREMGenerator, l: Light, moodKey: string, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, altitude: number, time: number) {
    this.night.value = l.night;
    this.ground.shared.uTime.value = time;
    for (const { o, x, z } of this.local) o.visible = Math.hypot(x - focus.x, z - focus.z) < 45_000 + altitude * 4;
    for (const f of this.ticks) f(time, focus);
    this.sky.mesh.position.copy(cam.position);
    this.sky.update(l, altitude, time);
    if (moodKey !== this.envKey) {
      this.envKey = moodKey;
      this.envSky.update(l, 0, 0, false);
      const old = this.envTarget;
      this.envTarget = pmrem.fromScene(this.envScene, 0.02, 0.1, 10, { size: 128 });
      old?.dispose();
      this.scene.environment = this.envTarget.texture;
    }
    this.scene.environmentIntensity = l.fill * 1.1;
    this.sun.color.copy(l.sunColor); this.sun.intensity = l.sunPower;
    this.fog.color.copy(l.haze);
    // the higher the camera, the less air it looks through
    const thin = 1 + altitude / 1500;
    this.fog.near = 120 + altitude * 0.6; this.fog.far = (15000 * thin) / l.hazeAmount;
    // shadows belong to the nearest place, and are drawn again only when the place or the sun changes
    let best = this.spots[0]!, bd = Infinity;
    for (const s of this.spots) { const d = Math.hypot(s.x - focus.x, s.z - focus.z) - s.r; if (d < bd) { bd = d; best = s; } }
    const key = `${best.x}|${moodKey}`;
    const y = this.ground.height(best.x, best.z);
    this.sun.target.position.set(best.x, y, best.z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(l.sunDir, best.r * 6);
    if (key !== this.shadeKey) {
      this.shadeKey = key;
      const c = this.sun.shadow.camera, R = best.r;
      Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: R, far: R * 12 });
      c.updateProjectionMatrix();
      this.sun.shadow.normalBias = (R / this.q.shadow) * 3.2;
      this.sun.shadow.needsUpdate = true;
      r.shadowMap.needsUpdate = true;
    }
  }
}

export class World {
  camera = new THREE.PerspectiveCamera(38, 1, 1, 1e6);
  light = new Light();
  ready = { globe: false, uz: false, kr: false };
  /** Point the camera looks at now, in the local map. */
  focus = new THREE.Vector3();
  land: Land = 'uz';
  altitude = 0;
  private r: THREE.WebGLRenderer;
  private post: Post;
  private noise: THREE.Texture;
  private pmrem: THREE.PMREMGenerator;
  private globe?: Globe;
  private c!: Record<Land, Country>;
  private assets!: Assets;
  private region!: Record<Land, THREE.Texture>;
  private w = 1; private h = 1; private dpr = 0;
  private skies!: Skies;
  private groundView = new THREE.PerspectiveCamera();
  private warm = new THREE.PerspectiveCamera(40, 0.5, 1, 420000);

  constructor(canvas: HTMLCanvasElement, public q: Quality) {
    installHaze();
    if (!q.fine) { limit.px = 1024; limit.small = true; }
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', depth: false, stencil: false });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; // the last pass does the tones
    this.r.toneMapping = THREE.NoToneMapping;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r.shadowMap.autoUpdate = false;
    this.r.info.autoReset = false;
    this.post = new Post(this.r, q.samples, q.bloom);
    this.noise = noiseTexture();
    this.pmrem = new THREE.PMREMGenerator(this.r);
  }
  get info() { return this.r.info.render; }
  get renderer() { return this.r; }

  size(w: number, h: number, dpr = this.q.dpr) {
    // a phone's address bar comes and goes while scrolling: the picture keeps its size, so leave it alone
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.dpr = dpr;
    this.w = w; this.h = h;
    this.r.setPixelRatio(dpr);
    this.r.setSize(w, h, false);
    this.post.size(Math.round(w * dpr), Math.round(h * dpr));
  }

  async loadGlobe() {
    const sky = (n: string) => image(`sky_${n}.webp`).then((t) => { t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; });
    const phone = limit.px;
    limit.px = 4096;
    const [sunrise, noon, sunset, dusk] = await Promise.all([sky('sunrise'), sky('day'), sky('sunset'), sky('dusk')]);
    limit.px = phone;
    const skies = { sunrise, day: noon, sunset, dusk };
    this.skies = skies;
    this.c = { uz: new Country('uz', this.noise, this.q, skies), kr: new Country('kr', this.noise, this.q, skies) };
    this.assets = await loadAssets(this.q.fine);
    const [day, night, data, uz, kr, uzWide, krWide] = await Promise.all([image('earth_day.webp', { aniso: 8 }), image('earth_night.webp'), image('earth_data.webp', { color: false }), image('uz_region.webp', { aniso: 8 }), image('kr_region.webp', { aniso: 8 }), image('uz_wide.webp', { aniso: 8 }), image('kr_wide.webp', { aniso: 8 })]);
    this.region = { uz, kr };
    this.globe = new Globe({ day, night, data, uz, kr, uzWide, krWide }, this.noise);
    this.ready.globe = true;
  }
  async loadLand(land: Land, places: Place[]) {
    await this.c[land].load(this.r, this.region[land], this.assets, places);
    if (!this.q.fine) {
      const pose = path.at(land === 'uz' ? 2.7 : 15.1), cam = this.warm, c = this.c[land];
      aimLocal(cam, land, pose, 0, c.ground.height); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const [x, z] = toXZ(land, pose.lon, pose.lat);
      this.light.mix(MOODS.morning!, MOODS.morning!, 0);
      c.prepare(this.r, this.pmrem, this.light, 'morning', cam, new THREE.Vector3(x, 0, z), 200, 0);
      await c.settle(this.r, cam);
    }
    this.ready[land] = true;
  }
  /** What a country will ask for, to have it at hand early. */
  files(land: Land) {
    const pics = LEVELS[land].flatMap((l, i) => [...(i ? [`${l.id}.webp`] : []), ...(l.details ?? []).flatMap((d) => [`${d.id}.webp`, `${d.id}_m.webp`])]);
    return [...pics.map((p) => file(`m/${p}`)), ...LEVELS[land].map((l) => file(`${l.id}.h.gz`)), ...TOWNS[land].flatMap((t) => ['b', 't', 'p', 'r'].map((k) => file(`${t.id}.${k}.gz`)))];
  }
  /** Phones hold one country at a time. */
  leave(land: Land) {
    if (!this.ready[land]) return;
    this.ready[land] = false;
    this.c[land].dispose(this.r);
    this.c[land] = new Country(land, this.noise, this.q, this.skies);
  }

  heightAt(land: Land, x: number, z: number) { return this.c[land].ground.height(x, z); }

  /** Draws one moment. `spin` is what the visitor added by dragging, in degrees. */
  draw(path: Path, t: number, land: Land, time: number, spin: { az: number; el: number }, dim = 0) {
    const pose = path.at(t), [i, j, u] = path.span(t);
    this.light.mix(MOODS[path.keys[i]!.mood]!, MOODS[path.keys[j]!.mood]!, u);
    const step = path.keys[i]!.mood === path.keys[j]!.mood ? '' : Math.round(u * 10);
    this.shoot(pose, land, time, spin, dim, step === 0 || step === '' ? path.keys[i]!.mood : step === 10 ? path.keys[j]!.mood : `${path.keys[i]!.mood}-${path.keys[j]!.mood}-${step}`);
  }

  shoot(pose: Pose, land: Land, time: number, spin: { az: number; el: number }, dim: number, moodKey: string) {
    const cam = this.camera, aspect = this.w / this.h, narrow = THREE.MathUtils.clamp((1.35 - aspect) / 0.75, 0, 1);
    const p = { ...pose, az: pose.az + spin.az, el: THREE.MathUtils.clamp(pose.el + spin.el, 3, 89.4), dist: pose.dist * (1 + 0.28 * narrow) };
    cam.fov = pose.fov * (1 + 0.32 * narrow); cam.aspect = aspect;
    const ox = pose.ox * (1 - narrow), oy = pose.oy * (1 - narrow) + 0.16 * narrow;
    cam.setViewOffset(this.w, this.h, (-ox * this.w) / 2, (oy * this.h) / 2, this.w, this.h);
    this.land = land;
    const c = this.c[land], far = Math.log(p.dist), space = this.ready[land] ? THREE.MathUtils.smoothstep(far, Math.log(105000), Math.log(215000)) : 1;
    this.r.info.reset();
    if (space < 1) {
      const [x, z] = toXZ(land, p.lon, p.lat), g = c.ground.height(x, z);
      aimLocal(cam, land, p, g, c.ground.height);
      const above = cam.position.y - c.ground.height(cam.position.x, cam.position.z);
      this.altitude = above;
      cam.near = THREE.MathUtils.clamp(Math.min(p.dist * 0.08, above * 0.3), 0.6, 4000); cam.far = 420000 + above * 2;
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      this.focus.set(x, g + p.h, z);
      c.prepare(this.r, this.pmrem, this.light, moodKey, cam, this.focus, above, time);
      this.groundView.copy(cam);
      this.r.setRenderTarget(this.post.a); this.r.clear(); this.r.render(c.scene, cam);
    }
    if (space > 0 && this.globe) {
      const only = space >= 1, to = only ? this.post.a : this.post.b;
      aimGlobe(cam, p);
      const alt = cam.position.length() - 1;
      if (only) this.altitude = alt * 6371000;
      cam.near = Math.max(alt * 0.3, 1e-4); cam.far = 80; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      this.globe.update(this.light, p.lon, p.lat, time, THREE.MathUtils.smoothstep(far, Math.log(500000), Math.log(2600000)));
      this.r.setRenderTarget(to); this.r.clear(); this.r.render(this.globe.scene, cam);
    }
    this.post.finish(space > 0 && space < 1 ? space : 0, this.light.exposure, 0.6 + 0.5 * this.light.night, time, dim, space < 1 ? this.groundView : undefined);
  }

  dispose() { this.r.dispose(); }
}
