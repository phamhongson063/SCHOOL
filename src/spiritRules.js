import { MIND, SPIRIT, growDays } from './config.js';
import { LAMP_SAVING } from './fireflyRules.js';

export const SPIRIT_SEED = 'spiritSeed';

const PRIZE_KINDS = Object.keys(SPIRIT.prizes);
const PRIZE_SHARE = SPIRIT.jackpot + (1 - SPIRIT.jackpot) / PRIZE_KINDS.length;

export const seedOdds = (crop) => growDays(crop) * 24 * SPIRIT.seedPerHour;

export const findsSeed = (crop, rand = Math.random) => rand() < seedOdds(crop);

export const grown = (tree) => tree.cares >= SPIRIT.days;

const rested = (tree, day) => tree.caredDay === null || day > tree.caredDay;

export const isRipe = (tree, day) => grown(tree) && rested(tree, day);

export const wantsCare = (tree, day) => !grown(tree) && rested(tree, day);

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

export const careOdds = ({ worth, cost, fresh }) => (worth > 0 ? (fresh * worth) / (worth + cost) : 0);
