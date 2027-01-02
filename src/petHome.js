import { clamp } from './math.js';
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
import { ELEMENTS, bornElement, rollElement } from './petAffinity.js';
import { isMate, starNeeds, starOdds } from './petStars.js';
import { cleanTree, raiseTree, treeLeft, treeSpent } from './petTree.js';
import { EXP_BANK, PET_FORMS, boardPet, canBoard, canRaise, carePlan, catchesAt, cleanPath, expNeeded, expRoom, feedPet, eventExp, growBoarder, healthOf, heartsOf, inCare, isBoarding, isHungry, leanPet, levelOf, newPet, nextForm, petName, raiseCost, raiseLevel, rollStones, salePrice, settlePet, strokePet, strokesLeft, studyWithPet, takesFood, trainPet, wildPrice, woundPet } from './petRules.js';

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
  if (pet.form !== 'cub') pet.element = ELEMENTS.includes(raw.element) ? raw.element : bornElement(pet);
  pet.path = cleanPath(raw.path);
  if (Number.isFinite(raw.restUntil)) pet.restUntil = raw.restUntil;
  pet.restFrom = Number.isFinite(raw.restFrom) ? raw.restFrom : pet.restUntil - PET.battle.restMinutes;
  pet.pickup = raw.pickup === true || (raw.pickup === undefined && pet.restUntil > gameNow());
  const { board } = raw;
  if (board && [board.left, board.bought, board.day, board.grown].every(Number.isInteger) && Number.isFinite(board.at) && within(board.left, PET.board.exp) && within(board.grown, PET.board.exp)) pet.board = { left: board.left, at: board.at, bought: board.bought, day: board.day, grown: board.grown };
  if (within(raw.health?.share, 1) && Number.isFinite(raw.health.at)) pet.health = { share: raw.health.share, at: raw.health.at };
  const { care } = raw;
  if (Number.isFinite(care?.from) && care.to > care.from && care.to - care.from <= PET.care.minutes && Number.isInteger(care.pod) && care.pod >= 0 && care.pod < PET.care.pods) pet.care = { from: care.from, to: care.to, pod: care.pod };
  if (Number.isInteger(raw.lv) && raw.lv >= 1 && raw.lv <= PET.exp.most) pet.lv = raw.lv;
  if (pet.lv < PET.exp.most && within(raw.exp, EXP_BANK)) pet.exp = raw.exp;
  pet.gained = { day: dayMark(raw.gained?.day), exp: within(raw.gained?.exp, PET.exp.perDay) ? raw.gained.exp : 0, by: Object.fromEntries(Object.entries(PET.exp.caps).flatMap(([source, cap]) => (within(raw.gained?.by?.[source], cap) ? [[source, raw.gained.by[source]]] : []))) };
  pet.starter = raw.starter === true;
  pet.skills = Object.fromEntries(Object.entries(raw.skills ?? {}).filter(([, rank]) => Number.isInteger(rank) && rank > 0 && rank <= PET.skill.most));
  pet.tree = cleanTree(raw.tree, pet.lv);
  return pet;
}

function cleanHome(raw) {
  if (!Array.isArray(raw?.pets)) return null;
  const list = raw.pets.map(cleanPet).filter(Boolean).slice(0, PET.keep);
  const kept = [...(Array.isArray(raw.store) ? raw.store : []), raw.guest].map(cleanPet).filter(Boolean).slice(0, PET.store.most);
  if (!list.length && !kept.length) return null;
  return { lead: list.some((pet) => pet.no === raw.lead) ? raw.lead : null, pets: list, store: kept };
}

const homes = readEntries(KEY, cleanHome);
const store = createStore(KEY, () => homes);
const listeners = [];
const GIVEN_KEY = worldKey('petStarters');
const given = new Set(readSaved(GIVEN_KEY));
const givenStore = createStore(GIVEN_KEY, () => [...given]);

const listOf = (id) => homes[id]?.pets ?? [];
const petOf = (id, no) => listOf(id).find((pet) => pet.no === no) ?? null;
const storeOf = (id) => homes[id]?.store ?? [];
const storedOf = (id, no) => storeOf(id).find((pet) => pet.no === no) ?? null;
const roomFor = (id) => listOf(id).length < PET.keep || storeOf(id).length < PET.store.most;
function podEnds(now) {
  const ends = Array(PET.care.pods).fill(now);
  for (const { pets: list } of Object.values(homes)) for (const pet of list) if (inCare(pet, now)) ends[pet.care.pod] = Math.max(ends[pet.care.pod], pet.care.to);
  return ends;
}
const unopened = (purse) => SPECIES.reduce((sum, species) => sum + purse.count(wildPetId(species)), 0);

function leadOf(id, now) {
  const pet = petOf(id, homes[id]?.lead);
  if (pet) settlePet(pet, now);
  return pet;
}

function growBoarders(id, now) {
  const home = homes[id];
  if (!home) return;
  let gained = 0;
  for (const pet of home.pets) if (pet.no !== home.lead && isBoarding(pet)) gained += growBoarder(pet, now);
  if (gained > 0) queueMicrotask(() => changed(id, 'grow'));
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
  takesFood: takesFood(pet, now),
  strokesLeft: strokesLeft(pet, dayOf(now)),
  price: salePrice(pet),
  form: pet.form,
  element: pet.element,
  next: nextForm(pet),
  lv: pet.lv,
  exp: pet.exp,
  expShare: pet.lv >= PET.exp.most ? 1 : Math.min(1, pet.exp / expNeeded(pet.lv)),
  canRaise: canRaise(pet),
  starter: pet.starter,
  skills: { ...pet.skills },
  tree: { ...pet.tree },
  treeLeft: treeLeft(pet),
  fierce: pet.path.fierce,
  spirit: pet.path.spirit,
  restLeft: Math.max(0, pet.restUntil - now),
  restShare: pet.restUntil > now ? clamp((now - pet.restFrom) / Math.max(1, pet.restUntil - pet.restFrom), 0, 1) : 1,
  boarding: isBoarding(pet),
  boardGrown: isBoarding(pet) ? PET.board.exp - pet.board.left : 0,
  canBoard: canBoard(pet, dayOf(now)),
  health: healthOf(pet, now),
  inCare: inCare(pet, now),
  pod: inCare(pet, now) ? pet.care.pod : null,
  careWait: inCare(pet, now) ? Math.max(0, pet.care.from - now) : 0,
});

function settleIn(home, pet, now) {
  pet.at = now;
  home.pets.push(pet);
  home.lead ??= pet.no;
}

function admit(id, species, now, starter = false) {
  const home = (homes[id] ??= { lead: null, pets: [], store: [] });
  const pet = newPet({ no: Math.max(0, ...[...home.pets, ...home.store].map((item) => item.no)) + 1, species, now });
  pet.starter = starter;
  if (home.pets.length < PET.keep) settleIn(home, pet, now);
  else home.store.push(pet);
  changed(id, 'admit');
  return viewOf(pet, now);
}

const CHARMS = Object.keys(PET.charms);

function dismiss(id, no) {
  const home = homes[id];
  home.store = home.store.filter((pet) => pet.no !== no);
  home.pets = home.pets.filter((pet) => pet.no !== no);
  if (home.lead === no) home.lead = null;
  if (!home.pets.length && !home.store.length) delete homes[id];
}

function layToRest(pet, from, to) {
  Object.assign(pet, { restFrom: from, restUntil: to, pickup: true });
}

export const pets = {
  count: (id) => listOf(id).length,
  view(id, now = gameNow()) {
    const pet = leadOf(id, now);
    return pet && viewOf(pet, now);
  },
  one(id, no, now = gameNow()) {
    return pets.list(id, now).find((pet) => pet.no === no) ?? null;
  },
  expToday(id, no, now = gameNow()) {
    const { gained } = petOf(id, no) ?? {};
    return gained?.day === dayOf(now) ? { total: gained.exp, by: { ...gained.by } } : { total: 0, by: {} };
  },
  expLeft(id, source, now = gameNow()) {
    const pet = leadOf(id, now);
    return pet ? expRoom(pet, dayOf(now), source) : 0;
  },
  list(id, now = gameNow()) {
    leadOf(id, now);
    growBoarders(id, now);
    return listOf(id).map((pet) => ({ ...viewOf(pet, now), lead: pet.no === homes[id].lead }));
  },
  unopened,
  store: (id, now = gameNow()) => storeOf(id).map((pet) => viewOf(pet, now)),
  hasRoom: roomFor,
  canStash(id, no, now = gameNow()) {
    const pet = petOf(id, no);
    return !!pet && homes[id].lead !== no && !isBoarding(pet) && !inCare(pet, now) && pet.restUntil <= now && storeOf(id).length < PET.store.most;
  },
  stash(id, no, now = gameNow()) {
    if (!pets.canStash(id, no, now)) return false;
    const home = homes[id];
    home.store.push(petOf(id, no));
    home.pets = home.pets.filter((pet) => pet.no !== no);
    changed(id, 'stash');
    return true;
  },
  deploy(id, no, now = gameNow()) {
    const pet = storedOf(id, no);
    const home = homes[id];
    if (!pet || home.pets.length >= PET.keep) return false;
    home.store = home.store.filter((other) => other !== pet);
    pet.at = now;
    home.pets.push(pet);
    changed(id, 'deploy');
    return true;
  },
  free(id, no) {
    if (!storedOf(id, no)) return false;
    dismiss(id, no);
    changed(id, 'free');
    return true;
  },
  matesFor(id, no, now = gameNow()) {
    const pet = petOf(id, no);
    return pet ? storeOf(id).filter((other) => isMate(pet, other)).map((other) => viewOf(other, now)) : [];
  },
  full: (id) => listOf(id).length >= PET.keep,
  wantsStarter(purse, now = gameNow()) {
    const { id } = purse;
    const mine = [...listOf(id), ...storeOf(id)];
    if (unopened(purse) || mine.some(catchesAt)) return false;
    return !mine.length || (roomFor(id) && petQuota.left(id, 'starter', dayOf(now)) > 0);
  },
  claimStarter(purse, species, now = gameNow()) {
    if (!PET.starters.includes(species) || !pets.wantsStarter(purse, now)) return null;
    petQuota.take(purse.id, 'starter', 1, dayOf(now));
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
    layToRest(pet, now, now + PET.battle.restMinutes);
    woundPet(pet, 0, now);
    changed(id, 'tire');
  },
  setHealth(id, share, now = gameNow()) {
    const pet = leadOf(id, now);
    if (!pet || !(share > 0)) return;
    woundPet(pet, share, now);
    changed(id, 'hurt');
  },
  hurt(id, share, now = gameNow()) {
    const pet = leadOf(id, now);
    if (!pet || share >= healthOf(pet, now)) return;
    woundPet(pet, share, now);
    changed(id, 'hurt');
  },
  carePlan(id, no, now = gameNow()) {
    const pet = petOf(id, no);
    return pet && carePlan(pet, now, podEnds(now));
  },
  care(purse, no, now = gameNow()) {
    const plan = pets.carePlan(purse.id, no, now);
    if (!plan || !purse.spend(plan.fee)) return null;
    economy.collect(plan.fee, purse.id, 'pet');
    const pet = petOf(purse.id, no);
    pet.care = { from: plan.from, to: plan.to, pod: plan.pod };
    layToRest(pet, now, plan.to);
    changed(purse.id, 'care');
    return plan;
  },
  board(purse, no, now = gameNow()) {
    const pet = petOf(purse.id, no);
    if (!pet || homes[purse.id].lead === no || !canBoard(pet, dayOf(now)) || !purse.spend(PET.board.fee)) return false;
    economy.collect(PET.board.fee, purse.id, 'pet');
    boardPet(pet, now);
    changed(purse.id, 'board');
    return true;
  },
  resting: (id, now = gameNow()) => pets.list(id, now).filter((pet) => pet.restLeft > 0),
  takeRested(id, now = gameNow()) {
    const rested = listOf(id).filter((pet) => pet.pickup && pet.restUntil <= now);
    if (!rested.length) return [];
    for (const pet of rested) pet.pickup = false;
    changed(id, 'rested');
    return rested.map(({ no, name }) => ({ no, name, lead: homes[id].lead === no }));
  },
  appraise(purse, now = gameNow(), species = SPECIES.find((id) => purse.count(wildPetId(id)) > 0)) {
    if (!species || !(purse.count(wildPetId(species)) > 0) || !roomFor(purse.id) || !purse.spend(PET.fee)) return null;
    economy.collect(PET.fee, purse.id, 'pet');
    purse.take(wildPetId(species), 1);
    return admit(purse.id, species, now);
  },
  sellWild(purse, species, now = gameNow()) {
    const { id } = purse;
    if (!(purse.count(wildPetId(species)) > 0) || !pets.salesLeft(id, now)) return null;
    const price = wildPrice(species);
    if (!economy.payOut(price, purse, 'pet')) return null;
    purse.take(wildPetId(species), 1);
    petQuota.take(id, 'sold', 1, dayOf(now));
    return price;
  },
  salesLeft: (id, now = gameNow()) => petQuota.left(id, 'sold', dayOf(now)),
  capture(purse, species) {
    purse.add(wildPetId(species), 1);
  },
  starNeeds(purse, no) {
    const pet = petOf(purse.id, no);
    return pet && starNeeds(pet, { held: storeOf(purse.id).filter((other) => isMate(pet, other)).length, stock: (stone) => purse.count(stoneId(stone)) });
  },
  raiseStar(purse, no, chosen, rand = Math.random) {
    const needs = pets.starNeeds(purse, no);
    if (!needs?.ready) return null;
    const pet = petOf(purse.id, no);
    const mates = [...new Set(chosen)].map((mate) => storedOf(purse.id, mate));
    if (mates.length !== needs.mates.need || mates.some((mate) => !mate || !isMate(pet, mate))) return null;
    homes[purse.id].store = storeOf(purse.id).filter((other) => !mates.includes(other));
    for (const { stone, need } of needs.stones) purse.take(stoneId(stone), need);
    const won = rand() < starOdds(pet);
    if (won) pet.stars += 1;
    changed(purse.id, won ? 'star' : 'starLost');
    return won;
  },
  sell(purse, no, now = gameNow()) {
    const { id } = purse;
    const pet = petOf(id, no) ?? storedOf(id, no);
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
    const left = leadOf(id, now);
    growBoarders(id, now);
    if (left && isBoarding(left)) left.board.at = now;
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
  feed(purse, item, now = gameNow(), no = null) {
    const pet = no === null ? leadOf(purse.id, now) : petOf(purse.id, no);
    if (!pet || !takesFood(pet, now) || !(PET.foods[item] > 0) || !purse.take(item, 1)) return 0;
    const eaten = feedPet(pet, item, now);
    changed(purse.id, 'feed');
    return eaten;
  },
  stroke(id, now = gameNow(), no = null) {
    const pet = no === null ? leadOf(id, now) : petOf(id, no);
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
  raiseNode(id, no, node, now = gameNow()) {
    const pet = petOf(id, no);
    if (!pet) return false;
    const view = viewOf(pet, now);
    if (!raiseTree(view, node)) return false;
    pet.tree = view.tree;
    changed(id, 'tree');
    return true;
  },
  buyWash(purse) {
    const { price } = PET.tree.wash;
    if (!purse.spend(price)) return false;
    economy.collect(price, purse.id, 'pet');
    purse.add(stoneId('wash'), 1);
    return true;
  },
  wash(purse, no) {
    const pet = petOf(purse.id, no);
    if (!pet || !treeSpent(pet.tree) || !purse.take(stoneId('wash'), 1)) return false;
    pet.tree = {};
    changed(purse.id, 'tree');
    return true;
  },
  raiseNeeds(purse, no) {
    const pet = petOf(purse.id, no);
    if (!pet || pet.lv >= PET.exp.most) return null;
    const [need, have] = [raiseCost(pet.lv), purse.count(stoneId('evolve'))];
    return { need, have, ready: canRaise(pet) && have >= need };
  },
  raise(purse, no) {
    const needs = pets.raiseNeeds(purse, no);
    if (!needs?.ready || !purse.take(stoneId('evolve'), needs.need)) return false;
    raiseLevel(petOf(purse.id, no));
    changed(purse.id, homes[purse.id].lead === no ? 'level' : 'exp');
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
    const grown = pet ? trainPet(pet, PET.exp.win, dayOf(now), 'wild') : { gain: 0, ready: false };
    changed(purse.id, 'exp');
    return { stones, ...grown };
  },
  prize(purse, stones, exp, source, now = gameNow()) {
    for (const [stone, count] of Object.entries(stones)) purse.add(stoneId(stone), count);
    const pet = leadOf(purse.id, now);
    const grown = pet ? trainPet(pet, exp, dayOf(now), source) : { gain: 0, ready: false };
    changed(purse.id, 'exp');
    return grown;
  },
  attend(id, event, { score = 0, champion = false, paid = null }, now = gameNow()) {
    const pet = leadOf(id, now);
    if (!pet) return 0;
    const amount = eventExp(event, score, champion) - (paid === null ? 0 : eventExp(event, paid));
    const { gain } = trainPet(pet, amount, dayOf(now), event);
    if (gain > 0) changed(id, 'exp');
    return gain;
  },
  evolve(purse, now = gameNow()) {
    const { id } = purse;
    const needs = pets.evolveNeeds(purse, now);
    if (!needs?.ready) return null;
    for (const { stone, need } of needs.stones) purse.take(stoneId(stone), need);
    const { form } = needs;
    const pet = leadOf(id, now);
    pet.form = form;
    pet.element ??= rollElement();
    changed(id, 'evolve');
    return form;
  },
  onChange(listener) {
    listeners.push(listener);
  },
};

function teach(id, amount, source) {
  const now = gameNow();
  const pet = leadOf(id, now);
  if (!pet) return;
  if (trainPet(pet, amount, dayOf(now), source).gain > 0) changed(id, 'exp');
}

certify.onPass((id, deck, kind) => teach(id, PET.exp[kind] ?? 0, 'exam'));
onTrained((id, minutes) => teach(id, minutes * PET.exp.perMinute, 'study'));
studyTime.onAdd((id, minutes) => teach(id, minutes * PET.exp.perMinute, 'study'));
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
