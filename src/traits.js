import { TRAITS } from './config.js';
import { createStore, readEntries } from './persist.js';
import { worldKey } from './saveKeys.js';
import { makeRandom, between } from './random.js';
import { dayOf } from './clock.js';
import { clamp } from './math.js';
import { PLAYER } from './inventory.js';
import { addBored, cleanBored, freshness, sway } from './lifeRules.js';

const KEY = worldKey('traits');
export const SKILLS = ['farm', 'fish', 'hunt'];
const BASE_TASTES = ['farm', 'fish', 'hunt', 'study', 'blessing'];
const LATE_TASTES = ['loto', 'fireworks', 'boar'];
export const TASTES = [...BASE_TASTES, ...LATE_TASTES];
const FACTS = ['study', 'pass', 'fail', 'tired', 'debt', 'tight', 'flush', 'cozy', 'short'];
const MOODS = Object.keys(TRAITS.drift);
const MOOD_RANGE = { diligence: TRAITS.diligence };
const SHARE_RANGE = [0, 1];

const isShare = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
const isAmount = (value) => Number.isFinite(value) && value >= 0;

function skillOf(xp) {
  const [lo, hi] = TRAITS.skill;
  return lo + (hi - lo) * (1 - Math.exp(-xp / TRAITS.skillDepth));
}

function xpOf(skill) {
  const [lo, hi] = TRAITS.skill;
  const reached = clamp((skill - lo) / (hi - lo), 0, 0.999);
  return -TRAITS.skillDepth * Math.log(1 - reached);
}

function hashOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function freshEntry(id) {
  const rand = makeRandom(hashOf(id));
  return {
    diligence: between(...TRAITS.diligenceStart, rand),
    xp: Object.fromEntries(SKILLS.map((name) => [name, xpOf(between(...TRAITS.skillStart, rand))])),
    skill: {},
    taste: {
      ...Object.fromEntries(BASE_TASTES.map((name) => [name, between(...TRAITS.taste, rand)])),
      ...Object.fromEntries(LATE_TASTES.map((name) => [name, between(...TRAITS.taste, makeRandom(hashOf(`${id}:${name}`)))])),
    },
    thrift: rand(),
    comfort: rand(),
    caution: between(...TRAITS.cautionStart, rand),
    bored: {},
    day: null,
    facts: {},
    acts: {},
    work: {},
    last: {},
  };
}

function withSkills(entry) {
  entry.skill = Object.fromEntries(SKILLS.map((name) => [name, skillOf(entry.xp[name])]));
  return entry;
}

function cleanEntry(raw, id) {
  const entry = freshEntry(id);
  if (!raw || typeof raw !== 'object') return withSkills(entry);
  if (isShare(raw.diligence)) entry.diligence = clamp(raw.diligence, ...TRAITS.diligence);
  for (const name of SKILLS) {
    if (isAmount(raw.xp?.[name])) entry.xp[name] = raw.xp[name];
    else if (isShare(raw.skill?.[name])) entry.xp[name] = xpOf(clamp(raw.skill[name], ...TRAITS.skill));
  }
  for (const name of TASTES) if (Number.isFinite(raw.taste?.[name])) entry.taste[name] = clamp(raw.taste[name], ...TRAITS.taste);
  if (isShare(raw.thrift)) entry.thrift = raw.thrift;
  if (isShare(raw.comfort)) entry.comfort = raw.comfort;
  if (isShare(raw.caution)) entry.caution = raw.caution;
  entry.bored = cleanBored(raw.bored);
  entry.day = Number.isInteger(raw.day) ? raw.day : null;
  const facts = raw.facts && typeof raw.facts === 'object' ? raw.facts : {};
  entry.facts = Object.fromEntries(FACTS.filter((fact) => facts[fact] === true).map((fact) => [fact, true]));
  const acts = raw.acts && typeof raw.acts === 'object' ? raw.acts : {};
  entry.acts = Object.fromEntries(TASTES.filter((name) => isAmount(acts[name]) && acts[name] > 0).map((name) => [name, acts[name]]));
  const last = raw.last && typeof raw.last === 'object' ? raw.last : {};
  entry.last = Object.fromEntries(TASTES.filter((name) => isAmount(last[name]) && last[name] > 0).map((name) => [name, last[name]]));
  const work = raw.work && typeof raw.work === 'object' ? raw.work : {};
  entry.work = Object.fromEntries(SKILLS.filter((name) => isAmount(work[name]) && work[name] > 0).map((name) => [name, work[name]]));
  return withSkills(entry);
}

function load() {
  return readEntries(KEY, cleanEntry);
}

const entries = load();
const store = createStore(KEY, () => entries);
const practicedAt = new Map();
const trainListeners = [];

function entryOf(id) {
  if (!entries[id]) {
    entries[id] = withSkills(freshEntry(id));
    store.save();
  }
  return entries[id];
}

const pullOf = (pulls, facts) => Object.entries(pulls).reduce((sum, [fact, pull]) => sum + (fact === 'base' || facts[fact] ? pull : 0), 0);

const whimOf = (id, name) => (id === PLAYER ? 0 : between(-TRAITS.whim[name], TRAITS.whim[name]));

function driftMoods(entry, id) {
  const facts = { ...entry.facts, idle: !entry.facts.study };
  for (const name of MOODS) {
    const { up, down } = TRAITS.drift[name];
    entry[name] = sway(entry[name], pullOf(up, facts), pullOf(down, facts), MOOD_RANGE[name] ?? SHARE_RANGE, whimOf(id, name));
  }
}

function practiceDay(entry, name) {
  const share = Math.min(1, (entry.work[name] ?? 0) / TRAITS.fullDayEffort);
  entry.xp[name] = entry.xp[name] * (1 - TRAITS.skillForget) + share;
}

function settleTaste(entry, id) {
  const total = TASTES.reduce((sum, name) => sum + (entry.acts[name] ?? 0), 0);
  const fair = 1 / TASTES.length;
  for (const name of TASTES) {
    const share = total > 0 ? (entry.acts[name] ?? 0) / total : fair;
    const target = 1 + TRAITS.habitPull * (share - fair);
    entry.taste[name] = clamp(entry.taste[name] + (target - entry.taste[name]) * TRAITS.habitRate + whimOf(id, 'taste'), ...TRAITS.taste);
  }
}

function driftDay(entry, id) {
  driftMoods(entry, id);
  for (const name of SKILLS) practiceDay(entry, name);
  withSkills(entry);
  settleTaste(entry, id);
  entry.last = { ...entry.acts };
  entry.facts = {};
  entry.acts = {};
  entry.work = {};
}

function roll(entry, day, id) {
  if (entry.day !== null && day <= entry.day) return;
  if (entry.day !== null) {
    const gap = Math.min(day - entry.day, TRAITS.catchUp);
    for (let i = 0; i < gap; i++) driftDay(entry, id);
  }
  entry.day = day;
  entry.facts = {};
  entry.acts = {};
  entry.work = {};
}

export const traits = {
  note(id, fact, day) {
    if (!FACTS.includes(fact) || !Number.isInteger(day)) return;
    const entry = entryOf(id);
    roll(entry, day, id);
    if (entry.day !== day || entry.facts[fact]) return;
    entry.facts[fact] = true;
    store.save();
  },
  did(id, kind, day, minutes, now = null) {
    if (!TASTES.includes(kind) || !Number.isInteger(day) || !(minutes > 0)) return;
    const entry = entryOf(id);
    roll(entry, day, id);
    if (entry.day !== day) return;
    entry.acts[kind] = (entry.acts[kind] ?? 0) + minutes;
    if (Number.isFinite(now)) addBored(entry.bored, `act:${kind}`, minutes, now);
    store.save();
  },
  tire(id, key, now) {
    if (!Number.isFinite(now)) return;
    addBored(entryOf(id).bored, key, 1, now);
    store.save();
  },
  fresh(id, key, now) {
    return Number.isFinite(now) ? freshness(entryOf(id).bored, key, now) : 1;
  },
  train(id, kind, effort, day) {
    if (!SKILLS.includes(kind) || !(effort > 0) || !Number.isInteger(day)) return;
    const entry = entryOf(id);
    roll(entry, day, id);
    if (entry.day !== day) return;
    entry.work[kind] = (entry.work[kind] ?? 0) + effort;
    store.save();
    for (const listener of trainListeners) listener(id, kind, effort);
  },
  onTrain(listener) {
    trainListeners.push(listener);
  },
  practice(id, kind, minutes) {
    if (!Number.isFinite(minutes)) return;
    const key = `${id}:${kind}`;
    if (minutes - (practicedAt.get(key) ?? -Infinity) < TRAITS.practiceGap) return;
    practicedAt.set(key, minutes);
    traits.did(id, kind, dayOf(minutes), TRAITS.practiceGap);
  },
  settle(id, day, { tired = false, debt = false } = {}) {
    if (!Number.isInteger(day)) return;
    const entry = entryOf(id);
    const before = entry.day;
    roll(entry, day, id);
    if (entry.day !== day) return;
    let changed = entry.day !== before;
    for (const [fact, on] of [['tired', tired], ['debt', debt]]) {
      if (!on || entry.facts[fact]) continue;
      entry.facts[fact] = true;
      changed = true;
    }
    if (changed) store.save();
  },
  diligence(id) {
    return entryOf(id).diligence;
  },
  skill(id, name) {
    return entryOf(id).skill[name] ?? TRAITS.skillStart[0];
  },
  taste(id, kind) {
    return entryOf(id).taste[kind] ?? 1;
  },
  thrift(id) {
    return entryOf(id).thrift;
  },
  comfort(id) {
    return entryOf(id).comfort;
  },
  caution(id) {
    return entryOf(id).caution;
  },
  lastActs(id) {
    return { ...entryOf(id).last };
  },
  view(id) {
    const entry = entries[id] ?? withSkills(freshEntry(id));
    return { diligence: entry.diligence, skill: { ...entry.skill }, taste: { ...entry.taste } };
  },
  snapshot(id) {
    const entry = entryOf(id);
    return { diligence: entry.diligence, skill: { ...entry.skill }, taste: { ...entry.taste }, thrift: entry.thrift, comfort: entry.comfort, caution: entry.caution };
  },
};
