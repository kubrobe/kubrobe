/**
 * Where everything is. One flat system of metres per country: x east, z south,
 * x = (lon - lon0) * cos(lat) * K, so distances are true at every latitude.
 * The rectangles match the files baked by scripts/world/bake.py; change them there first.
 */
export type Land = 'uz' | 'kr';
/** x0, x1, z0, z1 in metres. */
export type Rect = readonly [number, number, number, number];

export const K = 111319.49;
export const EARTH = 6371000;
export const ORIGIN: Record<Land, readonly [lon: number, lat: number]> = { uz: [69.3, 40.75], kr: [127.05, 37.4] };

export const toXZ = (land: Land, lon: number, lat: number): [number, number] => {
  const [lo, la] = ORIGIN[land];
  return [(lon - lo) * Math.cos((lat * Math.PI) / 180) * K, -(lat - la) * K];
};

const km = (x0: number, x1: number, z0: number, z1: number): Rect => [x0 * 1000, x1 * 1000, z0 * 1000, z1 * 1000];

/** A drawn-in-detail area: roads, trees and water at about two metres a pixel, on top of the satellite image. */
export interface Detail { id: string; rect: Rect; }
/** One terrain level. Finer levels sit inside coarser ones. */
export interface Level { id: string; rect: Rect; details?: Detail[]; }

export const LEVELS: Record<Land, Level[]> = {
  uz: [
    { id: 'uz_region', rect: km(-150, 150, -200, 148) },
    { id: 'uz_strip', rect: km(-33, 37, -83, 77) },
    { id: 'bek', rect: km(-10.1, 3.3, 53.5, 66.7), details: [{ id: 'mah_d', rect: km(-10.0, -7.2, 57.2, 60.0) }, { id: 'bek_d', rect: km(-7.2, 2.1, 55.2, 64.0) }] },
    { id: 'tas', rect: km(-6.6, 8.3, -69.4, -54.1), details: [{ id: 'aut_d', rect: km(1.55, 5.0, -60.3, -57.25) }, { id: 'tas_d', rect: km(-3.45, 0.3, -67.1, -61.05) }] },
  ],
  kr: [
    { id: 'kr_region', rect: km(-100, 143, -133, 133) },
    { id: 'kr_strip', rect: km(-30.6, 30.6, -38.9, 33.3) },
    { id: 'suw', rect: km(-5.2, 4.3, 8.4, 17.7), details: [{ id: 'suw_d', rect: km(-1.94, 1.41, 11.15, 14.9) }] },
    { id: 'seo', rect: km(-12.3, 8.8, -22.2, -6.7), details: [{ id: 'seo_d', rect: km(-8.3, 5.7, -19.4, -10.1) }] },
  ],
};

/** Building lists: file, and the rectangle whose centre their coordinates are measured from. */
export const TOWNS: Record<Land, { id: string; rect: Rect }[]> = {
  uz: [
    { id: 'mah', rect: km(-10.0, -7.2, 57.2, 60.0) },
    { id: 'bek', rect: km(-7.2, 2.1, 55.2, 64.0) },
    { id: 'aut', rect: km(1.55, 5.0, -60.3, -57.25) },
    { id: 'tas', rect: km(-3.45, 0.3, -67.1, -61.05) },
  ],
  kr: [
    { id: 'suw', rect: km(-1.94, 1.41, 11.15, 14.9) },
    { id: 'seo', rect: km(-8.3, 5.7, -19.4, -10.1) },
  ],
};

/** Bump when the files in public/world change, so browsers fetch the new ones. */
const VERSION = 4;
export const file = (name: string) => `/world/${name}?v=${VERSION}`;
