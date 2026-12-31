import { createStore, readSaved } from './persist.js';
import { selfKey } from './saveKeys.js';

const KEY = selfKey('lastStudy');
const saved = readSaved(KEY);
const state = { deck: typeof saved?.deck === 'string' ? saved.deck : null };
const store = createStore(KEY, () => state);

export const lastStudy = {
  get deck() {
    return state.deck;
  },
  note(deck) {
    if (state.deck === deck) return;
    state.deck = deck;
    store.save();
  },
};
