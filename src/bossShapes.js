import { PartList, add, mixStops, unit } from './petShapes.js';
import { makeRandom } from './random.js';
import { bodyPart, castOnto, softField } from './softBody.js';

const FUR_REACH = 6;
const both = (make) => [make(1), make(-1)];

const BEAR = {
  fur: [0x2e211c, 0x54392c, 0x8a6248],
  mane: [0x241815, 0x4c3128, 0x9c6e4e],
  muzzle: [0x9a7656, 0xd8b890],
  stone: [0x565b60, 0x868d90, 0xb4bbb6],
  moss: [0x3c6a34, 0x78a84c],
  glow: 0xffa030,
};

const bearShapes = () => [
  { bone: 'body', a: [0, 1.72, -1.15], b: [0, 1.95, 0.15], r: [0.88, 0.98], squash: [1, 0.95, 1], melt: 0.3 },
  { bone: 'body', a: [0, 2.15, 0.35], b: [0, 2.42, 0.62], r: [0.86, 0.66], melt: 0.35 },
  { bone: 'body', a: [0, 1.45, 0.4], b: [0, 1.5, -0.8], r: [0.74, 0.76], melt: 0.3 },
  { bone: 'head', a: [0, 2.2, 0.95], b: [0, 2.22, 1.5], r: [0.64, 0.58], melt: 0.3 },
  { bone: 'head', a: [0, 2.34, 1.55], b: [0, 2.28, 1.72], r: [0.56, 0.5], squash: [1.08, 0.95, 1], melt: 0.16 },
  { bone: 'head', a: [0, 2.08, 1.95], b: [0, 2.05, 2.28], r: [0.31, 0.25], squash: [1.08, 0.86, 1], melt: 0.18 },
  { bone: 'jaw', a: [0, 1.82, 1.8], b: [0, 1.78, 2.14], r: [0.24, 0.18], squash: [1.05, 0.7, 1], melt: 0.06 },
  ...both((s) => ({ bone: 'head', a: [s * 0.24, 2.58, 1.9], b: [s * 0.42, 2.66, 1.72], r: [0.14, 0.15], melt: 0.14 })),
  ...both((s) => ({ bone: 'head', a: [s * 0.46, 2.72, 1.42], b: [s * 0.54, 2.9, 1.38], r: [0.2, 0.17], squash: [1, 1, 0.6], melt: 0.08 })),
  ...both((s) => ({ bone: s > 0 ? 'armL' : 'armR', a: [s * 0.62, 2, 0.5], b: [s * 0.86, 1.12, 0.6], r: [0.58, 0.44], melt: 0.24 })),
  ...both((s) => ({ bone: s > 0 ? 'pawL' : 'pawR', a: [s * 0.86, 1.12, 0.6], b: [s * 0.86, 0.34, 0.72], r: [0.42, 0.38], melt: 0.14 })),
  ...both((s) => ({ bone: s > 0 ? 'pawL' : 'pawR', a: [s * 0.86, 0.24, 0.74], b: [s * 0.86, 0.2, 1.06], r: [0.34, 0.27], squash: [1.15, 0.78, 1], melt: 0.1 })),
  ...both((s) => ({ bone: s > 0 ? 'legL' : 'legR', a: [s * 0.52, 1.5, -1.15], b: [s * 0.72, 0.72, -1.1], r: [0.64, 0.42], melt: 0.24 })),
  ...both((s) => ({ bone: s > 0 ? 'footL' : 'footR', a: [s * 0.72, 0.7, -1.12], b: [s * 0.72, 0.26, -1.1], r: [0.38, 0.33], melt: 0.12 })),
  ...both((s) => ({ bone: s > 0 ? 'footL' : 'footR', a: [s * 0.72, 0.2, -1.1], b: [s * 0.72, 0.17, -0.74], r: [0.3, 0.25], squash: [1.1, 0.8, 1], melt: 0.1 })),
  { bone: 'body', a: [0, 1.95, -1.95], b: [0, 1.98, -2.08], r: [0.2, 0.17], melt: 0.1 },
];

export function bearParts() {
  const list = new PartList();
  const shapes = bearShapes();
  const field = softField(shapes);
  const rand = makeRandom(91);
  bodyPart(list, shapes, {
    limits: [[-1.55, 1.55], [-0.1, 3.3], [-2.4, 2.7]],
    cell: 0.075,
    paint: ({ at: [x, y, z], normal }) => {
      const fur = mixStops(BEAR.fur, 0.34 + normal[1] * 0.3 + (y - 1.4) * 0.14);
      const snout = Math.hypot(x / 0.34, (y - 2.02) / 0.3, (z - 2.28) / 0.44);
      const pale = Math.min(1, Math.max(0, (1.25 - snout) / 0.4));
      return fur.map((value, i) => value + (mixStops(BEAR.muzzle, (normal[1] + 1) / 2)[i] - value) * pale);
    },
  });
  for (let row = 0; row < 7; row++) {
    const k = row / 6;
    const count = 17;
    for (let i = 0; i < count; i++) {
      const angle = ((i + (row % 2) * 0.5) / count - 0.5) * 4.6;
      const center = [0, 2.16 - k * 0.1, 1.12 - k * 1.5];
      const out = [Math.sin(angle), Math.cos(angle), 0];
      const { at, normal } = castOnto(field, add(center, out, 3), out.map((value) => -value));
      const size = (0.62 + rand() * 0.2) * (1 - k * 0.3);
      if (Math.hypot(...at) > FUR_REACH) continue;
      list.tuft('body', { root: at, dir: unit([normal[0] * 0.5, normal[1] * 0.4 - 0.25, -0.75]), bend: [0, -0.1, -0.1], face: normal, length: size, width: 0.2, flat: 0.4, stops: BEAR.mane });
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const { at, normal } = castOnto(field, [side * 2.2, 2.25 - i * 0.16, 1.5 - i * 0.05], [-side, 0, 0]);
      if (Math.hypot(...at) > FUR_REACH) continue;
      list.tuft('head', { root: at, dir: unit([side * 0.6, -0.5, -0.5]), bend: [0, -0.12, -0.05], face: normal, length: 0.5, width: 0.15, flat: 0.4, stops: BEAR.mane });
    }
    const arm = side > 0 ? 'armL' : 'armR';
    for (const [dx, y, z, size, turn] of [[1.02, 2.42, 0.42, 0.52, 0.2], [1.16, 1.98, 0.5, 0.44, -0.3], [0.72, 2.78, 0.28, 0.44, 0.7], [1.14, 2.22, 0.02, 0.38, 1.1], [1.12, 1.62, 0.62, 0.34, 0.5]]) {
      list.rock(arm, { at: [side * dx, y, z], size, turn: turn * side, stops: BEAR.stone, rand });
      if (y > 2.1) for (let k = 0; k < 7; k++) list.tuft(arm, { root: [side * dx + Math.cos(k * 2.4) * size * 0.2, y + size * 0.36, z + Math.sin(k * 2.4) * size * 0.22], dir: unit([Math.cos(k * 2.4) * 0.9, 0.5, Math.sin(k * 2.4) * 0.9]), bend: [0, -0.35, 0], face: [0, 1, 0], length: size * 0.52, width: size * 0.15, flat: 0.5, stops: BEAR.moss, rings: 5 });
    }
    for (const [x, y, z, bone, reach] of [[0.86, 0.14, 1.28, side > 0 ? 'pawL' : 'pawR', 0.46], [0.72, 0.12, -0.52, side > 0 ? 'footL' : 'footR', 0.34]]) for (const k of [-1.5, -0.5, 0.5, 1.5]) list.tuft(bone, { root: [side * x + k * 0.15, y, z], dir: [k * 0.06, 0.12, 1], bend: [0, -0.3, 0], face: [0, 1, 0], length: reach, width: 0.07, flat: 0.9, stops: [0x2a2420, 0xe8dcc4], sink: 0.2, rings: 5 });
    const eye = castOnto(field, [side * 0.25, 2.4, 3.2], [0, 0, -1]);
    list.lens('head', { at: eye.at, normal: eye.normal, size: 0.11, stretch: 0.66, depth: 0.5, along: [side * -0.35, 1, 0], color: BEAR.glow });
    list.tuft('head', { root: add(eye.at, [-side * 0.1, 0.06, 0.03]), dir: unit([side, 0.42, -0.2]), bend: [0, 0.05, -0.1], face: [0, 0.3, 1], length: 0.34, width: 0.07, stops: [0x1c1310, 0x2e211c], sink: 0 });
    list.tuft('jaw', { root: [side * 0.16, 1.86, 2.12], dir: [side * 0.1, 1, 0.1], bend: [0, 0, -0.06], face: [0, 0, 1], length: 0.3, width: 0.055, flat: 0.9, stops: [0xf2e8d0, 0xffffff], rings: 5 });
    list.tuft('head', { root: [side * 0.19, 1.94, 2.3], dir: [side * 0.05, -1, 0.05], bend: [0, 0, -0.05], face: [0, 0, 1], length: 0.3, width: 0.06, flat: 0.9, stops: [0xf2e8d0, 0xffffff], rings: 5 });
    for (let k = 0; k < 3; k++) list.lens('body', { at: castOnto(field, [side * 2.2, 1.5 + k * 0.3, -1.3 + k * 0.12], [-side, 0, 0]).at, normal: [side, 0, 0], size: 0.065, stretch: 4, along: [0, 0.5, 1], depth: 0.3, color: BEAR.glow });
  }
  const nose = castOnto(field, [0, 2.16, 3.4], [0, 0, -1]);
  list.lens('head', { at: nose.at, normal: nose.normal, size: 0.14, stretch: 0.68, depth: 0.6, color: 0x17110f, glow: false });
  for (const [x, z, size] of [[0, -0.55, 0.42], [-0.35, -0.95, 0.34], [0.36, -0.9, 0.36], [0.02, -1.35, 0.3]]) {
    const { at } = castOnto(field, [x, 4, z], [0, -1, 0]);
    list.rock('body', { at: [at[0], at[1] + size * 0.12, at[2]], size, turn: x * 3 + z, stops: BEAR.stone, rand });
  }
  const top = castOnto(field, [0.1, 4, -0.15], [0, -1, 0]).at;
  for (const [dx, dz, length] of [[0, 0, 0.62], [0.16, -0.1, 0.46], [-0.16, 0.05, 0.5]]) list.tuft('body', { root: add(top, [dx, 0, dz]), dir: unit([dx * 1.4, 1, dz]), bend: [dx, -0.1, 0], face: [0, 0, 1], length, width: 0.11, stops: BEAR.moss });
  return list.parts;
}

const DRAGON = {
  back: [0x0f3d46, 0x1c6a68, 0x3fa58a],
  belly: [0xd9b872, 0xfff0c4],
  mane: [0xb8442a, 0xf08a34, 0xffd870],
  horn: [0xa8824a, 0xfff2cc],
  glow: 0x9ffcf0,
  eye: 0xffe070,
};
export const DRAGON_LENGTH = 15;

const girth = (k) => {
  const neck = 0.3 + 0.26 * Math.min(1, k / 0.22);
  const tail = Math.max(0, (k - 0.42) / 0.58);
  return neck * (1 - tail ** 1.25) + 0.035 * tail;
};

const headShapes = () => [
  { bone: 'head', a: [0, 0.02, -0.25], b: [0, 0.12, 0.35], r: [0.36, 0.42], melt: 0.2 },
  { bone: 'head', a: [0, 0.14, 0.45], b: [0, 0.1, 1.05], r: [0.35, 0.25], squash: [1, 0.78, 1], melt: 0.2 },
  { bone: 'head', a: [0, 0.1, 1.05], b: [0, 0.08, 1.42], r: [0.25, 0.22], squash: [1.1, 0.72, 1], melt: 0.14 },
  ...both((s) => ({ bone: 'head', a: [s * 0.1, 0.22, 1.42], b: [s * 0.14, 0.25, 1.36], r: [0.095, 0.1], melt: 0.1 })),
  ...both((s) => ({ bone: 'head', a: [s * 0.2, 0.4, 0.62], b: [s * 0.36, 0.5, 0.3], r: [0.1, 0.13], melt: 0.12 })),
  ...both((s) => ({ bone: 'head', a: [s * 0.3, -0.06, 0.3], b: [s * 0.3, -0.1, 0.1], r: [0.2, 0.2], melt: 0.14 })),
  { bone: 'jaw', a: [0, -0.22, 0.2], b: [0, -0.36, 0.85], r: [0.24, 0.16], squash: [1, 0.72, 1], melt: 0.06 },
  { bone: 'jaw', a: [0, -0.36, 0.85], b: [0, -0.37, 1.2], r: [0.16, 0.14], squash: [1.1, 0.7, 1], melt: 0.08 },
];

const limbShapes = (s, z, y) => [
  { bone: 'limb', a: [s * 0.34, y, z], b: [s * 0.74, y - 0.22, z - 0.18], r: [0.25, 0.17], melt: 0.1 },
  { bone: 'limb', a: [s * 0.74, y - 0.22, z - 0.18], b: [s * 0.86, y - 0.66, z + 0.2], r: [0.16, 0.11], melt: 0.06 },
  { bone: 'limb', a: [s * 0.86, y - 0.7, z + 0.2], b: [s * 0.88, y - 0.76, z + 0.36], r: [0.14, 0.12], squash: [1.2, 0.8, 1], melt: 0.05 },
];

export const DRAGON_LIMBS = [0.2, 0.2, 0.52, 0.52].map((k, i) => ({ k, side: i % 2 ? -1 : 1 }));

export function dragonParts() {
  const list = new PartList();
  const rings = [];
  const count = 150;
  const sides = 20;
  for (let i = 0; i <= count; i++) {
    const k = i / count;
    const radius = girth(k);
    rings.push(
      Array.from({ length: sides }, (_, n) => {
        const angle = (n / sides) * Math.PI * 2;
        const x = Math.sin(angle);
        const y = Math.cos(angle);
        const under = y < -0.5;
        const scaleTone = ((i + (n % 2)) % 2) * 0.16 - 0.08;
        const ridge = under ? 1 - ((i % 3) / 3) * 0.035 : 1 + scaleTone * 0.12;
        return { at: [x * radius * ridge, y * radius * 1.08 * ridge, -k * DRAGON_LENGTH], normal: [x, y, 0], tint: under ? mixStops(DRAGON.belly, i % 3 ? 0.8 : 0.1) : mixStops(DRAGON.back, 0.46 - y * 0.34 + scaleTone) };
      }),
    );
  }
  list.grid('spine', false, rings);
  for (let i = 0; i < 46; i++) {
    const k = 0.02 + (i / 45) * 0.94;
    const radius = girth(k);
    const size = (0.42 + radius * 0.95) * (i % 2 ? 0.86 : 1);
    list.tuft('spine', { root: [0, radius * 1.05, -k * DRAGON_LENGTH], dir: [0, 0.85, -0.75], bend: [0, 0.05, -0.35], face: [1, 0, 0], length: size, width: 0.13 + radius * 0.16, flat: 0.45, stops: DRAGON.mane });
    if (i % 3 === 0 && k < 0.8) for (const side of [-1, 1]) list.lens('spine', { at: [side * radius * 0.97, radius * 0.22, -k * DRAGON_LENGTH], normal: [side, 0.25, 0], along: [0, 0, 1], size: 0.055 + radius * 0.09, stretch: 1.7, depth: 0.35, color: DRAGON.glow });
  }
  for (let i = 0; i < 9; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const core = i === 8;
    list.tuft('spine', { root: [0, 0, -DRAGON_LENGTH * 0.965], dir: unit([core ? 0 : Math.sin(angle) * 0.5, core ? 0 : Math.cos(angle) * 0.65, -1]), bend: [0, 0.14, -0.1], face: [1, 0, 0], length: core ? 1.7 : 1.15, width: 0.17, stops: DRAGON.mane });
  }
  const shapes = headShapes();
  const field = softField(shapes);
  bodyPart(list, shapes, {
    limits: [[-0.85, 0.85], [-0.75, 0.85], [-0.75, 1.85]],
    cell: 0.05,
    paint: ({ at: [x, y, z], normal }) => (y < -0.12 || (z > 0.5 && y < 0.02) ? mixStops(DRAGON.belly, 0.4 + normal[1] * 0.3) : mixStops(DRAGON.back, 0.42 + normal[1] * 0.42)),
  });
  for (const side of [-1, 1]) {
    const eye = castOnto(field, [side * 1.2, 0.3, 0.62], [-side, 0, -0.12]);
    list.lens('head', { at: eye.at, normal: eye.normal, size: 0.1, stretch: 0.66, depth: 0.45, along: [0, 1, -0.3], color: DRAGON.eye });
    list.lens('head', { at: add(eye.at, eye.normal, 0.036), normal: eye.normal, size: 0.045, stretch: 1.3, depth: 0.5, along: [0, 1, 0], color: 0x1a1410, glow: false });
    list.tuft('head', { root: [side * 0.2, 0.46, 0.1], dir: unit([side * 0.42, 0.75, -0.75]), bend: [side * 0.1, 0.32, -0.15], face: [1, 0, 0], length: 1.45, width: 0.09, flat: 0.95, stops: DRAGON.horn, rings: 9, slim: 0.6 });
    list.tuft('head', { root: [side * 0.44, 0.98, -0.44], dir: unit([side * 0.85, 0.5, -0.1]), bend: [0, 0.3, 0], face: [0, 0, 1], length: 0.6, width: 0.06, flat: 0.95, stops: DRAGON.horn, rings: 6 });
    list.tuft('head', { root: [side * 0.36, 0.78, -0.24], dir: unit([side * 0.35, 0.5, 0.7]), bend: [0, 0.3, 0], face: [1, 0, 0], length: 0.48, width: 0.055, flat: 0.95, stops: DRAGON.horn, rings: 6 });
    list.tuft('head', { root: [side * 0.38, 0.28, -0.05], dir: unit([side * 0.9, 0.28, -0.6]), bend: [0, 0.1, -0.2], face: [0, 0, 1], length: 0.58, width: 0.14, flat: 0.35, stops: [DRAGON.back[1], DRAGON.back[2], DRAGON.mane[2]] });
    list.tuft('head', { root: [side * 0.2, 0.12, 1.42], dir: unit([side * 0.85, 0.12, 0.45]), bend: [side * 0.35, 0.35, -0.95], face: [0, 1, 0], length: 1.9, width: 0.035, flat: 1, stops: DRAGON.mane, rings: 16, sink: 0.02, slim: 0.5 });
    for (let k = 0; k < 5; k++) {
      list.tuft('head', { root: [side * 0.19, -0.02, 0.72 + k * 0.15], dir: [side * 0.08, -1, 0], face: [0, 0, 1], length: k === 4 ? 0.22 : 0.13, width: 0.035, flat: 0.9, stops: [0xfff6dc, 0xffffff], rings: 4 });
      if (k < 4) list.tuft('jaw', { root: [side * 0.14, -0.3, 0.76 + k * 0.13], dir: [side * 0.08, 1, 0], face: [0, 0, 1], length: 0.11, width: 0.03, flat: 0.9, stops: [0xfff6dc, 0xffffff], rings: 4 });
    }
    for (let k = 0; k < 9; k++) {
      const angle = side * (0.25 + k * 0.33);
      for (const [z, length] of [[-0.2, 0.95], [-0.5, 1.15]]) list.tuft('head', { root: [Math.sin(angle) * 0.36, Math.cos(angle) * 0.36, z], dir: unit([Math.sin(angle) * 0.75, Math.cos(angle) * 0.75, -0.85]), bend: [0, 0.16, -0.25], face: [Math.sin(angle), Math.cos(angle), 0], length: length * (0.85 + (k % 3) * 0.12), width: 0.15, flat: 0.4, stops: DRAGON.mane });
    }
  }
  for (const k of [-1, 0, 1]) list.tuft('jaw', { root: [k * 0.1, -0.46, 0.98], dir: unit([k * 0.25, -0.9, -0.1]), bend: [0, -0.05, -0.35], face: [0, 0, 1], length: k ? 0.5 : 0.72, width: 0.08, stops: DRAGON.mane });
  DRAGON_LIMBS.forEach(({ k, side }, i) => {
    const z = -k * DRAGON_LENGTH;
    const limb = limbShapes(side, z, -girth(k) * 0.25);
    bodyPart(list, limb.map((shape) => ({ ...shape, bone: 'spine' })), { limits: [[side > 0 ? 0 : -1.25, side > 0 ? 1.25 : 0], [-1.3, 0.45], [z - 0.7, z + 0.8]], cell: 0.055, paint: ({ normal }) => mixStops(DRAGON.back, 0.45 + normal[1] * 0.4) });
    const foot = [side * 0.88, -girth(k) * 0.25 - 0.78, z + 0.42];
    for (const c of [-1, 0, 1]) list.tuft('spine', { root: add(foot, [c * 0.1, 0, 0]), dir: unit([c * 0.35, -0.1, 1]), bend: [0, -0.3, 0], face: [0, 1, 0], length: 0.32, width: 0.05, flat: 0.9, stops: DRAGON.horn, rings: 5 });
    list.tuft('spine', { root: [side * 0.74, -girth(k) * 0.25 - 0.2, z - 0.24], dir: unit([side * 0.4, 0.4, -1]), bend: [0, 0.25, 0], face: [1, 0, 0], length: 0.62, width: 0.12, stops: DRAGON.mane });
    if (i === 0) {
      for (const normal of [[0, 1, 0], [0, -1, 0]]) list.lens('spine', { at: add(foot, [0, -0.22, 0.16]), normal, size: 0.26, depth: 1, along: [0, 0, 1], color: DRAGON.glow });
    }
  });
  return list.parts;
}
