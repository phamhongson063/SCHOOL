import { SPIRIT } from './config.js';
import { createStore, readEntries } from './persist.js';
import { worldKey } from './saveKeys.js';
import { economy } from './economy.js';
import { SPIRIT_SEED, grown, isRipe, payCare, rollPrize, wantsCare } from './spiritRules.js';

const KEY = worldKey('spiritGarden');

const isPlot = (plot) => Number.isInteger(plot) && plot >= 0 && plot < SPIRIT.plots;

function cleanTree(raw) {
  if (!raw || typeof raw !== 'object' || !isPlot(raw.plot)) return null;
  const cares = Number.isInteger(raw.cares) ? Math.min(SPIRIT.days, Math.max(0, raw.cares)) : 0;
  return { plot: raw.plot, cares, caredDay: Number.isInteger(raw.caredDay) ? raw.caredDay : null };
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
    const tree = trees[purse.id];
    return (tree ? !grown(tree) : purse.count(SPIRIT_SEED) > 0) ? SPIRIT.care.firefly : 0;
  },
  plant(purse, plot) {
    if (trees[purse.id] || !isPlot(plot) || ownerAt(plot) !== null || !purse.take(SPIRIT_SEED, 1)) return false;
    trees[purse.id] = { plot, cares: 0, caredDay: null };
    changed();
    return true;
  },
  care(purse, day) {
    const tree = trees[purse.id];
    if (!tree || !wantsCare(tree, day) || !payCare(purse)) return false;
    tree.cares += 1;
    tree.caredDay = day;
    changed();
    return true;
  },
  harvest(purse, day) {
    const tree = trees[purse.id];
    if (!tree || !isRipe(tree, day)) return null;
    delete trees[purse.id];
    changed();
    const prize = rollPrize();
    purse.addDiamonds(prize.diamond);
    purse.addIntellect(prize.intellect);
    if (prize.money > 0) economy.reward(purse, prize.money);
    return prize;
  },
};
