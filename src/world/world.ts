/** Puts it all together: loads each country when it is needed and draws one frame of its map. */
import * as THREE from 'three';
import { LEVELS, TOWNS, file, toXZ, type Land } from './atlas';
import { breathe, footprints, heights, image, limit, roadLines, streetThings, treeSpots, progress } from './load';
import { Ground, type LevelData, type Pad } from './ground';
import { City } from './city';
import { Roads } from './roads';
import { Grove, plant } from './trees';
import { loadAssets, type Assets } from './assets';
import { furnish } from './streets';
import { flock, infill } from './infill';
import { Fall, type Weather } from './weather';
import { AIR, EDGE, Sky, installHaze, noiseTexture, type Skies, NIGHT } from './sky';
import { Post } from './post';
import { Light, MOODS } from './moods';
import { aimLocal, type Pose } from './rig';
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
  /** How far round it the space between the mapped things is filled in, in metres (see infill.ts). */
  fill?: number;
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
  /** Where the sun stands, for the walls that shade their own windows. */
  private grove?: Grove;
  private sunW = { value: new THREE.Vector3(0, 1, 0) };
  spots: { x: number; z: number; r: number }[] = [];
  private ticks: ((time: number, focus: THREE.Vector3, eye?: THREE.Vector3) => void)[] = [];
  /** Pieces that belong to one town: not drawn from the next one, 100 km away. */
  private local: { o: THREE.Object3D; x: number; z: number }[] = [];
  private envSky: Sky;
  private envScene = new THREE.Scene();
  private envTarget?: THREE.WebGLRenderTarget;
  private envKey = '';
  /** Glows and smoke draw themselves and know nothing of the edge: they stay out until the map is whole. */
  private loose?: THREE.Object3D[];
  private shadeKey = '';
  /** Someone walking here: shadows gather round them and get sharp. */
  walker: { x: number; z: number; r: number } | null = null;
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
    // where the detailed maps have water, for what may not stand in it
    const pools = data.flatMap((d) => d.details.map((x) => {
      const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(x.mask.image as CanvasImageSource, 0, 0, n, n);
      return { r: x.rect, n, px: g.getImageData(0, 0, n, n).data };
    }));
    const wet = (x: number, z: number) => pools.some(({ r, n, px }) => x > r[0] && x < r[1] && z > r[2] && z < r[3] && px[((((z - r[2]) / (r[3] - r[2])) * n) | 0) * n * 4 + ((((x - r[0]) / (r[1] - r[0])) * n) | 0) * 4]! > 60);
    this.maps = data.flatMap((d, i) => [...(i ? [d.map] : []), ...d.details.flatMap((x) => [x.map, x.mask])]);
    this.common = new Set([region, this.noise, ...Object.values(assets) as THREE.Texture[], ...Object.values(this.skies) as THREE.Texture[]]);
    await breathe();
    const at = places.map((p) => ({ p, x: p.at[0], z: p.at[1] }));
    const pads: Pad[] = at.filter((a) => a.p.pad).map((a) => ({ x: a.x, z: a.z, ...a.p.pad! }));
    this.ground = new Ground(data, this.noise, assets.ground, pads, q.step, land === 'kr' ? 0.4 : 0.3);
    this.ground.shared.uNight = this.night;
    this.scene.add(this.ground.group);
    this.spots = at.filter((a) => a.p.focus !== false).map((a) => ({ x: a.x, z: a.z, r: a.p.shade }));
    await breathe();
    const clear = at.filter((a) => a.p.clear), kept = (x: number, z: number, tree: boolean) => clear.every((c) => c.p.clear!(x - c.x, z - c.z, tree));
    const city = new City(land, assets, { uNight: this.night, uNoise: { value: this.noise }, uSunW: this.sunW }, q.fine);
    const roads = new Roads(land, assets, this.ground.shared, q.fine);
    const grove = this.grove = new Grove(assets, q.fine, !!q.lite); this.scene.add(grove.group);
    const grow: PlaceContext['plant'] = (list, season, size, bush) => {
      const rect = [list[0]! - 2000, list[0]! + 2000, list[1]! - 2000, list[1]! + 2000] as const, ox = list[0]!, oz = list[1]!;
      return plant(season, assets, Int16Array.from(list, (v, i) => (v - (i % 2 ? oz : ox)) * 4), rect, list.length, this.ground.height, size, '#ffffff', () => false, grove, bush);
    };
    const ways: number[] = []; // x0, z0, x1, z1, half the width: every wider street near a place
    for (const t of TOWNS[land]) {
      const [fp, spots, things, lines] = await Promise.all([footprints(t.id), treeSpots(t.id), streetThings(t.id), roadLines(t.id)]);
      await breathe();
      { const cx = (t.rect[0] + t.rect[1]) / 2, cz = (t.rect[2] + t.rect[3]) / 2; let p = 0;
        for (let r = 0; r < lines.count; r++) { const n = lines.points[r]!, half = lines.width[r]! / 8;
          if (half > 2.9) for (let i = p; i < p + n - 1; i++) { const [a, b, c, d] = [0, 1, 2, 3].map((o) => lines.xy[i * 2 + o]! / 4 + (o % 2 ? cz : cx)) as [number, number, number, number]; if (at.some((o) => Math.hypot(a - o.x, b - o.z) < 520)) ways.push(a, b, c, d, half); }
          p += n; } }
      const near = (x: number, z: number) => at.some((a) => Math.hypot(x - a.x, z - a.z) < 1500);
      const look = (x: number, z: number) => { const d = Math.min(...at.filter((a) => a.p.focus !== false).map((a) => Math.hypot(x - a.x, z - a.z))); return q.lite ? 0 : q.fine ? (d < 620 ? 2 : d < 1100 ? 1 : 0) : d < 230 ? 2 : d < 420 ? 1 : 0; };
      roads.add(lines, t.rect, this.ground.surface, (x, z) => kept(x, z, false), near, t.id === 'seo' ? 4 : 3);
      await breathe();
      city.add(fp, t.rect, this.ground.height, (x, z, h) => kept(x, z, false) && (q.fine || h > 14 || near(x, z)), look, t.id === 'seo' ? 5 : 3);
      if (!q.fine) { // fewer trees on phones: the ones round the places come first
        const cx = (t.rect[0] + t.rect[1]) / 2, cz = (t.rect[2] + t.rect[3]) / 2, here: number[] = [], far: number[] = [];
        for (let i = 0; i < spots.length; i += 2) { const x = spots[i]! / 4 + cx, z = spots[i + 1]! / 4 + cz; (at.some((a) => Math.hypot(x - a.x, z - a.z) < 460) ? here : far).push(spots[i]!, spots[i + 1]!); }
        spots.set(here); spots.set(far, here.length);
      }
      const trees = plant(t.id === 'mah' || t.id === 'bek' ? 'winter' : land, assets, spots, t.rect, Math.round((spots.length / 2) * q.trees), this.ground.height, land === 'uz' ? [7, 14] : [8, 15], '#ffffff', (x, z) => !kept(x, z, true), grove);
      const street = furnish(land, things, t.rect, this.ground.height, this.night, q.fine ? 3000 : 900, (x, z) => !kept(x, z, false), (x, z) => at.some((a) => Math.hypot(x - a.x, z - a.z) < (q.fine ? 520 : 260)));
      this.scene.add(trees, street.group); this.ticks.push(street.tick);
      for (const a of at) {
        if (!a.p.fill || q.lite || a.x < t.rect[0] || a.x > t.rect[1] || a.z < t.rect[2] || a.z > t.rect[3]) continue;
        await breathe();
        const more = infill({ land, at: [a.x, a.z], reach: q.fine ? a.p.fill : Math.min(a.p.fill, 230), twigs: assets.sprigs, noise: this.noise, fine: q.fine, winter: t.id === 'mah' || t.id === 'bek', night: this.night, height: this.ground.height, keep: (x, z) => kept(x, z, false) && kept(x, z, true) && !wet(x, z), plant: grow }, fp, lines, t.rect);
        this.scene.add(more.group); this.ticks.push(more.tick);
        const birds = flock([a.x, a.z], this.ground.height(a.x, a.z), q.fine ? 34 : 16); more.group.add(birds.mesh); this.ticks.push(birds.tick);
      }
      await breathe();
    }
    roads.traffic(q.fine ? 420 : 150);
    this.ticks.push(roads.tick);
    this.scene.add(city.group, roads.group);
    for (const g of this.scene.children) for (const o of g.children) if ((o as THREE.Mesh).isMesh && o.frustumCulled && Math.hypot(o.position.x, o.position.z) > 1) this.local.push({ o, x: o.position.x, z: o.position.z });
    const ctx: PlaceContext = { wall: city.wall, height: this.ground.height, surface: this.ground.surface, night: this.night, noise: this.noise, ground: assets.ground, fine: q.fine, renderer,
      townCentre: (id) => { const r = TOWNS[land].find((t) => t.id === id)!.rect; return [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2]; },
      plant: grow,
      lane: (x, z) => {
        let best = 1e9, out: ReturnType<PlaceContext['lane']>;
        for (let i = 0; i < ways.length; i += 5) {
          const a = ways[i]!, b = ways[i + 1]!, ux = ways[i + 2]! - a, uz = ways[i + 3]! - b, l = Math.hypot(ux, uz); if (l < 14) continue;
          const dx = ux / l, dz = uz / l, u = Math.min(l - 7, Math.max(7, (x - a) * dx + (z - b) * dz)), px = a + dx * u, pz = b + dz * u, far = Math.hypot(x - px, z - pz);
          if (far < best) { best = far; const side = (x - px) * -dz + (z - pz) * dx < 0 ? -1 : 1, off = Math.max(1.6, ways[i + 4]! - 2); out = { x: px - dz * off * side, z: pz + dx * off * side, dx: dx * side, dz: dz * side }; }
        }
        return out;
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
    grove.ready();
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
    // some phones never say a shader is ready: after a while, draw anyway and let the first frame wait for it
    await Promise.race([r.compileAsync(this.scene, cam).catch(() => {}), new Promise((ok) => setTimeout(ok, 8000))]);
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
  prepare(r: THREE.WebGLRenderer, pmrem: THREE.PMREMGenerator, l: Light, moodKey: string, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, altitude: number, time: number, show = 1) {
    this.night.value = l.night; this.sunW.value.copy(l.sunDir);
    if (!this.loose) { this.loose = []; this.scene.traverse((o) => { if (((o as THREE.Mesh).material as THREE.Material | undefined)?.type === 'ShaderMaterial' && o !== this.sky.mesh) this.loose!.push(o); }); }
    for (const o of this.loose) o.visible = EDGE.z === 0;
    this.ground.shared.uTime.value = time;
    AIR.x = time; AIR.y = 0.42 * Math.max(0, 1 - l.night * 4) * (1 - l.cover);
    for (const { o, x, z } of this.local) o.visible = Math.hypot(x - focus.x, z - focus.z) < 45_000 + altitude * 4;
    for (const f of this.ticks) f(time, focus, cam.position);
    this.grove?.update(cam, l.sunDir);
    this.sky.mesh.position.copy(cam.position);
    this.sky.update(l, altitude, time, true, show);
    if (moodKey !== this.envKey) {
      this.envKey = moodKey;
      this.envSky.update(l, 0, 0, false);
      const old = this.envTarget;
      this.envTarget = pmrem.fromScene(this.envScene, 0.02, 0.1, 10, { size: 128 });
      old?.dispose();
      this.scene.environment = this.envTarget.texture;
    }
    this.scene.environmentIntensity = l.fill * 1.25;
    NIGHT.x = l.night;
    this.sun.color.copy(l.sunColor); this.sun.intensity = l.sunPower;
    this.fog.color.copy(l.haze).multiplyScalar(show);
    // the higher the camera, the less air it looks through
    const thin = 1 + altitude / 1500;
    this.fog.near = 120 + altitude * 0.6; this.fog.far = (15000 * thin) / l.hazeAmount;
    // shadows belong to the nearest place, and are drawn again only when the place or the sun changes
    let best = this.spots[0]!, bd = Infinity;
    for (const s of this.spots) { const d = Math.hypot(s.x - focus.x, s.z - focus.z) - s.r; if (d < bd) { bd = d; best = s; } }
    if (this.walker) { const g = this.walker.r * 0.4; best = { x: Math.round(this.walker.x / g) * g, z: Math.round(this.walker.z / g) * g, r: this.walker.r }; }
    const key = `${best.x}|${best.z}|${best.r}|${moodKey}`;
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
  ready = { uz: false, kr: false };
  /** Point the camera looks at now, in the local map. */
  focus = new THREE.Vector3();
  land: Land = 'uz';
  altitude = 0;
  /** How much of the sky and the haze is there, 0 to 1. */
  show = 1;
  private r: THREE.WebGLRenderer;
  private post: Post;
  /** The weather now; the page changes it, every frame shows it. */
  weather: Weather = { snow: 0, rain: 0, white: 0, wet: 0 };
  private fall: Fall;
  private noise: THREE.Texture;
  private pmrem: THREE.PMREMGenerator;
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
    this.fall = new Fall(q.fine);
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

  /** Skies, surfaces and the wide picture of one country: all that a map needs before its towns. */
  async loadBase(land: Land) {
    if (!this.skies) {
      const sky = (n: string) => image(`sky_${n}.webp`).then((t) => { t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; });
      const phone = limit.px;
      limit.px = 4096;
      const [sunrise, day, sunset, dusk] = await Promise.all([sky('sunrise'), sky('day'), sky('sunset'), sky('dusk')]);
      limit.px = phone;
      this.skies = { sunrise, day, sunset, dusk };
      this.assets = await loadAssets(this.q.fine);
      this.c = { uz: new Country('uz', this.noise, this.q, this.skies), kr: new Country('kr', this.noise, this.q, this.skies) };
    }
    this.region ??= {} as Record<Land, THREE.Texture>;
    this.region[land] ??= await image(`${land}_region.webp`, { aniso: 8 });
  }
  async loadLand(land: Land, places: Place[]) {
    await this.c[land].load(this.r, this.region[land], this.assets, places);
    progress.step(0.9, 'Raising the buildings');
    await breathe();
    if (!this.q.fine) {
      const [lon, lat] = land === 'uz' ? [69.186, 40.21751] : [127.0458, 37.2825], pose: Pose = { lon, lat, h: 4, dist: 300, az: 148, el: 21, ox: 0, oy: 0, fov: 38 }, cam = this.warm, c = this.c[land];
      aimLocal(cam, land, pose, 0, c.ground.height); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const [x, z] = toXZ(land, pose.lon, pose.lat);
      this.light.mix(MOODS.morning!, MOODS.morning!, 0);
      c.prepare(this.r, this.pmrem, this.light, 'morning', cam, new THREE.Vector3(x, 0, z), 200, 0);
      progress.step(0.95, 'Almost there');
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

  /** Cuts the land to a circle round x, z; 0 gives the whole map back. */
  edge(x: number, z: number, r: number, soft = 0.5) { EDGE.x = x; EDGE.y = z; EDGE.z = r; EDGE.w = soft; }
  heightAt(land: Land, x: number, z: number) { return this.c[land].ground.height(x, z); }

  /** Draws one frame. `spin` is what the visitor added by dragging, in degrees. */
  shoot(pose: Pose, land: Land, time: number, spin: { az: number; el: number }, dim: number, moodKey: string) {
    const cam = this.camera, aspect = this.w / this.h, narrow = THREE.MathUtils.clamp((1.35 - aspect) / 0.75, 0, 1);
    const p = { ...pose, az: pose.az + spin.az, el: THREE.MathUtils.clamp(pose.el + spin.el, 3, 89.4), dist: pose.dist * (1 + 0.28 * narrow) };
    if (pose.free) p.dist = pose.dist;
    cam.fov = pose.free ? pose.fov : pose.fov * (1 + 0.32 * narrow); cam.aspect = aspect;
    const ox = pose.free ? pose.ox : pose.ox * (1 - narrow), oy = pose.free ? pose.oy : pose.oy * (1 - narrow) + 0.16 * narrow;
    cam.setViewOffset(this.w, this.h, (-ox * this.w) / 2, (oy * this.h) / 2, this.w, this.h);
    this.land = land;
    const c = this.c[land], [x, z] = toXZ(land, p.lon, p.lat), g = c.ground.height(x, z);
    this.r.info.reset();
    aimLocal(cam, land, p, g, c.ground.height);
    this.draw(land, moodKey, time, dim, p.dist, g + p.h, x, z);
  }
  private draw(land: Land, moodKey: string, time: number, dim: number, dist: number, y: number, x: number, z: number) {
    const cam = this.camera, c = this.c[land], above = cam.position.y - c.ground.height(cam.position.x, cam.position.z);
    this.altitude = above;
    cam.near = THREE.MathUtils.clamp(Math.min(dist * 0.08, above * 0.3), above < 4 ? 0.2 : 0.6, 4000); cam.far = above < 4 ? 60000 : 420000 + above * 2;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.focus.set(x, y, z);
    AIR.z = this.weather.white; AIR.w = this.weather.wet; this.light.weather(this.weather.snow, this.weather.rain);
    if (this.fall.group.parent !== c.scene) c.scene.add(this.fall.group);
    this.fall.update(this.weather, cam, dist, time, this.light);
    c.prepare(this.r, this.pmrem, this.light, moodKey, cam, this.focus, above, time, this.show);
    this.groundView.copy(cam);
    this.r.setRenderTarget(this.post.a); this.r.clear(); this.r.render(c.scene, cam);
    this.post.finish(0, this.light.exposure, 0.6 + 0.5 * this.light.night, time, dim, this.groundView, this.weather.wet);
  }

  /** Someone walking: a sharp shadow map round them, or none. */
  walker(land: Land, at: { x: number; z: number; r: number } | null) { this.c[land].walker = at; }

  /** Looks out from a point, for walking. Angles in degrees: 0 faces north, 90 east. */
  stand(land: Land, x: number, y: number, z: number, way: number, up: number, fov: number, time: number, moodKey: string) {
    const cam = this.camera, a = THREE.MathUtils.degToRad(way), e = THREE.MathUtils.degToRad(up);
    cam.fov = fov; cam.aspect = this.w / this.h; cam.clearViewOffset(); this.land = land; this.r.info.reset();
    cam.position.set(x, y, z); cam.up.set(0, 1, 0); cam.lookAt(x + Math.sin(a) * Math.cos(e), y + Math.sin(e), z - Math.cos(a) * Math.cos(e));
    this.draw(land, moodKey, time, 0, 20, y, x, z);
  }

  /** Looks from one point at another, leaning over by `roll`, for flying. `dist` says how close the nearest thing is. */
  look(land: Land, eye: THREE.Vector3, at: THREE.Vector3, roll: number, fov: number, dist: number, time: number, moodKey: string) {
    const cam = this.camera; cam.fov = fov; cam.aspect = this.w / this.h; cam.clearViewOffset(); this.land = land; this.r.info.reset();
    cam.position.copy(eye); cam.position.y = Math.max(eye.y, this.heightAt(land, eye.x, eye.z) + 1.2); cam.up.set(0, 1, 0); cam.lookAt(at); cam.rotateZ(roll);
    this.draw(land, moodKey, time, 0, dist, at.y, at.x, at.z);
  }
  /** A country's scene, for things that are only sometimes in it. */
  stage(land: Land) { return this.c[land].scene; }

  /**
   * What stands on the ground round x, z, seen from straight above: how high the top of things is over the ground, in metres, on a square grid.
   * Plants, people and wires are left out: nobody bumps into those here.
   */
  tops(land: Land, x: number, z: number, reach: number, n: number) {
    const c = this.c[land], base = c.ground.height(x, z), out: THREE.Object3D[] = [], hide = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; out.push(o); } };
    c.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (o.userData['soft'] || (o as THREE.LineSegments).isLine || (o as THREE.Points).isPoints || (m && (m.type === 'ShaderMaterial' || m.transparent))) hide(o); });
    hide(c.ground.group);
    const cam = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 1, 900); cam.position.set(x, base + 600, z); cam.up.set(0, 0, -1); cam.lookAt(x, base, z); cam.updateMatrixWorld();
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { b: { value: base } },
      vertexShader: 'uniform float b; varying float v; void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\np = modelMatrix * p; v = p.y - b; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: 'varying float v; void main(){ float k = clamp((v + 100.0) / 512.0, 0.002, 0.999) * 255.0; gl_FragColor = vec4(floor(k) / 255.0, fract(k), 0.0, 1.0); }' });
    const target = new THREE.WebGLRenderTarget(n, n), px = new Uint8Array(n * n * 4), old = new THREE.Color(), alpha = this.r.getClearAlpha(); this.r.getClearColor(old);
    c.scene.overrideMaterial = mat; this.r.setClearColor(0, 0); this.r.setRenderTarget(target); this.r.clear();
    const env = c.scene.background; c.scene.background = null; this.r.render(c.scene, cam); c.scene.background = env;
    this.r.readRenderTargetPixels(target, 0, 0, n, n, px); c.scene.overrideMaterial = null; this.r.setClearColor(old, alpha); this.r.setRenderTarget(null); target.dispose(); mat.dispose();
    for (const o of out) o.visible = true;
    // rows run from south to north; 0 is bare ground
    const top = new Float32Array(n * n); for (let i = 0; i < n * n; i++) top[i] = px[i * 4 + 3] ? base - 100 + ((px[i * 4]! + px[i * 4 + 1]! / 255) / 255) * 512 : -1e6;
    return top;
  }

  dispose() { this.r.dispose(); }
}
