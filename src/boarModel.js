import * as THREE from 'three';
import { Batch, indexedGeometry, shapes } from './toon.js';
import { makeRandom } from './random.js';

const HIDE = { back: 0x35261d, side: 0x6b4a35, belly: 0x8a6b4e, muzzle: 0x7d5a44, sock: 0x2c1f18 };
const MANE = [0x1d1410, 0x2a1c15, 0x3a281d];
const IVORY = [0xd9c08c, 0xfff6de];
const SNOUT = { skin: 0xc4877a, rim: 0x9c6458, hole: 0x2a1512 };
const EYE = { rim: 0x1a100d, iris: 0xffb52e, pupil: 0x120a08, glint: 0xffffff };
const EAR = { back: 0x3b2a20, inner: 0xb57c6c };
const HOOF = 0x15100e;

const SPINE = [
  { at: -0.74, y: 0.6, wide: 0.03, up: 0.03, down: 0.03 },
  { at: -0.71, y: 0.6, wide: 0.14, up: 0.14, down: 0.14 },
  { at: -0.61, y: 0.6, wide: 0.24, up: 0.225, down: 0.23 },
  { at: -0.42, y: 0.6, wide: 0.305, up: 0.29, down: 0.27 },
  { at: -0.14, y: 0.61, wide: 0.325, up: 0.335, down: 0.29 },
  { at: 0.12, y: 0.62, wide: 0.35, up: 0.405, down: 0.31 },
  { at: 0.32, y: 0.62, wide: 0.345, up: 0.41, down: 0.32 },
  { at: 0.5, y: 0.61, wide: 0.3, up: 0.33, down: 0.29 },
  { at: 0.66, y: 0.58, wide: 0.25, up: 0.255, down: 0.24 },
  { at: 0.8, y: 0.54, wide: 0.19, up: 0.175, down: 0.185 },
  { at: 0.93, y: 0.5, wide: 0.135, up: 0.115, down: 0.12 },
  { at: 1.05, y: 0.475, wide: 0.112, up: 0.1, down: 0.09 },
  { at: 1.09, y: 0.475, wide: 0.1, up: 0.09, down: 0.08 },
];
const MUSCLES = [
  { at: [0.3, 0.52, -0.4], reach: 0.2, push: 0.06 },
  { at: [0.33, 0.54, 0.27], reach: 0.18, push: 0.05 },
  { at: [0.2, 0.52, 0.66], reach: 0.11, push: 0.035 },
  { at: [0.13, 0.73, 0.74], reach: 0.07, push: 0.03 },
];
const FRONT_LEG = [
  { at: 0.16, y: 0, wide: 0.08, up: 0.1, down: 0.1 },
  { at: 0.04, y: 0, wide: 0.105, up: 0.125, down: 0.12 },
  { at: -0.1, y: 0.005, wide: 0.075, up: 0.08, down: 0.085 },
  { at: -0.18, y: 0.01, wide: 0.058, up: 0.062, down: 0.06 },
  { at: -0.26, y: 0, wide: 0.047, up: 0.048, down: 0.05 },
  { at: -0.31, y: 0.005, wide: 0.055, up: 0.06, down: 0.055 },
];
const HIND_LEG = [
  { at: 0.18, y: 0.02, wide: 0.09, up: 0.13, down: 0.12 },
  { at: 0.04, y: 0.01, wide: 0.115, up: 0.155, down: 0.14 },
  { at: -0.08, y: -0.02, wide: 0.08, up: 0.1, down: 0.09 },
  { at: -0.17, y: -0.055, wide: 0.053, up: 0.06, down: 0.058 },
  { at: -0.25, y: -0.03, wide: 0.046, up: 0.047, down: 0.048 },
  { at: -0.31, y: -0.01, wide: 0.055, up: 0.06, down: 0.055 },
];

export const BOAR_LEGS = [
  { x: 0.19, y: 0.355, z: 0.3, front: true },
  { x: -0.19, y: 0.355, z: 0.3, front: true },
  { x: 0.185, y: 0.355, z: -0.42, front: false },
  { x: -0.185, y: 0.355, z: -0.42, front: false },
];

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (from, to, value) => {
  const k = clamp01((value - from) / (to - from));
  return k * k * (3 - 2 * k);
};

const channels = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

function blend(from, to, k) {
  const target = channels(to);
  const [r, g, b] = channels(from).map((value, i) => Math.round(value + (target[i] - value) * clamp01(k)));
  return (r << 16) | (g << 8) | b;
}

function curve(a, b, c, d, k) {
  return 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);
}

function ringAt(rings, t) {
  const last = rings.length - 1;
  const i = Math.min(last - 1, Math.floor(t * last));
  const k = t * last - i;
  const near = [i - 1, i, i + 1, i + 2].map((n) => rings[Math.min(last, Math.max(0, n))]);
  return Object.fromEntries(Object.keys(rings[0]).map((name) => [name, curve(...near.map((ring) => ring[name]), k)]));
}

function loft(rings, place, { along = 48, around = 32 } = {}) {
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= along; i++) {
    const ring = ringAt(rings, i / along);
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * Math.PI * 2;
      const lift = Math.sin(angle);
      positions.push(...place(Math.cos(angle) * ring.wide, ring.y + lift * (lift > 0 ? ring.up : ring.down), ring.at));
      uvs.push(0, 0);
      if (i === along) continue;
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  return indexedGeometry(positions, uvs, index);
}

function flex(x, y, z) {
  const side = Math.sign(x);
  const out = [x, y, z];
  for (const { at, reach, push } of MUSCLES) {
    const gap = Math.hypot(Math.abs(x) - at[0], y - at[1], z - at[2]);
    out[0] += side * push * Math.exp(-((gap / reach) ** 2));
  }
  return out;
}

function hideColor(x, y, z) {
  const coat = blend(HIDE.belly, HIDE.side, smooth(0.3, 0.5, y));
  const dark = blend(coat, HIDE.back, smooth(0.62, 0.9, y + Math.sin(z * 31 + x * 17) * 0.025));
  return blend(dark, HIDE.muzzle, smooth(0.74, 0.96, z));
}

const legColor = (x, y) => blend(HIDE.side, HIDE.sock, smooth(0.02, -0.2, y));

function girthAt(z) {
  const i = Math.max(0, Math.min(SPINE.length - 2, SPINE.findIndex((ring) => ring.at > z) - 1));
  const [near, far] = [SPINE[i], SPINE[i + 1]];
  const k = clamp01((z - near.at) / (far.at - near.at));
  const mix = (name) => near[name] + (far[name] - near[name]) * k;
  return { y: mix('y'), wide: mix('wide'), up: mix('up'), down: mix('down') };
}

function crestAt(z) {
  const { y, up } = girthAt(z);
  return y + up;
}

function addMane(b) {
  const rand = makeRandom(4107);
  const count = 30;
  for (const { side, size } of [{ side: -1, size: 0.72 }, { side: 1, size: 0.72 }, { side: 0, size: 1 }]) {
    for (let i = 0; i < count; i++) {
      const t = (i + rand() * 0.6) / count;
      const z = 0.68 - t * 1.2;
      const long = (0.12 + 0.15 * Math.sin(Math.PI * clamp01(t * 1.15 + 0.12))) * size * (0.85 + rand() * 0.3);
      const x = side * (0.05 + rand() * 0.02);
      b.add(shapes.cone(0.042, long, 5), MANE[Math.floor(rand() * MANE.length)], {
        p: [x, crestAt(z) + long * 0.3 - Math.abs(side) * 0.015, z - long * 0.22],
        r: [-0.75 - rand() * 0.25, 0, side * -0.38 + (rand() - 0.5) * 0.16],
        s: [0.7, 1, 1.25],
      });
    }
  }
}

function addTusk(b, side) {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.085, 0.42, 0.93),
    new THREE.Vector3(side * 0.165, 0.415, 1),
    new THREE.Vector3(side * 0.205, 0.49, 1.05),
    new THREE.Vector3(side * 0.19, 0.6, 1.05),
    new THREE.Vector3(side * 0.165, 0.67, 1.01),
  ]);
  const steps = 12;
  const thick = (k) => 0.034 * (1 - k ** 1.8) + 0.003;
  for (let i = 0; i < steps; i++) {
    const from = i / steps;
    const to = (i + 1) / steps;
    b.limb(path.getPoint(from).toArray(), path.getPoint(to).toArray(), thick(from), blend(...IVORY, from * 1.6), { capsule: false, radiusEnd: thick(to), seg: 9 });
  }
}

function addFace(b, side) {
  b.add(shapes.sphere(0.047, 14, 10), EYE.rim, { p: [side * 0.178, 0.655, 0.765], s: [0.62, 0.8, 1] });
  b.add(shapes.sphere(0.034, 14, 10), EYE.iris, { p: [side * 0.193, 0.652, 0.775], s: [0.62, 0.8, 1] });
  b.add(shapes.sphere(0.017, 10, 8), EYE.pupil, { p: [side * 0.209, 0.652, 0.785], s: [0.6, 1.15, 0.8] });
  b.add(shapes.sphere(0.007, 6, 5), EYE.glint, { p: [side * 0.219, 0.664, 0.79] });
  b.limb([side * 0.2, 0.715, 0.7], [side * 0.158, 0.672, 0.835], 0.03, HIDE.back, { capsule: false, radiusEnd: 0.012, seg: 8 });
  b.add(shapes.sphere(0.03, 9, 7), HIDE.back, { p: [side * 0.2, 0.715, 0.7] });
  b.add(shapes.cone(0.095, 0.25, 9), EAR.back, { p: [side * 0.225, 0.905, 0.55], r: [0.2, 0, side * -0.62], s: [1, 1, 0.45] });
  b.add(shapes.cone(0.062, 0.19, 9), EAR.inner, { p: [side * 0.228, 0.895, 0.578], r: [0.2, 0, side * -0.62], s: [1, 1, 0.35] });
  b.add(shapes.sphere(0.026, 9, 7), SNOUT.hole, { p: [side * 0.042, 0.482, 1.118], s: [0.7, 1, 0.45] });
  b.limb([side * 0.07, 0.408, 1.06], [side * 0.165, 0.44, 0.84], 0.008, SNOUT.hole, { seg: 6 });
}

function addRuff(b, side) {
  const rand = makeRandom(side > 0 ? 311 : 947);
  for (const { z, count, long } of [{ z: 0.5, count: 9, long: 0.17 }, { z: 0.58, count: 8, long: 0.14 }]) {
    const { y, wide, down, up } = girthAt(z);
    for (let i = 0; i < count; i++) {
      const angle = 0.5 - (i / (count - 1)) * 1.75;
      const lift = Math.sin(angle);
      const from = [side * Math.cos(angle) * wide * 0.98, y + lift * (lift > 0 ? up : down) * 0.98, z + rand() * 0.02];
      const reach = long * (0.85 + rand() * 0.35);
      const to = [from[0] + side * Math.cos(angle) * reach * 0.42, from[1] + lift * reach * 0.42 - reach * 0.25, from[2] - reach * 0.85];
      b.limb(from, to, 0.042, blend(HIDE.side, HIDE.back, 0.25 + rand() * 0.5), { capsule: false, radiusEnd: 0.002, seg: 6 });
    }
  }
}

export function boarBodyGeometry() {
  const b = new Batch();
  b.add(loft(SPINE, flex, { along: 60, around: 36 }), HIDE.side, { paint: hideColor });
  b.add(shapes.cylinder(0.118, 0.112, 0.045, 20), SNOUT.rim, { p: [0, 0.48, 1.08], r: [Math.PI / 2, 0, 0], s: [1.05, 1, 0.92] });
  b.add(shapes.sphere(0.106, 18, 10), SNOUT.skin, { p: [0, 0.48, 1.098], s: [1.05, 0.92, 0.24] });
  b.add(shapes.sphere(0.1, 14, 10), HIDE.muzzle, { p: [0, 0.405, 0.92], s: [0.92, 0.55, 1.45] });
  addMane(b);
  for (const side of [-1, 1]) {
    addFace(b, side);
    addRuff(b, side);
    addTusk(b, side);
  }
  const tail = [[0, 0.7, -0.7], [0.01, 0.69, -0.78], [0.025, 0.62, -0.83], [0.035, 0.53, -0.835]];
  tail.slice(1).forEach((to, i) => b.limb(tail[i], to, 0.024 - i * 0.004, HIDE.back, { seg: 7 }));
  for (const [dx, dz] of [[-0.03, 0], [0.03, 0.01], [0, -0.03], [0.005, 0.03], [0, 0]]) b.limb(tail.at(-1), [0.035 + dx, 0.38 - Math.abs(dx), -0.835 + dz], 0.018, MANE[0], { capsule: false, radiusEnd: 0.002, seg: 5 });
  return b.geometry();
}

export function boarLegGeometry(front) {
  const b = new Batch();
  b.add(loft(front ? FRONT_LEG : HIND_LEG, (x, z, y) => [x, y, z], { along: 18, around: 16 }), HIDE.side, { paint: legColor });
  for (const side of [-1, 1]) {
    b.add(shapes.cylinder(0.026, 0.038, 0.07, 9), HOOF, { p: [side * 0.029, -0.32, 0.022], s: [0.95, 1, 1.75] });
    b.add(shapes.cone(0.016, 0.045, 6), HOOF, { p: [side * 0.026, -0.265, front ? -0.042 : -0.062], r: [Math.PI, 0, 0] });
  }
  return b.geometry();
}
