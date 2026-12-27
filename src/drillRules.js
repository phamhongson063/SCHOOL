import { CERTIFY, SELF_STUDY } from './config.js';
import { RELEARN } from './studyDecks.js';
import { between } from './random.js';

const DRILL_MODES = new Set(['review', 'speak', 'practice']);

const DIAMOND_MODES = new Set(['review', 'speak', 'practice', 'read']);

const drillCounts = (deck, mode) => DRILL_MODES.has(mode) || (deck === RELEARN.id && mode === 'learn');

export const browseSeconds = (left, diligence, rand = Math.random) => Math.max(0, left) * Math.min(1, diligence * between(...SELF_STUDY.browseStay, rand));

export const drillIntellect = (deck, mode, seconds) => (drillCounts(deck, mode) && seconds >= CERTIFY.drillMinutes * 60 ? CERTIFY.drillIntellect : 0);

export const sitStartAt = (paidAt) => (paidAt === null ? 0 : Math.min(paidAt, CERTIFY.pickSeconds));

export const practiceFits = (used, limit) => limit - used >= CERTIFY.practiceMinutes * 60;

export const practiceHold = (left) => Math.max(left, CERTIFY.practiceHold);

export const diamondRoom = (deck) => deck !== RELEARN.id;

export const diamondDrill = (deck, mode) => DIAMOND_MODES.has(mode) && diamondRoom(deck);

export const diamondsFor = (seconds) => Math.floor(Math.max(0, seconds) / (CERTIFY.diamondMinutes * 60));

export const drillDiamonds = (deck, mode, seconds) => (diamondDrill(deck, mode) ? diamondsFor(seconds) : 0);
