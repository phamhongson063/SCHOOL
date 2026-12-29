import * as THREE from 'three';
import { shade, shapes } from './toon.js';
import { assembleKit, basket, crate, createKit, emblemPatch, jar, lantern, silkRoll, slab, trim } from './boatShapes.js';
import { plaqueBoard } from './village.js';
import { GILT, TIMBER, TIMBER_DARK } from './palette.js';

const { lerp } = THREE.MathUtils;

const COUNTER = { ahead: 0.55, width: 2.5, depth: 0.55, height: 0.8 };
const POST = { side: 1.45, front: 0.7, back: -0.42, height: 2.72 };
const AWNING = { half: 1.62, ridge: 3.26, z: 0.1, run: 0.86, drop: 0.52, sag: 0.05, stripes: 10 };
const BANNER = { pole: 1.68, z: -0.3, top: 4.35, width: 0.52, from: 4.05, length: 1.55 };
const SIGN = { y: 3.1, z: 1.02 };
const BOARD = 0xa9713f;
const CLOTH = 0xb8301e;
const STRIPES = [0xcf4a2c, 0xf4e4bb];
const BRASS = 0xc99a3e;

export const STALL_FOOTPRINT = { side: 1.72, front: COUNTER.ahead + COUNTER.depth / 2, back: 0.5, height: POST.height };

function frame({ wood }) {
  const { side, front, back, height } = POST;
  for (const x of [-side, side]) {
    for (const z of [front, back]) {
      wood.add(shapes.cylinder(0.055, 0.07, height, 10), TIMBER_DARK, { p: [x, height / 2, z] });
      wood.add(shapes.cylinder(0.12, 0.14, 0.12, 10), 0x9a9282, { p: [x, 0.06, z] });
    }
    wood.add(shapes.box(0.09, 0.1, front - back + 0.3), TIMBER, { p: [x, height - 0.06, (front + back) / 2] });
    wood.limb([x, height - 0.06, AWNING.z], [x, AWNING.ridge - 0.06, AWNING.z], 0.045, TIMBER_DARK, { capsule: false, seg: 8 });
    wood.limb([x, height - 0.5, front], [x - Math.sign(x) * 0.42, height - 0.08, front], 0.035, TIMBER_DARK, { capsule: false, seg: 6 });
  }
  for (const z of [front, back]) wood.add(shapes.box(side * 2 + 0.36, 0.1, 0.09), TIMBER, { p: [0, height - 0.02, z] });
}

function awning({ wood, vivid }) {
  const { half, ridge, z, run, drop, sag, stripes } = AWNING;
  const dip = (x, t) => sag * (1 - (x / half) ** 2) * t;
  const step = (half * 2) / stripes;
  const eave = ridge - drop;
  for (let k = 0; k < stripes; k++) {
    const x0 = -half + step * k;
    const color = STRIPES[k % 2];
    for (const facing of [-1, 1]) {
      const cloth = (s, t) => {
        const x = x0 + step * s;
        return [x, ridge - drop * (1 - (1 - t) ** 1.35) - dip(x, t), z + facing * run * t];
      };
      vivid.add(slab(cloth, 2, 5, [0, -0.025, 0]), color);
      const x = x0 + step / 2;
      const edge = eave - dip(x, 1);
      vivid.add(shapes.box(step, 0.1, 0.022), color, { p: [x, edge - 0.05, z + facing * run] });
      vivid.add(shapes.cylinder(step / 2, step / 2, 0.02, 16), color, { p: [x, edge - 0.1, z + facing * run], r: [Math.PI / 2, 0, 0] });
    }
  }
  for (const facing of [-1, 1]) {
    trim(vivid, (s) => {
      const x = lerp(-half, half, s);
      return [x, eave - dip(x, 1) + 0.005, z + facing * (run + 0.01)];
    }, 0.022, GILT, 12);
  }
  wood.limb([-half - 0.12, ridge, z], [half + 0.12, ridge, z], 0.05, TIMBER_DARK, { capsule: false, seg: 8 });
  for (const side of [-1, 1]) vivid.add(shapes.sphere(0.075, 10, 8), GILT, { p: [side * (half + 0.14), ridge, z] });
}

function counter({ wood, vivid, ...kit }) {
  const { ahead, width, depth, height } = COUNTER;
  const face = ahead + depth / 2 - 0.05;
  wood.add(shapes.rounded(width, 0.07, depth, 0.025), BOARD, { p: [0, height - 0.035, ahead] });
  wood.add(shapes.box(width - 0.12, height - 0.14, 0.04), shade(BOARD, 0.72), { p: [0, height / 2, face] });
  for (let k = 0; k <= 8; k++) wood.add(shapes.box(0.05, height - 0.12, 0.06), TIMBER_DARK, { p: [lerp(-1, 1, k / 8) * (width / 2 - 0.08), height / 2, face] });
  wood.add(shapes.box(width - 0.06, 0.08, 0.07), TIMBER_DARK, { p: [0, 0.1, face] });
  for (const side of [-1, 1]) wood.add(shapes.box(0.05, height - 0.1, depth - 0.08), shade(BOARD, 0.72), { p: [side * (width / 2 - 0.08), height / 2, ahead - 0.02] });

  const front = ahead + depth / 2;
  vivid.add(shapes.box(1.5, 0.02, depth + 0.01), CLOTH, { p: [0, height + 0.008, ahead] });
  vivid.add(shapes.box(1.5, 0.5, 0.02), CLOTH, { p: [0, height - 0.24, front] });
  for (const y of [height - 0.45, height - 0.4]) vivid.add(shapes.box(1.5, 0.02, 0.026), GILT, { p: [0, y, front] });
  for (let k = 0; k < 15; k++) vivid.add(shapes.cone(0.03, 0.09, 4), GILT, { p: [lerp(-0.72, 0.72, k / 14), height - 0.53, front], r: [Math.PI, 0, 0] });
  emblemPatch(kit, [0, height - 0.19], 0.17, () => front, 1, 0.014);
}

function scales({ vivid, wood }, x, y, z) {
  wood.add(shapes.box(0.22, 0.03, 0.14), TIMBER_DARK, { p: [x, y + 0.015, z] });
  vivid.add(shapes.cylinder(0.013, 0.016, 0.36, 8), BRASS, { p: [x, y + 0.2, z] });
  vivid.add(shapes.box(0.4, 0.02, 0.02), BRASS, { p: [x, y + 0.37, z] });
  for (const side of [-1, 1]) {
    for (const lean of [-0.06, 0.06]) wood.limb([x + side * 0.19, y + 0.37, z], [x + side * 0.19 + lean, y + 0.15, z], 0.005, TIMBER_DARK, { capsule: false, seg: 3 });
    vivid.add(shapes.cylinder(0.085, 0.055, 0.025, 12), BRASS, { p: [x + side * 0.19, y + 0.14, z] });
  }
}

function abacus({ vivid, wood }, x, y, z) {
  wood.add(shapes.box(0.36, 0.025, 0.2), TIMBER_DARK, { p: [x, y + 0.0125, z] });
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 6; k++) vivid.add(shapes.box(0.036, 0.03, 0.028), k % 3 ? CLOTH : GILT, { p: [x - 0.14 + k * 0.056, y + 0.04, z - 0.066 + row * 0.044] });
  }
}

function goods(kit) {
  const { ahead, height } = COUNTER;
  basket(kit, -1.02, height, ahead, 0.18, 0xe04428);
  basket(kit, 1.02, height, ahead, 0.18, 0xf0cc4e);
  abacus(kit, -0.18, height + 0.018, ahead + 0.1);
  scales(kit, 0.5, height + 0.018, ahead);
  silkRoll(kit, -0.58, height + 0.018, ahead - 0.09, 0.42, 0.06, 0x2f8f9a);
  silkRoll(kit, -0.58, height + 0.018, ahead + 0.05, 0.42, 0.06, 0xd8466a);
  silkRoll(kit, -0.58, height + 0.12, ahead - 0.02, 0.42, 0.06, 0xf0c04a);

  crate(kit, -1.08, 0, -0.1, [0.56, 0.46, 0.5], 0.06);
  crate(kit, -1.1, 0.47, -0.12, [0.44, 0.38, 0.4], -0.16);
  basket(kit, -1.1, 0.86, -0.12, 0.17, 0x5a9a40);
  jar(kit, 1.14, 0, -0.12, 0.85, 0x7a4a30);
  jar(kit, 0.66, 0, -0.34, 0.55, 0x4f6a5a);
  for (const side of [-1, 1]) lantern(kit, side * 0.95, POST.height - 0.06, POST.front, 0.85);
}

function banner(kit) {
  const { wood, vivid } = kit;
  const { pole, z, top, width, from, length } = BANNER;
  const depthAt = (x, y) => z + 0.05 * Math.sin((from - y) * 3.4 + (x - pole) * 2);
  wood.limb([pole, 0, z], [pole, top, z], 0.045, TIMBER_DARK, { capsule: false, radiusEnd: 0.03, seg: 8 });
  vivid.add(shapes.sphere(0.065, 10, 8), GILT, { p: [pole, top, z] });
  wood.limb([pole - 0.08, from + 0.03, z], [pole + width + 0.14, from + 0.03, z], 0.025, TIMBER_DARK, { capsule: false, seg: 6 });
  const hang = (x0, x1, y0, y1, color, thickness) => {
    const cloth = (s, t) => {
      const x = lerp(x0, x1, s);
      const y = lerp(y0, y1, t);
      return [x, y, depthAt(x, y) - thickness / 2];
    };
    vivid.add(slab(cloth, 3, 10, [0, 0, thickness]), color);
  };
  const left = pole + 0.08;
  const right = left + width;
  hang(left, right, from, from - length, CLOTH, 0.016);
  for (const x of [left, right - 0.035]) hang(x, x + 0.035, from, from - length, GILT, 0.026);
  hang(left, right, from - length, from - length - 0.05, GILT, 0.026);
  const center = [(left + right) / 2, from - 0.5];
  for (const facing of [-1, 1]) emblemPatch(kit, center, 0.2, depthAt, facing, 0.022);
}

function signBoard({ wood, vivid }) {
  const { y, z } = SIGN;
  wood.add(shapes.box(1.78, 0.6, 0.05), TIMBER_DARK, { p: [0, y, z - 0.055] });
  for (const side of [-1, 1]) {
    wood.limb([side * 0.7, POST.height, POST.front], [side * 0.7, y - 0.1, z - 0.07], 0.035, TIMBER_DARK, { capsule: false, seg: 6 });
    for (const lift of [-0.3, 0.3]) vivid.add(shapes.sphere(0.05, 8, 6), GILT, { p: [side * 0.89, y + lift, z - 0.05] });
  }
  const sign = plaqueBoard(['THUYỀN BUÔN'], { bg: 0x5a1712, fg: '#f6dfa6' });
  sign.mesh.position.set(0, y, z);
  return sign;
}

export function createBoatStall() {
  const kit = createKit();
  frame(kit);
  awning(kit);
  counter(kit);
  goods(kit);
  banner(kit);
  const sign = signBoard(kit);
  const group = new THREE.Group();
  group.add(assembleKit(kit), sign.mesh);
  return { group, sign };
}
