import { BLESSING, BOAR, FIREWORKS, KEEPER_SHIFT, LOTO } from './config.js';
import { DAY_MINUTES, dayOf } from './clock.js';
import { lotoEnd } from './lotoRules.js';
import { fireworksSlots } from './fireworksSchedule.js';

const span = (day, from, to) => (to > from ? [day * DAY_MINUTES + from - KEEPER_SHIFT.arrive, day * DAY_MINUTES + to + KEEPER_SHIFT.linger] : null);

const KEPT_DAYS = 4;

function daily(shiftOf) {
  const shifts = new Map();
  return (day) => {
    if (!shifts.has(day)) {
      if (shifts.size >= KEPT_DAYS) shifts.clear();
      shifts.set(day, shiftOf(day));
    }
    return shifts.get(day);
  };
}

const within = (now, shift) => !!shift && now >= shift[0] && now < shift[1];

function onShift(now, shiftOf) {
  const day = dayOf(now);
  return within(now, shiftOf(day - 1)) || within(now, shiftOf(day));
}

const blessingShift = daily((day) => {
  const starts = BLESSING.windows.map(([start]) => start);
  const ends = BLESSING.windows.map(([, end]) => end);
  return span(day, Math.min(...starts), Math.max(...ends));
});

const lotoShift = daily((day) => span(day, LOTO.signOpen, lotoEnd(day) - day * DAY_MINUTES));

const fireworksShift = daily((day) => {
  const slots = fireworksSlots(day);
  if (!slots.length) return null;
  return span(day, Math.min(...slots.map((slot) => slot.signOpen)), Math.max(...slots.map((slot) => slot.start + FIREWORKS.minutes)));
});

const boarShift = daily((day) => span(day, BOAR.signOpen, BOAR.start + BOAR.minutes));

export const blessingOnDuty = (now) => onShift(now, blessingShift);
export const lotoOnDuty = (now) => onShift(now, lotoShift);
export const fireworksOnDuty = (now) => onShift(now, fireworksShift);
export const boarOnDuty = (now) => onShift(now, boarShift);
