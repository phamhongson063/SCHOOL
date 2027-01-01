import { PET } from './config.js';
import { dayOf } from './clock.js';
import { pets } from './petHome.js';
import { petQuota } from './petQuota.js';
import { washDrops } from './petTree.js';
import { winExp } from './trainRules.js';

const RULES = PET.train;

export const bossLeft = (id, now) => petQuota.left(id, 'caveBoss', dayOf(now)) > 0;

export function trainSpoils(purse, { foes, zone, boss = false }, now, rand = Math.random) {
  const day = dayOf(now);
  const { id } = purse;
  const stones = {};
  const give = (stone, kind, count) => {
    const granted = petQuota.take(id, kind, count, day);
    if (granted) stones[stone] = (stones[stone] ?? 0) + granted;
  };
  if (boss) {
    if (!petQuota.take(id, 'caveBoss', 1, day)) return { stones, gain: 0, ready: false };
    give('evolve', 'evolve', RULES.boss.stones.evolve);
    give(rand() < 0.5 ? 'fierce' : 'spirit', 'branch', RULES.boss.stones.branch);
  } else if (rand() < RULES.zones[zone].stoneOdds) give('evolve', 'evolve', 1);
  const washes = washDrops(boss ? 'boss' : 'mob', foes.length, rand);
  if (washes) stones.wash = washes;
  return { stones, ...pets.prize(purse, stones, winExp(foes), 'cave', now) };
}
