import { PET } from './config.js';
import { clamp } from './math.js';
import { lineOf } from './petRules.js';

const RULES = PET.raid.call;

const aimOf = ({ form, next, fierce, spirit }) => {
  if (next) return next;
  if (form === 'cub') return 'grown';
  const line = lineOf(form);
  if (line) return line[line.indexOf(form) + 1] ?? null;
  return fierce > spirit ? 'fierce' : 'spirit';
};

export function raidHunger(pet, { stock, cards }) {
  const aim = aimOf(pet);
  const costs = Object.entries(aim ? PET.evolveCost[aim] : {});
  const stones = costs.length ? costs.reduce((sum, [stone, need]) => sum + clamp(1 - stock(stone) / need, 0, 1), 0) / costs.length : 0;
  const { stone, card, level } = RULES.wants;
  return stone * stones + card * clamp(1 - cards / RULES.enoughCards, 0, 1) + level * (pet.lv < PET.exp.most ? 1 : 0);
}

export const wealthOf = (wealth, comfort) => clamp(wealth / (comfort * RULES.rich), 0, 1);

export function raidCallOdds({ heart, hunger, riches, stake, crew }) {
  if (stake >= 1) return 0;
  const { base, hunger: byHunger, riches: byRiches, lonely, pinch, most, crew: enough } = RULES;
  const pull = base + byHunger * hunger + byRiches * riches + lonely * clamp(1 - crew / enough, 0, 1);
  return clamp(heart * pull * (1 - clamp(stake * (1 + pinch * (1 - riches)), 0, 1)), 0, most);
}

export const rankStake = (place, count) => RULES.stake.show[0] + (RULES.stake.show[1] - RULES.stake.show[0]) * (count > 1 ? clamp(1 - place / (count - 1), 0, 1) : 1);
