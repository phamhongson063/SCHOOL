import * as THREE from 'three';
import { shade, shapes } from './toon.js';
import { assembleKit, basket, crate, createKit, emblemPatch, jar, lantern, silkRoll } from './boatShapes.js';
import { plaqueBoard } from './village.js';
import { GILT, TIMBER_DARK } from './palette.js';

const { lerp } = THREE.MathUtils;

const COUNTER = { ahead: 0.55, width: 2.5, depth: 0.55, height: 0.8 };
const POST = { side: 1.25, z: 0.2, height: 2.36 };
const SIGN = { y: 2.74, z: 0.28, size: 1.2 };
const BOARD = 0xa9713f;
const CLOTH = 0xb8301e;
const BRASS = 0xc99a3e;

function frame({ wood, vivid }) {
  const { side, z, height } = POST;
  for (const x of [-side, side]) {
    vivid.add(shapes.cylinder(0.055, 0.065, height, 10), CLOTH, { p: [x, height / 2, z] });
    wood.limb([x, height - 0.42, z], [x - Math.sign(x) * 0.36, height - 0.04, z], 0.032, TIMBER_DARK, { capsule: false, seg: 6 });
  }
  wood.add(shapes.box(side * 2 + 0.4, 0.1, 0.1), TIMBER_DARK, { p: [0, height, z] });
  for (const x of [-side - 0.22, side + 0.22]) vivid.add(shapes.sphere(0.06, 10, 8), GILT, { p: [x, height, z] });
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
  for (const side of [-1, 1]) lantern(kit, side * 0.95, POST.height - 0.04, POST.z, 0.8);
}

export function createBoatStall() {
  const kit = createKit();
  frame(kit);
  counter(kit);
  goods(kit);
  const sign = plaqueBoard(['THUYỀN BUÔN'], { bg: 0x5a1712, fg: '#f6dfa6' });
  const { y, z, size } = SIGN;
  sign.mesh.position.set(0, y, z);
  sign.mesh.scale.setScalar(size);
  kit.wood.add(shapes.box(1.6 * size + 0.14, 0.45 * size + 0.12, 0.05), TIMBER_DARK, { p: [0, y, z - 0.055] });
  const group = new THREE.Group();
  group.add(assembleKit(kit), sign.mesh);
  return { group, sign };
}
