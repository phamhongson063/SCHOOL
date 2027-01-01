import { ARENA, MIND } from './config.js';
import { certify } from './certify.js';
import { absorption } from './absorption.js';
import { fluency } from './fluency.js';
import { traits } from './traits.js';
import { economy } from './economy.js';
import { plainText, unitOf } from './studyDecks.js';
import { PLAYER } from './inventory.js';
import { createStore, readSaved } from './persist.js';
import { worldKey } from './saveKeys.js';
import { DAY_MINUTES, dayOf } from './clock.js';
import { randomInt, shuffle } from './random.js';
import { arenaStarts } from './arenaSchedule.js';
import { pairRound, roundCount } from './arenaPairing.js';

const KEY = worldKey('arena');
const DATA_VERSION = 2;
const PHASES = ['open', 'running', 'done'];
export const SIDES = ['a', 'b'];
const MATCH_MINUTES = ARENA.matchSeconds / 60;
const LIVE_MINUTES = MATCH_MINUTES + ARENA.grace;
const LIVE_PACE = { opening: ARENA.live.opening, pause: ARENA.live.reveal + ARENA.live.strike, closing: ARENA.live.closing };
const REPLAY_PACE = { opening: 0, pause: ARENA.pause, closing: ARENA.endPause };

const other = (side) => (side === 'a' ? 'b' : 'a');

function npcAnswer(id, key, limit, at) {
  const day = Number.isFinite(at) ? dayOf(at) : null;
  const answer = absorption.respond(id, key, limit, day);
  fluency.recall(id, key, day, answer.correct);
  return { ...answer, seconds: Math.max(0, answer.seconds - ARENA.npc.quicken) };
}
const isHuman = (id) => id === PLAYER;
const sideOf = (match, id) => (match.a === id ? 'a' : match.b === id ? 'b' : null);
const signature = (event) => `${event.phase}:${event.round}:${event.rounds[event.round]?.filter((match) => match.winner).length ?? 0}:${event.rounds.length}`;

export const capacityOf = (event) => event.size ?? ARENA.size;

export function arenaMinutes(size) {
  return ARENA.opening + roundCount(size) * (Math.ceil(size / 2 / ARENA.stages) * MATCH_MINUTES + ARENA.breather / 60);
}

export const arenaWindow = (event) => ({ from: event.at, to: event.at + arenaMinutes(capacityOf(event)) });

const blankEvent = (at) => ({ at, size: ARENA.size, phase: 'open', entrants: [], drafted: [], away: [], pot: 0, rounds: [], round: -1, places: [] });

const startsOn = (day) => arenaStarts(day).map((start) => day * DAY_MINUTES + start);
const holdsBack = (event, at) => !!event && event.at < at && event.phase !== 'done';

export function signOpensAt(at, event) {
  const previous = startsOn(dayOf(at)).filter((start) => start < at).at(-1);
  if (event && event.at === previous) return (event.doneAt ?? event.at) + ARENA.linger;
  return at - ARENA.lead;
}

function slotOf(now, event) {
  const day = dayOf(now);
  const isOpen = (at) => at <= now || (!holdsBack(event, at) && signOpensAt(at, event) <= now);
  const opened = [day - 1, day, day + 1].flatMap(startsOn).filter(isOpen);
  if (event) opened.push(event.at);
  return opened.length ? Math.max(...opened) : null;
}

export function nextStart(now) {
  const day = dayOf(now);
  return [day, day + 1].flatMap(startsOn).find((at) => at > now) ?? null;
}

const roundsOf = (event) => event.total ?? (event.rounds.length || roundCount(capacityOf(event)));

export const lastRound = (event) => event.round >= roundsOf(event) - 1;

export const roundName = (event, index) => `Vòng ${index + 1}/${roundsOf(event)}`;

const isIdList = (list) => Array.isArray(list) && list.every((id) => typeof id === 'string');

function validEvent(raw) {
  return (
    raw &&
    typeof raw === 'object' &&
    Number.isFinite(raw.at) &&
    PHASES.includes(raw.phase) &&
    isIdList(raw.entrants) &&
    (raw.away === undefined || isIdList(raw.away)) &&
    Number.isFinite(raw.pot) &&
    Number.isInteger(raw.round) &&
    Array.isArray(raw.rounds) &&
    raw.rounds.every((round) => Array.isArray(round) && round.every((match) => match && typeof match === 'object' && match.hp && match.time && Array.isArray(match.turns) && Array.isArray(match.asked))) &&
    raw.round < raw.rounds.length &&
    Array.isArray(raw.places)
  );
}

function totalsFrom(saved) {
  if (!saved.damage || typeof saved.damage !== 'object') return {};
  return Object.fromEntries(Object.entries(saved.damage).filter(([, total]) => Number.isFinite(total) && total > 0));
}

function settledFrom(saved) {
  const { settledAt, event, champions } = saved;
  return [settledAt, event?.phase === 'done' ? event.doneAt : null, champions?.[0]?.at].find(Number.isFinite) ?? null;
}

function load() {
  try {
    const saved = readSaved(KEY);
    if (saved && typeof saved === 'object' && saved.version === DATA_VERSION) {
      return {
        event: validEvent(saved.event) ? saved.event : null,
        champions: Array.isArray(saved.champions) ? saved.champions.filter((item) => Number.isFinite(item?.at) && typeof item?.id === 'string').slice(0, ARENA.champions) : [],
        damage: totalsFrom(saved),
        settledAt: settledFrom(saved),
        purged: false,
      };
    }
    if (saved) return { event: null, champions: [], damage: {}, settledAt: null, purged: true };
  } catch {}
  return { event: null, champions: [], damage: {}, settledAt: null, purged: false };
}

const playSeconds = (turn) => ARENA.read + Math.max(turn.a.seconds, turn.b.seconds);

export const turnSeconds = (turn) => playSeconds(turn) + ARENA.pause + (turn.final ? ARENA.endPause : 0);

export const matchMinutes = (match) => match.turns.reduce((sum, turn) => sum + turnSeconds(turn), 0) / 60;

const slowMinutes = (match) => Math.max(0, (match.rushAt ?? Infinity) - match.startAt);

export function replayMinutes(match, now) {
  const slow = slowMinutes(match);
  const elapsed = now - match.startAt;
  return elapsed <= slow ? elapsed : slow + (elapsed - slow) * ARENA.rush;
}

export function replayTime(match, minutes) {
  const slow = slowMinutes(match);
  return match.startAt + (minutes <= slow ? minutes : slow + (minutes - slow) / ARENA.rush);
}

export const replayEnd = (match) => replayTime(match, matchMinutes(match));

const endOf = (match) => match.endAt ?? replayEnd(match);

const freeAt = (match) => (match.reason === 'bye' ? match.endAt : endOf(match) + ARENA.breather / 60);

export function nextAt(event) {
  if (event?.phase !== 'running') return null;
  if (event.round < 0) return event.firstAt ?? event.at;
  const round = event.rounds[event.round];
  if (!round || round.some((match) => !match.winner)) return null;
  return Math.max(...round.map(endOf)) + ARENA.breather / 60;
}

export function damageOf({ correct, seconds }, limit = ARENA.seconds) {
  if (!correct) return 0;
  const left = Math.max(0, 1 - seconds / limit);
  return Math.round(ARENA.hit * (1 + ARENA.speed * left));
}

export const damageMoney = (damage) => Math.floor(Math.max(0, damage) / ARENA.damageReward.per) * ARENA.damageReward.money;

export const comboOf = (streak) => 1 + ARENA.combo.step * Math.min(Math.max(0, streak - 1), ARENA.combo.max);

export const enraged = (hp) => hp > 0 && hp <= ARENA.hp * ARENA.rage.below;

function cleanAnswer(raw, limit) {
  const seconds = Number(raw?.seconds);
  return { correct: raw?.correct === true, seconds: Number.isFinite(seconds) ? Math.max(0, Math.min(limit, seconds)) : limit };
}

function newMatch(a, b) {
  return { a, b, winner: null, forfeit: null, live: false, startAt: null, hp: { a: ARENA.hp, b: ARENA.hp }, time: { a: 0, b: 0 }, streak: { a: 0, b: 0 }, asked: [], pending: null, rival: null, tier: null, turns: [], reason: null, endAt: null };
}

export function tierOf(match) {
  const played = match.turns.length;
  if (played < ARENA.tiers.easy) return 'easy';
  return played >= ARENA.tiers.hard ? 'hard' : 'normal';
}

export const limitOf = (tier) => (tier === 'hard' ? ARENA.hardSeconds : ARENA.seconds);

function outOfTime(match) {
  const { opening, pause, closing } = match.live ? LIVE_PACE : REPLAY_PACE;
  const played = match.turns.reduce((sum, turn) => sum + playSeconds(turn) + pause, opening);
  return played + ARENA.read + limitOf(tierOf(match)) + pause + closing > ARENA.matchSeconds;
}

const arenaCards = (id) => ARENA.decks.reduce((sum, deck) => sum + certify.certifiedCount(id, deck), 0);

const words = new Map();

function wordOf(key) {
  if (!words.has(key)) words.set(key, plainText(unitOf(key)?.word ?? key));
  return words.get(key);
}

const oneOf = (list) => list[Math.floor(Math.random() * list.length)];

function handOf(match, deck) {
  const a = certify.certified(match.a, deck);
  const b = certify.certified(match.b, deck);
  return { a, b, pool: [...new Set([...a, ...b])] };
}

function pickKey(match, tier = 'normal') {
  const hands = ARENA.decks.map((deck) => handOf(match, deck));
  const asked = new Set(match.asked.map(wordOf));
  const side = SIDES[match.asked.length % 2];
  const source = hands.some((hand) => hand[side].length) ? side : 'pool';
  const own = (hand) => hand[source];
  const shared = (hand) => {
    const theirs = new Set(hand.b);
    return hand.a.filter((key) => theirs.has(key));
  };
  const weak = (hand) => own(hand).filter((key) => certify.familiarity(match.a, key) === 'weak' || certify.familiarity(match.b, key) === 'weak');
  const preferred = { easy: shared, hard: weak }[tier] ?? own;
  const fresh = (list) => list.filter((key) => !asked.has(wordOf(key)));
  for (const level of [(hand) => fresh(preferred(hand)), (hand) => fresh(own(hand)), (hand) => fresh(hand.pool), (hand) => hand.pool]) {
    const lists = hands.map(level).filter((list) => list.length);
    if (lists.length) return oneOf(oneOf(lists));
  }
  return null;
}

function sideAhead(match) {
  const { hp, time } = match;
  if (hp.a !== hp.b) return hp.a > hp.b ? 'a' : 'b';
  if (time.a !== time.b) return time.a < time.b ? 'a' : 'b';
  return Math.random() < 0.5 ? 'a' : 'b';
}

function settle(match, side, reason) {
  match.reason = reason;
  match.winner = match[side];
  match.live = false;
  match.pending = null;
  match.rival = null;
  match.tier = null;
}

const decide = (match, reason) => settle(match, sideAhead(match), reason);

function forfeit(match, id, at) {
  const side = sideOf(match, id);
  match.forfeit = id;
  match.endAt = at;
  settle(match, other(side), 'forfeit');
}

function endMatch(match, turn, reason) {
  turn.final = true;
  decide(match, reason);
}

function resolveTurn(match, key, answers, tier = 'normal') {
  const limit = limitOf(tier);
  const turn = { key, tier, limit };
  const moves = {};
  for (const side of SIDES) {
    moves[side] = cleanAnswer(answers[side], limit);
    match.streak[side] = moves[side].correct ? match.streak[side] + 1 : 0;
    match.time[side] += moves[side].seconds;
  }
  const right = SIDES.filter((side) => moves[side].correct);
  let striker = right.length === 1 ? right[0] : null;
  if (right.length === 2 && moves.a.seconds !== moves.b.seconds) striker = moves.a.seconds < moves.b.seconds ? 'a' : 'b';
  turn.striker = striker;
  for (const side of SIDES) {
    const move = moves[side];
    const strikes = side === striker;
    const rage = strikes && enraged(match.hp[side]);
    const combo = move.correct ? match.streak[side] : 0;
    const guarded = strikes && moves[other(side)].correct;
    const damage = strikes ? Math.round(damageOf(move, limit) * comboOf(combo) * (rage ? ARENA.rage.boost : 1) * (guarded ? ARENA.guard : 1)) + randomInt(ARENA.bonus) : 0;
    turn[side] = { ...move, damage, combo, rage, blocked: move.correct && !strikes };
  }
  if (striker) match.hp[other(striker)] = Math.max(0, match.hp[other(striker)] - turn[striker].damage);
  match.asked.push(key);
  match.pending = null;
  match.rival = null;
  match.tier = null;
  match.turns.push(turn);
  turn.hp = { ...match.hp };
  if (match.hp.a <= 0 || match.hp.b <= 0) endMatch(match, turn, 'ko');
  else if (match.turns.length >= ARENA.turns) endMatch(match, turn, 'turns');
  else if (outOfTime(match)) endMatch(match, turn, 'time');
  return turn;
}

function simulate(match, at) {
  while (!match.winner) {
    const tier = tierOf(match);
    const key = pickKey(match, tier);
    if (!key) {
      decide(match, 'empty');
      break;
    }
    const limit = limitOf(tier);
    resolveTurn(match, key, { a: npcAnswer(match.a, key, limit, at), b: npcAnswer(match.b, key, limit, at) }, tier);
  }
}

function drawRound(event) {
  event.rounds.push(pairRound(event).map(([a, b]) => newMatch(a, b)));
}

function draw(event) {
  event.entrants = shuffle([...event.entrants]);
  event.total = roundCount(event.entrants.length);
  event.rounds = [];
  event.round = -1;
  if (event.total) drawRound(event);
}

function dealt(match, side) {
  return match.turns.reduce((sum, turn) => sum + (turn[side]?.damage ?? 0), 0);
}

export function standingsOf(event, counted = (match) => !!match.winner) {
  const rows = new Map(event.entrants.map((id, order) => [id, { id, order, wins: 0, losses: 0, damage: 0, fought: false, rivals: [] }]));
  for (const round of event.rounds) {
    for (const match of round) {
      if (!match.a || !match.b || !counted(match)) continue;
      for (const side of SIDES) {
        const row = rows.get(match[side]);
        if (!row) continue;
        row.damage += dealt(match, side);
        row.rivals.push(match[other(side)]);
        if (match.winner === match[side]) row.wins += 1;
        else row.losses += 1;
        if (match.forfeit !== match[side]) row.fought = true;
      }
    }
  }
  const schedule = new Map([...rows.values()].map(({ id, rivals }) => [id, rivals.reduce((sum, rival) => sum + (rows.get(rival)?.wins ?? 0), 0)]));
  return [...rows.values()].sort((a, b) => b.wins - a.wins || schedule.get(b.id) - schedule.get(a.id) || b.damage - a.damage || a.order - b.order).map((row, i) => ({ ...row, rank: i + 1 }));
}

const begun = (match) => !!match.pending || match.turns.length > 0;

const deadlineOf = (match) => match.startAt + (begun(match) ? LIVE_MINUTES : ARENA.callMinutes);

function startMatch(match, at, now, present) {
  match.startAt = at;
  if (!match.a || !match.b) {
    match.winner = match.a ?? match.b;
    match.reason = 'bye';
    match.endAt = at;
    return;
  }
  const human = [match.a, match.b].find(isHuman);
  if (human) {
    if (!present(human)) {
      forfeit(match, human, at);
      return;
    }
    match.live = true;
    if (now - at <= ARENA.callMinutes) match.startAt = Math.max(at, now);
    return;
  }
  simulate(match, at);
  match.endAt = replayEnd(match);
}

function rush(event, at) {
  for (const match of event.rounds[event.round] ?? []) {
    if (!match.a || !match.b || match.live || match.forfeit || match.rushAt != null || [match.a, match.b].some(isHuman)) continue;
    if (match.startAt !== null && match.endAt <= at) continue;
    match.rushAt = at;
    if (match.startAt !== null) match.endAt = replayEnd(match);
  }
}

function startRound(event, at, now, present) {
  event.round += 1;
  event.rounds[event.round].forEach((match, i) => {
    if (i < ARENA.stages || !match.a || !match.b) startMatch(match, at, now, present);
  });
}

function startWaiting(event, now, present) {
  const round = event.rounds[event.round];
  round.forEach((match, i) => {
    if (match.startAt !== null || i < ARENA.stages) return;
    const before = round[i - ARENA.stages];
    if (!before.winner) return;
    const at = freeAt(before);
    if (now >= at) startMatch(match, at, now, present);
  });
}

export function createArena({ ledger, roster = () => [], present = () => false }) {
  const state = load();
  const purged = state.purged;
  delete state.purged;
  const store = createStore(KEY, () => ({ version: DATA_VERSION, savedAt: Date.now(), ...state }));
  if (purged) store.save();
  const finished = [];
  const thought = new Map();

  function eventOf(at, now) {
    if (at === null || (state.event && state.event.at > at)) return null;
    if (!state.event || state.event.at < at) {
      if (state.event) wrapUp(state.event);
      state.event = blankEvent(at);
      if (now >= at) state.event.phase = 'done';
      store.save();
    }
    return state.event;
  }

  function draftOrder(ids) {
    const money = new Map(ids.map((id) => [id, ledger.purse(id).money]));
    return shuffle(ids).sort((a, b) => money.get(a) - money.get(b));
  }

  function draft(event) {
    const taken = new Set(event.entrants);
    const pool = draftOrder(roster().filter((id) => !isHuman(id) && !taken.has(id)));
    event.drafted ??= [];
    for (const id of pool) {
      if (event.entrants.length >= capacityOf(event)) break;
      event.entrants.push(id);
      event.drafted.push(id);
    }
  }

  function placesOf(event) {
    const { base, perWin, champion } = ARENA.reward;
    return standingsOf(event).map(({ id, rank, wins, damage, fought }) => ({ id, rank, wins, damage, fought, weight: fought ? base + perWin * wins + (rank === 1 ? champion : 0) : 0 }));
  }

  function finish(event) {
    const places = placesOf(event);
    const total = places.reduce((sum, place) => sum + place.weight, 0);
    const drafted = new Set(event.drafted ?? []);
    let paid = 0;
    event.places = places.map(({ rank, id, wins, damage, weight, fought }) => {
      const money = total > 0 ? Math.floor((event.pot * weight) / total) : 0;
      const cut = drafted.has(id) ? Math.round(money * ARENA.draftCut) : 0;
      const intellect = economy.grantArenaIntellect(id, dayOf(event.at), wins * ARENA.intellectPerWin);
      economy.payArena(ledger.purse(id), money, cut);
      if (intellect > 0) ledger.purse(id).addIntellect(intellect);
      if (damage > 0) state.damage[id] = (state.damage[id] ?? 0) + damage;
      paid += money;
      return { rank, id, wins, damage, money: money - cut, intellect, fought };
    });
    economy.returnArena(event.pot - paid);
    for (const place of event.places) place.money += economy.payPrize(ledger.purse(place.id), damageMoney(place.damage), 'arena');
    const champion = places.find((place) => place.rank === 1 && place.fought);
    if (champion) state.champions = [{ at: event.at, id: champion.id }, ...state.champions].slice(0, ARENA.champions);
    event.phase = 'done';
    state.settledAt = event.doneAt;
    for (const listener of finished) listener(event);
  }

  function begin(event, at, present) {
    draft(event);
    event.pot += economy.sponsorArena(event.at);
    draw(event);
    event.phase = 'running';
    event.firstAt = at + ARENA.opening;
  }

  function advance(event, now, present) {
    if (event.phase === 'running' && event.round < 0) {
      const first = event.firstAt ?? event.at;
      if (now < first) return;
      if (!event.rounds.length) {
        event.doneAt = first;
        finish(event);
        return;
      }
      startRound(event, first, now, present);
    }
    while (event.phase === 'running') {
      const round = event.rounds[event.round];
      for (const match of round) {
        if (!match.live || now < deadlineOf(match)) continue;
        const at = deadlineOf(match);
        forfeit(match, [match.a, match.b].find(isHuman), at);
        rush(event, at);
      }
      startWaiting(event, now, present);
      if (event.rounds.length < roundsOf(event) && round.every((match) => match.winner)) drawRound(event);
      const next = nextAt(event);
      if (next === null || now < next) return;
      if (lastRound(event)) {
        event.doneAt = next;
        finish(event);
      } else startRound(event, next, now, present);
    }
  }

  function wrapUp(event) {
    const absent = () => false;
    if (event.phase === 'open') begin(event, event.at, absent);
    advance(event, Infinity, absent);
  }

  function liveMatch(id) {
    const event = state.event;
    if (event?.phase !== 'running') return null;
    return event.rounds[event.round]?.find((match) => match.live && sideOf(match, id)) ?? null;
  }

  function outlook(event, id) {
    const strength = new Map(roster().map((who) => [who, arenaCards(who) + 1]));
    const power = (who) => strength.get(who) ?? arenaCards(who) + 1;
    const rivals = event.entrants.filter((who) => who !== id);
    const taken = new Set([id, ...rivals]);
    const hopefuls = draftOrder(roster().filter((who) => !taken.has(who) && !isHuman(who)));
    const field = [...rivals, ...hopefuls].slice(0, capacityOf(event) - 1);
    const total = field.reduce((sum, who) => sum + power(who), 0);
    const odds = field.length ? power(id) / (power(id) + total / field.length) : 1;
    return { share: power(id) / (total + power(id)), wins: odds * roundCount(field.length + 1) };
  }

  function blocked(id) {
    const event = state.event;
    if (event?.phase !== 'open') return 'closed';
    if (event.entrants.includes(id)) return 'joined';
    if (event.entrants.length >= capacityOf(event)) return 'full';
    if (ledger.purse(id).money < ARENA.fee) return 'money';
    return null;
  }

  return {
    tick(now) {
      const event = eventOf(slotOf(now, state.event), now);
      if (!event) return;
      const before = signature(event);
      const here = (id) => present(id) && !event.away?.includes(id);
      if (event.phase === 'open' && now >= event.at) begin(event, event.at, here);
      if (event.phase === 'running') advance(event, now, here);
      if (signature(event) !== before) store.save();
    },
    version: DATA_VERSION,
    purged,
    onFinish(listener) {
      finished.push(listener);
    },
    get event() {
      return state.event;
    },
    get champions() {
      return state.champions;
    },
    get settledAt() {
      return state.settledAt;
    },
    isOver(at) {
      return state.event?.at > at || (state.event?.at === at && state.event.phase === 'done');
    },
    winsLeft(id, at, now) {
      const event = state.event?.at === at ? state.event : null;
      if (!event) return at > now ? roundCount(ARENA.size) : 0;
      const joined = event.entrants.includes(id);
      if (event.phase === 'open') return joined || (at > now && event.entrants.length < capacityOf(event)) ? roundCount(capacityOf(event)) : 0;
      if (event.phase === 'done' || !joined) return 0;
      const undrawn = roundsOf(event) - event.rounds.length;
      return undrawn + event.rounds.flat().filter((match) => match.a && match.b && sideOf(match, id) && (!match.winner || match.winner === id)).length;
    },
    totalDamage(id) {
      return state.damage[id] ?? 0;
    },
    get prize() {
      const event = state.event;
      if (event?.phase === 'running') return event.pot;
      return economy.arenaPrize(event?.phase === 'open' ? event.at : undefined) + (event?.phase === 'open' ? event.pot : 0);
    },
    blocked,
    register(id) {
      if (blocked(id) || !ledger.purse(id).spend(ARENA.fee)) return false;
      economy.collect(ARENA.fee, id, 'arenaFee');
      const event = state.event;
      event.entrants.push(id);
      store.save();
      return true;
    },
    consider(id, now, cost = 0) {
      const event = state.event;
      if (isHuman(id) || event?.phase !== 'open' || blocked(id) || !roster().includes(id)) return false;
      const { npc } = ARENA;
      if (now < (thought.get(id) ?? -Infinity) + npc.rethink) return false;
      thought.set(id, now);
      if (ledger.purse(id).money < ARENA.fee + npc.reserve) return false;
      const prize = economy.arenaPrize(event.at) + event.pot;
      const { share, wins } = outlook(event, id);
      const intellect = Math.min(wins * ARENA.intellectPerWin, economy.arenaIntellectLeft(id, dayOf(event.at))) * MIND.intellectValue * traits.diligence(id);
      const damageGold = ((wins * ARENA.hp) / ARENA.damageReward.per) * ARENA.damageReward.money;
      return prize * share + damageGold + intellect - cost > ARENA.fee && Math.random() < npc.eager;
    },
    lostOut(id) {
      return state.event?.phase === 'running' && state.event.rounds.flat().some((match) => match.winner && match.winner !== id && sideOf(match, id));
    },
    holdOf(id, from, to) {
      const event = state.event;
      if (!event?.entrants.includes(id) || event.away?.includes(id) || !(event.at < to) || event.phase === 'open') return null;
      const until = event.phase === 'done' ? event.doneAt : to;
      if (!Number.isFinite(until) || until <= from) return null;
      return { from: Math.max(from, event.at), to: Math.min(to, until) };
    },
    liveMatch,
    clash(id, now, span) {
      const event = state.event;
      if (!event?.entrants.includes(id) || event.away?.includes(id)) return null;
      if (event.phase === 'open') return now + span > event.at ? 'soon' : null;
      if (event.phase === 'running') return 'running';
      return null;
    },
    mayEnter(id) {
      const event = state.event;
      return event?.phase === 'running' && event.entrants.includes(id);
    },
    away(id) {
      return !!state.event?.away?.includes(id);
    },
    leave(id, now) {
      const event = state.event;
      const started = event?.phase === 'running' || (event?.phase === 'open' && now >= event.at);
      if (!started || !event.entrants.includes(id)) return;
      event.away ??= [];
      if (event.away.includes(id)) return;
      event.away.push(id);
      const match = liveMatch(id);
      if (match) {
        forfeit(match, id, now);
        rush(event, now);
      }
      store.save();
    },
    back(id) {
      const event = state.event;
      if (!event?.away?.includes(id)) return;
      event.away = event.away.filter((other) => other !== id);
      store.save();
    },
    question(id, now) {
      const match = liveMatch(id);
      if (!match) return null;
      const side = sideOf(match, id);
      const rival = other(side);
      if (!match.pending) {
        const tier = tierOf(match);
        match.pending = pickKey(match, tier);
        if (!match.pending) {
          decide(match, 'empty');
          match.endAt = now;
          rush(state.event, now);
          store.save();
          return null;
        }
        match.tier = tier;
        match.rival = npcAnswer(match[rival], match.pending, limitOf(tier), now);
        store.save();
      }
      match.tier ??= tierOf(match);
      const limit = limitOf(match.tier);
      match.rival ??= npcAnswer(match[rival], match.pending, limit, now);
      return {
        key: match.pending,
        seconds: limit,
        tier: match.tier,
        hp: { ...match.hp },
        side,
        opponent: match[rival],
        turn: match.turns.length + 1,
        rival: { ...match.rival },
      };
    },
    play(id, answer, now) {
      const match = liveMatch(id);
      if (!match?.pending) return null;
      const side = sideOf(match, id);
      const rival = other(side);
      const key = match.pending;
      const tier = match.tier ?? tierOf(match);
      certify.markWeak(id, key, answer.correct);
      const turn = resolveTurn(match, key, { [side]: answer, [rival]: match.rival ?? npcAnswer(match[rival], key, limitOf(tier), now) }, tier);
      if (match.winner) {
        match.endAt = now;
        rush(state.event, now);
      }
      store.save();
      return turn;
    },
  };
}
