import { PET } from './config.js';
import { absorption } from './absorption.js';
import { certify } from './certify.js';
import { fluency } from './fluency.js';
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

export const gainCheer = (cheer) => Math.min(RULES.most, cheer + 1);
