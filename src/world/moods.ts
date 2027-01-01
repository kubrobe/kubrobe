/** Light through the day: Bekobod wakes up, Seoul stays lit. Colours are linear-light values. */
import * as THREE from 'three';

export interface Mood {
  /** Where the sun (or moon) stands: compass bearing and height, degrees. */
  sun: [az: number, el: number];
  sunColor: string; sunPower: number;
  top: string; horizon: string; glow: string; glowPower: number;
  /** Light from the sky as a whole. */
  fill: number;
  haze: string; hazeAmount: number;
  exposure: number;
  /** 0 by day, 1 when windows and street lamps are on. */
  night: number;
  /** The sky photograph, and how brightly it is shown. */
  sky: SkyName; gain: number;
}
export type SkyName = 'sunrise' | 'day' | 'sunset' | 'dusk';

export const MOODS: Record<string, Mood> = {
  space: { sun: [96, 30], sunColor: '#ffeeda', sunPower: 5.6, top: '#2a62ad', horizon: '#a9c6e6', glow: '#ffd9a0', glowPower: 0.4, fill: 0.65, haze: '#8ea6c6', hazeAmount: 0.7, exposure: 1.3, night: 0, sky: 'day', gain: 0.9 },
  sunrise: { sun: [98, 10], sunColor: '#ffc48c', sunPower: 9.5, top: '#243f6c', horizon: '#d0a48c', glow: '#ff8a3a', glowPower: 1.5, fill: 1.35, haze: '#958a92', hazeAmount: 1.25, exposure: 1.4, night: 0.1, sky: 'sunrise', gain: 0.9 },
  morning: { sun: [112, 32], sunColor: '#ffe4c4', sunPower: 7.4, top: '#2f66ae', horizon: '#d9d3d2', glow: '#ffc27a', glowPower: 1.0, fill: 1.9, haze: '#b9c0cc', hazeAmount: 0.95, exposure: 1.3, night: 0, sky: 'sunrise', gain: 1.05 },
  day: { sun: [142, 45], sunColor: '#fff0dc', sunPower: 7.8, top: '#2563b4', horizon: '#bcd6ef', glow: '#ffe8c4', glowPower: 0.6, fill: 1.75, haze: '#aec2da', hazeAmount: 0.72, exposure: 1.3, night: 0, sky: 'day', gain: 1.05 },
  afternoon: { sun: [232, 38], sunColor: '#ffe8ca', sunPower: 7.8, top: '#2a66b2', horizon: '#c6d6e6', glow: '#ffdfae', glowPower: 0.8, fill: 1.75, haze: '#b4c2d2', hazeAmount: 0.76, exposure: 1.3, night: 0, sky: 'day', gain: 1.05 },
  sunset: { sun: [268, 19], sunColor: '#ffd2ae', sunPower: 8.6, top: '#2b3f72', horizon: '#dca286', glow: '#ff7a3c', glowPower: 1.4, fill: 2.1, haze: '#a39aa8', hazeAmount: 1.05, exposure: 1.42, night: 0.26, sky: 'sunset', gain: 0.95 },
  dusk: { sun: [285, 5], sunColor: '#ff9468', sunPower: 3.4, top: '#1b3060', horizon: '#b5786e', glow: '#ff6e34', glowPower: 1.6, fill: 2.3, haze: '#5d6480', hazeAmount: 1.3, exposure: 1.6, night: 0.85, sky: 'dusk', gain: 0.9 },
  night: { sun: [205, 36], sunColor: '#8aa2e8', sunPower: 2.6, top: '#07112e', horizon: '#2a3560', glow: '#5a4458', glowPower: 0.35, fill: 3.0, haze: '#1d2444', hazeAmount: 1.1, exposure: 1.55, night: 1, sky: 'dusk', gain: 0.16 },
};

/** The day as a clock: which light belongs to which hour. */
const DAY = [[0, 'night'], [4.6, 'night'], [6.6, 'sunrise'], [9, 'morning'], [12.5, 'day'], [15.5, 'afternoon'], [17.6, 'sunset'], [18.8, 'dusk'], [20.4, 'night'], [24, 'night']] as const;
export const hourOf = (mood: string) => DAY.find((d) => d[1] === mood)?.[0] ?? 12.5;

/** Two moods mixed, ready for the shaders. One shared object, updated in place. */
export class Light {
  sunDir = new THREE.Vector3(0, 1, 0);
  sunColor = new THREE.Color(); top = new THREE.Color(); horizon = new THREE.Color(); glow = new THREE.Color(); haze = new THREE.Color();
  skyA: SkyName = 'day'; skyB: SkyName = 'day'; skyMix = 0; gain = 1;
  /** How closed the sky is, 0 to 1. */
  cover = 0;
  sunPower = 1; glowPower = 1; fill = 1; hazeAmount = 1; exposure = 1; night = 0;
  private tmp = new THREE.Color();
  mix(a: Mood, b: Mood, u: number) {
    const k = u * u * (3 - 2 * u), n = (x: number, y: number) => x + (y - x) * k;
    const az = (n(a.sun[0], b.sun[0]) * Math.PI) / 180, el = (n(a.sun[1], b.sun[1]) * Math.PI) / 180;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const c = (out: THREE.Color, x: string, y: string) => out.set(x).lerp(this.tmp.set(y), k);
    c(this.sunColor, a.sunColor, b.sunColor); c(this.top, a.top, b.top); c(this.horizon, a.horizon, b.horizon); c(this.glow, a.glow, b.glow); c(this.haze, a.haze, b.haze);
    this.sunPower = n(a.sunPower, b.sunPower); this.glowPower = n(a.glowPower, b.glowPower); this.fill = n(a.fill, b.fill);
    this.hazeAmount = n(a.hazeAmount, b.hazeAmount); this.exposure = n(a.exposure, b.exposure); this.night = n(a.night, b.night);
    this.skyA = a.sky; this.skyB = b.sky; this.skyMix = k; this.gain = n(a.gain, b.gain);
  }
  /** Snow and rain close the sky: no hard sun, everything a little greyer, more air. Call after the hour is set. */
  weather(snow: number, rain: number) {
    const c = this.cover = Math.min(1, Math.max(snow, rain)); if (c <= 0) return;
    const day = 1 - this.night, grey = this.tmp, soft = (o: THREE.Color, r: number, g: number, b: number, k: number) => { const l = (o.r + o.g + o.b) / 3; o.lerp(grey.setRGB(l * r, l * g, l * b), k * c); };
    soft(this.top, 1.5, 1.62, 1.8, 0.85); soft(this.horizon, 0.9, 0.96, 1.06, 0.8); soft(this.haze, 0.95, 1, 1.08, 0.7); soft(this.sunColor, 0.95, 1, 1.06, 0.7);
    this.sunPower *= 1 - 0.8 * c; this.glowPower *= 1 - 0.85 * c; this.fill *= 1 + 0.25 * c * day; this.hazeAmount *= 1 + (snow > rain ? 1.9 : 1.3) * c; this.exposure *= 1 + 0.12 * c * day;
  }
  /** The light at an hour of the day, 0 to 24. */
  hour(h: number) {
    const i = Math.max(0, DAY.findIndex((_, j) => h <= DAY[j + 1]![0])), [t0, m0] = DAY[i]!, [t1, m1] = DAY[i + 1]!, u = (h - t0) / (t1 - t0), a = MOODS[m0]!, b = MOODS[m1]!;
    this.mix(a, b, u);
    if ((m0 === 'night') !== (m1 === 'night')) { // the sun sets before the moon takes over, so the light goes out in between
      const s = (u < 0.5 ? a : b).sun, az = (s[0] * Math.PI) / 180, el = (s[1] * Math.PI) / 180;
      this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      const c = u < 0.5 ? a : b; this.sunColor.set(c.sunColor); this.sunPower = c.sunPower * Math.min(1, Math.abs(1 - 2 * u) * 1.6);
    }
  }
}
