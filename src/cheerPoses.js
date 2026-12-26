const REST = { left: [0, 0], right: [0, 0], head: [0, 0], leg: 0, hop: 0, lean: 0, roll: 0 };
const EASE = 9;
const beat = (t, speed) => Math.sin(t * speed);
const bounce = (t, speed) => Math.abs(Math.sin(t * speed));

const POSES = {
  cheer: (t) => ({ left: [-2.75 + beat(t, 11) * 0.22, 0.35], right: [-2.75 - beat(t, 11) * 0.22, -0.35], head: [-0.15, 0], hop: bounce(t, 6) * 0.2 }),
  clap: (t) => ({ left: [-1.3, -0.22 + beat(t, 15) * 0.2], right: [-1.3, 0.22 - beat(t, 15) * 0.2], hop: bounce(t, 7.5) * 0.03 }),
  wave: (t) => ({ right: [-2.6, -0.35 - beat(t, 9) * 0.32], head: [-0.05, 0] }),
  fist: (t) => ({ right: [-2 + beat(t, 10) * 0.45, -0.1], left: [0.15, 0.25], head: [-0.05, 0], lean: 0.08, hop: bounce(t, 5) * 0.03 }),
  throw: (t) => ({ right: [-1.8 + beat(t, 14) * 1.7, -0.15], left: [-0.5, 0.3], lean: 0.1 }),
  stretch: (t) => ({ left: [-2.9, 0.12], right: [-2.9, -0.12], roll: beat(t, 2.3) * 0.17 }),
  jog: (t) => ({ left: [beat(t, 9) * 0.75, 0.1], right: [-beat(t, 9) * 0.75, -0.1], leg: beat(t, 9) * 0.6, hop: bounce(t, 9) * 0.07 }),
  hop: (t) => ({ left: [-0.35, 0.4], right: [-0.35, -0.4], hop: bounce(t, 5.5) * 0.12 }),
  gaze: (t) => ({ left: [beat(t, 1.3) * 0.06, 0.06], right: [-beat(t, 1.3) * 0.06, -0.06], head: [beat(t, 0.7) * 0.06, beat(t, 0.85) * 0.45], roll: beat(t, 0.95) * 0.03 }),
  ponder: (t) => ({ right: [-2, 0.42], left: [-0.5, -0.3], head: [0.08, beat(t, 0.9) * 0.3], roll: beat(t, 1.1) * 0.025 }),
  talk: (t) => ({ right: [-0.95 - beat(t, 5) * 0.3, -0.12], left: [-0.4 - beat(t, 3.7) * 0.25, 0.12], head: [beat(t, 6) * 0.05, beat(t, 1.7) * 0.12] }),
  nod: (t) => ({ head: [0.07 + beat(t, 5) * 0.11, 0], roll: beat(t, 1.3) * 0.02 }),
  laugh: (t) => ({ left: [-0.65, -0.25], right: [-0.65, 0.25], head: [-0.2 + beat(t, 13) * 0.05, 0], hop: bounce(t, 12) * 0.035, lean: -0.05 }),
  slump: (t) => ({ left: [-0.12, 0.03], right: [-0.12, -0.03], head: [0.42, beat(t, 1.6) * 0.18], lean: 0.1 }),
  beckon: (t) => ({ left: [-1.7 + beat(t, 8) * 0.5, 0.35], right: [-1.7 + beat(t, 8) * 0.5, -0.35], hop: bounce(t, 4) * 0.05 }),
  scare: (t) => ({ left: [-2.4, -0.25], right: [-2.4, 0.25], head: [0.2, 0], roll: beat(t, 38) * 0.02, lean: -0.08 }),
};

export class CheerPose {
  constructor() {
    this.weight = 0;
    this.now = { ...REST, left: [0, 0], right: [0, 0], head: [0, 0] };
  }

  update(walker, kind, t, dt) {
    const wanted = POSES[kind];
    if (!wanted && this.weight === 0) return null;
    const { now } = this;
    const k = 1 - Math.exp(-EASE * dt);
    const goal = { ...REST, ...wanted?.(t) };
    const ease = (from, to) => from + (to - from) * k;
    for (const part of ['left', 'right', 'head']) now[part] = now[part].map((value, i) => ease(value, goal[part][i]));
    for (const part of ['leg', 'hop', 'lean', 'roll']) now[part] = ease(now[part], goal[part]);
    this.weight = ease(this.weight, wanted ? 1 : 0);
    if (!wanted && this.weight < 0.01) this.weight = 0;
    const { weight } = this;
    const mix = (from, to) => from + (to - from) * weight;
    for (const [arm, [swing, spread]] of [[walker.leftArm, now.left], [walker.rightArm, now.right]]) {
      arm.rotation.x = mix(arm.rotation.x, swing);
      arm.rotation.z = spread * weight;
    }
    walker.leftLeg.rotation.x += now.leg * weight;
    walker.rightLeg.rotation.x -= now.leg * weight;
    walker.head.rotation.x = now.head[0] * weight;
    return { hop: now.hop * weight, lean: now.lean * weight, roll: now.roll * weight, turn: now.head[1] * weight };
  }
}
