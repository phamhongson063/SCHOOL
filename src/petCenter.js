import * as THREE from 'three';
import { createShophouse } from './architecture.js';
import { createAttention } from './attention.js';
import { claimHold, createSlotClaims, lineSlots } from './blessingSpots.js';
import { isOpenAt } from './clock.js';
import { PET } from './config.js';
import { pooledLight } from './lightPool.js';
import { GILT, LACQUER_BRIGHT, TIMBER, TIMBER_DARK } from './palette.js';
import { createPetModel, hasPetModel } from './petModel.js';
import { STAND } from './petPose.js';
import { GROUND_LAYER, groundDecal, roundedRectGeometry } from './scenery.js';
import { Batch, freeze, shapes } from './toon.js';
import { townWorks } from './townWorks.js';
import { idleKeeper, keeperNPC, lotFrame, paving, plaqueBoard, showKeeper } from './village.js';

export const PET_CENTER_NAME = 'Thú cưng';

const LOT = { x: 54.6, front: 8, width: 7, depth: 7.6, seed: 463 };
const KEEPER_LOOK = { shirt: 0x5f9a78, pants: 0x2f2a26, skin: 0xf0c09a, style: 'bun', hairColor: 0x3a2418, iris: 0x4a2a18, apron: 0xf4efe2 };
const KEEPER_MODEL = 'girl-jade';
const KEEPER = { x: -1.9, z: 1.35 };
const DESK = { ahead: 0.55, width: 1.5, depth: 0.5, height: 0.78 };
const REACH = 2;
const QUEUE = [
  { reach: REACH, offsets: [-0.9, 0, 0.9] },
  { reach: REACH + 1, offsets: [-1.2, 0, 1.2] },
];
const CUSHION = { x: 1.9, z: 1.1, radius: 0.46 };
const PAW_SIGN = { x: 3.1, z: 1.5, height: 2.3 };
const VIEW_DISTANCE = 90;
const KEEPER_DISTANCE = 60;
const LAMP = { color: 0xffd9a0, intensity: 15, distance: 9, height: 2.6 };
const CREAM = 0xfaf1dc;
const LEAF = 0x6ea56a;
const LINES = ['Đem bé nào tới vậy?', 'Để mình xem bé này nhé.', 'Bé nào cũng dễ thương hết!'];

const frame = lotFrame('south', LOT.x, LOT.front);

function pawBoard(b, { x, z, height }) {
  b.add(shapes.cylinder(0.05, 0.06, height, 8), TIMBER_DARK, { p: [x, height / 2, z] });
  b.add(shapes.cylinder(0.46, 0.46, 0.07, 24), TIMBER_DARK, { p: [x, height, z + 0.02], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.cylinder(0.41, 0.41, 0.09, 24), CREAM, { p: [x, height, z + 0.02], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.sphere(1, 16, 10), LEAF, { p: [x, height - 0.1, z + 0.06], s: [0.17, 0.14, 0.035] });
  for (const [dx, dy, size] of [[-0.2, 0.05, 0.066], [-0.075, 0.17, 0.074], [0.075, 0.17, 0.074], [0.2, 0.05, 0.066]]) b.add(shapes.sphere(1, 12, 8), LEAF, { p: [x + dx, height + dy, z + 0.06], s: [size, size * 1.25, 0.035] });
}

function furniture() {
  const b = new Batch();
  const { width, depth, height, ahead } = DESK;
  b.group([KEEPER.x, 0, KEEPER.z + ahead], [0, 0, 0], () => {
    b.add(shapes.rounded(width, 0.06, depth, 0.025), TIMBER, { p: [0, height - 0.03, 0] });
    b.add(shapes.box(width - 0.06, height - 0.1, 0.03), LEAF, { p: [0, (height - 0.1) / 2 + 0.03, depth / 2 - 0.03] });
    b.add(shapes.box(width - 0.06, 0.03, 0.035), GILT, { p: [0, height - 0.09, depth / 2 - 0.025] });
    for (const side of [-1, 1]) b.add(shapes.box(0.07, height - 0.06, depth - 0.06), TIMBER_DARK, { p: [side * (width / 2 - 0.06), (height - 0.06) / 2, 0] });
    b.add(shapes.cylinder(0.12, 0.09, 0.08, 16), LACQUER_BRIGHT, { p: [-0.48, height + 0.04, 0] });
    for (const [x, z] of [[-0.51, 0.02], [-0.45, -0.03], [-0.47, 0.04]]) b.add(shapes.sphere(0.035, 8, 6), 0xb98a52, { p: [x, height + 0.085, z] });
    b.add(shapes.rounded(0.3, 0.025, 0.22, 0.01), CREAM, { p: [0.42, height + 0.015, 0.02], r: [0, 0.15, 0] });
    b.add(shapes.cylinder(0.01, 0.01, 0.2, 6), TIMBER_DARK, { p: [0.45, height + 0.04, 0.03], r: [Math.PI / 2, 0, 0.7] });
  });
  b.add(shapes.torus(CUSHION.radius - 0.07, 0.1, 28), 0xd98a7a, { p: [CUSHION.x, 0.1, CUSHION.z], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.9] });
  b.add(shapes.cylinder(CUSHION.radius - 0.08, CUSHION.radius - 0.08, 0.08, 24), 0xf3d9c0, { p: [CUSHION.x, 0.06, CUSHION.z] });
  pawBoard(b, PAW_SIGN);
  const mesh = b.mesh();
  mesh.castShadow = true;
  return mesh;
}

export function createPetCenter(scene) {
  const house = createShophouse({ seed: LOT.seed, width: LOT.width, depth: LOT.depth, stories: 1 });
  const building = new THREE.Group();
  const sign = plaqueBoard([PET_CENTER_NAME.toUpperCase()], { bg: 0x2f5a44, fg: '#fff0c8', border: 0xfaf1dc });
  sign.mesh.scale.setScalar(1.35);
  sign.mesh.position.set(house.plaque.x, house.plaque.y, house.plaque.z + 0.06);
  building.add(house.group, sign.mesh, furniture());
  building.position.set(LOT.x, 0, LOT.front);
  building.rotation.y = frame.turn;

  const root = new THREE.Group();
  const half = LOT.width / 2;
  const floor = groundDecal(roundedRectGeometry(LOT.x - half - 0.3, LOT.front - 4, LOT.x + half + 0.3, LOT.front + 0.3, 0.4), paving(), GROUND_LAYER.mark + 1, 0.03);
  root.add(floor, building);
  scene.add(root);
  freeze(floor);
  freeze(building);

  const world = ({ x, z }) => {
    const at = frame.toWorld({ x, z });
    return new THREE.Vector3(at.x, 0, at.z);
  };
  const facing = frame.facing(0);
  const at = world(KEEPER);
  const stand = world({ x: KEEPER.x, z: KEEPER.z + REACH });
  const npc = keeperNPC(KEEPER_LOOK, KEEPER_MODEL);
  const keeper = npc.walker.group;
  keeper.position.copy(at);
  keeper.rotation.y = facing;
  const lamp = pooledLight(LAMP.color, 0, LAMP.distance, 2);
  lamp.position.copy(world({ x: 0, z: 2 })).setY(LAMP.height);
  root.add(keeper, lamp);

  let napper = null;
  if (hasPetModel('fox')) {
    napper = createPetModel('fox', 'honey');
    napper.group.position.copy(world(CUSHION)).setY(0.1);
    napper.group.rotation.y = facing + 0.7;
    napper.group.scale.setScalar(0.85);
    root.add(napper.group);
  }

  const attention = createAttention(keeper);
  const claims = createSlotClaims(lineSlots(at, facing, QUEUE));
  let clock = 0;
  let nearby = true;
  let present = true;

  const block = (x, z, hx, hz, maxY) => frame.box({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY });

  return {
    root,
    at,
    stand,
    obstacles: [
      ...house.obstacles.map(frame.box),
      block(KEEPER.x, KEEPER.z + 0.25, DESK.width / 2, 0.6, 1.8),
      block(CUSHION.x, CUSHION.z, CUSHION.radius, CUSHION.radius, 0.7),
      block(PAW_SIGN.x, PAW_SIGN.z, 0.15, 0.15, 2.8),
    ],
    attend: attention.attend,
    release: attention.release,
    get clickables() {
      if (!nearby) return [];
      return [building, ...(present ? [keeper] : []), ...(napper ? [napper.group] : [])];
    },
    owns(object) {
      for (let node = object; node; node = node.parent) if (node === building || node === keeper || (napper && node === napper.group)) return true;
      return false;
    },
    spotFor(id, from, speed) {
      const slot = claims.claim(id, clock, claimHold(from, at, speed));
      return new THREE.Vector3(slot.x, 0, slot.z);
    },
    leaveSpot: (id) => claims.release(id),
    say(text, seconds = 1.8) {
      npc.bubble.show(text, seconds, clock);
    },
    greet() {
      npc.bubble.show(LINES[Math.floor(Math.random() * LINES.length)], 2, clock);
    },
    update(t, camera, night, minutes) {
      clock = t;
      const distance = camera.position.distanceTo(at);
      nearby = distance < VIEW_DISTANCE;
      present = isOpenAt(PET.center, minutes) && townWorks.open('petCenter');
      root.visible = nearby;
      const shown = distance < KEEPER_DISTANCE && present;
      showKeeper(npc, shown);
      if (!nearby) return;
      lamp.intensity = night * LAMP.intensity;
      attention.update(t);
      if (shown) idleKeeper(npc, t);
      if (!napper) return;
      napper.group.visible = distance < KEEPER_DISTANCE;
      if (napper.group.visible) napper.setPose({ ...STAND, t, phase: 0, sleep: 1 });
    },
  };
}
