import { certify } from './certify.js';
import { createStore, readSaved } from './persist.js';
import { diamondsEarned, intellectEarned, netWorth } from './profileRules.js';
import { worldKey } from './saveKeys.js';

const KEY = worldKey('dayStart');

function load() {
  const saved = readSaved(KEY);
  if (Number.isInteger(saved?.day) && saved.scores && typeof saved.scores === 'object') return { day: saved.day, scores: saved.scores };
  return { day: null, scores: {} };
}

const state = load();
const store = createStore(KEY, () => state);

export const dayStart = {
  get day() {
    return state.day;
  },
  mark(day, ids, { ledger, bank, estate, totals = {} }) {
    state.day = day;
    state.scores = Object.fromEntries(
      ids.map((id) => [
        id,
        {
          worth: netWorth(id, { ledger, bank, estate }),
          certs: certify.certifiedTotal(id),
          intellect: intellectEarned(id, ledger),
          diamond: diamondsEarned(id, ledger),
          ...Object.fromEntries(Object.entries(totals).map(([kind, totalOf]) => [kind, totalOf(id)])),
        },
      ]),
    );
    store.save();
  },
  rows(day, kind) {
    if (state.day !== day) return null;
    const rows = Object.entries(state.scores)
      .map(([id, scores]) => ({ id, score: scores?.[kind] }))
      .filter(({ score }) => Number.isFinite(score));
    return rows.length ? rows : null;
  },
};
