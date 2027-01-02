import { DAY_MINUTES, dayOf } from './clock.js';
import { PET } from './config.js';
import { clamp } from './math.js';
import { pickWeighted } from './lifeRules.js';

export const PET_ICON = { feed: '🍖', stroke: '💗', evolve: '✨', level: '⬆️', card: '🎴' };

export const LINES = { fierce: ['fierce', 'warlord', 'overlord'], spirit: ['spirit', 'celestial', 'divine'] };
export const PET_FORMS = ['cub', 'grown', ...LINES.fierce, ...LINES.spirit];
export const lineOf = (form) => Object.values(LINES).find((line) => line.includes(form)) ?? null;
const afterForm = (form) => {
  const line = lineOf(form);
  return line?.[line.indexOf(form) + 1] ?? null;
};
export const FORM_NEEDS = {
  grown: { bond: PET.evolve.grown, lv: PET.evolve.levels[0] },
  fierce: { bond: PET.evolve.final, lv: PET.evolve.levels[1] },
  spirit: { bond: PET.evolve.final, lv: PET.evolve.levels[1] },
  warlord: { bond: PET.evolve.apex, lv: PET.evolve.levels[2] },
  celestial: { bond: PET.evolve.apex, lv: PET.evolve.levels[2] },
  overlord: { bond: PET.evolve.apex, lv: PET.evolve.levels[3] },
  divine: { bond: PET.evolve.apex, lv: PET.evolve.levels[3] },
};
export const heartLevel = (bond) => PET.levels.findIndex((least) => least >= bond);
export const isFinal = (form) => lineOf(form)?.at(-1) === form;
const PATHS = ['fierce', 'spirit'];

const MAX_BOND = PET.levels.at(-1);
const round = (value) => Math.round(value * 1000) / 1000;

export const rollCoat = (rand = Math.random) => pickWeighted(Object.entries(PET.coats).map(([coat, weight]) => ({ coat, weight })), rand).coat;

export const rollStars = (rand = Math.random) => pickWeighted(PET.stars.map((weight, i) => ({ stars: i + 1, weight })), rand).stars;

const freshPath = () => ({ fierce: 0, spirit: 0, day: null, today: { fierce: 0, spirit: 0 } });

export function cleanPath(raw) {
  const path = freshPath();
  const amount = (value) => (Number.isFinite(value) && value >= 0 ? value : 0);
  for (const way of PATHS) {
    path[way] = amount(raw?.[way]);
    path.today[way] = Math.min(PET.evolve.pathCap, amount(raw?.today?.[way]));
  }
  path.day = Number.isInteger(raw?.day) ? raw.day : null;
  return path;
}

export const newPet = ({ no, species, now, rand = Math.random }) => ({
  no,
  species,
  name: PET.names[Math.floor(rand() * PET.names.length)],
  coat: rollCoat(rand),
  stars: rollStars(rand),
  at: now,
  fullness: PET.hungryBelow + (PET.full - PET.hungryBelow) / 2,
  bond: 0,
  strokes: { day: null, count: 0 },
  study: { day: null, gain: 0 },
  form: 'cub',
  element: null,
  restUntil: 0,
  restFrom: 0,
  pickup: false,
  health: { share: 1, at: now },
  care: null,
  board: null,
  lv: 1,
  exp: 0,
  gained: { day: null, exp: 0, by: {} },
  starter: false,
  skills: {},
  tree: {},
  path: freshPath(),
});

export const petName = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, PET.nameLength).trim();

const addBond = (pet, gain) => {
  pet.bond = round(clamp(pet.bond + gain, 0, MAX_BOND));
};

export function settlePet(pet, now) {
  if (!(now > pet.at)) return;
  const hours = (now - pet.at) / 60;
  const starving = Math.max(0, hours - pet.fullness / PET.drainPerHour);
  pet.fullness = round(Math.max(0, pet.fullness - hours * PET.drainPerHour));
  addBond(pet, -starving * PET.starveLoss);
  pet.at = now;
}

export const isHungry = (pet) => pet.fullness < PET.hungryBelow;

export const eats = (item) => PET.foods[item] > 0;

const isWounded = (pet, now) => 1 - healthOf(pet, now) >= PET.health.least;
export const takesFood = (pet, now) => !(pet.restUntil > now) && !inCare(pet, now) && (pet.fullness < PET.feedBelow || isWounded(pet, now));
export const foodHeal = (item) => PET.foods[item] * PET.health.perFood;

export function feedPet(pet, item, now) {
  if (!eats(item) || !takesFood(pet, now)) return 0;
  const health = healthOf(pet, now);
  const healed = Math.min(1 - health, foodHeal(item));
  if (healed > 0) pet.health = { share: round(health + healed), at: now };
  const before = pet.fullness;
  pet.fullness = round(Math.min(PET.full, before + PET.foods[item]));
  const eaten = pet.fullness - before;
  addBond(pet, eaten * PET.feedBond);
  return eaten + healed * 100;
}

export const strokesLeft = (pet, day) => PET.strokes - (pet.strokes.day === day ? pet.strokes.count : 0);

export function strokePet(pet, day) {
  if (strokesLeft(pet, day) <= 0) return false;
  pet.strokes = { day, count: PET.strokes - strokesLeft(pet, day) + 1 };
  addBond(pet, PET.strokeBond);
  return true;
}

export function studyWithPet(pet, minutes, day) {
  const gained = pet.study.day === day ? pet.study.gain : 0;
  const gain = Math.min(minutes * PET.studyBond, PET.studyBondCap - gained);
  if (!(gain > 0)) return 0;
  pet.study = { day, gain: round(gained + gain) };
  addBond(pet, gain);
  return gain;
}

export function leanPet({ path }, way, amount, day) {
  if (path.day !== day) {
    path.day = day;
    path.today = { fierce: 0, spirit: 0 };
  }
  const gain = Math.min(amount, PET.evolve.pathCap - path.today[way]);
  if (!(gain > 0)) return 0;
  path.today[way] = round(path.today[way] + gain);
  path[way] = round(path[way] + gain);
  return gain;
}

export const expNeeded = (lv) => lv * PET.exp.step;
export const EXP_BANK = (PET.exp.step * PET.exp.most * (PET.exp.most - 1)) / 2;
export const raiseCost = (lv) => PET.raise.stones.find(({ below }) => lv < below)?.count ?? 0;
export const canRaise = ({ lv, exp }) => lv < PET.exp.most && exp >= expNeeded(lv);

export function raiseLevel(pet) {
  if (!canRaise(pet)) return false;
  pet.exp = round(pet.exp - expNeeded(pet.lv));
  pet.lv += 1;
  if (pet.lv >= PET.exp.most) pet.exp = 0;
  return true;
}

export const raiseOdds = ({ delays, fresh }) => PET.raise.villagerOdds * (delays ? PET.raise.saving : 1) * fresh;

export function expRoom({ gained, lv }, day, source) {
  if (lv >= PET.exp.most) return 0;
  const cap = PET.exp.caps[source] ?? 0;
  return gained.day === day ? Math.max(0, Math.min(PET.exp.perDay - gained.exp, cap - (gained.by[source] ?? 0))) : Math.min(PET.exp.perDay, cap);
}

export function trainPet(pet, amount, day, source) {
  const gain = Math.min(amount, expRoom(pet, day, source));
  if (pet.gained.day !== day) pet.gained = { day, exp: 0, by: {} };
  const { gained } = pet;
  if (!(gain > 0)) return { gain: 0, ready: false };
  const before = canRaise(pet);
  gained.exp = round(gained.exp + gain);
  gained.by[source] = round((gained.by[source] ?? 0) + gain);
  pet.exp = round(pet.exp + gain);
  return { gain, ready: !before && canRaise(pet) };
}

export function eventExp(kind, score, champion = false) {
  const { join, most, per, champion: crown } = PET.exp.events;
  return Math.min(most, join + Math.floor(Math.max(0, score) / per[kind]) + (champion ? crown : 0));
}

export function rollStones(species, rand = Math.random) {
  const { stones, branchStone } = PET.species[species];
  const found = { evolve: stones };
  if (rand() < branchStone) found[rand() < 0.5 ? 'fierce' : 'spirit'] = 1;
  return found;
}

export function nextForm({ form, bond, path, lv }) {
  const next = form === 'cub' ? 'grown' : form === 'grown' ? (path.fierce > path.spirit ? 'fierce' : 'spirit') : afterForm(form);
  return !!next && bond >= FORM_NEEDS[next].bond && lv >= FORM_NEEDS[next].lv ? next : null;
}

export const levelOf = (bond) => PET.levels.findLastIndex((least) => bond >= least);

export function heartsOf(bond) {
  const level = levelOf(bond);
  const next = PET.levels[level + 1];
  if (next === undefined) return level;
  return level + (bond - PET.levels[level]) / (next - PET.levels[level]);
}

export const adoptOdds = ({ wealth, comfort, share, owned }) => (PET.adopt.perHour * clamp(wealth / comfort, 0, 1) * clamp(1 - share / PET.adopt.share, 0, 1)) / (1 + owned * 3);

export const isBoarding = ({ board }) => board?.left > 0;

export const canBoard = (pet, day) => pet.lv < PET.exp.most && !isBoarding(pet) && pet.board?.bought !== day;

export function boardPet(pet, now) {
  const day = dayOf(now);
  const same = pet.board?.day === day;
  pet.board = { left: PET.board.exp, at: now, bought: day, day, grown: same ? pet.board.grown : 0 };
}

export function growBoarder(pet, now) {
  const { board } = pet;
  const step = 60 / PET.board.perHour;
  let gained = 0;
  while (isBoarding(pet) && board.at + step <= now) {
    const day = dayOf(board.at + step);
    if (board.day !== day) Object.assign(board, { day, grown: 0 });
    if (pet.lv >= PET.exp.most) {
      board.left = 0;
      break;
    }
    if (board.grown >= PET.board.exp || !(trainPet(pet, 1, day, 'board').gain > 0)) {
      board.at = Math.max(board.at, (day + 1) * DAY_MINUTES);
      continue;
    }
    board.at += step;
    board.left -= 1;
    board.grown += 1;
    gained += 1;
  }
  return gained;
}

export function boardOdds({ wealth, comfort, thrift, lv, fresh }) {
  const { fee, budget, villagerPerHour } = PET.board;
  return villagerPerHour * clamp(wealth / comfort, 0, 1) * Math.exp(-(fee * (1 + thrift)) / budget) * (1 - lv / PET.exp.most) * fresh;
}

export const altarOdds = (walk) => PET.evolve.villagerOdds * clamp(1 - walk / PET.evolve.far, 0, 1);

export const inCare = ({ care }, now) => !!care && now < care.to;

const mend = ({ share, at }, now) => clamp(share + Math.max(0, now - at) / PET.health.minutes, 0, 1);

export function healthOf({ health, care }, now) {
  if (!care || now <= care.from) return mend(health, now);
  if (now >= care.to) return 1;
  const start = mend(health, care.from);
  return start + ((1 - start) * (now - care.from)) / (care.to - care.from);
}

export function woundPet(pet, share, now) {
  pet.health = { share: round(clamp(share, 0, 1)), at: now };
  pet.care = null;
}

export function carePlan(pet, now, pods) {
  const health = healthOf(pet, now);
  if (inCare(pet, now) || 1 - health < PET.health.least) return null;
  const pod = pods.indexOf(Math.min(...pods));
  const from = Math.max(now, pods[pod]);
  const need = 1 - healthOf(pet, from);
  const to = from + Math.max(1, Math.ceil(need * PET.care.minutes));
  const saves = now + (1 - health) * PET.health.minutes - to;
  return saves >= 1 ? { pod, from, to, saves, fee: Math.max(1, Math.ceil(need * PET.care.fee)) } : null;
}

export function careOdds({ saves, fee, wealth, comfort, thrift, walk, urgent, fresh }) {
  const { minutes, budget, far, calm, most } = PET.care;
  const worth = clamp(saves / (PET.health.minutes - minutes), 0, 1);
  const pinch = Math.exp(-(fee * (1 + thrift)) / budget) * clamp(wealth / comfort, 0, 1);
  return Math.min(most, worth * Math.sqrt(pinch) * clamp(1 - walk / far, 0, 1) * (urgent ? 1 : calm) * fresh * 1.5);
}

export const feedOdds = ({ fullness, health }) => clamp(Math.max((PET.feedBelow - fullness) / (PET.feedBelow - PET.hungryBelow), (1 - health) * 1.2), 0, 1);

export const foodWeight = (item, price, thrift) => PET.foods[item] * Math.exp(-(price * (1 + thrift)) / PET.budget);

export const leadWeight = ({ hearts, stars, lv }) => 1 + hearts + stars * 0.5 + lv * 0.1;

export const salePrice = ({ species, coat, stars, starter }) => (starter ? 0 : Math.round(PET.sale.stars[stars - 1] * PET.sale.coats[coat] * PET.species[species].price));

export const wildPrice = (species) => Math.round(PET.sale.wild * PET.species[species].price);

export function wildSaleOdds({ need, canAppraise, wanted, fresh }) {
  const { keen, stuck, wanted: hold, most } = PET.sale.wildOdds;
  return clamp((canAppraise ? keen : stuck) * need * (wanted ? hold : 1), 0, most) * fresh;
}

export const sellOdds = ({ stars, hearts, need }) => clamp((3 - stars) * 0.25 * need - hearts * 0.2, 0, 0.8);

export const catchesAt = ({ lv }) => lv >= PET.wild.levels[0] && lv <= PET.wild.levels[1];

export function wildSpecies(roll, night) {
  const options = Object.entries(PET.species).filter(([, species]) => night || !species.nightOnly);
  return pickWeighted(options.map(([species, { weight }]) => ({ species, weight })), () => roll).species;
}
