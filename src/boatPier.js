import * as THREE from 'three';
import { Batch, freeze, shapes } from './toon.js';
import { GROUND_LAYER, earthMaterial, groundDecal, roundedRectGeometry } from './scenery.js';
import { idleKeeper, keeperNPC, plaqueBoard, showKeeper } from './village.js';
import { boatGoods, boatHours, boatOpen, boatSail } from './boatTrade.js';
import { dayOf } from './clock.js';
import { ITEMS } from './inventory.js';
import { DOCK, DOCK_X } from './riverShape.js';
import { GILT, LACQUER, TIMBER, TIMBER_DARK } from './palette.js';

const TRADER_LOOK = { shirt: 0x2f5a6a, pants: 0x2f2a26, skin: 0xd9a479, style: 'khan', khan: 0x8a3a24, iris: 0x3a2214 };
const TRADER_MODEL = 'vendor-indigo';
const PIER = { x: 42.7, z: 68.7 };
const REACH = 1.7;
const LINE = { from: 1.2, to: 10.5 };
const FACING = Math.PI;
const VIEW_DISTANCE = 90;
const TRADER_DISTANCE = 60;
const STALL = { ahead: 0.55, width: 1.7, depth: 0.55, height: 0.78 };
const POST = { side: 1.05, height: 2.75 };
const PATCH = { back: 0.7, front: 2.4, side: 1.5 };
const MOORING = { x: DOCK_X, z: DOCK.z1 + 1.25 };
const VOYAGE = 60;
const BOB = { rate: 1.1, lift: 0.03, roll: 0.018 };
const HULL = 0x5a3a22;
const DECK = 0x8a6a42;
const THATCH = 0xb08a52;
const SAIL = 0xb4542e;
const SAIL_BATTEN = 0x7a3a20;
const CANOPY = 0x2f5f78;
const CARGO = [0xd8402a, 0xe8c24a, 0x4f8a3a];

function basket(b, x, y, z, radius, color) {
  b.add(shapes.cylinder(radius, radius * 0.78, radius, 12), DECK, { p: [x, y + radius / 2, z] });
  for (let i = 0; i < 5; i++) {
    const turn = (i / 5) * Math.PI * 2;
    b.add(shapes.ico(radius * 0.38, 1), color, { p: [x + Math.cos(turn) * radius * 0.5, y + radius * 1.08, z + Math.sin(turn) * radius * 0.5] });
  }
  b.add(shapes.ico(radius * 0.4, 1), color, { p: [x, y + radius * 1.3, z] });
}

function stallMesh() {
  const b = new Batch();
  const { width, depth, height, ahead } = STALL;
  b.group([0, 0, ahead], [0, 0, 0], () => {
    b.add(shapes.rounded(width, 0.06, depth, 0.025), TIMBER, { p: [0, height - 0.03, 0] });
    b.add(shapes.box(width - 0.04, 0.34, 0.02), CANOPY, { p: [0, height - 0.21, depth / 2 + 0.005] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(shapes.box(0.07, height - 0.06, 0.07), TIMBER_DARK, { p: [sx * (width / 2 - 0.07), (height - 0.06) / 2, sz * (depth / 2 - 0.07)] });
    basket(b, -0.5, height, 0, 0.18, CARGO[0]);
    basket(b, 0.5, height, 0, 0.18, CARGO[1]);
  });
  for (const side of [-1, 1]) b.add(shapes.cylinder(0.05, 0.065, POST.height, 8), TIMBER_DARK, { p: [side * POST.side, POST.height / 2, 0] });
  b.add(shapes.box(POST.side * 2 + 0.2, 0.08, 0.08), TIMBER_DARK, { p: [0, POST.height - 0.04, 0] });
  b.add(shapes.box(POST.side * 2 + 0.5, 0.05, 1.3), CANOPY, { p: [0, POST.height + 0.05, 0.2], r: [0.14, 0, 0] });
  return b.mesh();
}

function boatMesh() {
  const b = new Batch();
  b.add(shapes.box(4.4, 0.5, 1.7), HULL, { p: [0, 0.12, 0] });
  for (const side of [-1, 1]) {
    b.add(shapes.box(1.3, 0.5, 1.4), HULL, { p: [side * 2.6, 0.28, 0], r: [0, 0, side * 0.32] });
    b.add(shapes.box(4.7, 0.1, 0.1), TIMBER_DARK, { p: [0, 0.42, side * 0.84] });
    b.add(shapes.box(4.42, 0.08, 0.02), LACQUER, { p: [0, 0.26, side * 0.86] });
  }
  b.add(shapes.box(4.3, 0.05, 1.56), DECK, { p: [0, 0.38, 0] });
  b.add(new THREE.CylinderGeometry(0.72, 0.72, 1.8, 14, 1, true, 0, Math.PI), THATCH, { p: [-1.1, 0.42, 0], r: [0, 0, Math.PI / 2] });
  b.limb([0.4, 0.4, 0], [0.4, 4.1, 0], 0.055, TIMBER_DARK, { capsule: false, seg: 6 });
  b.add(shapes.box(1.8, 2.3, 0.03), SAIL, { p: [-0.3, 2.6, 0.07] });
  for (let i = 0; i < 4; i++) b.add(shapes.box(1.9, 0.05, 0.07), SAIL_BATTEN, { p: [-0.3, 1.5 + i * 0.73, 0.07] });
  b.add(shapes.box(0.5, 0.2, 0.02), GILT, { p: [0.66, 3.98, 0] });
  CARGO.forEach((color, i) => basket(b, 1.05 + i * 0.52, 0.4, i % 2 ? 0.34 : -0.28, 0.26, color));
  return b.mesh();
}

const signRows = (minutes) => ['THUYỀN BUÔN', boatOpen(minutes) ? boatGoods(dayOf(minutes)).map((item) => ITEMS[item].name).join(' · ') : boatHours()];

export function createBoatPier(scene) {
  const root = new THREE.Group();
  const at = new THREE.Vector3(PIER.x, 0, PIER.z);
  const stand = new THREE.Vector3(PIER.x, 0, PIER.z - REACH);

  const patch = groundDecal(roundedRectGeometry(at.x - PATCH.side, at.z - PATCH.front, at.x + PATCH.side, at.z + PATCH.back, 0.5), earthMaterial(), GROUND_LAYER.earth);
  freeze(patch);

  const booth = new THREE.Group();
  booth.position.copy(at);
  booth.rotation.y = FACING;
  const sign = plaqueBoard(['THUYỀN BUÔN'], { bg: 0x1f4a6a, fg: '#f4efe2' });
  sign.mesh.position.set(0, 2.36, 0.08);
  booth.add(stallMesh(), sign.mesh);
  freeze(booth);

  const npc = keeperNPC(TRADER_LOOK, TRADER_MODEL);
  const trader = npc.walker.group;
  trader.position.copy(at);
  trader.rotation.y = FACING;
  showKeeper(npc, false);
  root.add(patch, booth, trader);

  const boat = new THREE.Group();
  boat.add(boatMesh());
  boat.position.set(MOORING.x, 0, MOORING.z);
  boat.visible = false;
  scene.add(root, boat);

  const parts = [booth, trader, boat];
  let shownSign = '';

  function refreshSign(minutes) {
    const rows = signRows(minutes);
    const key = rows.join('|');
    if (key === shownSign) return;
    shownSign = key;
    sign.paint(rows);
  }

  function sail(t, minutes) {
    const leg = boatSail(minutes);
    boat.visible = leg !== null;
    boat.matrixWorldAutoUpdate = boat.visible;
    if (!boat.visible) return;
    boat.position.x = MOORING.x + VOYAGE * leg * Math.abs(leg);
    boat.position.y = Math.sin(t * BOB.rate) * BOB.lift;
    boat.rotation.x = Math.sin(t * BOB.rate * 0.7) * BOB.roll;
  }

  return {
    root,
    boat,
    at,
    stand,
    place: { look: at, line: [LINE.from, LINE.to].map((ahead) => ({ x: at.x, z: at.z - ahead })) },
    obstacles: [
      { minX: at.x - POST.side - 0.08, maxX: at.x + POST.side + 0.08, minZ: at.z - STALL.ahead - STALL.depth / 2, maxZ: at.z + 0.3, minY: 0, maxY: POST.height },
    ],
    get clickables() {
      return root.visible ? parts.filter((part) => part.visible) : [];
    },
    owns(object) {
      for (let node = object; node; node = node.parent) if (parts.includes(node)) return true;
      return false;
    },
    update(t, camera, minutes) {
      const distance = camera.position.distanceTo(at);
      root.visible = distance < VIEW_DISTANCE;
      const shown = distance < TRADER_DISTANCE && boatOpen(minutes);
      showKeeper(npc, shown);
      sail(t, minutes);
      if (!root.visible) return;
      refreshSign(minutes);
      if (shown) idleKeeper(npc, t);
    },
  };
}
