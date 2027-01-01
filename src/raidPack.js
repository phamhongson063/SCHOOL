import { between } from './random.js';

const AREA = { x0: 1.6, x1: 10.4, z: 2.9 };
const RUN = [3.8, 5.4];
const ROAM = [0.55, 1.5];
const DASH = { speed: 10, hold: 0.95 };
const ESCAPE = { speed: 8.5, hold: 0.5 };
const ROOM = 1.1;
const TRIES = 9;

export class RaidPack {
  constructor(center, clearAt = () => true) {
    this.center = center;
    this.clearAt = clearAt;
    this.runners = new Map();
  }

  post(id, face) {
    if (!this.runners.has(id)) this.runners.set(id, { post: { x: this.center.x + between(6, AREA.x1), z: this.center.z + between(-AREA.z, AREA.z), face, speed: RUN[1] }, until: 0 });
    return this.runners.get(id).post;
  }

  drop(id) {
    this.runners.delete(id);
  }

  spot(threat, self) {
    let best = null;
    for (let i = 0; i < TRIES; i++) {
      const x = this.center.x + between(AREA.x0, AREA.x1);
      const z = this.center.z + between(-AREA.z, AREA.z);
      if (!this.clearAt(x, z)) continue;
      const far = Math.hypot(x - threat.x, z - threat.z);
      let crowd = Infinity;
      for (const other of this.runners.values()) if (other !== self) crowd = Math.min(crowd, Math.hypot(x - other.post.x, z - other.post.z));
      const score = Math.min(0, far - threat.radius - 1) * 3 + Math.min(0, crowd - ROOM) * 2 - Math.random() * 0.5;
      if (!best || score > best.score) best = { x, z, score };
    }
    return best;
  }

  send(runner, spot, speed, until) {
    Object.assign(runner.post, { x: spot.x, z: spot.z, speed });
    runner.until = until;
  }

  dash(id, threat, now) {
    const runner = this.runners.get(id);
    if (!runner) return;
    const dx = runner.post.x - threat.x;
    const dz = runner.post.z - threat.z;
    const gap = Math.hypot(dx, dz) || 1;
    const near = threat.radius + 0.55;
    this.send(runner, { x: threat.x + (dx / gap) * near, z: threat.z + (dz / gap) * near }, DASH.speed, now + DASH.hold);
  }

  hold(id, body, until) {
    const runner = this.runners.get(id);
    if (runner) this.send(runner, body, RUN[0], until);
  }

  update(now, threat, bodyOf) {
    for (const [id, runner] of this.runners) {
      const body = bodyOf(id);
      if (!body) continue;
      const dx = body.x - threat.x;
      const dz = body.z - threat.z;
      const gap = Math.hypot(dx, dz) || 1;
      if (threat.charging && gap < threat.radius + 0.7) {
        const side = { x: threat.x + (dx / gap) * (threat.radius + 2.2), z: threat.z + (dz / gap) * (threat.radius + 2.2) };
        if (this.clearAt(side.x, side.z)) this.send(runner, side, ESCAPE.speed, now + ESCAPE.hold);
        continue;
      }
      if (now < runner.until) continue;
      const next = this.spot(threat, runner);
      if (next) this.send(runner, next, between(...RUN), now + between(...ROAM));
    }
  }
}
