import { ENERGY, FISH, FISHING, MIND, RODS, TRAITS } from './config.js';
import { minuteOfDay } from './clock.js';
import { clamp } from './math.js';

const BAIT_PER_CAST = FISHING.baitPack / FISHING.baitPerPack;
const BEST_FIRST = Object.keys(RODS).sort((a, b) => RODS[b].luck - RODS[a].luck);
const [SKILL_LOW, SKILL_HIGH] = TRAITS.skill;

const weightOf = (fish, luck) => fish.weight * (fish.rare ? luck : 1);
const totalWeight = (luck) => Object.values(FISH).reduce((sum, fish) => sum + weightOf(fish, luck), 0);

function nightLuck(minutes) {
  const at = minuteOfDay(minutes);
  const [from, to] = FISHING.nightHours;
  return at >= from || at < to ? FISHING.nightLuck : 1;
}

export const rodOf = (purse) => BEST_FIRST.find((rod) => purse.count(rod) > 0) ?? null;

export const biteSeconds = (rod) => FISHING.biteSeconds * (RODS[rod]?.wait ?? 1);

export const castSeconds = (rod) => MIND.castSeconds - FISHING.biteSeconds + biteSeconds(rod);

export const betterRods = (current) => BEST_FIRST.filter((rod) => RODS[rod].luck > (RODS[current]?.luck ?? 0));

export const skillLuck = (skill) => 1 + FISHING.skillLuck * clamp((skill - SKILL_LOW) / (SKILL_HIGH - SKILL_LOW), 0, 1);

export const fishLuck = (skill, rod) => skillLuck(skill) * RODS[rod].luck;

export function rollFish(minutes, luck, rand = Math.random) {
  const odds = luck * nightLuck(minutes);
  let roll = rand() * totalWeight(odds);
  for (const [id, fish] of Object.entries(FISH)) if ((roll -= weightOf(fish, odds)) <= 0) return id;
  return Object.keys(FISH)[0];
}

export function payCast(purse) {
  const rod = rodOf(purse);
  if (!rod || purse.count('bait') < 1 || !purse.spendEnergy(ENERGY.costs.fish)) return null;
  purse.take('bait', 1);
  return { rod, broke: purse.wearRod(rod) };
}

export const soldRate = (sold) => FISHING.sellTiers.find(([least]) => sold >= least)?.[1] ?? 1;

const catchValue = (luck) => Object.values(FISH).reduce((sum, fish) => sum + fish.price * weightOf(fish, luck), 0) / totalWeight(luck);

export function castGain({ skill, rod, rate }) {
  if (!rod) return 0;
  return skill * catchValue(fishLuck(skill, rod)) * rate - BAIT_PER_CAST;
}

const wearCost = (rod) => (RODS[rod]?.casts ? RODS[rod].price / RODS[rod].casts : 0);

export function rodAppeal({ skill, rod, current, rate }) {
  const extra = castGain({ skill, rod, rate }) - castGain({ skill, rod: current, rate }) + wearCost(current);
  return Math.max(0, (extra * (RODS[rod].casts ?? 0)) / RODS[rod].price - 1);
}
