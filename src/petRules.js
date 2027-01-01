import { PET } from './config.js';
import { clamp } from './math.js';
import { pickWeighted } from './lifeRules.js';

export const PET_ICON = { feed: '🍖', stroke: '💗', evolve: '✨', card: '🎴' };

export const PET_FORMS = ['cub', 'grown', 'fierce', 'spirit'];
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
  restUntil: 0,
  lv: 1,
  exp: 0,
  gained: { day: null, exp: 0 },
  starter: false,
  skills: {},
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

export const takesFood = (pet) => pet.fullness < PET.feedBelow;

export function feedPet(pet, item) {
  if (!eats(item) || !takesFood(pet)) return 0;
  const before = pet.fullness;
  pet.fullness = round(Math.min(PET.full, before + PET.foods[item]));
  const eaten = pet.fullness - before;
  addBond(pet, eaten * PET.feedBond);
  return eaten;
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

export function trainPet(pet, amount, day) {
  if (pet.gained.day !== day) pet.gained = { day, exp: 0 };
  const gain = Math.min(amount, PET.exp.perDay - pet.gained.exp);
  if (!(gain > 0) || pet.lv >= PET.exp.most) return { gain: 0, levels: 0 };
  pet.gained.exp = round(pet.gained.exp + gain);
  pet.exp = round(pet.exp + gain);
  const before = pet.lv;
  while (pet.lv < PET.exp.most && pet.exp >= expNeeded(pet.lv)) {
    pet.exp = round(pet.exp - expNeeded(pet.lv));
    pet.lv += 1;
  }
  if (pet.lv >= PET.exp.most) pet.exp = 0;
  return { gain, levels: pet.lv - before };
}

export function rollStones(species, rand = Math.random) {
  const { stones, branchStone } = PET.species[species];
  const found = { evolve: stones };
  if (rand() < branchStone) found[rand() < 0.5 ? 'fierce' : 'spirit'] = 1;
  return found;
}

export function nextForm({ form, bond, path }) {
  if (form === 'cub') return bond >= PET.evolve.grown ? 'grown' : null;
  if (form !== 'grown' || bond < PET.evolve.final) return null;
  return path.fierce > path.spirit ? 'fierce' : 'spirit';
}

export const levelOf = (bond) => PET.levels.findLastIndex((least) => bond >= least);

export function heartsOf(bond) {
  const level = levelOf(bond);
  const next = PET.levels[level + 1];
  if (next === undefined) return level;
  return level + (bond - PET.levels[level]) / (next - PET.levels[level]);
}

export const adoptOdds = ({ wealth, comfort, share, owned }) => (PET.adopt.perHour * clamp(wealth / comfort, 0, 1) * clamp(1 - share / PET.adopt.share, 0, 1)) / (1 + owned * 3);

export const feedOdds = (pet) => clamp((PET.feedBelow - pet.fullness) / (PET.feedBelow - PET.hungryBelow), 0, 1);

export const foodWeight = (item, price, thrift) => PET.foods[item] * Math.exp(-(price * (1 + thrift)) / PET.budget);

export const leadWeight = ({ hearts, stars, lv }) => 1 + hearts + stars * 0.5 + lv * 0.1;

export const salePrice = ({ species, coat, stars, starter }) => (starter ? 0 : Math.round(PET.sale.stars[stars - 1] * PET.sale.coats[coat] * PET.species[species].price));

export const sellOdds = ({ stars, hearts, need }) => clamp((3 - stars) * 0.25 * need - hearts * 0.2, 0, 0.8);

export function wildSpecies(roll, night) {
  const options = Object.entries(PET.species).filter(([, species]) => night || !species.nightOnly);
  return pickWeighted(options.map(([species, { weight }]) => ({ species, weight })), () => roll).species;
}
