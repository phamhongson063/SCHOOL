import { PartList } from './petShapes.js';
import { APEXES, COAT_TONES } from './petSculptApex.js';
import { MYTHS } from './petSculptMyth.js';

const SIDES = [1, -1];
const TONE_OF = { warlord: 'warlord', celestial: 'celestial', overlord: 'warlord', divine: 'celestial' };
const HEADS = {
  fox: { warlord: { at: [0, 1.02, 0.66], k: 1.34 }, celestial: { at: [0, 1.34, 0.5], k: 1.38 } },
  corgi: { warlord: { at: [0, 0.94, 0.62], k: 1.16 }, celestial: { at: [0, 1.12, 0.48], k: 1.22 } },
  tiger: { warlord: { at: [0, 1.0, 0.74], k: 1.26 }, celestial: { at: [0, 1.28, 0.6], k: 1.34 } },
  owl: { warlord: { at: [0, 1.3, 0.18], k: 1.34 }, celestial: { at: [0, 1.5, 0.2], k: 1.34 } },
};
const HEAD_BONES = new Set(['head', 'jaw', 'eyeL', 'eyeR']);
const isHead = (bone) => HEAD_BONES.has(bone);

const moved = (at, pivot, k) => at.map((value, n) => value + (value - pivot[n]) * (k - 1));

function enlarge(parts, { at, k }) {
  for (const { bone, bones, position } of parts) {
    for (let i = 0; i < position.length; i += 3) {
      const share = bones ? bones[i / 3].reduce((sum, [name, weight]) => sum + (isHead(name) ? weight : 0), 0) : Number(isHead(bone));
      if (!share) continue;
      for (let n = 0; n < 3; n++) position[i + n] += (position[i + n] - at[n]) * (k - 1) * share;
    }
  }
}

function quadJoints({ chest: [cy, cz], hip: [hy, hz], waist, arm, leg }) {
  const joints = { body: [0, waist[0], 0], tail: [0, hy + 0.04, hz - 0.14], neck: [0, cy + 0.1, cz + 0.06] };
  for (const s of SIDES) {
    const name = s > 0 ? 'L' : 'R';
    joints[`arm${name}`] = [s * arm.x * 0.82, cy - 0.02, cz + 0.06];
    joints[`paw${name}`] = [s * arm.x, arm.elbow, cz - 0.08 + arm.reach];
    joints[`leg${name}`] = [s * leg.x * 0.74, hy - 0.02, hz + 0.02];
    joints[`foot${name}`] = [s * leg.x, leg.knee, hz + 0.13];
    joints[`wing${name}`] = [s * 0.17, 1.14, 0.22];
  }
  return joints;
}

const BIRD_JOINTS = {
  warlord: { body: [0, 0.9, 0], neck: [0, 1.16, 0.12], tail: [0, 0.8, -0.3], leg: [0.13, 0.78, 0], foot: [0.16, 0.44, 0.06], wing: [0.24, 1.2, 0.04] },
  celestial: { body: [0, 0.95, 0], neck: [0, 1.08, 0.1], tail: [0, 0.92, -0.3], leg: [0.08, 0.84, -0.02], foot: [0.1, 0.52, 0.04], wing: [0.15, 1.12, 0.04] },
};

function birdJoints({ body, neck, tail, ...pairs }) {
  const joints = { body, neck, tail };
  for (const [bone, [x, y, z]] of Object.entries(pairs)) for (const s of SIDES) joints[`${bone}${s > 0 ? 'L' : 'R'}`] = [s * x, y, z];
  return joints;
}

export function sculptPet(species, form, coat, tone = COAT_TONES[TONE_OF[form]][coat] ?? COAT_TONES[TONE_OF[form]].ember, grain = 1) {
  const list = new PartList();
  list.grain = grain;
  const facts = (APEXES[species][form] ?? MYTHS[species][form])(list, tone);
  const { height, spec, bird = false, sides = {}, wing } = facts;
  const { at, k } = facts.at ? facts : HEADS[species][form];
  enlarge(list.parts, { at, k });
  const joints = bird ? birdJoints(facts.joints ?? BIRD_JOINTS[form]) : { ...quadJoints(spec), ...sides };
  if (wing) for (const s of SIDES) joints[`wing${s > 0 ? 'L' : 'R'}`] = [s * wing[0], wing[1], wing[2]];
  Object.assign(joints, { head: at, jaw: moved([at[0], at[1] - 0.02, at[2] + 0.08], at, k) });
  for (const [eye, spot] of Object.entries(list.eyes ?? {})) joints[eye] = moved(spot, at, k);
  return { parts: list.parts, height, bird, joints, stiff: !!facts.stiff, legs: bird ? joints.footL[1] : spec.chest[0] };
}
