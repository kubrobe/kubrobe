/** Fetching the baked files: images as textures, and the gzip-packed grids and lists. */
import * as THREE from 'three';
import { file, type Rect } from './atlas';

/** Set once at the start: phones get large pictures at a smaller size, to spare their memory. */
export const limit = { px: 4096, small: false };
/** Phones fetch smaller copies (scripts/world/phone.py) instead of shrinking the large ones in memory. */
const picture = (name: string) => file(limit.small ? `m/${name}` : name);
/** One picture is unpacked at a time on phones: several at once can need more memory than a phone gives a page. */
let turn: Promise<unknown> = Promise.resolve();
const queued = <T>(job: () => Promise<T>): Promise<T> => {
  if (!limit.small) return job();
  const mine = turn.then(job, job);
  turn = mine.catch(() => {});
  return mine;
};
/** Called with the bytes of every finished file, and at the steps that follow the files. */
export const progress = { bytes: 0, on: () => {}, step: (_done: number, _says: string) => {} };
/** A phone's connection can stall without ever failing: a file that takes too long is asked for once more. */
async function get(url: string): Promise<Response> {
  const once = async (signal?: AbortSignal) => { const r = await fetch(url, signal ? { signal } : {}); return new Response(await r.blob(), { status: r.status }); };
  try { return await once(AbortSignal.timeout(30_000)); } catch { return once(); }
}
const count = (n: number) => { progress.bytes += n; progress.on(); };

export const image = (name: string, opts: { color?: boolean; aniso?: number } = {}) => queued(() => fetchImage(name, opts));
async function fetchImage(name: string, { color = true, aniso = 4 }: { color?: boolean; aniso?: number }): Promise<THREE.Texture> {
  const res = await get(picture(name));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const blob = await res.blob();
  count(blob.size);
  // decoded off the main thread, straight to the size that is needed
  const opt: ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  let bmp = await createImageBitmap(blob, opt);
  const big = Math.max(bmp.width, bmp.height);
  if (big > limit.px) {
    const k = limit.px / big, w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    bmp.close();
    bmp = await createImageBitmap(blob, { ...opt, resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' });
  }
  const t = new THREE.Texture(bmp);
  t.needsUpdate = true;
  // the picture lives on the graphics card from here on
  t.onUpdate = () => { bmp.close(); t.onUpdate = null; };
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

type StackOptions = { color?: boolean; alpha?: string };
/** Square pictures stacked in one tall file become the layers of one texture. `alpha` names a second, grey file for the fourth channel. */
export const pictureStack = (name: string, layers: number, size: number, opts: StackOptions = {}) => queued(() => fetchStack(name, layers, size, opts));
async function fetchStack(name: string, layers: number, size: number, { color = true, alpha = '' }: StackOptions): Promise<THREE.DataArrayTexture> {
  const read = async (file_: string) => {
    const res = await get(picture(file_));
    if (!res.ok) throw new Error(`${file_}: ${res.status}`);
    const blob = await res.blob();
    count(blob.size);
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', resizeWidth: size, resizeHeight: size * layers, resizeQuality: 'medium' });
    const c = document.createElement('canvas');
    c.width = size; c.height = size * layers;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(bmp, 0, 0);
    bmp.close();
    return new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
  };
  const data = await read(name);
  if (alpha) { const a = await read(alpha); for (let i = 0; i < data.length; i += 4) data[i + 3] = a[i]!; }
  const t = new THREE.DataArrayTexture(data, size, size, layers);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

async function unzip(name: string): Promise<ArrayBuffer> {
  const res = await get(file(name));
  if (!res.ok || !res.body) throw new Error(`${name}: ${res.status}`);
  const buf = await res.arrayBuffer();
  count(buf.byteLength);
  const head = new Uint8Array(buf, 0, 2);
  // Some servers unpack .gz on the way; only unpack what is still packed.
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export interface Heights { w: number; h: number; data: Float32Array; rect: Rect; }

export async function heights(id: string, rect: Rect): Promise<Heights> {
  const buf = await unzip(`${id}.h.gz`);
  const v = new DataView(buf);
  const w = v.getUint32(0, true), h = v.getUint32(4, true), lo = v.getFloat32(8, true), hi = v.getFloat32(12, true);
  const n = w * h, b = new Uint8Array(buf, 16), data = new Float32Array(n), k = Math.max(hi - lo, 1) / 65535;
  for (let y = 0, i = 0; y < h; y++) {
    let q = 0;
    for (let x = 0; x < w; x++, i++) {
      q = (q + b[i]! + b[n + i]! * 256) & 65535;
      data[i] = lo + q * k;
    }
  }
  return { w, h, data, rect };
}

export interface Footprints { count: number; height: Uint16Array; xy: Int16Array; n: Uint8Array; kind: Uint8Array; }

export async function footprints(id: string): Promise<Footprints> {
  const buf = await unzip(`${id}.b.gz`);
  const [count, verts] = new Uint32Array(buf, 0, 2) as unknown as [number, number];
  const height = new Uint16Array(buf, 8, count);
  // The points may start on an odd boundary, so copy them out.
  const xy = new Int16Array(buf.slice(8 + count * 2, 8 + count * 2 + verts * 4));
  const at = 8 + count * 2 + verts * 4;
  return { count, height, xy, n: new Uint8Array(buf, at, count), kind: new Uint8Array(buf, at + count, count) };
}

/** Tree positions as x, z pairs in quarter metres from the town's centre, best placed first. */
export const treeSpots = async (id: string) => new Int16Array(await unzip(`${id}.t.gz`));

/** Parked cars and street lamps: x, z in quarter metres from the town's centre, then a heading in 1/256 turns. */
export async function streetThings(id: string): Promise<{ cars: Int16Array; lamps: Int16Array }> {
  const buf = await unzip(`${id}.p.gz`), [nc, nl] = new Uint32Array(buf, 0, 2) as unknown as [number, number];
  return { cars: new Int16Array(buf, 8, nc * 3), lamps: new Int16Array(buf, 8 + nc * 6, nl * 3) };
}

/** Road centre lines, small ones first. */
export interface RoadList { count: number; rank: Uint8Array; width: Uint8Array; points: Uint16Array; xy: Int16Array; near: Uint8Array; }
export async function roadLines(id: string): Promise<RoadList> {
  const buf = await unzip(`${id}.r.gz`), [count, total] = new Uint32Array(buf, 0, 2) as unknown as [number, number];
  const rank = new Uint8Array(count), width = new Uint8Array(count), points = new Uint16Array(count), head = new DataView(buf, 8);
  for (let i = 0; i < count; i++) { rank[i] = head.getUint8(i * 4); width[i] = head.getUint8(i * 4 + 1); points[i] = head.getUint16(i * 4 + 2, true); }
  return { count, rank, width, points, xy: new Int16Array(buf, 8 + count * 4, total * 2), near: new Uint8Array(buf, 8 + count * 4 + total * 4, total) };
}

/** Give the page a chance to breathe between heavy steps. */
export const breathe = () => new Promise<void>((r) => setTimeout(r, 0));
