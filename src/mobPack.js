import { turnOf } from './petPose.js';
import { between } from './random.js';

const RUN = 3.1;
const KEEP = 1.5;
const TURN = 9;
const BIRTH = 0.5;
const DEATH = 0.55;
const HURT = 0.35;
const LUNGE = { seconds: 0.5, hitAt: 0.5 };
const HOP = { height: 0.34, beat: 7.5 };
const FLEE = { speed: 7, seconds: 2.4 };
const wave = (k) => Math.sin(Math.PI * Math.min(1, Math.max(0, k)));

export class MobPack {
  constructor(center, clearAt = () => true) {
    this.center = center;
    this.clearAt = clearAt;
    this.mobs = new Map();
  }

  spawn({ no, hp, max }, from, now) {
    const angle = between(0, Math.PI * 2);
    let spot = { x: from.x + Math.cos(angle) * 2, z: from.z + Math.sin(angle) * 1.6 };
    if (!this.clearAt(spot.x, spot.z)) spot = { x: this.center.x, z: this.center.z };
    this.mobs.set(no, { no, hp, max, ...spot, facing: Math.PI / 2, speed: 0, beat: between(0, 6), born: now, hurtAt: -Infinity, push: null, lunge: null, dying: null, fleeing: null, orbit: between(-1, 1) < 0 ? -1 : 1, turnAt: now + between(1, 3) });
    return spot;
  }

  spotOf(no) {
    const mob = this.mobs.get(no);
    return mob && !mob.dying ? { x: mob.x, z: mob.z } : null;
  }

  nearest(from) {
    let best = null;
    for (const mob of this.mobs.values()) {
      if (mob.dying || mob.fleeing) continue;
      const gap = Math.hypot(mob.x - from.x, mob.z - from.z);
      if (!best || gap < best.gap) best = { no: mob.no, gap };
    }
    return best?.no ?? null;
  }

  hit(no, hp, from, now) {
    const mob = this.mobs.get(no);
    if (!mob || mob.dying) return false;
    mob.hp = Math.min(mob.hp, hp);
    mob.hurtAt = now;
    const gap = Math.hypot(mob.x - from.x, mob.z - from.z) || 1;
    mob.push = { x: ((mob.x - from.x) / gap) * 5, z: ((mob.z - from.z) / gap) * 5 };
    if (mob.hp <= 0) mob.dying = now;
    return true;
  }

  lunge(no, target, now) {
    const mob = this.mobs.get(no);
    if (mob && !mob.dying) mob.lunge = { target, from: now };
  }

  scatter(now) {
    for (const mob of this.mobs.values()) {
      const angle = Math.atan2(mob.z - this.center.z, mob.x - this.center.x) + between(-0.5, 0.5);
      mob.fleeing = { x: Math.cos(angle), z: Math.sin(angle), until: now + FLEE.seconds };
    }
  }

  collapse(now) {
    for (const mob of this.mobs.values()) mob.dying ??= now + between(0, 0.5);
  }

  move(mob, dx, dz, dt) {
    const x = mob.x + dx * dt;
    const z = mob.z + dz * dt;
    if (!this.clearAt(x, z)) return;
    mob.x = x;
    mob.z = z;
  }

  face(mob, angle, dt) {
    mob.facing += turnOf(mob.facing, angle) * (1 - Math.exp(-TURN * dt));
  }

  chase(mob, prey, now, dt) {
    if (now > mob.turnAt) {
      mob.orbit = -mob.orbit;
      mob.turnAt = now + between(0.9, 2.6);
    }
    const dx = prey.x - mob.x;
    const dz = prey.z - mob.z;
    const gap = Math.hypot(dx, dz) || 1;
    const eager = mob.lunge ? 2.4 : Math.max(-0.6, Math.min(1, gap - KEEP));
    const side = mob.lunge ? 0 : mob.orbit * 0.75;
    const vx = (dx / gap) * eager - (dz / gap) * side;
    const vz = (dz / gap) * eager + (dx / gap) * side;
    let [ax, az] = [0, 0];
    for (const other of this.mobs.values()) {
      const room = Math.hypot(mob.x - other.x, mob.z - other.z);
      if (other === mob || room > 0.9 || room < 1e-3) continue;
      ax += ((mob.x - other.x) / room) * (0.9 - room) * 2;
      az += ((mob.z - other.z) / room) * (0.9 - room) * 2;
    }
    mob.speed = Math.hypot(vx, vz) * RUN;
    this.move(mob, (vx + ax) * RUN, (vz + az) * RUN, dt);
    this.face(mob, Math.atan2(dx, dz), dt);
  }

  update(dt, now, preyOf) {
    for (const mob of [...this.mobs.values()]) {
      if (mob.dying !== null && now > mob.dying + DEATH) {
        this.mobs.delete(mob.no);
        continue;
      }
      if (mob.push) {
        this.move(mob, mob.push.x, mob.push.z, dt);
        mob.push.x *= Math.exp(-8 * dt);
        mob.push.z *= Math.exp(-8 * dt);
        if (Math.hypot(mob.push.x, mob.push.z) < 0.2) mob.push = null;
      }
      if (mob.dying !== null) continue;
      if (mob.fleeing) {
        if (now > mob.fleeing.until) {
          this.mobs.delete(mob.no);
          continue;
        }
        mob.speed = FLEE.speed;
        mob.x += mob.fleeing.x * FLEE.speed * dt;
        mob.z += mob.fleeing.z * FLEE.speed * dt;
        this.face(mob, Math.atan2(mob.fleeing.x, mob.fleeing.z), dt);
      } else {
        if (mob.lunge && now > mob.lunge.from + LUNGE.seconds) mob.lunge = null;
        const prey = mob.lunge?.target ?? preyOf(mob);
        if (prey) this.chase(mob, prey, now, dt);
        else mob.speed = 0;
      }
      mob.beat += dt * HOP.beat * (0.7 + mob.speed * 0.12);
    }
  }

  poses(now, floorAt) {
    return [...this.mobs.values()].map((mob) => {
      const grown = Math.min(1, (now - mob.born) / BIRTH);
      const gone = mob.dying === null ? 0 : Math.min(1, Math.max(0, (now - mob.dying) / DEATH));
      const hurt = Math.max(0, 1 - (now - mob.hurtAt) / HURT);
      const hop = Math.abs(Math.sin(mob.beat));
      const leap = mob.lunge ? wave((now - mob.lunge.from) / LUNGE.seconds) : 0;
      const landing = Math.max(0, 0.25 - hop) * 0.7;
      return {
        no: mob.no,
        x: mob.x + Math.sin(now * 60) * 0.04 * hurt,
        y: (floorAt(mob.x, mob.z) ?? this.center.y) + (hop * HOP.height + leap * 0.4) * (1 - gone) + wave(gone) * 0.5,
        z: mob.z,
        facing: mob.facing + gone * 7,
        lean: leap * 0.5 - hurt * 0.4,
        roll: Math.sin(mob.beat) * 0.08,
        squash: 1 - landing - hurt * 0.25 - gone * 0.3,
        scale: Math.max(0.01, grown * (2 - grown) * (1 - gone ** 2)),
      };
    });
  }
}
