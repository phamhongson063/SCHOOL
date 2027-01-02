import { clamp } from './math.js';
import { turnOf } from './petPose.js';
import { steerPast } from './petSteer.js';

const STEP = 0.3;
const TRAIL = 80;
const LOST = 14;
const LOST_HEIGHT = 2.5;
const REACHED = 0.28;
const SLACK = 0.7;
const SPEED = { least: 0.9, most: 4.4, stroll: 1.2, pull: 1.3 };
const TURN = 9;
const SETTLE_AFTER = 0.9;
const SIT_AFTER = 2.2;
const SLEEP_AFTER = { idle: 30, settled: 9 };
const DODGE = { step: 0.6, skip: 0.7, patience: 1, progress: 0.35, squeeze: 1.2 };
const LEAD = { ahead: 0.9, beside: 0.5, slack: 0.5, drift: 1.6, near: 0.3, pull: 1.6, least: 0.6, most: 4.8, aim: 3, probe: 0.5, settle: 0.5 };
const LEAD_SPOTS = [[1, -1], [1, 1], [1, -0.4], [1, 0.4], [1, 0], [0.6, 0]];
const STATION = { near: 0.08, speed: 3.6 };
const SPOT = { reach: 0.85, near: 0.3, step: 0.6, angles: [Math.PI / 2, -Math.PI / 2, 2.3, -2.3, Math.PI] };

export class PetFollow {
  constructor({ floorAt, clearAt }) {
    this.floorAt = floorAt;
    this.clearAt = clearAt;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.facing = 0;
    this.speed = 0;
    this.trail = [];
    this.chasing = false;
    this.idle = 0;
    this.spot = null;
    this.placed = false;
    this.girth = 0;
    this.bodies = [];
    this.side = 0;
    this.pace = null;
    this.squeezing = 0;
    this.pick = 0;
    this.better = 0;
    this.aim = null;
  }

  get sitting() {
    return !this.chasing && this.speed === 0 && this.idle > SIT_AFTER;
  }

  sleeping(settled) {
    return this.sitting && this.idle > (settled ? SLEEP_AFTER.settled : SLEEP_AFTER.idle);
  }

  stepAside(distance, dt) {
    this.speed = Math.max(this.speed, distance / Math.max(dt, 1e-3));
    this.idle = 0;
    this.spot = null;
  }

  rouse() {
    this.idle = Math.min(this.idle, SIT_AFTER);
  }

  spotBeside(owner) {
    let best = null;
    const reach = Math.max(SPOT.reach, this.girth + 0.45);
    for (const angle of SPOT.angles) {
      const x = owner.x + Math.sin(owner.facing + angle) * reach;
      const z = owner.z + Math.cos(owner.facing + angle) * reach;
      const floor = this.floorAt(x, z);
      if (floor === null || Math.abs(floor - owner.y) > SPOT.step || !this.clearAt(x, z)) continue;
      const gap = Math.hypot(x - this.x, z - this.z);
      if (!best || gap < best.gap) best = { x, z, gap };
    }
    return best;
  }

  enter({ x, y, z, facing }) {
    Object.assign(this, { x, y, z, facing, speed: 0, trail: [], chasing: false, placed: true });
  }

  place(owner, view = null) {
    this.y = owner.y;
    this.aim = view && { ...view };
    this.pick = 0;
    const front = view && LEAD_SPOTS.map((_, index) => this.leadSpot(owner, index)).find(Boolean);
    const spot = front || (this.spotBeside(owner) ?? owner);
    this.x = spot.x;
    this.z = spot.z;
    this.y = this.floorAt(spot.x, spot.z) ?? owner.y;
    this.facing = owner.facing;
    this.speed = 0;
    this.trail = [];
    this.chasing = false;
    this.idle = 0;
    this.spot = null;
    this.placed = true;
  }

  mark(owner) {
    const last = this.trail.at(-1);
    if (last && Math.hypot(owner.x - last.x, owner.z - last.z) < STEP) return;
    this.trail.push({ x: owner.x, z: owner.z });
    if (this.trail.length > TRAIL) this.trail.shift();
  }

  skipAhead() {
    const reach = this.side ? REACHED + DODGE.skip + this.girth : REACHED;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      if (Math.hypot(this.trail[i].x - this.x, this.trail[i].z - this.z) >= reach) continue;
      this.trail.splice(0, i + 1);
      break;
    }
    while (this.trail.length && this.bodies.some((body) => Math.hypot(body.x - this.trail[0].x, body.z - this.trail[0].z) < this.girth + body.radius)) this.trail.shift();
  }

  headingTo(dx, dz, gap, speed, dt) {
    const ahead = { x: dx / gap, z: dz / gap };
    this.squeezing = Math.max(0, this.squeezing - dt);
    if (this.squeezing > 0 || !this.bodies.length) {
      this.side = 0;
      return ahead;
    }
    const free = (x, z) => this.open(x, z);
    const way = steerPast(this, ahead, { gap, speed, bodies: this.bodies, radius: this.girth, side: this.side, free });
    this.side = way?.side ?? this.side;
    if (way && !way.side) this.pace = null;
    else if (this.jammed(speed, dt)) this.squeezing = DODGE.squeeze;
    return way?.heading ?? null;
  }

  jammed(speed, dt) {
    this.pace ??= { x: this.x, z: this.z, left: DODGE.patience };
    this.pace.left -= dt;
    if (this.pace.left > 0) return false;
    const covered = Math.hypot(this.x - this.pace.x, this.z - this.pace.z);
    this.pace = null;
    return covered < speed * DODGE.patience * DODGE.progress;
  }

  walkTo(point, speed, dt) {
    const dx = point.x - this.x;
    const dz = point.z - this.z;
    const gap = Math.hypot(dx, dz);
    const step = Math.min(gap, speed * dt);
    const way = gap > 1e-4 ? this.headingTo(dx, dz, gap, speed, dt) : null;
    if (way) {
      this.x += way.x * step;
      this.z += way.z * step;
      this.turn(Math.atan2(way.x, way.z), dt);
    }
    this.speed = way ? speed : 0;
  }

  turn(angle, dt) {
    this.facing += turnOf(this.facing, angle) * (1 - Math.exp(-TURN * dt));
  }

  open(x, z) {
    const floor = this.floorAt(x, z);
    return floor !== null && Math.abs(floor - this.y) <= DODGE.step;
  }

  openLine(from, to) {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / LEAD.probe);
    for (let i = 1; i <= steps; i++) if (!this.open(from.x + ((to.x - from.x) * i) / steps, from.z + ((to.z - from.z) * i) / steps)) return false;
    return true;
  }

  leadSpot(owner, index) {
    const [far, wide] = LEAD_SPOTS[index];
    const ahead = (LEAD.ahead + this.girth) * far;
    const beside = (LEAD.beside + this.girth) * wide;
    const spot = { x: owner.x + this.aim.x * ahead - this.aim.z * beside, z: owner.z + this.aim.z * ahead + this.aim.x * beside };
    return this.openLine(owner, spot) ? spot : null;
  }

  pickLead(owner, dt) {
    const reachable = (index) => {
      const spot = this.leadSpot(owner, index);
      return spot && this.openLine(this, spot) ? spot : null;
    };
    const now = reachable(this.pick);
    for (let index = 0; index < LEAD_SPOTS.length; index++) {
      if (index === this.pick) break;
      const spot = reachable(index);
      if (!spot) continue;
      this.better += dt;
      if (now && this.better < LEAD.settle) return now;
      this.better = 0;
      this.pick = index;
      return spot;
    }
    this.better = 0;
    if (now) return now;
    for (let index = this.pick + 1; index < LEAD_SPOTS.length; index++) {
      const spot = reachable(index);
      if (!spot) continue;
      this.pick = index;
      return spot;
    }
    return null;
  }

  takeAim(view, moving, dt) {
    if (!this.aim) this.aim = { ...view };
    if (!moving) return;
    const k = 1 - Math.exp(-LEAD.aim * dt);
    const x = this.aim.x + (view.x - this.aim.x) * k;
    const z = this.aim.z + (view.z - this.aim.z) * k;
    const size = Math.hypot(x, z);
    this.aim = size > 0.05 ? { x: x / size, z: z / size } : { ...view };
  }

  lead(dt, owner, view) {
    const moving = (owner.speed ?? 0) > 0.2;
    this.takeAim(view, moving, dt);
    const spot = this.pickLead(owner, dt);
    if (!spot) return false;
    this.trail = [];
    const gap = Math.hypot(spot.x - this.x, spot.z - this.z);
    if (!this.chasing && gap > (moving ? LEAD.slack : LEAD.drift)) this.chasing = true;
    if (this.chasing && !moving && gap < LEAD.near) this.chasing = false;
    if (this.chasing) {
      this.idle = 0;
      this.spot = null;
      this.walkTo(spot, clamp((owner.speed ?? 0) + gap * LEAD.pull, LEAD.least, LEAD.most), dt);
      return true;
    }
    this.idle += dt;
    this.speed = 0;
    this.turn(Math.atan2(owner.x - this.x, owner.z - this.z), dt * 0.4);
    return true;
  }

  update(dt, owner, gap, bodies = [], view = null) {
    this.bodies = bodies;
    const away = Math.hypot(owner.x - this.x, owner.z - this.z);
    if (!this.placed || away > LOST || Math.abs(owner.y - this.y) > LOST_HEIGHT) {
      this.place(owner, view);
      return true;
    }
    this.mark(owner);
    if (view && this.lead(dt, owner, view)) {
      this.settle(dt, owner);
      return false;
    }
    if (!this.chasing && away > gap + SLACK) this.chasing = true;
    if (this.chasing) this.chase(dt, owner, gap, away);
    else this.linger(dt, owner);
    this.settle(dt, owner);
    return false;
  }

  settle(dt, owner) {
    const floor = this.floorAt(this.x, this.z) ?? owner.y;
    this.y += (floor - this.y) * (1 - Math.exp(-14 * dt));
  }

  station(dt, post) {
    this.bodies = [];
    this.placed = true;
    this.chasing = false;
    this.idle = 0;
    this.spot = null;
    this.trail = [];
    const gap = Math.hypot(post.x - this.x, post.z - this.z);
    if (gap > STATION.near) this.walkTo(post, Math.min(post.speed ?? STATION.speed, gap / Math.max(dt, 1e-3)), dt);
    else {
      this.speed = 0;
      this.turn(Math.atan2(post.face.x - this.x, post.face.z - this.z), dt);
    }
    const raised = post.rise?.find(([reach]) => gap < reach)?.[1];
    const floor = raised ?? this.floorAt(this.x, this.z) ?? this.y;
    this.y += (floor - this.y) * (1 - Math.exp(-14 * dt));
  }

  chase(dt, owner, gap, away) {
    this.idle = 0;
    this.spot = null;
    if (away <= gap) {
      this.chasing = false;
      this.speed = 0;
      return;
    }
    this.skipAhead();
    this.walkTo(this.trail[0] ?? owner, clamp((owner.speed ?? 0) + (away - gap) * SPEED.pull, SPEED.least, SPEED.most), dt);
  }

  linger(dt, owner) {
    this.idle += dt;
    this.speed = 0;
    if (owner.speed > 0.2) {
      this.idle = Math.min(this.idle, SETTLE_AFTER / 2);
      this.spot = null;
      return;
    }
    if (this.idle < SETTLE_AFTER) return;
    this.spot ??= this.spotBeside(owner) ?? { x: this.x, z: this.z };
    if (this.idle < SIT_AFTER * 2 && Math.hypot(this.spot.x - this.x, this.spot.z - this.z) > SPOT.near) {
      this.walkTo(this.spot, SPEED.stroll, dt);
      this.idle = SETTLE_AFTER;
      this.strolled = (this.strolled ?? 0) + dt;
      if (this.strolled > 3) this.spot = { x: this.x, z: this.z };
      return;
    }
    this.strolled = 0;
    this.trail = [];
    this.turn(Math.atan2(owner.x - this.x, owner.z - this.z), dt * 0.4);
  }
}
