import * as THREE from 'three';
import { between } from './random.js';
import { CROPS } from './cropData.js';
import { ITEMS, seedId, fishId } from './inventory.js';
import { FISHING, ENERGY, FIREFLY, HUNTING, CERTIFY } from './config.js';
import { FIELD_TREES } from './farm.js';
import { iconTag } from './itemArt.js';
import { biteSeconds, fishLuck, payCast, rodOf, rollFish } from './fishRules.js';
import { BAGGED, CAUGHT, ESCAPED, FIELD, GOSSIP, MISSED, REST, SNAPPED, TEND, pick } from './villagerData.js';
import { traits } from './traits.js';
import { quests } from './quests.js';
import { findElement } from './petElements.js';
import { dayOf } from './clock.js';
import { economy } from './economy.js';
import { netFunds } from './holdings.js';
import { strollOdds } from './lifeRules.js';
import { seedCash } from './market.js';

const SIGN_SECONDS = 2.4;
const SWAT_POLL = 0.25;

export class WorkBehavior {
  nearby(radius) {
    const a = Math.random() * Math.PI * 2;
    const r = between(1.5, radius);
    return new THREE.Vector3(this.position.x + Math.cos(a) * r, 0, this.position.z + Math.sin(a) * r);
  }

  farmFunds() {
    const bank = this.town.bank;
    return netFunds({ money: this.purse.money, savings: bank?.savingsOf(this.id) ?? 0, debt: bank?.debt(this.id) ?? 0 });
  }

  farmCash() {
    return this.town.farm.leaseCash(this) + seedCash(this);
  }

  seedChoice() {
    const purse = this.purse;
    let best = null;
    let most = 0;
    for (const id of Object.keys(CROPS)) {
      const count = purse.count(seedId(id));
      if (count > most) {
        most = count;
        best = id;
      }
    }
    return best;
  }

  goFarm(idle = () => this.leisure(), job = this.town.farm.jobFor(this, this.seedChoice())) {
    const farm = this.town.farm;
    if (!job) {
      idle();
      return;
    }
    const stand = job.stand ?? farm.standFor(job.index, this.position);
    farm.claim(job, this.id);
    this.job = job;
    this.task = 'farm';
    this.travel(stand, { then: () => this.work(), fail: () => {
      this.dropJob();
      this.wait(1.5);
    } });
  }

  canHunt() {
    const wildlife = this.town.wildlife;
    if (!wildlife) return false;
    return this.purse.energy >= HUNTING.energy + ENERGY.workMin && wildlife.hunters < HUNTING.villagerHunters && wildlife.hasPrey;
  }

  goHunt() {
    const wildlife = this.town.wildlife;
    const prey = wildlife.claim(this);
    if (!prey) return false;
    this.task = 'hunt';
    this.hunting = { prey };
    const stand = wildlife.standFor(prey, this.position);
    this.travel(new THREE.Vector3(stand.x, 0, stand.z), {
      then: () => this.pounce(),
      fail: () => this.endHunt(),
    });
    return true;
  }

  pounce() {
    const session = this.hunting;
    const ctx = this.town.context;
    const wildlife = this.town.wildlife;
    if (!session || this.needsSleep(ctx) || !wildlife.reachable(session.prey, this.position) || !this.payHunt()) {
      this.endHunt();
      return;
    }
    const prey = session.prey;
    this.facing = Math.atan2(prey.x - this.position.x, prey.z - this.position.z);
    if (Math.random() < traits.skill(this.id, 'hunt')) {
      const item = wildlife.capture(prey);
      this.purse.add(item, 1);
      quests.note(this.id, 'hunt', ctx.day);
      findElement(this.purse, 'hunt', ctx.minutes);
      this.luckyIntellect('hunt', ctx.day);
      if (Math.random() < 0.7) this.say(`${pick(BAGGED)} ${iconTag(ITEMS[item])}`, 1.8);
    } else {
      wildlife.scare(prey, this.position);
      if (Math.random() < 0.6) this.say(pick(MISSED), 1.6);
    }
    this.endHunt();
  }

  payHunt() {
    if (!this.purse.spendEnergy(HUNTING.energy)) return false;
    traits.train(this.id, 'hunt', HUNTING.energy, this.town.context?.day);
    return true;
  }

  endHunt() {
    this.town.wildlife?.release(this);
    this.hunting = null;
    this.task = null;
    this.wait(between(1, 2));
  }

  goFirefly() {
    const fly = this.town.fireflies?.claim(this, this.position);
    if (!fly) return false;
    this.task = 'firefly';
    this.fireflyUntil = null;
    this.chaseFirefly();
    return true;
  }

  chaseFirefly() {
    const ctx = this.town.context;
    const fly = this.town.fireflies.claimOf(this);
    if (!fly || !ctx.night || this.needsSleep(ctx)) {
      this.endFirefly();
      return;
    }
    this.travel(new THREE.Vector3(fly.x, 0, fly.z), { then: () => this.swatFirefly(), fail: () => this.endFirefly() });
  }

  swatFirefly() {
    const field = this.town.fireflies;
    this.fireflyUntil ??= this.now + FIREFLY.villagerSwat;
    const fly = field.claimOf(this);
    if (!fly || this.now >= this.fireflyUntil) {
      this.endFirefly();
      return;
    }
    if (Math.hypot(fly.x - this.position.x, fly.z - this.position.z) >= FIREFLY.catchRadius) {
      this.chaseFirefly();
      return;
    }
    this.wait(SWAT_POLL, () => this.swatFirefly());
  }

  endFirefly() {
    this.town.fireflies?.release(this);
    this.fireflyUntil = null;
    this.task = null;
    this.wait(between(0.5, 1.5));
  }

  canFish() {
    const purse = this.purse;
    const river = this.town.river;
    return !!rodOf(purse) && purse.count('bait') > 0 && purse.energy >= ENERGY.costs.fish && river.hasRoom && river.anglers < FISHING.villagerAnglers;
  }

  goFish() {
    const river = this.town.river;
    const berth = river.pick(this.position, this);
    if (!berth) return false;
    this.task = 'fish';
    const [lo, hi] = FISHING.villagerCasts;
    river.aim(this, berth);
    this.fishing = { spot: berth.spot, berth, casts: lo + Math.floor(Math.random() * (hi - lo + 1)), biteAt: 0, done: false };
    this.walkToBerth(berth);
    return true;
  }

  walkToBerth(berth) {
    this.travel(new THREE.Vector3(berth.stand.x, 0, berth.stand.z), { then: () => this.castLine(), fail: () => this.endFishing() });
  }

  holdBerth() {
    const session = this.fishing;
    const river = this.town.river;
    if (river.hold(this, session.berth)) return true;
    const other = river.berthFor(this, session.spot, this.position);
    if (!other) {
      this.endFishing();
      return false;
    }
    session.berth = other;
    river.aim(this, other);
    this.walkToBerth(other);
    return false;
  }

  nextTurn() {
    const session = this.fishing;
    session.nextCastAt = null;
    if (this.fx) this.fx.angler.stop();
    if (session.casts <= 0 || !this.town.river.hasFish(session.spot)) {
      this.endFishing();
      return;
    }
    this.castLine();
  }

  castLine() {
    const session = this.fishing;
    const ctx = this.town.context;
    if (!session || session.casts <= 0 || this.needsSleep(ctx) || !this.town.river.hasFish(session.spot)) {
      this.endFishing();
      return;
    }
    if (!this.holdBerth()) return;
    const cast = this.payCast();
    if (!cast) {
      this.endFishing();
      return;
    }
    if (cast.broke) this.say(pick(SNAPPED), 1.8);
    session.casts -= 1;
    session.rod = cast.rod;
    session.done = false;
    session.reelAt = null;
    session.nextCastAt = null;
    this.facing = session.berth.facing;
    this.effects.angler.cast(session.berth.float, cast.rod);
    session.biteAt = this.now + biteSeconds(cast.rod);
    this.state = 'fishing';
  }

  payCast() {
    const cast = payCast(this.purse);
    if (cast) traits.train(this.id, 'fish', ENERGY.costs.fish, this.town.context?.day);
    return cast;
  }

  landFish(spot, minutes, rod) {
    const skill = traits.skill(this.id, 'fish');
    if (!(Math.random() < skill && this.town.river.take(spot))) return null;
    const fish = rollFish(minutes, fishLuck(skill, rod));
    this.purse.add(fishId(fish), 1);
    const day = dayOf(minutes);
    quests.note(this.id, 'fish', day);
    findElement(this.purse, 'fish', minutes);
    this.luckyIntellect('fish', day);
    return fish;
  }

  fishBite() {
    const session = this.fishing;
    if (!this.town.river.hasFish(session.spot)) {
      this.endFishing();
      return;
    }
    session.done = true;
    const answer = between(...FISHING.villagerAnswer);
    session.reelAt = this.now + answer;
    this.effects.angler.bite();
    this.say('🤔', answer);
  }

  resolveBite() {
    const session = this.fishing;
    session.reelAt = null;
    const ctx = this.town.context;
    this.effects.angler.reel();
    const fish = this.landFish(session.spot, ctx.minutes, session.rod);
    if (fish) {
      const float = session.berth.float;
      this.effects.harvest.start({ count: 1, at: { x: float.x, y: 0.05, z: float.z }, height: 0.1, item: fishId(fish) });
      if (Math.random() < 0.6) this.say(`${pick(CAUGHT)} ${iconTag(ITEMS[fishId(fish)])}`, 1.8);
    } else if (Math.random() < 0.5) {
      this.say(pick(ESCAPED), 1.8);
    }
    session.nextCastAt = this.now + FISHING.castPause;
  }

  endFishing() {
    this.leaveQueue();
    this.town.river.leave(this);
    if (this.fx) this.fx.angler.stop();
    this.fishing = null;
    this.task = null;
    this.wait(between(0.5, 1.5));
  }

  leisure() {
    this.task = 'leisure';
    this.lookAt = null;
    const farm = this.town.farm;
    const r = Math.random();
    const plot = farm.randomPlot(this.id);
    if (r < 0.3 && plot >= 0) {
      const spot = farm.spot(plot);
      this.travel(farm.standFor(plot, this.position), {
        then: () => {
          this.facing = Math.atan2(spot.x - this.position.x, spot.z - this.position.z);
          if (Math.random() < 0.5) this.say(pick(TEND), 2.2);
          this.wait(between(3, 6));
        },
      });
      return;
    }
    if (r < 0.5) {
      const friend = this.town.companion(this, 30);
      if (friend) {
        const a = Math.random() * Math.PI * 2;
        const meet = new THREE.Vector3(friend.position.x + Math.cos(a) * 1.1, 0, friend.position.z + Math.sin(a) * 1.1);
        this.travel(meet, {
          then: () => {
            this.lookAt = friend.position;
            this.say(pick(GOSSIP), 2.6);
            if (friend.state === 'idle' && friend.task === 'leisure' && Math.random() < 0.6) {
              friend.lookAt = this.position;
              friend.say(pick(GOSSIP), 2.4);
            }
            this.wait(between(5, 9));
          },
        });
        return;
      }
    }
    const townie = Math.random() < strollOdds(this.tasteFor('farm'));
    if (r < 0.75 || townie) {
      const point = townie ? this.town.strollPoint() : this.town.fieldEdgePoint();
      this.travel(point, {
        speed: this.walkSpeed,
        then: () => {
          if (!townie && Math.random() < 0.2) this.say(pick(FIELD), 2.2);
          this.wait(between(2, 5));
        },
      });
      return;
    }
    const [tx, tz] = pick(FIELD_TREES);
    this.travel(new THREE.Vector3(tx + 0.5 + between(-0.6, 0.6), 0, tz - 1.3), {
      then: () => {
        if (Math.random() < 0.5) this.say(pick(REST), 2);
        this.wait(between(6, 12));
      },
    });
  }

  showPen(on) {
    this.bubble.setPen(on);
  }

  signLease(job) {
    const farm = this.town.farm;
    const sign = farm.signOf(job.bed);
    this.facing = Math.atan2(sign.x - this.position.x, sign.z - this.position.z);
    this.showPen(true);
    this.wait(SIGN_SECONDS, () => {
      this.showPen(false);
      farm.signLease(job.bed, this.id, job.offer);
      farm.release(job, this.id);
      this.job = null;
      this.wait(between(0.6, 1.2));
    });
    this.lookAt = sign;
  }

  tend(job) {
    traits.train(this.id, 'farm', ENERGY.costs[job.action] ?? 0, this.town.context?.day);
    const reply = this.town.farm.act(job.action, job.index, job.choice, this.id);
    const changed = this.town.farm.changed();
    if (changed) quests.note(this.id, 'farm', this.town.context?.day);
    if (changed && CERTIFY.harvestQuizIcons[job.action] && Math.random() < CERTIFY.harvestQuiz && this.answerPool()) {
      const day = this.town.context?.day;
      const prize = economy.harvestPrize(this.id, Number.isInteger(day) ? day : undefined);
      if (prize === 'intellect') {
        this.purse.addIntellect(1);
        this.say('💡', 1.6);
      } else if (prize === 'coin') {
        economy.reward(this.purse, CERTIFY.harvestCoin);
      } else {
        this.purse.add('energy', 1);
        this.say('⚡', 1.6);
      }
    }
    return reply;
  }

  work() {
    const job = this.job;
    const farm = this.town.farm;
    if (!job) {
      this.wait(0.5);
      return;
    }
    if (job.action === 'lease') {
      this.signLease(job);
      return;
    }
    const cost = ENERGY.costs[job.action] ?? 0;
    if (!this.purse.spendEnergy(cost)) {
      farm.release(job, this.id);
      this.job = null;
      this.say('Mệt quá, nghỉ chút đã...', 1.8);
      this.wait(between(4, 8));
      return;
    }
    const spot = farm.spot(job.index);
    this.facing = Math.atan2(spot.x - this.position.x, spot.z - this.position.z);
    const effect = farm.effectFor(job.index, job.action, this.id);
    const finish = () => {
      const reply = this.tend(job);
      const follow = farm.followUp(job.action, job.index, this.id);
      const next = follow ? { index: job.index, action: follow } : null;
      if (!next) farm.release(job, this.id);
      this.job = next;
      if (reply && (job.action === 'harvest' || Math.random() < 0.25)) this.say(reply);
      this.wait(0.8 + Math.random() * 1.6, next && (() => this.work()));
    };
    if (!effect) {
      finish();
      return;
    }
    const runner = this.effects[effect.kind];
    if (effect.applyAt === 'start') {
      finish();
      runner.start(effect);
      return;
    }
    this.state = 'working';
    farm.animate(job.index, effect.kind, effect.duration);
    runner.start(effect, () => {
      finish();
      if (effect.then) this.effects[effect.then.kind]?.start(effect.then);
    });
  }
}
