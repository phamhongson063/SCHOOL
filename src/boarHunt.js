import { BOAR } from './config.js';
import { createStore, readSaved } from './persist.js';
import { dayOf, gameMinutesOf } from './clock.js';
import { worldKey } from './saveKeys.js';
import { pickWeighted } from './lifeRules.js';
import { certify } from './certify.js';
import { unitOf } from './studyDecks.js';
import {
  BOAR_FIELD,
  ROUND_MINUTES,
  aroundBoar,
  behindBoard,
  boardHit,
  boardOf,
  boardsFor,
  chargeSpeed,
  dodgeOdds,
  guessBoard,
  headHp,
  huntDamage,
  huntEnd,
  huntPoints,
  huntPurse,
  huntShareLeft,
  huntShares,
  huntSignOpen,
  huntStart,
  huntGatherAt,
  huntTime,
  huntWorth,
  nextMight,
  pickWord,
  postAt,
  pullOf,
  restSpot,
  sidestep,
  windupSeconds,
} from './boarRules.js';

const KEY = worldKey('boarHunt');
const PHASES = ['open', 'live', 'done'];
const PRESENCE = gameMinutesOf(BOAR.presenceSeconds);
const EPS = 1e-6;

const ids = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []);
const isCount = (value) => Number.isInteger(value) && value > 0;
const amounts = (raw, keep) => (raw && typeof raw === 'object' ? Object.fromEntries(Object.entries(raw).filter(([id, value]) => keep(id, value))) : {});
const blankHunt = (day) => ({ day, phase: 'open', entrants: [], fighters: [], here: {}, headHp: 0, hp: 0, maxHp: 0, rage: 0, lures: {}, backs: {}, settled: huntStart(day) });

function cleanHunt(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.day) || !PHASES.includes(raw.phase)) return null;
  const entrants = ids(raw.entrants);
  const mine = (id, value) => entrants.includes(id) && Number.isFinite(value);
  const number = (value, spare = 0) => (Number.isFinite(value) ? value : spare);
  return {
    day: raw.day,
    phase: raw.phase,
    entrants,
    fighters: ids(raw.fighters).filter((id) => entrants.includes(id)),
    here: amounts(raw.here, mine),
    headHp: number(raw.headHp),
    hp: number(raw.hp),
    maxHp: number(raw.maxHp),
    rage: Math.min(BOAR.rage.max, Math.max(0, Math.round(number(raw.rage)))),
    lures: amounts(raw.lures, (id, value) => mine(id, value) && isCount(value)),
    backs: amounts(raw.backs, (id, value) => mine(id, value) && isCount(value)),
    settled: number(raw.settled, huntStart(raw.day)),
  };
}

function cleanLast(raw) {
  if (!raw || !Number.isInteger(raw.day) || !Array.isArray(raw.places)) return null;
  const number = (value) => (Number.isFinite(value) ? value : 0);
  const places = raw.places
    .filter((place) => typeof place?.id === 'string')
    .map(({ id, lures, backs, points, prize, intellect }) => ({ id, lures: number(lures), backs: number(backs), points: number(points), prize: number(prize), intellect: number(intellect) }));
  return { day: raw.day, at: Number.isFinite(raw.at) ? raw.at : huntEnd(raw.day), won: raw.won === true, places };
}

function load() {
  const saved = readSaved(KEY);
  const [low, high] = BOAR.might.range;
  const might = Number.isFinite(saved?.might) ? Math.min(high, Math.max(low, saved.might)) : BOAR.might.start;
  return { hunt: cleanHunt(saved?.hunt), might, totals: amounts(saved?.totals, (_, value) => isCount(value)), last: cleanLast(saved?.last) };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createBoarHunt({ charge, prize, sponsor, pay, refund, award, hurt, human, able, energyOf, skillOf }) {
  const state = load();
  const store = createStore(KEY, () => state);
  const listeners = [];
  const boar = { x: BOAR_FIELD.x, z: BOAR_FIELD.z, heading: 0, speed: 0 };
  let round = null;
  let lastWord = null;

  const emit = (event) => {
    for (const listener of listeners) listener(event);
  };
  const huntAt = (now) => (state.hunt?.day === dayOf(now) ? state.hunt : null);
  const fitCrew = (hunt) => (hunt ? hunt.entrants.filter((id) => !human(id) && able(id)).length : 0);
  const bump = (tally, id) => {
    tally[id] = (tally[id] ?? 0) + 1;
  };

  function enlist(hunt, id, now) {
    if (hunt.fighters.includes(id)) return false;
    const added = hunt.headHp * (hunt.fighters.length ? huntShareLeft(hunt.day, now) : 1);
    hunt.fighters.push(id);
    hunt.hp += added;
    hunt.maxHp += added;
    return true;
  }

  function begin(hunt) {
    hunt.phase = 'live';
    hunt.settled = huntStart(hunt.day);
    hunt.headHp = headHp(state.might);
  }

  function finish(hunt, won) {
    hunt.phase = 'done';
    round = null;
    if (!hunt.entrants.length) return;
    const rows = hunt.entrants.map((id) => {
      const lures = hunt.lures[id] ?? 0;
      const backs = hunt.backs[id] ?? 0;
      return { id, lures, backs, points: huntPoints({ lures, backs }) };
    });
    const pot = rows.some((row) => row.points > 0) ? sponsor(huntPurse(won)) : 0;
    const places = huntShares(rows, pot).sort((a, b) => b.points - a.points);
    let paid = 0;
    for (const place of places) {
      if (place.prize > 0) pay(place.id, place.prize);
      if (place.intellect > 0) award(place.id, place.intellect);
      const damage = huntDamage(place);
      if (damage > 0) state.totals[place.id] = (state.totals[place.id] ?? 0) + damage;
      paid += place.prize;
    }
    if (pot > paid) refund(pot - paid);
    state.might = nextMight(state.might, won);
    state.last = { day: hunt.day, at: won ? hunt.settled : huntEnd(hunt.day), won, places };
    emit({ type: 'finish', won });
  }

  function smash(hunt, target, backers) {
    const helpers = backers.filter((id) => id !== target);
    bump(hunt.lures, target);
    for (const id of helpers) bump(hunt.backs, id);
    hunt.rage = 0;
    hunt.hp = Math.max(0, hunt.hp - huntDamage({ lures: 1, backs: helpers.length }));
  }

  function enrage(hunt) {
    hunt.rage = Math.min(BOAR.rage.max, hunt.rage + 1);
  }

  const dodges = (hunt, id) => Math.random() < dodgeOdds({ energy: energyOf(id), skill: skillOf(id), rage: hunt.rage });

  function playUnseen(hunt) {
    const present = hunt.entrants.filter((id) => !human(id) && (hunt.here[id] ?? -Infinity) > hunt.settled && energyOf(id) > BOAR.quitEnergy);
    for (const id of present) enlist(hunt, id, hunt.settled);
    const key = present.length ? pickWord(present, lastWord) : null;
    if (!key) return;
    lastWord = key;
    const picks = new Map(present.map((id) => [id, guessBoard(id, key, 0, hunt.day).board]));
    const target = pickWeighted(present.map((id) => ({ id, weight: pullOf({ lures: hunt.lures[id] }) }))).id;
    if (!dodges(hunt, target)) hurt(target);
    else if (picks.get(target) === 0) smash(hunt, target, present.filter((id) => picks.get(id) === 0));
    else enrage(hunt);
  }

  function advance(now) {
    const hunt = state.hunt;
    if (!hunt || hunt.phase === 'done') return false;
    let changed = false;
    if (hunt.phase === 'open' && now >= huntStart(hunt.day)) {
      begin(hunt);
      changed = true;
    }
    return changed;
  }

  function settle(now) {
    const hunt = state.hunt;
    let changed = advance(now);
    if (hunt?.phase !== 'live') return changed;
    const until = Math.min(now, huntEnd(hunt.day)) + EPS;
    while (hunt.phase === 'live' && hunt.settled + ROUND_MINUTES <= until) {
      playUnseen(hunt);
      hunt.settled += ROUND_MINUTES;
      changed = true;
      if (hunt.maxHp > 0 && hunt.hp <= 0) finish(hunt, true);
    }
    if (hunt.phase === 'live' && now >= huntEnd(hunt.day)) {
      finish(hunt, false);
      changed = true;
    }
    return changed;
  }

  function newRound(crew) {
    const key = pickWord(crew.map((one) => one.id), lastWord);
    if (!key) return null;
    lastWord = key;
    const next = { key, ...boardsFor(key), stage: 'think', left: BOAR.thinkSeconds, limit: BOAR.thinkSeconds, picks: new Map(), slots: [0, 0, 0, 0], goals: new Map(), frozen: null, target: null, dir: null, run: 0, backers: [], outcome: null, board: null };
    emit({ type: 'word', key });
    return next;
  }

  function pickOf(hunt, id) {
    if (!round.picks.has(id)) {
      const { board, seconds } = guessBoard(id, round.key, round.right, hunt.day);
      round.picks.set(id, { board, at: Math.max(0, BOAR.thinkSeconds - round.left) + seconds, post: postAt(board, round.slots[board]++) });
    }
    return round.picks.get(id);
  }

  function face(point, rate, dt) {
    const diff = wrap(Math.atan2(point.x - boar.x, point.z - boar.z) - boar.heading);
    boar.heading += Math.max(-rate * dt, Math.min(rate * dt, diff));
  }

  function enter(stage, seconds) {
    round.stage = stage;
    round.left = seconds;
    round.limit = seconds;
  }

  function aim(hunt, crew) {
    if (!crew.length) {
      close(hunt, 'miss', BOAR.shakeSeconds);
      return;
    }
    const lined = crew.filter((one) => boardOf(one.at.x, one.at.z) !== null);
    const list = lined.length ? lined : crew;
    round.target = pickWeighted(list.map((one) => ({ id: one.id, weight: pullOf({ lures: hunt.lures[one.id], distance: distance(one.at, boar) }) }))).id;
    enter('windup', windupSeconds(hunt.rage));
    emit({ type: 'windup', target: round.target });
  }

  function lock(hunt, crew, target) {
    const gap = Math.max(0.01, distance(target.at, boar));
    round.dir = { x: (target.at.x - boar.x) / gap, z: (target.at.z - boar.z) / gap };
    boar.heading = Math.atan2(round.dir.x, round.dir.z);
    round.backers = crew.filter((one) => boardOf(one.at.x, one.at.z) === round.right).map((one) => one.id);
    for (const one of crew) {
      if (human(one.id)) {
        const board = boardOf(one.at.x, one.at.z);
        if (board !== null) certify.markWeak(one.id, round.key, board === round.right);
        continue;
      }
      if (one.id === target.id && !dodges(hunt, one.id)) {
        round.frozen = one.id;
        continue;
      }
      const goal = sidestep(one.at, boar, round.dir);
      if (goal) round.goals.set(one.id, goal);
    }
  }

  function close(hunt, outcome, seconds) {
    round.outcome = outcome;
    boar.speed = 0;
    enter('stun', seconds);
    store.save();
    if (hunt.maxHp > 0 && hunt.hp <= 0) finish(hunt, true);
  }

  function crash(hunt) {
    const board = boardHit(round.dir);
    round.board = board;
    if (board === null) {
      emit({ type: 'miss', x: boar.x, z: boar.z });
      close(hunt, 'miss', BOAR.shakeSeconds);
      return;
    }
    const right = board === round.right;
    if (right) smash(hunt, round.target, round.backers);
    else enrage(hunt);
    emit({ type: 'smash', board, right, target: round.target, backers: [...round.backers], dir: { ...round.dir } });
    close(hunt, right ? 'right' : 'wrong', right ? BOAR.stunSeconds : BOAR.shakeSeconds);
  }

  function runCharge(hunt, crew, dt) {
    boar.speed = chargeSpeed(hunt.rage);
    const reach = BOAR_FIELD.board - BOAR.bodyReach * 2;
    const step = Math.min(boar.speed * dt, reach - round.run);
    boar.x += round.dir.x * step;
    boar.z += round.dir.z * step;
    round.run += step;
    const front = { x: boar.x + round.dir.x * BOAR.bodyReach, z: boar.z + round.dir.z * BOAR.bodyReach };
    const struck = crew.find((one) => distance(one.at, front) < BOAR.hitRange);
    if (struck) {
      hurt(struck.id);
      emit({ type: 'hit', id: struck.id, dx: round.dir.x, dz: round.dir.z });
      close(hunt, 'hit', BOAR.shakeSeconds);
    } else if (round.run >= reach - EPS) crash(hunt);
  }

  function goBack(dt) {
    const gap = distance(boar, BOAR_FIELD);
    if (gap < 0.05) {
      boar.speed = 0;
      return true;
    }
    const step = Math.min(gap, BOAR.walkSpeed * dt);
    face(BOAR_FIELD, 7, dt);
    boar.x += ((BOAR_FIELD.x - boar.x) / gap) * step;
    boar.z += ((BOAR_FIELD.z - boar.z) / gap) * step;
    boar.speed = BOAR.walkSpeed;
    return false;
  }

  function play(hunt, crew, dt) {
    if (!round && crew.length) round = newRound(crew);
    if (!round) {
      goBack(dt);
      return;
    }
    round.left -= dt;
    if (round.stage === 'think') {
      const ready = goBack(dt);
      if (ready && round.left <= 0) aim(hunt, crew);
      return;
    }
    if (round.stage === 'windup') {
      const target = crew.find((one) => one.id === round.target);
      if (!round.dir && !target) {
        aim(hunt, crew);
        return;
      }
      if (!round.dir) {
        face(target.at, 5, dt);
        if (round.left <= BOAR.lockSeconds) lock(hunt, crew, target);
      }
      if (round.left <= 0) {
        enter('charge', 0);
        emit({ type: 'charge' });
      }
      return;
    }
    if (round.stage === 'charge') runCharge(hunt, crew, dt);
    else if (round.left <= 0) round = crew.length ? newRound(crew) : null;
  }

  function rest(dt) {
    round = null;
    goBack(dt);
  }

  function lieDown(day) {
    round = null;
    boar.speed = 0;
    if (state.hunt.day !== day) Object.assign(boar, { x: BOAR_FIELD.x, z: BOAR_FIELD.z });
  }

  return {
    tick(now) {
      round = null;
      if (settle(now)) store.save();
    },
    step(dt, now, crew) {
      const hunt = state.hunt;
      if (advance(now)) store.save();
      if (hunt?.phase === 'live' && (now - hunt.settled >= ROUND_MINUTES || now >= huntEnd(hunt.day)) && settle(now)) store.save();
      if (hunt?.phase === 'done') return lieDown(dayOf(now));
      if (hunt?.phase !== 'live') return rest(dt);
      hunt.settled = now;
      const playing = crew.filter((one) => hunt.entrants.includes(one.id) && !behindBoard(one.at.x, one.at.z));
      if (playing.filter((one) => enlist(hunt, one.id, now)).length) store.save();
      play(hunt, playing, dt);
    },
    register(who, now) {
      if (!huntSignOpen(now) && !(human(who) && huntTime(now))) return 'closed';
      if (huntAt(now)?.phase === 'done') return 'closed';
      if (huntAt(now)?.entrants.includes(who)) return 'already';
      if (!human(who) && fitCrew(huntAt(now)) >= BOAR.crew) return 'full';
      if (!charge(who, BOAR.fee)) return 'poor';
      if (!huntAt(now)) state.hunt = blankHunt(dayOf(now));
      const { hunt } = state;
      hunt.entrants.push(who);
      advance(now);
      store.save();
      return 'ok';
    },
    attend(who, now, until = now + PRESENCE) {
      const hunt = huntAt(now);
      if (!hunt?.entrants.includes(who) || hunt.phase === 'done') return;
      hunt.here[who] = Math.max(hunt.here[who] ?? -Infinity, until);
    },
    goalOf(id, at) {
      const hunt = state.hunt;
      if (!hunt || !hunt.entrants.includes(id)) return null;
      if (!round) return hunt.phase === 'done' ? null : { ...restSpot(hunt.entrants.indexOf(id)), run: false };
      if (round.frozen === id) return null;
      const dodge = round.goals.get(id);
      if (dodge) return round.stage === 'windup' || round.stage === 'charge' ? { ...dodge, run: true } : null;
      if (round.stage !== 'think') return null;
      const pick = pickOf(hunt, id);
      if (BOAR.thinkSeconds - round.left < pick.at) return null;
      const way = aroundBoar(at, pick.post);
      return { x: way.x, z: way.z, run: true };
    },
    worth(id, now, { need, diligence, caution }) {
      const hunt = huntAt(now);
      const heads = hunt?.entrants.length ?? 0;
      return huntWorth({ pot: prize(), heads, need, diligence, caution, share: huntShareLeft(dayOf(now), now) });
    },
    roomFor(id, now) {
      const hunt = huntAt(now);
      return !hunt || (hunt.phase !== 'done' && (hunt.entrants.includes(id) || fitCrew(hunt) < BOAR.crew));
    },
    clash(who, now, span) {
      const hunt = huntAt(now);
      return !!hunt && hunt.phase !== 'done' && hunt.entrants.includes(who) && now + span > huntGatherAt(hunt.day);
    },
    signOpen: (now) => (huntSignOpen(now) || huntTime(now)) && huntAt(now)?.phase !== 'done',
    joined: (who, now) => !!huntAt(now)?.entrants.includes(who),
    fought: (who, now) => !!huntAt(now)?.fighters.includes(who),
    prize,
    over: (now) => huntAt(now)?.phase === 'done',
    live: (now) => huntTime(now) && huntAt(now)?.phase !== 'done',
    playing: (who, now) => huntAt(now)?.phase === 'live' && huntAt(now).entrants.includes(who),
    boar,
    view(now) {
      const hunt = huntAt(now);
      const card = round && unitOf(round.key);
      return {
        phase: hunt?.phase ?? 'open',
        hp: hunt?.hp ?? 0,
        maxHp: hunt?.maxHp ?? 0,
        rage: hunt?.rage ?? 0,
        round: round && {
          id: round,
          word: card.word,
          reading: card.reading,
          meaning: card.meaning,
          texts: round.texts,
          right: round.right,
          stage: round.stage,
          left: Math.max(0, round.left),
          limit: round.limit,
          target: round.target,
          locked: !!round.dir,
          outcome: round.outcome,
          board: round.board,
        },
      };
    },
    lastResult: () => state.last,
    get settledAt() {
      return state.last?.at ?? null;
    },
    totalOf: (id) => state.totals[id] ?? 0,
    onEvent(listener) {
      listeners.push(listener);
    },
  };
}
