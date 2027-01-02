import * as THREE from 'three';
import { BORED, ENERGY, MIND, PET, VILLAGER } from './config.js';
import { charmId, stoneId, wildPetId } from './inventory.js';
import { pickWeighted } from './lifeRules.js';
import { petCards } from './petCards.js';
import { pets } from './petHome.js';
import { PET_ICON, adoptOdds, altarOdds, boardOdds, careOdds, eats, feedOdds, foodWeight, catchesAt, leadWeight, sellOdds, raiseOdds, wildSaleOdds } from './petRules.js';
import { runDuel } from './petDuel.js';
import { answerTrain, learnedShare, trainDeck } from './raidQuiz.js';
import { petWilds } from './petWilds.js';
import { dayOf } from './clock.js';
import { TRAIN_Y, ZONES, trainNavFloor } from './trainPlaces.js';
import { autoDuel, bossFoes, gatherFoes, pickMode, pickZone, trainOdds } from './trainRules.js';
import { bossLeft, trainSpoils } from './trainSpoils.js';
import { between, hashText, makeRandom } from './random.js';
import { priceOf } from './trade.js';
import { townWorks } from './townWorks.js';
import { starNerve, starOdds, starWish, topStar } from './petStars.js';
import { treeChoices, treeWeight, washOdds } from './petTree.js';
import { traits } from './traits.js';

const STROKE_KEY = 'pet:stroke';
const BOARD_KEY = 'pet:board';
const ALTAR_SECONDS = 0.6;
const RITE_SECONDS = 8;
const CARE_KEY = 'pet:care';
const RAISE_KEY = 'pet:raise';
const STAR_KEY = 'pet:star';
const WILD_SALE_KEY = 'pet:wildSale';
const STAR_PLAN_DAYS = 7;
const MATE_PULL = 1.2;
const TRAIN_KEY = 'pet:train';
const TRAIN_TASK = 'petTrain';
const TRAIN_ICON = { win: '💪', lose: '💤', flee: '💨' };
const TRAIN_BEATS = 6;
const TRAIN_MINUTES = (PET.train.fights * PET.train.fightSeconds) / 60;
const CATCH_TASK = 'petCatch';
const CENTER_TASK = 'petCenter';
const APPRAISE_SECONDS = 4;
const SHOP_SECONDS = 2.5;
const CARE_SECONDS = 2.5;
const TRIP_RETRY = 300;
const SPAR_SECONDS = 5;
const CHARM_BUDGET = 12;
const OUTCOME_ICON = { caught: '📜', beaten: '💪', escape: '💪', faint: '💤', fled: '💨' };
const CATCH_MINUTES = MIND.huntSeconds / 60;

const treeKey = ({ id }) => `pet:tree:${id}`;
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

  starPet(now) {
    const worth = (pet) => leadWeight(pet) + pets.matesFor(this.id, pet.no, now).length * MATE_PULL;
    return pets.list(this.id, now).filter((pet) => !topStar(pet)).sort((a, b) => worth(b) - worth(a))[0] ?? null;
  }

  starWished(now) {
    const pet = this.starPet(now);
    return !!pet && luck(`starWish:${pet.no}`, this.id, Math.floor(dayOf(now) / STAR_PLAN_DAYS)) < starWish({ ...pet, fresh: traits.fresh(this.id, STAR_KEY, now) });
  }

  savedMates(now) {
    return this.starWished(now) ? pets.matesFor(this.id, this.starPet(now).no, now).slice(0, PET.starUp.pets).map(({ no }) => no) : [];
  }

  seeksMates(now) {
    return this.starWished(now) && this.savedMates(now).length < PET.starUp.pets && luck('mates', this.id, hourOf(now)) < PET.starUp.seekOdds;
  }

  canCarryWild() {
    return pets.unopened(this.purse) < PET.wild.carried && pets.hasRoom(this.id);
  }

  wantsStar(now) {
    const pet = this.starPet(now);
    if (!pet || !pets.starNeeds(this.purse, pet.no)?.ready) return false;
    return luck('star', this.id, hourOf(now)) < starNerve({ odds: starOdds(pet), fresh: traits.fresh(this.id, STAR_KEY, now) });
  }

  catcher(now) {
    const lead = pets.view(this.id, now);
    if (lead && catchesAt(lead)) return lead;
    return pets.bench(this.id, now).filter((pet) => catchesAt(pet) && !pet.inCare && !pet.boarding).sort((a, b) => leadWeight(b) * b.health - leadWeight(a) * a.health)[0] ?? null;
  }

  takeCatcher(now) {
    const before = pets.view(this.id, now)?.no ?? null;
    const pet = this.catcher(now);
    if (!pet) return null;
    if (pet.no !== before) pets.lead(this.id, pet.no, now);
    return () => {
      if (pet.no !== before && before !== null) pets.lead(this.id, before, now);
    };
  }

  petPlan(ctx, now = ctx.minutes) {
    const pet = this.catcher(now);
    if (!pet || pet.restLeft > 0 || pet.hungry || ctx.night || luck('fit', this.id, hourOf(now)) >= pet.health) return null;
    if (this.purse.energy < PET.wild.energy + ENERGY.workMin || !petWilds.free(now).length) return null;
    const hunting = pets.charms(this.purse).length > 0 && this.canCarryWild();
    const training = luck('spar', this.id, hourOf(now)) < PET.wild.sparOdds;
    return training || (hunting && (this.adoptMood('wild', now) || this.seeksMates(now))) ? { gain: PET.wild.joy } : null;
  }

  petOption(ctx) {
    const wild = this.petPlan(ctx) && this.town.wildPets?.nearest(this.position);
    if (!wild) return null;
    const minutes = this.walkMinutes(wild) + CATCH_MINUTES;
    return { kind: 'pet', questless: true, minutes, rate: PET.wild.joy / minutes, go: () => this.goCatchPet() };
  }

  fightWildPet(slot, now) {
    const giveBack = this.takeCatcher(now);
    if (!giveBack) return null;
    const outcome = this.duelWildPet(slot, now);
    giveBack();
    return outcome;
  }

  duelWildPet(slot, now) {
    const species = petWilds.speciesOf(slot, now);
    const pet = pets.view(this.id, now);
    if (!species || !pet || pet.restLeft > 0 || !this.purse.spendEnergy(PET.wild.energy)) return null;
    traits.train(this.id, 'hunt', PET.wild.energy, this.town.context?.day);
    const charms = this.canCarryWild() ? pets.charms(this.purse) : [];
    const deck = trainDeck(this.id, 'easy');
    const { outcome, used, left } = runDuel({ pet, species, charms, answer: () => answerTrain(this.id, deck, dayOf(now)) });
    for (const charm of used) this.purse.take(charmId(charm), 1);
    if (outcome === 'faint') pets.tire(this.id, now);
    else {
      pets.hurt(this.id, left, now);
      if (outcome !== 'fled') pets.win(this.purse, species, now);
    }
    if (outcome === 'caught' && petWilds.take(slot, now)) pets.capture(this.purse, species);
    return outcome;
  }

  goCatchPet() {
    const wilds = this.town.wildPets;
    const wild = wilds?.claim(this, CATCH_TASK);
    if (!wild) return this.leisure();
    this.task = CATCH_TASK;
    let giveBack = null;
    const done = () => {
      giveBack?.();
      this.town.petSpar?.(this.id, wild, false);
      this.task = null;
      this.wait(between(1, 2));
    };
    const stand = wilds.standFor(wild, this.position);
    this.travel(new THREE.Vector3(stand.x, 0, stand.z), {
      then: () => {
        if (!wilds.reachable(wild, this.position)) return done();
        giveBack = this.takeCatcher(this.town.context.minutes);
        if (!giveBack) return done();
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

  trainPlan(ctx, now = ctx.minutes) {
    const pet = pets.view(this.id, now);
    if (!pet || pet.restLeft > 0 || pet.inCare || pet.hungry || ctx.night) return null;
    const left = pets.expLeft(this.id, 'cave', now);
    const mood = trainOdds({ health: pet.health, left, fresh: traits.fresh(this.id, TRAIN_KEY, now) });
    return luck('train', this.id, hourOf(now)) < mood ? { gain: PET.train.joy, minutes: TRAIN_MINUTES, zone: pickZone(pet, luck('zone', this.id, hourOf(now))) } : null;
  }

  trainOption(ctx) {
    const plan = this.trainPlan(ctx);
    if (!plan) return null;
    const minutes = this.walkMinutes(ZONES[plan.zone].gate.stand) + plan.minutes;
    return { kind: 'petTrain', questless: true, minutes, rate: plan.gain / minutes, go: () => this.goTrain(plan.zone) };
  }

  trainOnce(zone, now) {
    const pet = pets.view(this.id, now);
    if (!pet || pet.restLeft > 0 || pet.health < PET.train.keepHealth || !(pets.expLeft(this.id, 'cave', now) > 0)) return null;
    const boss = !!ZONES[zone].lair && pet.lv >= PET.train.boss.lv - PET.train.riskyGap && pet.health > 0.9 && bossLeft(this.id, now);
    const foes = boss ? bossFoes() : gatherFoes(zone);
    const modeKey = (mode) => `${TRAIN_KEY}:${mode}`;
    const { id: mode, power } = pickMode(pet, foes, { learned: learnedShare(this.id), freshOf: (option) => traits.fresh(this.id, modeKey(option), now) });
    traits.tire(this.id, modeKey(mode), now);
    const deck = trainDeck(this.id, mode);
    const { outcome, left } = autoDuel({ pet, foes, zone, power, answer: () => answerTrain(this.id, deck, dayOf(now)) });
    if (outcome === 'lose') pets.tire(this.id, now);
    else pets.setHealth(this.id, left, now);
    if (outcome === 'win') trainSpoils(this.purse, { foes, zone, boss }, now);
    return outcome;
  }

  trainAway(zone, now) {
    traits.tire(this.id, TRAIN_KEY, now);
    const span = PET.train.fightSeconds / 60;
    for (let i = 0; i < PET.train.fights; i++) {
      const outcome = this.trainOnce(zone, now + i * span);
      if (outcome !== 'win') return (i + 1) * span;
    }
    return TRAIN_MINUTES;
  }

  trainSpot(zone) {
    const { homes } = ZONES[zone];
    for (let i = 0; i < 12; i++) {
      const home = homes[Math.floor(Math.random() * homes.length)];
      const spot = { x: home.x + between(-2.2, 2.2), z: home.z + between(-2.2, 2.2) };
      if (trainNavFloor(spot.x, spot.z) === TRAIN_Y) return new THREE.Vector3(spot.x, TRAIN_Y, spot.z);
    }
    return new THREE.Vector3(homes[0].x, TRAIN_Y, homes[0].z);
  }

  goTrain(zone) {
    this.task = TRAIN_TASK;
    const leave = () => {
      this.task = null;
      this.wait(between(0.5, 1.5));
    };
    let fights = 0;
    const beat = (left) => {
      if (left > 0) {
        this.town.petBeat?.(this.id);
        this.wait(PET.train.fightSeconds / TRAIN_BEATS, () => beat(left - 1));
        return;
      }
      const outcome = this.trainOnce(zone, this.town.context.minutes);
      if (outcome) this.say(TRAIN_ICON[outcome], 1.8);
      fights += 1;
      if (outcome !== 'win' || fights >= PET.train.fights) leave();
      else this.wait(between(1.5, 3), () => beat(TRAIN_BEATS));
    };
    this.travel(this.trainSpot(zone), {
      then: () => {
        traits.tire(this.id, TRAIN_KEY, this.town.context.minutes);
        beat(TRAIN_BEATS);
      },
      fail: leave,
    });
  }

  wantsPetCenter(ctx) {
    if (!townWorks.open('petCenter')) return false;
    const spare = this.purse.money - VILLAGER.leaseReserve;
    if (this.wantsStar(ctx.minutes)) return true;
    if (pets.unopened(this.purse) > 0) return spare >= PET.fee || this.sellsWild(ctx.minutes);
    if (pets.wantsStarter(this.purse, ctx.minutes)) return this.adoptMood('adopt', ctx.minutes);
    return this.boardable(ctx.minutes).length > 0;
  }

  canBuyCharms() {
    return pets.charms(this.purse).length < PET.wild.villagerCharms && this.purse.money - VILLAGER.leaseReserve >= PET.charms.paper.price;
  }

  wantsPetShop(ctx) {
    const now = ctx.minutes;
    if (!townWorks.open('petCenter') || pets.unopened(this.purse) > 0 || pets.wantsStarter(this.purse, now)) return false;
    return !!pets.view(this.id, now) && !pets.charms(this.purse).length && this.canBuyCharms() && this.adoptMood('charm', now);
  }

  sellsWild(now) {
    if (!pets.unopened(this.purse) || !pets.salesLeft(this.id, now)) return false;
    const canAppraise = this.purse.money - VILLAGER.leaseReserve >= PET.fee && pets.hasRoom(this.id);
    const odds = wildSaleOdds({ need: this.moneyNeed(), canAppraise, wanted: this.starWished(now), fresh: traits.fresh(this.id, WILD_SALE_KEY, now) });
    return luck('wildSale', this.id, hourOf(now)) < odds;
  }

  sellWilds(now) {
    let sold = 0;
    for (const species of Object.keys(PET.species)) while (this.purse.count(wildPetId(species)) > 0 && pets.sellWild(this.purse, species, now) !== null) sold++;
    if (sold) traits.tire(this.id, WILD_SALE_KEY, now);
    return null;
  }

  boardable(now) {
    if (pets.count(this.id) < 2 || this.purse.money - VILLAGER.leaseReserve < PET.board.fee) return [];
    const mood = { wealth: this.wealth(), comfort: MIND.comfortMoney, thrift: this.thrift, fresh: traits.fresh(this.id, BOARD_KEY, now) };
    return pets.list(this.id, now).filter((pet) => !pet.lead && pet.canBoard && luck(`board:${pet.no}`, this.id, hourOf(now)) < boardOdds({ ...mood, lv: pet.lv }));
  }

  boardPets(now) {
    for (const { no } of this.boardable(now)) if (this.purse.money - VILLAGER.leaseReserve >= PET.board.fee && pets.board(this.purse, no, now)) traits.tire(this.id, BOARD_KEY, now);
  }

  wantsAltar(ctx, walk = null) {
    const pet = pets.view(this.id, ctx.minutes);
    if (!pet?.next || pet.inCare || !townWorks.open('petCenter') || !pets.evolveNeeds(this.purse, ctx.minutes)?.ready) return false;
    return luck('evolve', this.id, hourOf(ctx.minutes)) < altarOdds(walk ?? this.walkMinutes(this.town.petCenter.spots.altar.stand));
  }

  goPetAltar() {
    const { stand, at } = this.town.petCenter.spots.altar;
    this.visitPetSpot(new THREE.Vector3(stand.x + between(-0.9, 0.9), 0, stand.z + between(0, 0.7)), at, ALTAR_SECONDS, () => {
      const evolve = () => {
        const done = pets.evolve(this.purse, this.town.context.minutes);
        if (done) this.say(PET_ICON.evolve, 1.8);
        return done;
      };
      if (this.town.petRite?.(this.id, pets.evolveNeeds(this.purse, this.town.context.minutes)?.form, evolve)) return RITE_SECONDS;
      evolve();
      return 0;
    });
  }

  wantsPetCare(ctx, walk = null) {
    const pet = pets.view(this.id, ctx.minutes);
    if (!pet || pet.inCare || !townWorks.open('petCenter')) return false;
    const minutes = walk ?? this.walkMinutes(this.town.petCenter.spots.care.stand);
    const plan = pets.carePlan(this.id, pet.no, ctx.minutes + minutes);
    if (!plan || this.purse.money - VILLAGER.leaseReserve < plan.fee) return false;
    const raid = this.town.petRaid?.expected(ctx.minutes);
    const urgent = !!raid && plan.to < raid.end && ctx.minutes + (1 - pet.health) * PET.health.minutes > raid.start;
    const odds = careOdds({ saves: plan.saves, fee: plan.fee, wealth: this.wealth(), comfort: MIND.comfortMoney, thrift: this.thrift, walk: minutes, urgent, fresh: traits.fresh(this.id, CARE_KEY, ctx.minutes) });
    return luck('care', this.id, hourOf(ctx.minutes)) < odds;
  }

  usePetCare(now) {
    const pet = pets.view(this.id, now);
    const plan = pet && pets.care(this.purse, pet.no, now);
    if (plan) traits.tire(this.id, CARE_KEY, now);
    return plan;
  }

  visitPetSpot(stand, at, seconds, use) {
    this.petTripAt = this.now + TRIP_RETRY;
    this.task = CENTER_TASK;
    const leave = () => {
      this.lookAt = null;
      this.task = null;
      this.wait(between(0.8, 2));
    };
    this.travel(stand, {
      then: () => {
        this.lookAt = at;
        this.wait(seconds, () => {
          const linger = use();
          if (linger > 0) this.wait(linger, leave);
          else leave();
        });
      },
      fail: leave,
    });
  }

  goPetCare() {
    const { stand, at } = this.town.petCenter.spots.care;
    this.visitPetSpot(new THREE.Vector3(stand.x + between(0, 0.5), 0, stand.z + between(-1.9, 1.9)), at, CARE_SECONDS, () => {
      if (this.usePetCare(this.town.context.minutes)) this.say('💊', 1.8);
    });
  }

  buyCharms() {
    while (pets.charms(this.purse).length < PET.wild.villagerCharms) {
      const spare = this.purse.money - VILLAGER.leaseReserve;
      const choice = pickWeighted(Object.entries(PET.charms).filter(([, { price }]) => price <= spare).map(([charm, { price, odds }]) => ({ charm, weight: odds[0] * Math.exp(-(price * (1 + this.thrift)) / CHARM_BUDGET) })));
      if (!choice || !pets.buyCharm(this.purse, choice.charm)) return;
    }
  }

  raiseStars(now) {
    if (!this.wantsStar(now)) return;
    const pet = this.starPet(now);
    const mates = pets.matesFor(this.id, pet.no, now).sort((a, b) => leadWeight(a) - leadWeight(b)).slice(0, PET.starUp.pets);
    const won = pets.raiseStar(this.purse, pet.no, mates.map(({ no }) => no));
    if (!won) traits.tire(this.id, STAR_KEY, now);
    this.say(won ? '🌟' : '💨', 1.8);
  }

  visitPetCenter(now) {
    if (pets.wantsStarter(this.purse, now)) return pets.claimStarter(this.purse, PET.starters[Math.floor(Math.random() * PET.starters.length)], now);
    this.raiseStars(now);
    const pet = this.sellsWild(now) ? this.sellWilds(now) : pets.unopened(this.purse) > 0 ? this.appraisePets(now) : null;
    this.boardPets(now);
    return pet;
  }

  appraisePets(now) {
    this.sellPoorPets(now);
    const pet = pets.appraise(this.purse, now);
    if (!pet) return null;
    this.tidyStore(now);
    const lead = pickWeighted(pets.list(this.id, now).map((item) => ({ no: item.no, weight: leadWeight(item) })));
    if (lead) pets.lead(this.id, lead.no, now);
    return pet;
  }

  tidyStore(now) {
    const saved = this.savedMates(now);
    for (const pet of pets.store(this.id, now).filter(({ no }) => !saved.includes(no))) {
      if (pets.deploy(this.id, pet.no, now)) continue;
      const weakest = pets.list(this.id, now).filter(({ no }) => pets.canStash(this.id, no, now)).sort((a, b) => leadWeight(a) - leadWeight(b))[0];
      const swaps = weakest && leadWeight(weakest) < leadWeight(pet) && pets.stash(this.id, weakest.no, now) && pets.deploy(this.id, pet.no, now);
      this.partWith(swaps ? weakest.no : pet.no, now);
    }
  }

  partWith(no, now) {
    if (pets.sell(this.purse, no, now) === null && pets.store(this.id, now).length > PET.store.villager) pets.free(this.id, no);
  }

  sellPoorPets(now) {
    const need = this.moneyNeed();
    for (const pet of pets.list(this.id, now)) if (!pet.lead && Math.random() < sellOdds({ ...pet, need })) pets.sell(this.purse, pet.no, now);
  }

  visitPetDesk(desk, seconds, serve, next = () => false) {
    this.petTripAt = this.now + TRIP_RETRY;
    this.task = CENTER_TASK;
    const leave = () => {
      desk.leaveSpot(this.id);
      this.lookAt = null;
      this.task = null;
    };
    const finish = () => {
      leave();
      this.wait(between(0.8, 2));
    };
    this.travel(desk.spotFor(this.id, this.position, this.walkSpeed), {
      then: () => {
        this.lookAt = desk.at;
        desk.attend(this, seconds);
        this.wait(seconds, () => {
          serve();
          if (!next()) return finish();
          leave();
          this.goPetShop();
        });
      },
      fail: finish,
    });
  }

  goPetCenter() {
    const serve = () => {
      const pet = this.visitPetCenter(this.town.context.minutes);
      if (pet) this.say('⭐'.repeat(pet.stars), 2);
    };
    this.visitPetDesk(this.town.petCenter, APPRAISE_SECONDS, serve, () => this.canBuyCharms());
  }

  goPetShop() {
    this.visitPetDesk(this.town.petCenter.spots.shop, SHOP_SECONDS, () => this.buyCharms());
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

  raisePets(now, hour) {
    for (const pet of pets.list(this.id, now).sort((a, b) => b.lead - a.lead)) {
      const needs = pets.raiseNeeds(this.purse, pet.no);
      if (!needs?.ready) continue;
      const evolving = pets.evolveNeeds(this.purse, now)?.stones.find(({ stone }) => stone === 'evolve');
      const odds = raiseOdds({ delays: !!evolving && needs.have - needs.need < evolving.need, fresh: traits.fresh(this.id, RAISE_KEY, now) });
      if (luck(`raise:${pet.no}`, this.id, hour) < odds && pets.raise(this.purse, pet.no)) traits.tire(this.id, RAISE_KEY, now);
    }
  }

  growTree(pet, now, hour) {
    const { price, reserve } = PET.tree.wash;
    if (luck('wash', this.id, hour) < washOdds(pet)) {
      if (!(this.purse.count(stoneId('wash')) > 0) && this.purse.money >= price * reserve) pets.buyWash(this.purse);
      pets.wash(this.purse, pet.no);
    }
    for (let left = pets.one(this.id, pet.no, now).treeLeft; left > 0; left--) {
      const current = pets.one(this.id, pet.no, now);
      const pick = pickWeighted(treeChoices(current).map((node) => ({ node, weight: treeWeight(node, current) * traits.fresh(this.id, treeKey(node), now) })));
      if (!pick || !pets.raiseNode(this.id, pet.no, pick.node.id, now)) return;
      traits.tire(this.id, treeKey(pick.node), now);
    }
  }

  carePet(ctx) {
    const hour = hourOf(ctx.minutes);
    if (this.petHour === hour) return null;
    this.petHour = hour;
    const pet = pets.view(this.id, ctx.minutes);
    if (!pet) return null;
    this.raisePets(ctx.minutes, hour);
    this.growTree(pet, ctx.minutes, hour);
    if (this.tendCards()) return 'card';
    if (this.feedsPet(pet, ctx.minutes, hour)) return 'feed';
    return this.strokesPet(pet, ctx.minutes, hour) ? 'stroke' : null;
  }
}
