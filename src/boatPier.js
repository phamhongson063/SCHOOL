import * as THREE from 'three';
import { freeze } from './toon.js';
import { GROUND_LAYER, earthMaterial, groundDecal, roundedRectGeometry } from './scenery.js';
import { idleKeeper, keeperNPC, showKeeper } from './village.js';
import { boatGoods, boatHours, boatOpen, boatSail } from './boatTrade.js';
import { STALL_FOOTPRINT, createBoatStall } from './boatStall.js';
import { BOAT_BERTH, DECKHAND, boatBlocksView, createMerchantBoat } from './merchantBoat.js';
import { dayOf } from './clock.js';
import { ITEMS } from './inventory.js';

const TRADER_LOOK = { shirt: 0x2f5a6a, pants: 0x2f2a26, skin: 0xd9a479, style: 'khan', khan: 0x8a3a24, iris: 0x3a2214 };
const TRADER_MODEL = 'vendor-indigo';
const DECKHAND_LOOK = { shirt: 0x7a5232, pants: 0x2f2a26, skin: 0xd9a479, style: 'khan', khan: 0x8a3a24, iris: 0x3a2214 };
const DECKHAND_MODEL = 'worker-brown';
const PIER = { x: 42.7, z: 68.7 };
const REACH = 1.7;
const LINE = { from: 1.2, to: 10.5 };
const FACING = Math.PI;
const VIEW_DISTANCE = 90;
const TRADER_DISTANCE = 60;
const PATCH = { back: 0.7, front: 2.4, side: 1.85 };
const VOYAGE = 60;
const BOB = { rate: 1.1, lift: 0.03, roll: 0.018 };

const signRows = (minutes) => ['THUYỀN BUÔN', boatOpen(minutes) ? boatGoods(dayOf(minutes)).map((item) => ITEMS[item].name).join(' · ') : boatHours()];

export function createBoatPier(scene) {
  const root = new THREE.Group();
  const at = new THREE.Vector3(PIER.x, 0, PIER.z);
  const stand = new THREE.Vector3(PIER.x, 0, PIER.z - REACH);

  const patch = groundDecal(roundedRectGeometry(at.x - PATCH.side, at.z - PATCH.front, at.x + PATCH.side, at.z + PATCH.back, 0.5), earthMaterial(), GROUND_LAYER.earth);
  freeze(patch);

  const { group: booth, sign } = createBoatStall();
  booth.position.copy(at);
  booth.rotation.y = FACING;
  freeze(booth);

  const npc = keeperNPC(TRADER_LOOK, TRADER_MODEL);
  const trader = npc.walker.group;
  trader.position.copy(at);
  trader.rotation.y = FACING;
  showKeeper(npc, false);
  root.add(patch, booth, trader);

  const { group: boat, moored } = createMerchantBoat();
  const deckhand = keeperNPC(DECKHAND_LOOK, DECKHAND_MODEL);
  deckhand.walker.group.position.set(DECKHAND.x, DECKHAND.y, DECKHAND.z);
  deckhand.walker.group.rotation.y = FACING;
  showKeeper(deckhand, false);
  boat.add(deckhand.walker.group);
  boat.position.set(BOAT_BERTH.x, 0, BOAT_BERTH.z);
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
    moored.visible = leg === 0;
    boat.position.x = BOAT_BERTH.x + VOYAGE * leg * Math.abs(leg);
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
      { minX: at.x - STALL_FOOTPRINT.side, maxX: at.x + STALL_FOOTPRINT.side, minZ: at.z - STALL_FOOTPRINT.front, maxZ: at.z + STALL_FOOTPRINT.back, minY: 0, maxY: STALL_FOOTPRINT.height },
    ],
    blocksView: (x, y, z) => boat.visible && moored.visible && boatBlocksView(x - BOAT_BERTH.x, y, z - BOAT_BERTH.z),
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
      const crewed = boat.visible && distance < TRADER_DISTANCE;
      showKeeper(deckhand, crewed);
      if (crewed) idleKeeper(deckhand, t);
      if (!root.visible) return;
      refreshSign(minutes);
      if (shown) idleKeeper(npc, t);
    },
  };
}
