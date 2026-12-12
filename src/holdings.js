import { CERTIFY, CROP_ECONOMY, FARMING, VILLAGER } from './config.js';

export const holesWanted = (money) => Math.min(FARMING.villagerHolesMax, FARMING.villagerHoles + Math.floor(Math.max(0, money) / FARMING.holesPerCoins));

export const cheapestSeed = () => Math.min(...Object.values(CROP_ECONOMY).map((economy) => economy.seed));

export const studyReserve = (seated) => (seated ? (CERTIFY.learnFee + CERTIFY.internalFee + CERTIFY.examFee) * VILLAGER.studyReserve : 0);

export const seedGoal = ({ want, owned, open }) => Math.max(0, Math.min(want - owned, open + VILLAGER.seedStock));

export function seedRefill(held, goal) {
  if (held >= goal) return 0;
  if (held > 0 && goal - held < VILLAGER.seedStock) return 0;
  return Math.max(goal, VILLAGER.seedStock) - held;
}

export const renewWorth = ({ seeds, left, reserve, holes }) => seeds + Math.floor(Math.max(0, left - reserve) / cheapestSeed()) >= holes;
