import { APPETITE, BORED, CERTIFY, HUNGER, INTELLECT_GOAL, TRAITS } from './config.js';
import { clamp } from './math.js';

export const sway = (value, up, down, [lo, hi], whim = 0) => clamp(value + up * (hi - value) - down * (value - lo) + whim, lo, hi);

const kindOf = (key) => key.split(':')[0];

const isMark = (mark) => Array.isArray(mark) && mark.length === 2 && mark.every(Number.isFinite) && mark[0] > 0;

export function cleanBored(raw) {
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(Object.entries(raw).filter(([key, mark]) => BORED[kindOf(key)] && isMark(mark)));
}

export function boredLevel(bored, key, now) {
  const mark = bored[key];
  if (!mark) return 0;
  const [level, at] = mark;
  return level * 0.5 ** (Math.max(0, now - at) / BORED[kindOf(key)].halfLife);
}

export function addBored(bored, key, amount, now) {
  const level = boredLevel(bored, key, now) + amount / BORED[kindOf(key)].full;
  bored[key] = [Math.round(level * 1000) / 1000, Math.round(now)];
}

export const freshness = (bored, key, now) => 1 - BORED[kindOf(key)].cut * (1 - Math.exp(-boredLevel(bored, key, now)));

export function pickWeighted(options, rand = Math.random) {
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  if (!(total > 0)) return null;
  let roll = rand() * total;
  for (const option of options) {
    roll -= option.weight;
    if (roll <= 0) return option;
  }
  return options[options.length - 1];
}

const [LEAST_SHARE, MOST_SHARE] = APPETITE.share;

export function mealBudget({ wealth, thrift, frugal }) {
  if (frugal) return APPETITE.least;
  return Math.max(APPETITE.least, wealth * (MOST_SHARE - (MOST_SHARE - LEAST_SHARE) * thrift));
}

export const dishWeight = (food, budget, fresh) => food.energy * Math.exp(-food.price / budget) * fresh;

const [TASTE_LOW, TASTE_HIGH] = TRAITS.taste;

export const strollOdds = (farmTaste) => clamp((TASTE_HIGH - farmTaste) / (TASTE_HIGH - TASTE_LOW), 0, 1);

const near = (distance) => 1 / (1 + distance / HUNGER.reach);

export function lodgeOdds({ meal, mealGap, lodgeGap, price, paid, wealth, comfort, fresh, hoursToNight }) {
  if (!meal) return 1;
  const pull = paid ? HUNGER.paid : HUNGER.lodge * comfort * Math.min(1, wealth / (price * HUNGER.easyNights));
  const dusk = 1 + HUNGER.dusk * Math.exp(-Math.max(0, hoursToNight) / HUNGER.duskHours);
  const lodge = pull * dusk * fresh * near(lodgeGap);
  return lodge / (lodge + near(mealGap));
}

export function intellectGoal(closeness, caution) {
  const from = INTELLECT_GOAL.from * (1 - INTELLECT_GOAL.early * caution);
  const near = closeness.filter((share) => share >= from);
  if (!near.length) return 0;
  const exams = near.reduce((sum, share) => sum + share + (1 - share) * caution, 0);
  return Math.round(CERTIFY.examIntellect * Math.min(exams + caution, 1 + INTELLECT_GOAL.extra * caution));
}
