import { PET } from './config.js';
import { gameNow, isOpenAt } from './clock.js';
import { wildSpecies } from './petRules.js';
import { hashText, makeRandom } from './random.js';
import { createStore, readSaved } from './persist.js';
import { worldKey } from './saveKeys.js';

const KEY = worldKey('petWilds');
const SLOTS = Array.from({ length: PET.wild.count }, (_, slot) => slot);

const freshSlots = () => SLOTS.map(() => ({ taken: false, moves: 0 }));
const SPAN = PET.wild.hours * 60;
const NIGHT = { open: PET.wild.nightFrom, close: PET.wild.nightTo };
const periodOf = (now) => Math.floor(now / SPAN);

function load() {
  const raw = readSaved(KEY);
  if (!Number.isInteger(raw?.period) || !Array.isArray(raw.slots)) return { period: null, slots: freshSlots() };
  return { period: raw.period, slots: SLOTS.map((slot) => ({ taken: raw.slots[slot]?.taken === true, moves: Number.isInteger(raw.slots[slot]?.moves) ? raw.slots[slot].moves : 0 })) };
}

const state = load();
const store = createStore(KEY, () => state);

function current(now) {
  const period = periodOf(now);
  if (state.period !== period) {
    state.period = period;
    state.slots = freshSlots();
    store.save();
  }
  return state.slots;
}

function keyOf(slot, now) {
  const { taken, moves } = current(now)[slot];
  return taken ? null : `${state.period}:${slot}:${moves}`;
}

export const petWilds = {
  slots: SLOTS,
  keyOf: (slot, now = gameNow()) => keyOf(slot, now),
  speciesOf(slot, now = gameNow()) {
    const key = keyOf(slot, now);
    return key && wildSpecies(makeRandom(hashText(`species:${key}`))(), isOpenAt(NIGHT, state.period * SPAN));
  },
  free(now = gameNow()) {
    return SLOTS.filter((slot) => !current(now)[slot].taken);
  },
  take(slot, now = gameNow()) {
    const spot = current(now)[slot];
    if (spot.taken) return false;
    spot.taken = true;
    store.save();
    return true;
  },
  move(slot, now = gameNow()) {
    current(now)[slot].moves += 1;
    store.save();
  },
};
