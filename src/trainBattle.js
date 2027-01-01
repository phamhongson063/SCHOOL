import * as THREE from 'three';
import { gameNow } from './clock.js';
import { PET } from './config.js';
import { ITEMS, stoneId } from './inventory.js';
import { mobElement } from './petAffinity.js';
import { pets } from './petHome.js';
import { MobActor, PetActor } from './trainActors.js';
import { FIELD } from './trainPlaces.js';
import { trainDeck } from './raidQuiz.js';
import { TRAIN_MOBS, TrainDuel, trainSkills } from './trainRules.js';
import { trainSpoils } from './trainSpoils.js';

const MOVES = { strike: 'lunge', mirage: 'lunge', claws: 'rush' };
const HURT_COLOR = 0xff5a48;
const STATUS_TEXT = { burn: 'bị bỏng', weak: 'yếu đi', stun: 'choáng váng', dodge: 'ẩn mình', shield: 'được che chắn', guard: 'thủ thế' };
const WIPE = 0.42;
const ME = { x: -2.25, z: 1.35 };
const FOE = { x: 2.25, z: -1.35 };
const SPAN = Math.hypot(FOE.x - ME.x, FOE.z - ME.z);
const AHEAD = { x: (FOE.x - ME.x) / SPAN, z: (FOE.z - ME.z) / SPAN };
const SIDE = { x: -AHEAD.z, z: AHEAD.x };
const FOE_GAP = 1.25;
const ORBIT = { up: 0.75, down: -0.28 };
const shot = (from, ahead, side, y, look, height) => ({
  eye: new THREE.Vector3(FIELD.x + from.x + AHEAD.x * ahead + SIDE.x * side, FIELD.y + y, FIELD.z + from.z + AHEAD.z * ahead + SIDE.z * side),
  aim: new THREE.Vector3(FIELD.x + look.x, FIELD.y + height, FIELD.z + look.z),
});
const between = (k) => ({ x: ME.x + (FOE.x - ME.x) * k, z: ME.z + (FOE.z - ME.z) * k });
const SHOTS = {
  plan: shot(ME, -3.5, 1.7, 2.5, between(0.55), 0.75),
  mine: shot(ME, -1.5, 3.9, 1.8, between(0.6), 0.75),
  theirs: shot(FOE, 1.6, 4, 1.9, between(0.38), 0.75),
  win: shot(ME, 2.7, 1.5, 1.15, ME, 0.5),
};
const spotOf = ({ x, z }) => ({ x: FIELD.x + x, y: FIELD.y, z: FIELD.z + z });
const facing = (dir) => Math.atan2(dir.x, dir.z);
const BACK = { x: -AHEAD.x, z: -AHEAD.z };
const toward = (side) => (side === 'me' ? AHEAD : BACK);
const rival = (side) => (side === 'me' ? 'foe' : 'me');

const foeSpot = (who, count) => {
  const off = count > 1 ? (who ? FOE_GAP : -FOE_GAP) : 0;
  return spotOf({ x: FOE.x + SIDE.x * off, z: FOE.z + SIDE.z * off });
};

export function createTrainBattle({ scene, self, purse, field, fx, hud, sounds, look, onEnd }) {
  const cast = new THREE.Group();
  cast.visible = false;
  scene.add(cast, field.group);
  let session = null;
  let clock = 0;
  let view = 'plan';
  let lens = null;
  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const arm = new THREE.Vector3();
  const seen = new THREE.Vector3();
  const turn = new THREE.Spherical();
  const waits = [];

  const pause = (seconds) => new Promise((resolve) => waits.push({ until: clock + seconds, resolve }));
  const actorOf = (side, who = session.duel.target) => (side === 'me' ? session.me : session.foes[who]);
  const middle = (side, who) => {
    const { x, y, z, floor, height } = actorOf(side, who).body;
    return { x, y: y + height * 0.5, z, floor };
  };
  const nameOf = (side, who = session.duel.target) => (side === 'me' ? session.pet.name : TRAIN_MOBS[session.duel.foes[who].kind].name);
  const mates = () => pets.bench(self).filter((pet) => pet.health > 0.05);

  function onScreen(side, who) {
    const { x, y, z } = middle(side, who);
    if (!lens) return { x: 0, y: 0 };
    seen.set(x, y + 0.35, z).project(lens);
    return { x: ((seen.x + 1) / 2) * window.innerWidth, y: ((1 - seen.y) / 2) * window.innerHeight };
  }

  function report(events, blow = 1) {
    for (const { type, side, amount, status, who, edge } of events) {
      if (type === 'damage') {
        hud.burst(onScreen(side, who), String(amount), 'hit', blow > 1);
        if (edge > 1) hud.burst({ ...onScreen(side, who), y: onScreen(side, who).y - 46 }, 'Khắc hệ!', 'edge');
        hud.jolt(side, who);
        actorOf(side, who).act('hurt', toward(side), blow);
        fx.struck(middle(side, who), HURT_COLOR, blow > 1 ? 1.7 : 1.15);
        fx.shake(blow > 1 ? 0.5 : 0.22);
        sounds.pop();
      } else if (type === 'miss' || type === 'dodge') {
        hud.burst(onScreen(side, who), 'Hụt!', 'miss');
        actorOf(side, who).act('dodge', toward(side), 1);
      } else if (type === 'burn') {
        hud.burst(onScreen(side, who), String(amount), 'hit');
        hud.jolt(side, who);
        fx.burn(middle(side, who));
      } else if (type === 'heal') {
        hud.burst(onScreen(side, who), `+${amount}`, 'heal');
        fx.heal(middle(side, who));
      } else if (type === 'status') hud.say(`${nameOf(side, who)} ${STATUS_TEXT[status]}!`);
      else if (type === 'stunned') hud.say(`${nameOf(side, who)} choáng váng, mất lượt!`);
    }
    hud.show(session.duel);
    session.foes.forEach((actor, who) => {
      if (!(session.duel.foes[who].hp > 0) && !actor.gone) {
        actor.gone = true;
        actor.charged = false;
        actor.vanish();
      }
    });
  }

  async function perform(side, who, skill, strike) {
    view = side === 'me' ? 'mine' : 'theirs';
    hud.say(`${nameOf(side, who)}: ${skill.icon} ${skill.name}!`);
    await pause(0.35);
    const { impact, rest } = fx.play(skill.fx, () => session && middle(side, who), () => session && middle(rival(side), who), skill.color, 1.3);
    const grand = impact > 0.58;
    const from = middle(side, who);
    const to = middle(rival(side), who);
    const gap = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    actorOf(side, who).act(MOVES[skill.fx] ?? (grand ? 'leap' : 'cast'), { x: (to.x - from.x) / gap, z: (to.z - from.z) / gap }, gap - 1.1);
    await pause(impact);
    report(strike(), grand ? 2 : 1);
    await pause(rest * 0.5 + 0.75);
  }

  function enter(pet) {
    session.pet = pet;
    session.me?.remove();
    session.me = new PetActor(cast, pet, spotOf(ME), facing(AHEAD));
    hud.me(pet);
  }

  const keepHealth = () => pets.setHealth(self, session.duel.share('me'));

  function swapTo(no) {
    pets.lead(self, no);
    const pet = pets.view(self);
    session.habit = null;
    session.duel.enter(pet);
    enter(pet);
    hud.show(session.duel);
    hud.say(`${pet.name}, ra trận!`);
    fx.struck(middle('me'), 0xfff0c0, 0.8);
  }

  const choice = (offer) => new Promise((resolve) => offer((picked) => {
    hud.idle();
    resolve(picked);
  }));

  async function fallen() {
    session.me.down = true;
    session.me.act('faint', AHEAD);
    pets.tire(self);
    hud.say(`${nameOf('me')} kiệt sức!`);
    await pause(1.5);
    const reserves = mates();
    if (!reserves.length) return false;
    view = 'plan';
    const { no } = await choice((pick) => hud.bench(reserves, pick));
    swapTo(no);
    await pause(0.9);
    return true;
  }

  function aimAt(who) {
    session.duel.aim(who);
    hud.show(session.duel);
  }

  function usual(skills, qi) {
    const { habit } = session;
    if (!habit || habit.type === 'guard') return habit;
    const ready = skills.filter((skill) => skill.qi <= qi);
    const skill = ready.find(({ id }) => id === habit.id) ?? ready.find((item) => !item.qi);
    return skill ? { type: 'skill', skill } : null;
  }

  async function myTurn() {
    const { duel, pet, foes } = session;
    view = 'plan';
    foes.forEach((actor, who) => (actor.charged = duel.foes[who].hp > 0 && duel.foes[who].intent === 'heavy'));
    hud.show(duel);
    hud.intend(duel);
    const skills = trainSkills(pet);
    let picked = usual(skills, duel.me.qi);
    let correct = null;
    hud.fresh();
    while (correct === null) {
      picked ??= await choice((pick) => hud.choose({ skills, qi: duel.me.qi, mates: mates(), aim: aimAt }, pick));
      if (picked.type === 'flee' || picked.type === 'swap') break;
      correct = await hud.ask(session.deck, { move: picked.skill, aim: aimAt, onPick: (right) => (right ? sounds.correct() : sounds.wrong()) });
      if (correct === null) picked = null;
    }
    if (picked.type === 'flee') return 'flee';
    if (picked.type === 'swap') {
      keepHealth();
      swapTo(picked.no);
      await pause(0.9);
      return null;
    }
    session.habit = picked.type === 'guard' ? { type: 'guard' } : { type: 'skill', id: picked.skill.id };
    if (picked.type === 'guard') {
      report(duel.guard(correct));
      fx.play('aegis', () => session && middle('me'), () => session && middle('me'), correct ? 0x8fe8ff : 0x9a9aa8, 0.6);
      await pause(0.8);
    } else await perform('me', duel.target, picked.skill, () => duel.strike(picked.skill, correct));
    return duel.standing.length ? null : 'win';
  }

  async function foeTurn() {
    const { duel, foes } = session;
    for (const [who, foe] of duel.foes.entries()) {
      if (!(foe.hp > 0)) continue;
      const { events, move } = duel.foeOpens(who);
      report(events);
      if (events.length) await pause(0.8);
      foes[who].charged = false;
      if (move) await perform('foe', who, move, () => duel.foeStrike(who, move));
      if (!(duel.me.hp > 0)) break;
    }
    hud.intend(null);
    return duel.standing.length ? null : 'win';
  }

  async function prepare() {
    const { pet, encounter: { foes, zone } } = session;
    hud.say('Chọn loại câu hỏi');
    const { mode } = await choice((pick) => hud.modes(PET.train.modes, pick));
    if (!mode) return false;
    session.deck = trainDeck(self, mode.id);
    session.duel = new TrainDuel({ pet, foes, zone, power: mode.power });
    hud.show(session.duel);
    if (mode.power > 1) {
      session.foes.forEach((actor) => actor.act('cast', BACK, 1));
    }
    hud.say(mode.name);
    await pause(0.7);
    return true;
  }

  async function fight() {
    const { duel } = session;
    let stunned = false;
    while (session) {
      const mine = stunned ? null : await myTurn();
      if (mine) return mine;
      const theirs = await foeTurn();
      if (theirs) return theirs;
      const standing = duel.me.hp > 0;
      const turnOver = duel.endRound();
      stunned = standing && turnOver.stunned;
      if (standing) {
        report(turnOver.events);
        if (turnOver.events.length) await pause(0.8);
      }
      if (duel.me.hp > 0) {
        keepHealth();
        continue;
      }
      stunned = false;
      if (!(await fallen())) return 'lose';
    }
    return null;
  }

  async function reward() {
    const { me, encounter, pet } = session;
    keepHealth();
    me.glad = true;
    view = 'win';
    hud.result('win');
    hud.intend(null);
    const { stones, gain, ready } = trainSpoils(purse, encounter, gameNow());
    const gifts = Object.entries(stones).map(([stone, count]) => ` · +${count} ${ITEMS[stoneId(stone)].icon}`).join('');
    sounds.correct();
    hud.say(`Thắng rồi! ${gain > 0 ? `+${gain} exp` : 'Hết lượt exp hôm nay'}${gifts}`);
    await pause(0.6);
    if (gain > 0) hud.burst(onScreen('me'), `+${gain} exp`, 'exp');
    await pause(1.8);
    if (ready) {
      hud.say(`${pet.name} đủ exp lên Lv ${pets.view(self).lv + 1}!`);
      fx.caught(middle('me'));
      await pause(1.6);
    }
  }

  function close() {
    for (const actor of [session.me, ...session.foes]) actor?.remove();
    session = null;
    cast.visible = false;
    field.hide();
    fx.clear();
    hud.close();
    look.restore();
  }

  async function run(encounter) {
    const { foes, zone } = encounter;
    const pet = pets.view(self);
    session = { encounter, pet, me: null, foes: [], habit: null, duel: new TrainDuel({ pet, foes, zone }) };
    hud.wipe();
    await pause(WIPE);
    look.hold();
    field.show(zone);
    cast.visible = true;
    session.foes = foes.map((foe, who) => new MobActor(cast, foe, foeSpot(who, foes.length), facing(BACK)));
    hud.open(foes.map(({ kind, lv, boss }) => ({ title: `${boss ? '👑 ' : ''}${TRAIN_MOBS[kind].name} · Lv ${lv}`, element: mobElement(kind) })));
    enter(pet);
    session.entered = true;
    hud.show(session.duel);
    hud.say(`${[...new Set(foes.map(({ kind }) => TRAIN_MOBS[kind].name))].join(' và ')} nhảy ra!`);
    view = 'plan';
    eye.copy(SHOTS.theirs.eye);
    aim.copy(SHOTS.theirs.aim);
    await pause(1.2);
    const outcome = (await prepare()) ? await fight() : 'flee';
    if (outcome === 'win') await reward();
    else if (outcome === 'flee') keepHealth();
    else {
      hud.result('lose');
      sounds.wrong();
      await pause(2.4);
    }
    const { name } = session.pet;
    hud.wipe();
    await pause(WIPE);
    close();
    onEnd({ outcome, encounter, name });
  }

  return {
    get active() {
      return session !== null;
    },
    get onField() {
      return !!session?.entered;
    },
    start(encounter) {
      if (session) return;
      run(encounter).catch((error) => {
        console.error('Training battle failed', error);
        if (session) close();
        onEnd({ outcome: 'flee', encounter, name: '' });
      });
    },
    update(dt, t) {
      clock += dt;
      if (session?.entered) {
        field.update(t, dt);
        for (const actor of [session.me, ...session.foes]) actor.update(dt, t);
        hud.update(dt);
      }
      for (let i = waits.length - 1; i >= 0; i--) if (waits[i].until <= clock) waits.splice(i, 1)[0].resolve();
    },
    frame(dt, t, camera) {
      lens = camera;
      if (!session?.entered) return;
      const goal = SHOTS[view];
      const k = 1 - Math.exp(-3.2 * dt);
      eye.lerp(goal.eye, k);
      aim.lerp(goal.aim, k);
      const { yaw, pitch } = look.turned();
      turn.setFromVector3(arm.copy(eye).sub(aim));
      turn.theta += yaw;
      turn.phi = Math.min(Math.PI / 2 - 0.06, Math.max(0.35, turn.phi - Math.min(ORBIT.up, Math.max(ORBIT.down, pitch))));
      camera.position.copy(aim).add(arm.setFromSpherical(turn));
      camera.position.y += Math.sin(t * 0.7) * 0.05;
      camera.lookAt(aim);
      camera.updateMatrixWorld();
    },
  };
}
