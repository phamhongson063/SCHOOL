import { PET } from './config.js';
import { clamp } from './math.js';
import { edgeOf } from './petAffinity.js';
import { pickWeighted } from './lifeRules.js';
import { skillsOf, wildSkills } from './petSkills.js';
import { treePerks } from './petTree.js';

const RULES = PET.battle;

const sideOf = (stats, skills, health = 1, element = null) => ({ element, hp: Math.max(1, Math.round(stats.hp * health)), max: stats.hp, attack: stats.attack, accuracy: stats.accuracy, armor: stats.armor ?? 0, skills, qi: 0, shield: 0, weak: 0, dodge: 0, burn: 0, stun: 0 });

export function petStats(pet) {
  const { stars, hearts, form, lv } = pet;
  const perks = treePerks(pet);
  const grown = (lv - 1) * PET.growth[stars - 1];
  return {
    hp: Math.round((RULES.hp + stars * RULES.hpPerStar + hearts * RULES.hpPerHeart + grown * RULES.hpPerLevel + RULES.formHp[form]) * (1 + perks.hp)),
    attack: (1 + (stars - 1) * RULES.attackPerStar + hearts * RULES.attackPerHeart + grown * RULES.attackPerLevel + RULES.formAttack[form]) * (1 + perks.attack),
    accuracy: Math.min(RULES.accuracy.most, RULES.accuracy.base + hearts * RULES.accuracy.perHeart + stars * RULES.accuracy.perStar + RULES.accuracy.form[form]),
    armor: perks.armor,
  };
}

export const wildStats = (species) => ({ hp: PET.species[species].wildHp, attack: PET.species[species].wildAttack, accuracy: RULES.accuracy.wild });

export function catchOdds(charm, share, species) {
  const [far, near] = PET.charms[charm].odds;
  const k = clamp((RULES.catchBelow - share) / (RULES.catchBelow - RULES.surestAt), 0, 1);
  return clamp((far + (near - far) * k) * PET.species[species].tame, 0, 1);
}

export class PetDuel {
  constructor({ pet, species, foe = null, rand = Math.random }) {
    this.species = species;
    this.rand = rand;
    this.me = sideOf(petStats(pet), skillsOf(pet), pet.health, pet.element);
    this.foe = foe ? sideOf(foe.stats, foe.skills, 1, foe.element) : sideOf(wildStats(species), wildSkills(species));
  }

  sideFor(stats, skills, health, element) {
    return sideOf(stats, skills, health, element);
  }

  other(side) {
    return side === 'me' ? 'foe' : 'me';
  }

  share(side) {
    return this[side].hp / this[side].max;
  }

  ready(side, skill) {
    return this[side].qi >= skill.qi;
  }

  get catchable() {
    return this.foe.hp > 0 && this.share('foe') <= RULES.catchBelow;
  }

  hurt(side, amount, spare = false) {
    const target = this[side];
    const dealt = Math.min(spare ? target.hp - 1 : target.hp, Math.max(1, Math.round(amount)));
    target.hp -= dealt;
    return dealt;
  }

  forecast(side, skill) {
    return skill.power * this[side].attack * edgeOf(this[side].element, this[this.other(side)].element) * (this[side].weak > 0 ? RULES.weakCut : 1) * (this[this.other(side)].shield > 0 ? RULES.shieldCut : 1) * RULES.spread[1];
  }

  use(side, skill, { spare = false, lift = 1, sure = false } = {}) {
    const user = this[side];
    const foe = this.other(side);
    const target = this[foe];
    const events = [];
    if (skill.qi) user.qi -= skill.qi;
    else user.qi = Math.min(RULES.qiMax, user.qi + 1);
    if (!sure && this.rand() >= user.accuracy) return [{ type: 'miss', side: foe }];
    const weakened = user.weak > 0;
    if (weakened) user.weak -= 1;
    if (target.dodge > 0) {
      target.dodge -= 1;
      events.push({ type: 'dodge', side: foe });
    } else {
      const [low, high] = RULES.spread;
      const edge = edgeOf(user.element, target.element);
      const guard = edge * (target.shield > 0 ? RULES.shieldCut : 1) * (1 - (target.guard ?? 0)) * (1 - target.armor) * lift;
      if (target.shield > 0) target.shield -= 1;
      events.push({ type: 'damage', side: foe, edge, amount: this.hurt(foe, skill.power * user.attack * (weakened ? RULES.weakCut : 1) * guard * (low + this.rand() * (high - low)), spare) });
      this.afflict(foe, skill, events);
    }
    this.bless(side, skill, events);
    return events;
  }

  afflict(side, { effect, qi }, events) {
    const target = this[side];
    if (target.hp <= 0) return;
    if (effect === 'burn') target.burn = RULES.burnTurns;
    else if (effect === 'weak') target.weak = RULES.weakTurns;
    else if (effect === 'stun' && (qi > 0 || this.rand() < RULES.stunOdds)) target.stun = 1;
    else return;
    events.push({ type: 'status', side, status: effect });
  }

  bless(side, { effect }, events) {
    const user = this[side];
    if (effect === 'dodge') user.dodge = 1;
    else if (effect === 'shield') user.shield = RULES.shieldTurns;
    else if (effect === 'heal') {
      const healed = Math.min(user.max - user.hp, Math.round(user.max * RULES.heal));
      user.hp += healed;
      events.push({ type: 'heal', side, amount: healed });
      return;
    } else return;
    events.push({ type: 'status', side, status: effect });
  }

  beginTurn(side) {
    const user = this[side];
    const events = [];
    if (user.burn > 0) {
      user.burn -= 1;
      events.push({ type: 'burn', side, amount: this.hurt(side, user.max * RULES.burn) });
    }
    const stunned = user.hp > 0 && user.stun > 0;
    if (stunned) {
      user.stun -= 1;
      events.push({ type: 'stunned', side });
    }
    return { events, stunned };
  }

  pickSkill(side, sparing = false) {
    const ready = this[side].skills.filter((skill) => this.ready(side, skill));
    const gentle = sparing ? ready.filter((skill) => this.forecast(side, skill) < this[this.other(side)].hp) : [];
    const options = gentle.length ? gentle : ready;
    return pickWeighted(options.map((skill) => ({ skill, weight: skill.power })), this.rand).skill;
  }

  tryCatch(charm) {
    return this.rand() < catchOdds(charm, this.share('foe'), this.species);
  }
}

const LONGEST = 40;

export function runDuel({ pet, species, charms, answer = () => true, rand = Math.random }) {
  const duel = new PetDuel({ pet, species, rand });
  const bag = [...charms];
  const used = [];
  const end = (outcome) => ({ outcome, used, left: duel.share('me') });
  for (let turn = 0; turn < LONGEST; turn++) {
    const mine = duel.beginTurn('me');
    if (duel.me.hp <= 0) return end('faint');
    if (!mine.stunned) {
      if (duel.catchable && bag.length) {
        if (!answer()) return end('fled');
        const charm = bag.shift();
        used.push(charm);
        if (duel.tryCatch(charm)) return end('caught');
      } else if (duel.catchable) return end('escape');
      else {
        duel.use('me', duel.pickSkill('me', bag.length > 0), { spare: bag.length > 0 });
        if (duel.foe.hp <= 0) return end('escape');
      }
    }
    const theirs = duel.beginTurn('foe');
    if (duel.foe.hp <= 0) return end('escape');
    if (theirs.stunned) continue;
    duel.use('foe', duel.pickSkill('foe'));
    if (duel.me.hp <= 0) return end('faint');
  }
  return end('escape');
}
