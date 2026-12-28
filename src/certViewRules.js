import { CERT_VIEW } from './config.js';
import { certify } from './certify.js';
import { isNight } from './stamina.js';
import { dexEntry } from './dexRules.js';
import { DECKS, DECK_IDS, unitOf } from './studyDecks.js';
import { pickWeighted } from './lifeRules.js';

const VIEW_MINUTES = CERT_VIEW.seconds / 60;

export function viewsBetween(from, to) {
  const views = [];
  for (let slot = Math.floor(from / VIEW_MINUTES) + 1; slot * VIEW_MINUTES <= to; slot++) {
    if (!isNight(slot * VIEW_MINUTES)) views.push(slot * VIEW_MINUTES);
  }
  return views;
}

export function viewPick(id, last = null) {
  const owned = DECK_IDS.map((deck) => ({ keys: certify.certified(id, deck), weight: CERT_VIEW.quizWeights[DECKS[deck].quiz] ?? 1 }));
  const total = owned.reduce((sum, { keys }) => sum + keys.length, 0);
  const fresh = total > 1 ? owned.map(({ keys, weight }) => ({ keys: keys.filter((key) => key !== last), weight })) : owned;
  const keys = pickWeighted(fresh.filter((option) => option.keys.length))?.keys;
  return keys ? keys[Math.floor(Math.random() * keys.length)] : null;
}

export function viewEntry(key) {
  const { deck } = unitOf(key);
  const index = DECKS[deck].cards.findIndex((card) => card.key === key);
  return { ...dexEntry(deck, index), title: DECKS[deck].title };
}

export function inTicketEvent(tickets, now) {
  return tickets.some(({ kind, from, to }) => kind !== 'room' && now >= from - CERT_VIEW.eventLead && (to === null || now < to));
}
