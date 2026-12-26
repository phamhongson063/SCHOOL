import { between } from './random.js';
import { ARENA, BLESSING, TRAINING, CROP_ECONOMY, ENERGY, FIREFLY, FISHING, HUNTING, MIND, MOVE, CERTIFY, READING, SELF_STUDY, SHOP, SPEAK, WILDLIFE } from './config.js';
import { certify } from './certify.js';
import { absorption } from './absorption.js';
import { dayOf, minuteOfDay } from './clock.js';
import { blessingSlots, economy } from './economy.js';
import { blessingAskScore } from './blessingRules.js';
import { trainingGain } from './training.js';
import { averageYield } from './market.js';
import { trade } from './trade.js';
import { TASTES, traits } from './traits.js';
import { quests } from './quests.js';
import { fluency } from './fluency.js';
import { LAMP_SAVING } from './fireflyRules.js';
import { affordableJobs, tripMinutes } from './farmTrip.js';
import { readingFee } from './reading.js';
import { castGain, rodOf } from './fishRules.js';
import { pickWeighted } from './lifeRules.js';

const weighted = (entries) => {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  return entries.reduce((sum, [price, weight]) => sum + price * weight, 0) / total;
};

const HARVEST_VALUE = Object.keys(CROP_ECONOMY).reduce((sum, crop) => sum + averageYield(crop) * CROP_ECONOMY[crop].price, 0) / Object.keys(CROP_ECONOMY).length;
const GAME_VALUE = weighted(Object.values(WILDLIFE).filter((animal) => animal.gentle).map((animal) => [animal.price, animal.count]));
export const AVERAGE_CASTS = (FISHING.villagerCasts[0] + FISHING.villagerCasts[1]) / 2;
const WAIT_REPLAN = 60;
const BLESSING_ASK_SECONDS = BLESSING.quizSeconds + (BLESSING.villagerAnswer[0] + BLESSING.villagerAnswer[1]) / 2;
export const BLESSING_STAY = (BLESSING.villagerStay[0] + BLESSING.villagerStay[1]) / 2 / 60;

function blessingMinutesLeft(minutes) {
  const m = minuteOfDay(minutes);
  const slot = blessingSlots(dayOf(minutes)).find(({ start, end }) => m >= start && m < end);
  return slot ? slot.end - m : 0;
}

export const blessingCloseAt = (minutes) => minutes + blessingMinutesLeft(minutes);

export function blessingStayMinutes(from, close, roll = between(...BLESSING.villagerStay) / 60) {
  return Math.max(0, Math.min(close - from, roll));
}

export class MindBehavior {
  tasteFor(kind, now = this.town.context?.minutes) {
    return traits.taste(this.id, kind) * (TASTES.includes(kind) ? traits.fresh(this.id, `act:${kind}`, now) : 1);
  }

  moneyNeed(money = this.purse.money) {
    const net = money - this.debt();
    return MIND.comfortMoney / Math.max(MIND.comfortMoney * MIND.debtFloor, MIND.comfortMoney + net);
  }

  walkMinutes(point) {
    return Math.hypot(point.x - this.position.x, point.z - this.position.z) / MOVE.walk / 60;
  }

  farmGain(need, job) {
    const action = job.action === 'clear' && this.town.farm.ownerOf(job.index) !== this.id ? 'clearOther' : job.action;
    const share = MIND.harvestShare[action] ?? MIND.harvestShare.clear;
    const supplies = job.action === 'fertilize' ? SHOP.fertilizer : 0;
    const worth = job.worth ?? HARVEST_VALUE * share;
    return (worth * trade.payRate('produce') - supplies) * need - (ENERGY.costs[job.action] ?? 0) * MIND.energyCoin;
  }

  farmTrip(need) {
    const jobs = affordableJobs(this.town.farm.tripFor(this, this.seedChoice()), this.purse.energy);
    const worthy = jobs.map((job) => ({ job, gain: this.farmGain(need, job) })).filter(({ gain }) => gain > 0);
    return { jobs: worthy.map(({ job }) => job), gain: worthy.reduce((sum, { gain }) => sum + gain, 0) };
  }

  fishGain(need, casts) {
    const skill = traits.skill(this.id, 'fish');
    const catchGain = castGain({ skill, rod: rodOf(this.purse), rate: trade.fishRate(this.purse) }) * need - ENERGY.costs.fish * MIND.energyCoin;
    const joy = (MIND.fishValue * MIND.castSeconds) / 60;
    return casts * (catchGain + joy);
  }

  huntGain(need) {
    const skill = traits.skill(this.id, 'hunt');
    return skill * GAME_VALUE * trade.payRate('game') * need - HUNTING.energy * MIND.energyCoin;
  }

  fireflyGain() {
    if (!this.seated || this.purse.count('firefly') >= FIREFLY.villagerKeep) return 0;
    return LAMP_SAVING * MIND.energyCoin * this.diligence;
  }

  studyGain(need, sit, deck) {
    return MIND.studyValue * this.diligence * sit - certify.studyFee(deck, 'learn') * need;
  }

  reviewGain(need, sit, deck) {
    const fresh = this.studiedToday() ? 0 : MIND.reviewValue * sit;
    const weak = certify.reviewCount(this.id, deck) * MIND.weakValue;
    return (fresh + weak) * this.diligence - certify.studyFee(deck, 'review') * need;
  }

  readingGain(need, sit) {
    const fresh = this.studiedToday() ? 0 : READING.value * sit;
    return fresh * this.diligence - readingFee() * need;
  }

  speakGain(need, sit, deck, day) {
    const weak = Math.min(certify.reviewCount(this.id, deck), SPEAK.dialogs) * MIND.weakValue;
    const dull = 1 - fluency.deckAverage(this.id, deck, day);
    return (weak + MIND.speakValue * sit * dull) * this.diligence - certify.studyFee(deck, 'speak') * need;
  }

  prepDeckWanted(ctx = this.town.context) {
    const event = this.town.arena?.event;
    if (!event || event.phase !== 'open' || !event.entrants.includes(this.id)) return null;
    const left = event.at - ctx.minutes;
    if (left > ARENA.prep.before || left < (CERTIFY.sitSeconds / 60) * 1.5) return null;
    const ready = ARENA.decks.filter((deck) => certify.certifiedCount(this.id, deck) >= ARENA.prep.minCards && this.purse.money >= certify.studyFee(deck, 'review'));
    return pickWeighted(ready.map((deck) => ({ deck, weight: 1 - fluency.deckAverage(this.id, deck, ctx.day) })))?.deck ?? null;
  }

  prepGain(need, sit, deck, day) {
    const dull = 1 - fluency.deckAverage(this.id, deck, day);
    return MIND.prepValue * sit * dull * this.diligence - certify.studyFee(deck, 'review') * need;
  }

  answerOdds() {
    return absorption.poolOdds(this.id);
  }

  blessingGain(need, stay, session) {
    const score = (blessingAskScore(this.answerOdds()) * stay * 60) / BLESSING_ASK_SECONDS;
    const coins = Math.min(score / CERTIFY.blessingCoinPer, economy.blessingLeft(session));
    const intellect = Math.min(score / CERTIFY.blessingIntellectPer, economy.blessingIntellectLeft(this.id, session));
    return (coins - BLESSING.fee) * need + intellect * MIND.intellectValue * this.diligence;
  }

  trainingGain(need, room = 1) {
    return trainingGain({ odds: this.answerOdds(), diligence: this.diligence, need, short: this.examShortfall(), room });
  }

  trainingOption(ctx, need) {
    if (this.now < this.studyRestAt || !this.trainingWanted(ctx)) return null;
    const seat = this.town.trainingSeats.nearestFree(this.position, this);
    if (!seat) return null;
    const minutes = this.walkMinutes(seat.spot) + TRAINING.minutes;
    return { kind: 'study', questless: true, minutes, rate: this.trainingGain(need, this.trainingRoom()) / minutes, go: () => this.goTraining() };
  }

  blessingOption(ctx, need) {
    const blessing = this.town.blessing;
    if (!blessing?.active(ctx.minutes) || blessing.member(this.id, ctx.minutes) || this.purse.money < BLESSING.fee) return null;
    const walk = this.walkMinutes(blessing.official.at);
    const stay = Math.min(blessingMinutesLeft(ctx.minutes) - walk, BLESSING_STAY);
    if (stay <= 0) return null;
    return { kind: 'blessing', minutes: walk + stay, rate: this.blessingGain(need, stay, blessing.session(ctx.minutes)) / (walk + stay), go: () => this.goBlessing() };
  }

  farmOption(need) {
    const { jobs, gain } = this.farmTrip(need);
    if (!jobs.length) return null;
    const farm = this.town.farm;
    const stops = jobs.map((job) => job.stand ?? farm.spot(job.index));
    const minutes = this.walkMinutes(stops[0]) + MIND.workSeconds / 60;
    return { kind: 'farm', minutes, rate: gain / tripMinutes(this.position, stops, MIND.workSeconds), go: () => this.goFarm(() => this.leisure(), jobs[0]) };
  }

  fishOption(need) {
    if (!this.canFish()) return null;
    const river = this.town.river;
    const berth = river.pick(this.position, this);
    if (!berth) return null;
    const casts = Math.min(AVERAGE_CASTS, berth.spot.fish, this.purse.count('bait'));
    const gain = this.fishGain(need, casts);
    const minutes = this.walkMinutes(berth.stand) + (casts * MIND.castSeconds) / 60;
    const crowd = 1 - MIND.crowdCut * (river.anglers / FISHING.villagerAnglers);
    return { kind: 'fish', minutes, rate: (gain / minutes) * crowd, go: () => this.goFish() || this.leisure() };
  }

  huntOption(need) {
    const wildlife = this.town.wildlife;
    if (!this.canHunt()) return null;
    const prey = wildlife.nearestPrey(this.position);
    if (!prey) return null;
    const gain = this.huntGain(need);
    const minutes = this.walkMinutes(prey) + MIND.huntSeconds / 60;
    const crowd = 1 - MIND.crowdCut * (wildlife.hunters / HUNTING.villagerHunters);
    return { kind: 'hunt', minutes, rate: (gain / minutes) * crowd, go: () => this.goHunt() || this.leisure() };
  }

  fireflyOption(ctx) {
    const field = this.town.fireflies;
    if (!ctx.night || !field) return null;
    const gain = this.fireflyGain();
    if (!(gain > 0)) return null;
    const fly = field.nearest(this.position, this);
    if (!fly) return null;
    const minutes = this.walkMinutes(fly) + FIREFLY.villagerSwat / 60;
    return { kind: 'firefly', minutes, rate: gain / minutes, go: () => this.goFirefly() || this.leisure() };
  }

  studyOption(ctx, need) {
    if (!this.seated || this.now < this.studyRestAt || this.purse.money < CERTIFY.learnFee) return null;
    const deck = this.studyDeckWanted(ctx);
    if (!deck) return null;
    if (!ctx.night && this.wantsInternal(deck)) {
      const queue = this.town.queues[`teacher:${deck}`];
      const minutes = this.walkMinutes(queue.line[0]) + (MIND.queueSeconds * (queue.members.length + 1)) / 60;
      const gain = this.internalGain(deck, need);
      return { kind: 'study', quest: 'internal', minutes, rate: gain / minutes, go: () => this.goInternal(deck) };
    }
    if (!this.learnLeftOf(deck).length) return null;
    const seat = this.studySeatFor(deck);
    const waiting = !seat && this.canWaitForSeat(deck);
    if (!seat && !waiting) return null;
    const sit = certify.sitSeconds(deck) / 60;
    const target = seat ? seat.spot : this.town.seatWait.look(deck);
    const minutes = this.walkMinutes(target) + sit + (waiting ? SELF_STUDY.waitMax / 60 : 0);
    const gain = this.studyGain(need, sit, deck);
    const crowd = 1 - MIND.crowdCut * (1 - this.hallRoom(deck));
    return { kind: 'study', quest: 'learn', minutes, rate: (gain / minutes) * crowd, go: () => this.goSelfStudy(deck) };
  }

  reviewOption(ctx, need) {
    if (!this.seated || this.now < this.studyRestAt) return null;
    const deck = this.reviewDeckWanted(ctx);
    return this.seatedStudy(deck, certify.studyFee(deck, 'review'), (sit) => this.reviewGain(need, sit, deck), () => this.goPlainReview(deck), 'review');
  }

  speakOption(ctx, need) {
    if (!this.seated || this.now < this.studyRestAt) return null;
    const deck = this.speakDeckWanted(ctx);
    return this.seatedStudy(deck, certify.studyFee(deck, 'speak'), (sit) => this.speakGain(need, sit, deck, ctx.day), () => this.goSpeak(deck), 'speak');
  }

  readingOption(ctx, need) {
    if (!this.seated || this.now < this.studyRestAt) return null;
    const room = this.readingRoomWanted();
    return this.seatedStudy(room, certify.fee(room, readingFee()), (sit) => this.readingGain(need, sit), () => this.goReading(room), 'read');
  }

  prepOption(ctx, need) {
    if (!this.seated || this.now < this.studyRestAt) return null;
    const deck = this.prepDeckWanted(ctx);
    return this.seatedStudy(deck, certify.studyFee(deck, 'review'), (sit) => this.prepGain(need, sit, deck, ctx.day), () => this.goPrep(deck), 'review');
  }

  seatedStudy(deck, fee, gainOf, go, quest) {
    const seat = deck && this.studySeatFor(deck, fee);
    if (!seat) return null;
    const sit = CERTIFY.sitSeconds / 60;
    const minutes = this.walkMinutes(seat.spot) + sit;
    const crowd = 1 - MIND.crowdCut * (1 - this.hallRoom(deck));
    return { kind: 'study', quest, minutes, rate: (gainOf(sit) / minutes) * crowd, go };
  }

  plan(ctx) {
    const need = this.moneyNeed();
    const options = [this.farmOption(need), this.fishOption(need), this.huntOption(need), this.fireflyOption(ctx), this.lanternOption(ctx, need), this.studyOption(ctx, need), this.reviewOption(ctx, need), this.speakOption(ctx, need), this.readingOption(ctx, need), this.prepOption(ctx, need), this.trainingOption(ctx, need), this.blessingOption(ctx, need), this.lotoOption(ctx, need), this.fireworksOption(ctx, need), this.boarOption(ctx, need)];
    const floor = ctx.night ? 0 : MIND.leisureValue;
    let best = null;
    for (const option of options) {
      if (!option || !(option.rate > 0) || this.eventBusy(ctx, option.minutes)) continue;
      const stick = option.kind === this.lastPlan && this.now - this.lastPlanAt < MIND.stickSeconds ? MIND.stick : 1;
      const pull = option.questless ? 1 : quests.pull(this.id, option.kind, ctx.day, option.quest);
      option.score = option.rate * this.tasteFor(option.kind) * pull * stick * between(...MIND.noise);
      if (option.score > floor && (!best || option.score > best.score)) best = option;
    }
    return best;
  }

  replanWhileWaiting(ctx) {
    if (this.now < (this.replanAt ?? -Infinity)) return null;
    this.replanAt = this.now + WAIT_REPLAN;
    return this.plan(ctx);
  }

  follow(option) {
    this.lastPlan = option.kind;
    this.lastPlanAt = this.now;
    traits.did(this.id, option.kind, this.town.context?.day, option.minutes, this.town.context?.minutes);
    option.go();
  }
}
