import { BOAR, ENERGY } from './config.js';
import { createStore, readSaved } from './persist.js';
import { dayOf, gameMinutesOf } from './clock.js';
import { worldKey } from './saveKeys.js';
import { pickWeighted } from './lifeRules.js';
import { certify } from './certify.js';
import { between, randomInt } from './random.js';
import { unitOf } from './studyDecks.js';
import {
  BOARDS,
  BOAR_FIELD,
  ROUND_MINUTES,
  aroundRing,
  behindBoard,
  boardOf,
  boardsFor,
  canHitBoar,
  counterLanes,
  dodgeOdds,
  freePostIndex,
  freeSpot,
  freshHerd,
  growHerd,
  guessBoard,
  herdFallen,
  huntEnd,
  huntPurse,
  huntShareLeft,
  huntShares,
  huntSignOpen,
  huntStart,
  huntGatherAt,
  huntTime,
  nextStrength,
  huntWorth,
  inLane,
  isFallen,
  laneSpot,
  leaveLane,
  pickWord,
  postAt,
  restSpot,
} from './boarRules.js';

const KEY = worldKey('boarHunt');
const PHASES = ['open', 'live', 'done'];
const PRESENCE = gameMinutesOf(BOAR.presenceSeconds);
const EPS = 1e-6;
const UNHURT = freshHerd();

const ids = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []);
const isCount = (value) => Number.isInteger(value) && value > 0;
const amounts = (raw, keep) => (raw && typeof raw === 'object' ? Object.fromEntries(Object.entries(raw).filter(([id, value]) => keep(id, value))) : {});
const blankHunt = (day) => ({ day, phase: 'open', entrants: [], fighters: [], here: {}, herd: freshHerd(), hits: {}, stamina: {}, settled: huntStart(day) });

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
    herd: freshHerd().map((_, i) => ({
      hp: number(raw.herd?.[i]?.hp, number(raw.hp) / BOAR.herd),
      maxHp: number(raw.herd?.[i]?.maxHp, number(raw.maxHp) / BOAR.herd),
    })),
    hits: amounts(raw.hits, (id, value) => mine(id, value) && isCount(value)),
    stamina: amounts(raw.stamina, (id, value) => mine(id, value) && value >= 0 && value <= ENERGY.max),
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
  const strength = Number.isFinite(saved?.strength) && saved.strength > 0 ? saved.strength : BOAR.strength.start;
  return { hunt: cleanHunt(saved?.hunt), strength, totals: amounts(saved?.totals, (_, value) => isCount(value)), last: cleanLast(saved?.last) };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createBoarHunt({ charge, prize, sponsor, pay, refund, award, human, able, skillOf }) {
  const state = load();
  const store = createStore(KEY, () => state);
  const listeners = [];
  const herd = { angle: 0, leg: 0, rest: 0 };
  const slotOf = ({ turn }) => ({ x: BOAR_FIELD.x + Math.cos(herd.angle + turn) * BOAR.roam.radius, z: BOAR_FIELD.z + Math.sin(herd.angle + turn) * BOAR.roam.radius });
  const boars = Array.from({ length: BOAR.herd }, (_, i) => {
    const turn = (i * Math.PI * 2) / BOAR.herd;
    return { index: i, turn, ...slotOf({ turn }), heading: -turn, speed: 0, act: null, pawing: false, flinch: 0, calm: 0 };
  });
  let round = null;
  let stones = [];
  let lastWord = null;
  let present = [];
  const claims = new Map();

  const emit = (event) => {
    for (const listener of listeners) listener(event);
  };
  const huntAt = (now) => (state.hunt?.day === dayOf(now) ? state.hunt : null);
  const isDown = (index) => !!state.hunt && isFallen(state.hunt.herd[index]);
  const uprightBoars = () => {
    const upright = boars.filter(({ index }) => !isDown(index));
    return upright.length ? upright : boars;
  };
  const pickTarget = () => {
    const upright = uprightBoars();
    return upright[Math.floor(Math.random() * upright.length)].index;
  };
  const heldSpots = (except = null) => [
    ...present.filter(({ id }) => human(id) && id !== except).map(({ at }) => at),
    ...[...claims].filter(([id]) => id !== except).map(([, spot]) => spot),
  ];
  const fitCrew = (hunt) => (hunt ? hunt.entrants.filter((id) => !human(id) && able(id)).length : 0);

  function enlist(hunt, id, now) {
    if (hunt.fighters.includes(id)) return false;
    const added = BOAR.hpPerHead * state.strength * (hunt.fighters.length ? huntShareLeft(hunt.day, now) : 1);
    hunt.fighters.push(id);
    growHerd(hunt.herd, added);
    return true;
  }

  function begin(hunt) {
    hunt.phase = 'live';
    hunt.settled = huntStart(hunt.day);
  }

  function finish(hunt, won) {
    hunt.phase = 'done';
    round = null;
    stones = [];
    claims.clear();
    if (!hunt.entrants.length) return;
    if (hunt.fighters.length) state.strength = nextStrength(state.strength, won);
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
    state.last = { day: hunt.day, at: won ? hunt.settled : huntEnd(hunt.day), won, places };
    emit({ type: 'finish', won, places });
  }

  function score(hunt, id, target) {
    const body = hunt.herd[target];
    hunt.hits[id] = (hunt.hits[id] ?? 0) + 1;
    body.hp = Math.max(0, body.hp - 1);
  }

  function volley(hunt, id) {
    let target = pickTarget();
    for (let left = randomInt(BOAR.stones); left > 0; left--) {
      if (isDown(target)) target = pickTarget();
      score(hunt, id, target);
    }
  }

  const staminaLeft = (id) => state.hunt.stamina[id] ?? ENERGY.max;
  const reaches = (id) => staminaLeft(id) > 0 || Math.random() * BOARDS.length < 1;
  const dodges = (id) => Math.random() < dodgeOdds({ energy: staminaLeft(id), skill: skillOf(id) });

  function hurt(id) {
    state.hunt.stamina[id] = Math.max(0, staminaLeft(id) - BOAR.hitEnergy);
  }

  function playUnseen(hunt) {
    const present = hunt.entrants.filter((id) => !human(id) && (hunt.here[id] ?? -Infinity) > hunt.settled);
    for (const id of present) enlist(hunt, id, hunt.settled);
    const key = present.length ? pickWord(present, lastWord) : null;
    if (!key) return;
    lastWord = key;
    const right = 0;
    const slots = BOARDS.map(() => 0);
    const places = [];
    for (const id of present) {
      const { board } = guessBoard(id, key, right, hunt.day);
      if (reaches(id)) places.push({ id, board, at: postAt(board, slots[board]++) });
    }
    for (const place of places) if (place.board === right) volley(hunt, place.id);
    if (herdFallen(hunt.herd)) return;
    const lanes = counterLanes(places, right, uprightBoars().map(() => BOAR_FIELD));
    for (const place of places) if (lanes.some((lane) => inLane(lane, place.at)) && !dodges(place.id)) hurt(place.id);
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
      if (herdFallen(hunt.herd)) finish(hunt, true);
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
    const next = { key, ...boardsFor(key), stage: 'think', left: BOAR.thinkSeconds, limit: BOAR.thinkSeconds, picks: new Map(), slots: BOARDS.map(() => 0), places: new Map(), goals: new Map(), frozen: new Set(), struck: new Set(), lanes: [], outcome: null };
    emit({ type: 'word', key });
    return next;
  }

  function pickOf(hunt, id) {
    if (!round.picks.has(id)) {
      const { board, seconds } = guessBoard(id, round.key, round.right, hunt.day);
      const index = freePostIndex(board, round.slots[board], heldSpots());
      round.slots[board] = index + 1;
      round.picks.set(id, { board, at: Math.max(0, BOAR.thinkSeconds - round.left) + seconds, post: postAt(board, index) });
    }
    return round.picks.get(id);
  }

  function face(boar, point, rate, dt) {
    const diff = wrap(Math.atan2(point.x - boar.x, point.z - boar.z) - boar.heading);
    boar.heading += Math.max(-rate * dt, Math.min(rate * dt, diff));
  }

  function halt() {
    for (const boar of boars) Object.assign(boar, { speed: 0, act: null });
  }

  function enter(stage, seconds) {
    round.stage = stage;
    round.left = seconds;
    round.limit = seconds;
  }

  function close(outcome, seconds) {
    round.outcome = outcome;
    halt();
    enter('stun', seconds);
    store.save();
  }

  function follow(boar, speed, dt) {
    const to = slotOf(boar);
    const gap = distance(boar, to);
    boar.speed = gap > EPS ? speed : 0;
    if (gap <= EPS) return;
    const pace = gap > speed * dt * 1.5 ? speed * BOAR.roam.chase : speed;
    const step = Math.min(gap, pace * dt);
    face(boar, to, 5, dt);
    boar.x += ((to.x - boar.x) / gap) * step;
    boar.z += ((to.z - boar.z) / gap) * step;
  }

  function trot(dt) {
    halt();
    const { trot: speed, radius, leg, rest: pause, restChance } = BOAR.roam;
    const upright = uprightBoars();
    if (upright.every((boar) => distance(boar, slotOf(boar)) < 0.05)) {
      if (herd.rest > 0) {
        herd.rest -= dt;
        for (const boar of upright) boar.act = boar.pawing ? 'paw' : null;
        return;
      }
      if (herd.leg <= 0) {
        herd.leg = between(...leg);
        if (Math.random() < restChance) {
          herd.rest = between(...pause);
          for (const boar of upright) boar.pawing = Math.random() < 0.6;
          return;
        }
      }
      const turn = (speed * dt) / radius;
      herd.angle += turn;
      herd.leg -= turn;
    }
    for (const boar of upright) follow(boar, speed, dt);
  }

  function dash(dt) {
    halt();
    const { dash: speed, radius } = BOAR.roam;
    herd.leg = 0;
    herd.rest = 0;
    herd.angle += (speed * dt) / radius;
    for (const boar of uprightBoars()) {
      boar.calm = Math.max(0, boar.calm - dt);
      if (boar.flinch > 0) {
        boar.flinch -= dt;
        boar.act = 'flinch';
      } else follow(boar, speed, dt);
    }
  }

  function grab(id, next) {
    const place = round.places.get(id);
    if (!place || place.board === null || place.count) return false;
    place.count = randomInt(BOAR.stones);
    place.stones = place.count;
    place.target = pickTarget();
    place.next = next;
    return true;
  }

  function lockPlaces(hunt, crew) {
    for (const { id, at } of crew) {
      const board = boardOf(at.x, at.z);
      round.places.set(id, { board, count: 0, stones: 0, next: 0, target: 0, airborne: 0, hits: new Map() });
      if (!human(id)) grab(id, between(0.15, 0.7));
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
    if (isDown(place.target)) place.target = pickTarget();
    place.stones--;
    place.airborne++;
    place.next = passed + (human(id) ? BOAR.throwGap : between(0.75, 1));
    stones.push({ id, right, target: place.target, left: BOAR.stoneSeconds, place });
    emit({ type: 'throw', id, right, target: place.target, from: { x: at.x, z: at.z } });
    return true;
  }

  function throwRest(crew) {
    for (const one of crew) {
      const place = human(one.id) && round.places.get(one.id);
      while (place?.stones) {
        place.next = 0;
        launch(one);
      }
    }
  }

  function reportDamage(id, { hits }, targets = [...hits.keys()]) {
    for (const target of targets) {
      const amount = hits.get(target);
      if (!amount) continue;
      hits.delete(target);
      emit({ type: 'damage', id, target, amount });
    }
  }

  function reportVolleys(targets) {
    for (const [id, place] of round?.places ?? []) reportDamage(id, place, targets);
  }

  function endVolleys() {
    for (const [id, place] of round.places) {
      place.stones = 0;
      if (!place.airborne) reportDamage(id, place);
    }
  }

  function flyStones(hunt, dt) {
    if (!stones.length) return;
    for (const stone of stones) stone.left -= dt;
    const landed = stones.filter((stone) => stone.left <= 0);
    stones = stones.filter((stone) => stone.left > 0);
    for (const { id, right, target, place } of landed) {
      const struck = right && isDown(target) ? pickTarget() : target;
      const boar = boars[struck];
      const standing = !isDown(struck);
      place.airborne--;
      if (right) {
        score(hunt, id, struck);
        place.hits.set(struck, (place.hits.get(struck) ?? 0) + 1);
      }
      if (right && boar.calm <= 0) {
        boar.flinch = BOAR.roam.flinch;
        boar.calm = BOAR.roam.flinchGap;
      }
      emit({ type: 'stone', id, right });
      if (!place.stones && !place.airborne) reportDamage(id, place);
      if (standing && isDown(struck)) reportVolleys([struck]);
    }
    if (!herdFallen(hunt.herd)) return;
    reportVolleys();
    finish(hunt, true);
    store.save();
  }

  function strikeBack(crew) {
    const standing = crew.map(({ id, at }) => ({ id, at, board: round.places.get(id)?.board ?? null }));
    const upright = uprightBoars();
    const lanes = counterLanes(standing, round.right, upright).map((lane) => ({ ...lane, boar: upright[lane.boar].index, run: 0, done: false }));
    if (!lanes.length) {
      const beaten = standing.some(({ board }) => board === round.right);
      close(beaten ? 'daze' : 'calm', beaten ? BOAR.dazeSeconds : BOAR.shakeSeconds);
      emit({ type: beaten ? 'daze' : 'calm' });
      return;
    }
    round.lanes = lanes;
    enter('windup', BOAR.windupSeconds);
    halt();
    for (const lane of lanes) boars[lane.boar].act = 'paw';
    const threatened = crew.map(({ id, at }) => ({ id, at, lane: lanes.find((lane) => inLane(lane, at)) })).filter(({ lane }) => lane);
    for (const { id, at, lane } of threatened) {
      if (human(id)) continue;
      if (dodges(id)) round.goals.set(id, { ...leaveLane(lane, at), at: between(...BOAR.dodge.react) });
      else round.frozen.add(id);
    }
    emit({ type: 'windup', threatened: threatened.map(({ id }) => id) });
  }

  function runLane(lane, crew, dt) {
    const boar = boars[lane.boar];
    const reach = lane.length - BOAR.bodyReach * 2;
    const before = lane.run;
    lane.run = Math.min(reach, lane.run + BOAR.speed * dt);
    boar.speed = BOAR.speed;
    boar.x = lane.from.x + lane.dir.x * lane.run;
    boar.z = lane.from.z + lane.dir.z * lane.run;
    for (const { id, at } of crew) {
      const { ahead } = laneSpot(lane, at);
      if (round.struck.has(id) || !inLane(lane, at) || ahead < before - BOAR.bodyReach || ahead > lane.run + BOAR.bodyReach) continue;
      round.struck.add(id);
      hurt(id);
      emit({ type: 'hit', id, dx: lane.dir.x, dz: lane.dir.z });
    }
    if (lane.run < reach - EPS) return;
    lane.done = true;
    boar.speed = 0;
    emit({ type: 'smash', board: lane.board, dir: { ...lane.dir } });
  }

  function runCharge(crew, dt) {
    for (const lane of round.lanes) if (!lane.done) runLane(lane, crew, dt);
    if (round.lanes.every((lane) => lane.done)) close('charged', BOAR.shakeSeconds);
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
      for (const one of crew) launch(one);
      if (round.left > 0) return;
      throwRest(crew);
      endVolleys();
      strikeBack(crew);
    } else if (round.stage === 'windup') {
      round.lanes = round.lanes.filter((lane) => !isDown(lane.boar));
      if (!round.lanes.length) {
        close('calm', BOAR.shakeSeconds);
        emit({ type: 'calm' });
        return;
      }
      for (const { boar: index, dir } of round.lanes) face(boars[index], { x: boars[index].x + dir.x, z: boars[index].z + dir.z }, 6, dt);
      if (round.left > 0) return;
      for (const { boar: index, dir } of round.lanes) Object.assign(boars[index], { heading: Math.atan2(dir.x, dir.z), act: null });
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
    halt();
    if (state.hunt.day !== day) for (const boar of boars) Object.assign(boar, slotOf(boar));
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
      present = playing;
      play(hunt, playing, dt);
    },
    claimSpot(id, wanted, bodies) {
      const posts = round?.stage === 'think' ? [...round.picks.values()].map(({ post }) => post) : [];
      const spot = freeSpot(wanted, [...bodies, ...posts, ...heldSpots(id)]);
      claims.set(id, spot);
      return spot;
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
      if (!round) return hunt.phase === 'done' ? null : { ...aroundRing(at, restSpot(hunt.entrants.indexOf(id))), run: false };
      if (round.stage === 'windup' || round.stage === 'charge') {
        const dodge = round.goals.get(id);
        const passed = round.stage === 'charge' ? Infinity : round.limit - round.left;
        return dodge && passed >= dodge.at ? { x: dodge.x, z: dodge.z, run: true } : null;
      }
      if (round.stage !== 'think') return null;
      const pick = pickOf(hunt, id);
      if (BOAR.thinkSeconds - round.left < pick.at) return null;
      const way = aroundRing(at, pick.post);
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
    staminaOf: (who, now) => (huntAt(now)?.phase === 'live' && huntAt(now).entrants.includes(who) ? staminaLeft(who) : null),
    playing: (who, now) => huntAt(now)?.phase === 'live' && huntAt(now).entrants.includes(who),
    boars,
    nearestBoar: (at) => uprightBoars().reduce((best, boar) => (distance(boar, at) < distance(best, at) ? boar : best)),
    throwStones: (id, board = round?.places.get(id)?.board) => canHitBoar(round) && round.places.get(id)?.board === board && grab(id, round.limit - round.left),
    view(now, who = null) {
      const hunt = huntAt(now);
      const card = round && unitOf(round.key);
      return {
        phase: hunt?.phase ?? 'open',
        herd: hunt?.herd ?? UNHURT,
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
          lanes: round.lanes,
          outcome: round.outcome,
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
