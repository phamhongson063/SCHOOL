import { CERT_VIEW } from './config.js';
import { certify } from './certify.js';
import { isNight } from './stamina.js';
import { dexEntry } from './dexRules.js';
import { DECKS, DECK_IDS, unitOf } from './studyDecks.js';

const VIEW_MINUTES = CERT_VIEW.seconds / 60;

export function viewsBetween(from, to) {
  const views = [];
  for (let slot = Math.floor(from / VIEW_MINUTES) + 1; slot * VIEW_MINUTES <= to; slot++) {
    if (!isNight(slot * VIEW_MINUTES)) views.push(slot * VIEW_MINUTES);
  }
  return views;
}

export function viewPick(id, last = null) {
  const keys = DECK_IDS.flatMap((deck) => certify.certified(id, deck));
  const fresh = keys.length > 1 ? keys.filter((key) => key !== last) : keys;
  return fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : null;
}

export function viewEntry(key) {
  const { deck } = unitOf(key);
  const index = DECKS[deck].cards.findIndex((card) => card.key === key);
  return { ...dexEntry(deck, index), title: DECKS[deck].title };
}

export function inTicketEvent(tickets, now) {
  return tickets.some(({ kind, from, to }) => kind !== 'room' && now >= from - CERT_VIEW.eventLead && (to === null || now < to));
}
