import { PRODUCE_MEAL } from './config.js';
import { afterTax, energyCost } from './profitRules.js';

const mealsOf = (entries, priceFor) =>
  entries
    .map(([item, count]) => {
      const energy = PRODUCE_MEAL.energy[item] ?? 0;
      return { item, count, energy, gain: energyCost(energy) - afterTax(priceFor(item)) };
    })
    .filter(({ energy, gain }) => energy > 0 && gain > 0);

export const mealChoices = ({ entries, priceFor, room }) => mealsOf(entries, priceFor).filter(({ energy }) => energy <= room);

export function larderOf(entries, priceFor) {
  let room = PRODUCE_MEAL.perDay;
  const kept = {};
  for (const { item, count, energy } of mealsOf(entries, priceFor).sort((a, b) => b.gain / b.energy - a.gain / a.energy)) {
    const units = Math.min(count, Math.floor(room / energy));
    if (units < 1) continue;
    kept[item] = units;
    room -= units * energy;
  }
  return kept;
}
