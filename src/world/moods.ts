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
}

export const MOODS: Record<string, Mood> = {
  space: { sun: [96, 34], sunColor: '#fff1dc', sunPower: 5.2, top: '#2f66b4', horizon: '#a9c6e6', glow: '#ffe2b0', glowPower: 0.4, fill: 1.0, haze: '#a9c0dc', hazeAmount: 0.6, exposure: 1.15, night: 0 },
  sunrise: { sun: [98, 13], sunColor: '#ffc790', sunPower: 9, top: '#3c66a8', horizon: '#f0cdb0', glow: '#ff9f55', glowPower: 1.3, fill: 1.15, haze: '#d8c0b2', hazeAmount: 1.0, exposure: 1.12, night: 0 },
  morning: { sun: [112, 28], sunColor: '#ffdfb4', sunPower: 6.6, top: '#3a6fb8', horizon: '#cfd9e6', glow: '#ffd9a0', glowPower: 0.8, fill: 1.0, haze: '#c0cddd', hazeAmount: 0.7, exposure: 1.12, night: 0 },
  day: { sun: [118, 40], sunColor: '#ffeccd', sunPower: 6.0, top: '#2c67b9', horizon: '#c3d8ee', glow: '#fff0d0', glowPower: 0.5, fill: 0.95, haze: '#bccfe4', hazeAmount: 0.65, exposure: 1.12, night: 0 },
  sunset: { sun: [262, 13], sunColor: '#ffb27a', sunPower: 8.5, top: '#466bb0', horizon: '#f2c3a0', glow: '#ff8a48', glowPower: 1.5, fill: 1.5, haze: '#d3aea2', hazeAmount: 0.85, exposure: 1.1, night: 0.14 },
  dusk: { sun: [270, 4], sunColor: '#ff9a6a', sunPower: 3.4, top: '#2b4384', horizon: '#dc9f86', glow: '#ff7a42', glowPower: 1.7, fill: 1.8, haze: '#93809a', hazeAmount: 0.9, exposure: 1.35, night: 0.85 },
  night: { sun: [205, 38], sunColor: '#9ab2ee', sunPower: 1.5, top: '#0a1c4a', horizon: '#46507a', glow: '#6a5a6c', glowPower: 0.3, fill: 1.2, haze: '#2f3659', hazeAmount: 0.9, exposure: 1.5, night: 1 },
};

/** Two moods mixed, ready for the shaders. One shared object, updated in place. */
export class Light {
  sunDir = new THREE.Vector3(0, 1, 0);
  sunColor = new THREE.Color(); top = new THREE.Color(); horizon = new THREE.Color(); glow = new THREE.Color(); haze = new THREE.Color();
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
  }
}
