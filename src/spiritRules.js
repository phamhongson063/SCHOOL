import { MIND, SPIRIT, growDays } from './config.js';
import { LAMP_SAVING } from './fireflyRules.js';

export const SPIRIT_SEED = 'spiritSeed';

const PRIZE_KINDS = Object.keys(SPIRIT.prizes);
const PRIZE_SHARE = SPIRIT.jackpot + (1 - SPIRIT.jackpot) / PRIZE_KINDS.length;

export const seedOdds = (crop) => growDays(crop) * 24 * SPIRIT.seedPerHour;

export const findsSeed = (crop, rand = Math.random) => rand() < seedOdds(crop);

export const grown = (tree) => tree.cares >= SPIRIT.days;

const rested = (tree, day) => tree.caredDay === null || day > tree.caredDay;

export const isRipe = (tree) => tree.fruit;

export const wantsCare = (tree, day) => !tree.fruit && rested(tree, day);

export const needOf = (tree, day) => (isRipe(tree) ? 'ripe' : wantsCare(tree, day) ? 'care' : null);

export const progressOf = (tree) => (grown(tree) ? tree.picks / SPIRIT.harvests : tree.cares / SPIRIT.days);

export const newTree = (plot) => ({ plot, cares: 0, caredDay: null, fruit: false, picks: 0 });

export function tend(tree, day) {
  if (grown(tree)) tree.fruit = true;
  else tree.cares += 1;
  tree.caredDay = day;
}

export function pick(tree) {
  tree.fruit = false;
  tree.picks += 1;
  return tree.picks >= SPIRIT.harvests;
}

export const canPayCare = (purse) => Object.entries(SPIRIT.care).every(([item, count]) => purse.count(item) >= count);

export function payCare(purse) {
  if (!canPayCare(purse)) return false;
  purse.take('firefly', SPIRIT.care.firefly);
  purse.payDiamonds(SPIRIT.care.diamond);
  purse.payIntellect(SPIRIT.care.intellect);
  return true;
}

export function rollPrize(rand = Math.random) {
  if (rand() < SPIRIT.jackpot) return { ...SPIRIT.prizes, jackpot: true };
  const kind = PRIZE_KINDS[Math.floor(rand() * PRIZE_KINDS.length)];
  return { diamond: 0, intellect: 0, money: 0, [kind]: SPIRIT.prizes[kind], jackpot: false };
}

export function prizeWorth({ need, diligence }) {
  const { money, intellect, diamond } = SPIRIT.prizes;
  return PRIZE_SHARE * (money * need + (intellect * MIND.intellectValue + diamond * MIND.diamondValue) * diligence);
}

export function careCost(diligence) {
  const { firefly, intellect, diamond } = SPIRIT.care;
  return (firefly * LAMP_SAVING * MIND.energyCoin + intellect * MIND.intellectValue + diamond * MIND.diamondValue) * diligence;
}

export function careWorth(tree, { need, diligence }) {
  const harvest = prizeWorth({ need, diligence });
  if (tree && grown(tree)) return harvest;
  return (SPIRIT.harvests * Math.max(0, harvest - careCost(diligence))) / SPIRIT.days;
}

export const careOdds = ({ worth, cost, fresh }) => (worth > 0 ? (fresh * worth) / (worth + cost) : 0);
