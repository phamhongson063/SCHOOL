const TAU = Math.PI * 2;
const SWING = { walk: 0.62, run: 0.95 };
const LEGS = [
  { name: 'LeftLegF', front: true, side: 1, beat: 0 },
  { name: 'RightLegF', front: true, side: -1, beat: Math.PI },
  { name: 'LeftLegB', front: false, side: 1, beat: Math.PI },
  { name: 'RightLegB', front: false, side: -1, beat: 0 },
];
const EYE_OUT = { side: 0.05, front: 0.16 };
const CLOSED = 0.1;

export const POSE_BONES = ['Hips', 'Spine', 'Tail', 'Mouth', 'LeftEar', 'RightEar', 'LeftEye', 'RightEye', 'LeftHand', 'RightHand', ...LEGS.map((leg) => leg.name)];

export const STAND = { move: 0, run: 0, sit: 0, sleep: 0, sad: 0, eat: 0, wag: 0, turn: 0, hop: 0, blink: 0, fly: 0 };

function pawsPose({ t, phase, move, run, sit, sleep, sad, eat, wag, turn, hop, blink }, { eyeOut, smiling }) {
  const awake = 1 - sleep;
  const swing = (SWING.walk + (SWING.run - SWING.walk) * run) * move;
  const breath = Math.sin(t * (sleep > 0.5 ? 1.7 : 2.6));
  const chew = eat * Math.sin(t * 13);
  const stride = Math.sin(phase);
  const shut = smiling ? 0 : Math.max(sleep, blink);
  const eye = 1 - (1 - CLOSED) * shut;
  const droop = Math.max(sad, sleep * 0.8);
  const twitch = awake * Math.max(0, Math.sin(t * 0.9) - 0.94) * 8;
  const pose = {
    Hips: { p: [0, -0.3 * sit * awake - 0.72 * sleep - 0.16 * eat, 0], r: [0, 0, 0] },
    Spine: {
      p: [0, Math.abs(stride) * (0.1 + run * 0.14) * move + breath * 0.012, -0.12 * sit * awake],
      r: [-0.34 * sit * awake + 0.3 * eat + chew * 0.05 + 0.05 * sad - 0.14 * hop + Math.sin(phase * 2) * 0.05 * run * move, turn * awake, stride * 0.06 * move],
      s: [1 + breath * 0.012 * (1 + sleep), 1 - sleep * 0.08 + breath * 0.016 * (1 + sleep), 1],
    },
    Tail: {
      r: [
        -0.95 * droop * awake - 1.25 * sleep + 0.25 * sit * awake - 0.3 * run * move,
        Math.sin(t * 11) * 0.55 * wag * awake + Math.sin(t * 1.4) * 0.1 * awake - 0.95 * sleep,
        stride * 0.12 * move,
      ],
    },
    Mouth: { r: [chew * 0.16 + 0.12 * sleep, 0, 0], p: [0, -0.06 * sleep, 0.1] },
    LeftEar: { r: [-0.3 * droop - 0.25 * run * move, 0, -0.6 * droop - twitch * 0.35] },
    RightEar: { r: [-0.3 * droop - 0.25 * run * move, 0, 0.6 * droop] },
    LeftEye: { p: [EYE_OUT.side * eyeOut, -0.04 * shut, EYE_OUT.front * eyeOut], s: [1, eye, 1] },
    RightEye: { p: [-EYE_OUT.side * eyeOut, -0.04 * shut, EYE_OUT.front * eyeOut], s: [1, eye, 1] },
    LeftHand: {},
    RightHand: {},
  };
  for (const { name, front, side, beat } of LEGS) {
    const gallop = front ? 0 : Math.PI * 0.85;
    const at = Math.sin(phase + beat * (1 - run) + gallop * run);
    const tuck = front ? 0.16 * sit * awake : 0;
    pose[name] = {
      r: [-at * swing - (front ? 0 : 1.05) * sit * awake - 0.5 * hop * (front ? 1 : -1), 0, side * 0.12 * sit * awake * (front ? 0 : 1)],
      s: [1, 1 - tuck - 0.55 * sleep - 0.1 * eat, 1],
    };
  }
  return pose;
}

function birdPose({ t, run, sit, sleep, sad, eat, wag, turn, hop, blink, fly }) {
  const awake = 1 - sleep;
  const breath = Math.sin(t * (sleep > 0.5 ? 1.7 : 2.6));
  const peck = eat * Math.max(0, Math.sin(t * 11));
  const low = Math.max(sit * 0.55, sleep) * (1 - fly);
  const eye = 1 - (1 - CLOSED) * Math.max(sleep, blink);
  const flap = Math.max(fly, hop, wag * 0.3 * awake);
  const beat = Math.sin(t * (fly > 0.2 || hop > 0 ? 17 : 9)) * flap;
  const pose = {
    Hips: { p: [0, -beat * 0.1 * fly - 0.5 * low, 0] },
    Spine: {
      p: [0, breath * 0.012, 0],
      r: [(0.16 + 0.24 * run) * fly + 0.55 * peck + 0.12 * sad + 0.1 * sleep, turn * 1.6 * awake, 0],
      s: [1 + breath * 0.012, 1 - sleep * 0.06 + breath * 0.014, 1],
    },
    Tail: { r: [-0.2 * sad - 0.15 * low, Math.sin(t * 8) * 0.15 * wag, 0] },
    Mouth: { r: [peck * 0.1, 0, 0] },
    LeftEar: { r: [0, 0, -0.35 * Math.max(sad, sleep)] },
    RightEar: { r: [0, 0, 0.35 * Math.max(sad, sleep)] },
    LeftEye: { s: [1, eye, 1] },
    RightEye: { s: [1, eye, 1] },
    LeftHand: { order: 'ZYX', r: [0, -1.05 * fly, 0.25 * flap + beat * 0.85 - 0.15 * low], s: [1 + 0.55 * fly, 1 + 0.15 * fly, 1 + 0.25 * fly] },
    RightHand: { order: 'ZYX', r: [0, 1.05 * fly, -0.25 * flap - beat * 0.85 + 0.15 * low], s: [1 + 0.55 * fly, 1 + 0.15 * fly, 1 + 0.25 * fly] },
  };
  for (const { name, front } of LEGS) pose[name] = front ? {} : { r: [0.8 * fly, 0, 0], s: [1, 1 - 0.42 * low - 0.35 * fly, 1] };
  return pose;
}

const STYLES = { paws: pawsPose, bird: birdPose };

export const petPose = (state, { style = 'paws', eyeOut = 0, smiling = false } = {}) => STYLES[style](state, { eyeOut, smiling });

export const turnOf = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export const phaseStep = (speed, dt) => (TAU * speed * dt) / (0.42 + 0.12 * speed);
