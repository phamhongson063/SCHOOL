import { BOAR } from './config.js';
import { createStore, readSaved } from './persist.js';
import { dayOf, gameMinutesOf } from './clock.js';
import { worldKey } from './saveKeys.js';
import { pickWeighted } from './lifeRules.js';
import { certify } from './certify.js';
import { between } from './random.js';
import { unitOf } from './studyDecks.js';
import {
  BOARDS,
  BOAR_FIELD,
  ROUND_MINUTES,
  aroundBoar,
  behindBoard,
  boardOf,
  boardsFor,
  counterLane,
  dodgeOdds,
  guessBoard,
  headHp,
  huntEnd,
  huntPurse,
  huntShareLeft,
  huntShares,
  huntSignOpen,
  huntStart,
  huntGatherAt,
  huntTime,
  huntWorth,
  inLane,
  laneSpot,
  leaveLane,
  nextMight,
  pickWord,
  postAt,
  restSpot,
} from './boarRules.js';

const KEY = worldKey('boarHunt');
const PHASES = ['open', 'live', 'done'];
const PRESENCE = gameMinutesOf(BOAR.presenceSeconds);
const EPS = 1e-6;

const ids = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []);
const isCount = (value) => Number.isInteger(value) && value > 0;
const amounts = (raw, keep) => (raw && typeof raw === 'object' ? Object.fromEntries(Object.entries(raw).filter(([id, value]) => keep(id, value))) : {});
const blankHunt = (day) => ({ day, phase: 'open', entrants: [], fighters: [], here: {}, headHp: 0, hp: 0, maxHp: 0, hits: {}, settled: huntStart(day) });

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
    hits: amounts(raw.hits, (id, value) => mine(id, value) && isCount(value)),
    settled: number(raw.settled, huntStart(raw.day)),
  };
}

function cleanLast(raw) {
  if (!raw || !Number.isInteger(raw.day) || !Array.isArray(raw.places)) return null;
  const number = (value) => (Number.isFinite(value) ? value : 0);
  const places = raw.places
    .filter((place) => typeof place?.id === 'string')
    .map(({ id, hits, prize, intellect }) => ({ id, hits: number(hits), prize: number(prize), intellect: number(intellect) }));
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
  const boar = { x: BOAR_FIELD.x, z: BOAR_FIELD.z, heading: 0, speed: 0, act: null };
  const roam = { to: null, rest: 0, flinch: 0, calm: 0 };
  let round = null;
  let stones = [];
  let lastWord = null;

  const emit = (event) => {
    for (const listener of listeners) listener(event);
  };
  const huntAt = (now) => (state.hunt?.day === dayOf(now) ? state.hunt : null);
  const fitCrew = (hunt) => (hunt ? hunt.entrants.filter((id) => !human(id) && able(id)).length : 0);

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
    stones = [];
    if (!hunt.entrants.length) return;
    const rows = hunt.entrants.map((id) => ({ id, hits: hunt.hits[id] ?? 0 }));
    const pot = rows.some((row) => row.hits > 0) ? sponsor(huntPurse(won)) : 0;
    const places = huntShares(rows, pot).sort((a, b) => b.hits - a.hits);
    let paid = 0;
    for (const place of places) {
      if (place.prize > 0) pay(place.id, place.prize);
      if (place.intellect > 0) award(place.id, place.intellect);
      if (place.hits > 0) state.totals[place.id] = (state.totals[place.id] ?? 0) + place.hits;
      paid += place.prize;
    }
    if (pot > paid) refund(pot - paid);
    state.might = nextMight(state.might, won);
    state.last = { day: hunt.day, at: won ? hunt.settled : huntEnd(hunt.day), won, places };
    emit({ type: 'finish', won });
  }

  function score(hunt, id, count) {
    hunt.hits[id] = (hunt.hits[id] ?? 0) + count;
    hunt.hp = Math.max(0, hunt.hp - count);
  }

  const dodges = (id) => Math.random() < dodgeOdds({ energy: energyOf(id), skill: skillOf(id) });

  function playUnseen(hunt) {
    const present = hunt.entrants.filter((id) => !human(id) && (hunt.here[id] ?? -Infinity) > hunt.settled && energyOf(id) > BOAR.quitEnergy);
    for (const id of present) enlist(hunt, id, hunt.settled);
    const key = present.length ? pickWord(present, lastWord) : null;
    if (!key) return;
    lastWord = key;
    const right = 0;
    const slots = BOARDS.map(() => 0);
    const places = present.map((id) => {
      const { board } = guessBoard(id, key, right, hunt.day);
      return { id, board, at: postAt(board, slots[board]++) };
    });
    for (const place of places) if (place.board === right) score(hunt, place.id, BOAR.stones);
    if (hunt.hp <= 0) return;
    const lane = counterLane(places, right);
    if (lane) for (const place of places) if (inLane(lane, place.at) && !dodges(place.id)) hurt(place.id);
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
    const next = { key, ...boardsFor(key), stage: 'think', left: BOAR.thinkSeconds, limit: BOAR.thinkSeconds, picks: new Map(), slots: BOARDS.map(() => 0), places: new Map(), goals: new Map(), frozen: new Set(), struck: new Set(), lane: null, run: 0, outcome: null, board: null };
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

  function close(outcome, seconds) {
    round.outcome = outcome;
    boar.speed = 0;
    boar.act = null;
    enter('stun', seconds);
    store.save();
  }

  function walk(to, speed, dt) {
    const gap = distance(boar, to);
    const step = Math.min(gap, speed * dt);
    if (gap > 0) {
      face(to, 5, dt);
      boar.x += ((to.x - boar.x) / gap) * step;
      boar.z += ((to.z - boar.z) / gap) * step;
    }
    boar.speed = speed;
    return gap - step < 0.05;
  }

  const roamPoint = (angle, radius) => ({ x: BOAR_FIELD.x + Math.cos(angle) * radius, z: BOAR_FIELD.z + Math.sin(angle) * radius });

  function trot(dt) {
    boar.act = null;
    if (roam.rest > 0) {
      roam.rest -= dt;
      boar.speed = 0;
      boar.act = roam.pawing ? 'paw' : null;
      return;
    }
    roam.to ??= roamPoint(Math.random() * Math.PI * 2, between(0.4, 1) * BOAR.roam.radius);
    if (!walk(roam.to, BOAR.roam.trot, dt)) return;
    roam.to = null;
    if (Math.random() > BOAR.roam.restChance) return;
    roam.rest = between(...BOAR.roam.rest);
    roam.pawing = Math.random() < 0.6;
  }

  function dash(dt) {
    boar.act = null;
    roam.to = null;
    roam.rest = 0;
    roam.calm = Math.max(0, roam.calm - dt);
    if (roam.flinch > 0) {
      roam.flinch -= dt;
      boar.speed = 0;
      boar.act = 'flinch';
      return;
    }
    const angle = Math.atan2(boar.z - BOAR_FIELD.z, boar.x - BOAR_FIELD.x);
    walk(roamPoint(angle + 0.7, BOAR.roam.radius), BOAR.roam.dash, dt);
  }

  function lockPlaces(hunt, crew) {
    for (const { id, at } of crew) {
      const board = boardOf(at.x, at.z);
      round.places.set(id, { board, stones: board === null ? 0 : BOAR.stones, next: human(id) ? 0 : between(0.15, 0.7) });
      if (human(id) && board !== null) certify.markWeak(id, round.key, board === round.right);
    }
    const standing = (wanted) => [...round.places].filter(([, { board }]) => board !== null && (board === round.right) === wanted).map(([id]) => id);
    enter('throw', BOAR.throwSeconds);
    emit({ type: 'reveal', right: standing(true), wrong: standing(false) });
  }

  function launch({ id, at }) {
    const place = round.places.get(id);
    const passed = round.limit - round.left;
    if (!place?.stones || passed < place.next) return false;
    const right = place.board === round.right;
    place.stones--;
    place.next = passed + (human(id) ? BOAR.throwGap : between(0.75, 1));
    stones.push({ id, right, left: BOAR.stoneSeconds });
    emit({ type: 'throw', id, right, from: { x: at.x, z: at.z } });
    return true;
  }

  function flyStones(hunt, dt) {
    if (!stones.length) return;
    for (const stone of stones) stone.left -= dt;
    const landed = stones.filter((stone) => stone.left <= 0);
    stones = stones.filter((stone) => stone.left > 0);
    for (const { id, right } of landed) {
      if (right) score(hunt, id, 1);
      if (right && roam.calm <= 0) {
        roam.flinch = BOAR.roam.flinch;
        roam.calm = BOAR.roam.flinchGap;
      }
      emit({ type: 'stone', id, right });
    }
    if (!(hunt.maxHp > 0) || hunt.hp > 0) return;
    finish(hunt, true);
    store.save();
  }

  function strikeBack(crew) {
    const standing = crew.map(({ id, at }) => ({ id, at, board: round.places.get(id)?.board ?? null }));
    const lane = counterLane(standing, round.right, boar);
    if (!lane) {
      const beaten = standing.some(({ board }) => board === round.right);
      close(beaten ? 'daze' : 'calm', beaten ? BOAR.dazeSeconds : BOAR.shakeSeconds);
      emit({ type: beaten ? 'daze' : 'calm' });
      return;
    }
    round.lane = lane;
    enter('windup', BOAR.windupSeconds);
    boar.speed = 0;
    boar.act = 'paw';
    const threatened = crew.filter(({ at }) => inLane(lane, at));
    for (const { id, at } of threatened) {
      if (human(id)) continue;
      if (dodges(id)) round.goals.set(id, { ...leaveLane(lane, at), at: between(...BOAR.dodge.react) });
      else round.frozen.add(id);
    }
    emit({ type: 'windup', board: lane.board, threatened: threatened.map(({ id }) => id) });
  }

  function runCharge(crew, dt) {
    const { lane } = round;
    const reach = lane.length - BOAR.bodyReach * 2;
    const before = round.run;
    round.run = Math.min(reach, round.run + BOAR.speed * dt);
    boar.speed = BOAR.speed;
    boar.x = lane.from.x + lane.dir.x * round.run;
    boar.z = lane.from.z + lane.dir.z * round.run;
    for (const { id, at } of crew) {
      const { ahead } = laneSpot(lane, at);
      if (round.struck.has(id) || !inLane(lane, at) || ahead < before - BOAR.bodyReach || ahead > round.run + BOAR.bodyReach) continue;
      round.struck.add(id);
      hurt(id);
      emit({ type: 'hit', id, dx: lane.dir.x, dz: lane.dir.z });
    }
    if (round.run < reach - EPS) return;
    round.board = lane.board;
    emit({ type: 'smash', board: lane.board, dir: { ...lane.dir } });
    close('charged', BOAR.shakeSeconds);
  }

  function play(hunt, crew, dt) {
    flyStones(hunt, dt);
    if (hunt.phase === 'done') return;
    if (!round && crew.length) round = newRound(crew);
    if (!round) {
      trot(dt);
      return;
    }
    round.left -= dt;
    if (round.stage === 'think') {
      trot(dt);
      if (round.left <= 0) lockPlaces(hunt, crew);
    } else if (round.stage === 'throw') {
      dash(dt);
      for (const one of crew) if (!human(one.id)) launch(one);
      if (round.left <= 0) strikeBack(crew);
    } else if (round.stage === 'windup') {
      face({ x: boar.x + round.lane.dir.x, z: boar.z + round.lane.dir.z }, 6, dt);
      if (round.left > 0) return;
      boar.heading = Math.atan2(round.lane.dir.x, round.lane.dir.z);
      boar.act = null;
      enter('charge', 0);
    } else if (round.stage === 'charge') runCharge(crew, dt);
    else if (round.left <= 0) round = crew.length ? newRound(crew) : null;
  }

  function rest(dt) {
    round = null;
    stones = [];
    trot(dt);
  }

  function lieDown(day) {
    round = null;
    boar.speed = 0;
    boar.act = null;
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
      if (round.stage === 'windup' || round.stage === 'charge') {
        const dodge = round.goals.get(id);
        const passed = round.stage === 'charge' ? Infinity : round.limit - round.left;
        return dodge && passed >= dodge.at ? { x: dodge.x, z: dodge.z, run: true } : null;
      }
      if (round.stage !== 'think') return null;
      const pick = pickOf(hunt, id);
      if (BOAR.thinkSeconds - round.left < pick.at) return null;
      const way = aroundBoar(at, pick.post, boar);
      return { x: way.x, z: way.z, run: true };
    },
    moodOf(id) {
      if (!round) return null;
      return { round, stage: round.stage, frozen: round.frozen.has(id) };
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
    get choosing() {
      return round?.stage === 'think';
    },
    throwStone: (id, at) => round?.stage === 'throw' && launch({ id, at }),
    view(now, who = null) {
      const hunt = huntAt(now);
      const card = round && unitOf(round.key);
      return {
        phase: hunt?.phase ?? 'open',
        hp: hunt?.hp ?? 0,
        maxHp: hunt?.maxHp ?? 0,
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
          lane: round.lane,
          outcome: round.outcome,
          board: round.board,
          mine: round.places.get(who) ?? null,
          struck: round.struck.has(who),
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
