import { between } from './random.js';
import { VILLAGER, ENERGY, EATERY, FOODS, VENDOR, MART, SNACKS, BLESSING, MIND, HUNGER, LODGE_ROOMS, ROUTINE } from './config.js';
import { certify } from './certify.js';
import { ITEMS, snackId } from './inventory.js';
import { book, heldTonight, holdAfterLeaving, isFree, keepsRoom, leaveRoom, lodgeNightOf, release, roomTier } from './lodging.js';
import { activityOf, energyRate, homeActivity, moodOf, nextShift } from './stamina.js';
import { REST_TIME } from './walk.js';
import { inStudyRoom } from './rooms.js';
import { economy } from './economy.js';
import { realSeconds } from './clock.js';
import { blessingCloseAt, blessingStayMinutes } from './villagerMind.js';
import { blessingScore } from './blessingRules.js';
import { pets } from './petHome.js';
import { createLampBurner } from './fireflyRules.js';
import { lanternNeed } from './lanterns.js';
import { NPC } from './npcIds.js';
import { trade } from './trade.js';
import { mealChoices } from './produceRules.js';
import { netFunds } from './holdings.js';
import { traits } from './traits.js';
import { dishWeight, lodgeOdds, mealBudget, pickWeighted } from './lifeRules.js';

const VENDOR_TRIES = 2;
const [MART_SNACK, MART_SNACK_INFO] = Object.entries(SNACKS).sort((a, b) => a[1].price - b[1].price)[0];
const OFFICIAL_ATTEND = 3;
const STAY_RETRIES = 5;

export class RestBehavior {
  goBlessing() {
    const blessing = this.town.blessing;
    this.task = 'blessing';
    this.lookAt = null;
    this.blessingUntil = null;
    const leave = () => {
      blessing.leaveSpot(this.id);
      this.think();
    };
    this.travel(blessing.standFor(this.id, this.position, this.walkSpeed), {
      then: () => {
        const minutes = this.town.context.minutes;
        if (!economy.joinBlessing(this.id, blessing.session(minutes), this.purse) || !blessing.join(this.id, minutes)) return leave();
        this.lookAt = blessing.official.at;
        blessing.official.attend(this, OFFICIAL_ATTEND);
        this.wait(between(1.5, 2.5), () => this.startBlessingTest());
      },
      fail: leave,
    });
  }

  startBlessingTest() {
    const blessing = this.town.blessing;
    blessing.leaveSpot(this.id);
    this.lookAt = null;
    const leave = () => {
      blessing.leaveSpot(this.id);
      this.think();
    };
    const begin = () => {
      if (!blessing.startTest(this.id, this.town.context.minutes)) return leave();
      this.lookAt = blessing.statueAt;
      this.wait(between(1, 2), () => this.stayBlessed());
    };
    this.travel(blessing.altarFor(this.id, this.position, this.walkSpeed), {
      then: begin,
      fail: () => (blessing.onPlaza(this.position) ? begin() : leave()),
    });
  }

  stayBlessed(tries = 0, until = null) {
    const blessing = this.town.blessing;
    blessing.leaveSpot(this.id);
    this.lookAt = null;
    this.blessingUntil = Number.isFinite(until) ? until : null;
    const done = () => {
      this.blessingUntil = null;
      this.think();
    };
    const settle = () => {
      const now = this.town.context.minutes;
      if (!blessing.member(this.id, now)) return done();
      if (!blessing.clearOfAltar(this.position) && tries < STAY_RETRIES) return this.wait(between(0.5, 1.5), () => this.stayBlessed(tries + 1, this.blessingUntil));
      const close = blessingCloseAt(now);
      this.blessingUntil = this.blessingUntil === null ? now + blessingStayMinutes(now, close) : Math.min(this.blessingUntil, close);
      if (this.blessingUntil <= now) return done();
      this.lookAt = blessing.statueAt;
      this.wait(realSeconds(this.blessingUntil - now), done);
    };
    this.travel(blessing.stayPoint(), { then: settle, fail: settle });
  }

  goRest(tries = 0) {
    this.task = 'rest';
    this.lookAt = null;
    const settle = () => {
      if (!this.town.restBlocked(this.position)) this.lieDown();
      else if (tries < 3) this.goRest(tries + 1);
      else this.wait(between(2, 4), () => this.think());
    };
    this.travel(this.town.fieldEdgePoint(), {
      speed: this.walkSpeed,
      then: settle,
      fail: settle,
    });
  }

  lieDown(out = false, asleep = false) {
    this.task = 'rest';
    this.route = null;
    this.velocity = 0;
    this.state = 'resting';
    this.lyingDown = true;
    this.sleepingOut = out;
    if (asleep) this.restBlend = 1;
    else this.say(out ? 'Ngủ tạm ngoài này vậy...' : 'Mệt quá, nằm nghỉ chút...', 2);
  }

  outdoorBed() {
    if (this.state === 'resting' && this.lyingDown && this.sleepingOut) return this.position;
    return this.task === 'home' && this.town.context?.night ? this.bed : null;
  }

  resumeBed(bed) {
    const [x, z, facing] = Array.isArray(bed) ? bed : [];
    if (![x, z].every(Number.isFinite)) return false;
    const height = this.town.nav.heightAt(x, z);
    if (height === null) return false;
    this.position.set(x, height, z);
    if (Number.isFinite(facing)) this.facing = facing;
    this.setVisible(true);
    this.lieDown(true, true);
    return true;
  }

  restUpdate(dt) {
    this.velocity = 0;
    const ctx = this.town.context;
    if (this.lyingDown && (this.sleepingOut ? !ctx.night : ctx.night || this.purse.energy >= VILLAGER.restUntil)) this.getUp();
    this.restBlend = Math.min(1, Math.max(0, this.restBlend + (this.lyingDown ? dt : -dt) / REST_TIME));
    if (this.lyingDown || this.restBlend > 0) return;
    this.state = 'idle';
    this.timer = 0;
    this.afterWait = null;
    this.think();
  }

  getUp() {
    this.lyingDown = false;
    this.sleepingOut = false;
    this.bed = null;
  }

  sleepingAtNight() {
    if (this.state === 'away') return this.wakeAt === null;
    if (this.state === 'inn') return true;
    return this.state === 'resting' && this.lyingDown && this.sleepingOut;
  }

  stirAtNight(ctx) {
    const called = !!this.town.raidAlarm;
    if (!ctx.night || (this.now < (this.stirAt ?? 0) && !called) || !this.sleepingAtNight()) return;
    this.stirAt = this.now + between(...VILLAGER.nightStir);
    if (this.state === 'inn' && !this.purse.full && !this.eventSeatWanted(ctx) && !this.wantsRaid(ctx)) return;
    if (this.wantsSleep(ctx) && !this.wantsRaid(ctx)) return;
    if (this.state === 'away') this.wakeAt = this.now + between(0.5, 3);
    else if (this.state === 'inn') this.leaveInn(true);
    else this.getUp();
  }

  homeSleep() {
    return homeActivity(this.town.estate.houseOf(this.id));
  }

  activityNow(ctx) {
    if (this.state === 'away') return ctx.night ? this.homeSleep() : 'idle';
    if (this.state === 'inn') return this.lodge?.id ?? 'inn';
    if (this.state === 'resting') return this.lyingDown ? (inStudyRoom(this.position) ? 'studyRest' : 'rest') : 'idle';
    if (this.state === 'seated' && this.studying) return this.lampOn(ctx) ? 'lampStudy' : 'study';
    if (this.state === 'seated' || this.state === 'teaching') return 'seated';
    if (this.boarAct) return 'idle';
    return activityOf(this.velocity, this.walkSpeed, this.runSpeed);
  }

  lampOn(ctx) {
    return this.lampBurner().lit(ctx.night, this.state === 'seated' && this.studying && !!this.seatRef?.study, this.purse.count('firefly'));
  }

  lampBurner() {
    return (this.lamp ??= createLampBurner());
  }

  tickEnergy(ctx) {
    const stamina = this.boarStamina(ctx);
    const activity = stamina === null ? this.activityNow(ctx) : 'spared';
    this.lampBurner().tick(this.lampOn(ctx), ctx.minutes, this.purse);
    const stay = this.state === 'inn' ? activity : null;
    const blessed = this.town.blessing?.blessed(this.id, this.position, ctx.minutes) ?? false;
    this.purse.liveEnergy(ctx.minutes, activity, stay ?? this.homeSleep(), stay ?? 'idle');
    this.blessingQuiz(blessed);
    if (this.task === 'blessing' && this.blessingUntil != null && !this.town.blessing?.member(this.id, ctx.minutes)) {
      this.blessingUntil = null;
      this.think();
    }
    if (stamina === null) {
      const line = this.hungerLine(ctx);
      if (this.purse.energy < line) this.purse.eatEnergy();
      if (this.awake()) this.eatHarvest(ctx);
      if (this.purse.energy < line && !this.canEat(ctx)) this.snack();
    }
    const energy = stamina ?? this.purse.energy;
    this.tired = energy <= 0;
    const mood = moodOf(energy);
    this.bubble.setMood(mood);
    this.seatBubble?.setMood(mood);
  }

  settleBlessing() {
    const tally = this.blessingTally;
    if (!tally || this.town.blessing?.session(this.town.context.minutes) === tally.session) return;
    this.blessingTally = null;
    const score = blessingScore(tally.correct, tally.wrong);
    const { money, intellect } = economy.payBlessing(this.id, tally.session, score);
    if (tally.correct + tally.wrong > 0) pets.attend(this.id, 'blessing', { score });
    if (money > 0) economy.reward(this.purse, money);
    if (intellect > 0) this.purse.addIntellect(intellect);
  }

  blessingQuiz(blessed) {
    this.settleBlessing();
    if (!blessed || !this.town.blessing.testing(this.id, this.town.context.minutes)) {
      this.blessingAsk = null;
      return;
    }
    const ask = (this.blessingAsk ??= { at: this.now + BLESSING.firstQuiz, answerAt: null });
    if (ask.answerAt === null) {
      if (this.now < ask.at || !certify.poolSize(this.id)) return;
      const thinking = Math.max(BLESSING.answerLock, between(...BLESSING.villagerAnswer));
      ask.answerAt = this.now + thinking;
      this.say('🤔', thinking);
      return;
    }
    if (this.now < ask.answerAt) return;
    ask.answerAt = null;
    ask.at = this.now + BLESSING.quizSeconds;
    const right = this.answerPool();
    const session = this.town.blessing.session(this.town.context.minutes);
    if (this.blessingTally?.session !== session) this.blessingTally = { session, correct: 0, wrong: 0 };
    if (!right) {
      this.blessingTally.wrong += 1;
      return;
    }
    this.blessingTally.correct += 1;
    this.say('✓', 1.2);
  }

  debt() {
    return this.town.bank?.debt(this.id) ?? 0;
  }

  energyAhead(ctx = this.town.context) {
    return this.town.lanterns?.signed(this.id, ctx.minutes) ? lanternNeed(ctx.minutes) : 0;
  }

  hungerLine(ctx = this.town.context) {
    const ahead = this.energyAhead(ctx);
    if (!(ahead > 0)) return ENERGY.low;
    const full = ENERGY.max * (this.frugal() ? VILLAGER.frugalFull : 0.8);
    return Math.max(ENERGY.low, Math.min(full - 1, ENERGY.low + ahead));
  }

  frugal() {
    if (this.debt() > 0) return true;
    const flow = economy.dailyFlow(this.id);
    return !!flow && flow.spent > flow.earn && this.wealth() < MIND.comfortMoney;
  }

  wealth() {
    return netFunds({ money: this.purse.money, savings: this.town.bank?.deposited(this.id) ?? 0, debt: this.debt() });
  }

  wantsFood(ctx) {
    if (this.purse.energy >= this.hungerLine(ctx) || ctx.minute < EATERY.open || ctx.minute >= EATERY.close) return false;
    return Object.values(FOODS).some((food) => food.price <= this.purse.money && trade.ready(NPC.cook, food));
  }

  noteFortune(day) {
    if (this.wellOff()) traits.note(this.id, 'flush', day);
    else if (this.frugal()) traits.note(this.id, 'tight', day);
    if (this.missesExam()) traits.note(this.id, 'short', day);
  }

  wellOff() {
    return this.wealth() >= MIND.comfortMoney;
  }

  wantsInn(held = this.heldSpot()) {
    if (this.purse.energy >= ENERGY.low) {
      this.hungerPick = null;
      return false;
    }
    const meal = this.canEat(this.town.context);
    const pick = this.hungerPick;
    if (!pick || !(pick.lodge ? held || this.canRent(pick.spot) : meal)) this.hungerPick = this.pickRecovery(held, meal);
    return this.hungerPick.lodge;
  }

  canRent(spot) {
    return !!spot && !this.frugal() && isFree(spot.id, this) && this.purse.money >= roomTier(spot.id).price;
  }

  pickRecovery(held, meal) {
    const spot = held ?? this.pickLodge(false);
    if (!spot) return { lodge: false, spot: null };
    const ctx = this.town.context;
    const odds = lodgeOdds({
      meal,
      mealGap: this.mealGap(),
      lodgeGap: this.gapTo(spot.stand),
      price: roomTier(spot.id).price,
      paid: !!held,
      wealth: this.wealth(),
      comfort: this.comfort,
      fresh: traits.fresh(this.id, 'lodge', ctx.minutes),
      hoursToNight: (ROUTINE.home - ctx.minute) / 60,
    });
    return { lodge: Math.random() < odds, spot };
  }

  gapTo(point) {
    return Math.hypot(point.x - this.position.x, point.z - this.position.z);
  }

  mealGap() {
    if (this.wantsVendor()) return this.vendorGap();
    return Math.min(...this.town.openEateries().map((eatery) => this.gapTo(eatery.at)));
  }

  takeLodge() {
    const spot = this.hungerPick?.spot;
    this.hungerPick = null;
    return this.canRent(spot) ? spot : this.pickLodge(false);
  }

  pickLodge(allowGround = true) {
    const money = this.purse.money;
    const wealth = this.wealth();
    const now = this.town.context.minutes;
    const options = [];
    const spots = this.frugal() ? [] : this.town.lodgeSpots;
    for (const spot of spots) {
      const lodge = roomTier(spot.id);
      if (lodge.price > money || lodge.price * VILLAGER.lodgeNights > wealth || !isFree(spot.id, this)) continue;
      const taste = 1 - Math.abs(this.comfort - lodge.comfort);
      const budget = Math.min(3, wealth / lodge.price);
      const near = 1 / (1 + this.gapTo(spot.stand) / HUNGER.reach);
      const fresh = traits.fresh(this.id, `tier:${LODGE_ROOMS[spot.id].tier}`, now);
      options.push({ spot, weight: taste * taste * budget * near * fresh });
    }
    if (allowGround) options.push({ spot: null, weight: options.length ? this.thrift * 0.5 : 1 });
    return pickWeighted(options)?.spot ?? null;
  }

  goInn() {
    const held = this.heldSpot();
    const spot = held ?? this.takeLodge();
    this.hungerPick = null;
    if (held) return this.goLodge(held, true);
    if (!spot) return this.wait(between(1, 2));
    this.goLodge(spot);
  }

  goLodge(spot, paid = false) {
    this.cancel();
    if (this.heldRoom?.room !== spot.id) this.heldRoom = null;
    if (!book(spot.id, this)) {
      if (this.town.context.night) this.sleepOut();
      else this.wait(between(1, 2));
      return;
    }
    this.task = 'inn';
    this.travel(spot.stand, {
      then: () => this.checkIn(spot, paid),
      fail: () => (this.town.context.night ? this.sleepOut() : this.wait(between(2, 4))),
    });
  }

  checkIn(spot, paid = false) {
    if (paid && this.heldSpot()?.id !== spot.id) {
      if (this.town.context.night) this.goNight();
      else this.wait(between(0.6, 1.5));
      return;
    }
    if (!isFree(spot.id, this)) {
      this.say('Hết phòng rồi...', 1.8);
      if (this.town.context.night) this.goNight();
      else this.wait(between(1.5, 3));
      return;
    }
    if (!paid && !this.payRoom(spot.id)) {
      leaveRoom(this);
      this.say('Hết tiền thuê phòng rồi...', 2);
      if (this.town.context.night) this.sleepOut();
      else this.wait(between(1.5, 3));
      return;
    }
    this.enterRoom(spot, this.town.context.night);
  }

  resumeRoom(spot, night, bed = null) {
    if (spot && !isFree(spot.id, this)) return false;
    if (night) {
      this.settleAt(spot, true, bed);
      return true;
    }
    if (!spot) return false;
    this.position.set(spot.stand.x, this.town.nav.heightAt(spot.stand.x, spot.stand.z) ?? 0, spot.stand.z);
    this.enterRoom(spot, false);
    return true;
  }

  enterRoom(spot, night) {
    this.cancel();
    book(spot.id, this);
    this.heldRoom = null;
    this.task = 'inn';
    this.lodge = spot;
    this.lodgeNight = night;
    this.paidNight = lodgeNightOf(this.town.context.minutes);
    this.route = null;
    this.velocity = 0;
    this.state = 'inn';
    this.setVisible(false);
  }

  payRoom(room) {
    const { price, comfort } = roomTier(room);
    if (!this.purse.spend(price)) return false;
    economy.collect(price, this.id, 'lodge');
    const { minutes, day } = this.town.context;
    traits.tire(this.id, 'lodge', minutes);
    traits.tire(this.id, `tier:${LODGE_ROOMS[room].tier}`, minutes);
    if (comfort >= HUNGER.cozyFrom) traits.note(this.id, 'cozy', day);
    return true;
  }

  leaveInn(keep = false) {
    this.heldRoom = this.lodge ? holdAfterLeaving(this.lodge.id, this.paidNight, this.town.context, keep) : null;
    if (!this.heldRoom) leaveRoom(this);
    const stand = (this.lodge ?? this.town.lodgeSpots[0]).stand;
    this.lodge = null;
    this.lodgeNight = false;
    this.task = null;
    this.position.set(stand.x, this.town.nav.heightAt(stand.x, stand.z) ?? 0, stand.z);
    this.facing = 0;
    this.velocity = 0;
    this.pop = 0.25;
    this.setVisible(true);
    this.wait(between(0.6, 1.5));
    this.say(this.lotoSeatWanted() ? 'Đi lô tô thôi!' : 'Khoẻ re rồi!', 1.8);
  }

  needsSleep(ctx) {
    if (!ctx.night) return false;
    const energy = this.purse.energy;
    if (energy < ENERGY.low) return true;
    const left = Math.max(0, nextShift(ctx.minutes) - ctx.minutes) / 60;
    const awake = Math.min(VILLAGER.nightAwakeHours, left);
    const morning = energy - ENERGY.drain.walk * ENERGY.nightFactor * awake - energyRate(this.homeSleep(), true) * (left - awake);
    return Math.min(ENERGY.max, morning) < VILLAGER.morningEnergy;
  }

  wantsSleep(ctx) {
    if (!ctx.night || this.boarSeatWanted(ctx)) return false;
    return this.needsSleep(ctx) || (!this.lotoSeatWanted(ctx) && !this.plan(ctx) && !this.fireworksWaitWanted(ctx) && !this.boarWaitWanted(ctx));
  }

  heldSpot() {
    const held = this.heldRoom;
    if (!held) return null;
    if (heldTonight(held, this.town.context) && isFree(held.room, this)) return this.town.lodgeSpot(held.room);
    this.dropRoom();
    return null;
  }

  keepsHeldRoom() {
    return !!this.heldRoom && keepsRoom(this.heldRoom.room);
  }

  paidRoom() {
    if (this.state === 'inn' && this.lodge) return keepsRoom(this.lodge.id) ? { room: this.lodge.id, night: this.paidNight } : null;
    return this.keepsHeldRoom() ? this.heldRoom : null;
  }

  holdRoom(held) {
    if (held && book(held.room, this)) this.heldRoom = held;
  }

  dropRoom() {
    if (!this.heldRoom) return;
    release(this.heldRoom.room, this);
    this.heldRoom = null;
  }

  goNight() {
    const held = this.heldSpot();
    if (held) return this.goLodge(held, true);
    const spot = this.pickLodge(true);
    if (spot) this.goLodge(spot);
    else this.sleepOut();
  }

  sleepOut() {
    this.cancel();
    this.task = 'home';
    const lie = () => this.lieDown(true);
    this.travel(this.town.bedPoint(this.position, this), { then: lie, fail: lie });
  }

  settleNight() {
    if (this.town.estate.houseOf(this.id)) {
      this.vanish();
      return;
    }
    const held = this.heldSpot();
    if (held) return this.settleAt(held, true);
    this.settleAt(this.pickLodge(true));
  }

  settleAt(spot, paid = false, bed = null) {
    if (!spot && this.resumeBed(bed)) return;
    const at = spot ? spot.stand : this.town.bedPoint(this.homePoint(), this);
    this.position.set(at.x, this.town.nav.heightAt(at.x, at.z) ?? 0, at.z);
    if (spot) {
      if (paid) this.enterRoom(spot, true);
      else this.checkIn(spot);
      return;
    }
    this.setVisible(true);
    this.lieDown(true);
  }

  goEat() {
    this.cancel();
    this.task = 'eat';
    this.lineUp(this.town.eateryFor(this), () => this.eat());
  }

  eat() {
    const ctx = this.town.context;
    const purse = this.purse;
    if (ctx.minute < EATERY.open || ctx.minute >= EATERY.close) {
      this.say('Quán đóng cửa mất rồi!');
      this.wait(1.5, () => this.finishService());
      return;
    }
    const eaten = this.feast(FOODS, NPC.cook);
    this.say(eaten.length ? `Ăn ${eaten.join('')} no bụng rồi!` : this.missedMeal(FOODS, NPC.cook), 2.2);
    this.wait(between(2, 4), () => this.finishService());
  }

  feast(foods, seller) {
    const purse = this.purse;
    const eaten = [];
    const frugal = this.frugal();
    const full = ENERGY.max * (frugal ? VILLAGER.frugalFull : 0.8);
    const budget = mealBudget({ wealth: this.wealth(), thrift: this.thrift, frugal });
    const now = this.town.context.minutes;
    const take = (food) => (seller === this.id ? trade.cookFor(seller, food) : trade.serve(seller, food, purse));
    let menu = Object.entries(foods).map(([id, food]) => ({ key: `food:${id}`, food }));
    while (purse.energy < full) {
      menu = menu.filter(({ food }) => purse.energy + food.energy <= ENERGY.max + 5);
      const dish = pickWeighted(menu.map(({ key, food }) => ({ key, food, weight: dishWeight(food, budget, traits.fresh(this.id, key, now)) })));
      if (!dish) break;
      if (!take(dish.food)) {
        menu = menu.filter(({ key }) => key !== dish.key);
        continue;
      }
      purse.addEnergy(dish.food.energy);
      traits.tire(this.id, dish.key, now);
      eaten.push(dish.food.icon);
    }
    return eaten;
  }

  missedMeal(foods, seller) {
    return Object.values(foods).some((food) => trade.ready(seller, food)) ? 'Hết tiền ăn rồi...' : 'Hết món mất rồi...';
  }

  vendorGap() {
    const vendor = this.town.vendor;
    return Math.hypot(vendor.position.x - this.position.x, vendor.position.z - this.position.z);
  }

  vendorOut() {
    const vendor = this.town.vendor;
    return !this.town.started || !vendor || vendor.state === 'away' || vendor.task === 'home';
  }

  snack() {
    const purse = this.purse;
    if (purse.eatEnergy()) return;
    const energyOf = ([item]) => SNACKS[ITEMS[item].snack].energy;
    const [item] = purse.entries('snack').sort((a, b) => energyOf(a) - energyOf(b))[0] ?? [];
    if (item && purse.take(item, 1)) purse.addEnergy(SNACKS[ITEMS[item].snack].energy);
  }

  awake() {
    return this.state !== 'away' && this.state !== 'inn' && !this.lyingDown;
  }

  eatHarvest(ctx) {
    const { purse, id } = this;
    const line = this.hungerLine(ctx);
    while (purse.energy < line) {
      const meals = mealChoices({ entries: purse.entries('produce'), priceFor: (item) => this.produceQuote(item), room: purse.produceRoom(ctx.day) });
      const meal = pickWeighted(meals.map(({ item, gain }) => ({ item, key: `food:${item}`, weight: gain * traits.fresh(id, `food:${item}`, ctx.minutes) })));
      if (!meal || !purse.eatProduce(meal.item, ctx.day)) return;
      traits.tire(id, meal.key, ctx.minutes);
    }
  }

  nearestMart() {
    const stands = this.town.martStands ?? [];
    return stands.reduce((best, stand) => (!best || Math.hypot(stand.x - this.position.x, stand.z - this.position.z) < Math.hypot(best.x - this.position.x, best.z - this.position.z) ? stand : best), null);
  }

  wantsMart() {
    return !!this.nearestMart() && this.purse.total('snack') === 0 && this.purse.money >= MART.reserve && Math.random() < MART.chance && !this.frugal();
  }

  goMart() {
    this.cancel();
    this.task = 'shop';
    const buy = () => {
      if (!this.town.context.martOpen) this.say('Siêu thị đóng cửa mất rồi!', 1.8);
      else if (this.buySnacks()) this.say(`Mua ${MART.stock} gói ${MART_SNACK_INFO.icon} để dành`, 2.2);
      this.wait(between(1.5, 3), () => this.think());
    };
    this.travel(this.nearestMart(), { then: buy, fail: () => this.think() });
  }

  buySnacks() {
    return this.town.market.buy(this.purse, snackId(MART_SNACK), MART.stock);
  }

  canEat(ctx) {
    return this.wantsVendor() || this.wantsFood(ctx);
  }

  goMeal(ctx) {
    if (this.wantsVendor()) this.goVendor();
    else if (this.wantsFood(ctx)) this.goEat();
    else return false;
    return true;
  }

  wantsVendor() {
    if (this === this.town.vendor || this.purse.energy >= this.hungerLine() || this.vendorOut() || this.vendorGap() > VENDOR.lure) return false;
    return Object.values(VENDOR.foods).some((food) => food.price <= this.purse.money && trade.ready(NPC.vendor, food));
  }

  goVendor(tries = 0) {
    this.cancel();
    this.task = 'eat';
    const vendor = this.town.vendor;
    vendor.hold(VENDOR.hold, this.position);
    const dx = this.position.x - vendor.position.x;
    const dz = this.position.z - vendor.position.z;
    const keep = VENDOR.chat / Math.max(this.vendorGap(), 0.01);
    const stand = this.town.walkable({ x: vendor.position.x + dx * keep, z: vendor.position.z + dz * keep });
    const buy = () => this.buyFromVendor(tries);
    this.travel(stand, { then: buy, fail: buy });
  }

  buyFromVendor(tries) {
    if (this.vendorOut() || this.vendorGap() > VENDOR.reach) {
      if (tries < VENDOR_TRIES && this.wantsVendor()) this.goVendor(tries + 1);
      else this.think();
      return;
    }
    const vendor = this.town.vendor;
    vendor.hold(VENDOR.hold, this.position);
    this.lookAt = vendor.position;
    const eaten = this.feast(VENDOR.foods, NPC.vendor);
    this.say(eaten.length ? `Ăn ${eaten.join('')} ngon quá!` : this.missedMeal(VENDOR.foods, NPC.vendor), 2.2);
    this.wait(between(2, 4), () => this.think());
  }
}
