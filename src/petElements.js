import { PET } from './config.js';
import { dayOf, gameNow } from './clock.js';
import { ITEMS, stoneId } from './inventory.js';
import { petQuota } from './petQuota.js';

const WORK = PET.starUp.work;

export function findElement(purse, work, now = gameNow(), rand = Math.random) {
  const { stone, odds } = WORK[work];
  if (rand() >= odds || !petQuota.take(purse.id, stone, 1, dayOf(now))) return null;
  purse.add(stoneId(stone), 1);
  return stone;
}

export const elementNote = (stone) => (stone ? ` · ${ITEMS[stoneId(stone)].icon} +1` : '');
