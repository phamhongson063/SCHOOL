import * as THREE from 'three';
import { moteTexture } from './arenaIsland.js';
import { createBubble } from './bubble.js';
import { createBlobShadow } from './groundfx.js';
import { pets } from './petHome.js';
import { PetFollow } from './petFollow.js';
import { STAND, phaseStep } from './petPose.js';
import { createPetModel, hasPetModel, petFlies, petGirth, petHeight } from './petModel.js';
import { obstaclesFor } from './petSteer.js';
import { yieldAside } from './petYield.js';
import { FLIGHT, easeAltitude, flyAmount, landed } from './petFlight.js';
import { PET_ICON } from './petRules.js';
import { actAt, startAct } from './petActs.js';

const RANGE = 26;
const REFRESH = 1;
const SPOT_ROOM = 0.65;
const BUBBLE_ABOVE = 0.38;
const GAP = { shy: 1.9, close: 1.15 };
const TOP_LEVEL = 5;
const EASE = 7;
const REACTION = { feed: 2.6, stroke: 2, cheer: 1.6, evolve: 2.6, level: 2.2 };
const MORPH = { gather: 1.5, fade: 0.9, color: { grown: 0xfff3c4, fierce: 0xffb25a, spirit: 0xbdf6ff, warlord: 0xff7a3a, celestial: 0xffe6a0, overlord: 0xff5a2a, divine: 0xfff6d8 } };
const HOP = { height: 0.16, beat: 7.5 };
const POP = 0.3;
const YIELD_PACE = 2.4;
const YIELD_LEAD = 1.3;
const BULKY = 0.5;
const TRAVEL = { height: 1.3, least: 0.65, grow: 95, damp: 11, shrink: 3, step: 0.03 };
const RECALL = { after: 2.4, shrink: 0.45 };
const FRAIL = 0.3;
const BLINK = { every: 3.4, span: 0.13 };
const NAME_COLOR = '#ffe9c9';

const GONE = new Set(['away', 'inn']);

function villagerBody(member) {
  const seated = member.state === 'seated';
  if (GONE.has(member.state) || !member.near || !(seated ? member.seated?.group.visible : member.walker.group.visible)) return null;
  const { x, y, z } = seated && member.seatRef ? { ...member.seatRef.spot, y: member.position.y } : member.position;
  return { x, y, z, facing: member.facing, speed: seated ? 0 : member.velocity, settled: seated || member.state === 'resting' };
}

export function createPetCompany({ scene, self, selfBody, members, floorAt, clearAt, crowd = () => [] }) {
  const root = new THREE.Group();
  scene.add(root);
  const views = new Map();
  const entrances = new Map();
  const lightShape = new THREE.SphereGeometry(1, 24, 16);
  let moving = false;
  let bodies = [];

  const roomAt = (x, z) => clearAt(x, z) && bodies.every((body) => Math.hypot(body.x - x, body.z - z) > SPOT_ROOM);

  function createView(id, pet) {
    const model = createPetModel(pet.species, pet.coat, pet.form);
    const shadow = createBlobShadow(root, 0.24);
    const bubble = createBubble();
    bubble.sprite.position.set(0, model.height + BUBBLE_ABOVE, 0);
    model.group.add(bubble.sprite);
    root.add(model.group);
    const view = { id, pet, model, shadow, bubble, follow: new PetFollow({ floorAt, clearAt: roomAt }), state: { ...STAND }, phase: Math.random() * 6, seed: Math.random() * 20, pop: 0, altitude: 0, flies: petFlies(pet.species), radius: petGirth(pet.species, pet.form), form: pet.form, morph: null, post: null, act: null, reaction: null, size: null, swell: 0, refreshAt: 0, shown: true, downAt: null };
    view.follow.girth = view.radius;
    views.set(id, view);
    return view;
  }

  function wearForm(view, pet) {
    const { group } = view.model;
    view.model = createPetModel(pet.species, pet.coat, pet.form);
    view.model.group.position.copy(group.position);
    view.model.group.rotation.copy(group.rotation);
    view.bubble.sprite.position.y = view.model.height + BUBBLE_ABOVE;
    view.model.group.add(view.bubble.sprite);
    root.remove(group);
    root.add(view.model.group);
    view.form = pet.form;
    view.radius = petGirth(pet.species, pet.form);
    view.follow.girth = view.radius;
  }

  function endMorph(view) {
    if (!view.morph) return;
    root.remove(view.morph.light, view.morph.halo);
    view.morph.light.material.dispose();
    view.morph.halo.material.dispose();
    view.morph = null;
  }

  function startMorph(view, pet, t) {
    const light = new THREE.Mesh(lightShape, new THREE.MeshBasicMaterial({ color: MORPH.color[pet.form], transparent: true, opacity: 0, depthWrite: false }));
    light.raycast = () => {};
    light.renderOrder = 4;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTexture(), color: MORPH.color[pet.form], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.raycast = () => {};
    halo.renderOrder = 5;
    root.add(light, halo);
    view.morph = { halo, light, from: t, pet, size: petHeight(pet.species, pet.form) };
    view.follow.rouse();
  }

  function morph(view, t) {
    if (!view.morph) return;
    const { light, halo, from, pet, size } = view.morph;
    const age = t - from;
    const { follow } = view;
    if (age < MORPH.gather) {
      const k = (age / MORPH.gather) ** 2;
      light.scale.setScalar(size * (0.2 + 0.5 * k));
      light.material.opacity = Math.max(0, (k - 0.55) / 0.45) ** 1.5;
      halo.scale.setScalar(size * (1.2 + 2.6 * k));
      halo.material.opacity = Math.min(1, k * 1.2);
    } else {
      if (view.form !== pet.form) {
        wearForm(view, pet);
        react(view.id, 'evolve', t);
      }
      const k = Math.min(1, (age - MORPH.gather) / MORPH.fade);
      light.scale.setScalar(size * (0.7 + k * 0.5));
      light.material.opacity = (1 - k) ** 3;
      halo.scale.setScalar(size * (3.8 + k * 2.4));
      halo.material.opacity = (1 - k) ** 1.4;
      if (k >= 1) {
        endMorph(view);
        return;
      }
    }
    light.position.set(follow.x, follow.y + view.altitude + size * 0.45, follow.z);
    halo.position.copy(light.position);
  }

  function drop(view) {
    show(view, false);
    endMorph(view);
    view.bubble.setMood(null);
    view.bubble.setHealth(null);
    view.bubble.setName('');
    root.remove(view.model.group, view.shadow.mesh);
    views.delete(view.id);
  }

  function show(view, on) {
    if (view.shown === on) return;
    view.shown = on;
    view.model.group.visible = on;
    view.model.group.matrixWorldAutoUpdate = on;
    view.shadow.setVisible(on);
    if (!on) {
      if (view.morph) {
        if (view.form !== view.morph.pet.form) wearForm(view, view.morph.pet);
        endMorph(view);
        view.model.group.visible = false;
      }
      view.follow.placed = false;
      view.altitude = 0;
      view.reaction = null;
      view.bubble.hide();
    }
  }

  function refresh(view, t) {
    if (t < view.refreshAt) return;
    view.refreshAt = t + REFRESH;
    view.pet = pets.view(view.id) ?? view.pet;
    if (view.id !== self) return;
    if (!view.post) view.bubble.setHealth(view.pet.health < 0.995 ? { hp: view.pet.health, max: 1 } : null);
    view.bubble.setMood(view.pet.hungry ? 'hungry' : null);
    if (view.named === view.pet.name) return;
    view.named = view.pet.name;
    view.bubble.setName(view.pet.name, NAME_COLOR);
  }

  function ease(view, goal, dt) {
    const k = 1 - Math.exp(-EASE * dt);
    for (const key of Object.keys(goal)) view.state[key] += (goal[key] - view.state[key]) * k;
  }

  function flightGoal({ follow, flies, post }, body) {
    if (!flies) return 0;
    if (post) return post.ground ? 0 : FLIGHT.hop;
    if (follow.chasing || body.speed > 0.2) return FLIGHT.cruise;
    return follow.speed > 0 ? FLIGHT.hop : 0;
  }

  function goalOf(view, body, t) {
    const { follow, pet, reaction } = view;
    const reacting = reaction && t < reaction.until ? reaction.kind : null;
    const closeness = pet.level / TOP_LEVEL;
    const grounded = landed(view.altitude);
    const asleep = grounded && !reacting && follow.sleeping(body.settled);
    const weary = pet.restLeft > 0 || pet.health < FRAIL;
    const glad = reacting ? 1 : pet.hungry || weary || view.post ? 0 : follow.sitting ? 0.15 + closeness * 0.45 : closeness * 0.3;
    return {
      move: Math.min(1, follow.speed / 1.2),
      run: Math.min(1, Math.max(0, (follow.speed - 1.8) / 1.4)),
      sit: grounded && follow.sitting && !asleep && reacting !== 'feed' && reacting !== 'cheer' ? 1 : 0,
      sleep: asleep ? 1 : 0,
      sad: (pet.hungry || weary) && !reacting && !view.post ? 1 : 0,
      eat: grounded && reacting === 'feed' && t < reaction.until - 0.8 ? 1 : 0,
      wag: asleep ? 0 : glad,
      turn: follow.sitting && !reacting ? Math.sin(t * 0.55 + view.seed) * 0.35 : 0,
    };
  }

  const bulkOf = (view) => view.radius * (view.size ?? 1);

  function travelSize({ radius, model, post, morph: changing }) {
    return post || changing || radius <= BULKY ? 1 : Math.min(1, Math.max(TRAVEL.least, TRAVEL.height / model.height));
  }

  function resize(view, dt) {
    const goal = travelSize(view);
    if (view.size === null || Math.abs(goal - view.size) + Math.abs(view.swell) < 1e-3) {
      view.size = goal;
      view.swell = 0;
    } else if (goal < view.size && !view.swell) view.size += (goal - view.size) * (1 - Math.exp(-TRAVEL.shrink * dt));
    else {
      for (let left = dt; left > 1e-6; left -= TRAVEL.step) {
        const span = Math.min(left, TRAVEL.step);
        view.swell += ((goal - view.size) * TRAVEL.grow - view.swell * TRAVEL.damp) * span;
        view.size += view.swell * span;
      }
    }
    view.follow.girth = bulkOf(view);
  }

  function leadWay(view, body, camera) {
    if (view.id !== self || view.radius <= BULKY) return null;
    const x = body.x - camera.position.x;
    const z = body.z - camera.position.z;
    const away = Math.hypot(x, z);
    return away > 0.3 ? { x: x / away, z: z / away } : null;
  }

  function animate(view, body, dt, t) {
    const { follow, model, state, reaction } = view;
    view.altitude = easeAltitude(view.altitude, flightGoal(view, body), dt);
    ease(view, goalOf(view, body, t), dt);
    view.phase += phaseStep(follow.speed, dt);
    const age = t + view.seed;
    const joy = reaction && t < reaction.until && (reaction.kind !== 'feed' || t > reaction.until - 0.8) ? Math.abs(Math.sin((t - reaction.from) * HOP.beat)) : 0;
    const { dx, dz, lift: jump, hop, sleep, lean, spin, roll } = actAt(view.act, t);
    const lift = view.altitude + jump + joy * HOP.height * (view.pet.hungry ? 0.3 : 1);
    const blink = age % BLINK.every < BLINK.span ? 1 : 0;
    model.setPose({ ...state, sleep: Math.max(state.sleep, sleep), t: age, phase: view.phase, hop: Math.max(joy, hop), blink, fly: flyAmount(view.altitude) });
    view.pop = Math.max(0, view.pop - dt);
    const leaving = view.downAt === null ? 0 : Math.min(1, Math.max(0, (t - view.downAt - RECALL.after + RECALL.shrink) / RECALL.shrink));
    model.group.scale.setScalar(view.size * (view.pop > 0 ? 1 - 0.6 * (view.pop / POP) ** 2 : 1) * Math.max(0.02, 1 - leaving ** 2));
    model.group.position.set(follow.x + dx, follow.y + lift, follow.z + dz);
    model.group.rotation.set(lean, follow.facing + spin, roll, 'YXZ');
    view.shadow.place(follow.x + dx, follow.y, follow.z + dz, lift);
    view.bubble.update(t);
  }

  function makeWay(view, dt) {
    const { follow, altitude } = view;
    const radius = bulkOf(view);
    const { x, z } = follow;
    const push = Math.max(YIELD_PACE, follow.speed * YIELD_LEAD);
    const people = follow.chasing ? bodies : bodies.filter((body) => !body.seated);
    const moved = follow.squeezing > 0 ? 0 : yieldAside(follow, people, { radius, floorAt, dt, altitude, push, heed: true });
    if (moved > 0) {
      follow.stepAside(moved, dt);
      if (Math.hypot(follow.x - x, follow.z - z) > 1e-4) follow.turn(Math.atan2(follow.x - x, follow.z - z), dt);
    }
    bodies.push({ owner: follow, of: view.id, x: follow.x, y: follow.y + altitude, z: follow.z, radius });
  }

  function recalled(view, pet, t) {
    if (!(pet.restLeft > 0)) {
      if (view) view.downAt = null;
      return false;
    }
    if (!view?.shown) return true;
    if (view.post) view.downAt = null;
    else view.downAt ??= t;
    return view.downAt !== null && t - view.downAt >= RECALL.after;
  }

  function step(id, body, dt, t, camera) {
    const old = views.get(id);
    const pet = body && (old && t < old.refreshAt ? old.pet : pets.view(id));
    if (old && pet && pet.no !== old.pet.no) drop(old);
    const distance = pet ? Math.hypot(body.x - camera.position.x, body.y - camera.position.y, body.z - camera.position.z) : Infinity;
    if (!pet || pet.inCare || !hasPetModel(pet.species) || (id !== self && distance > RANGE) || recalled(views.get(id), pet, t)) {
      const view = views.get(id);
      if (view) {
        show(view, false);
        if (pet && t >= view.refreshAt) {
          view.pet = pet;
          view.refreshAt = t + REFRESH;
        }
      }
      return;
    }
    const view = views.get(id) ?? createView(id, pet);
    show(view, true);
    if (entrances.has(id)) {
      view.follow.enter(entrances.get(id));
      entrances.delete(id);
    }
    refresh(view, t);
    if (view.pet.form !== view.form && !view.morph) startMorph(view, view.pet, t);
    resize(view, dt);
    const gap = GAP.shy + (GAP.close - GAP.shy) * (view.pet.level / TOP_LEVEL) + Math.max(0, view.follow.girth - 0.28);
    const way = leadWay(view, body, camera);
    if (view.post) view.follow.station(dt, view.post);
    else {
      if (view.follow.update(dt, body, gap, obstaclesFor(view.follow, body, bodies, { altitude: view.altitude, leading: !!way }), way)) view.pop = POP;
      makeWay(view, dt);
    }
    view.model.showOutline(distance);
    animate(view, body, dt, t);
    morph(view, t);
    if (view.morph || view.post || view.swell || view.size !== travelSize(view) || view.downAt !== null || view.follow.speed > 0 || view.altitude > 0 || (view.reaction && t < view.reaction.until)) moving = true;
  }

  function react(id, kind, t) {
    const view = views.get(id);
    if (!view?.shown || !REACTION[kind]) return;
    view.reaction = { kind, from: t, until: t + REACTION[kind] };
    view.refreshAt = 0;
    view.follow.rouse();
    const icon = PET_ICON[kind] ?? '💗';
    view.bubble.show(icon, REACTION[kind], t, { plain: true });
  }

  let now = 0;
  pets.onChange((id, kind) => {
    const view = views.get(id);
    if (view) view.refreshAt = 0;
    if (kind !== 'evolve') react(id, kind, now);
  });

  return {
    root,
    bodies: () => bodies,
    bulky: () => bodies.filter((body) => body.owner && body.radius > BULKY),
    moving: () => moving,
    get clickables() {
      return [...views.values()].filter((view) => view.shown).map((view) => view.model.group);
    },
    ownerAt(object) {
      for (let node = object; node; node = node.parent) for (const view of views.values()) if (view.model.group === node) return view.id;
      return null;
    },
    cheer: (id) => react(id, 'cheer', now),
    enterFrom(id, spot) {
      if (spot) entrances.set(id, spot);
    },
    station(id, post) {
      const view = views.get(id);
      if (view) view.post = post;
    },
    act(id, kind, toward, reach) {
      const view = views.get(id);
      if (view) view.act = startAct(kind, now, toward, reach);
    },
    setHealth(id, health) {
      views.get(id)?.bubble.setHealth(health);
    },
    popHealth(id, text, tone) {
      views.get(id)?.bubble.popHealth(text, tone);
    },
    bodyOf(id) {
      const view = views.get(id);
      if (!view?.shown) return null;
      return { x: view.follow.x, y: view.follow.y + view.altitude, z: view.follow.z, floor: view.follow.y, height: view.model.height, radius: view.radius, speed: view.follow.speed };
    },
    update(dt, t, camera) {
      now = t;
      moving = false;
      bodies = crowd();
      step(self, selfBody(), dt, t, camera);
      for (const member of members()) step(member.id, villagerBody(member), dt, t, camera);
    },
  };
}
