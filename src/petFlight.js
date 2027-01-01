import { clamp } from './math.js';

export const FLIGHT = { cruise: 1.35, hop: 0.75, escape: 4.5 };

const RISE = 3.4;
const FALL = 1.9;
const SPREAD = 0.35;
const LANDED = 0.04;

export const flyAmount = (altitude) => clamp(altitude / SPREAD, 0, 1);

export const landed = (altitude) => altitude < LANDED;

export function easeAltitude(altitude, goal, dt) {
  const next = altitude + (goal - altitude) * (1 - Math.exp(-(goal > altitude ? RISE : FALL) * dt));
  return goal === 0 && next < LANDED / 2 ? 0 : next;
}
