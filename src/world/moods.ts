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
  space: { sun: [96, 30], sunColor: '#ffeeda', sunPower: 5.6, top: '#1d4a88', horizon: '#93afd2', glow: '#ffd9a0', glowPower: 0.4, fill: 0.65, haze: '#8ea6c6', hazeAmount: 0.7, exposure: 1.1, night: 0, sky: 'day', gain: 0.9 },
  sunrise: { sun: [98, 10], sunColor: '#ffc48c', sunPower: 9.5, top: '#243f6c', horizon: '#d0a48c', glow: '#ff8a3a', glowPower: 1.5, fill: 1.0, haze: '#958a92', hazeAmount: 1.25, exposure: 1.08, night: 0.1, sky: 'sunrise', gain: 0.9 },
  morning: { sun: [108, 19], sunColor: '#ffdcb6', sunPower: 6.6, top: '#28518c', horizon: '#c4bfc4', glow: '#ffc27a', glowPower: 1.0, fill: 0.85, haze: '#a3a9b6', hazeAmount: 1.0, exposure: 1.16, night: 0, sky: 'sunrise', gain: 1.0 },
  day: { sun: [128, 28], sunColor: '#ffe0b4', sunPower: 8, top: '#1f4c8a', horizon: '#a8bdd6', glow: '#ffe8c4', glowPower: 0.6, fill: 0.6, haze: '#93a6c0', hazeAmount: 0.85, exposure: 1.14, night: 0, sky: 'day', gain: 0.8 },
  afternoon: { sun: [236, 27], sunColor: '#ffdcae', sunPower: 7.4, top: '#22508e', horizon: '#aebdd0', glow: '#ffdfae', glowPower: 0.8, fill: 0.75, haze: '#9ba8bc', hazeAmount: 0.9, exposure: 1.12, night: 0, sky: 'day', gain: 0.85 },
  sunset: { sun: [285, 9], sunColor: '#ff9a55', sunPower: 9.5, top: '#2b3f72', horizon: '#e09a72', glow: '#ff6f2c', glowPower: 1.8, fill: 0.95, haze: '#a57f7e', hazeAmount: 1.15, exposure: 1.08, night: 0.28, sky: 'sunset', gain: 0.95 },
  dusk: { sun: [285, 3], sunColor: '#ff7f55', sunPower: 3.0, top: '#172858', horizon: '#a8697a', glow: '#ff5e30', glowPower: 1.6, fill: 1.25, haze: '#5c4c6c', hazeAmount: 1.1, exposure: 1.3, night: 0.9, sky: 'dusk', gain: 0.9 },
  night: { sun: [205, 36], sunColor: '#8aa2e8', sunPower: 1.3, top: '#050d28', horizon: '#242c50', glow: '#5a4458', glowPower: 0.35, fill: 0.95, haze: '#1b2040', hazeAmount: 1.1, exposure: 1.45, night: 1, sky: 'dusk', gain: 0.16 },
};

/** Two moods mixed, ready for the shaders. One shared object, updated in place. */
export class Light {
  sunDir = new THREE.Vector3(0, 1, 0);
  sunColor = new THREE.Color(); top = new THREE.Color(); horizon = new THREE.Color(); glow = new THREE.Color(); haze = new THREE.Color();
  skyA: SkyName = 'day'; skyB: SkyName = 'day'; skyMix = 0; gain = 1;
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
}
