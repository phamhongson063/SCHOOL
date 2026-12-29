import { BOAT, FISH } from './config.js';
import { CROPS } from './cropData.js';
import { DAY_MINUTES, dayOf } from './clock.js';
import { ITEMS, fishId } from './inventory.js';
import { hashText, makeRandom, shuffle } from './random.js';

const CROP_IDS = Object.keys(CROPS);
const FISH_ITEMS = Object.keys(FISH).map(fishId);

const longestStay = (trip) => trip.start + BOAT.stay;
const closedAt = (trip) => Math.min(trip.full ?? Infinity, longestStay(trip));

export const castOffAt = (trip) => Math.min((trip.full ?? Infinity) + BOAT.linger, longestStay(trip));
export const returnAt = (trip) => closedAt(trip) + BOAT.away;
export const docked = (trip, minutes) => !!trip && minutes >= trip.start && minutes < castOffAt(trip);

export function sailLeg(trip, minutes) {
  if (!trip || minutes < trip.start) return null;
  const left = castOffAt(trip);
  if (minutes < left) return 0;
  if (minutes < left + BOAT.sail) return (minutes - left) / BOAT.sail;
  const back = returnAt(trip);
  return minutes < back - BOAT.sail ? null : Math.min(0, (minutes - back) / BOAT.sail);
}

const cropRound = (round) => shuffle([...CROP_IDS], makeRandom(hashText(`boat:crop:${round}`)));

function cropOf(no) {
  const round = Math.floor(no / CROP_IDS.length);
  const order = cropRound(round);
  if (order[0] === cropRound(round - 1).at(-1)) [order[0], order[1]] = [order[1], order[0]];
  return order[no % CROP_IDS.length];
}

function fishOf(no, last) {
  const rand = makeRandom(hashText(`boat:fish:${no}`));
  if (rand() >= BOAT.fishChance) return null;
  const choices = FISH_ITEMS.filter((item) => !last.includes(item));
  return choices[Math.floor(rand() * choices.length)];
}

const createTrip = (no, start, last = []) => ({ no, start, goods: [cropOf(no), fishOf(no, last)].filter(Boolean), sold: {}, full: null, hauled: false });

export const firstTrip = (minutes) => createTrip(dayOf(minutes), minutes);

export function nextTrip(trip, minutes) {
  const back = returnAt(trip);
  return createTrip(trip.no + 1, minutes - back > DAY_MINUTES ? minutes : back, trip.goods);
}

export const strayTrip = (trip, minutes) => trip.start - minutes > BOAT.stay + BOAT.away;

export function cleanTrip(raw) {
  if (!Number.isInteger(raw?.no) || raw.no < 0 || !Number.isFinite(raw.start) || !Array.isArray(raw.goods)) return null;
  const goods = raw.goods.filter((item) => BOAT.budget[ITEMS[item]?.kind]);
  if (!goods.length) return null;
  const sold = Object.fromEntries(Object.entries(raw.sold ?? {}).filter(([item, units]) => goods.includes(item) && Number.isInteger(units) && units > 0));
  return { no: raw.no, start: raw.start, goods, sold, full: Number.isFinite(raw.full) ? raw.full : null, hauled: raw.hauled === true };
}
