import { mobParts } from './mobShapes.js';
import { PartList, mixStops, unit } from './petShapes.js';
import { makeRandom } from './random.js';
import { bodyPart, castOnto, softField } from './softBody.js';

const both = (make) => [make(1), make(-1)];
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const blend = (a, b, k) => a.map((value, i) => value + (b[i] - value) * k);

function eyes(list, field, { x, y, size, color = 0x1a1420, shine = 0xffffff, stretch = 1.25 }) {
  for (const side of [-1, 1]) {
    const { at, normal } = castOnto(field, [side * x, y, 3], [0, 0, -1]);
    list.lens('body', { at, normal, size, stretch, depth: 0.35, color, glow: true });
    list.lens('body', { at: [at[0] - 0.018, at[1] + size * 0.45, at[2] + size * 0.3], normal, size: size * 0.32, depth: 0.3, color: shine, glow: true });
  }
}

function cheeks(list, field, { x, y, size, color }) {
  for (const side of [-1, 1]) {
    const { at, normal } = castOnto(field, [side * x, y, 3], [0, 0, -1]);
    list.lens('body', { at, normal, size, stretch: 0.6, depth: 0.08, color, glow: false });
  }
}

function shroom() {
  const list = new PartList();
  const stem = [
    { bone: 'body', a: [0, 0.26, 0], b: [0, 0.44, 0.02], r: [0.3, 0.27], squash: [1.04, 0.95, 1], melt: 0.08 },
    ...both((s) => ({ bone: 'body', a: [s * 0.14, 0.08, 0.07], b: [s * 0.15, 0.07, 0.17], r: [0.1, 0.085], squash: [1, 0.8, 1], melt: 0.05 })),
    ...both((s) => ({ bone: 'body', a: [s * 0.27, 0.34, 0.1], b: [s * 0.35, 0.25, 0.18], r: [0.07, 0.065], melt: 0.05 })),
  ];
  const field = softField(stem);
  bodyPart(list, stem, { limits: [[-0.5, 0.5], [-0.05, 0.8], [-0.45, 0.45]], cell: 0.045, paint: ({ normal }) => mixStops([0xcbb892, 0xf4e8cc, 0xfff8e6], 0.5 + normal[1] * 0.3 + normal[2] * 0.15) });
  const cap = [
    { bone: 'body', a: [0, 0.72, -0.01], b: [0.02, 0.86, -0.04], r: [0.46, 0.3], squash: [1.22, 0.74, 1.16], melt: 0.16 },
    { bone: 'body', a: [0.05, 1, -0.08], b: [0.1, 1.08, -0.12], r: [0.16, 0.08], melt: 0.14 },
  ];
  const capField = softField(cap);
  bodyPart(list, cap, {
    limits: [[-0.75, 0.75], [0.3, 1.3], [-0.72, 0.68]],
    cell: 0.05,
    paint: ({ at: [x, y, z], normal }) => {
      const under = clamp01((-normal[1] - 0.2) * 2.5);
      const mossy = clamp01((Math.sin(x * 7 + 1) + Math.sin(z * 8 - x * 3)) * 0.5 + normal[1] * 0.6 - 0.35);
      const top = blend(mixStops([0x8e3b2c, 0xc85a3c, 0xea8658], 0.45 + normal[1] * 0.4), mixStops([0x4c7a34, 0x86b04a], y - 0.3), mossy * 0.8);
      return blend(top, mixStops([0xb89a72, 0xe6d2a8], 0.5), under);
    },
  });
  for (const [angle, lift, size] of [[0.3, 0.5, 0.085], [-0.65, 0.42, 0.065], [1.5, 0.45, 0.075], [-1.75, 0.5, 0.08], [2.6, 0.4, 0.08], [0.95, 0.85, 0.055], [-0.35, 0.95, 0.06], [-2.6, 0.75, 0.07]]) {
    const out = [Math.sin(angle) * Math.cos(lift), Math.sin(lift), Math.cos(angle) * Math.cos(lift)];
    const { at, normal } = castOnto(capField, [out[0] * 3, 0.74 + out[1] * 3, out[2] * 3], out.map((v) => -v));
    list.lens('body', { at, normal, size, depth: 0.28, color: 0xfff2d4, glow: false });
  }
  eyes(list, field, { x: 0.105, y: 0.37, size: 0.05 });
  cheeks(list, field, { x: 0.19, y: 0.29, size: 0.045, color: 0xf0a08a });
  return list.parts;
}

function bat() {
  const list = new PartList();
  const body = [
    { bone: 'body', a: [0, 0.4, 0], b: [0, 0.5, 0.03], r: [0.31, 0.31], squash: [1.05, 0.98, 1], melt: 0.08 },
    ...both((s) => ({ bone: 'body', a: [s * 0.1, 0.1, 0.03], b: [s * 0.1, 0.07, 0.1], r: [0.055, 0.05], melt: 0.05 })),
    { bone: 'body', a: [0, 0.38, 0.3], b: [0, 0.37, 0.33], r: [0.1, 0.085], squash: [1.25, 0.8, 1], melt: 0.1 },
  ];
  const field = softField(body);
  bodyPart(list, body, {
    limits: [[-0.5, 0.5], [-0.02, 0.95], [-0.45, 0.55]],
    cell: 0.045,
    paint: ({ at: [x, y, z], normal }) => {
      const fur = mixStops([0x3a2c58, 0x64509a, 0x9078c8], 0.42 + normal[1] * 0.4);
      const pale = clamp01((normal[2] - 0.25) * 2.4) * clamp01((0.44 - y) * 6) * (Math.abs(x) < 0.24 ? 1 : 0.2);
      return blend(fur, mixStops([0xcdbde8, 0xf0e6ff], 0.6), Math.min(1, pale + (z > 0.33 ? 0.6 : 0)));
    },
  });
  for (const side of [-1, 1]) {
    list.tuft('body', { root: [side * 0.18, 0.7, 0], dir: [side * 0.5, 1, 0], bend: [side * 0.05, -0.02, 0.05], face: [0, 0, 1], length: 0.36, width: 0.13, flat: 0.35, stops: [0x4a3874, 0x7a64b4], rings: 6 });
    list.tuft('body', { root: [side * 0.19, 0.71, 0.05], dir: [side * 0.5, 1, 0.05], bend: [side * 0.05, -0.02, 0.05], face: [0, 0, 1], length: 0.25, width: 0.075, flat: 0.3, stops: [0xd89ac0, 0xf0c0da], rings: 5 });
    list.tuft('body', { root: [side * 0.055, 0.34, 0.39], dir: [0, -1, 0.1], face: [0, 0, 1], length: 0.085, width: 0.022, flat: 0.9, stops: [0xffffff, 0xf4ecda], rings: 4 });
    const wing = side > 0 ? 'wingL' : 'wingR';
    for (const [k, [dx, dy, length]] of [[0.62, 0.5, 0.62], [0.9, 0.16, 0.66], [0.84, -0.28, 0.5]].entries()) list.tuft(wing, { root: [side * 0.26, 0.5 - k * 0.05, -0.05], dir: unit([side * dx, dy, -0.08]), bend: [side * 0.03, -0.12, -0.04], face: [0, 0, 1], length, width: 0.17, flat: 0.16, stops: [0x54428a, 0x7f6ac0, 0xb49ae0], rings: 7, sides: 6, slim: 0.6 });
  }
  const tuftAt = [[0, 0.8, 0.1], [0.06, 0.79, 0.04], [-0.06, 0.79, 0.05]];
  for (const root of tuftAt) list.tuft('body', { root, dir: [root[0] * 3, 1, 0.3], bend: [0, -0.05, 0.05], face: [0, 0, 1], length: 0.15, width: 0.05, stops: [0x64509a, 0xa890dc], rings: 5 });
  eyes(list, field, { x: 0.13, y: 0.53, size: 0.07, color: 0xffd24a });
  for (const side of [-1, 1]) {
    const { at, normal } = castOnto(field, [side * 0.12, 0.525, 3], [0, 0, -1]);
    list.lens('body', { at: [at[0], at[1], at[2] + 0.018], normal, size: 0.032, stretch: 1.7, depth: 0.5, color: 0x1a1024, glow: true });
  }
  return list.parts;
}

function geode() {
  const list = new PartList();
  const rand = makeRandom(3107);
  const body = [
    { bone: 'body', a: [0, 0.36, 0], b: [0, 0.48, -0.04], r: [0.38, 0.35], squash: [1.1, 0.9, 1], melt: 0.1 },
    ...both((s) => ({ bone: 'body', a: [s * 0.2, 0.1, 0.1], b: [s * 0.21, 0.08, 0.2], r: [0.14, 0.11], squash: [1, 0.8, 1], melt: 0.05 })),
    ...both((s) => ({ bone: 'body', a: [s * 0.4, 0.36, 0.08], b: [s * 0.5, 0.2, 0.18], r: [0.12, 0.14], melt: 0.06 })),
  ];
  const field = softField(body);
  bodyPart(list, body, {
    limits: [[-0.75, 0.75], [-0.05, 1], [-0.55, 0.6]],
    cell: 0.05,
    paint: ({ at: [x, y, z], normal }) => {
      const grain = Math.sin(x * 15 + y * 9) * Math.sin(z * 14 - y * 8) * 0.08;
      const stone = mixStops([0x4a5266, 0x7a869c, 0xaab6c6], 0.42 + normal[1] * 0.35 + grain);
      const face = clamp01((normal[2] - 0.45) * 3) * clamp01(1 - Math.hypot(x / 0.27, (y - 0.42) / 0.2));
      return blend(stone, mixStops([0xc6d2dc, 0xe6eef2], 0.6), clamp01(face * 1.6));
    },
  });
  for (const [x, z, size, lean] of [[0, -0.16, 0.5, 0], [0.2, -0.1, 0.38, 0.45], [-0.2, -0.13, 0.4, -0.45], [0.08, -0.34, 0.34, 0.2], [-0.1, 0.06, 0.24, -0.15], [0.29, -0.28, 0.26, 0.8], [-0.3, -0.3, 0.26, -0.8]]) {
    const { at } = castOnto(field, [x, 3, z], [0, -1, 0]);
    list.tuft('body', { root: at, dir: unit([lean, 1, -0.25 + z * 0.5]), face: [0, 0, 1], length: size, width: size * 0.25, flat: 0.95, sides: 6, rings: 3, slim: 0.5, sink: 0.25, stops: [0x2f8fc8, 0x6ad0f4, 0xd6f8ff], glow: true });
  }
  for (const [x, y, z, size] of [[0.36, 0.56, 0.02, 0.17], [-0.38, 0.5, 0.04, 0.15], [0.47, 0.3, 0.16, 0.16], [-0.48, 0.3, 0.15, 0.17]]) list.rock('body', { at: [x, y, z], size, turn: x * 7, stops: [0x555e72, 0x8b97aa, 0xbcc6d2], rand });
  eyes(list, field, { x: 0.125, y: 0.43, size: 0.055, color: 0x22304a });
  cheeks(list, field, { x: 0.215, y: 0.345, size: 0.045, color: 0xf0a8b4 });
  return list.parts;
}

function beetle() {
  const list = new PartList();
  const body = [
    { bone: 'body', a: [0, 0.36, -0.12], b: [0, 0.4, -0.02], r: [0.4, 0.38], squash: [1.12, 0.86, 1.1], melt: 0.1 },
    { bone: 'body', a: [0, 0.32, 0.3], b: [0, 0.34, 0.36], r: [0.25, 0.23], squash: [1.1, 0.95, 1], melt: 0.08 },
    ...[-0.3, -0.02, 0.24].flatMap((z) => both((s) => ({ bone: 'body', a: [s * 0.34, 0.18, z], b: [s * 0.48, 0.05, z + 0.05], r: [0.075, 0.06], melt: 0.05 }))),
  ];
  const field = softField(body);
  bodyPart(list, body, {
    limits: [[-0.65, 0.65], [-0.05, 0.95], [-0.7, 0.75]],
    cell: 0.048,
    paint: ({ at: [x, y, z], normal }) => {
      const shell = mixStops([0x1c5a78, 0x2fa0b4, 0x8af0e8], 0.35 + normal[1] * 0.42 + Math.sin(x * 9 + z * 6) * 0.06);
      const seam = clamp01(1 - Math.abs(x) * 26) * clamp01((normal[1] - 0.2) * 3) * (z < 0.12 ? 1 : 0);
      const face = clamp01((z - 0.3) * 8);
      return blend(blend(shell, mixStops([0x123c52, 0x123c52], 0), seam), mixStops([0xe8d8c0, 0xfff4e0], 0.5 + normal[1] * 0.3), Math.max(face, clamp01((0.16 - y) * 9)));
    },
  });
  list.tuft('body', { root: [0, 0.52, 0.48], dir: unit([0, 0.75, 1]), bend: [0, 0.16, -0.06], face: [1, 0, 0], length: 0.5, width: 0.09, flat: 0.9, stops: [0x2f8fc8, 0x8af0ff, 0xe8ffff], glow: true, rings: 6 });
  for (const [x, z, size] of [[0.2, -0.2, 0.26], [-0.22, -0.14, 0.24], [0.05, -0.42, 0.22], [-0.12, -0.36, 0.17], [0.27, 0.02, 0.15]]) {
    const { at, normal } = castOnto(field, [x, 3, z], [0, -1, 0]);
    list.tuft('body', { root: at, dir: unit([normal[0], 1, normal[2] - 0.2]), face: [0, 0, 1], length: size, width: size * 0.3, flat: 0.95, rings: 3, slim: 0.5, sink: 0.25, stops: [0x3a9ad0, 0x8ae8ff, 0xe0fcff], glow: true });
  }
  eyes(list, field, { x: 0.12, y: 0.36, size: 0.055 });
  cheeks(list, field, { x: 0.19, y: 0.28, size: 0.04, color: 0xf0a890 });
  return list.parts;
}

function wisp() {
  const list = new PartList();
  const body = [
    { bone: 'body', a: [0, 0.36, 0], b: [0, 0.5, 0], r: [0.3, 0.27], squash: [1, 1.02, 1], melt: 0.1 },
    { bone: 'body', a: [0, 0.68, -0.04], b: [0.05, 0.98, -0.12], r: [0.19, 0.05], melt: 0.2 },
    ...both((s) => ({ bone: 'body', a: [s * 0.2, 0.55, -0.03], b: [s * 0.32, 0.8, -0.06], r: [0.12, 0.035], melt: 0.12 })),
    { bone: 'body', a: [0, 0.2, -0.02], b: [-0.05, 0.04, -0.06], r: [0.15, 0.04], melt: 0.12 },
  ];
  const field = softField(body);
  bodyPart(list, body, {
    limits: [[-0.55, 0.55], [-0.05, 1.15], [-0.45, 0.45]],
    cell: 0.045,
    paint: ({ at: [x, y], normal }) => {
      const flame = mixStops([0xeafcff, 0x8ae4ff, 0x4a90f0, 0x6a5ae0], clamp01((y - 0.28) * 1.3 + Math.abs(x) * 0.5 - normal[2] * 0.22));
      return flame;
    },
  });
  for (const [angle, lift] of [[0.6, 0.7], [2.2, 0.35], [3.9, 0.85], [5.3, 0.5]]) list.tuft('body', { root: [Math.cos(angle) * 0.46, lift, Math.sin(angle) * 0.4], dir: [0, 1, 0], face: [0, 0, 1], length: 0.16, width: 0.05, flat: 0.9, stops: [0x6ab8ff, 0xe8fcff], glow: true, rings: 4 });
  eyes(list, field, { x: 0.105, y: 0.44, size: 0.06, color: 0x1c2460, stretch: 1.5 });
  cheeks(list, field, { x: 0.19, y: 0.34, size: 0.042, color: 0xffb0d0 });
  return list.parts;
}

function jelly() {
  const list = new PartList();
  const body = [
    { bone: 'body', a: [0, 0.66, 0], b: [0, 0.74, 0], r: [0.38, 0.34], squash: [1.16, 0.9, 1.14], melt: 0.1 },
    { bone: 'body', a: [0, 0.48, 0], b: [0, 0.42, 0], r: [0.24, 0.17], squash: [1.3, 0.7, 1.3], melt: 0.12 },
  ];
  const field = softField(body);
  bodyPart(list, body, {
    limits: [[-0.65, 0.65], [0.15, 1.2], [-0.62, 0.62]],
    cell: 0.048,
    paint: ({ at: [x, y, z], normal }) => {
      const dome = mixStops([0x3a6ad0, 0x6ab0f0, 0xb8f0ff], 0.3 + normal[1] * 0.45 + Math.sin(Math.atan2(z, x) * 8) * 0.07);
      return blend(dome, mixStops([0xffb8e8, 0xffe0f6], 0.5), clamp01((0.54 - y) * 7));
    },
  });
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + 0.2;
    const root = [Math.cos(angle) * 0.25, 0.44, Math.sin(angle) * 0.25];
    list.tuft('body', { root, dir: unit([Math.cos(angle) * 0.35, -1, Math.sin(angle) * 0.35]), bend: [Math.sin(angle * 2) * 0.16, 0.05, Math.cos(angle * 3) * 0.14], face: [Math.cos(angle), 0, Math.sin(angle)], length: 0.34 + (i % 3) * 0.08, width: 0.05, flat: 0.6, stops: [0xffc0ea, 0x9ac8ff, 0xd8faff], rings: 7, slim: 0.6 });
  }
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + 0.5;
    const out = [Math.cos(angle) * 0.75, 0.66, Math.sin(angle) * 0.75];
    const { at, normal } = castOnto(field, [out[0] * 3, 0.8 + 1.4, out[2] * 3], [-out[0] * 3, -1.45, -out[2] * 3].map((v) => v / 3));
    list.lens('body', { at, normal, size: 0.05, depth: 0.3, color: 0xfff6a8 });
  }
  list.tuft('body', { root: [0, 1, 0.2], dir: unit([0, 1, 0.5]), bend: [0, -0.12, 0.12], face: [1, 0, 0], length: 0.3, width: 0.03, flat: 0.9, stops: [0x6ab0f0, 0xb8f0ff], rings: 6 });
  list.lens('body', { at: [0, 1.24, 0.42], normal: [0, 0.3, 1], size: 0.085, depth: 1, color: 0xffe880 });
  list.lens('body', { at: [0, 1.24, 0.42], normal: [0, -0.3, -1], size: 0.085, depth: 1, color: 0xffe880 });
  eyes(list, field, { x: 0.14, y: 0.66, size: 0.06, color: 0x1c2450 });
  cheeks(list, field, { x: 0.25, y: 0.58, size: 0.045, color: 0xff9ac8 });
  return list.parts;
}

function crab() {
  const list = new PartList();
  const rand = makeRandom(612);
  const body = [
    { bone: 'body', a: [0, 0.34, 0], b: [0, 0.38, -0.05], r: [0.36, 0.34], squash: [1.35, 0.8, 1.05], melt: 0.1 },
    ...both((s) => ({ bone: 'body', a: [s * 0.44, 0.34, 0.14], b: [s * 0.62, 0.4, 0.28], r: [0.1, 0.1], melt: 0.06 })),
    ...both((s) => ({ bone: 'body', a: [s * 0.64, 0.46, 0.36], b: [s * 0.62, 0.56, 0.42], r: [0.17, 0.14], squash: [0.9, 1.1, 0.8], melt: 0.05 })),
    ...[-0.18, 0.02, 0.2].flatMap((z) => both((s) => ({ bone: 'body', a: [s * 0.42, 0.18, z - 0.05], b: [s * 0.58, 0.04, z - 0.03], r: [0.07, 0.055], melt: 0.05 }))),
    ...both((s) => ({ bone: 'body', a: [s * 0.12, 0.58, 0.18], b: [s * 0.13, 0.7, 0.22], r: [0.05, 0.085], melt: 0.05 })),
  ];
  const field = softField(body);
  bodyPart(list, body, {
    limits: [[-0.95, 0.95], [-0.05, 0.95], [-0.55, 0.7]],
    cell: 0.05,
    paint: ({ at: [x, y], normal }) => blend(mixStops([0x9a3c34, 0xd8684a, 0xffa878], 0.42 + normal[1] * 0.42 + Math.sin(x * 11) * 0.05), mixStops([0xf2dcc0, 0xfff2de], 0.5), clamp01((0.24 - y) * 7) * clamp01(1.4 - Math.abs(x) * 2.6)),
  });
  for (const side of [-1, 1]) {
    for (const [dx, dy] of [[-0.05, 1], [0.1, 0.8]]) list.tuft('body', { root: [side * 0.62, 0.62, 0.44], dir: unit([side * dx * 2, dy, 0.35]), bend: [side * (dx < 0 ? 0.1 : -0.1), 0, 0.02], face: [0, 0, 1], length: 0.26, width: 0.075, flat: 0.7, stops: [0xd8684a, 0xffc8a0], rings: 5 });
    const eye = castOnto(field, [side * 0.13, 0.7, 3], [0, 0, -1]);
    list.lens('body', { at: eye.at, normal: eye.normal, size: 0.055, stretch: 1.2, depth: 0.4, color: 0x1a1420 });
    list.lens('body', { at: [eye.at[0] - 0.016, eye.at[1] + 0.024, eye.at[2] + 0.018], normal: eye.normal, size: 0.018, color: 0xffffff });
  }
  for (const [x, z, size] of [[0, -0.14, 0.3], [0.26, -0.1, 0.24], [-0.27, -0.13, 0.25], [0.1, -0.32, 0.2], [-0.12, -0.33, 0.21]]) {
    const { at } = castOnto(field, [x, 3, z], [0, -1, 0]);
    list.rock('body', { at: [at[0], at[1] + size * 0.1, at[2]], size, turn: x * 9, stops: [0x5a6272, 0x8e9aa8, 0xc0ccd4], rand });
  }
  cheeks(list, field, { x: 0.24, y: 0.36, size: 0.045, color: 0xffc0a8 });
  return list.parts;
}

function titan() {
  const list = new PartList();
  const rand = makeRandom(9090);
  const body = [
    { bone: 'body', a: [0, 0.62, -0.06], b: [0, 0.95, 0], r: [0.5, 0.52], squash: [1.12, 1, 0.95], melt: 0.14 },
    { bone: 'body', a: [0, 1.3, 0.08], b: [0, 1.4, 0.12], r: [0.3, 0.28], squash: [1.12, 0.95, 1], melt: 0.1 },
    ...both((s) => ({ bone: 'body', a: [s * 0.28, 0.3, 0], b: [s * 0.31, 0.12, 0.06], r: [0.2, 0.2], squash: [1, 0.85, 1.15], melt: 0.08 })),
    ...both((s) => ({ bone: 'body', a: [s * 0.62, 1.08, 0], b: [s * 0.88, 0.72, 0.1], r: [0.24, 0.2], melt: 0.1 })),
    ...both((s) => ({ bone: 'body', a: [s * 0.9, 0.56, 0.16], b: [s * 0.9, 0.4, 0.22], r: [0.27, 0.27], squash: [1, 0.95, 1], melt: 0.08 })),
  ];
  const field = softField(body);
  bodyPart(list, body, {
    limits: [[-1.3, 1.3], [-0.1, 1.85], [-0.75, 0.75]],
    cell: 0.06,
    paint: ({ at: [x, y, z], normal }) => {
      const stone = mixStops([0x2e2630, 0x5c4c54, 0x8a7678], 0.42 + normal[1] * 0.38 + Math.sin(x * 8 + y * 6) * 0.06);
      const crack = Math.abs(Math.sin(x * 6.2 + Math.sin(y * 7.5) * 1.1 + z * 3)) + Math.abs(Math.sin(y * 5.1 - x * 2.3)) * 0.35;
      return blend(stone, mixStops([0xff5a1e, 0xffb84a], clamp01(0.5 + normal[1] * 0.4)), clamp01((0.2 - crack) * 8));
    },
  });
  for (const side of [-1, 1]) {
    list.tuft('body', { root: [side * 0.24, 1.58, 0.08], dir: unit([side * 0.9, 0.7, 0.1]), bend: [-side * 0.1, 0.34, 0.06], face: [0, 0, 1], length: 0.66, width: 0.13, flat: 0.95, stops: [0x3a2c30, 0xff8a3a, 0xffe08a], rings: 8 });
    const eye = castOnto(field, [side * 0.13, 1.38, 3], [0, 0, -1]);
    list.lens('body', { at: eye.at, normal: eye.normal, along: [side * 0.5, 1, 0], size: 0.085, stretch: 0.62, depth: 0.4, color: 0xffe06a });
    for (const [x, y, z, size] of [[0.7, 1.2, 0, 0.42], [0.56, 1.34, -0.14, 0.3], [0.96, 0.9, 0.08, 0.28], [0.9, 0.52, 0.34, 0.24]]) list.rock('body', { at: [side * x, y, z], size, turn: y * 5 * side, stops: [0x3a3038, 0x6e5c62, 0xa08a88], rand });
    for (const k of [-1, 0, 1]) list.tuft('body', { root: [side * 0.9 + k * 0.1, 0.28, 0.42], dir: unit([k * 0.2, -0.35, 1]), face: [0, 1, 0], length: 0.17, width: 0.055, flat: 0.9, stops: [0x6e5c62, 0xffd0a0], rings: 4 });
  }
  for (const [x, z, size] of [[0, -0.42, 0.62], [0.26, -0.36, 0.46], [-0.27, -0.38, 0.48], [0.1, -0.52, 0.34], [-0.14, -0.5, 0.36]]) list.tuft('body', { root: [x, 1.15, z * 0.8], dir: unit([x * 1.3, 1, -0.9]), face: [0, 0, 1], length: size, width: size * 0.22, flat: 0.95, rings: 3, slim: 0.5, sink: 0.25, stops: [0xff4a1a, 0xff9a3a, 0xfff0a0], glow: true });
  list.lens('body', { at: castOnto(field, [0, 0.86, 3], [0, 0, -1]).at, normal: [0, 0, 1], size: 0.17, stretch: 1.15, depth: 0.3, color: 0xffa03a });
  return list.parts;
}

const VOID = { fur: [0x140c28, 0x3a2468, 0x7048b0], dark: [0x06040e, 0x1a1030], pale: [0xb090d8, 0xe8d0ff], flame: [0x3a0a5a, 0xa81ec0, 0xff5ad8, 0xffd0f4], glow: 0xff6ae0, horn: [0x0c0818, 0x4a2a80, 0xe08aff] };
const beast = (species, scale) => ({ species, form: 'warlord', look: { name: 'void', tone: VOID, grain: 1.22, scale } });
export const BEASTS = { phantom: beast('fox', 0.82), colossus: beast('corgi', 0.86), tyrant: beast('tiger', 0.84) };

const MAKERS = { shroom, bat, geode, beetle, wisp, jelly, crab, drake: () => mobParts('dragon'), brute: () => mobParts('bear'), titan };
export const mobHeight = { phantom: 1.25, colossus: 1.2, tyrant: 1.3, shroom: 1.1, bat: 0.95, geode: 1.05, beetle: 0.9, wisp: 1, jelly: 1.3, crab: 0.85, drake: 0.95, brute: 0.95, titan: 1.9 };

export const trainMobParts = (kind) => MAKERS[kind]();
