import { PET } from './config.js';
import { hashText, makeRandom } from './random.js';

const RULES = PET.elements;
export const ELEMENTS = Object.keys(RULES.kinds);

export const elementOf = (element) => RULES.kinds[element] ?? null;
export const mobElement = (kind) => RULES.mobs[kind] ?? null;
export const bossElement = (boss) => RULES.bosses[boss] ?? null;

export function rollElement(rand = Math.random) {
  return ELEMENTS[Math.floor(rand() * ELEMENTS.length)];
}

export const bornElement = ({ no, species, coat }) => rollElement(makeRandom(hashText(`element:${no}:${species}:${coat}`)));

export function edgeOf(mine, theirs) {
  if (!mine || !theirs) return 1;
  if (RULES.beats[mine] === theirs) return RULES.strong;
  return RULES.beats[theirs] === mine ? RULES.weak : 1;
}
