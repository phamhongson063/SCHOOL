import { CERTIFY } from './config.js';
import { DECKS, DECK_IDS, RELEARN, VAULT_DECK_IDS, deckOf, unitOf } from './studyDecks.js';
import { createPairStore, without, readSaved } from './persist.js';
import { selfKey, worldKey } from './saveKeys.js';
import { PLAYER } from './inventory.js';
import { BOOST_SEED, blockMinutes } from './boostRules.js';
import { dayOf, gameNow, minuteOfDay } from './clock.js';
import { makeRandom, shuffle } from './random.js';

const WORLD_KEY = worldKey('certify');
const SELF_KEY = selfKey('certify');

const today = () => dayOf(gameNow());
const ORDER_VERSION = 2;
const DRILL_FEES = { review: 'reviewFee', speak: 'speakFee', practice: 'practiceFee' };
const orders = new Map();

function hashOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function orderOf(actor, deck) {
  const tag = `${actor}|${deck}`;
  if (orders.has(tag)) return orders.get(tag);
  const cards = DECKS[deck].cards;
  let order;
  if (actor === PLAYER) order = cards.map((card) => card.key);
  else {
    const groups = [];
    const byGroup = new Map();
    for (const card of cards) {
      const group = card.group ?? card.key;
      if (!byGroup.has(group)) {
        byGroup.set(group, []);
        groups.push(group);
      }
      byGroup.get(group).push(card.key);
    }
    const rand = makeRandom(hashOf(tag));
    for (let i = groups.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [groups[i], groups[j]] = [groups[j], groups[i]];
    }
    order = groups.flatMap((group) => byGroup.get(group));
  }
  orders.set(tag, order);
  return order;
}

const RELEARN_KEY = '~relearn';
const TRAINING_KEY = '~training';
const STAGE = { lost: 0, learned: 1, ready: 2 };
const STAGES = Object.values(STAGE);

const blankDeck = () => ({ day: null, order: ORDER_VERSION, cursor: 0, batch: [], carry: [], queue: [], certified: {}, lost: {}, lostOn: {}, weak: {}, counts: {}, viewed: [], qualified: null, examDay: null, exams: 0, examPassed: false, tries: 0, extraDay: null });

function cleanDeck(raw, id, actor) {
  const deck = blankDeck();
  if (!raw || typeof raw !== 'object') return deck;
  const cards = DECKS[id].cards;
  const known = new Set(cards.map((card) => card.key));
  const latest = today() + 1;
  const pastDay = (value) => Number.isInteger(value) && value <= latest;
  const keys = (list) => (Array.isArray(list) ? [...new Set(list.filter((key) => known.has(key)))] : []);
  const days = (value) => Object.fromEntries(Object.entries(value && typeof value === 'object' ? value : {}).filter(([key, day]) => known.has(key) && pastDay(day)));
  const tallies = (value) => Object.fromEntries(Object.entries(value && typeof value === 'object' ? value : {}).filter(([key, count]) => known.has(key) && Number.isInteger(count) && count >= 0));
  deck.day = pastDay(raw.day) ? raw.day : null;
  deck.cursor = Number.isInteger(raw.cursor) && raw.cursor >= 0 ? Math.min(raw.cursor, cards.length) : 0;
  if (raw.order !== ORDER_VERSION && actor !== PLAYER) deck.cursor = 0;
  deck.certified = days(raw.certified);
  deck.weak = Object.fromEntries(Object.entries(days(raw.weak)).filter(([key]) => deck.certified[key] !== undefined));
  const lost = raw.lost && typeof raw.lost === 'object' ? raw.lost : {};
  deck.lost = Object.fromEntries(Object.entries(lost).filter(([key, stage]) => known.has(key) && deck.certified[key] === undefined && STAGES.includes(stage)));
  deck.lostOn = Object.fromEntries(Object.entries(days(raw.lostOn)).filter(([key]) => deck.lost[key] !== undefined));
  const open = (key) => deck.certified[key] === undefined && deck.lost[key] === undefined;
  deck.batch = keys(raw.batch).filter(open);
  deck.carry = keys(raw.carry).filter((key) => deck.batch.includes(key));
  deck.queue = keys(raw.queue).filter((key) => open(key) && !deck.batch.includes(key));
  deck.counts = tallies(raw.counts);
  deck.viewed = keys(raw.viewed).filter((key) => deck.lost[key] === undefined);
  deck.qualified = pastDay(raw.qualified) ? raw.qualified : null;
  deck.examDay = pastDay(raw.examDay) ? raw.examDay : null;
  const legacyExams = deck.examDay === null ? 0 : CERTIFY.examTries;
  deck.exams = Number.isInteger(raw.exams) && raw.exams >= 0 ? Math.min(raw.exams, CERTIFY.examTries) : legacyExams;
  deck.examPassed = raw.examPassed === true;
  deck.extraDay = pastDay(raw.extraDay) ? raw.extraDay : null;
  deck.tries = Number.isInteger(raw.tries) && raw.tries >= 0 ? raw.tries : 0;
  return deck;
}

function restoreSkipped(state, deck, actor) {
  const order = orderOf(actor, deck);
  const end = Math.min(state.cursor, order.length);
  for (let i = 0; i < end; i++) {
    const key = order[i];
    if (state.certified[key] || state.lost[key] !== undefined || state.batch.includes(key) || state.queue.includes(key)) continue;
    state.queue.push(key);
  }
  return state;
}

const blankRelearn = () => ({ day: null, tries: 0, examDay: null, examPassed: false, group: [], paid: false });

function cleanRelearn(raw) {
  const state = blankRelearn();
  if (!raw || typeof raw !== 'object') return state;
  const latest = today() + 1;
  const pastDay = (value) => Number.isInteger(value) && value <= latest;
  state.day = pastDay(raw.day) ? raw.day : null;
  state.tries = Number.isInteger(raw.tries) && raw.tries >= 0 ? raw.tries : 0;
  state.examDay = pastDay(raw.examDay) ? raw.examDay : null;
  state.examPassed = raw.examPassed === true;
  state.group = Array.isArray(raw.group) ? [...new Set(raw.group.filter((key) => typeof key === 'string'))] : [];
  state.paid = raw.paid === undefined ? state.group.length > 0 : raw.paid === true;
  return state;
}

const blankTraining = () => ({ day: null, tries: 0 });

function cleanTraining(raw) {
  const state = blankTraining();
  if (!raw || typeof raw !== 'object') return state;
  state.day = Number.isInteger(raw.day) && raw.day <= today() + 1 ? raw.day : null;
  state.tries = Number.isInteger(raw.tries) && raw.tries >= 0 ? raw.tries : 0;
  return state;
}

const dormantDecks = (decks) => Object.fromEntries(VAULT_DECK_IDS.filter((deck) => !DECKS[deck] && decks?.[deck] && typeof decks[deck] === 'object').map((deck) => [deck, decks[deck]]));

const cleanActor = (decks, actor) => ({
  ...dormantDecks(decks),
  ...Object.fromEntries(DECK_IDS.map((deck) => [deck, restoreSkipped(cleanDeck(decks?.[deck], deck, actor), deck, actor)])),
  [RELEARN_KEY]: cleanRelearn(decks?.[RELEARN_KEY]),
  [TRAINING_KEY]: cleanTraining(decks?.[TRAINING_KEY]),
});

function load() {
  const world = readSaved(WORLD_KEY);
  const mine = readSaved(SELF_KEY);
  const actors = {};
  if (world && typeof world === 'object') for (const [id, decks] of Object.entries(world)) actors[id] = cleanActor(decks, id);
  if (mine && typeof mine === 'object') actors[PLAYER] = cleanActor(mine, PLAYER);
  return actors;
}

const actors = load();
const store = createPairStore(WORLD_KEY, () => without(actors, PLAYER), SELF_KEY, () => actors[PLAYER] ?? null);
const listeners = [];
const passListeners = [];
const learnListeners = [];
const revisions = new Map();
const memos = new Map();

const revisionOf = (actor) => revisions.get(actor) ?? 0;

function touched(actor) {
  revisions.set(actor, revisionOf(actor) + 1);
}

function changed(actor) {
  touched(actor);
  store.save();
  for (const listener of listeners) listener(actor);
}

function memo(actor, tag, compute) {
  const day = today();
  const book = memos.get(actor);
  if (book && book.day === day && book.revision === revisionOf(actor) && book.values.has(tag)) return book.values.get(tag);
  const value = compute();
  let fresh = memos.get(actor);
  if (!fresh || fresh.day !== day || fresh.revision !== revisionOf(actor)) {
    fresh = { day, revision: revisionOf(actor), values: new Map() };
    memos.set(actor, fresh);
  }
  fresh.values.set(tag, value);
  return value;
}

function announcePass(actor, deck, kind, day) {
  for (const listener of passListeners) listener(actor, deck, kind, day);
}

function announceLearn(actor, keys) {
  for (const key of keys) for (const listener of learnListeners) listener(actor, key);
}

function peekNext(state, order) {
  for (;;) {
    const fromQueue = state.queue.length > 0;
    if (!fromQueue && state.cursor >= order.length) return null;
    const key = fromQueue ? state.queue[0] : order[state.cursor];
    if (!state.certified[key] && state.lost[key] === undefined && !state.batch.includes(key)) return key;
    if (fromQueue) state.queue.shift();
    else state.cursor++;
  }
}

function takeNext(state) {
  if (state.queue.length) state.queue.shift();
  else state.cursor++;
}

const groupOf = (key) => unitOf(key)?.group ?? key;

function batchTakes(deck, batch, key) {
  if (!DECKS[deck].wholeGroups) return batch.length < CERTIFY.batch;
  return !batch.length || batch.some((other) => groupOf(other) === groupOf(key));
}

function fill(actor, state, deck) {
  const order = orderOf(actor, deck);
  state.batch = state.batch.filter((key) => !state.certified[key]);
  state.carry = state.carry.filter((key) => state.batch.includes(key));
  for (let key = peekNext(state, order); key && batchTakes(deck, state.batch, key); key = peekNext(state, order)) {
    takeNext(state);
    state.batch.push(key);
  }
  state.counts = Object.fromEntries(Object.entries(state.counts).filter(([key]) => state.batch.includes(key)));
}

const dailyForgets = (count) => CERTIFY.forgetTiers.filter((tier) => count >= tier).length;

function forgetDays(state, days) {
  let lost = 0;
  for (let i = 1; i <= days; i++) {
    const keys = Object.keys(state.certified);
    const count = dailyForgets(keys.length);
    if (!count) break;
    for (const key of shuffle(keys).slice(0, count)) lose(state, key, state.day + i);
    lost += count;
  }
  return lost;
}

function deckState(actor, deck) {
  actors[actor] ??= {};
  const state = (actors[actor][deck] ??= blankDeck());
  const day = today();
  if (state.day !== day) {
    const lost = Number.isInteger(state.day) && day > state.day ? forgetDays(state, day - state.day) : 0;
    state.day = day;
    state.viewed = [];
    state.qualified = null;
    state.tries = 0;
    fill(actor, state, deck);
    if (lost) changed(actor);
    else {
      touched(actor);
      store.save();
    }
  }
  return state;
}

const knownDeck = (actor, deck) => (DECKS[deck] && actors[actor]?.[deck] ? deckState(actor, deck) : null);

const learnKeys = (state) => state.batch.filter((key) => !state.carry.includes(key));

const practiceFresh = (state) => state.batch.filter((key) => state.carry.includes(key) || (state.counts[key] ?? 0) >= CERTIFY.remember);

const examsToday = (state) => (state.examDay === state.day ? state.exams : 0);

const examClosed = (state) => state.examDay === state.day && (state.examPassed || state.exams >= CERTIFY.examTries);

function unlearnedKeys(actor, state, deck) {
  const ahead = [...state.batch, ...state.queue, ...orderOf(actor, deck).slice(state.cursor)];
  return [...new Set(ahead)].filter((key) => state.certified[key] === undefined && state.lost[key] === undefined);
}

function batchesLeft(actor, state, deck) {
  let batches = 0;
  let batch = [];
  for (const key of unlearnedKeys(actor, state, deck)) {
    if (!batches || !batchTakes(deck, batch, key)) {
      batches += 1;
      batch = [];
    }
    batch.push(key);
  }
  return batches;
}

function nextBlock(actor, state, deck) {
  const block = [];
  for (const key of unlearnedKeys(actor, state, deck)) {
    if (!batchTakes(deck, block, key)) break;
    block.push(key);
  }
  return block;
}

const examsOver = () => minuteOfDay(gameNow()) >= CERTIFY.close;

function lose(state, key, day) {
  delete state.certified[key];
  delete state.weak[key];
  state.lost[key] = STAGE.lost;
  state.lostOn[key] = day;
}

function relearnState(actor) {
  actors[actor] ??= {};
  const state = (actors[actor][RELEARN_KEY] ??= blankRelearn());
  const day = today();
  if (state.day !== day) {
    state.day = day;
    state.tries = 0;
    touched(actor);
    store.save();
  }
  return state;
}

function trainingState(actor) {
  actors[actor] ??= {};
  const state = (actors[actor][TRAINING_KEY] ??= blankTraining());
  const day = today();
  if (state.day !== day) {
    state.day = day;
    state.tries = 0;
  }
  return state;
}

function openGroup(actor, lost) {
  const record = relearnState(actor);
  let group = record.group.filter((key) => lost.has(key));
  const fresh = !group.length;
  if (fresh) {
    const started = [...lost.keys()].filter((key) => lost.get(key) !== STAGE.lost);
    const waiting = [...lost.keys()].filter((key) => lost.get(key) === STAGE.lost);
    group = lost.size >= CERTIFY.relearnGroup ? [...started, ...waiting].slice(0, Math.max(CERTIFY.relearnGroup, started.length)) : started;
  }
  const moved = group.length !== record.group.length || group.some((key, i) => key !== record.group[i]);
  if (moved || (fresh && record.paid)) {
    record.group = group;
    if (fresh) record.paid = false;
    store.save();
  }
  return group;
}

function relearnSplit(actor) {
  return memo(actor, 'relearn', () => {
    const entries = [];
    for (const deck of DECK_IDS) {
      const state = knownDeck(actor, deck);
      if (!state) continue;
      for (const [key, stage] of Object.entries(state.lost)) entries.push({ key, stage, day: state.lostOn[key] ?? Number.MIN_SAFE_INTEGER });
    }
    entries.sort((a, b) => a.day - b.day);
    const lost = new Map(entries.map(({ key, stage }) => [key, stage]));
    const group = openGroup(actor, lost);
    return {
      stages: Object.fromEntries(STAGES.map((stage) => [stage, group.filter((key) => lost.get(key) === stage)])),
      waiting: lost.size - group.length,
    };
  });
}

function lostKeys(actor, stage) {
  return relearnSplit(actor).stages[stage];
}

function poolKeys(actor) {
  return memo(actor, 'pool', () => {
    const keys = [];
    for (const deck of DECK_IDS) {
      const state = deckState(actor, deck);
      keys.push(...Object.keys(state.certified), ...state.viewed.filter((key) => !state.certified[key]));
    }
    return keys;
  });
}

const certifiedKeys = (actor) => memo(actor, 'certified', () => DECK_IDS.flatMap((deck) => Object.keys(deckState(actor, deck).certified)));
const pickFrom = (keys) => (keys.length ? keys[Math.floor(Math.random() * keys.length)] : null);

const lostTotal = (actor) =>
  memo(actor, 'lost', () => {
    let count = 0;
    for (const deck of DECK_IDS) count += Object.keys(knownDeck(actor, deck)?.lost ?? {}).length;
    return count;
  });

const weakCount = (actor, deck) =>
  memo(actor, `weak:${deck}`, () => {
    const state = deckState(actor, deck);
    let count = 0;
    for (const key in state.weak) if (state.certified[key] !== undefined) count += 1;
    return count;
  });

function setStage(actor, key, stage) {
  const deck = deckOf(key);
  const state = deck && deckState(actor, deck);
  if (!state || state.lost[key] === undefined) return false;
  state.lost[key] = stage;
  return true;
}

const keySeconds = (key) => CERTIFY.seconds[deckOf(key)] ?? 0;

function certifiedAll(actor) {
  const weak = [];
  const rest = [];
  for (const deck of DECK_IDS) {
    const state = knownDeck(actor, deck);
    if (!state) continue;
    for (const key of Object.keys(state.certified)) (state.weak[key] !== undefined ? weak : rest).push(key);
  }
  return { weak, rest };
}

function relearnPaper(actor, fresh, minutes) {
  const { weak, rest } = certifiedAll(actor);
  let left = minutes * 60 - fresh.reduce((sum, key) => sum + keySeconds(key), 0);
  const old = [];
  for (const key of [...shuffle(weak), ...shuffle(rest)]) {
    if (left <= 0) break;
    old.push(key);
    left -= keySeconds(key);
  }
  return shuffle([...fresh, ...old]);
}

function relearnExtra(actor, fresh, last) {
  const { weak, rest } = certifiedAll(actor);
  return pickExtra([...fresh, ...weak, ...rest], last);
}

function gradeOld(state, key, correct) {
  if (correct) {
    delete state.weak[key];
    return false;
  }
  if (state.weak[key] === undefined) {
    state.weak[key] = state.day;
    return false;
  }
  lose(state, key, state.day);
  return true;
}

function totalQuestions(deck, minutes = CERTIFY.examMinutes) {
  return Math.floor((minutes * 60) / CERTIFY.seconds[deck]);
}

function oldKeys(state, count) {
  if (count <= 0) return [];
  const certified = Object.keys(state.certified);
  const weak = shuffle(certified.filter((key) => state.weak[key]));
  const rest = shuffle(certified.filter((key) => !state.weak[key]));
  return [...weak, ...rest].slice(0, count);
}

function pickExtra(pool, last) {
  const choices = pool.length > 1 ? pool.filter((key) => key !== last) : pool;
  return choices.length ? choices[Math.floor(Math.random() * choices.length)] : null;
}

function answersByKey(results) {
  const answers = new Map();
  for (const { key, correct } of results) answers.set(key, (answers.get(key) ?? true) && correct);
  return answers;
}

export const certify = {
  onChange(listener) {
    listeners.push(listener);
  },
  onPass(listener) {
    passListeners.push(listener);
  },
  onLearn(listener) {
    learnListeners.push(listener);
  },
  favor(actor, key) {
    const deck = deckOf(key);
    const state = deck && deckState(actor, deck);
    if (!state || state.certified[key] !== undefined || state.lost[key] !== undefined || state.batch.includes(key)) return false;
    state.queue = state.queue.filter((other) => other !== key);
    const untouched = examClosed(state) || state.qualified === state.day ? [] : learnKeys(state).filter((other) => !(state.counts[other] > 0));
    const swapped = untouched.at(-1);
    if (swapped) {
      state.batch = state.batch.map((other) => (other === swapped ? key : other));
      state.queue.unshift(swapped);
    } else state.queue.unshift(key);
    changed(actor);
    return true;
  },
  totalQuestions,
  viewSeconds(deck) {
    return deck === RELEARN.id ? CERTIFY.relearnViewSeconds : CERTIFY.viewSeconds;
  },
  sitWords(deck) {
    return deck === RELEARN.id ? Infinity : CERTIFY.sitWords;
  },
  sitSeconds(deck) {
    return deck === RELEARN.id ? CERTIFY.relearnSitSeconds : CERTIFY.sitSeconds;
  },
  studyFee(deck, mode) {
    if (DRILL_FEES[mode]) return CERTIFY[DRILL_FEES[mode]];
    return deck === RELEARN.id ? CERTIFY.relearnFee : this.fee(deck, CERTIFY.learnFee);
  },
  batch(actor, deck) {
    const state = deckState(actor, deck);
    return state.batch.map((key) => ({ key, ready: state.carry.includes(key), count: state.counts[key] ?? 0 }));
  },
  finished(actor, deck) {
    const state = deckState(actor, deck);
    return !state.batch.length && !state.queue.length && state.cursor >= DECKS[deck].cards.length;
  },
  learnLeft(actor, deck) {
    const state = deckState(actor, deck);
    if (examClosed(state)) return [];
    return learnKeys(state).filter((key) => (state.counts[key] ?? 0) < CERTIFY.remember);
  },
  batchProgress(actor, deck) {
    const state = deckState(actor, deck);
    if (!state.batch.length || examClosed(state)) return 0;
    return 1 - this.learnLeft(actor, deck).length / state.batch.length;
  },
  remember(actor, deck, key) {
    const state = deckState(actor, deck);
    state.counts[key] = (state.counts[key] ?? 0) + 1;
    if (!state.viewed.includes(key)) state.viewed.push(key);
    changed(actor);
    if (state.counts[key] >= CERTIFY.remember) announceLearn(actor, [key]);
  },
  forget(actor, deck, key) {
    const state = deckState(actor, deck);
    state.counts[key] = 0;
    if (!state.viewed.includes(key)) state.viewed.push(key);
    changed(actor);
  },
  viewed(actor, deck, key) {
    const state = deckState(actor, deck);
    if (state.lost[key] !== undefined || state.viewed.includes(key)) return;
    state.viewed.push(key);
    changed(actor);
  },
  studyAll(actor, deck) {
    const state = deckState(actor, deck);
    for (const key of learnKeys(state)) {
      state.counts[key] = Math.max(state.counts[key] ?? 0, CERTIFY.remember);
      if (!state.viewed.includes(key)) state.viewed.push(key);
    }
    changed(actor);
    announceLearn(actor, learnKeys(state));
  },
  certified(actor, deck) {
    return Object.keys(deckState(actor, deck).certified);
  },
  certifiedDays(actor, deck) {
    return Object.entries(knownDeck(actor, deck)?.certified ?? {});
  },
  cardStatus(actor, deck) {
    const state = knownDeck(actor, deck);
    return { certified: state?.certified ?? {}, lost: state?.lost ?? {}, batch: state?.batch ?? [] };
  },
  certifiedCount(actor, deck) {
    return memo(actor, `count:${deck}`, () => Object.keys(deckState(actor, deck).certified).length);
  },
  stamp(actor) {
    return `${today()}:${revisionOf(actor)}`;
  },
  groupsCertified(actor, deck, groups) {
    const certified = knownDeck(actor, deck)?.certified ?? {};
    const cards = (DECKS[deck]?.cards ?? []).filter((card) => groups.includes(card.group));
    return cards.length > 0 && cards.every((card) => certified[card.key] !== undefined);
  },
  finishDay(actor, deck) {
    const state = deckState(actor, deck);
    const batches = memo(actor, `batches:${deck}`, () => batchesLeft(actor, state, deck));
    if (!batches) return null;
    const outOfTries = this.needsInternal(actor, deck) && !this.internalTriesLeft(actor, deck);
    const doneToday = examClosed(state) || outOfTries || examsOver();
    return state.day + batches - (doneToday ? 0 : 1);
  },
  certifiedTotal(actor) {
    return DECK_IDS.reduce((sum, deck) => sum + Object.keys(knownDeck(actor, deck)?.certified ?? {}).length, 0);
  },
  deckSize(deck) {
    return DECKS[deck]?.cards.length ?? 0;
  },
  allDecksSize() {
    return DECK_IDS.reduce((sum, deck) => sum + DECKS[deck].cards.length, 0);
  },
  needsInternal(actor, deck) {
    const state = deckState(actor, deck);
    return learnKeys(state).length > 0 && state.qualified !== state.day;
  },
  internalTriesLeft(actor, deck) {
    return Math.max(0, CERTIFY.internalTries - deckState(actor, deck).tries);
  },
  internalReady(actor, deck) {
    return this.needsInternal(actor, deck) && this.learnLeft(actor, deck).length === 0 && !this.examTaken(actor, deck) && this.internalTriesLeft(actor, deck) > 0;
  },
  qualified(actor, deck) {
    const state = deckState(actor, deck);
    if (!state.batch.length) return false;
    return state.qualified === state.day || learnKeys(state).length === 0;
  },
  examTaken(actor, deck) {
    return examClosed(deckState(actor, deck));
  },
  passedToday(actor, deck) {
    const state = deckState(actor, deck);
    return examsToday(state) > 0 && state.examPassed;
  },
  extraCost(actor, deck) {
    if (!this.passedToday(actor, deck)) return 0;
    const cost = memo(actor, `block:${deck}`, () => nextBlock(actor, deckState(actor, deck), deck).length);
    return minuteOfDay(gameNow()) + blockMinutes(cost) <= CERTIFY.close ? cost : 0;
  },
  underway(actor, deck) {
    const state = deckState(actor, deck);
    const outOfTries = this.needsInternal(actor, deck) && !this.internalTriesLeft(actor, deck);
    if (!state.batch.length || examClosed(state) || outOfTries) return false;
    return state.extraDay === state.day || this.batchProgress(actor, deck) > 0;
  },
  openExtra(actor, deck, purse) {
    const cost = this.extraCost(actor, deck);
    if (!cost || !purse.take(BOOST_SEED, cost)) return false;
    const state = deckState(actor, deck);
    Object.assign(state, { qualified: null, tries: 0, examDay: null, exams: 0, examPassed: false, extraDay: state.day });
    fill(actor, state, deck);
    changed(actor);
    return true;
  },
  retaking(actor, deck) {
    return examsToday(deckState(actor, deck)) > 0;
  },
  fee(deck, base) {
    return base * (CERTIFY.feeScale[deck] ?? 1);
  },
  examFee(actor, deck) {
    return this.fee(deck, this.retaking(actor, deck) ? CERTIFY.retakeFee : CERTIFY.examFee);
  },
  beginInternal(actor, deck) {
    if (!this.internalReady(actor, deck)) return null;
    const state = deckState(actor, deck);
    state.tries += 1;
    changed(actor);
    const fresh = learnKeys(state);
    return shuffle([...fresh, ...oldKeys(state, totalQuestions(deck) - fresh.length)]);
  },
  internalExtra(actor, deck, last = null) {
    const state = deckState(actor, deck);
    return pickExtra([...learnKeys(state), ...Object.keys(state.certified)], last);
  },
  gradeInternal(actor, deck, results) {
    const state = deckState(actor, deck);
    const fresh = learnKeys(state);
    const failed = [];
    const revoked = [];
    for (const [key, correct] of answersByKey(results)) {
      if (fresh.includes(key)) {
        if (!correct) {
          state.counts[key] = 0;
          failed.push(key);
        }
        continue;
      }
      if (state.certified[key] && gradeOld(state, key, correct)) revoked.push(key);
    }
    const passed = results.length > 0 && results.every((result) => result.correct);
    if (passed) state.qualified = state.day;
    changed(actor);
    if (passed) announcePass(actor, deck, 'internal', state.day);
    return { passed, failed, revoked };
  },
  examQuestions(actor, deck) {
    const state = deckState(actor, deck);
    const fresh = [...state.batch];
    return shuffle([...fresh, ...oldKeys(state, totalQuestions(deck) - fresh.length)]);
  },
  reviewQuestions(actor, deck, seconds = CERTIFY.sitSeconds) {
    const state = deckState(actor, deck);
    const weak = shuffle(Object.keys(state.weak).filter((key) => state.certified[key] !== undefined));
    return weak.slice(0, Math.floor(seconds / CERTIFY.seconds[deck]));
  },
  reviewCount(actor, deck, seconds = CERTIFY.sitSeconds) {
    return Math.min(weakCount(actor, deck), Math.floor(seconds / CERTIFY.seconds[deck]));
  },
  gradeReview(actor, deck, results) {
    const state = deckState(actor, deck);
    const cleared = [];
    for (const [key, correct] of answersByKey(results)) {
      if (!correct || state.certified[key] === undefined || state.weak[key] === undefined) continue;
      delete state.weak[key];
      cleared.push(key);
    }
    if (cleared.length) changed(actor);
    return { cleared };
  },
  internalStops(actor, deck, { correct }) {
    return !correct;
  },
  examStops(actor, deck, { key, correct }) {
    return !correct && deckState(actor, deck).batch.includes(key);
  },
  examExtra(actor, deck, last = null) {
    const state = deckState(actor, deck);
    return pickExtra([...state.batch, ...Object.keys(state.certified)], last);
  },
  canPractice(actor, deck) {
    const state = deckState(actor, deck);
    return practiceFresh(state).length + Object.keys(state.certified).length > 0;
  },
  practiceQuestions(actor, deck) {
    const state = deckState(actor, deck);
    const fresh = practiceFresh(state);
    return shuffle([...fresh, ...oldKeys(state, totalQuestions(deck, CERTIFY.practiceMinutes) - fresh.length)]);
  },
  practiceExtra(actor, deck, last = null) {
    const state = deckState(actor, deck);
    return pickExtra([...practiceFresh(state), ...Object.keys(state.certified)], last);
  },
  gradePractice(results) {
    const right = results.filter((result) => result.correct).length;
    const total = results.length;
    const score = total ? right / total : 0;
    const wrong = [...answersByKey(results)].filter(([, correct]) => !correct).map(([key]) => key);
    return { right, total, score, wrong };
  },
  gradeExam(actor, deck, results) {
    const state = deckState(actor, deck);
    const fresh = [...state.batch];
    const failed = [];
    const passedFresh = [];
    const revoked = [];
    const right = results.filter((result) => result.correct).length;
    for (const [key, correct] of answersByKey(results)) {
      if (fresh.includes(key)) {
        if (correct) passedFresh.push(key);
        else {
          state.counts[key] = 0;
          state.carry = state.carry.filter((item) => item !== key);
          failed.push(key);
        }
        continue;
      }
      if (state.certified[key] && gradeOld(state, key, correct)) revoked.push(key);
    }
    const total = results.length;
    const score = total ? right / total : 0;
    const passed = total > 0 && failed.length === 0 && score >= CERTIFY.pass;
    const certified = [];
    if (passed) {
      for (const key of passedFresh) {
        state.certified[key] = state.day;
        certified.push(key);
      }
      state.batch = state.batch.filter((key) => !state.certified[key]);
      state.carry = state.carry.filter((key) => state.batch.includes(key));
    } else {
      for (const key of passedFresh) if (!state.carry.includes(key)) state.carry.push(key);
    }
    state.exams = examsToday(state) + 1;
    state.examDay = state.day;
    state.examPassed = passed;
    if (!passed) state.qualified = null;
    changed(actor);
    if (passed) announcePass(actor, deck, 'exam', state.day);
    return { passed, right, total, score, certified, carried: passed ? [] : passedFresh, failed, revoked };
  },
  relearnLeft(actor) {
    return lostKeys(actor, STAGE.lost).slice();
  },
  relearnLearned(actor) {
    return lostKeys(actor, STAGE.learned).slice();
  },
  relearnReady(actor) {
    return lostKeys(actor, STAGE.ready).slice();
  },
  relearnCount(actor) {
    return STAGES.reduce((sum, stage) => sum + lostKeys(actor, stage).length, 0);
  },
  relearnWaiting(actor) {
    return relearnSplit(actor).waiting;
  },
  lostTotal(actor) {
    return lostTotal(actor);
  },
  relearnDiamondsDue(actor) {
    relearnSplit(actor);
    const record = relearnState(actor);
    return record.paid ? 0 : record.group.length * CERTIFY.relearnDiamonds;
  },
  payRelearnGroup(actor, purse) {
    const due = this.relearnDiamondsDue(actor);
    if (!due) return true;
    if (!purse.payDiamonds(due)) return false;
    relearnState(actor).paid = true;
    changed(actor);
    return true;
  },
  trainingsToday(actor) {
    return trainingState(actor).tries;
  },
  noteTraining(actor) {
    trainingState(actor).tries += 1;
    changed(actor);
  },
  relearnRemember(actor, key) {
    const deck = deckOf(key);
    if (!deck || !lostKeys(actor, STAGE.lost).includes(key)) return false;
    setStage(actor, key, STAGE.learned);
    changed(actor);
    return true;
  },
  relearnTriesLeft(actor) {
    return Math.max(0, CERTIFY.relearnTries - relearnState(actor).tries);
  },
  relearnInternalReady(actor) {
    return lostKeys(actor, STAGE.learned).length > 0 && this.relearnTriesLeft(actor) > 0;
  },
  beginRelearnInternal(actor) {
    if (!this.relearnInternalReady(actor)) return null;
    relearnState(actor).tries += 1;
    changed(actor);
    return relearnPaper(actor, lostKeys(actor, STAGE.learned), CERTIFY.internalMinutes);
  },
  relearnInternalExtra(actor, last = null) {
    return relearnExtra(actor, lostKeys(actor, STAGE.learned), last);
  },
  gradeRelearnInternal(actor, results) {
    const fresh = new Set(lostKeys(actor, STAGE.learned));
    const failed = [];
    const revoked = [];
    for (const [key, correct] of answersByKey(results)) {
      const deck = deckOf(key);
      if (!deck) continue;
      const state = deckState(actor, deck);
      if (fresh.has(key)) {
        if (!correct) {
          state.lost[key] = STAGE.lost;
          failed.push(key);
        }
        continue;
      }
      if (state.certified[key] && gradeOld(state, key, correct)) revoked.push(key);
    }
    const passed = results.length > 0 && results.every((result) => result.correct);
    if (passed) for (const key of fresh) setStage(actor, key, STAGE.ready);
    changed(actor);
    return { passed, failed, revoked };
  },
  relearnQualified(actor) {
    return lostKeys(actor, STAGE.ready).length > 0 && lostKeys(actor, STAGE.learned).length === 0;
  },
  relearnRetaking(actor) {
    const state = relearnState(actor);
    return state.examDay === state.day && !state.examPassed;
  },
  relearnPassedToday(actor) {
    const state = relearnState(actor);
    return state.examDay === state.day && state.examPassed;
  },
  relearnExamFee(actor) {
    return this.relearnRetaking(actor) ? CERTIFY.retakeFee : CERTIFY.examFee;
  },
  relearnExamQuestions(actor) {
    return relearnPaper(actor, lostKeys(actor, STAGE.ready), CERTIFY.examMinutes);
  },
  relearnExamExtra(actor, last = null) {
    return relearnExtra(actor, lostKeys(actor, STAGE.ready), last);
  },
  relearnExamStops(actor, { key, correct }) {
    if (correct) return false;
    const deck = deckOf(key);
    return !!deck && deckState(actor, deck).lost[key] === STAGE.ready;
  },
  gradeRelearnExam(actor, results) {
    const fresh = new Set(lostKeys(actor, STAGE.ready));
    const failed = [];
    const passedFresh = [];
    const revoked = [];
    const right = results.filter((result) => result.correct).length;
    for (const [key, correct] of answersByKey(results)) {
      const deck = deckOf(key);
      if (!deck) continue;
      const state = deckState(actor, deck);
      if (fresh.has(key)) {
        if (correct) passedFresh.push(key);
        else {
          state.lost[key] = STAGE.lost;
          failed.push(key);
        }
        continue;
      }
      if (state.certified[key] && gradeOld(state, key, correct)) revoked.push(key);
    }
    const total = results.length;
    const score = total ? right / total : 0;
    const passed = total > 0 && failed.length === 0 && score >= CERTIFY.pass;
    const certified = [];
    for (const key of passedFresh) {
      const state = deckState(actor, deckOf(key));
      if (passed) {
        delete state.lost[key];
        delete state.lostOn[key];
        state.certified[key] = state.day;
        certified.push(key);
      } else state.lost[key] = STAGE.learned;
    }
    const record = relearnState(actor);
    record.examDay = record.day;
    record.examPassed = passed;
    changed(actor);
    return { passed, right, total, score, certified, carried: [], failed, revoked };
  },
  pool(actor) {
    return poolKeys(actor).slice();
  },
  poolSize(actor) {
    return poolKeys(actor).length;
  },
  poolPick: (actor) => pickFrom(poolKeys(actor)),
  certifiedAll: (actor) => certifiedKeys(actor),
  familiarity(actor, key) {
    const deck = deckOf(key);
    if (!deck) return 'new';
    const state = deckState(actor, deck);
    if (state.certified[key] !== undefined) return state.weak[key] !== undefined ? 'weak' : 'certified';
    if (state.carry.includes(key) || (state.batch.includes(key) && (state.counts[key] ?? 0) >= CERTIFY.remember)) return 'studied';
    if (state.viewed.includes(key) || state.batch.includes(key)) return 'seen';
    return 'new';
  },
  markWeak(actor, key, correct) {
    const deck = deckOf(key);
    if (!deck || correct) return;
    const state = deckState(actor, deck);
    if (!state.certified[key] || state.weak[key]) return;
    state.weak[key] = state.day;
    changed(actor);
  },
};
