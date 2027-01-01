import { TIME_ZONE_MINUTES } from './config.js';

export const DAY_MINUTES = 1440;

let frozen = null;

export function gameNow(real) {
  if (real === undefined && frozen !== null) return frozen;
  return (real ?? Date.now()) / 60000 + TIME_ZONE_MINUTES;
}

export function atGameTime(minutes, run) {
  const before = frozen;
  frozen = minutes;
  try {
    return run();
  } finally {
    frozen = before;
  }
}

export const dayOf = (minutes) => Math.floor(minutes / DAY_MINUTES);

const EPOCH_WEEKDAY = 4;

export const weekdayOf = (day) => (((Math.floor(day) + EPOCH_WEEKDAY) % 7) + 7) % 7;

export const minuteOfDay = (minutes) => ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;

export const realSeconds = (gameMinutes) => gameMinutes * 60;

export const gameMinutesOf = (realSecondsSpan) => realSecondsSpan / 60;

const pad = (n) => String(n).padStart(2, '0');

export function clockText(minutes) {
  const m = Math.floor(minuteOfDay(minutes));
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function isOpenAt(hours, minutes) {
  const t = minuteOfDay(minutes);
  return hours.open < hours.close ? t >= hours.open && t < hours.close : t >= hours.open || t < hours.close;
}

export function dateText(minutes) {
  const date = new Date(Math.floor(minutes) * 60000);
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}`;
}

const yearOf = (minutes) => new Date(Math.floor(minutes) * 60000).getUTCFullYear();

export function dueText(day, now) {
  const due = day * DAY_MINUTES;
  const year = yearOf(due);
  return year === yearOf(now) ? dateText(due) : `${dateText(due)}/${pad(year % 100)}`;
}

export const hoursText = (hours) => `${clockText(hours.open)}–${clockText(hours.close)}`;

function spanText(minutes, [day, hour, minute], gap) {
  const total = Math.max(1, Math.ceil(minutes));
  const days = Math.floor(total / DAY_MINUTES);
  const hours = Math.floor((total % DAY_MINUTES) / 60);
  const mins = total % 60;
  if (days > 0) return hours ? `${days}${day}${gap}${hours}${hour}` : `${days}${day}`;
  if (hours > 0) return mins ? `${hours}${hour}${gap}${mins}${minute}` : `${hours}${hour}`;
  return `${mins}${minute}`;
}

export const countdownText = (minutes) => spanText(minutes, ['d', 'h', 'm'], '');

export function fullCountdownText(minutes) {
  const total = Math.max(1, Math.ceil(minutes));
  const parts = [[Math.floor(total / DAY_MINUTES), 'd'], [Math.floor((total % DAY_MINUTES) / 60), 'h'], [total % 60, 'm']];
  return parts.filter(([value]) => value > 0).map(([value, unit]) => `${value}${unit}`).join('');
}
export const durationText = (minutes) => spanText(minutes, [' ngày', ' giờ', ' phút'], ' ');
