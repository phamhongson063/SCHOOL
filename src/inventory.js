import { CROPS } from './cropData.js';
import { STARTER, FISH, FISHING, PET, RODS, ENERGY, WILDLIFE, LODGE_ROOMS, SNACKS, CERTIFY, PRODUCE_MEAL } from './config.js';
import { energyRate, isNight, nextShift, OFFLINE_GAP } from './stamina.js';
import { createPairStore, without, readSaved } from './persist.js';
import { playerId, selfKey, worldKey } from './saveKeys.js';

const WORLD_KEY = worldKey('ledger');
const SELF_KEY = selfKey('ledger');
const FULL_MARGIN = 0.5;

export const PLAYER = playerId();
export const seedId = (crop) => `seed:${crop}`;

export const ITEMS = {};
for (const [id, crop] of Object.entries(CROPS)) {
  ITEMS[id] = { icon: crop.icon, art: id, name: crop.name, kind: 'produce', crop: id, unit: crop.unit };
}
for (const [id, crop] of Object.entries(CROPS)) {
  ITEMS[seedId(id)] = { icon: crop.icon, art: id, name: crop.seedName, kind: 'seed', crop: id, unit: 'gói' };
}
ITEMS.fertilizer = { icon: '🧪', name: 'Phân bón', kind: 'fertilizer', unit: 'bao' };
export const fishId = (fish) => `fish:${fish}`;
for (const [id, fish] of Object.entries(FISH)) {
  ITEMS[fishId(id)] = { icon: fish.icon, art: id, name: fish.name, kind: 'fish', fish: id, unit: 'con' };
}
export const gameId = (animal) => `game:${animal}`;
for (const [id, animal] of Object.entries(WILDLIFE)) {
  if (animal.gentle) ITEMS[gameId(id)] = { icon: animal.icon, name: animal.name, kind: 'game', animal: id, unit: 'con' };
}
export const snackId = (snack) => `snack:${snack}`;
for (const [id, snack] of Object.entries(SNACKS)) {
  ITEMS[snackId(id)] = { icon: snack.icon, name: snack.name, kind: 'snack', snack: id, unit: 'gói' };
}
for (const [id, rod] of Object.entries(RODS)) {
  ITEMS[id] = { icon: '🎣', art: rod.art, name: rod.name, kind: 'gear', unit: 'cái' };
}
ITEMS.bait = { icon: '🪱', name: 'Mồi giun', kind: 'gear', unit: 'lần' };
ITEMS.firefly = { icon: '✨', name: 'Đom đóm', kind: 'gear', unit: 'con' };
ITEMS.intellect = { icon: '💡', name: 'Trí lực', kind: 'gear', unit: 'điểm' };
ITEMS.diamond = { icon: '💎', name: 'Kim cương xanh', kind: 'gear', unit: 'viên' };
ITEMS.spiritSeed = { icon: '🌰', art: 'spiritSeed', name: 'Hạt giống thần kì', kind: 'gear', unit: 'hạt' };
ITEMS.boostSeed = { icon: '💫', art: 'boostSeed', name: 'Hạt giống gia tốc', kind: 'gear', unit: 'hạt' };
export const wildPetId = (species) => `wild:${species}`;
for (const [id, pet] of Object.entries(PET.species)) {
  ITEMS[wildPetId(id)] = { icon: pet.icon, name: `${pet.name} chưa giám định`, kind: 'wildPet', species: id, unit: 'con' };
}
export const stoneId = (stone) => `petStone:${stone}`;
for (const [id, stone] of Object.entries(PET.stones)) {
  ITEMS[stoneId(id)] = { icon: stone.icon, name: stone.name, kind: 'petStone', stone: id, unit: 'viên' };
}
export const charmId = (charm) => `charm:${charm}`;
for (const [id, charm] of Object.entries(PET.charms)) {
  ITEMS[charmId(id)] = { icon: charm.icon, name: charm.name, kind: 'charm', charm: id, unit: 'lá' };
}
export const PET_CARD = 'petCard';
ITEMS[PET_CARD] = { icon: '🎴', name: 'Thẻ học', kind: 'petCard', unit: 'thẻ' };
ITEMS.energy = { icon: '⚡', name: 'Năng lượng', kind: 'energy', unit: 'điểm' };

const GIFTS = ['fishing', 'intellect'];
const blank = () => ({ money: 0, items: {}, gifts: [], energy: ENERGY.max, energyAt: null, sleeping: false, lodging: false });

function starter() {
  const account = blank();
  for (const [item, count] of Object.entries(STARTER)) account.items[item] = count;
  account.items.intellect = CERTIFY.starterIntellect;
  account.gifts = [...GIFTS];
  return account;
}

function giftFishing(account) {
  if (account.gifts.includes('fishing')) return;
  account.gifts.push('fishing');
  account.items.rod = Math.max(1, account.items.rod ?? 0);
  account.items.bait = (account.items.bait ?? 0) + FISHING.baitPerPack;
}

function giftIntellect(account) {
  if (account.gifts.includes('intellect')) return;
  account.gifts.push('intellect');
  account.items.intellect = (account.items.intellect ?? 0) + CERTIFY.starterIntellect;
}

const knownActivity = (activity) => typeof activity === 'string' && Number.isFinite(energyRate(activity, false));

function clean(raw) {
  const account = blank();
  if (!raw || typeof raw !== 'object') return account;
  account.money = Math.max(0, Math.floor(Number(raw.money) || 0));
  account.energy = Number.isFinite(raw.energy) ? Math.min(ENERGY.max, Math.max(0, raw.energy)) : ENERGY.max;
  account.energyAt = Number.isFinite(raw.energyAt) ? raw.energyAt : null;
  if (knownActivity(raw.away?.night) && knownActivity(raw.away?.day)) account.away = { night: raw.away.night, day: raw.away.day };
  account.sleeping = raw.sleeping === true;
  account.lodging = account.sleeping && (raw.lodging === true ? 'inn' : LODGE_ROOMS[raw.lodging] ? raw.lodging : false);
  if (LODGE_ROOMS[raw.held?.room] && Number.isInteger(raw.held.night)) account.held = { room: raw.held.room, night: raw.held.night };
  account.gifts = Array.isArray(raw.gifts) ? raw.gifts.filter((gift) => GIFTS.includes(gift)) : [];
  for (const [id, amount] of Object.entries(raw.items ?? {})) {
    if (ITEMS[id] && Number.isFinite(amount) && amount > 0) account.items[id] = Math.floor(amount);
  }
  const wear = Object.entries(raw.wear ?? {}).filter(([rod, used]) => account.items[rod] && Number.isInteger(used) && used > 0 && used < RODS[rod]?.casts);
  if (wear.length) account.wear = Object.fromEntries(wear);
  const legacyIntellect = Math.floor(Number(raw.intellect) || 0);
  if (legacyIntellect > 0) account.items.intellect = (account.items.intellect ?? 0) + legacyIntellect;
  const intellectSpent = Math.floor(Number(raw.intellectSpent) || 0);
  if (intellectSpent > 0) account.intellectSpent = intellectSpent;
  const diamondsSpent = Math.floor(Number(raw.diamondsSpent) || 0);
  if (diamondsSpent > 0) account.diamondsSpent = diamondsSpent;
  if (Number.isInteger(raw.diamondLog?.day) && raw.diamondLog.rooms && typeof raw.diamondLog.rooms === 'object') {
    const rooms = Object.fromEntries(Object.entries(raw.diamondLog.rooms).filter(([, count]) => Number.isInteger(count) && count > 0));
    account.diamondLog = { day: raw.diamondLog.day, rooms };
  }
  if (Number.isInteger(raw.produceLog?.day) && raw.produceLog.energy > 0) account.produceLog = { day: raw.produceLog.day, energy: Number(raw.produceLog.energy) };
  return account;
}

export class Purse {
  constructor(ledger, id, data) {
    this.ledger = ledger;
    this.id = id;
    this.data = data;
    this.listeners = [];
  }

  get money() {
    return this.data.money;
  }

  count(item) {
    return this.data.items[item] ?? 0;
  }

  entries(kind = null) {
    return Object.entries(this.data.items).filter(([id, amount]) => amount > 0 && ITEMS[id] && (!kind || ITEMS[id].kind === kind));
  }

  total(kind) {
    return this.entries(kind).reduce((sum, [, amount]) => sum + amount, 0);
  }

  add(item, amount) {
    if (!ITEMS[item] || !(amount > 0)) return;
    this.data.items[item] = this.count(item) + amount;
    this.changed({ item, amount });
  }

  take(item, amount = 1) {
    if (!(amount > 0) || this.count(item) < amount) return false;
    const left = this.count(item) - amount;
    if (left > 0) this.data.items[item] = left;
    else delete this.data.items[item];
    this.changed({ item, amount: -amount });
    return true;
  }

  castsLeft(rod) {
    return RODS[rod]?.casts ? RODS[rod].casts - (this.data.wear?.[rod] ?? 0) : Infinity;
  }

  wearRod(rod) {
    const left = this.castsLeft(rod) - 1;
    if (left === Infinity) return false;
    this.data.wear = { ...this.data.wear, [rod]: RODS[rod].casts - left };
    if (left > 0) {
      this.changed({ item: rod });
      return false;
    }
    delete this.data.wear[rod];
    return this.take(rod, 1);
  }

  earn(amount) {
    if (!(amount > 0)) return;
    this.data.money += Math.floor(amount);
    this.changed({ money: amount });
  }

  spend(amount) {
    if (!(amount >= 0) || this.data.money < amount) return false;
    this.data.money -= amount;
    this.changed({ money: -amount });
    return true;
  }

  get energy() {
    return this.data.energy;
  }

  get intellect() {
    return this.count('intellect');
  }

  addIntellect(amount) {
    this.add('intellect', Math.floor(amount));
  }

  get intellectSpent() {
    return this.data.intellectSpent ?? 0;
  }

  payIntellect(amount) {
    if (!(amount > 0) || this.intellect < amount) return false;
    this.data.intellectSpent = this.intellectSpent + amount;
    return this.take('intellect', amount);
  }

  refundIntellect(amount) {
    this.data.intellectSpent = Math.max(0, this.intellectSpent - amount);
    this.add('intellect', amount);
  }

  get diamonds() {
    return this.count('diamond');
  }

  get diamondsSpent() {
    return this.data.diamondsSpent ?? 0;
  }

  addDiamonds(amount) {
    this.add('diamond', Math.floor(amount));
  }

  roomDiamondsLeft(room, day) {
    const log = this.data.diamondLog;
    const taken = log?.day === day ? (log.rooms[room] ?? 0) : 0;
    return Math.max(0, CERTIFY.roomDiamonds - taken);
  }

  earnRoomDiamonds(room, amount, day) {
    const granted = Math.min(Math.floor(amount), this.roomDiamondsLeft(room, day));
    if (!(granted > 0)) return 0;
    if (this.data.diamondLog?.day !== day) this.data.diamondLog = { day, rooms: {} };
    this.data.diamondLog.rooms[room] = (this.data.diamondLog.rooms[room] ?? 0) + granted;
    this.addDiamonds(granted);
    return granted;
  }

  payDiamonds(amount) {
    if (!(amount > 0) || this.diamonds < amount) return false;
    this.data.diamondsSpent = this.diamondsSpent + amount;
    return this.take('diamond', amount);
  }

  get full() {
    return this.data.energy >= ENERGY.max - FULL_MARGIN;
  }

  get sleeping() {
    return this.data.sleeping;
  }

  get lodging() {
    return this.data.lodging;
  }

  setSleeping(on, lodging = false) {
    const stay = on && lodging ? lodging : false;
    if (this.data.sleeping === on && this.data.lodging === stay) return;
    this.data.sleeping = on;
    this.data.lodging = stay;
    this.ledger.save();
  }

  get heldRoom() {
    return this.data.held ?? null;
  }

  holdRoom(room, night) {
    this.data.held = { room, night };
    this.ledger.save();
  }

  dropHeldRoom() {
    if (!this.data.held) return;
    delete this.data.held;
    this.ledger.save();
  }

  spendEnergy(amount) {
    if (this.data.energy + 1e-6 < amount) return false;
    this.data.energy = Math.max(0, Math.round((this.data.energy - amount) * 100) / 100);
    this.changed({ energy: -amount });
    return true;
  }

  addEnergy(amount) {
    if (!(amount > 0)) return;
    this.data.energy = Math.min(ENERGY.max, this.data.energy + amount);
    this.changed({ energy: amount });
  }

  eatEnergy(limit = Infinity) {
    const amount = Math.min(this.count('energy'), Math.floor(ENERGY.max - this.data.energy), limit);
    if (!(amount > 0) || !this.take('energy', amount)) return 0;
    this.addEnergy(amount);
    return amount;
  }

  produceEaten(day) {
    const log = this.data.produceLog;
    return log?.day === day ? log.energy : 0;
  }

  produceRoom(day) {
    return Math.max(0, PRODUCE_MEAL.perDay - this.produceEaten(day));
  }

  eatProduce(item, day) {
    const energy = PRODUCE_MEAL.energy[item] ?? 0;
    if (!(energy > 0) || this.full || energy > this.produceRoom(day) || !this.take(item, 1)) return 0;
    this.data.produceLog = { day, energy: this.produceEaten(day) + energy };
    this.addEnergy(energy);
    return energy;
  }

  liveEnergy(minutes, activity, offlineNight, offlineDay = 'idle') {
    const last = this.data.energyAt;
    if (last === null || minutes - last > OFFLINE_GAP) {
      const away = this.data.away ?? { night: offlineNight, day: offlineDay };
      this.catchUpEnergy(minutes, away.night, away.day);
    } else this.tickEnergy(minutes, energyRate(activity, isNight(minutes)));
    this.keepAway(offlineNight, offlineDay);
  }

  keepAway(night, day) {
    if (this.data.away?.night === night && this.data.away?.day === day) return;
    this.data.away = { night, day };
    this.ledger.save();
  }

  tickEnergy(minutes, ratePerHour) {
    const last = this.data.energyAt ?? minutes;
    this.data.energyAt = minutes;
    if (minutes > last) this.shiftEnergy((-ratePerHour * (minutes - last)) / 60);
  }

  catchUpEnergy(minutes, nightActivity, dayActivity = 'idle') {
    let t = this.data.energyAt ?? minutes;
    let energy = this.data.energy;
    while (t < minutes) {
      const night = isNight(t);
      const end = Math.min(minutes, nextShift(t));
      energy -= (energyRate(night ? nightActivity : dayActivity, night) * (end - t)) / 60;
      energy = Math.min(ENERGY.max, Math.max(0, energy));
      t = end;
    }
    this.data.energyAt = minutes;
    this.shiftEnergy(energy - this.data.energy);
  }

  shiftEnergy(delta) {
    const before = Math.floor(this.data.energy);
    this.data.energy = Math.min(ENERGY.max, Math.max(0, this.data.energy + delta));
    if (Math.floor(this.data.energy) !== before) this.changed({ energy: 0 });
  }

  changed(detail) {
    this.ledger.save();
    for (const listener of this.listeners) listener(detail);
  }

  onChange(listener) {
    this.listeners.push(listener);
  }
}

export class Ledger {
  constructor() {
    const world = readSaved(WORLD_KEY);
    const mine = readSaved(SELF_KEY);
    const raw = { ...world, ...(mine && { [PLAYER]: mine }) };
    this.accounts = {};
    for (const [id, account] of Object.entries(raw)) {
      this.accounts[id] = clean(account);
      giftFishing(this.accounts[id]);
      giftIntellect(this.accounts[id]);
    }
    this.purses = new Map();
    this.store = createPairStore(WORLD_KEY, () => without(this.accounts, PLAYER), SELF_KEY, () => this.accounts[PLAYER] ?? null);
    this.store.flush();
  }

  purse(id) {
    let purse = this.purses.get(id);
    if (purse) return purse;
    this.accounts[id] ??= starter();
    purse = new Purse(this, id, this.accounts[id]);
    this.purses.set(id, purse);
    this.save();
    return purse;
  }

  save() {
    this.store.save();
  }

  flush() {
    this.store.flush();
  }
}
