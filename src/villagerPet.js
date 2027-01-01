import * as THREE from 'three';
import { BORED, ENERGY, MIND, PET, VILLAGER } from './config.js';
import { isOpenAt } from './clock.js';
import { charmId } from './inventory.js';
import { pickWeighted } from './lifeRules.js';
import { petCards } from './petCards.js';
import { pets } from './petHome.js';
import { adoptOdds, eats, feedOdds, foodWeight, leadWeight, sellOdds } from './petRules.js';
import { runDuel } from './petDuel.js';
import { petWilds } from './petWilds.js';
import { between, hashText, makeRandom } from './random.js';
import { priceOf } from './trade.js';
import { townWorks } from './townWorks.js';
import { traits } from './traits.js';

const STROKE_KEY = 'pet:stroke';
const CATCH_TASK = 'petCatch';
const CENTER_TASK = 'petCenter';
const APPRAISE_SECONDS = 4;
const TRIP_RETRY = 300;
const SPAR_SECONDS = 5;
const CHARM_BUDGET = 12;
const OUTCOME_ICON = { caught: '📜', beaten: '💪', escape: '💪', faint: '💤' };
const CATCH_MINUTES = MIND.huntSeconds / 60;

const hourOf = (now) => Math.floor(now / 60);
const luck = (kind, id, hour) => makeRandom(hashText(`pet:${kind}:${hour}:${id}`))();

export class PetBehavior {
  petFoods() {
    return this.purse.entries().flatMap(([item]) => (eats(item) ? [{ item, weight: foodWeight(item, priceOf(item), this.thrift) }] : []));
  }

  petShare() {
    const { members } = this.town;
    return members.filter((member) => pets.count(member.id) > 0).length / members.length;
  }

  adoptMood(kind, now) {
    if (!this.petFoods().length) return false;
    const odds = adoptOdds({ wealth: this.wealth(), comfort: MIND.comfortMoney, share: this.petShare(), owned: pets.count(this.id) });
    return luck(kind, this.id, hourOf(now)) < odds;
  }

  petPlan(ctx, now = ctx.minutes) {
    const pet = pets.view(this.id, now);
    if (!pet || pet.restLeft > 0 || pet.hungry || ctx.night) return null;
    if (this.purse.energy < PET.wild.energy + ENERGY.workMin || !petWilds.free(now).length) return null;
    const hunting = pets.catchesLeft(this.id, now) > 0 && pets.charms(this.purse).length > 0 && pets.unopened(this.purse) < PET.wild.carried;
    const training = luck('spar', this.id, hourOf(now)) < PET.wild.sparOdds;
    return training || (hunting && this.adoptMood('wild', now)) ? { gain: PET.wild.joy } : null;
  }

  petOption(ctx) {
    const wild = this.petPlan(ctx) && this.town.wildPets?.nearest(this.position);
    if (!wild) return null;
    const minutes = this.walkMinutes(wild) + CATCH_MINUTES;
    return { kind: 'pet', questless: true, minutes, rate: PET.wild.joy / minutes, go: () => this.goCatchPet() };
  }

  fightWildPet(slot, now) {
    const species = petWilds.speciesOf(slot, now);
    const pet = pets.view(this.id, now);
    if (!species || !pet || pet.restLeft > 0 || !this.purse.spendEnergy(PET.wild.energy)) return null;
    traits.train(this.id, 'hunt', PET.wild.energy, this.town.context?.day);
    const charms = pets.catchesLeft(this.id, now) > 0 && pets.unopened(this.purse) < PET.wild.carried ? pets.charms(this.purse) : [];
    const { outcome, used } = runDuel({ pet, species, charms });
    for (const charm of used) this.purse.take(charmId(charm), 1);
    if (outcome === 'faint') pets.tire(this.id, now);
    else pets.win(this.purse, species, now);
    if (outcome === 'caught' && petWilds.take(slot, now)) pets.capture(this.purse, species, now);
    return outcome;
  }

  goCatchPet() {
    const wilds = this.town.wildPets;
    const wild = wilds?.claim(this, CATCH_TASK);
    if (!wild) return this.leisure();
    this.task = CATCH_TASK;
    const done = () => {
      this.town.petSpar?.(this.id, wild, false);
      this.task = null;
      this.wait(between(1, 2));
    };
    const stand = wilds.standFor(wild, this.position);
    this.travel(new THREE.Vector3(stand.x, 0, stand.z), {
      then: () => {
        if (!wilds.reachable(wild, this.position)) return done();
        this.lookAt = wild;
        this.town.petSpar?.(this.id, wild, true);
        this.wait(SPAR_SECONDS, () => {
          this.lookAt = null;
          const outcome = this.fightWildPet(wild.slot, this.town.context.minutes);
          if (outcome) this.say(OUTCOME_ICON[outcome], 1.8);
          done();
          if (outcome === 'caught') wilds.vanish(wild);
          else if (outcome) wilds.scare(wild, this.position);
        });
      },
      fail: done,
    });
  }

  wantsPetCenter(ctx) {
    if (!isOpenAt(PET.center, ctx.minutes) || !townWorks.open('petCenter')) return false;
    const spare = this.purse.money - VILLAGER.leaseReserve;
    if (pets.unopened(this.purse) > 0) return spare >= PET.fee;
    if (pets.wantsStarter(this.purse)) return this.adoptMood('adopt', ctx.minutes);
    return !!pets.view(this.id, ctx.minutes) && !pets.charms(this.purse).length && spare >= PET.charms.paper.price && this.adoptMood('charm', ctx.minutes);
  }

  buyCharms() {
    while (pets.charms(this.purse).length < PET.wild.villagerCharms) {
      const spare = this.purse.money - VILLAGER.leaseReserve;
      const choice = pickWeighted(Object.entries(PET.charms).filter(([, { price }]) => price <= spare).map(([charm, { price, odds }]) => ({ charm, weight: odds[0] * Math.exp(-(price * (1 + this.thrift)) / CHARM_BUDGET) })));
      if (!choice || !pets.buyCharm(this.purse, choice.charm)) return;
    }
  }

  visitPetCenter(now) {
    if (pets.wantsStarter(this.purse)) return pets.claimStarter(this.purse, PET.starters[Math.floor(Math.random() * PET.starters.length)], now);
    const pet = pets.unopened(this.purse) > 0 ? this.appraisePets(now) : null;
    this.buyCharms();
    return pet;
  }

  appraisePets(now) {
    this.sellPoorPets(now);
    const pet = pets.appraise(this.purse, now);
    if (!pet) return null;
    if (pets.guest(this.id, now)) this.sellWeakestPet(now);
    const lead = pickWeighted(pets.list(this.id, now).map((item) => ({ no: item.no, weight: leadWeight(item) })));
    if (lead) pets.lead(this.id, lead.no, now);
    return pet;
  }

  sellWeakestPet(now) {
    const ranked = [pets.guest(this.id, now), ...pets.list(this.id, now)].sort((a, b) => leadWeight(a) - leadWeight(b));
    pets.sell(this.purse, ranked[0].no);
    pets.keepGuest(this.id, now);
  }

  sellPoorPets(now) {
    if (pets.guest(this.id, now)) this.sellWeakestPet(now);
    const need = this.moneyNeed();
    for (const pet of pets.list(this.id, now)) if (!pet.lead && Math.random() < sellOdds({ ...pet, need })) pets.sell(this.purse, pet.no);
  }

  goPetCenter() {
    const center = this.town.petCenter;
    this.petTripAt = this.now + TRIP_RETRY;
    this.task = CENTER_TASK;
    const leave = () => {
      center.leaveSpot(this.id);
      this.lookAt = null;
      this.task = null;
      this.wait(between(0.8, 2));
    };
    this.travel(center.spotFor(this.id, this.position, this.walkSpeed), {
      then: () => {
        this.lookAt = center.at;
        center.attend(this, APPRAISE_SECONDS);
        this.wait(APPRAISE_SECONDS, () => {
          const pet = this.visitPetCenter(this.town.context.minutes);
          if (pet) this.say('⭐'.repeat(pet.stars), 2);
          leave();
        });
      },
      fail: leave,
    });
  }

  feedsPet(pet, now, hour) {
    if (!pet.takesFood || luck('feed', this.id, hour) >= feedOdds(pet)) return false;
    const food = pickWeighted(this.petFoods());
    return !!food && pets.feed(this.purse, food.item, now) > 0;
  }

  strokesPet(pet, now, hour) {
    if (pet.strokesLeft <= 0) return false;
    const odds = (traits.fresh(this.id, STROKE_KEY, now) - (1 - BORED.pet.cut)) / BORED.pet.cut;
    if (luck('stroke', this.id, hour) >= odds * 0.5 || !pets.stroke(this.id, now)) return false;
    traits.tire(this.id, STROKE_KEY, now);
    return true;
  }

  tendCards() {
    while (petCards.open(this.purse));
    let fed = false;
    for (const { key } of petCards.list(this.id).filter((card) => card.learned)) {
      const skill = pickWeighted(pets.skills(this.id).filter(({ full }) => !full).map(({ id, power }) => ({ id, weight: power })));
      if (!skill) break;
      fed = petCards.feed(this.id, key, skill.id) || fed;
    }
    return fed;
  }

  carePet(ctx) {
    const hour = hourOf(ctx.minutes);
    if (this.petHour === hour) return null;
    this.petHour = hour;
    const pet = pets.view(this.id, ctx.minutes);
    if (!pet) return null;
    if (pet.next && luck('evolve', this.id, hour) < PET.evolve.villagerOdds && pets.evolve(this.purse, ctx.minutes)) return 'evolve';
    if (this.tendCards()) return 'card';
    if (this.feedsPet(pet, ctx.minutes, hour)) return 'feed';
    return this.strokesPet(pet, ctx.minutes, hour) ? 'stroke' : null;
  }
}
