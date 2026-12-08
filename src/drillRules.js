import { CERTIFY } from './config.js';
import { RELEARN } from './studyDecks.js';

const DRILL_MODES = new Set(['review', 'speak', 'practice']);

const drillCounts = (deck, mode) => DRILL_MODES.has(mode) || (deck === RELEARN.id && mode === 'learn');

export const drillIntellect = (deck, mode, seconds) => (drillCounts(deck, mode) && seconds >= CERTIFY.drillMinutes * 60 ? CERTIFY.drillIntellect : 0);
