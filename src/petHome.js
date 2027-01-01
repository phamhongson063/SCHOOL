import { PET } from './config.js';
import { dayOf, gameNow } from './clock.js';
import { createStore, readEntries, readSaved } from './persist.js';
import { worldKey } from './saveKeys.js';
import { economy } from './economy.js';
import { certify } from './certify.js';
import { charmId, stoneId, wildPetId } from './inventory.js';
import { onTrained } from './training.js';
import { petQuota } from './petQuota.js';
import { studyTime } from './studyTime.js';
import { traits } from './traits.js';
import { rankOf, skillsOf } from './petSkills.js';
import { PET_FORMS, cleanPath, expNeeded, feedPet, heartsOf, isHungry, leanPet, levelOf, newPet, nextForm, petName, rollStones, salePrice, settlePet, strokePet, strokesLeft, studyWithPet, takesFood, trainPet } from './petRules.js';

const KEY = worldKey('pets');
const SPECIES = Object.keys(PET.species);

const within = (value, most) => Number.isFinite(value) && value >= 0 && value <= most;
const dayMark = (value) => (Number.isInteger(value) ? value : null);

function cleanPet(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.no) || !SPECIES.includes(raw.species) || !Number.isFinite(raw.at)) return null;
  const pet = newPet({ no: raw.no, species: raw.species, now: raw.at });
  pet.name = petName(raw.name) || pet.name;
  if (raw.coat in PET.coats) pet.coat = raw.coat;
  if (Number.isInteger(raw.stars) && raw.stars >= 1 && raw.stars <= PET.stars.length) pet.stars = raw.stars;
  if (within(raw.fullness, PET.full)) pet.fullness = raw.fullness;
  if (within(raw.bond, PET.levels.at(-1))) pet.bond = raw.bond;
  pet.strokes = { day: dayMark(raw.strokes?.day), count: within(raw.strokes?.count, PET.strokes) ? Math.floor(raw.strokes.count) : 0 };
  pet.study = { day: dayMark(raw.study?.day), gain: within(raw.study?.gain, PET.studyBondCap) ? raw.study.gain : 0 };
  if (PET_FORMS.includes(raw.form)) pet.form = raw.form;
  pet.path = cleanPath(raw.path);
  if (Number.isFinite(raw.restUntil)) pet.restUntil = raw.restUntil;
  if (Number.isInteger(raw.lv) && raw.lv >= 1 && raw.lv <= PET.exp.most) pet.lv = raw.lv;
  if (within(raw.exp, expNeeded(pet.lv))) pet.exp = raw.exp;
  pet.gained = { day: dayMark(raw.gained?.day), exp: within(raw.gained?.exp, PET.exp.perDay) ? raw.gained.exp : 0 };
  pet.starter = raw.starter === true;
  pet.skills = Object.fromEntries(Object.entries(raw.skills ?? {}).filter(([, rank]) => Number.isInteger(rank) && rank > 0 && rank <= PET.skill.most));
  return pet;
}

function cleanHome(raw) {
  if (!Array.isArray(raw?.pets)) return null;
  const list = raw.pets.map(cleanPet).filter(Boolean).slice(0, PET.keep);
  const guest = cleanPet(raw.guest);
  if (!list.length && !guest) return null;
  return { lead: list.some((pet) => pet.no === raw.lead) ? raw.lead : null, pets: list, guest };
}

const homes = readEntries(KEY, cleanHome);
const store = createStore(KEY, () => homes);
const listeners = [];
const GIVEN_KEY = worldKey('petStarters');
const given = new Set(readSaved(GIVEN_KEY));
const givenStore = createStore(GIVEN_KEY, () => [...given]);

const listOf = (id) => homes[id]?.pets ?? [];
const petOf = (id, no) => listOf(id).find((pet) => pet.no === no) ?? null;
const guestOf = (id) => homes[id]?.guest ?? null;
const unopened = (purse) => SPECIES.reduce((sum, species) => sum + purse.count(wildPetId(species)), 0);

function leadOf(id, now) {
  const pet = petOf(id, homes[id]?.lead);
  if (pet) settlePet(pet, now);
  return pet;
}

function changed(id, kind) {
  store.save();
  for (const listener of listeners) listener(id, kind);
}

const viewOf = (pet, now) => ({
  no: pet.no,
  species: pet.species,
  name: pet.name,
  coat: pet.coat,
  stars: pet.stars,
  fullness: pet.fullness,
  bond: pet.bond,
  level: levelOf(pet.bond),
  hearts: heartsOf(pet.bond),
  hungry: isHungry(pet),
  takesFood: takesFood(pet),
  strokesLeft: strokesLeft(pet, dayOf(now)),
  price: salePrice(pet),
  form: pet.form,
  next: nextForm(pet),
  lv: pet.lv,
  expShare: pet.lv >= PET.exp.most ? 1 : pet.exp / expNeeded(pet.lv),
  starter: pet.starter,
  skills: { ...pet.skills },
  fierce: pet.path.fierce,
  spirit: pet.path.spirit,
  restLeft: Math.max(0, pet.restUntil - now),
});

function settleIn(home, pet, now) {
  pet.at = now;
  home.pets.push(pet);
  home.lead ??= pet.no;
}

function admit(id, species, now, starter = false) {
  const home = (homes[id] ??= { lead: null, pets: [], guest: null });
  const pet = newPet({ no: Math.max(0, ...home.pets.map((item) => item.no), home.guest?.no ?? 0) + 1, species, now });
  pet.starter = starter;
  if (home.pets.length < PET.keep) settleIn(home, pet, now);
  else home.guest = pet;
  changed(id, 'admit');
  return viewOf(pet, now);
}

const CHARMS = Object.keys(PET.charms);

function dismiss(id, no) {
  const home = homes[id];
  if (home.guest?.no === no) home.guest = null;
  else home.pets = home.pets.filter((pet) => pet.no !== no);
  if (home.lead === no) home.lead = null;
  if (!home.pets.length && !home.guest) delete homes[id];
}

export const pets = {
  count: (id) => listOf(id).length,
  view(id, now = gameNow()) {
    const pet = leadOf(id, now);
    return pet && viewOf(pet, now);
  },
  list(id, now = gameNow()) {
    leadOf(id, now);
    return listOf(id).map((pet) => ({ ...viewOf(pet, now), lead: pet.no === homes[id].lead }));
  },
  unopened,
  guest(id, now = gameNow()) {
    const pet = guestOf(id);
    return pet && viewOf(pet, now);
  },
  full: (id) => listOf(id).length >= PET.keep,
  wantsStarter: (purse) => !listOf(purse.id).length && !guestOf(purse.id) && !unopened(purse),
  claimStarter(purse, species, now = gameNow()) {
    if (!PET.starters.includes(species) || !pets.wantsStarter(purse)) return null;
    if (!given.has(purse.id)) purse.add(charmId('paper'), PET.starterCharms);
    given.add(purse.id);
    givenStore.save();
    return admit(purse.id, species, now, true);
  },
  charms: (purse) => CHARMS.flatMap((charm) => Array(purse.count(charmId(charm))).fill(charm)),
  buyCharm(purse, charm) {
    const spec = PET.charms[charm];
    if (!spec || !purse.spend(spec.price)) return false;
    economy.collect(spec.price, purse.id, 'pet');
    purse.add(charmId(charm), 1);
    return true;
  },
  tire(id, now = gameNow()) {
    const pet = leadOf(id, now);
    if (!pet) return;
    pet.restUntil = now + PET.battle.restMinutes;
    changed(id, 'tire');
  },
  appraise(purse, now = gameNow(), species = SPECIES.find((id) => purse.count(wildPetId(id)) > 0)) {
    if (!species || !(purse.count(wildPetId(species)) > 0) || guestOf(purse.id) || !purse.spend(PET.fee)) return null;
    economy.collect(PET.fee, purse.id, 'pet');
    purse.take(wildPetId(species), 1);
    return admit(purse.id, species, now);
  },
  keepGuest(id, now = gameNow()) {
    const home = homes[id];
    if (!home?.guest || home.pets.length >= PET.keep) return false;
    settleIn(home, home.guest, now);
    home.guest = null;
    changed(id, 'keep');
    return true;
  },
  catchesLeft: (id, now = gameNow()) => petQuota.left(id, 'caught', dayOf(now)),
  salesLeft: (id, now = gameNow()) => petQuota.left(id, 'sold', dayOf(now)),
  capture(purse, species, now = gameNow()) {
    if (!petQuota.take(purse.id, 'caught', 1, dayOf(now))) return false;
    purse.add(wildPetId(species), 1);
    return true;
  },
  sell(purse, no, now = gameNow()) {
    const { id } = purse;
    const pet = guestOf(id)?.no === no ? guestOf(id) : petOf(id, no);
    if (!pet) return null;
    const price = salePrice(pet);
    if (price > 0) {
      if (!pets.salesLeft(id, now) || !economy.payOut(price, purse, 'pet')) return null;
      petQuota.take(id, 'sold', 1, dayOf(now));
    }
    dismiss(id, no);
    changed(id, 'sell');
    return price;
  },
  bench: (id, now = gameNow()) => pets.list(id, now).filter((pet) => !pet.lead && !(pet.restLeft > 0)),
  lead(id, no, now = gameNow()) {
    const home = homes[id];
    if (!home || home.lead === no || (no !== null && !petOf(id, no))) return false;
    leadOf(id, now);
    home.lead = no;
    const next = petOf(id, no);
    if (next) next.at = now;
    changed(id, 'lead');
    return true;
  },
  rename(id, no, text) {
    const name = petName(text);
    const pet = petOf(id, no);
    if (!pet || !name || name === pet.name) return false;
    pet.name = name;
    changed(id, 'name');
    return true;
  },
  feed(purse, item, now = gameNow()) {
    const pet = leadOf(purse.id, now);
    if (!pet || !takesFood(pet) || !(PET.foods[item] > 0) || !purse.take(item, 1)) return 0;
    const eaten = feedPet(pet, item);
    changed(purse.id, 'feed');
    return eaten;
  },
  stroke(id, now = gameNow()) {
    const pet = leadOf(id, now);
    if (!pet || !strokePet(pet, dayOf(now))) return false;
    changed(id, 'stroke');
    return true;
  },
  skills(id, now = gameNow()) {
    const pet = pets.view(id, now);
    return pet ? skillsOf(pet).map((skill) => ({ ...skill, full: skill.rank >= PET.skill.most })) : [];
  },
  raiseSkill(id, skillId, now = gameNow()) {
    const pet = leadOf(id, now);
    if (!pet || !pets.skills(id, now).some((skill) => skill.id === skillId && !skill.full)) return false;
    pet.skills[skillId] = rankOf(pet, skillId) + 1;
    changed(id, 'skill');
    return true;
  },
  evolveNeeds(purse, now = gameNow()) {
    const pet = leadOf(purse.id, now);
    const form = pet && nextForm(pet);
    if (!form) return null;
    const stones = Object.entries(PET.evolveCost[form]).map(([stone, need]) => ({ stone, need, have: purse.count(stoneId(stone)) }));
    return { form, stones, ready: stones.every(({ need, have }) => have >= need) };
  },
  win(purse, species, now = gameNow()) {
    const pet = leadOf(purse.id, now);
    const stones = {};
    for (const [stone, count] of Object.entries(rollStones(species))) {
      const granted = petQuota.take(purse.id, stone === 'evolve' ? 'evolve' : 'branch', count, dayOf(now));
      if (!granted) continue;
      stones[stone] = granted;
      purse.add(stoneId(stone), granted);
    }
    const grown = pet ? trainPet(pet, PET.exp.win, dayOf(now)) : { gain: 0, levels: 0 };
    changed(purse.id, grown.levels > 0 ? 'level' : 'exp');
    return { stones, ...grown };
  },
  prize(purse, stones, exp, now = gameNow()) {
    for (const [stone, count] of Object.entries(stones)) purse.add(stoneId(stone), count);
    const pet = leadOf(purse.id, now);
    const grown = pet ? trainPet(pet, exp, dayOf(now)) : { gain: 0, levels: 0 };
    changed(purse.id, grown.levels > 0 ? 'level' : 'exp');
    return grown;
  },
  evolve(purse, now = gameNow()) {
    const { id } = purse;
    const needs = pets.evolveNeeds(purse, now);
    if (!needs?.ready) return null;
    for (const { stone, need } of needs.stones) purse.take(stoneId(stone), need);
    const { form } = needs;
    leadOf(id, now).form = form;
    changed(id, 'evolve');
    return form;
  },
  onChange(listener) {
    listeners.push(listener);
  },
};

function teach(id, amount) {
  const now = gameNow();
  const pet = leadOf(id, now);
  if (!pet) return;
  const { gain, levels } = trainPet(pet, amount, dayOf(now));
  if (gain > 0) changed(id, levels > 0 ? 'level' : 'exp');
}

certify.onPass((id, deck, kind) => teach(id, PET.exp[kind] ?? 0));
onTrained((id, minutes) => teach(id, minutes * PET.exp.perMinute));
studyTime.onAdd((id, minutes) => teach(id, minutes * PET.exp.perMinute));
studyTime.onAdd((id, minutes) => {
  const now = gameNow();
  const pet = leadOf(id, now);
  if (!pet) return;
  const day = dayOf(now);
  const bonded = studyWithPet(pet, minutes, day);
  const leaned = leanPet(pet, 'spirit', minutes * PET.evolve.studyPath, day);
  if (bonded > 0 || leaned > 0) changed(id, 'study');
});

traits.onTrain((id, kind, effort) => {
  if (kind !== 'hunt') return;
  const now = gameNow();
  const pet = leadOf(id, now);
  if (pet && leanPet(pet, 'fierce', effort * PET.evolve.huntPath, dayOf(now)) > 0) changed(id, 'hunt');
});
