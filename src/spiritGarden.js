import { SPIRIT } from './config.js';
import { createStore, readEntries } from './persist.js';
import { worldKey } from './saveKeys.js';
import { economy } from './economy.js';
import { BOOST_SEED, findsBoost } from './boostRules.js';
import { SPIRIT_SEED, isRipe, newTree, payCare, pick, rollPrize, tend, wantsCare } from './spiritRules.js';

const KEY = worldKey('spiritGarden');

const isPlot = (plot) => Number.isInteger(plot) && plot >= 0 && plot < SPIRIT.plots;

function cleanTree(raw) {
  if (!raw || typeof raw !== 'object' || !isPlot(raw.plot)) return null;
  const count = (value, most) => (Number.isInteger(value) ? Math.min(most, Math.max(0, value)) : 0);
  const cares = count(raw.cares, SPIRIT.days);
  return {
    plot: raw.plot,
    cares,
    caredDay: Number.isInteger(raw.caredDay) ? raw.caredDay : null,
    fruit: cares >= SPIRIT.days && raw.fruit === true,
    picks: count(raw.picks, SPIRIT.harvests - 1),
  };
}

const trees = readEntries(KEY, cleanTree);
const store = createStore(KEY, () => trees);
let version = 0;

function changed() {
  version += 1;
  store.save();
}

const ownerAt = (plot) => Object.keys(trees).find((id) => trees[id].plot === plot) ?? null;

export const spiritGarden = {
  get version() {
    return version;
  },
  all() {
    return Object.entries(trees).map(([owner, tree]) => ({ owner, ...tree }));
  },
  treeOf(id) {
    return trees[id] ?? null;
  },
  ownerAt,
  freePlot(rand = Math.random) {
    const taken = new Set(Object.values(trees).map((tree) => tree.plot));
    const free = Array.from({ length: SPIRIT.plots }, (_, plot) => plot).filter((plot) => !taken.has(plot));
    return free.length ? free[Math.floor(rand() * free.length)] : null;
  },
  flyWish(purse) {
    return trees[purse.id] || purse.count(SPIRIT_SEED) > 0 ? SPIRIT.care.firefly : 0;
  },
  plant(purse, plot) {
    if (trees[purse.id] || !isPlot(plot) || ownerAt(plot) !== null || !purse.take(SPIRIT_SEED, 1)) return false;
    trees[purse.id] = newTree(plot);
    changed();
    return true;
  },
  care(purse, day) {
    const tree = trees[purse.id];
    if (!tree || !wantsCare(tree, day) || !payCare(purse)) return false;
    tend(tree, day);
    changed();
    return true;
  },
  harvest(purse) {
    const tree = trees[purse.id];
    if (!tree || !isRipe(tree)) return null;
    const withered = pick(tree);
    if (withered) delete trees[purse.id];
    changed();
    const prize = { ...rollPrize(), boost: findsBoost() ? 1 : 0, picks: tree.picks, withered };
    purse.addDiamonds(prize.diamond);
    purse.addIntellect(prize.intellect);
    purse.add(BOOST_SEED, prize.boost);
    if (prize.money > 0) economy.reward(purse, prize.money);
    return prize;
  },
};
