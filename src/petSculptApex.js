import { add, mixStops, unit } from './petShapes.js';
import { makeRandom } from './random.js';
import { bodyPart, castOnto, softField } from './softBody.js';

const TAU = Math.PI * 2;
const SIDES = [1, -1];
export const both = (make) => SIDES.flatMap((s) => make(s));
export const clamp01 = (k) => Math.min(1, Math.max(0, k));
export const blend = (a, b, k) => a.map((value, i) => value + (b[i] - value) * clamp01(k));
export const wave = (x, sharp = 4) => clamp01(Math.sin(x) * sharp);
export const ball = (bone, at, r, squash = null, melt = 0.1) => ({ bone, a: at, b: [at[0], at[1], at[2] + 0.001], r: [r, r], squash, melt });
export const limb = (bone, a, b, r0, r1, melt = 0.08, squash = null) => ({ bone, a, b, r: [r0, r1], squash, melt });

export const COAT_TONES = {
  warlord: {
    ember: { fur: [0x4a0f0c, 0xa32716, 0xe2602c], dark: [0x150808, 0x35110e], pale: [0xe8a070, 0xffd9ae], flame: [0x5a1008, 0xd8401a, 0xff9a2e, 0xffe27a], glow: 0xffa52a, horn: [0x1c1210, 0x5a3626, 0xffb060] },
    honey: { fur: [0x5a3208, 0xb8741a, 0xf0b548], dark: [0x1e1206, 0x48300f], pale: [0xe8c68a, 0xfff0c4], flame: [0x6a3a08, 0xd88a18, 0xffc83a, 0xfff2a8], glow: 0xffc62e, horn: [0x2a1c0c, 0x7a5a2a, 0xffe09a] },
    ash: { fur: [0x1a1a2c, 0x3c3c5c, 0x6c6c98], dark: [0x0a0a14, 0x1e1c32], pale: [0xa8a4c8, 0xd8d4f0], flame: [0x24124a, 0x6a30d0, 0xa870ff, 0xecd4ff], glow: 0xb46cff, horn: [0x100c1c, 0x3c2c66, 0xc498ff] },
    snow: { fur: [0x3c6a92, 0x8cbcdc, 0xe4f4ff], dark: [0x0e2038, 0x28486c], pale: [0xd4e8f6, 0xffffff], flame: [0x143e78, 0x2f96e6, 0x8ae0ff, 0xffffff], glow: 0x5cd0ff, horn: [0x10243c, 0x3f78a8, 0xc8f2ff] },
  },
  celestial: {
    ember: { fur: [0xd8b8a8, 0xfff2ea, 0xffffff], tint: [0xc8321e, 0xf07a44], pale: [0xfff4ec, 0xffffff], plume: [0xffffff, 0xffd8bc, 0xff7a3c, 0xd83418], glow: 0x58f0de, gold: [0xb8741a, 0xffc648, 0xfff2b0] },
    honey: { fur: [0xd8c090, 0xfff4d4, 0xffffff], tint: [0xd8861a, 0xffc04a], pale: [0xfffae8, 0xffffff], plume: [0xffffff, 0xfff0b8, 0xffc23a, 0xe8861a], glow: 0xffe27a, gold: [0xa8641a, 0xffb82e, 0xfff0a0] },
    ash: { fur: [0xa8a4cc, 0xe8e4fc, 0xffffff], tint: [0x5430b8, 0x9a6cf0], pale: [0xf2eeff, 0xffffff], plume: [0xffffff, 0xd8c8ff, 0x9a68f4, 0x5a30c8], glow: 0xc8a0ff, gold: [0xb07a24, 0xffd060, 0xfff4c0] },
    snow: { fur: [0xa8c4dc, 0xf0f8ff, 0xffffff], tint: [0x1c6cc8, 0x58b4f4], pale: [0xf4fbff, 0xffffff], plume: [0xffffff, 0xc4ecff, 0x56b8fa, 0x1f70d4], glow: 0x86ecff, gold: [0xb07a20, 0xffcf58, 0xfff4c4] },
  },
};

export function quad({ chest, hip, waist, belly = 0.7, width, arm, leg, paw = [0.09, 0.11] }) {
  const [cy, cz, cr] = chest;
  const [hy, hz, hr] = hip;
  return [
    limb('body', [0, cy, cz], [0, waist[0], (cz + hz) / 2], cr, waist[1], 0.22, [width, 1, 1.06]),
    limb('body', [0, waist[0], (cz + hz) / 2], [0, hy, hz], waist[1], hr, 0.2, [width, belly > 0.9 ? 1.05 : 1, 1.05]),
    ...both((s) => {
      const name = s > 0 ? 'L' : 'R';
      const x = s * arm.x;
      const bx = s * leg.x;
      return [
        limb(`arm${name}`, [x * 0.82, cy - 0.02, cz + 0.06], [x, arm.elbow, cz - 0.08 + arm.reach], arm.r[0], arm.r[1], 0.16),
        limb(`paw${name}`, [x, arm.elbow, cz - 0.08 + arm.reach], [x, paw[0] * 0.9, cz + 0.02 + arm.reach], arm.r[1], arm.r[2], 0.1),
        limb(`paw${name}`, [x, paw[0] * 0.8, cz + 0.02 + arm.reach], [x, paw[0] * 0.72, cz + paw[1] + 0.06 + arm.reach], paw[0] * 1.08, paw[0], 0.06, [1.15, 0.78, 1]),
        limb(`leg${name}`, [bx * 0.74, hy - 0.02, hz + 0.02], [bx, leg.knee, hz + 0.13], leg.r[0], leg.r[1], 0.2),
        limb(`foot${name}`, [bx, leg.knee, hz + 0.13], [bx, leg.hock, hz - 0.13], leg.r[1] * 0.96, leg.r[2], 0.12),
        limb(`foot${name}`, [bx, leg.hock, hz - 0.13], [bx, paw[0] * 0.9, hz - 0.05], leg.r[2], leg.r[2] * 0.92, 0.08),
        limb(`foot${name}`, [bx, paw[0] * 0.8, hz - 0.05], [bx, paw[0] * 0.72, hz + paw[1]], paw[0], paw[0] * 0.92, 0.06, [1.15, 0.78, 1]),
      ];
    }),
  ];
}

export const pawSpots = ({ chest, hip, arm, leg, paw = [0.09, 0.11] }) => both((s) => [
  { bone: s > 0 ? 'pawL' : 'pawR', at: [s * arm.x, paw[0] * 0.6, chest[1] + paw[1] + 0.06 + arm.reach + paw[0] * 0.75], s, front: true },
  { bone: s > 0 ? 'footL' : 'footR', at: [s * leg.x, paw[0] * 0.6, hip[1] + paw[1] + paw[0] * 0.7], s, front: false },
]);

export function claws(list, spots, { size, stops, count = 3, spread = 0.055 }) {
  for (const { bone, at } of spots) for (let k = 0; k < count; k++) {
    const f = k - (count - 1) / 2;
    list.tuft(bone, { root: [at[0] + f * spread, at[1], at[2]], dir: [f * 0.15, 0.1, 1], bend: [0, -0.35, 0], face: [0, 1, 0], length: size, width: size * 0.22, flat: 0.9, stops, sink: 0.25, rings: 4, sides: 5 });
  }
}

export function gaze(list, field, { from, spread = 0.5, size, color, slant = 0.4, stretch = 0.72, round = false, lid = null }) {
  list.eyes = {};
  for (const s of SIDES) {
    const eye = s > 0 ? 'eyeL' : 'eyeR';
    const out = unit([s * spread, 0, 1]);
    const { at, normal } = castOnto(field, [s * from[0] + out[0], from[1], from[2] + out[2]], [-out[0], 0, -out[2]]);
    list.eyes[eye] = at;
    const along = [-s * slant, 1, 0];
    const side = unit([normal[2], 0, -normal[0]]);
    list.lens(eye, { at, normal, size: size * 1.3, stretch: stretch * 1.06, depth: 0.22, along, color: 0x120a0e, glow: false });
    list.lens(eye, { at: add(at, normal, size * 0.14), normal, size, stretch, depth: 0.34, along, color });
    if (round) list.lens(eye, { at: add(at, normal, size * 0.36), normal, size: size * 0.58, stretch: 1.15, depth: 0.36, along, color: 0x24101c, glow: false });
    else list.lens(eye, { at: add(at, normal, size * 0.4), normal, size: size * 0.26, stretch: 1.9, depth: 0.4, color: 0x160a0c, glow: false });
    list.lens(eye, { at: add(add(add(at, normal, size * 0.56), side, -size * 0.3), [0, size * 0.34, 0]), normal, size: size * 0.27, depth: 0.4, color: 0xffffff });
    if (!lid) continue;
    const inner = add(add(at, side, -s * size * 1.35), [0, size * (0.62 - slant * 0.75), 0]);
    list.tuft('head', { root: add(inner, normal, size * 0.3), dir: unit(add(add([0, 0, 0], side, s), [0, slant, 0])), bend: add([0, 0.08, 0], normal, -0.12), face: normal, length: size * 3.3, width: size * 0.5, flat: 0.45, stops: lid, sink: 0, rings: 7, slim: 0.6 });
  }
}

export function ears(list, at, { dir, length, width, stops, inner, bend = [0, 0, -0.1], flat = 0.28 }) {
  for (const s of SIDES) {
    const root = [s * at[0], at[1], at[2]];
    const way = unit([s * dir[0], dir[1], dir[2]]);
    const curl = [s * bend[0], bend[1], bend[2]];
    list.tuft('head', { root, dir: way, bend: curl, face: [s * 0.35, 0, 1], length, width, flat, stops, rings: 8, sides: 9, slim: 0.62, sink: 0.16 });
    list.tuft('head', { root: add(root, [s * 0.008, 0.01, width * flat * 0.95]), dir: way, bend: curl, face: [s * 0.35, 0, 1], length: length * 0.74, width: width * 0.6, flat: 0.2, stops: inner, rings: 7, sides: 7, slim: 0.62, sink: 0.02 });
  }
}

export function tailBrush(list, { from, way, length, width, stops, curl, tip = null, rings = 15, flat = 0.85, slim = 0.58, bone = 'tail' }) {
  list.tuft(bone, { root: from, dir: way, bend: curl, face: [0, 0.3, 1], length, width, flat, stops, rings, sides: 9, slim, sink: 0.04 });
  if (!tip) return;
  const end = add(add(from, unit(way), length * 0.8), curl, length * 0.64);
  list.tuft(bone, { root: end, dir: unit(add(unit(way), curl, 1.6)), bend: curl, face: [0, 0.3, 1], length: length * 0.42, width: width * 0.5, flat: 0.7, stops: tip, glow: true, rings: 8, sides: 7, slim: 0.6, sink: 0.1 });
}

function beads(list, bone, { center, radius, count, size, color, tiltX = 0, glow = true, flat = 1 }) {
  for (let k = 0; k < count; k++) {
    const a = (k / count) * TAU;
    const at = [center[0] + Math.sin(a) * radius, center[1] + Math.cos(a) * radius * Math.sin(tiltX), center[2] + Math.cos(a) * radius * Math.cos(tiltX) * flat];
    for (const normal of [[0, 0, 1], [0, 0, -1]]) list.lens(bone, { at, normal, size: size * (k % 2 ? 0.72 : 1), depth: 1, color, glow });
  }
}

function foxWarlord(list, tone) {
  const spec = { chest: [0.86, 0.36, 0.235], hip: [0.84, -0.44, 0.2], waist: [0.85, 0.155], width: 0.86, arm: { x: 0.17, elbow: 0.52, reach: 0.04, r: [0.13, 0.072, 0.05] }, leg: { x: 0.17, knee: 0.52, hock: 0.28, r: [0.16, 0.085, 0.046] }, paw: [0.07, 0.07] };
  const shapes = [
    ...quad(spec),
    limb('neck', [0, 0.92, 0.46], [0, 1.1, 0.78], 0.17, 0.125, 0.14),
    limb('head', [0, 1.13, 0.84], [0, 1.12, 0.94], 0.15, 0.135, 0.1, [1.12, 0.95, 1]),
    limb('head', [0, 1.08, 1.0], [0, 1.035, 1.27], 0.088, 0.034, 0.08, [1, 0.9, 1]),
    limb('jaw', [0, 1.02, 0.98], [0, 0.995, 1.2], 0.05, 0.026, 0.03, [1, 0.7, 1]),
    ...both((s) => [ball('head', [s * 0.1, 1.07, 0.9], 0.075, null, 0.08)]),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.5, 0.5], [-0.05, 1.45], [-0.85, 1.4]], cell: 0.035, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.42 + normal[1] * 0.3 + (y - 0.8) * 0.25);
    const sock = clamp01((0.42 - y) * 5);
    const bib = clamp01((-normal[1] * 0.7 + normal[2] * 0.4 - 0.25) * 3) * clamp01((z - 0.2) * 3) * clamp01((y - 0.5) * 5);
    const muzzle = clamp01((1.055 - y) * 16) * clamp01((z - 0.86) * 9);
    return blend(blend(fur, mixStops(tone.dark, 0.5 + normal[1] * 0.4), sock), mixStops(tone.pale, 0.6), Math.max(bib * 0.9, muzzle));
  } });
  ears(list, [0.085, 1.21, 0.84], { dir: [0.34, 1, -0.28], length: 0.36, width: 0.095, stops: [tone.fur[1], tone.dark[1], tone.dark[0]], inner: [tone.fur[2], tone.pale[1]], bend: [0.06, 0, -0.12] });
  gaze(list, field, { from: [0.03, 1.135, 0.9], spread: 0.62, size: 0.05, color: tone.glow, slant: 0.5, lid: [tone.dark[0], tone.dark[1]] });
  list.lens('head', { at: [0, 1.045, 1.3], normal: [0, 0.1, 1], size: 0.032, stretch: 0.8, depth: 0.7, color: 0x120a0a, glow: false });
  for (const s of SIDES) {
    list.tuft('jaw', { root: [s * 0.03, 1.02, 1.17], dir: [s * 0.1, -1, 0.1], face: [0, 0, 1], length: 0.07, width: 0.012, flat: 0.9, stops: [0xffffff, 0xffffff], rings: 3, sides: 5 });
    for (const [dy, reach] of [[0.055, 0.17], [-0.03, 0.14]]) {
      const from = castOnto(field, [s * 0.5, 1.12 + dy, 0.9], [-s, 0, 0]);
      list.tuft('head', { root: from.at, dir: unit([s * 0.25, dy * 2, -1]), bend: [s * 0.05, 0.08, 0], face: from.normal, length: reach, width: 0.02, flat: 0.4, stops: [tone.glow, 0xfff0c0], glow: true, sink: 0.3, rings: 5, sides: 5 });
    }
    for (let k = 0; k < 4; k++) {
      const from = castOnto(field, [s * 1.2, 0.95 - k * 0.03, 0.34 - k * 0.24], [-s, 0, 0]);
      list.tuft('body', { root: add(from.at, from.normal, 0.004), dir: [0, -0.9, -0.55], bend: [0, 0.1, -0.3], face: from.normal, length: 0.24 - k * 0.02, width: 0.024, flat: 0.25, stops: [tone.flame[3], tone.flame[2], tone.flame[1]], glow: true, sink: 0.1, rings: 6, sides: 5 });
    }
  }
  for (const { bone, at, s, front } of pawSpots(spec)) for (const [dy, size, out] of [[0.2, 0.2, 0], [0.28, 0.15, 0.3], [0.14, 0.14, -0.3]]) list.tuft(bone, { root: [at[0] + s * 0.02, dy + 0.02, at[2] - (front ? 0.16 : 0.18)], dir: unit([s * (0.25 + out), 0.8, -0.9]), bend: [0, 0.4, 0], face: [1, 0, 0], length: size, width: 0.038, flat: 0.6, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, rings: 6, sides: 6 });
  claws(list, pawSpots(spec), { size: 0.06, stops: [0x1a0f0c, 0x6a4a38], spread: 0.034 });
  for (let k = 0; k < 9; k++) {
    const f = (k / 8) * 2 - 1;
    const way = [Math.sin(f * 1.35), 0.42 + Math.cos(f * 1.35) * 0.7, -0.75];
    tailBrush(list, { from: [f * 0.05, 0.9, -0.58], way, length: 1.16 - Math.abs(f) * 0.14, width: 0.095, stops: [tone.fur[0], tone.fur[1], tone.flame[1], tone.flame[2]], curl: [Math.sin(f * 1.3) * 0.1, 0.34 + (k % 2) * 0.1, 0.12], tip: [tone.flame[2], tone.flame[3], 0xffffff] });
  }
  return { height: 1.5, spec };
}

function foxCelestial(list, tone) {
  const spec = { chest: [0.98, 0.3, 0.2], hip: [0.94, -0.36, 0.175], waist: [0.97, 0.135], width: 0.84, arm: { x: 0.135, elbow: 0.6, reach: 0.03, r: [0.105, 0.056, 0.036] }, leg: { x: 0.14, knee: 0.6, hock: 0.34, r: [0.135, 0.066, 0.034] }, paw: [0.052, 0.06] };
  const shapes = [
    ...quad(spec),
    limb('neck', [0, 1.05, 0.38], [0, 1.36, 0.52], 0.145, 0.095, 0.14),
    limb('head', [0, 1.46, 0.56], [0, 1.45, 0.64], 0.125, 0.115, 0.08, [1.08, 1, 1]),
    limb('head', [0, 1.415, 0.7], [0, 1.375, 0.92], 0.072, 0.026, 0.07, [1, 0.9, 1]),
    limb('jaw', [0, 1.37, 0.68], [0, 1.35, 0.85], 0.038, 0.02, 0.03, [1, 0.7, 1]),
    ball('neck', [0, 1.13, 0.47], 0.13, [1, 1.15, 0.9], 0.14),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.4, 0.4], [-0.05, 1.75], [-0.7, 1.05]], cell: 0.033, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.5 + normal[1] * 0.35);
    const sock = clamp01((0.3 - y) * 4.5);
    const brow = clamp01(1 - Math.hypot(x / 0.022, (y - 1.55) / 0.055)) * clamp01((z - 0.55) * 20);
    return blend(fur, mixStops(tone.tint, 0.35 + normal[1] * 0.3), Math.max(sock * 0.92, brow * 2));
  } });
  ears(list, [0.066, 1.54, 0.56], { dir: [0.3, 1, -0.12], length: 0.4, width: 0.078, stops: [tone.fur[2], tone.fur[1], tone.tint[1], tone.tint[0]], inner: [tone.tint[1], tone.pale[1]], bend: [0.05, 0, -0.06] });
  gaze(list, field, { from: [0.025, 1.46, 0.6], spread: 0.66, size: 0.044, color: tone.glow, slant: 0.42, stretch: 0.66, lid: [tone.tint[0], tone.tint[1]] });
  list.lens('head', { at: [0, 1.382, 0.945], normal: [0, 0.1, 1], size: 0.024, stretch: 0.8, depth: 0.7, color: 0x2a1418, glow: false });
  for (const s of SIDES) {
    for (const [y, z, reach, up] of [[1.415, 0.6, 0.11, 0.3], [1.38, 0.62, 0.085, 0.1]]) {
      const from = castOnto(field, [s * 0.6, y, z], [-s, 0, 0]);
      list.tuft('head', { root: from.at, dir: unit([s * 0.2, up, -1]), bend: [0, 0.1, 0], face: from.normal, length: reach, width: 0.014, flat: 0.3, stops: [tone.tint[0], tone.tint[1]], sink: 0.2, rings: 5, sides: 5 });
    }
    for (const [dy, size] of [[0, 0.2], [-0.1, 0.24], [-0.2, 0.2]]) {
      const from = castOnto(field, [s * 0.35, 1.18 + dy, 1.2], [-s * 0.25, 0, -1]);
      list.tuft('neck', { root: from.at, dir: unit([s * 0.18, -1, 0.22]), bend: [0, -0.05, -0.14], face: from.normal, length: size, width: 0.05, flat: 0.45, stops: [tone.fur[1], tone.fur[2], 0xffffff], rings: 7 });
    }
  }
  const collar = [0, 1.24, 0.47];
  list.tube('neck', { points: Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return [collar[0] + Math.sin(a) * 0.15, collar[1] + Math.cos(a) * -0.06, collar[2] + Math.cos(a) * 0.13]; }), width: () => 0.016, stops: [tone.gold[1], tone.gold[2], tone.gold[1]], segments: 28, sides: 6 });
  for (let k = -2; k <= 2; k++) list.lens('neck', { at: [Math.sin(k * 0.5) * 0.16, 1.185 + Math.abs(k) * 0.013, 0.47 + Math.cos(k * 0.5) * 0.145], normal: [Math.sin(k * 0.5), -0.1, Math.cos(k * 0.5)], size: k ? 0.024 : 0.036, stretch: 1.25, depth: 0.9, color: k ? tone.gold[1] : tone.glow });
  for (let k = 0; k < 9; k++) {
    const f = (k / 8) * 2 - 1;
    const way = [Math.sin(f * 1.5) * 1.05, 0.5 + Math.cos(f * 1.5) * 0.62, -0.95];
    tailBrush(list, { from: [f * 0.045, 1, -0.48], way, length: 1.5 - Math.abs(f) * 0.16, width: 0.082, stops: [tone.fur[1], tone.plume[0], tone.plume[1], tone.plume[2], tone.plume[3]], curl: [Math.sin(f * 1.5) * 0.14, -0.06 + (k % 2) * 0.26, -0.24], rings: 18 });
  }
  for (const [x, y, z, size] of [[0.5, 1.35, 0.1, 0.055], [-0.52, 1.15, 0.25, 0.045], [0.42, 0.72, 0.62, 0.04], [-0.4, 1.62, -0.25, 0.05]]) list.tuft('body', { root: [x, y, z], dir: [0, 1, 0], bend: [0.1, 0.1, -0.1], face: [0, 0, 1], length: size * 3.2, width: size, flat: 1, stops: [0xffffff, tone.glow, tone.glow], glow: true, rings: 7, sides: 8, slim: 0.7 });
  return { height: 1.75, spec };
}

function dogWarlord(list, tone) {
  const rand = makeRandom(611);
  const spec = { chest: [0.78, 0.3, 0.38], hip: [0.66, -0.46, 0.25], waist: [0.72, 0.29], width: 1.02, arm: { x: 0.34, elbow: 0.42, reach: 0.06, r: [0.23, 0.15, 0.13] }, leg: { x: 0.25, knee: 0.42, hock: 0.24, r: [0.21, 0.13, 0.09] }, paw: [0.135, 0.1] };
  const shapes = [
    ...quad(spec),
    limb('neck', [0, 0.9, 0.48], [0, 0.98, 0.68], 0.3, 0.26, 0.2),
    limb('head', [0, 1.02, 0.78], [0, 1.0, 0.94], 0.26, 0.235, 0.12, [1.12, 0.95, 1]),
    limb('head', [0, 0.95, 1.08], [0, 0.93, 1.24], 0.155, 0.13, 0.08, [1.2, 0.85, 1]),
    ...both((s) => [ball('head', [s * 0.1, 0.885, 1.2], 0.085, [1, 1, 1], 0.05), ball('head', [s * 0.15, 1.13, 0.97], 0.075, null, 0.08)]),
    limb('jaw', [0, 0.78, 0.92], [0, 0.745, 1.2], 0.14, 0.11, 0.03, [1.15, 0.72, 1]),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.72, 0.72], [-0.05, 1.45], [-0.85, 1.5]], cell: 0.043, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.4 + normal[1] * 0.34 + (y - 0.7) * 0.2);
    const pale = clamp01((-normal[1] - 0.1) * 2) * 0.55 + clamp01((0.95 - y) * 7) * clamp01((z - 1.02) * 7);
    const paw = clamp01((0.24 - y) * 6);
    return blend(blend(fur, mixStops(tone.pale, 0.4 + normal[1] * 0.3), pale), mixStops(tone.dark, 0.6 + normal[1] * 0.3), paw * 0.85);
  } });
  for (const s of SIDES) {
    const horn = [[0.17, 1.17, 0.78], [0.36, 1.33, 0.66], [0.55, 1.22, 0.52], [0.6, 0.97, 0.56], [0.52, 0.84, 0.76], [0.5, 0.93, 0.94], [0.6, 1.02, 1.04]].map(([x, y, z]) => [s * x, y, z]);
    list.tube('head', { points: horn, width: (t) => 0.095 * (1 - t) ** 0.62 * (1 + 0.1 * Math.sin(t * 60)), stops: tone.horn, segments: 34, sides: 9 });
    list.tuft('head', { root: [s * 0.24, 1.1, 0.72], dir: unit([s * 1, 0.1, -0.4]), bend: [0, -0.25, 0], face: [0, 0.4, 1], length: 0.24, width: 0.07, flat: 0.35, stops: [tone.fur[1], tone.fur[0]], rings: 6 });
    list.tuft('jaw', { root: [s * 0.1, 0.77, 1.2], dir: [s * 0.14, 1, 0.12], bend: [s * 0.06, 0, -0.1], face: [0, 0, 1], length: 0.22, width: 0.036, flat: 0.95, stops: [0xf0dfc0, 0xffffff], rings: 6, sides: 6 });
    for (const k of [0, 1]) list.tuft('head', { root: [s * (0.05 + k * 0.07), 0.84, 1.26 - k * 0.04], dir: [0, -1, 0], face: [0, 0, 1], length: 0.06, width: 0.018, flat: 0.9, stops: [0xffffff, 0xffffff], rings: 3, sides: 5 });
    const arm = s > 0 ? 'armL' : 'armR';
    for (const [x, y, z, size, turn] of [[0.44, 0.98, 0.34, 0.33, 0.3], [0.52, 0.8, 0.42, 0.25, 1.2], [0.5, 0.84, 0.18, 0.26, 2.1], [0.32, 1.13, 0.22, 0.26, 0.8]]) list.rock(arm, { at: [s * x, y, z], size, turn: turn * s, stops: [tone.dark[0], tone.dark[1], tone.pale[0]], rand });
    for (const [y, z, y2, z2] of [[0.66, 0.02, 0.86, -0.1], [0.58, -0.2, 0.78, -0.3], [0.52, -0.42, 0.74, -0.52]]) {
      const points = [[y, z], [(y + y2) / 2 + 0.02, (z + z2) / 2 + 0.05], [y2, z2]].map(([py, pz]) => { const hit = castOnto(field, [s * 1.5, py, pz], [-s, 0, 0]); return add(hit.at, hit.normal, 0.004); });
      list.tube('body', { points, width: (t) => 0.02 * Math.sin(Math.PI * (0.1 + t * 0.85)), stops: [tone.flame[2], tone.flame[3], tone.flame[2]], glow: true, segments: 9, sides: 5 });
    }
  }
  for (const [z, size] of [[0.36, 0.3], [0.14, 0.36], [-0.1, 0.33], [-0.32, 0.28], [-0.52, 0.22]]) {
    const { at } = castOnto(field, [0, 3, z], [0, -1, 0]);
    list.rock('body', { at: add(at, [0, size * 0.1, 0]), size, turn: z * 9, stops: [tone.dark[0], tone.dark[1], tone.pale[0]], rand });
    list.tuft('body', { root: add(at, [0, size * 0.28, 0]), dir: [0, 1, -0.45], face: [1, 0, 0], length: size * 0.95, width: size * 0.2, flat: 0.9, stops: tone.horn, rings: 4, sides: 6, slim: 0.7 });
  }
  gaze(list, field, { from: [0.06, 1.075, 0.9], spread: 0.42, size: 0.066, color: tone.glow, slant: 0.5, lid: [tone.dark[0], tone.dark[1]] });
  list.lens('head', { at: castOnto(field, [0, 0.99, 3], [0, 0, -1]).at, normal: [0, 0.25, 1], size: 0.07, stretch: 0.62, depth: 0.7, color: 0x150c0a, glow: false });
  const tail = [[0, 0.74, -0.66], [0, 0.94, -0.86], [0, 1.16, -0.92], [0, 1.34, -0.82]];
  list.tube('tail', { points: tail, width: (t) => 0.1 - t * 0.03, stops: [tone.fur[1], tone.fur[0], tone.dark[1]], segments: 14, sides: 8 });
  list.rock('tail', { at: [0, 1.4, -0.78], size: 0.32, turn: 0.4, stops: [tone.dark[0], tone.dark[1], tone.pale[0]], rand });
  for (const [x, y, z] of [[1, 0.2, 0], [-1, 0.2, 0], [0, 1, 0], [0, 0.3, -1], [0, 0.4, 1]]) list.tuft('tail', { root: [x * 0.08, 1.4 + y * 0.08, -0.78 + z * 0.08], dir: [x, y, z], face: [0.3, 0.2, 0.9], length: 0.22, width: 0.045, flat: 0.9, stops: tone.horn, rings: 4, sides: 6 });
  claws(list, pawSpots(spec), { size: 0.13, stops: [0x241a14, 0xe0ccae], count: 4, spread: 0.064 });
  return { height: 1.45, spec };
}

export function swirl(list, bone, { at, normal, size, stops, turn = 1 }) {
  const out = unit(normal);
  const side = unit([out[2] || 0.001, 0, -out[0]]);
  const up = unit([out[1] * side[2] - out[2] * side[1], out[2] * side[0] - out[0] * side[2], out[0] * side[1] - out[1] * side[0]]);
  const points = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    const a = t * TAU * 1.55 * turn;
    const r = size * (1 - t * 0.9);
    return add(add(add(at, side, Math.cos(a) * r), up, Math.sin(a) * r), out, size * 0.3 * t);
  });
  list.tube(bone, { points, width: (t) => size * (0.3 - 0.08 * t) * Math.min(1, t * 7 + 0.25), stops, segments: 18, sides: 5 });
}

function dogCelestial(list, tone) {
  const spec = { chest: [0.84, 0.28, 0.3], hip: [0.76, -0.4, 0.235], waist: [0.8, 0.22], width: 0.96, arm: { x: 0.24, elbow: 0.48, reach: 0.04, r: [0.17, 0.105, 0.085] }, leg: { x: 0.2, knee: 0.47, hock: 0.28, r: [0.19, 0.105, 0.068] }, paw: [0.105, 0.085] };
  const shapes = [
    ...quad(spec),
    limb('neck', [0, 0.98, 0.38], [0, 1.18, 0.5], 0.24, 0.21, 0.16),
    limb('head', [0, 1.33, 0.58], [0, 1.31, 0.72], 0.21, 0.195, 0.1, [1.12, 0.96, 1]),
    limb('head', [0, 1.25, 0.84], [0, 1.23, 0.96], 0.125, 0.105, 0.07, [1.25, 0.82, 1]),
    ...both((s) => [ball('head', [s * 0.085, 1.205, 0.96], 0.066, null, 0.04)]),
    limb('jaw', [0, 1.14, 0.74], [0, 1.12, 0.93], 0.1, 0.08, 0.03, [1.15, 0.68, 1]),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.55, 0.55], [-0.05, 1.7], [-0.75, 1.2]], cell: 0.04, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.46 + normal[1] * 0.36);
    const scales = clamp01((normal[1] - 0.15) * 3) * clamp01((0.2 - z) * 6) * clamp01((y - 0.72) * 8);
    const row = Math.sin(z * 46 + Math.cos(x * 40) * 0.9) > 0.2 ? 0.8 : 0.3;
    return blend(blend(fur, mixStops(tone.gold, row), scales * 0.85), mixStops(tone.tint, 0.6), clamp01((0.15 - y) * 8) * 0.7);
  } });
  const curl = [tone.tint[0], tone.tint[1], tone.plume[1]];
  for (const s of SIDES) {
    for (const [x, y, z, size] of [[0.245, 1.42, 0.52, 0.1], [0.275, 1.24, 0.5, 0.105], [0.27, 1.06, 0.5, 0.11], [0.19, 0.93, 0.6, 0.1], [0.14, 1.54, 0.46, 0.09], [0.22, 1.33, 0.34, 0.1], [0.25, 1.12, 0.3, 0.105], [0.1, 1.46, 0.3, 0.09]]) {
      const normal = unit([s * x * 2.4, (y - 1.2) * 1.4, (z - 0.42) * 2.2]);
      swirl(list, y > 1.2 ? 'head' : 'neck', { at: [s * x, y, z], normal, size, stops: curl, turn: s });
    }
    for (const [bone, x, z] of [[s > 0 ? 'pawL' : 'pawR', 0.24, 0.16], [s > 0 ? 'footL' : 'footR', 0.2, -0.58]]) for (const [dy, size] of [[0.24, 0.07], [0.36, 0.055]]) swirl(list, bone, { at: [s * (x + 0.1), dy, z], normal: [s, 0, -0.5], size, stops: [tone.glow, 0xffffff, tone.glow], turn: s });
    list.tuft('head', { root: [s * 0.17, 1.47, 0.6], dir: unit([s * 1, 0.5, -0.1]), bend: [0, -0.35, 0], face: [0, 0.2, 1], length: 0.24, width: 0.07, flat: 0.34, stops: [tone.fur[1], tone.tint[1]], rings: 6 });
    list.tuft('head', { root: [s * 0.05, 1.45, 0.77], dir: unit([s * 1, 0.55, -0.1]), bend: [0, 0.2, -0.1], face: [0, 0, 1], length: 0.2, width: 0.036, flat: 0.5, stops: [tone.gold[1], tone.gold[2]], rings: 6, sink: 0.05 });
    list.tuft('head', { root: [s * 0.07, 1.16, 0.99], dir: [s * 0.05, -1, 0.05], face: [0, 0, 1], length: 0.07, width: 0.02, flat: 0.9, stops: [0xffffff, 0xffffff], rings: 4, sides: 5 });
  }
  swirl(list, 'neck', { at: [0, 0.86, 0.63], normal: [0, -0.2, 1], size: 0.12, stops: curl });
  list.tuft('head', { root: [0, 1.5, 0.68], dir: [0, 1, -0.34], bend: [0, 0, -0.16], face: [0, 0, 1], length: 0.48, width: 0.058, flat: 0.95, stops: tone.gold, rings: 9, sides: 8, slim: 0.75 });
  gaze(list, field, { from: [0.05, 1.37, 0.7], spread: 0.5, size: 0.056, color: tone.gold[1], slant: 0.2, stretch: 0.98, round: true, lid: [tone.tint[0], tone.tint[1]] });
  list.lens('head', { at: castOnto(field, [0, 1.285, 3], [0, 0, -1]).at, normal: [0, 0.25, 1], size: 0.056, stretch: 0.68, depth: 0.7, color: 0x3a1c18, glow: false });
  const bell = castOnto(field, [0, 1.02, 3], [0, 0, -1]).at;
  for (const normal of [[0, 0, 1], [0, 0, -1]]) list.lens('neck', { at: add(bell, [0, -0.02, 0.06]), normal, size: 0.075, depth: 1, color: tone.gold[1], glow: false });
  list.lens('neck', { at: add(bell, [0, -0.045, 0.128]), normal: [0, -0.3, 1], size: 0.018, stretch: 1.8, depth: 0.4, color: 0x4a2c10, glow: false });
  for (const [x, y, z, size] of [[0, 0.98, -0.66, 0.17], [0.12, 1.12, -0.72, 0.13], [-0.12, 1.12, -0.72, 0.13], [0, 1.24, -0.72, 0.15], [0, 1.4, -0.66, 0.11]]) for (const way of [1, -1]) swirl(list, 'tail', { at: [x + way * 0.035, y, z], normal: [way, 0.1, -0.5], size, stops: curl, turn: way });
  const disc = [0, 1.42, 0.12];
  list.tube('body', { points: Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [disc[0] + Math.sin(a) * 0.62, disc[1] + Math.cos(a) * 0.62, disc[2]]; }), width: () => 0.024, stops: [tone.gold[1], tone.gold[2], tone.gold[1]], glow: true, segments: 48, sides: 6 });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; list.tuft('body', { root: [disc[0] + Math.sin(a) * 0.66, disc[1] + Math.cos(a) * 0.66, disc[2]], dir: [Math.sin(a), Math.cos(a), 0], face: [0, 0, 1], length: k % 2 ? 0.1 : 0.19, width: 0.034, flat: 0.5, stops: [tone.gold[1], tone.gold[2]], glow: true, rings: 3, sides: 5, sink: 0 }); }
  claws(list, pawSpots(spec), { size: 0.07, stops: [tone.gold[0], tone.gold[2]], count: 3, spread: 0.06 });
  return { height: 1.7, spec };
}

export const stripes = (z, y, x) => wave(z * 21 + Math.sin(y * 9 + z * 3) * 1.3 + Math.abs(x) * 3, 5) * clamp01((Math.abs(x) * 2.2 + y - 0.75) * 3);

export function catShapes(spec, { neck, head, snout, jaw, cheek }) {
  return [
    ...quad(spec),
    limb('neck', neck[0], neck[1], neck[2], neck[3], 0.18),
    limb('head', head[0], head[1], head[2], head[3], 0.1, [1.12, 0.95, 1]),
    limb('head', snout[0], snout[1], snout[2], snout[3], 0.07, [1.2, 0.85, 1]),
    ...both((s) => [ball('head', [s * cheek[0], cheek[1], cheek[2]], cheek[3], null, 0.05)]),
    limb('jaw', jaw[0], jaw[1], jaw[2], jaw[3], 0.03, [1.15, 0.7, 1]),
  ];
}

function tigerWarlord(list, tone) {
  const spec = { chest: [0.94, 0.36, 0.35], hip: [0.82, -0.56, 0.255], waist: [0.86, 0.24], width: 0.96, arm: { x: 0.31, elbow: 0.5, reach: 0.1, r: [0.235, 0.15, 0.115] }, leg: { x: 0.23, knee: 0.5, hock: 0.3, r: [0.22, 0.125, 0.08] }, paw: [0.13, 0.11] };
  const shapes = [
    ...catShapes(spec, { neck: [[0, 1.04, 0.52], [0, 1.06, 0.84], 0.27, 0.205], head: [[0, 1.08, 0.94], [0, 1.06, 1.08], 0.215, 0.2], snout: [[0, 1.0, 1.2], [0, 0.98, 1.32], 0.125, 0.105], cheek: [0.075, 0.945, 1.32, 0.07], jaw: [[0, 0.88, 1.08], [0, 0.85, 1.3], 0.1, 0.078] }),
    ball('body', [0, 1.16, 0.24], 0.26, [1.1, 0.9, 1.1], 0.16),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.66, 0.66], [-0.05, 1.6], [-0.98, 1.55]], cell: 0.043, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.44 + normal[1] * 0.32 + (y - 0.8) * 0.14);
    const pale = clamp01((-normal[1] - 0.15) * 2.4) * 0.8 + clamp01((1.0 - y) * 9) * clamp01((z - 1.14) * 8);
    const base = blend(fur, mixStops(tone.pale, 0.5), pale);
    const ring = y < 0.62 ? wave(y * 34 + Math.abs(z), 5) * 0.9 : 0;
    return blend(base, mixStops(tone.dark, 0.3), Math.max(z < 0.86 ? stripes(z, y, x) * (1 - pale) : wave(y * 40 + Math.abs(x) * 24, 4) * clamp01((y - 1.1) * 14), ring * clamp01((Math.abs(x) - 0.14) * 9)) * 0.95);
  } });
  ears(list, [0.15, 1.22, 0.92], { dir: [0.55, 1, -0.25], length: 0.19, width: 0.1, stops: [tone.fur[1], tone.dark[1]], inner: [tone.pale[0], tone.pale[1]], flat: 0.4 });
  gaze(list, field, { from: [0.05, 1.115, 1.05], spread: 0.45, size: 0.064, color: tone.glow, slant: 0.5, stretch: 0.68, lid: [tone.dark[0], tone.dark[0]] });
  list.lens('head', { at: castOnto(field, [0, 1.035, 3], [0, 0, -1]).at, normal: [0, 0.3, 1], size: 0.056, stretch: 0.62, depth: 0.7, color: 0x8a2a2a, glow: false });
  for (const s of SIDES) {
    list.tuft('head', { root: [s * 0.085, 0.93, 1.35], dir: [s * 0.06, -1, 0.14], bend: [0, 0, -0.3], face: [0, 0, 1], length: 0.27, width: 0.036, flat: 0.85, stops: [0xf6e6c8, 0xffffff, 0xffffff], rings: 9, sides: 7, sink: 0.08, slim: 0.6 });
    for (const [dy, reach] of [[0.02, 0.26], [-0.05, 0.3], [-0.13, 0.26], [-0.2, 0.2]]) {
      const from = castOnto(field, [s * 0.9, 1.06 + dy, 0.95], [-s, 0, 0]);
      list.tuft('head', { root: from.at, dir: unit([s * 0.55, dy * 2.4 - 0.1, -1]), bend: [0, 0.05, 0], face: from.normal, length: reach, width: 0.062, flat: 0.4, stops: [tone.pale[0], tone.fur[2], tone.dark[1]], rings: 6 });
    }
    const fore = s > 0 ? 'pawL' : 'pawR';
    for (const [y, reach] of [[0.5, 0.42], [0.37, 0.34], [0.26, 0.26]]) {
      list.tuft(fore, { root: [s * 0.39, y, 0.38], dir: unit([s * 0.5, 0.62, -0.95]), bend: [0, 0.26, 0.05], face: [1, 0, 0], length: reach, width: 0.062, flat: 0.34, stops: tone.horn, rings: 7, sides: 7, slim: 0.6 });
      list.tuft(fore, { root: [s * 0.405, y, 0.38], dir: unit([s * 0.5, 0.62, -0.95]), bend: [0, 0.26, 0.05], face: [1, 0, 0], length: reach * 0.84, width: 0.018, flat: 1.6, stops: [tone.flame[2], tone.flame[3]], glow: true, rings: 6, sides: 5, slim: 0.6 });
    }
    for (const [x, z, lift, reach] of [[0.24, 0.26, 1.28, 0.44], [0.34, 0.12, 1.16, 0.36], [0.2, 0.02, 1.2, 0.34]]) list.tuft('body', { root: [s * x, lift - 0.08, z], dir: unit([s * 0.62, 1, -0.6]), bend: [0, 0.12, -0.16], face: [1, 0, 0.4], length: reach, width: 0.075, flat: 0.6, stops: tone.horn, rings: 7, sides: 7, slim: 0.68 });
  }
  const tail = [[0, 0.9, -0.76], [0, 0.78, -1.06], [0, 0.92, -1.36], [0, 1.24, -1.44], [0, 1.44, -1.3]];
  list.tube('tail', { points: tail, width: (t) => 0.072 - t * 0.012, stops: [tone.fur[1], tone.dark[0], tone.fur[1], tone.dark[0], tone.fur[2], tone.dark[0], tone.fur[1], tone.dark[0]], segments: 26, sides: 8 });
  for (let k = 0; k < 7; k++) { const a = (k / 6) * TAU; const core = k === 6; list.tuft('tail', { root: [0, 1.4, -1.33], dir: unit([core ? 0 : Math.cos(a) * 0.5, 1, core ? 0.4 : 0.4 + Math.sin(a) * 0.5]), bend: [0, 0.3, 0], face: [0, 0, 1], length: core ? 0.46 : 0.32, width: 0.06, flat: 0.8, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, rings: 7 }); }
  claws(list, pawSpots(spec), { size: 0.17, stops: [0x1c1412, 0xf0e0c4], count: 4, spread: 0.062 });
  return { height: 1.55, spec };
}

function tigerCelestial(list, tone) {
  const spec = { chest: [1.02, 0.34, 0.265], hip: [0.98, -0.52, 0.22], waist: [1, 0.185], width: 0.92, arm: { x: 0.215, elbow: 0.6, reach: 0.04, r: [0.165, 0.098, 0.07] }, leg: { x: 0.19, knee: 0.6, hock: 0.34, r: [0.185, 0.094, 0.056] }, paw: [0.092, 0.09] };
  const shapes = catShapes(spec, { neck: [[0, 1.12, 0.46], [0, 1.34, 0.66], 0.2, 0.155], head: [[0, 1.42, 0.74], [0, 1.41, 0.86], 0.178, 0.165], snout: [[0, 1.35, 0.97], [0, 1.335, 1.07], 0.1, 0.084], cheek: [0.06, 1.305, 1.07, 0.056], jaw: [[0, 1.25, 0.88], [0, 1.235, 1.04], 0.078, 0.06] });
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.5, 0.5], [-0.05, 1.8], [-0.9, 1.3]], cell: 0.038, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.5 + normal[1] * 0.34);
    const mark = z < 0.68 || y < 1.2 ? stripes(z, y - 0.12, x) * clamp01((normal[1] + 0.55) * 3) : wave(y * 44 + Math.abs(x) * 26, 4) * clamp01((y - 1.45) * 16);
    const ring = y < 0.66 ? wave(y * 34, 5) * clamp01((Math.abs(x) - 0.1) * 9) * 0.8 : 0;
    return blend(fur, mixStops(tone.tint, 0.3 + normal[1] * 0.2), Math.max(mark, ring) * 0.95);
  } });
  ears(list, [0.12, 1.53, 0.72], { dir: [0.5, 1, -0.2], length: 0.17, width: 0.085, stops: [tone.fur[2], tone.tint[1]], inner: [tone.tint[1], tone.pale[1]], flat: 0.4 });
  gaze(list, field, { from: [0.04, 1.445, 0.82], spread: 0.5, size: 0.055, color: tone.glow, slant: 0.34, stretch: 0.8, lid: [tone.tint[0], tone.tint[0]] });
  list.lens('head', { at: castOnto(field, [0, 1.375, 3], [0, 0, -1]).at, normal: [0, 0.3, 1], size: 0.045, stretch: 0.62, depth: 0.7, color: 0xe08a94, glow: false });
  const crest = castOnto(field, [0, 1.535, 3], [0, 0, -1]);
  list.lens('head', { at: crest.at, normal: crest.normal, size: 0.03, stretch: 1.9, depth: 0.6, color: tone.glow });
  for (const s of SIDES) {
    for (const [dy, reach] of [[0, 0.2], [-0.07, 0.24], [-0.14, 0.2]]) {
      const from = castOnto(field, [s * 0.9, 1.4 + dy, 0.75], [-s, 0, 0]);
      list.tuft('head', { root: from.at, dir: unit([s * 0.5, dy * 2 - 0.15, -1]), bend: [0, 0.05, 0], face: from.normal, length: reach, width: 0.05, flat: 0.4, stops: [tone.fur[2], tone.fur[1], tone.tint[1]], rings: 6 });
    }
    for (let tier = 0; tier < 3; tier++) for (let k = 0; k < 7 - tier; k++) {
      const f = k / (6 - tier);
      const way = unit([s * (0.5 + f * 0.45), 1.05 - f * 0.95, -0.5 - f * 0.35]);
      list.tuft(s > 0 ? 'wingL' : 'wingR', { root: [s * (0.17 + tier * 0.012), 1.16 - f * 0.05, 0.28 - f * 0.1 + tier * 0.03], dir: way, bend: [s * 0.12, 0.2, -0.14], face: [s * 0.9, 0.15, 0.5], length: [1.2, 0.8, 0.46][tier] * (1 - f * 0.3), width: [0.1, 0.09, 0.075][tier], flat: 0.16, stops: tier ? [tone.fur[2], 0xffffff, tone.plume[1]] : [0xffffff, tone.plume[1], tone.plume[2], tone.plume[3]], rings: 8, sides: 6, slim: 0.48 });
    }
  }
  const tail = [[0, 1.04, -0.7], [0.03, 0.92, -1.02], [-0.02, 1.08, -1.36], [0.04, 1.44, -1.5], [0, 1.74, -1.36]];
  list.tube('tail', { points: tail, width: (t) => 0.056 - t * 0.008, stops: [tone.fur[1], tone.tint[1], tone.fur[2], tone.tint[1], tone.fur[2], tone.tint[1], tone.fur[2], tone.tint[0]], segments: 28, sides: 8 });
  swirl(list, 'tail', { at: [0, 1.8, -1.32], normal: [1, 0, 0], size: 0.13, stops: [tone.plume[2], tone.plume[1], 0xffffff] });
  claws(list, pawSpots(spec), { size: 0.08, stops: [tone.tint[0], 0xffffff], count: 3, spread: 0.05 });
  return { height: 1.8, spec };
}

export function birdShapes({ body, chest, neck, head, leg }) {
  return [
    limb('body', body[0], body[1], body[2], body[3], 0.16, [0.94, 1, 1]),
    ball('body', chest[0], chest[1], null, 0.14),
    limb('neck', neck[0], neck[1], neck[2], neck[3], 0.12),
    limb('head', head[0], head[1], head[2], head[3], 0.08, [1.05, 0.96, 1]),
    ...both((s) => {
      const name = s > 0 ? 'L' : 'R';
      return [limb(`leg${name}`, [s * leg.x * 0.8, leg.top, leg.z], [s * leg.x, leg.knee, leg.z + 0.06], leg.r[0], leg.r[1], 0.1)];
    }),
  ];
}

export function talons(list, { x, z, knee, size, stops, width }) {
  for (const s of SIDES) {
    const foot = s > 0 ? 'footL' : 'footR';
    list.tube(foot, { points: [[s * x, knee, z + 0.06], [s * x, knee * 0.5, z - 0.02], [s * x, 0.05, z + 0.02]], width: () => width, stops: [stops[0], stops[1]], segments: 8, sides: 7 });
    for (const [angle, reach] of [[-0.5, 1], [0, 1.15], [0.5, 1], [Math.PI, 0.8]]) {
      const dir = [Math.sin(angle), 0, Math.cos(angle)];
      const tip = [s * x + dir[0] * size * reach, 0.045, z + 0.02 + dir[2] * size * reach];
      list.tube(foot, { points: [[s * x, 0.06, z + 0.02], [(s * x + tip[0]) / 2, 0.085, (z + 0.02 + tip[2]) / 2], tip], width: (t) => width * (0.95 - t * 0.25), stops: [stops[0], stops[1]], segments: 6, sides: 6 });
      list.tuft(foot, { root: tip, dir: unit([dir[0], 0.2, dir[2]]), bend: [0, -0.55, 0], face: [0, 1, 0], length: size * 0.55, width: width * 0.8, flat: 0.95, stops: [0x14100e, stops[2]], rings: 5, sides: 6, sink: 0.25 });
    }
  }
}

export function wingBlades(list, { root, tiers, swing, face, tone }) {
  for (const s of SIDES) tiers.forEach(({ count, length, width, stops, glow = false, shift = 0 }) => {
    for (let k = 0; k < count; k++) {
      const f = k / (count - 1);
      const [x, y, z] = swing(f);
      list.tuft(s > 0 ? 'wingL' : 'wingR', { root: [s * (root[0] + shift), root[1] - f * root[3], root[2] - f * root[4]], dir: unit([s * x, y, z]), bend: [s * 0.06, tone.bend, -0.1], face: [s * face[0], face[1], face[2]], length: length * (1 - Math.abs(f - 0.35) * 0.42), width, flat: 0.18, stops, glow, rings: 8, sides: 6, slim: 0.42 });
    }
  });
}

function owlWarlord(list, tone) {
  const shapes = birdShapes({ body: [[0, 0.98, 0.06], [0, 0.78, -0.24], 0.27, 0.2], chest: [[0, 1.04, 0.16], 0.25], neck: [[0, 1.18, 0.14], [0, 1.38, 0.2], 0.2, 0.16], head: [[0, 1.5, 0.22], [0, 1.49, 0.32], 0.17, 0.15], leg: { x: 0.16, top: 0.78, knee: 0.44, z: 0, r: [0.145, 0.07] } });
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.45, 0.45], [0.3, 1.8], [-0.6, 0.65]], cell: 0.036, paint: ({ at: [x, y, z], normal }) => {
    const plume = mixStops(tone.fur, 0.38 + normal[1] * 0.34);
    const row = clamp01(normal[2] * 1.6) * clamp01((1.3 - y) * 6);
    const scale = Math.sin(y * 48 + Math.cos(x * 36) * 1.1) > 0.1 ? 0.85 : 0.2;
    const mask = clamp01((z - 0.26) * 8) * clamp01((y - 1.36) * 9);
    return blend(blend(plume, mixStops([tone.fur[0], tone.pale[0]], scale), row * 0.85), mixStops(tone.pale, 0.6), mask * 0.8);
  } });
  const beak = castOnto(field, [0, 1.475, 3], [0, 0, -1]).at;
  list.tube('head', { points: [add(beak, [0, 0.03, -0.05]), add(beak, [0, 0.045, 0.08]), add(beak, [0, 0, 0.17]), add(beak, [0, -0.1, 0.18])], width: (t) => 0.066 * (1 - t) ** 0.55, stops: tone.horn.slice().reverse().slice(0, 2).concat(tone.horn[0]), segments: 16, sides: 8 });
  list.tuft('jaw', { root: add(beak, [0, -0.035, -0.02]), dir: [0, -0.25, 1], bend: [0, -0.15, 0], face: [0, 1, 0], length: 0.13, width: 0.036, flat: 0.6, stops: [tone.horn[1], tone.horn[0]], rings: 5 });
  gaze(list, field, { from: [0.04, 1.53, 0.28], spread: 0.6, size: 0.062, color: tone.glow, slant: 0.55, stretch: 0.72, lid: [tone.dark[0], tone.horn[2]] });
  for (const s of SIDES) {
    for (const [x, y, z, reach, up] of [[0.05, 1.63, 0.2, 0.42, 0.75], [0.1, 1.6, 0.16, 0.36, 0.5], [0.13, 1.54, 0.12, 0.3, 0.2]]) list.tuft('head', { root: [s * x, y, z], dir: unit([s * 0.3, up, -1]), bend: [s * 0.04, 0.2, 0], face: [1, 0, 0.3], length: reach, width: 0.05, flat: 0.4, stops: [tone.fur[1], tone.flame[1], tone.flame[3]], rings: 7 });
    list.rock(s > 0 ? 'wingL' : 'wingR', { at: [s * 0.3, 1.2, 0.08], size: 0.2, turn: s, stops: [tone.dark[0], tone.dark[1], tone.horn[2]], rand: makeRandom(5) });
  }
  wingBlades(list, { root: [0.27, 1.2, 0.06, 0.12, 0.2], tone: { bend: 0.1 }, face: [1, 0.1, 0.35], swing: (f) => [0.85 - f * 0.5, 0.75 - f * 1.35, -0.6 - f * 0.35], tiers: [
    { count: 8, length: 1.3, width: 0.1, stops: [tone.dark[0], tone.fur[0], tone.fur[1], tone.horn[2]] },
    { count: 8, length: 1.34, width: 0.03, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, shift: 0.03 },
    { count: 7, length: 0.82, width: 0.095, stops: [tone.fur[0], tone.fur[1], tone.fur[2]], shift: 0.03 },
    { count: 6, length: 0.46, width: 0.085, stops: [tone.dark[1], tone.fur[1], tone.pale[0]], shift: 0.05 },
  ] });
  for (let k = 0; k < 7; k++) { const f = k / 3 - 1; list.tuft('tail', { root: [f * 0.07, 0.76, -0.36], dir: unit([f * 0.55, -0.16, -1]), bend: [f * 0.1, 0.02, 0], face: [0, 1, 0.2], length: 0.74 - Math.abs(f) * 0.14, width: 0.075, flat: 0.2, stops: [tone.dark[1], tone.fur[0], tone.fur[1], tone.flame[2]], rings: 7, slim: 0.42 }); }
  talons(list, { x: 0.16, z: 0, knee: 0.46, size: 0.15, width: 0.042, stops: [0x3a3230, 0x8a7a68, 0xf0e2c8] });
  return { height: 1.8, bird: true };
}

function owlCelestial(list, tone) {
  const shapes = birdShapes({ body: [[0, 0.98, 0.04], [0, 0.9, -0.26], 0.2, 0.13], chest: [[0, 1, 0.1], 0.19], neck: [[0, 1.1, 0.12], [0, 1.52, 0.2], 0.13, 0.072], head: [[0, 1.63, 0.23], [0, 1.625, 0.3], 0.108, 0.095], leg: { x: 0.1, top: 0.84, knee: 0.52, z: -0.02, r: [0.1, 0.042] } });
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.35, 0.35], [0.4, 1.8], [-0.5, 0.5]], cell: 0.031, paint: ({ at: [x, y, z], normal }) => {
    const plume = mixStops(tone.fur, 0.5 + normal[1] * 0.34);
    const row = Math.sin(y * 62 + Math.cos(x * 50) * 1.1) > 0.25 ? 0.45 : 0;
    return blend(plume, mixStops(tone.plume, 0.45), Math.max(row * clamp01(normal[2] * 1.5) * clamp01((1.34 - y) * 6), clamp01((y - 1.3) * 3) * 0.25));
  } });
  const beak = castOnto(field, [0, 1.605, 3], [0, 0, -1]).at;
  list.tuft('head', { root: add(beak, [0, 0.01, -0.02]), dir: [0, -0.12, 1], bend: [0, -0.3, 0], face: [0, 1, 0], length: 0.16, width: 0.034, flat: 0.9, stops: [tone.gold[1], tone.gold[0]], rings: 6 });
  gaze(list, field, { from: [0.02, 1.645, 0.27], spread: 0.95, size: 0.04, color: tone.gold[1], slant: 0.3, stretch: 0.9, round: true, lid: [tone.tint[0], tone.tint[1]] });
  for (let k = 0; k < 5; k++) {
    const f = k / 2 - 1;
    const root = [f * 0.045, 1.72, 0.2];
    const way = unit([f * 0.5, 1, -0.55 - Math.abs(f) * 0.1]);
    const reach = 0.4 - Math.abs(f) * 0.08;
    list.tube('head', { points: [root, add(root, way, reach * 0.55), add(add(root, way, reach), [0, 0.02, -0.08])], width: () => 0.009, stops: [tone.gold[1], tone.gold[2]], segments: 8, sides: 5 });
    for (const normal of [[0, 0, 1], [0, 0, -1]]) list.lens('head', { at: add(add(root, way, reach), [0, 0.03, -0.08]), normal, size: 0.036, stretch: 1.4, depth: 0.6, color: k % 2 ? tone.plume[2] : tone.glow });
  }
  wingBlades(list, { root: [0.16, 1.12, 0.06, 0.1, 0.16], tone: { bend: 0.24 }, face: [0.55, 0.2, 1], swing: (f) => [0.95 - f * 0.1, 1.05 - f * 1.3, -0.35 - f * 0.3], tiers: [
    { count: 9, length: 1.22, width: 0.092, stops: [0xffffff, tone.plume[1], tone.plume[2], tone.plume[3]] },
    { count: 8, length: 0.8, width: 0.088, stops: [tone.fur[2], 0xffffff, tone.plume[1]], shift: 0.02 },
    { count: 6, length: 0.44, width: 0.075, stops: [tone.fur[1], tone.gold[2], tone.gold[1]], shift: 0.035 },
  ] });
  for (let k = 0; k < 9; k++) {
    const f = k / 4 - 1;
    const root = [f * 0.05, 0.92, -0.34];
    const long = 1.5 - Math.abs(f) * 0.3;
    const points = [root, add(root, [f * 0.34, 0.1, -0.4], long * 0.7), add(root, [f * 0.66, -0.18, -0.85], long * 0.85), add(root, [f * 0.86, -0.34, -1.12], long)];
    list.tube('tail', { points, width: (t) => 0.02 * (1 - t * 0.5), stops: [tone.gold[1], tone.plume[1], tone.plume[2]], segments: 16, sides: 5 });
    for (let n = 2; n < 9; n++) {
      const t = n / 9;
      const at = points[Math.min(3, Math.round(t * 3))].map((value, i) => { const q = t * 3; const i0 = Math.min(2, Math.floor(q)); return points[i0][i] + (points[i0 + 1][i] - points[i0][i]) * (q - i0); });
      for (const s of SIDES) list.tuft('tail', { root: at, dir: unit([s * 0.8 + f * 0.3, 0.1, -0.7]), bend: [0, 0, -0.2], face: [0, 1, 0.1], length: 0.13 + t * 0.07, width: 0.026, flat: 0.25, stops: [tone.plume[1], tone.plume[2], tone.plume[3]], rings: 4, sides: 5 });
    }
    const end = points[3];
    for (const [size, color, lift] of [[0.12, tone.plume[3], 0], [0.085, tone.gold[1], 0.012], [0.055, tone.glow, 0.022]]) list.lens('tail', { at: add(end, [0, 0.02 + lift, 0]), normal: [0, 1, 0.35], along: [0, 0.35, -1], size, stretch: 1.35, depth: 0.16, color, glow: color !== tone.plume[3] });
  }
  const moon = [0, 1.56, -0.12];
  list.tube('body', { points: Array.from({ length: 25 }, (_, i) => { const a = -2.25 + (i / 24) * 4.5; return [moon[0] + Math.sin(a + 2.5) * 0.48, moon[1] + Math.cos(a + 2.5) * 0.48, moon[2]]; }), width: (t) => 0.005 + 0.066 * Math.sin(Math.PI * t) ** 1.3, stops: [tone.gold[2], 0xffffff, tone.gold[2]], glow: true, segments: 40, sides: 7 });
  talons(list, { x: 0.1, z: -0.02, knee: 0.54, size: 0.1, width: 0.023, stops: [tone.gold[0], tone.gold[1], tone.gold[2]] });
  return { height: 2, bird: true };
}

export const APEXES = {
  fox: { warlord: foxWarlord, celestial: foxCelestial },
  corgi: { warlord: dogWarlord, celestial: dogCelestial },
  tiger: { warlord: tigerWarlord, celestial: tigerCelestial },
  owl: { warlord: owlWarlord, celestial: owlCelestial },
};
