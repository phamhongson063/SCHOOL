import * as THREE from 'three';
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
const ROAM = 2.2;
const WALK = 0.85;
const TOUCH = 1.25;
const NOTICE = 3.6;
const STAND_OFF = 1.1;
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
    const shadow = createBlobShadow(root, 0.42 * size);
    mob.body = { foes, model, bubble, shadow, reach: mob.boss ? 0.9 : 0, x: mob.home.x, z: mob.home.z, facing: mob.boss ? 0 : between(0, 6), goal: null, wait: between(0, 2), pace: 0, named: '' };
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
    const text = `${boss ? '👑 ' : ''}${TRAIN_MOBS[kind].name}${body.foes.length > 1 ? ` ×${body.foes.length}` : ''} · Lv ${lv}`;
    if (body.named === text + color) return;
    body.named = text + color;
    body.bubble.setName(text, color);
  }

  const settle = (body, goal, dt) => (body.pace += (goal - body.pace) * Math.min(1, dt * 5));

  function roam({ boss, body, home }, dt, near) {
    if (near || boss) {
      settle(body, near ? 0.5 : 0, dt);
      return near;
    }
    if (!body.goal) {
      settle(body, 0, dt);
      body.wait -= dt;
      if (body.wait > 0) return null;
      const angle = between(0, Math.PI * 2);
      const reach = Math.sqrt(Math.random()) * ROAM;
      const goal = { x: home.x + Math.cos(angle) * reach, z: home.z + Math.sin(angle) * reach };
      if (Number.isNaN(trainNavFloor(goal.x, goal.z))) body.wait = 0.4;
      else body.goal = goal;
      return null;
    }
    const gap = Math.hypot(body.goal.x - body.x, body.goal.z - body.z);
    const step = WALK * dt;
    const next = { x: body.x + ((body.goal.x - body.x) / (gap || 1)) * step, z: body.z + ((body.goal.z - body.z) / (gap || 1)) * step };
    if (gap <= step || Number.isNaN(trainNavFloor(next.x, next.z))) {
      body.goal = null;
      body.wait = between(1, 3.5);
      return null;
    }
    const looking = body.goal;
    Object.assign(body, next);
    settle(body, 1, dt);
    return looking;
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
      const look = roam(mob, dt, !calm && gap < NOTICE ? from : null);
      if (look) body.facing += turnOf(body.facing, Math.atan2(look.x - body.x, look.z - body.z)) * Math.min(1, dt * 6);
      body.model.group.position.set(body.x, TRAIN_Y, body.z);
      body.model.group.rotation.y = body.facing;
      body.model.pose({ t, pace: body.pace });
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
