import { CERTIFY, CROP_ECONOMY, FARMING, VILLAGER } from './config.js';

export const holesWanted = (money) => Math.min(FARMING.villagerHolesMax, FARMING.villagerHoles + Math.floor(Math.max(0, money) / FARMING.holesPerCoins));

const seedPrices = () => Object.values(CROP_ECONOMY).map((economy) => economy.seed);

export const cheapestSeed = () => Math.min(...seedPrices());

export const priciestSeed = () => Math.max(...seedPrices());

export const studyReserve = (seated) => (seated ? (CERTIFY.learnFee + CERTIFY.internalFee + CERTIFY.examFee) * VILLAGER.studyReserve : 0);

export const netFunds = ({ money, savings = 0, debt = 0 }) => money + savings - debt;

export const seedGoal = ({ want, owned, open }) => open + (owned + open < want ? VILLAGER.seedStock : 0);

export function seedRefill(held, goal) {
  if (held >= goal) return 0;
  if (held > 0 && goal - held < VILLAGER.seedStock) return 0;
  return Math.max(goal, VILLAGER.seedStock) - held;
}

export const renewWorth = ({ seeds, left, reserve, holes }) => seeds + Math.floor(Math.max(0, left - reserve) / cheapestSeed()) >= holes;
