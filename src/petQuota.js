import { PET } from './config.js';
import { createStore, readEntries } from './persist.js';
import { worldKey } from './saveKeys.js';

const KEY = worldKey('petQuota');
const KINDS = Object.keys(PET.daily);

function clean(raw) {
  if (!Number.isInteger(raw?.day)) return null;
  const used = (kind) => (Number.isFinite(raw[kind]) && raw[kind] > 0 ? Math.min(PET.daily[kind], raw[kind]) : 0);
  return { day: raw.day, ...Object.fromEntries(KINDS.map((kind) => [kind, used(kind)])) };
}

const entries = readEntries(KEY, clean);
const store = createStore(KEY, () => entries);

const usedOn = (id, kind, day) => (entries[id]?.day === day ? entries[id][kind] : 0);

export const petQuota = {
  left: (id, kind, day) => Math.max(0, PET.daily[kind] - usedOn(id, kind, day)),
  take(id, kind, amount, day) {
    const granted = Math.min(Math.floor(amount), petQuota.left(id, kind, day));
    if (!(granted > 0)) return 0;
    if (entries[id]?.day !== day) entries[id] = { day, ...Object.fromEntries(KINDS.map((name) => [name, 0])) };
    entries[id][kind] += granted;
    store.save();
    return granted;
  },
};
