import * as THREE from 'three';
import { elementOf, mobElement } from './petAffinity.js';
import { PET } from './config.js';
import { createBubble } from './bubble.js';
import { createBlobShadow } from './groundfx.js';
import { turnOf } from './petPose.js';
import { between } from './random.js';
import { TRAIN_MOBS, bossFoes, gatherFoes, tooStrong } from './trainRules.js';
import { createTrainMob } from './trainMobModel.js';
import { TRAIN_Y, trainNavFloor, trainObstacles } from './trainPlaces.js';
import { createTrainScenery } from './trainScenery.js';

const RULES = PET.train;
const ROAM = 2.8;
const STROLL = [0.7, 1.15];
const TROT = { odds: 0.25, speed: 1.9 };
const REACHED = 0.3;
const TURN_RATE = 2.6;
const REST = { odds: 0.35, seconds: [4, 8] };
const PERSON = 0.3;
const TOUCH = PERSON + 0.4;
const ELBOW = 0.35;
const NOTICE = 3.6;
const STAND_OFF = PERSON + 0.3;
const BOSS_SIZE = 1.5;
const NAME = { calm: '#fff0cf', risky: '#ff9a86', boss: '#ffb45a' };

export function createTrainCave({ zone, here, shown, visitor, eye, pet, bossReady, onLeave, onMeet }) {
  const mobs = zone.homes.map((home) => ({ home, zone: zone.no, backAt: 0, calmUntil: 0, body: null }));
  if (zone.lair) mobs.push({ home: { ...zone.lair, no: 'boss' }, zone: zone.no, boss: true, backAt: 0, calmUntil: 0, body: null });
  const group = new THREE.Group();
  const root = new THREE.Group();
  const clickables = [];
  let scenery = null;
  let clock = 0;
  let moving = false;

  function mobTarget(mob) {
    const { x, z, reach } = mob.body;
    const from = visitor();
    const gap = Math.hypot(from.x - x, from.z - z) || 1;
    const off = STAND_OFF + reach;
    return { kind: 'trainMob', id: 'trainMob', index: `trainMob:${zone.no}:${mob.home.no}`, mob, x, z, stand: { x: x + ((from.x - x) / gap) * off, z: z + ((from.z - z) / gap) * off } };
  }

  function awaken(mob) {
    const [low, high] = mob.home.levels ?? [];
    const foes = mob.boss ? bossFoes() : gatherFoes(zone.no, { lv: low + Math.floor(Math.random() * (high - low + 1)) });
    const size = mob.boss ? BOSS_SIZE : 1;
    const model = createTrainMob(foes[0].kind);
    model.group.scale.setScalar(size);
    const bubble = createBubble();
    bubble.sprite.position.y = model.height + 0.3 / size;
    model.group.add(bubble.sprite);
    model.touch.userData.trainMob = mob;
    const reach = model.girth * size;
    const shadow = createBlobShadow(root, Math.max(0.42 * size, reach * 0.72));
    mob.body = { foes, model, bubble, shadow, reach, x: mob.home.x, z: mob.home.z, facing: mob.boss ? 0 : between(0, 6), goal: null, wait: between(0, 2), stride: 0, speed: 0, alert: false, rest: false, named: '' };
    root.add(model.group);
  }

  function dismiss(mob) {
    const { body } = mob;
    if (!body) return;
    body.bubble.setName('');
    root.remove(body.model.group, body.shadow.mesh);
    body.shadow.mesh.geometry.dispose();
    body.shadow.mesh.material.dispose();
    mob.body = null;
  }

  function label({ boss, body }) {
    const own = pet();
    const [{ kind, lv }] = body.foes;
    const color = boss ? NAME.boss : own && tooStrong(own, lv) ? NAME.risky : NAME.calm;
    const text = `${boss ? '👑 ' : ''}${elementOf(mobElement(kind)).glyph} ${TRAIN_MOBS[kind].name}${body.foes.length > 1 ? ` ×${body.foes.length}` : ''} · Lv ${lv}`;
    if (body.named === text + color) return;
    body.named = text + color;
    body.bubble.setName(text, color);
  }

  const settle = (body, goal, dt) => (body.speed += (goal - body.speed) * Math.min(1, dt * 5));

  function turnTo(body, spot, dt) {
    const gap = turnOf(body.facing, Math.atan2(spot.x - body.x, spot.z - body.z));
    body.facing += Math.sign(gap) * Math.min(Math.abs(gap), TURN_RATE * dt);
    return gap;
  }

  function pause(body) {
    body.goal = null;
    body.rest = Math.random() < REST.odds;
    body.wait = body.rest ? between(...REST.seconds) : between(0.8, 3);
  }

  function pickGoal(body, home) {
    const angle = between(0, Math.PI * 2);
    const reach = Math.sqrt(Math.random()) * ROAM;
    const goal = { x: home.x + Math.cos(angle) * reach, z: home.z + Math.sin(angle) * reach };
    if (Number.isNaN(trainNavFloor(goal.x, goal.z))) body.wait = 0.4;
    else Object.assign(body, { goal, rest: false, stride: Math.random() < TROT.odds ? TROT.speed : between(...STROLL) });
  }

  const crowded = (body, next) => mobs.some(({ body: other }) => {
    if (!other || other === body) return false;
    const gap = Math.hypot(other.x - next.x, other.z - next.z);
    return gap < other.reach + body.reach + ELBOW && gap < Math.hypot(other.x - body.x, other.z - body.z);
  });

  function roam({ boss, body, home }, dt, near) {
    body.alert = !!near;
    if (near || boss) {
      body.rest = false;
      settle(body, 0, dt);
      if (near) turnTo(body, near, dt * 2);
      return;
    }
    if (!body.goal) {
      settle(body, 0, dt);
      body.wait -= dt;
      if (body.wait <= 0) pickGoal(body, home);
      return;
    }
    const off = Math.abs(turnTo(body, body.goal, dt));
    settle(body, body.stride * Math.max(0, Math.cos(Math.min(off, Math.PI / 2))), dt);
    const next = { x: body.x + Math.sin(body.facing) * body.speed * dt, z: body.z + Math.cos(body.facing) * body.speed * dt };
    if (Number.isNaN(trainNavFloor(next.x, next.z)) || crowded(body, next)) {
      body.speed = 0;
      pause(body);
      return;
    }
    Object.assign(body, next);
    if (Math.hypot(body.goal.x - body.x, body.goal.z - body.z) < REACHED) pause(body);
  }

  function live(dt, t) {
    const from = visitor();
    for (const mob of mobs) {
      if (mob.boss && !bossReady()) {
        dismiss(mob);
        continue;
      }
      if (!mob.body) {
        if (t >= mob.backAt) awaken(mob);
        continue;
      }
      const { body } = mob;
      const gap = Math.hypot(from.x - body.x, from.z - body.z) - body.reach;
      const calm = t < mob.calmUntil;
      roam(mob, dt, !calm && gap < NOTICE ? from : null);
      body.model.group.position.set(body.x, TRAIN_Y, body.z);
      body.model.group.rotation.y = body.facing;
      body.model.pose({ t, speed: body.speed, alert: body.alert ? 1 : 0, rest: body.rest ? 1 : 0 });
      body.model.showOutline(gap < 12);
      body.shadow.place(body.x, TRAIN_Y + 0.03, body.z, body.model.hover * 0.5);
      label(mob);
      body.bubble.update(t);
      if (!calm && gap < TOUCH) onMeet(mob, api);
    }
  }

  const { exit } = zone;
  const doorTarget = { kind: 'trainDoor', id: 'trainDoor', index: `trainDoor:${zone.no}`, x: exit.x, z: exit.z, stand: exit.stand };

  const handle = {
    group,
    clickables,
    update(t, dt = 0) {
      clock = t;
      moving = here();
      clickables.splice(0, clickables.length);
      if (!moving) {
        for (const mob of mobs) dismiss(mob);
        return;
      }
      if (!scenery) {
        scenery = createTrainScenery(zone);
        group.add(scenery.group, root);
      }
      if (!shown()) return;
      clickables.push(...scenery.clickables, ...mobs.filter((mob) => mob.body).map((mob) => mob.body.model.touch));
      scenery.update(t, dt, eye());
      live(dt, t);
    },
  };

  const api = {
    moving: () => moving,
    bodies: () => (moving ? mobs.flatMap(({ body }) => (body ? [{ x: body.x, y: TRAIN_Y, z: body.z, vx: 0, vz: 0, radius: body.reach }] : [])) : []),
    calm(mob, seconds = RULES.calm) {
      mob.calmUntil = clock + seconds;
    },
    beaten(mob) {
      mob.backAt = clock + RULES.respawn;
      dismiss(mob);
    },
    region: {
      id: `trainCave${zone.no}`,
      name: zone.name,
      bounds: zone.bounds,
      staticNav: true,
      shown,
      obstacles: trainObstacles(zone),
      target({ object }) {
        const { trainDoor, trainMob } = object.userData;
        if (trainDoor) return doorTarget;
        return trainMob?.body ? mobTarget(trainMob) : null;
      },
      actionFor: () => ({ id: 'visit', hint: 'hand' }),
      topOf: (target) => new THREE.Vector3(target.x, TRAIN_Y + (target.mob ? 1.7 + (target.mob.body?.reach ?? 0) : 3.4), target.z),
      act(action, { mob }) {
        if (!mob) onLeave(zone);
        else if (mob.body) onMeet(mob, api);
        return null;
      },
      load: () => handle,
    },
  };
  return api;
}
