import * as THREE from 'three';
import { PET, HUNTING } from './config.js';
import { createBubble } from './bubble.js';
import { createBlobShadow } from './groundfx.js';
import { WILD_COAT, createPetModel, hasPetModel, petFlies, petHeight } from './petModel.js';
import { petRadius, yieldAside } from './petYield.js';
import { FLIGHT, easeAltitude, flyAmount, landed } from './petFlight.js';
import { STAND, phaseStep, turnOf } from './petPose.js';
import { petWilds } from './petWilds.js';
import { actAt, startAct } from './petActs.js';
import { between, hashText, makeRandom } from './random.js';
import { terrainHeight } from './terrain.js';

const VISIBLE_DISTANCE = 55;
const SEARCHES = 14;
const HOME_RADIUS = 7;
const SPEED = { walk: 1, glide: 2.2, flee: 4.8 };
const TURN = 7;
const STEP_TRIES = [0, 0.6, -0.6, 1.2, -1.2, 2, -2];
const PLAYER_RUN = 2.5;
const EASE = 7;
const LABEL_HEIGHT = 1;
const BUBBLE_ABOVE = 0.38;
const heightBetween = (low, high) => (x, z) => terrainHeight(x, z) > low && terrainHeight(x, z) < high;
const HABITATS = {
  foothill: heightBetween(0.8, 7),
  riverside: (x, z) => z > 56 && z < 66 && Math.abs(x) < 150,
  forest: heightBetween(3, 14),
  highland: heightBetween(14, 32),
};

export function createWildPets({ scene, ground, heightAt }) {
  const root = new THREE.Group();
  scene.add(root);
  let clock = 0;
  let moving = false;

  const wilds = petWilds.slots.map((slot) => ({
    slot,
    species: null,
    key: null,
    x: 0,
    y: 0,
    z: 0,
    facing: 0,
    speed: 0,
    state: 'gone',
    timer: 0,
    home: null,
    target: null,
    holder: null,
    leaving: false,
    rival: null,
    post: null,
    bubble: null,
    act: null,
    pose: { ...STAND },
    phase: 0,
    altitude: 0,
    flies: false,
    model: null,
    shadow: null,
  }));

  function homeFor(key, species) {
    const rand = makeRandom(hashText(`wildPet:${key}`));
    const suits = HABITATS[PET.species[species].habitat];
    for (let i = 0; i < SEARCHES; i++) {
      const spot = ground.pick(rand, suits);
      if (spot) return spot;
    }
    return null;
  }

  function shed(wild) {
    if (!wild.model) return;
    root.remove(wild.model.group, wild.shadow.mesh);
    wild.bubble.setHealth(null);
    wild.model = null;
    wild.shadow = null;
  }

  function settle(wild, key) {
    wild.key = key;
    wild.leaving = false;
    wild.holder = null;
    const species = key && petWilds.speciesOf(wild.slot);
    if (species !== wild.species) shed(wild);
    wild.species = species;
    wild.flies = !!species && petFlies(species);
    wild.altitude = 0;
    const home = species && homeFor(key, species);
    if (!home) {
      wild.state = 'gone';
      return;
    }
    Object.assign(wild, { x: home.x, y: home.y, z: home.z, home, state: 'idle', speed: 0, timer: between(1, 4), target: null, facing: Math.random() * Math.PI * 2 });
  }

  function step(wild, heading, speed, dt) {
    for (const offset of STEP_TRIES) {
      const x = wild.x + Math.sin(heading + offset) * speed * dt;
      const z = wild.z + Math.cos(heading + offset) * speed * dt;
      if (heightAt(x, z) === null) continue;
      wild.x = x;
      wild.z = z;
      wild.facing += turnOf(wild.facing, heading + offset) * Math.min(1, TURN * dt);
      wild.speed = speed;
      return true;
    }
    wild.speed = 0;
    return false;
  }

  function flee(wild, from, seconds) {
    wild.state = 'flee';
    wild.holder = null;
    wild.timer = seconds;
    wild.heading = Math.atan2(wild.x - from.x, wild.z - from.z);
  }

  function wander(wild, dt) {
    if (wild.state !== 'walk') {
      wild.speed = 0;
      wild.timer -= dt;
      if (wild.timer > 0) return;
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.sqrt(Math.random()) * HOME_RADIUS;
      wild.target = { x: wild.home.x + Math.cos(angle) * reach, z: wild.home.z + Math.sin(angle) * reach };
      wild.state = 'walk';
      return;
    }
    const dx = wild.target.x - wild.x;
    const dz = wild.target.z - wild.z;
    if (Math.hypot(dx, dz) < 0.4 || !step(wild, Math.atan2(dx, dz), wild.flies ? SPEED.glide : SPEED.walk, dt)) {
      wild.state = 'idle';
      wild.timer = between(3, 9);
    }
  }

  const held = (wild) => wild.holder && wild.holder.member.task === wild.holder.task;

  function live(wild, player, dt) {
    if (wild.state === 'battle') {
      const dx = wild.post ? wild.post.x - wild.x : 0;
      const dz = wild.post ? wild.post.z - wild.z : 0;
      const gap = Math.hypot(dx, dz);
      if (gap > 0.08 && step(wild, Math.atan2(dx, dz), Math.min(wild.post.speed, gap / Math.max(dt, 1e-3)), dt)) return;
      wild.speed = 0;
      wild.facing += turnOf(wild.facing, Math.atan2(wild.rival.x - wild.x, wild.rival.z - wild.z)) * Math.min(1, TURN * dt);
      return;
    }
    if (wild.state === 'flee') {
      wild.timer -= dt;
      if (!step(wild, wild.heading, SPEED.flee, dt)) wild.timer -= dt * 2;
      if (wild.timer > 0) return;
      if (wild.leaving) {
        petWilds.move(wild.slot);
        return;
      }
      wild.home = { x: wild.x, z: wild.z };
      wild.state = 'idle';
      wild.timer = between(2, 5);
      return;
    }
    if (held(wild)) {
      wild.speed = 0;
      wild.state = 'idle';
      return;
    }
    const gap = Math.hypot(player.x - wild.x, player.z - wild.z);
    if (player.speed > PLAYER_RUN && gap < HUNTING.runNotice) flee(wild, player, between(2, 3));
    else if (gap < HUNTING.watchRange && player.speed > 0.2) {
      wild.state = 'watch';
      wild.timer = 2;
    }
    if (wild.state === 'watch') {
      wild.speed = 0;
      wild.facing += turnOf(wild.facing, Math.atan2(player.x - wild.x, player.z - wild.z)) * Math.min(1, 3 * dt);
      wild.timer -= dt;
      if (wild.timer <= 0) wild.state = 'idle';
      return;
    }
    wander(wild, dt);
  }

  function makeWay(wild, bodies, dt) {
    const moved = yieldAside(wild, bodies, { radius: petRadius(petHeight(wild.species)), floorAt: heightAt, dt, altitude: wild.altitude });
    if (moved > 0) wild.speed = Math.max(wild.speed, moved / Math.max(dt, 1e-3));
  }

  function flightGoal(wild) {
    if (!wild.flies) return 0;
    if (wild.state === 'battle') return FLIGHT.hop;
    if (wild.state === 'flee') return wild.leaving ? FLIGHT.escape : FLIGHT.cruise;
    return wild.speed > 0 ? FLIGHT.cruise : 0;
  }

  function draw(wild, dt, camera) {
    const near = wild.state !== 'gone' && hasPetModel(wild.species) && Math.hypot(wild.x - camera.position.x, wild.z - camera.position.z) < VISIBLE_DISTANCE;
    if (!near) {
      if (wild.model) {
        wild.model.group.visible = false;
        wild.shadow.setVisible(false);
      }
      return;
    }
    if (!wild.model) {
      wild.model = createPetModel(wild.species, WILD_COAT);
      wild.shadow = createBlobShadow(root, 0.24);
      root.add(wild.model.group);
      wild.bubble = createBubble();
      wild.bubble.sprite.position.set(0, wild.model.height + BUBBLE_ABOVE, 0);
      wild.model.group.add(wild.bubble.sprite);
    }
    const floor = heightAt(wild.x, wild.z);
    if (floor !== null) wild.y += (floor - wild.y) * (1 - Math.exp(-12 * dt));
    wild.altitude = easeAltitude(wild.altitude, flightGoal(wild), dt);
    const resting = landed(wild.altitude) && wild.state === 'idle' && wild.timer > 0;
    const goal = { move: Math.min(1, wild.speed / 1.1), run: wild.speed > 2 ? 1 : 0, sit: resting ? 1 : 0, wag: wild.state === 'watch' ? 0.25 : 0 };
    const k = 1 - Math.exp(-EASE * dt);
    for (const name of Object.keys(goal)) wild.pose[name] += (goal[name] - wild.pose[name]) * k;
    wild.phase += phaseStep(wild.speed, dt);
    const { dx, dz, lift, hop, lean, spin, roll } = actAt(wild.act, clock);
    wild.model.setPose({ ...wild.pose, t: clock + wild.slot * 3, phase: wild.phase, hop, fly: flyAmount(wild.altitude) });
    wild.model.showOutline(camera.position.distanceTo(wild.model.group.position));
    wild.model.group.visible = true;
    wild.model.group.position.set(wild.x + dx, wild.y + wild.altitude + lift, wild.z + dz);
    wild.model.group.rotation.set(lean, wild.facing + spin, roll, 'YXZ');
    wild.shadow.setVisible(true);
    wild.shadow.place(wild.x, wild.y, wild.z, wild.altitude);
    if (wild.speed > 0 || wild.altitude > 0 || wild.state === 'battle') moving = true;
  }

  const open = (wild) => wild.state !== 'gone' && wild.state !== 'flee' && wild.state !== 'battle' && !held(wild);

  function nearest(from) {
    let best = null;
    let least = Infinity;
    for (const wild of wilds) {
      if (!open(wild)) continue;
      const gap = Math.hypot(wild.x - from.x, wild.z - from.z);
      if (gap >= least) continue;
      least = gap;
      best = wild;
    }
    return best;
  }

  return {
    root,
    moving: () => moving,
    get clickables() {
      return wilds.filter((wild) => wild.model?.group.visible).map((wild) => wild.model.group);
    },
    wildAt(object) {
      for (let node = object; node; node = node.parent) for (const wild of wilds) if (wild.model?.group === node) return wild;
      return null;
    },
    list: () => wilds.filter((wild) => wild.state !== 'gone'),
    spots: () => wilds.filter((wild) => wild.state !== 'gone').map(({ species, x, z }) => ({ species, x: Math.round(x), y: Math.round(z) })),
    topOf: (wild) => new THREE.Vector3(wild.x, wild.y + LABEL_HEIGHT, wild.z),
    nearest,
    claim(member, task) {
      const wild = nearest(member.position);
      if (wild) wild.holder = { member, task };
      return wild;
    },
    standFor(wild, from, reach = PET.wild.stand) {
      const gap = Math.hypot(from.x - wild.x, from.z - wild.z) || 1;
      const near = Math.min(reach, gap);
      return { x: wild.x + ((from.x - wild.x) / gap) * near, z: wild.z + ((from.z - wild.z) / gap) * near };
    },
    reachable: (wild, from) => wild.state !== 'gone' && wild.state !== 'flee' && wild.state !== 'battle' && Math.hypot(wild.x - from.x, wild.z - from.z) <= PET.wild.reach,
    engage(wild, rival, post = null) {
      wild.state = 'battle';
      wild.rival = rival;
      wild.post = post;
      wild.holder = null;
    },
    act(wild, kind, toward, reach) {
      wild.act = startAct(kind, clock, toward, reach);
    },
    setHealth: (wild, health) => wild.bubble?.setHealth(health),
    popHealth: (wild, text, tone) => wild.bubble?.popHealth(text, tone),
    bodyOf: (wild) => ({ x: wild.x, y: wild.y + wild.altitude, z: wild.z, floor: wild.y, speed: wild.speed, height: petHeight(wild.species), radius: petRadius(petHeight(wild.species)) }),
    calm(wild) {
      if (wild.state === 'battle') Object.assign(wild, { state: 'idle', timer: between(1, 3) });
    },
    vanish(wild) {
      wild.state = 'gone';
      wild.key = petWilds.keyOf(wild.slot);
    },
    scare(wild, from) {
      flee(wild, from, between(2.6, 3.4));
      wild.leaving = true;
    },
    update(dt, player, camera, bodies) {
      clock += dt;
      moving = false;
      for (const wild of wilds) {
        const key = petWilds.keyOf(wild.slot);
        if (key !== wild.key && wild.state !== 'battle') settle(wild, key);
        if (wild.state !== 'gone') {
          live(wild, player, dt);
          if (wild.state !== 'battle') makeWay(wild, bodies, dt);
        }
        draw(wild, dt, camera);
      }
    },
  };
}
