import { AWAY, ENERGY, PET } from './config.js';
import { between, hashText, makeRandom } from './random.js';
import { traits } from './traits.js';

const TASK = 'petRaid';
const BORED_KEY = 'pet:raid';
const CHECK_SECONDS = 3;
const RULES = PET.raid;
const CHEER_CHANCE = 0.22;
const CHEERS = ['Cố lên!', 'Né đi!', 'Đánh mạnh vào!', 'Hay lắm!', '🔥'];

export class RaidBehavior {
  raidResolved(now, day, minutes) {
    const odds = this.town.petRaid.resolve(this.id, { energy: this.purse.energy / ENERGY.max, minutes, fresh: traits.fresh(this.id, BORED_KEY, now) }, now);
    return makeRandom(hashText(`raid:${day}:${this.id}`))() < odds;
  }

  raidPlan(now, day, minutes = AWAY.walk) {
    const raid = this.town.petRaid;
    const live = raid?.live(now);
    if (!live || (!raid.canJoin(this.id, now) && !raid.canReturn(this.id, now)) || !this.raidResolved(now, day, minutes)) return null;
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
