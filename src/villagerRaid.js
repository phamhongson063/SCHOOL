import { AWAY, ENERGY, MIND, PET } from './config.js';
import { PET_CARD, stoneId } from './inventory.js';
import { petCards } from './petCards.js';
import { pets } from './petHome.js';
import { raidCallOdds, raidHunger, rankStake, wealthOf } from './raidCall.js';
import { between, hashText, makeRandom } from './random.js';
import { traits } from './traits.js';

const TASK = 'petRaid';
const BORED_KEY = 'pet:raid';
const CHECK_SECONDS = 3;
const RULES = PET.raid;
const STAKE = RULES.call.stake;
const CHEER_CHANCE = 0.22;
const CHEERS = ['Cố lên!', 'Né đi!', 'Đánh mạnh vào!', 'Hay lắm!', '🔥'];

export class RaidBehavior {
  raidHeart(now, minutes) {
    return this.town.petRaid.resolve(this.id, { energy: this.purse.energy / ENERGY.max, minutes, fresh: traits.fresh(this.id, BORED_KEY, now) }, now);
  }

  heedsRaid({ minutes, day }, trip, stake) {
    const pet = pets.view(this.id, minutes);
    if (!pet) return false;
    const odds = raidCallOdds({
      heart: this.raidHeart(minutes, trip),
      hunger: raidHunger(pet, { stock: (stone) => this.purse.count(stoneId(stone)), cards: this.purse.count(PET_CARD) + petCards.list(this.id).length }),
      riches: wealthOf(this.wealth(), MIND.comfortMoney),
      stake,
      crew: this.town.petRaid.crewOn(day),
    });
    return makeRandom(hashText(`raid:${day}:${this.id}`))() < odds;
  }

  eventStake(ctx) {
    const { arena, loto, fireworks, boarHunt } = this.town;
    const { minutes } = ctx;
    if (arena?.clash(this.id, minutes, 0) === 'running') return arena.lostOut(this.id) ? STAKE.spectator : 1;
    if (this.lotoDue(ctx)) return loto.placeOf(this.id, minutes) ? STAKE.lotoWon : loto.near(this.id, minutes) ? STAKE.lotoNear : STAKE.loto;
    if (this.fireworksDue(ctx)) {
      if (!fireworks.live(minutes)) return STAKE.waiting;
      const ranks = fireworks.standings(minutes);
      return rankStake(ranks.findIndex(({ id }) => id === this.id), ranks.length);
    }
    if (this.boarDue(ctx)) return boarHunt.live(minutes) ? STAKE.hunt : STAKE.waiting;
    return null;
  }

  raidCalled(ctx, walk = null) {
    const raid = this.town.petRaid;
    if (!raid?.live(ctx.minutes)) return false;
    const fighting = raid.fighting(this.id, ctx.minutes);
    const key = `${Math.floor((ctx.minutes * 60) / CHECK_SECONDS)}:${fighting}:${walk}`;
    if (this.raidPoll?.key !== key) this.raidPoll = { key, goes: this.weighRaid(ctx, walk, fighting) };
    return this.raidPoll.goes;
  }

  weighRaid(ctx, walk, fighting) {
    const raid = this.town.petRaid;
    const { minutes, day } = ctx;
    const live = raid.live(minutes);
    const stake = this.eventStake(ctx);
    if (stake === null || stake >= 1 || (!fighting && !raid.canJoin(this.id, minutes) && !raid.canReturn(this.id, minutes))) return false;
    const trip = walk ?? (this.town.raidSeat ? this.walkMinutes(this.town.raidSeat(0)) : AWAY.walk);
    if (!fighting && live.end - minutes <= trip) return false;
    const goes = this.raidAnswer === day || this.heedsRaid(ctx, fighting ? 0 : trip, stake);
    if (goes) this.raidAnswer = day;
    return goes;
  }

  raidPlan(now, day, minutes = AWAY.walk) {
    const raid = this.town.petRaid;
    const live = raid?.live(now);
    if (!live || (!raid.canJoin(this.id, now) && !raid.canReturn(this.id, now))) return null;
    const ctx = { ...this.town.context, minutes: now, day };
    if (this.eventStake(ctx) === null ? !this.heedsRaid(ctx, minutes, 0) : !this.raidCalled(ctx, minutes)) return null;
    const left = live.end - now;
    return left > minutes ? { left, gain: RULES.joy } : null;
  }

  wantsRaid(ctx) {
    return !!this.town.petRaid?.live(ctx.minutes) && this.raidPlan(ctx.minutes, ctx.day, this.walkMinutes(this.town.raidSeat(0))) !== null;
  }

  raidOption(ctx) {
    const walk = this.walkMinutes(this.town.raidSeat(0));
    const plan = this.raidPlan(ctx.minutes, ctx.day, walk);
    if (!plan) return null;
    const minutes = walk + plan.left;
    return { kind: 'petRaid', questless: true, minutes, rate: plan.gain / minutes, go: () => this.goRaid() };
  }

  goRaid() {
    const raid = this.town.petRaid;
    this.task = TASK;
    const leave = () => {
      raid.leave(this.id);
      this.lookAt = null;
      this.task = null;
      this.wait(between(0.5, 2));
    };
    const stay = () => {
      const ctx = this.town.context;
      if (!raid.fighting(this.id, ctx.minutes) || this.eventSeatWanted(ctx)) return leave();
      if (Math.random() < CHEER_CHANCE) this.say(CHEERS[Math.floor(Math.random() * CHEERS.length)], 1.6);
      this.wait(CHECK_SECONDS, stay);
    };
    const arrive = () => {
      if (!raid.join(this.id, this.town.context.minutes)) return leave();
      traits.tire(this.id, BORED_KEY, this.town.context.minutes);
      this.lookAt = this.town.raidSpot;
      stay();
    };
    this.travel(this.town.raidPlaceOf(this.id), {
      then: arrive,
      fail: () => this.travel(this.town.raidPlaceOf(this.id, true), { then: arrive, fail: leave }),
    });
  }
}
