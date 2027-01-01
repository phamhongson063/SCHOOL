import { clamp } from './math.js';
import { turnOf } from './petPose.js';
import { between } from './random.js';

const TAU = Math.PI * 2;
export const BODY = { length: 15, steps: 64 };
const TRAIL = { gap: 0.15, keep: 130 };
const BEND = { radius: 1.35, slowest: 2.4, smooth: 4 };
const DRAGON = { cruise: 6, turn: 2.6, orbit: { x: 7, z: 4.6, y: 4.9, wave: 1.1 }, low: 1, entry: { x: -34, y: 15, z: -7 }, exit: { x: -46, y: 30, z: 6 } };
const DRAGON_ACTS = {
  breath: { aim: { y: 4.2, near: 5, far: 11, cos: 0.72 }, speed: 11, fire: 2.5, hold: 1.5, look: true },
  storm: { at: { x: 1.5, y: 7.6, z: 0 }, speed: 8, fire: 1, end: 2.4 },
  twist: { at: { x: -2, y: 5.6, z: 0 }, speed: 8, fire: 0.9, end: 2.6 },
  dive: { speed: 16, turn: 9, fire: 1.9, end: 3.2, reach: 1.5 },
};
const BEAR = { pace: 1.7, run: 8.2, flee: 7.5, turn: 6, room: { x0: -2.5, x1: 6.2, z: 1.7 }, reach: 2.3, entry: -22, exit: -34 };
const BEAR_ACTS = {
  charge: { fire: 1.35, end: 2.5, strikeAt: 0.8 },
  slam: { fire: 0.95, end: 2.1, strikeAt: 0.4 },
  roar: { fire: 0.55, end: 1.9, strikeAt: 0.1, rear: true },
  rockfall: { fire: 0.85, end: 2, strikeAt: 0.3 },
};
const STRIKE_SPAN = 1.1;

const apart = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const length = (v) => Math.hypot(v.x, v.y, v.z) || 1;

export class DragonMoves {
  constructor(center) {
    this.center = center;
    this.head = this.near(DRAGON.entry);
    this.dir = { x: 0.9, y: -0.25, z: 0.3 };
    this.speed = DRAGON.cruise * 1.6;
    this.trail = [];
    for (let i = 0; i <= TRAIL.keep; i++) this.trail.push({ x: this.head.x - this.dir.x * i * TRAIL.gap, y: this.head.y - this.dir.y * i * TRAIL.gap, z: this.head.z - this.dir.z * i * TRAIL.gap });
    this.clock = 0;
    this.plan = null;
    this.ending = null;
    this.look = null;
    this.gape = 0;
    this.fall = 0;
    this.spine = Array.from({ length: BODY.steps + 1 }, () => ({ x: 0, y: 0, z: 0 }));
    this.bend();
  }

  near({ x, y, z }) {
    return { x: this.center.x + x, y: this.center.y + y, z: this.center.z + z };
  }

  get body() {
    return this.head;
  }

  act(kind, target, onFire) {
    this.plan = { ...DRAGON_ACTS[kind], kind, target, onFire, age: 0, fired: false };
  }

  end(won) {
    this.plan = null;
    this.look = null;
    this.ending = won ? 'fall' : 'leave';
  }

  cruiseGoal() {
    const { x, y, z, wave } = DRAGON.orbit;
    const angle = Math.atan2((this.head.z - this.center.z) / z, (this.head.x - this.center.x - 1.5) / x) + 0.75;
    return this.near({ x: 1.5 + Math.cos(angle) * x, y: y + Math.sin(this.clock * 0.8) * wave, z: Math.sin(angle) * z });
  }

  goal() {
    if (this.ending === 'fall') return { at: { x: this.center.x + 1, y: this.center.y + 0.9, z: this.center.z }, speed: 7, turn: 5 };
    if (this.ending === 'leave') return { at: this.near(DRAGON.exit), speed: 13, turn: 3 };
    const { plan } = this;
    if (!plan) return { at: this.cruiseGoal(), speed: DRAGON.cruise, turn: DRAGON.turn };
    if (plan.aim) {
      if (plan.fired) return { at: { ...plan.target, y: plan.target.y + plan.aim.y }, speed: 1.6, turn: 3 };
      const gap = Math.hypot(plan.target.x - this.head.x, plan.target.z - this.head.z);
      if (gap < plan.aim.near) return { at: this.near({ x: -7, y: 6, z: this.dir.z * 3 }), speed: plan.speed, turn: 4 };
      return { at: { ...plan.target, y: this.center.y + plan.aim.y }, speed: plan.speed, turn: 7 };
    }
    if (plan.kind !== 'dive') return { at: this.near(plan.at), speed: plan.speed, turn: 4.5, hover: true };
    if (plan.age < 0.35) return { at: { x: this.head.x, y: this.center.y + 7, z: this.head.z }, speed: 7, turn: 3 };
    if (!plan.fired) return { at: { x: plan.target.x, y: plan.target.y + 0.5, z: plan.target.z }, speed: plan.speed, turn: plan.turn };
    return { at: this.near({ x: 5, y: 8, z: -2 }), speed: 11, turn: 5 };
  }

  update(dt) {
    this.clock += dt;
    const { plan } = this;
    const { at, speed, turn, hover = false } = this.goal();
    const want = { x: at.x - this.head.x, y: at.y - this.head.y, z: at.z - this.head.z };
    const gap = length(want);
    const pace = hover || this.ending === 'fall' ? Math.max(this.ending ? 0.5 : BEND.slowest, Math.min(speed, gap * 2.6)) : speed;
    this.speed += (pace - this.speed) * (1 - Math.exp(-(plan?.kind === 'dive' ? 9 : 4) * dt));
    if (gap > 0.3) {
      this.steer(want, gap, 1 - Math.exp(-turn * dt), (this.speed / BEND.radius) * dt);
    }
    for (const axis of ['x', 'y', 'z']) this.head[axis] += this.dir[axis] * this.speed * dt;
    this.head.y = Math.max(this.center.y + DRAGON.low * (this.ending === 'fall' ? 0.7 : 1), this.head.y);
    const last = this.trail[0];
    if (length({ x: this.head.x - last.x, y: this.head.y - last.y, z: this.head.z - last.z }) > TRAIL.gap) {
      this.trail.unshift({ ...this.head });
      this.trail.length = Math.min(this.trail.length, TRAIL.keep);
    }
    this.look = plan?.look ? plan.target : null;
    const roaring = plan && (plan.fired || plan.age > plan.fire - 0.35) ? 1 : 0;
    this.gape += (roaring - this.gape) * (1 - Math.exp(-10 * dt));
    if (this.ending === 'fall') this.fall = Math.min(1, this.fall + dt * 0.7);
    this.bend();
    if (!plan) return;
    plan.age += dt;
    const touched = plan.reach && plan.age > 0.35 && length({ x: this.head.x - plan.target.x, y: this.head.y - plan.target.y, z: this.head.z - plan.target.z }) < plan.reach;
    const aimed = plan.aim && plan.age > 0.4 && this.aligned(plan);
    if (!plan.fired && (touched || aimed || plan.age >= plan.fire)) {
      plan.fired = true;
      if (plan.hold) plan.end = plan.age + plan.hold;
      plan.onFire?.(!plan.aim || !!aimed);
    }
    if (plan.age >= plan.end) this.plan = null;
  }

  aligned({ aim, target }) {
    const gap = Math.hypot(target.x - this.head.x, target.z - this.head.z) || 1;
    return gap >= aim.near && gap <= aim.far && (this.dir.x * (target.x - this.head.x) + this.dir.z * (target.z - this.head.z)) / gap > aim.cos;
  }

  steer(want, gap, eager, most) {
    const { dir } = this;
    const cos = clamp((dir.x * want.x + dir.y * want.y + dir.z * want.z) / gap, -1, 1);
    const angle = Math.acos(cos);
    if (angle < 1e-4) return;
    const across = { x: want.x / gap - dir.x * cos, y: want.y / gap - dir.y * cos, z: want.z / gap - dir.z * cos };
    let size = Math.hypot(across.x, across.y, across.z);
    if (size < 1e-3) {
      Object.assign(across, { x: -dir.z, y: 0.2, z: dir.x });
      size = length(across);
    }
    const step = Math.min(angle * eager, most);
    for (const axis of ['x', 'y', 'z']) dir[axis] = dir[axis] * Math.cos(step) + (across[axis] / size) * Math.sin(step);
    const long = length(dir);
    for (const axis of ['x', 'y', 'z']) dir[axis] /= long;
  }

  bend() {
    const step = BODY.length / BODY.steps;
    const calm = clamp(1.15 - this.speed / 14, 0.25, 1);
    let index = 0;
    let from = this.head;
    let to = this.trail[0];
    let span = apart(from, to);
    let covered = 0;
    for (let i = 0; i <= BODY.steps; i++) {
      const s = i * step;
      while (covered + span < s && index < this.trail.length - 1) {
        covered += span;
        from = this.trail[index];
        index += 1;
        to = this.trail[index];
        span = apart(from, to);
      }
      const k = span > 1e-6 ? (s - covered) / span : 0;
      const tx = (to.x - from.x) / (span || 1);
      const tz = (to.z - from.z) / (span || 1);
      const sway = Math.sin(s * 0.75 - this.clock * 3.2) * 0.75 * Math.min(1, s / 3) * calm;
      const lift = Math.sin(s * 0.6 - this.clock * 2.5 + 0.8) * 0.5 * Math.min(1, s / 3) * calm;
      const point = this.spine[i];
      point.x = from.x + (to.x - from.x) * k + tz * sway;
      point.y = Math.max(this.center.y + 0.6, from.y + (to.y - from.y) * k + lift);
      point.z = from.z + (to.z - from.z) * k - tx * sway;
    }
    for (let pass = 0; pass < BEND.smooth; pass++) {
      for (let i = 1; i < BODY.steps; i++) {
        const [before, here, after] = [this.spine[i - 1], this.spine[i], this.spine[i + 1]];
        for (const axis of ['x', 'y', 'z']) here[axis] = here[axis] * 0.5 + (before[axis] + after[axis]) * 0.25;
      }
    }
  }
}

export class BearMoves {
  constructor(center) {
    this.center = center;
    this.body = { x: center.x + BEAR.entry, y: center.y, z: center.z };
    this.facing = Math.PI / 2;
    this.speed = 0;
    this.stride = 0;
    this.attack = 0;
    this.fall = 0;
    this.goal = { x: center.x, z: center.z };
    this.pauseFor = 0;
    this.arriving = true;
    this.plan = null;
    this.ending = null;
    this.watch = null;
  }

  act(kind, target, onFire) {
    this.plan = { ...BEAR_ACTS[kind], kind, target, onFire, age: 0, fired: false };
    this.arriving = false;
  }

  end(won) {
    this.plan = null;
    this.ending = won ? 'fall' : 'leave';
    this.attack = 0;
  }

  inside(x, z) {
    const { x0, x1, z: wide } = BEAR.room;
    return { x: clamp(x, this.center.x + x0, this.center.x + x1), z: clamp(z, this.center.z - wide, this.center.z + wide) };
  }

  walk(goal, speed, dt) {
    const dx = goal.x - this.body.x;
    const dz = goal.z - this.body.z;
    const gap = Math.hypot(dx, dz);
    if (gap < 0.12) {
      this.speed = 0;
      return true;
    }
    const pace = Math.min(speed, gap / Math.max(dt, 1e-3));
    this.body.x += (dx / gap) * pace * dt;
    this.body.z += (dz / gap) * pace * dt;
    this.speed = pace;
    this.turn(Math.atan2(dx, dz), dt);
    return false;
  }

  turn(angle, dt) {
    this.facing += turnOf(this.facing, angle) * (1 - Math.exp(-BEAR.turn * dt));
  }

  face(target, dt) {
    this.turn(Math.atan2(target.x - this.body.x, target.z - this.body.z), dt);
  }

  update(dt) {
    this.attack = 0;
    if (this.ending === 'fall') {
      this.fall = Math.min(1, this.fall + dt * 0.8);
      this.speed = 0;
    } else if (this.ending === 'leave') this.walk({ x: this.center.x + BEAR.exit, z: this.center.z }, BEAR.flee, dt);
    else if (this.plan) this.perform(dt);
    else if (this.arriving) this.arriving = !this.walk(this.goal, BEAR.run, dt);
    else this.prowl(dt);
    this.stride += (this.speed * dt * TAU) / (this.speed > 4 ? 3.4 : 2.1);
  }

  prowl(dt) {
    if (this.pauseFor > 0) {
      this.pauseFor -= dt;
      this.speed = 0;
      if (this.watch) this.face(this.watch, dt);
      return;
    }
    if (!this.walk(this.goal, BEAR.pace, dt)) return;
    this.pauseFor = between(0.4, 1.3);
    this.goal = this.inside(this.center.x + between(-2, 3.5), this.center.z + between(-1.6, 1.6));
  }

  perform(dt) {
    const { plan } = this;
    plan.age += dt;
    const { target } = plan;
    if (plan.kind === 'charge' && plan.age < plan.strikeAt) {
      const gap = Math.hypot(target.x - this.body.x, target.z - this.body.z) || 1;
      const near = Math.max(0, gap - BEAR.reach) / gap;
      const stop = this.inside(this.body.x + (target.x - this.body.x) * near, this.body.z + (target.z - this.body.z) * near);
      if (this.walk(stop, BEAR.run, dt)) this.face(target, dt);
    } else {
      this.speed = 0;
      if (!plan.fired) this.face(target, dt);
    }
    this.attack = clamp((plan.age - plan.strikeAt) / STRIKE_SPAN, 0, 1);
    if (plan.rear) this.attack = Math.min(this.attack, plan.age < plan.end - 0.35 ? 0.44 : 1);
    if (!plan.fired && plan.age >= plan.fire) {
      plan.fired = true;
      plan.onFire?.();
    }
    if (plan.age >= plan.end) this.plan = null;
  }
}

export const BOSS_MOVES = { dragon: DragonMoves, bear: BearMoves };
export const BOSS_ACTS = {
  dragon: { many: ['breath', 'storm', 'twist'], one: ['dive', 'breath', 'dive'] },
  bear: { many: ['slam', 'roar', 'rockfall'], one: ['charge', 'charge', 'slam'] },
};
