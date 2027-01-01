import { PET } from './config.js';
import { absorption } from './absorption.js';
import { certify } from './certify.js';
import { fluency } from './fluency.js';
import { shuffle } from './random.js';
import { DECKS, DECK_IDS } from './studyDecks.js';

const RULES = PET.raid.quiz;

function starterKey() {
  const { cards } = DECKS[DECK_IDS[0]];
  return cards[Math.floor(Math.random() * cards.length)].key;
}

export const raidKey = (id) => certify.poolPick(id) ?? starterKey();

export function answerRaid(id, day) {
  const known = certify.poolPick(id);
  const { correct } = absorption.respond(id, known ?? starterKey(), RULES.seconds, day);
  if (known) fluency.recall(id, known, day, correct);
  return correct;
}

const BASICS = 20;
const cardKeys = (deck) => DECKS[deck].cards.map(({ key }) => key);
const everyKey = () => DECK_IDS.flatMap(cardKeys);
const pick = (keys) => keys[Math.floor(Math.random() * keys.length)];

function learnedKeys(id) {
  const certified = certify.certifiedAll(id);
  if (certified.length) return certified;
  const studied = certify.pool(id);
  return studied.length ? studied : cardKeys(DECK_IDS[0]).slice(0, BASICS);
}

export function trainDeck(id, mode) {
  if (mode === 'hard') return everyKey();
  const learned = learnedKeys(id);
  if (mode === 'easy') return learned;
  const known = new Set(learned);
  return [...learned, ...shuffle(everyKey().filter((key) => !known.has(key))).slice(0, learned.length)];
}

export const learnedShare = (id) => certify.certifiedAll(id).length / everyKey().length;

export const trainKey = (deck) => pick(deck);

export function answerTrain(id, deck, day) {
  const key = pick(deck);
  const { correct } = absorption.respond(id, key, PET.train.seconds, day);
  if (certify.familiarity(id, key) !== 'new') fluency.recall(id, key, day, correct);
  return correct;
}

export const gainCheer = (cheer) => Math.min(RULES.most, cheer + 1);
