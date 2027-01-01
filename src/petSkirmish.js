import { turnOf } from './petPose.js';
import { between } from './random.js';

const RUN = 3.9;
const SWAY = 1.1;
const SIDES = ['me', 'foe'];

export class Skirmish {
  constructor(me, foe, clearAt = () => true) {
    this.center = { x: (me.x + foe.x) / 2, z: (me.z + foe.z) / 2 };
    this.radius = Math.hypot(me.x - foe.x, me.z - foe.z) / 2;
    this.clearAt = clearAt;
    this.clock = Math.random() * 10;
    const angle = Math.atan2(me.z - foe.z, me.x - foe.x);
    this.sides = {
      me: { angle, dir: 1, pace: 0, goal: 1, turnIn: between(0.8, 2), seed: 0, post: { x: me.x, z: me.z, face: foe, speed: RUN * 1.4 } },
      foe: { angle: angle + Math.PI, dir: 1, pace: 0, goal: 1, turnIn: between(0.8, 2), seed: 2.4, post: { x: foe.x, z: foe.z, face: me, speed: RUN * 1.4 } },
    };
    this.sides.me.post.face = this.sides.foe.post;
    this.sides.foe.post.face = this.sides.me.post;
  }

  post(side) {
    return this.sides[side].post;
  }

  pace(side, goal) {
    this.sides[side].goal = goal;
  }

  update(dt) {
    this.clock += dt;
    for (const name of SIDES) {
      const side = this.sides[name];
      const other = this.sides[name === 'me' ? 'foe' : 'me'];
      side.pace += (side.goal - side.pace) * (1 - Math.exp(-7 * dt));
      side.turnIn -= dt;
      if (side.turnIn <= 0) {
        side.dir = -side.dir;
        side.turnIn = between(0.8, 2.2);
      }
      const away = turnOf(side.angle, other.angle + Math.PI);
      if (Math.abs(away) > SWAY) side.dir = Math.sign(away);
      const reach = this.radius * (1 + 0.2 * Math.sin(this.clock * 1.9 + side.seed));
      const angle = side.angle + (side.dir * RUN * side.pace * dt) / reach;
      const x = this.center.x + Math.cos(angle) * reach;
      const z = this.center.z + Math.sin(angle) * reach;
      if (!this.clearAt(x, z)) {
        side.dir = -side.dir;
        continue;
      }
      side.angle = angle;
      if (side.pace < 0.08) continue;
      side.post.x = x;
      side.post.z = z;
    }
  }
}
