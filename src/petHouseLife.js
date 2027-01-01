import * as THREE from 'three';
import { createBubble } from './bubble.js';
import { createBlobShadow } from './groundfx.js';
import { blockedBy, stepToward } from './petAvoid.js';
import { easeAltitude, flyAmount } from './petFlight.js';
import { CHASE, HUBS, LODGER_SPOTS, POD_FIT, SWING } from './petHousePlan.js';
import { pets } from './petHome.js';
import { lodgersOf, settleLodgers } from './petLodgers.js';
import { createPetModel, hasPetModel, petFlies, petGirth, petHeight } from './petModel.js';
import { petRadius } from './petYield.js';
import { STAND, phaseStep, turnOf } from './petPose.js';
import { Batch, shapes } from './toon.js';

const SETTLE_EVERY = 2;
const FLOOR = 0.035;
const SPEED = { walk: 1.25, chase: 1.9 };
const HOP = { seconds: 0.55, height: 0.45 };
const EASE = 7;
const TURN = 8;
const TURN_ROOM = 0.12;
const BALL = { radius: 0.17, lead: 0.62 };
const CHEER_SECONDS = 1.8;
const FLY_HEIGHT = 1.1;
const BUBBLE_ABOVE = 0.38;
const NAME_COLOR = '#ffe9c9';
const BLINK = { every: 3.4, span: 0.13 };
const POD_ROOM = 1.15;
const ROPE = 0xd9bd8a;

const spotOf = (id) => {
  const [zone, index] = id.split(':');
  return LODGER_SPOTS[zone][Number(index)];
};
const zoneOf = (id) => id.split(':')[0];
const entryOf = (spot) => (spot.act === 'chase' ? { x: spot.x - CHASE.radius, z: spot.z } : spot);

const sideOf = ({ x }) => (x < 0 ? 'left' : 'right');
const crossing = (from, to) => (sideOf(from) === sideOf(to) ? [HUBS[sideOf(from)]] : [HUBS[sideOf(from)], HUBS.back, HUBS[sideOf(to)]]);

function route(from, to) {
  const spot = spotOf(to);
  const legs = [];
  if (from) {
    const old = spotOf(from);
    legs.push({ ...old.gate, y: FLOOR, hop: old.act !== 'chase' && old.act !== 'eat' });
    if (zoneOf(from) !== zoneOf(to)) legs.push(...crossing(old, spot).map((hub) => ({ ...hub, y: FLOOR })));
  }
  legs.push({ ...spot.gate, y: FLOOR }, { ...entryOf(spot), y: spot.y || FLOOR, hop: spot.act !== 'chase' && spot.act !== 'eat' });
  return legs;
}

function swingSeat() {
  const b = new Batch();
  const drop = SWING.top - SWING.seat;
  for (const side of [-1, 1]) b.limb([side * 0.38, 0, 0], [side * 0.34, -drop + 0.02, 0], 0.018, ROPE, { capsule: false, seg: 6 });
  b.add(shapes.rounded(0.84, 0.07, 0.46, 0.03), 0xf5cf6a, { p: [0, -drop - 0.035, 0] });
  const mesh = b.mesh(undefined, { shadow: false });
  mesh.position.set(SWING.x, SWING.top, SWING.z);
  return mesh;
}

function toyBall() {
  const b = new Batch();
  b.add(shapes.sphere(BALL.radius, 16, 12), 0xf28a7a);
  b.add(shapes.torus(BALL.radius, 0.018, 24), 0xfaf1dc);
  b.add(shapes.torus(BALL.radius, 0.018, 24), 0xfaf1dc, { r: [0, Math.PI / 2, 0] });
  return b.mesh(undefined, { shadow: false });
}

export function createPetHouseLife({ owners, petsOf }) {
  const root = new THREE.Group();
  const swing = swingSeat();
  const ball = toyBall();
  ball.position.set(CHASE.x + 0.4, BALL.radius + FLOOR, CHASE.z);
  root.add(swing, ball);
  const views = new Map();
  let settleAt = 0;
  let bodies = [];
  let free = () => true;
  pets.onChange((id, kind) => {
    if (kind === 'care') settleAt = 0;
  });
  let moving = false;

  function createView(pet, id) {
    const model = createPetModel(pet.species, pet.coat, pet.form);
    const bubble = createBubble();
    root.add(bubble.sprite);
    if (pet.owner) bubble.setName(pet.name, NAME_COLOR);
    if (pet.health < 0.995) bubble.setHealth({ hp: pet.health, max: 1 });
    const spot = spotOf(id);
    const at = entryOf(spot);
    const view = { pet, id, model, bubble, shadow: createBlobShadow(root, 0.22), flies: petFlies(pet.species), x: at.x, y: spot.y || FLOOR, z: at.z, facing: spot.facing, tilt: 0, legs: [], hop: null, state: { ...STAND }, phase: 0, seed: Math.random() * 20, altitude: 0, size: 1, fit: Math.min(1, POD_FIT / model.height, POD_ROOM / petGirth(pet.species, pet.form)), speed: 0, angle: -Math.PI / 2, way: 1, radius: petRadius(petHeight(pet.species, pet.form)), cheerUntil: 0 };
    root.add(model.group);
    views.set(pet.key, view);
    return view;
  }

  function drop(view) {
    view.bubble.hide();
    view.bubble.setHealth(null);
    view.bubble.setName('');
    root.remove(view.model.group, view.bubble.sprite, view.shadow.mesh);
    view.shadow.mesh.geometry.dispose();
    view.shadow.mesh.material.dispose();
    views.delete(view.pet.key);
  }

  function settle(t, minutes, night) {
    if (t < settleAt) return;
    settleAt = t + SETTLE_EVERY;
    const lodgers = lodgersOf(owners(), petsOf).filter((pet) => hasPetModel(pet.species));
    const held = new Map([...views].map(([key, view]) => [key, view.id]));
    const chosen = settleLodgers(lodgers, LODGER_SPOTS, { minutes, night, held });
    for (const view of [...views.values()]) {
      const pet = lodgers.find(({ key }) => key === view.pet.key);
      if (!pet || pet.form !== view.pet.form || pet.species !== view.pet.species || pet.coat !== view.pet.coat) drop(view);
    }
    for (const pet of lodgers) {
      const id = chosen.get(pet.key);
      const view = views.get(pet.key);
      if (!view) {
        createView(pet, id);
        continue;
      }
      if (pet.name !== view.pet.name) view.bubble.setName(pet.name, NAME_COLOR);
      view.pet = pet;
      view.bubble.setHealth(pet.health < 0.995 ? { hp: pet.health, max: 1 } : null);
      if (view.id === id || view.legs.length) continue;
      view.legs = route(view.id, id);
      view.id = id;
    }
  }

  function face(view, goal, dt) {
    view.facing += turnOf(view.facing, goal) * (1 - Math.exp(-TURN * dt));
  }

  function walkTo(view, goal, speed, dt) {
    const { x, z, arrived, moved } = stepToward(view, goal, { speed, dt, bodies, radius: view.radius, free });
    const before = { x: view.x, z: view.z };
    view.x = x;
    view.z = z;
    view.y = FLOOR;
    view.speed = moved > 1e-4 ? speed : 0;
    if (moved > 1e-4) face(view, Math.atan2(x - before.x, z - before.z), dt);
    return arrived;
  }

  function leap(view, leg, dt) {
    if (!view.hop) {
      if (blockedBy(bodies, leg.x, leg.z, view.radius)) {
        view.speed = 0;
        return;
      }
      view.hop = { x: view.x, y: view.y, z: view.z, at: 0 };
    }
    const { hop } = view;
    hop.at = Math.min(1, hop.at + dt / HOP.seconds);
    view.x = hop.x + (leg.x - hop.x) * hop.at;
    view.z = hop.z + (leg.z - hop.z) * hop.at;
    view.y = hop.y + (leg.y - hop.y) * hop.at + Math.sin(Math.PI * hop.at) * HOP.height;
    view.speed = 0;
    face(view, Math.atan2(leg.x - hop.x, leg.z - hop.z), dt);
    if (hop.at < 1) return;
    view.hop = null;
    view.legs.shift();
  }

  function travel(view, dt) {
    const leg = view.legs[0];
    view.tilt = 0;
    if (leg.hop) leap(view, leg, dt);
    else if (walkTo(view, leg, SPEED.walk, dt)) view.legs.shift();
  }

  const around = (angle) => ({ x: CHASE.x + Math.sin(angle) * CHASE.radius, z: CHASE.z + Math.cos(angle) * CHASE.radius });

  function chase(view, dt, t) {
    const home = around(view.angle);
    if (Math.hypot(view.x - home.x, view.z - home.z) > 0.08 || blockedBy(bodies, view.x, view.z, view.radius)) {
      walkTo(view, home, SPEED.chase, dt);
      return;
    }
    const pace = SPEED.chase * (0.75 + 0.25 * Math.sin(t * 0.7 + view.seed));
    const angle = view.angle + view.way * (pace / CHASE.radius) * dt;
    const next = around(angle);
    if (blockedBy(bodies, next.x, next.z, view.radius + TURN_ROOM)) {
      const back = around(view.angle - view.way * 0.12);
      if (!blockedBy(bodies, back.x, back.z, view.radius)) view.way = -view.way;
      view.speed = 0;
      return;
    }
    view.angle = angle;
    Object.assign(view, next);
    view.y = FLOOR;
    view.speed = pace;
    face(view, angle + (view.way * Math.PI) / 2, dt);
  }

  function stay(view, dt, t) {
    const spot = spotOf(view.id);
    view.speed = 0;
    if (spot.act === 'chase') {
      chase(view, dt, t);
      return;
    }
    if (spot.act === 'eat') {
      if (Math.hypot(view.x - spot.x, view.z - spot.z) > 0.02 || blockedBy(bodies, view.x, view.z, view.radius)) walkTo(view, spot, SPEED.walk, dt);
      if (!view.speed) face(view, spot.facing, dt);
      return;
    }
    view.x = spot.x;
    view.z = spot.z;
    view.y = spot.y || FLOOR;
    if (spot.act === 'bounce') view.y += Math.abs(Math.sin((t + view.seed) * 4.2)) * 0.26 * Math.max(0, Math.sin((t + view.seed) * 0.8));
    if (spot.act === 'swing') {
      const length = SWING.top - SWING.seat;
      view.tilt = swing.rotation.x;
      view.y = SWING.top - Math.cos(view.tilt) * length;
      view.z = SWING.z - Math.sin(view.tilt) * length;
    } else view.tilt = 0;
    face(view, spot.facing, dt);
  }

  function goalOf(view, t) {
    const act = view.legs.length ? 'walk' : spotOf(view.id).act;
    const glad = t < view.cheerUntil;
    const nibble = (t * 0.11 + view.seed) % 1 < 0.72;
    return {
      move: Math.min(1, view.speed / 1.2),
      run: act === 'chase' ? 0.6 : 0,
      sit: act === 'sit' || act === 'swing' ? 1 : 0,
      sleep: act === 'sleep' && !glad ? 1 : 0,
      sad: 0,
      eat: act === 'eat' && nibble && !glad && !view.speed ? 1 : 0,
      wag: act === 'sleep' ? 0 : glad ? 1 : act === 'eat' ? 0.35 : 0.7,
      turn: act === 'sit' || (act === 'eat' && !nibble) ? Math.sin(t * 0.6 + view.seed) * 0.35 : 0,
    };
  }

  function draw(view, dt, t) {
    const goal = goalOf(view, t);
    const k = 1 - Math.exp(-EASE * dt);
    for (const key of Object.keys(goal)) view.state[key] += (goal[key] - view.state[key]) * k;
    view.altitude = view.flies ? easeAltitude(view.altitude, view.speed > 0 ? FLY_HEIGHT : 0, dt) : 0;
    view.phase += phaseStep(view.speed, dt);
    const age = t + view.seed;
    const joy = t < view.cheerUntil ? Math.abs(Math.sin(t * 7.5)) : 0;
    const lift = view.altitude + joy * 0.14;
    const { model } = view;
    model.setPose({ ...view.state, t: age, phase: view.phase, hop: Math.max(joy, view.hop ? 1 : 0), blink: age % BLINK.every < BLINK.span ? 1 : 0, fly: flyAmount(view.altitude) });
    model.group.position.set(view.x, view.y + lift, view.z);
    model.group.rotation.set(view.tilt, view.facing, 0, 'YXZ');
    const curled = zoneOf(view.id) === 'heal' && !view.legs.length ? view.fit : 1;
    view.size += (curled - view.size) * k;
    model.group.scale.setScalar(view.size);
    view.bubble.sprite.position.set(view.x, view.y + lift + model.height * view.size + BUBBLE_ABOVE, view.z);
    view.shadow.place(view.x, view.hop ? FLOOR : Math.min(view.y, spotOf(view.id).y + FLOOR), view.z, lift);
    view.bubble.update(t);
  }

  function toys(dt, t) {
    const all = [...views.values()].filter((view) => !view.legs.length);
    const rider = all.some((view) => spotOf(view.id).act === 'swing');
    const aim = rider ? Math.sin(t * 2.1) * 0.36 : Math.sin(t * 1.3) * 0.03;
    swing.rotation.x += (aim - swing.rotation.x) * (1 - Math.exp(-5 * dt));
    const chaser = all.find((view) => spotOf(view.id).act === 'chase');
    if (!chaser) return;
    const spot = around(chaser.angle + chaser.way * BALL.lead);
    ball.position.set(spot.x, BALL.radius + FLOOR + Math.abs(Math.sin(t * 5)) * 0.12, spot.z);
    ball.rotation.set(t * 6, chaser.angle, 0);
  }

  return {
    root,
    get moving() {
      return moving;
    },
    petOf: (key) => views.get(key)?.pet ?? null,
    spotOf(key) {
      const view = views.get(key);
      return view ? { x: view.x, y: view.y, z: view.z, facing: view.facing } : null;
    },
    occupied: (id) => [...views.values()].some((view) => view.id === id && !view.legs.length),
    groups: () => [...views.values()].map((view) => view.model.group),
    keyAt(object) {
      for (let node = object; node; node = node.parent) for (const [key, view] of views) if (view.model.group === node) return key;
      return null;
    },
    cheer(key, t) {
      const view = views.get(key);
      if (!view) return;
      view.cheerUntil = t + CHEER_SECONDS;
      view.bubble.show('💗', CHEER_SECONDS, t, { plain: true });
    },
    rest() {
      moving = false;
      if (!root.visible) return;
      root.visible = false;
      for (const view of [...views.values()]) drop(view);
      settleAt = 0;
    },
    update(dt, t, { minutes, night, people, walkable }) {
      bodies = people;
      free = walkable;
      root.visible = true;
      settle(t, minutes, night);
      toys(dt, t);
      moving = false;
      for (const view of views.values()) {
        if (view.legs.length) travel(view, dt);
        else stay(view, dt, t);
        draw(view, dt, t);
        if (view.speed > 0 || view.hop || view.tilt) moving = true;
      }
    },
  };
}

