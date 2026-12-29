import { BOAT, ECONOMY } from './config.js';
import { gameNow } from './clock.js';
import { economy } from './economy.js';
import { ITEMS } from './inventory.js';
import { createStore, readSaved } from './persist.js';
import { worldKey } from './saveKeys.js';
import { castOffAt, cleanTrip, docked, firstTrip, nextTrip, returnAt, sailLeg, strayTrip } from './boatTrips.js';
import { priceOf, trade } from './trade.js';

const KEY = worldKey('boat');
const state = { trip: cleanTrip(readSaved(KEY)?.trip) };
const store = createStore(KEY, () => state);

export const boatOpen = (minutes) => docked(state.trip, minutes);
export const boatSail = (minutes) => sailLeg(state.trip, minutes);
export const boatWait = (minutes) => (state.trip ? Math.max(0, returnAt(state.trip) - minutes) : 0);
export const boatGoods = () => state.trip?.goods ?? [];

export const tripHassle = (distance) => BOAT.hassle * (1 + distance / BOAT.reach);

const fine = (value) => Math.round(value * 10) / 10;
const listPrice = (item) => fine(priceOf(item) * BOAT.rate);
const boatPrice = (item, id) => fine(listPrice(item) * trade.sellRate(item, id));
const quotaOf = (item) => Math.max(1, Math.round(BOAT.budget[ITEMS[item].kind] / listPrice(item)));
const unsold = (item) => Math.max(0, quotaOf(item) - (state.trip.sold[item] ?? 0));

function leftOf(item) {
  if (!boatOpen(gameNow()) || !boatGoods().includes(item)) return 0;
  return unsold(item);
}

function note(item, units) {
  const { trip } = state;
  trip.sold[item] = (trip.sold[item] ?? 0) + units;
  if (trip.goods.every((good) => unsold(good) === 0)) trip.full ??= gameNow();
  store.save();
}

const payDuty = (bought) => economy.collect(bought * ECONOMY.vat, null, 'boat');

function castOff() {
  state.trip.hauled = true;
  payDuty(trade.haul(BOAT.haul));
  store.save();
}

export const boatTrade = {
  priceOf: boatPrice,
  leftOf,
  quoteFor: (item, id) => (leftOf(item) > 0 ? boatPrice(item, id) : 0),
  wanted: () => boatGoods().filter((item) => leftOf(item) > 0),
  sell(purse, item, count) {
    const units = Math.min(count, purse.count(item), leftOf(item));
    if (!(units > 0) || !purse.take(item, units)) return { sold: 0, earned: 0 };
    let bought = 0;
    for (let i = 0; i < units; i++) {
      const price = boatPrice(item, purse.id);
      trade.noteSale(item, purse.id, price);
      bought += price;
    }
    note(item, units);
    payDuty(bought);
    return { sold: units, earned: economy.trade(purse, bought, 0) };
  },
  advance(now) {
    if (!state.trip || strayTrip(state.trip, now)) {
      state.trip = firstTrip(now);
      store.save();
    }
    while (now >= castOffAt(state.trip)) {
      if (!state.trip.hauled) castOff();
      if (now < returnAt(state.trip)) return;
      state.trip = nextTrip(state.trip, now);
      store.save();
    }
  },
};

export const bestQuote = (item, id) => Math.max(trade.quoteFor(item, id), boatTrade.quoteFor(item, id));
