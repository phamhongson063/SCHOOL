import { BOAT, ECONOMY, FISH } from './config.js';
import { CROPS } from './cropData.js';
import { dayOf, gameNow, hoursText, isOpenAt, minuteOfDay } from './clock.js';
import { economy } from './economy.js';
import { fishId } from './inventory.js';
import { createStore, readSaved } from './persist.js';
import { hashText, makeRandom, shuffle } from './random.js';
import { worldKey } from './saveKeys.js';
import { priceOf, trade } from './trade.js';

const KEY = worldKey('boat');
const CROP_IDS = Object.keys(CROPS);
const FISH_ITEMS = Object.keys(FISH).map(fishId);

export const boatOpen = (minutes) => isOpenAt(BOAT, minutes);
export const boatHours = () => hoursText(BOAT);

export function boatSail(minutes) {
  const at = minuteOfDay(minutes);
  if (at < BOAT.open - BOAT.sail || at >= BOAT.close + BOAT.sail) return null;
  if (at < BOAT.open) return (at - BOAT.open) / BOAT.sail;
  return at < BOAT.close ? 0 : (at - BOAT.close) / BOAT.sail;
}

export const tripHassle = (distance) => BOAT.hassle * (1 + distance / BOAT.reach);

function cropOn(day) {
  const round = Math.floor(day / CROP_IDS.length);
  return shuffle([...CROP_IDS], makeRandom(hashText(`boat:crop:${round}`)))[day % CROP_IDS.length];
}

function fishOn(day) {
  const rand = makeRandom(hashText(`boat:fish:${day}`));
  return rand() < BOAT.fishChance ? FISH_ITEMS[Math.floor(rand() * FISH_ITEMS.length)] : null;
}

let listed = { day: null, goods: [] };

export function boatGoods(day) {
  if (listed.day !== day) listed = { day, goods: [cropOn(day), fishOn(day)].filter(Boolean) };
  return listed.goods;
}

function load() {
  const saved = readSaved(KEY);
  const departed = Number.isInteger(saved?.departed) ? saved.departed : null;
  if (!Number.isInteger(saved?.day) || !saved.sold || typeof saved.sold !== 'object') return { day: null, sold: {}, departed };
  return { day: saved.day, sold: Object.fromEntries(Object.entries(saved.sold).filter(([, units]) => Number.isInteger(units) && units > 0)), departed };
}

const state = load();
const store = createStore(KEY, () => state);
const boatPrice = (item) => Math.round(priceOf(item) * BOAT.rate * 10) / 10;
const quotaOf = (item) => Math.max(1, Math.round(BOAT.budget / boatPrice(item)));

function leftOf(item) {
  const now = gameNow();
  const day = dayOf(now);
  if (!boatOpen(now) || !boatGoods(day).includes(item)) return 0;
  return Math.max(0, quotaOf(item) - (state.day === day ? state.sold[item] ?? 0 : 0));
}

function note(item, units) {
  const day = dayOf(gameNow());
  if (state.day !== day) Object.assign(state, { day, sold: {} });
  state.sold[item] = (state.sold[item] ?? 0) + units;
  store.save();
}

const payDuty = (bought) => economy.collect(bought * ECONOMY.vat, null, 'boat');

export const boatTrade = {
  priceOf: boatPrice,
  leftOf,
  quoteFor: (item) => (leftOf(item) > 0 ? boatPrice(item) : 0),
  wanted: () => boatGoods(dayOf(gameNow())).filter((item) => leftOf(item) > 0),
  sell(purse, item, count) {
    const units = Math.min(count, purse.count(item), leftOf(item));
    if (!(units > 0) || !purse.take(item, units)) return { sold: 0, earned: 0 };
    note(item, units);
    const bought = units * boatPrice(item);
    payDuty(bought);
    return { sold: units, earned: economy.trade(purse, bought, 0) };
  },
  depart(now) {
    const last = dayOf(now) - (minuteOfDay(now) < BOAT.close ? 1 : 0);
    if (state.departed !== null && state.departed >= last) return;
    if (state.departed !== null) payDuty(trade.haul(BOAT.haul));
    state.departed = last;
    store.save();
  },
};

export const bestQuote = (item, id) => Math.max(trade.quoteFor(item, id), boatTrade.quoteFor(item));
