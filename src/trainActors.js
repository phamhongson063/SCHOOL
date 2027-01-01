import { createBlobShadow } from './groundfx.js';
import { actAt, startAct } from './petActs.js';
import { createPetModel, petFlies, petHeight } from './petModel.js';
import { STAND } from './petPose.js';
import { petRadius } from './petYield.js';
import { createTrainMob } from './trainMobModel.js';

const BORN = 0.45;
const GONE = 0.7;
const EASE = 7;
const BLINK = { every: 3.4, span: 0.13 };

class Actor {
  constructor(root, { group, height, radius, hover = 0 }, at, facing) {
    Object.assign(this, { root, group, height, radius, hover, at, facing, action: null, clock: 0, bornAt: 0, goneAt: Infinity, seed: Math.random() * 9 });
    this.shadow = createBlobShadow(root, radius * 1.15);
    this.spot = { x: at.x, y: at.y, z: at.z };
    root.add(group);
  }

  act(kind, toward, reach) {
    this.action = startAct(kind, this.clock, toward, reach);
  }

  vanish() {
    this.goneAt = this.clock;
  }

  get body() {
    return { x: this.spot.x, y: this.spot.y + this.hover, z: this.spot.z, floor: this.at.y, height: this.height - this.hover, radius: this.radius };
  }

  get size() {
    const born = Math.min(1, (this.clock - this.bornAt) / BORN);
    const gone = Math.min(1, Math.max(0, (this.clock - this.goneAt) / GONE));
    return Math.max(0.001, born * (2 - born) * (1 - gone ** 2));
  }

  update(dt, t) {
    this.clock += dt;
    const move = actAt(this.action, this.clock);
    this.spot = { x: this.at.x + move.dx, y: this.at.y + move.lift, z: this.at.z + move.dz };
    this.group.position.set(this.spot.x, this.spot.y, this.spot.z);
    this.shadow.place(this.spot.x, this.at.y + 0.02, this.spot.z, move.lift + this.hover * 0.5);
    this.pose(move, dt, t);
  }

  remove() {
    this.root.remove(this.group, this.shadow.mesh);
    this.shadow.mesh.geometry.dispose();
    this.shadow.mesh.material.dispose();
  }
}

export class PetActor extends Actor {
  constructor(root, pet, at, facing) {
    const model = createPetModel(pet.species, pet.coat, pet.form);
    const height = petHeight(pet.species, pet.form);
    super(root, { group: model.group, height, radius: petRadius(height) }, at, facing);
    this.model = model;
    this.flies = petFlies(pet.species);
    this.state = { ...STAND };
    this.glad = false;
    this.down = false;
  }

  pose(move, dt, t) {
    const k = 1 - Math.exp(-EASE * dt);
    const goal = { sleep: this.down ? 1 : 0, wag: this.glad ? 1 : 0.25, sad: 0, sit: 0 };
    for (const key of Object.keys(goal)) this.state[key] += (goal[key] - this.state[key]) * k;
    const age = t + this.seed;
    const joy = this.glad ? Math.abs(Math.sin(t * 7)) : 0;
    this.model.setPose({ ...this.state, sleep: Math.max(this.state.sleep, move.sleep), t: age, phase: 0, hop: Math.max(move.hop, joy), blink: age % BLINK.every < BLINK.span ? 1 : 0, fly: this.flies && move.lift > 0.1 ? 1 : 0 });
    this.group.position.y += joy * 0.16;
    this.group.rotation.set(move.lean, this.facing + move.spin, move.roll, 'YXZ');
    this.group.scale.setScalar(this.size);
  }
}

export class MobActor extends Actor {
  constructor(root, { kind, lv, boss = false }, at, facing) {
    const mob = createTrainMob(kind);
    super(root, { group: mob.group, height: mob.height * (boss ? 1.5 : 1), radius: boss ? 0.95 : 0.5, hover: mob.hover }, at, facing);
    this.mob = mob;
    this.big = boss ? 1.5 : 1.05 + Math.min(10, lv) * 0.015;
    this.gone = false;
    this.charged = false;
  }

  pose(move, dt, t) {
    const gone = Number.isFinite(this.goneAt) ? Math.min(1, (this.clock - this.goneAt) / GONE) : 0;
    const shiver = this.charged ? Math.sin(t * 46) * 0.035 : 0;
    this.mob.pose({ t, alert: 1, hop: Math.max(move.hop, this.charged ? 0.35 : 0), squash: 1 - (this.charged ? 0.1 + Math.sin(t * 9) * 0.04 : 0), size: this.big * this.size });
    this.group.position.x += shiver;
    this.group.rotation.set(move.lean, this.facing + move.spin + gone * 8, move.roll, 'YXZ');
  }
}
