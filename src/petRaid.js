import { PET } from './config.js';
import { DAY_MINUTES, dayOf, gameNow } from './clock.js';
import { clamp } from './math.js';
import { createStore, readSaved } from './persist.js';
import { PET_CARD } from './inventory.js';
import { petStats } from './petDuel.js';
import { bossElement, edgeOf, elementOf } from './petAffinity.js';
import { petQuota } from './petQuota.js';
import { skillLift } from './petSkills.js';
import { washDrops } from './petTree.js';
import { pickWeighted } from './lifeRules.js';
import { pets } from './petHome.js';
import { leadWeight } from './petRules.js';
import { answerRaid, gainCheer } from './raidQuiz.js';
import { between, hashText, makeRandom } from './random.js';
import { worldKey } from './saveKeys.js';

const KEY = worldKey('petRaid');
const RULES = PET.raid;
const ROUND = RULES.roundSeconds / 60;
const ROUNDS = Math.floor(RULES.minutes / ROUND);
const BOSSES = Object.keys(RULES.bosses);
const PLACES = Object.keys(RULES.places);

export function raidOf(day) {
  const rand = makeRandom(hashText(`petRaid:${day}`));
  rand();
  if (rand() >= RULES.odds) return null;
  const start = day * DAY_MINUTES + Math.round(RULES.from + rand() * (RULES.to - RULES.from));
  return { day, start, end: start + RULES.minutes, boss: BOSSES[Math.floor(rand() * BOSSES.length)], place: PLACES[Math.floor(rand() * PLACES.length)] };
}

const blow = (least, share, { max }) => Math.max(least, share * max);

const fresh = (day) => ({ day, round: 0, hp: 0, max: 0, fighters: {}, mobs: [], mobNo: 0, over: null });

const cleanMoods = (raw) => Object.fromEntries(Object.entries(raw ?? {}).filter(([, mood]) => Number.isFinite(mood)).map(([id, mood]) => [id, clamp(mood, -RULES.resolve.memory, RULES.resolve.memory)]));

const cleanMob = (raw) => (Number.isInteger(raw?.no) && raw.hp > 0 && raw.max >= raw.hp ? { no: raw.no, hp: raw.hp, max: raw.max } : null);

function cleanFighter(raw) {
  const fine = raw && ['hp', 'max', 'attack', 'accuracy', 'since', 'damage'].every((name) => Number.isFinite(raw[name]));
  return fine ? { hp: raw.hp, max: raw.max, attack: raw.attack, accuracy: raw.accuracy, since: raw.since, damage: raw.damage, cheer: Number.isInteger(raw.cheer) && raw.cheer > 0 ? Math.min(RULES.quiz.most, raw.cheer) : 0, slipped: raw.slipped === true, left: raw.left === true, element: elementOf(raw.element) ? raw.element : null } : null;
}

function load() {
  const raw = readSaved(KEY);
  if (!Number.isInteger(raw?.day)) return { ...fresh(null), moods: {} };
  const fighters = Object.fromEntries(Object.entries(raw.fighters ?? {}).map(([id, fighter]) => [id, cleanFighter(fighter)]).filter(([, fighter]) => fighter));
  const number = (value) => (Number.isFinite(value) && value >= 0 ? value : 0);
  return { day: raw.day, round: number(raw.round), hp: number(raw.hp), max: number(raw.max), fighters, mobs: (Array.isArray(raw.mobs) ? raw.mobs : []).map(cleanMob).filter(Boolean), mobNo: Number.isInteger(raw.mobNo) ? raw.mobNo : 0, over: raw.over === 'won' || raw.over === 'lost' ? raw.over : null, moods: cleanMoods(raw.moods) };
}

export function createPetRaid({ purseOf, onLost = null, onEvent = null, answersLive = () => false, rand = Math.random }) {
  const state = load();
  const store = createStore(KEY, () => state);
  const emit = (event) => onEvent?.(event);
  const standing = (now) => Object.entries(state.fighters).filter(([, fighter]) => fighter.hp > 0 && !fighter.left && fighter.since <= now);

  function answered(fighter, correct) {
    if (correct) fighter.cheer = gainCheer(fighter.cheer);
    else fighter.slipped = true;
  }

  function summon(team) {
    const rules = RULES.mobs;
    if (state.round % rules.every !== rules.first) return;
    const count = Math.min(rules.most, rules.base + Math.floor(team.length * rules.perPet)) - state.mobs.length;
    const strength = team.reduce((sum, [, fighter]) => sum + fighter.attack, 0) / team.length;
    const max = Math.round(RULES.power * strength * rules.hp);
    const born = Array.from({ length: Math.max(0, count) }, () => ({ no: (state.mobNo += 1), hp: max, max }));
    if (!born.length) return;
    state.mobs.push(...born);
    emit({ type: 'spawn', mobs: born.map((mob) => ({ ...mob })) });
  }

  function wound(id, fighter, amount, at, event) {
    fighter.hp -= amount;
    emit({ ...event, id, amount, hp: fighter.hp });
    if (fighter.hp > 0) return;
    pets.tire(id, at);
    emit({ type: 'faint', id });
  }

  function mobsBite(team, at, element) {
    for (const { no } of state.mobs) {
      if (rand() >= RULES.mobs.bite) continue;
      const [id, fighter] = team[Math.floor(rand() * team.length)];
      if (fighter.hp <= 0) continue;
      wound(id, fighter, Math.min(fighter.hp, Math.round(blow(RULES.mobs.hit, RULES.mobs.hitShare, fighter) * edgeOf(element, fighter.element) * between(0.8, 1.2, rand))), at, { type: 'bite', no });
    }
  }

  function enlist(id, now) {
    const pet = pets.view(id, now);
    if (!pet || pet.restLeft > 0) return null;
    const { attack, accuracy, ...stats } = petStats(pet);
    const hp = Math.round(stats.hp / (1 - stats.armor));
    return { hp: Math.max(1, Math.round(hp * pet.health)), max: hp, attack: attack * skillLift(pet), accuracy, element: pet.element, since: now };
  }

  function substitute(id, now) {
    const fresh = enlist(id, now);
    if (!fresh) return false;
    Object.assign(state.fighters[id], fresh, { left: false, slipped: false });
    emit({ type: 'join', id });
    return true;
  }

  function callBench(at) {
    for (const [id, fighter] of Object.entries(state.fighters)) {
      if (fighter.hp > 0 || fighter.left || answersLive(id)) continue;
      const next = pickWeighted(pets.bench(id, at).map((pet) => ({ pet, weight: leadWeight(pet) * (0.2 + pet.health) })));
      if (next && pets.lead(id, next.pet.no, at)) substitute(id, at);
    }
  }

  function playRound(raid, at) {
    callBench(at);
    const team = standing(at);
    if (!team.length) return;
    const foe = bossElement(raid.boss);
    summon(team);
    for (const [id, fighter] of team) {
      if (!answersLive(id) && state.round % RULES.quiz.every === 0) answered(fighter, answerRaid(id, dayOf(at)));
      const cheered = fighter.cheer > 0;
      const mood = cheered ? RULES.quiz.boost : fighter.slipped ? RULES.quiz.slip : 1;
      if (cheered) fighter.cheer -= 1;
      fighter.slipped = false;
      const hit = rand() < fighter.accuracy;
      const force = hit ? Math.round(RULES.power * fighter.attack * edgeOf(fighter.element, foe) * mood * between(0.8, 1.2, rand)) : 0;
      const mob = state.mobs.length && rand() < RULES.mobs.lure ? state.mobs[Math.floor(rand() * state.mobs.length)] : null;
      if (mob) {
        const amount = Math.min(mob.hp, force);
        mob.hp -= amount;
        fighter.damage += amount;
        if (mob.hp <= 0) state.mobs = state.mobs.filter((other) => other !== mob);
        emit({ type: 'attack', id, amount, cheered, mob: { no: mob.no, hp: mob.hp, max: mob.max }, hp: state.hp, max: state.max });
        continue;
      }
      const amount = Math.min(state.hp, force);
      fighter.damage += amount;
      state.hp -= amount;
      emit({ type: 'attack', id, amount, cheered, hp: state.hp, max: state.max });
      if (state.hp <= 0) return;
    }
    const count = Math.max(state.round % RULES.soloEvery === 0 ? 1 : 0, Math.floor(team.length * RULES.targets + rand()));
    const soften = clamp(team.length * RULES.targets * RULES.soloEvery, RULES.soloSoft, 1);
    for (let i = 0; i < count; i++) {
      const [id, fighter] = team[Math.floor(rand() * team.length)];
      if (fighter.hp <= 0) continue;
      wound(id, fighter, Math.min(fighter.hp, Math.round(blow(RULES.hit, RULES.hitShare, fighter) * edgeOf(foe, fighter.element) * soften * between(0.8, 1.2, rand))), at, { type: 'strike' });
    }
    mobsBite(team, at, foe);
  }

  function keepWounds(id, { hp, max, left }, at) {
    if (hp > 0 && !left) pets.hurt(id, hp / max, at);
  }

  function settle(raid, won, at) {
    for (const [id, fighter] of Object.entries(state.fighters)) keepWounds(id, fighter, at);
    state.over = won ? 'won' : 'lost';
    state.mobs = [];
    const [mild, harsh] = RULES.lostSeverity;
    const damage = won ? null : onLost?.(mild + (harsh - mild) * (state.max > 0 ? state.hp / state.max : 1)) ?? null;
    const { win, loss, memory, fade } = RULES.resolve;
    for (const id of Object.keys(state.moods)) state.moods[id] *= fade;
    for (const id of Object.keys(state.fighters)) state.moods[id] = clamp((state.moods[id] ?? 0) + (won ? win : -loss), -memory, memory);
    const ranked = Object.entries(state.fighters).filter(([, fighter]) => fighter.damage > 0).sort((a, b) => b[1].damage - a[1].damage);
    const most = ranked[0]?.[1].damage ?? 1;
    const [least, best] = RULES.evolve;
    const prizes = ranked.map(([id, { damage: dealt }], rank) => {
      const stones = won ? { evolve: Math.round(least + (best - least) * clamp(dealt / most, 0, 1)) } : {};
      if (!won) for (const [item, count] of Object.entries(RULES.lostGift)) purseOf(id).add(item, count);
      if (won && (rank < RULES.branchTop || rand() < RULES.branchOdds)) stones[rand() < 0.5 ? 'fierce' : 'spirit'] = 1;
      if (won && washDrops('boss', 1, rand)) stones.wash = 1;
      const [few, many] = RULES.cards;
      const cards = won ? petQuota.take(id, 'card', Math.round(few + (many - few) * clamp(dealt / most, 0, 1)), dayOf(at)) : 0;
      if (cards) purseOf(id).add(PET_CARD, cards);
      const { gain } = pets.prize(purseOf(id), stones, won ? RULES.exp : 0, 'boss', at);
      return { id, rank: rank + 1, damage: dealt, stones, cards, gain };
    });
    store.save();
    emit({ type: 'over', won, prizes, raid, damage });
  }

  const live = (now) => {
    const raid = raidOf(dayOf(now));
    return raid && now >= raid.start && now < raid.end && !(state.day === raid.day && state.over) ? raid : null;
  };

  return {
    live,
    raidOf,
    expected(now) {
      const raid = raidOf(dayOf(now));
      const over = raid && state.day === raid.day && state.over;
      return raid && !over && now >= raid.day * DAY_MINUTES + RULES.mailAt && now < raid.end ? raid : null;
    },
    upcoming(now) {
      const raid = raidOf(dayOf(now));
      return raid && now < raid.start && raid.start - now <= RULES.warn ? raid : null;
    },
    fighter: (id, now = gameNow()) => (state.day === dayOf(now) ? state.fighters[id] ?? null : null),
    fighters: (now = gameNow()) => (state.day !== dayOf(now) ? [] : Object.entries(state.fighters).filter(([, fighter]) => fighter.hp > 0 && !fighter.left).map(([id]) => id)),
    canReturn(id, now = gameNow()) {
      const fighter = live(now) && this.fighter(id, now);
      if (!fighter) return false;
      return fighter.hp > 0 ? fighter.left : !!enlist(id, now);
    },
    fighting(id, now = gameNow()) {
      const fighter = live(now) && state.day === dayOf(now) ? state.fighters[id] : null;
      return !!fighter && fighter.hp > 0 && !fighter.left;
    },
    get share() {
      return state.max > 0 && state.day === dayOf(gameNow()) ? state.hp / state.max : 1;
    },
    get mobs() {
      return state.mobs.map((mob) => ({ ...mob }));
    },
    get boss() {
      return state.day === dayOf(gameNow()) && state.max > 0 ? { hp: state.hp, max: state.max } : { hp: 1, max: 1 };
    },
    crewOn: (day) => (state.day === day ? Object.keys(state.fighters).length : 0),
    resolve(id, { energy, minutes, fresh }, now = gameNow()) {
      const pet = pets.view(id, now);
      if (!pet || !this.live(now)) return 0;
      const { base, perMight, perCrew, most, farMinutes } = RULES.resolve;
      const { hp, attack, armor } = petStats(pet);
      const might = (attack * skillLift(pet) * (hp / (1 - armor)) * pet.health) / PET.battle.hp;
      const heart = base + perMight * (might - 1) + perCrew * this.crewOn(dayOf(now)) + (state.moods[id] ?? 0);
      return clamp(heart, 0, most) * clamp(energy * 2, 0, 1) * clamp(1 - minutes / farMinutes, 0.15, 1) * fresh;
    },
    canJoin(id, now = gameNow()) {
      const raid = live(now);
      if (!raid) return false;
      if (state.day === raid.day && (state.fighters[id] || Object.keys(state.fighters).length >= RULES.fighters)) return false;
      const pet = pets.view(id, now);
      return !!pet && !(pet.restLeft > 0);
    },
    join(id, now = gameNow()) {
      const old = live(now) && state.day === dayOf(now) ? state.fighters[id] : null;
      if (old?.left && old.hp > 0) {
        old.hp = Math.max(1, Math.round(old.max * (pets.view(id, now)?.health ?? 1)));
        old.left = false;
        old.since = now;
        store.save();
        return true;
      }
      if (old && old.hp <= 0) {
        if (!substitute(id, now)) return false;
        store.save();
        return true;
      }
      if (!this.canJoin(id, now)) return false;
      const day = dayOf(now);
      if (state.day !== day) Object.assign(state, fresh(day));
      const entry = enlist(id, now);
      const { attack, accuracy } = entry;
      const extra = Math.round(RULES.stamina * RULES.power * accuracy * attack ** RULES.grit);
      state.max += extra;
      state.hp += extra;
      state.fighters[id] = { ...entry, damage: 0, cheer: 0, slipped: false, left: false };
      store.save();
      return true;
    },
    answer(id, correct, now = gameNow()) {
      if (!this.fighting(id, now)) return false;
      answered(state.fighters[id], correct);
      store.save();
      return true;
    },
    leave(id) {
      const fighter = state.fighters[id];
      if (!fighter || fighter.left) return;
      keepWounds(id, fighter, gameNow());
      fighter.left = true;
      store.save();
    },
    tick(now = gameNow()) {
      this.play(now);
      this.pillage(now);
    },
    pillage(now) {
      const today = dayOf(now);
      if (state.day === null) {
        Object.assign(state, fresh(today - 1), { over: 'lost' });
        store.save();
      }
      for (const day of [today - 1, today]) {
        const raid = day > state.day ? raidOf(day) : null;
        if (!raid || now < raid.end) continue;
        Object.assign(state, fresh(day));
        settle(raid, false, now);
      }
    },
    play(now) {
      if (state.day === null || state.over) return;
      const raid = raidOf(state.day);
      if (!raid) {
        state.over = 'lost';
        return;
      }
      const due = Math.min(ROUNDS, Math.floor((now - raid.start) / ROUND));
      while (state.round < due && state.hp > 0) {
        state.round += 1;
        playRound(raid, raid.start + state.round * ROUND);
      }
      if (state.hp <= 0) settle(raid, true, now);
      else if (now >= raid.end) settle(raid, false, now);
      else if (due > 0) store.save();
    },
  };
}
