import { PET } from './config.js';
import { certify } from './certify.js';
import { PET_CARD } from './inventory.js';
import { createStore, readEntries } from './persist.js';
import { pets } from './petHome.js';
import { worldKey } from './saveKeys.js';
import { DECKS, unitOf } from './studyDecks.js';

const KEY = worldKey('petCards');
const RULES = PET.cards;
export const CARD_DECK = RULES.deck;

function clean(raw) {
  if (!Array.isArray(raw)) return null;
  const seen = new Set();
  const cards = raw.filter((card) => unitOf(card?.key)?.deck === CARD_DECK && !seen.has(card.key) && seen.add(card.key)).map(({ key, learned }) => ({ key, learned: learned === true }));
  return cards.length ? cards.slice(0, RULES.most) : null;
}

const homes = readEntries(KEY, clean);
const store = createStore(KEY, () => homes);
const listeners = [];

const cardsOf = (id) => homes[id] ?? [];
const mastered = (id, { key, learned }) => learned || certify.cardStatus(id, CARD_DECK).certified[key] !== undefined;

function changed(id) {
  if (homes[id] && !homes[id].length) delete homes[id];
  store.save();
  for (const listener of listeners) listener(id);
}

function pickKey(id) {
  const held = new Set(cardsOf(id).map((card) => card.key));
  const { certified, lost } = certify.cardStatus(id, CARD_DECK);
  const free = DECKS[CARD_DECK].cards.map((card) => card.key).filter((key) => !held.has(key));
  const fresh = free.filter((key) => certified[key] === undefined && lost[key] === undefined);
  const pool = fresh.length ? fresh : free.filter((key) => certified[key] !== undefined);
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

export const petCards = {
  list: (id) => cardsOf(id).map((card) => ({ key: card.key, learned: mastered(id, card) })),
  sealed: (purse) => purse.count(PET_CARD),
  waiting: (id) => cardsOf(id).some((card) => !mastered(id, card)),
  pull: (id, deck) => (deck === CARD_DECK && petCards.waiting(id) ? RULES.pull : 0),
  canOpen: (purse) => purse.count(PET_CARD) > 0 && cardsOf(purse.id).length < RULES.most,
  open(purse) {
    const key = petCards.canOpen(purse) ? pickKey(purse.id) : null;
    if (!key || !purse.take(PET_CARD, 1)) return null;
    const learned = certify.cardStatus(purse.id, CARD_DECK).certified[key] !== undefined;
    homes[purse.id] = [...cardsOf(purse.id), { key, learned }];
    if (!learned) certify.favor(purse.id, key);
    changed(purse.id);
    return key;
  },
  feed(id, key, skillId) {
    if (!cardsOf(id).some((card) => card.key === key && mastered(id, card)) || !pets.raiseSkill(id, skillId)) return false;
    homes[id] = cardsOf(id).filter((card) => card.key !== key);
    changed(id);
    return true;
  },
  onChange(listener) {
    listeners.push(listener);
  },
};

certify.onLearn((id, key) => {
  const card = cardsOf(id).find((item) => item.key === key);
  if (!card || card.learned) return;
  card.learned = true;
  changed(id);
});
