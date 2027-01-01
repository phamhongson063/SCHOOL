import { WORKS } from './config.js';
import { createStore, readSaved } from './persist.js';
import { shuffle } from './random.js';
import { worldKey } from './saveKeys.js';

const KEY = worldKey('townWorks');
const IDS = Object.keys(WORKS.names);
const round = (value) => Math.round(value * 100) / 100;

function cleanNeed(raw) {
  const fine = typeof raw?.item === 'string' && Number.isInteger(raw.left) && raw.left > 0 && Number.isInteger(raw.total) && raw.total >= raw.left && raw.price > 0 && raw.mend > 0;
  return fine ? { item: raw.item, left: raw.left, total: raw.total, price: raw.price, mend: raw.mend } : null;
}

function load() {
  const raw = readSaved(KEY);
  const health = (id) => (Number.isFinite(raw?.hp?.[id]) ? Math.min(WORKS.full, Math.max(0, raw.hp[id])) : WORKS.full);
  const needs = (id) => (Array.isArray(raw?.needs?.[id]) ? raw.needs[id].map(cleanNeed).filter(Boolean) : []);
  const donors = Object.fromEntries(Object.entries(raw?.donors ?? {}).filter(([, count]) => Number.isFinite(count) && count > 0));
  return {
    day: Number.isInteger(raw?.day) ? raw.day : null,
    version: Number.isInteger(raw?.version) ? raw.version : 0,
    hp: Object.fromEntries(IDS.map((id) => [id, health(id)])),
    needs: Object.fromEntries(IDS.map((id) => [id, needs(id)])),
    donors,
  };
}

const state = load();
const store = createStore(KEY, () => state);
const listeners = [];

function planNeeds(id, catalog, rand) {
  const missing = WORKS.full - state.hp[id];
  const picks = shuffle([...catalog], rand).slice(0, WORKS.materials);
  const worth = (missing * WORKS.repairCost) / picks.length;
  state.needs[id] = picks.map(({ item, price }) => {
    const total = Math.max(1, Math.round(worth / price));
    return { item, left: total, total, price, mend: missing / picks.length / total };
  });
}

function fill(id, need, count) {
  const given = Math.min(count, need.left);
  need.left -= given;
  state.hp[id] = round(Math.min(WORKS.full, state.hp[id] + given * need.mend));
  state.needs[id] = state.needs[id].filter((item) => item.left > 0);
  if (!state.needs[id].length) state.hp[id] = WORKS.full;
  return given;
}

function settle(before) {
  if (before > 0 && IDS.every((id) => state.hp[id] >= WORKS.full)) {
    const donors = { ...state.donors };
    state.donors = {};
    store.save();
    for (const listener of listeners) listener(donors);
  } else store.save();
}

export const townWorks = {
  ids: IDS,
  get version() {
    return state.version;
  },
  hp: (id) => state.hp[id],
  share: (id) => state.hp[id] / WORKS.full,
  open: (id) => state.hp[id] >= WORKS.openAt,
  damaged: () => IDS.filter((id) => state.hp[id] < WORKS.full),
  needs: (id) => state.needs[id].map((need) => ({ ...need })),
  onMended(listener) {
    listeners.push(listener);
  },
  wreck(severity, catalog, rand = Math.random) {
    const standing = IDS.filter((id) => state.hp[id] > 0);
    const hits = [];
    const [low, high] = WORKS.damage;
    while (hits.length < WORKS.hits && standing.length) {
      const [id] = standing.splice(Math.floor(rand() * standing.length), 1);
      const loss = Math.min(Math.floor(state.hp[id]), Math.round((low + rand() * (high - low)) * severity));
      if (!(loss > 0)) continue;
      state.hp[id] = round(state.hp[id] - loss);
      planNeeds(id, catalog, rand);
      hits.push({ id, loss });
    }
    if (hits.length) state.version += 1;
    store.save();
    return hits;
  },
  donate(purse, id, item, count) {
    const need = state.needs[id]?.find((entry) => entry.item === item);
    const amount = Math.min(Math.floor(count), need?.left ?? 0, purse.count(item));
    if (!(amount > 0) || !purse.take(item, amount)) return 0;
    const before = townWorks.damaged().length;
    fill(id, need, amount);
    state.donors[purse.id] = (state.donors[purse.id] ?? 0) + amount;
    settle(before);
    return amount;
  },
  repair(day, pay) {
    if (state.day === day) return;
    const days = state.day === null ? 0 : Math.max(0, day - state.day);
    state.day = day;
    const before = townWorks.damaged().length;
    for (let i = 0; i < days; i++) {
      for (const id of IDS) {
        let budget = WORKS.fundPerDay;
        for (const need of [...state.needs[id]]) {
          const count = Math.min(need.left, Math.floor(budget / need.price));
          if (!(count > 0) || !pay(count * need.price)) continue;
          budget -= count * need.price;
          fill(id, need, count);
        }
      }
    }
    settle(before);
  },
};
