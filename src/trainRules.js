import { PET } from './config.js';
import { PetDuel, petStats } from './petDuel.js';
import { clamp } from './math.js';
import { pickWeighted } from './lifeRules.js';
import { skillsOf } from './petSkills.js';
import { edgeOf, mobElement } from './petAffinity.js';

const RULES = PET.train;
const move = (id, name, icon, power, fx, color, effect = null) => ({ id, name, icon, power, fx, color, effect, qi: 0 });
const kit = (strike, trick, heavy) => ({ strike, trick, heavy });

export const TRAIN_MOBS = {
  shroom: { name: 'Nấm rêu', hp: 1.1, attack: 0.9, moves: kit(move('bump', 'Húc mũ', '💥', 10, 'strike', 0xffe0a0), move('spores', 'Bào tử', '🌫️', 7, 'waves', 0xb8e070, 'weak'), move('burst', 'Nấm nổ', '💣', 35, 'quake', 0xd09a4a)) },
  bat: { name: 'Dơi hang', hp: 0.85, attack: 1.08, moves: kit(move('nip', 'Cắn lén', '🦷', 10, 'strike', 0xffd0d8), move('screech', 'Tiếng rít', '🔊', 7, 'waves', 0xc08aff, 'weak'), move('dive', 'Bổ nhào', '🌑', 34, 'claws', 0x9a6aff)) },
  geode: { name: 'Đá tinh', hp: 1.2, attack: 1, moves: kit(move('shard', 'Mảnh đá', '🪨', 10, 'darts', 0x9fe2ff), move('crust', 'Vỏ đá', '🛡️', 6, 'aegis', 0x8fd8ff, 'shield'), move('rain', 'Mưa pha lê', '💠', 36, 'nova', 0x6ac8ff)) },
  beetle: { name: 'Bọ pha lê', hp: 1.15, attack: 0.95, moves: kit(move('horn', 'Húc sừng', '🪲', 10, 'strike', 0xb8f0ff), move('shell', 'Giáp bóng', '🛡️', 6, 'aegis', 0x9affe0, 'shield'), move('drill', 'Khoan sừng', '🌀', 35, 'tornado', 0x8ff0ff)) },
  wisp: { name: 'Ma trơi', hp: 0.85, attack: 1.05, moves: kit(move('ember', 'Đốm lửa', '🔥', 10, 'bolt', 0x7ad8ff), move('haze', 'Thôi miên', '💫', 6, 'mirage', 0xb0a0ff, 'stun'), move('blaze', 'Lửa xanh', '☄️', 34, 'nova', 0x5ac8ff, 'burn')) },
  jelly: { name: 'Sứa đèn', hp: 0.95, attack: 1, moves: kit(move('lash', 'Roi nước', '💧', 10, 'strike', 0xa0f0ff), move('sting', 'Chích điện', '⚡', 6, 'bolt', 0xfff08a, 'stun'), move('surge', 'Sấm nước', '🌩️', 34, 'thunder', 0x8ae8ff)) },
  crab: { name: 'Cua đá', hp: 1.2, attack: 0.95, moves: kit(move('pinch', 'Kẹp', '🦀', 10, 'strike', 0xffb090), move('hunker', 'Rút vỏ', '🛡️', 6, 'aegis', 0xffc8a0, 'shield'), move('crush', 'Búa càng', '🔨', 35, 'quake', 0xe08a5a)) },
  drake: { name: 'Tiểu long', hp: 0.95, attack: 1.06, moves: kit(move('claw', 'Cào', '🐉', 10, 'claws', 0x8ff0d0), move('spit', 'Khạc lửa', '🔥', 7, 'bolt', 0xff8a3a, 'burn'), move('breath', 'Hơi thở rồng', '🐲', 34, 'breath', 0xff7a2a, 'burn')) },
  brute: { name: 'Tiểu hùng', hp: 1.15, attack: 0.98, moves: kit(move('paw', 'Tát', '🐾', 10, 'strike', 0xffc890), move('roar', 'Gầm gừ', '🗯️', 7, 'waves', 0xffa050, 'weak'), move('slam', 'Dộng đất', '⛰️', 35, 'quake', 0xd09a4a, 'stun')) },
  phantom: { name: 'Ảnh hồ', hp: 0.95, attack: 1.04, moves: kit(move('rend', 'Xé bóng', '🌘', 10, 'claws', 0xff7ae0), move('lure', 'Mê hoặc', '💫', 7, 'mirage', 0xc08aff, 'stun'), move('ninedark', 'Cửu ảnh hỏa', '🔮', 35, 'nova', 0xd04aff, 'burn')) },
  colossus: { name: 'Thạch ma', hp: 1.16, attack: 0.96, moves: kit(move('ram', 'Húc sừng', '🐏', 10, 'strike', 0xd8a0ff), move('hide', 'Da đá', '🛡️', 6, 'aegis', 0xa890ff, 'shield'), move('cave', 'Lún trời', '🌑', 36, 'quake', 0xa04aff, 'stun')) },
  tyrant: { name: 'Hắc hổ', hp: 1.04, attack: 1.03, moves: kit(move('slash', 'Trảo ảnh', '🐾', 10, 'claws', 0xff5ab0), move('dread', 'Gầm hư không', '🗯️', 7, 'waves', 0xe070ff, 'weak'), move('devour', 'Nuốt trăng', '🌒', 35, 'claws', 0xff2a9a, 'burn')) },
  titan: { name: 'Chúa hang', hp: 1, attack: 1, moves: kit(move('fist', 'Nắm đấm đá', '👊', 10, 'strike', 0xffb070), move('magma', 'Dung nham', '🌋', 8, 'nova', 0xff6a2a, 'burn'), move('fall', 'Sập hang', '☄️', 34, 'storm', 0xff8a4a, 'stun')) },
};
const PLANS = { strike: 5, trick: 2, heavy: 3 };
const COSTS = [0, 1, 2];
const ULTIMATE = 3;

const greenness = (lv) => RULES.rookie.ease + (1 - RULES.rookie.ease) * clamp((lv - 1) / (RULES.rookie.until - 1), 0, 1);

export function mobStats({ kind, lv, boss = false }, zone, { crowd = 1, power = 1 } = {}) {
  const { hp, attack } = TRAIN_MOBS[kind];
  const pack = crowd > 1 ? RULES.pack : { hp: 1, attack: 1 };
  const rank = boss ? RULES.boss : { hp: 1, attack: 1 };
  const { toughness, might } = RULES.zones[zone];
  const green = greenness(lv);
  return {
    hp: Math.round((RULES.hp + RULES.hpPerLevel * (lv - 1)) * hp * toughness * green * pack.hp * rank.hp * power),
    attack: (RULES.attack + RULES.attackPerLevel * (lv - 1)) * attack * might * green * pack.attack * rank.attack * power,
    accuracy: RULES.accuracy,
  };
}

export const trainSkills = (pet) => skillsOf(pet).map((skill, i) => ({ ...skill, qi: skill.qi || (COSTS[i] ?? COSTS.at(-1)) }));

export const winExp = (foes) => foes.reduce((sum, { lv }) => sum + lv, 0);

export const tooStrong = (pet, lv) => lv - pet.lv >= RULES.riskyGap;

export function gatherFoes(zone, { kind = null, lv = null } = {}, rand = Math.random) {
  const { kinds, levels: [low, high], crowd } = RULES.zones[zone];
  const pick = () => kinds[Math.floor(rand() * kinds.length)];
  const level = lv ?? low + Math.floor(rand() * (high - low + 1));
  return Array.from({ length: crowd }, (_, i) => ({ kind: i || !kind ? pick() : kind, lv: i ? Math.max(low, level - Math.floor(rand() * 3)) : level }));
}

export const bossFoes = () => [{ kind: 'titan', lv: RULES.boss.lv, boss: true }];

const zoneEdge = (pet, kinds) => kinds.reduce((sum, kind) => sum + edgeOf(pet.element, mobElement(kind)) / edgeOf(mobElement(kind), pet.element), 0) / kinds.length;

export function pickZone(pet, roll) {
  const options = RULES.zones.map(({ levels: [low, high], kinds }, zone) => ({ zone, weight: pet.lv + RULES.riskyGap > low ? zoneEdge(pet, kinds) * Math.exp(-(((pet.lv - (low + high) / 2) / RULES.zoneReach) ** 2)) : 0 }));
  return (pickWeighted(options, () => roll) ?? { zone: 0 }).zone;
}

const MODE_PULL = { easy: (edge) => 0.35 + edge * 0.65, normal: (edge, learned) => 0.5 + learned * 0.3, hard: (edge, learned) => (1 - edge * 0.4) * (0.15 + learned * 0.85) };

export function pickMode(pet, foes, { learned, freshOf }, rand = Math.random) {
  const edge = clamp(0.5 + (pet.lv - Math.max(...foes.map(({ lv }) => lv))) / 8, 0.04, 1) * clamp(pet.health, 0, 1);
  return pickWeighted(RULES.modes.map((mode) => ({ mode, weight: MODE_PULL[mode.id](edge, learned) * freshOf(mode.id) })), rand).mode;
}

export class TrainDuel extends PetDuel {
  constructor({ pet, foes, zone, power = 1, rand = Math.random }) {
    const stats = (foe) => mobStats(foe, zone, { crowd: foes.length, power });
    super({ pet, species: pet.species, foe: { stats: stats(foes[0]), skills: [], element: mobElement(foes[0].kind) }, rand });
    this.foes = foes.map((foe) => ({ ...this.sideFor(stats(foe), [], 1, mobElement(foe.kind)), ...foe, intent: null, sincePower: 0 }));
    [this.foe] = this.foes;
    this.round = 1;
    this.enter(pet);
    this.intend();
  }

  enter(pet) {
    this.pet = pet;
    this.me = { ...this.sideFor(petStats(pet), trainSkills(pet), pet.health, pet.element), qi: RULES.startQi, guard: 0 };
  }

  get standing() {
    return this.foes.filter((foe) => foe.hp > 0);
  }

  get target() {
    return this.foes.indexOf(this.foe);
  }

  aim(who) {
    if (this.foes[who]?.hp > 0) this.foe = this.foes[who];
    else if (!(this.foe.hp > 0)) this.foe = this.standing[0] ?? this.foe;
    return this.target;
  }

  intend() {
    let charging = false;
    for (const foe of this.standing) {
      const calm = this.round === 1 || foe.sincePower < RULES.heavyEvery || charging;
      const options = Object.entries(PLANS).filter(([plan]) => !(plan === 'heavy' && calm) && !(plan === 'trick' && foe.intent === 'trick'));
      foe.intent = pickWeighted(options.map(([plan, weight]) => ({ plan, weight })), this.rand).plan;
      foe.sincePower = foe.intent === 'heavy' ? 0 : foe.sincePower + 1;
      charging ||= foe.intent === 'heavy';
    }
  }

  get charging() {
    return this.standing.some((foe) => foe.intent === 'heavy');
  }

  tag(events, who) {
    return events.map((event) => (event.side === 'foe' ? { ...event, who } : event));
  }

  strike(skill, correct) {
    const lift = correct ? RULES.right : RULES.wrong;
    const main = this.target;
    const { qi } = this.me;
    const sweep = skill.qi >= ULTIMATE ? this.standing.filter((foe) => foe !== this.foe) : [];
    const events = this.tag(this.use('me', skill, { lift, sure: correct }), main);
    const after = this.me.qi;
    for (const foe of sweep) {
      this.foe = foe;
      this.me.qi = qi;
      events.push(...this.tag(this.use('me', { ...skill, effect: null }, { lift: lift * RULES.sweep, sure: correct }), this.target));
    }
    this.me.qi = after;
    this.foe = this.foes[main];
    this.aim(main);
    return events;
  }

  guard(correct) {
    this.me.guard = correct ? RULES.guardRight : RULES.guardWrong;
    this.me.qi = Math.min(PET.battle.qiMax, this.me.qi + (correct ? 2 : 1));
    return [{ type: 'status', side: 'me', status: 'guard' }];
  }

  withFoe(who, run) {
    const aimed = this.foe;
    this.foe = this.foes[who];
    const result = run();
    this.foe = aimed;
    return result;
  }

  foeOpens(who) {
    return this.withFoe(who, () => {
      const { events, stunned } = this.beginTurn('foe');
      const { hp, kind, intent } = this.foe;
      return { events: this.tag(events, who), move: hp > 0 && !stunned ? TRAIN_MOBS[kind].moves[intent] : null };
    });
  }

  foeStrike(who, skill) {
    return this.withFoe(who, () => this.tag(this.use('foe', skill), who));
  }

  endRound() {
    const turn = this.beginTurn('me');
    this.me.guard = 0;
    this.round += 1;
    this.aim(this.target);
    this.intend();
    return turn;
  }
}

const LONGEST = 40;

export function autoDuel({ pet, foes, zone, power, answer, rand = Math.random }) {
  const duel = new TrainDuel({ pet, foes, zone, power, rand });
  const end = (outcome) => ({ outcome, left: duel.share('me'), turns: duel.round });
  let stunned = false;
  while (duel.round < LONGEST) {
    if (!stunned) {
      const correct = answer();
      if (duel.charging && rand() < RULES.wary) duel.guard(correct);
      else {
        const weakest = duel.standing.reduce((a, b) => (b.hp < a.hp ? b : a));
        duel.aim(duel.foes.indexOf(weakest));
        const ready = trainSkills(pet).filter((skill) => duel.me.qi >= skill.qi);
        duel.strike(pickWeighted(ready.map((skill) => ({ skill, weight: skill.power ** 2 })), rand).skill, correct);
      }
    }
    if (!duel.standing.length) return end('win');
    for (const [who, foe] of duel.foes.entries()) {
      if (!(foe.hp > 0)) continue;
      const { move: next } = duel.foeOpens(who);
      if (next) duel.foeStrike(who, next);
      if (!(duel.me.hp > 0)) return end('lose');
    }
    if (!duel.standing.length) return end('win');
    ({ stunned } = duel.endRound());
    if (!(duel.me.hp > 0)) return end('lose');
  }
  return end('flee');
}

export function trainOdds({ health, left, fresh }) {
  return clamp(health, 0, 1) ** 1.5 * clamp(left / PET.exp.caps.cave, 0, 1) * fresh;
}
