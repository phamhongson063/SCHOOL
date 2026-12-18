import { DAYLIGHT } from './config.js';
import { DAY_MINUTES, dayOf } from './clock.js';
import { PREFIX } from './saveKeys.js';

export const DARK_KEY = PREFIX + 'dark';
const NOON = (DAYLIGHT.sunrise + DAYLIGHT.sunset) / 2;

function readDark() {
  try {
    return localStorage.getItem(DARK_KEY) !== 'off';
  } catch {
    return true;
  }
}

let darkOn = readDark();

export const darkEnabled = () => darkOn;

export function setDarkEnabled(on) {
  darkOn = on;
  try {
    localStorage.setItem(DARK_KEY, on ? 'on' : 'off');
  } catch {}
}

export const skyMinutes = (minutes) => (darkOn ? minutes : dayOf(minutes) * DAY_MINUTES + NOON);
