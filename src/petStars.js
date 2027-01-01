import { PET } from './config.js';
import { clamp } from './math.js';

const RULES = PET.starUp;
const TOP = PET.stars.length;
const ELEMENTS = Object.keys(RULES.stones);

export const topStar = ({ stars }) => stars >= TOP;
export const starOdds = ({ stars }) => RULES.odds[stars - 1] ?? 0;

export const isMate = (pet, other) => other.no !== pet.no && other.species === pet.species && other.stars === pet.stars;

export function starNeeds({ stars }, { held, stock }) {
  if (stars >= TOP) return null;
  const mates = { need: RULES.pets, have: held };
  const stones = ELEMENTS.map((stone) => ({ stone, need: RULES.stones[stone], have: stock(stone) }));
  return { mates, stones, ready: [mates, ...stones].every(({ need, have }) => have >= need) };
}

export function starWish({ stars, hearts, lv, fresh }) {
  return stars >= TOP ? 0 : clamp(0.2 + hearts * 0.1 + lv * 0.01, 0, 0.9) * fresh;
}

export const starNerve = ({ odds, fresh }) => clamp(0.25 + odds * 0.75, 0, 1) * fresh;
