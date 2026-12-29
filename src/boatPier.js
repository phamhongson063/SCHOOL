import * as THREE from 'three';
import { idleKeeper, keeperNPC, showKeeper } from './village.js';
import { boatGoods, boatHours, boatOpen, boatSail } from './boatTrade.js';
import { createBoatStall } from './boatStall.js';
import { CREW_SPOTS, boatBlocksView, createMerchantBoat } from './merchantBoat.js';
import { BERTH, BOARDING, BOAT_LINE, DECK_Y, LANDING, TRADER, createDeckWalls, deckFloor, toWorld } from './boatDeck.js';
import { dayOf } from './clock.js';
import { ITEMS } from './inventory.js';

const TRADER_LOOK = { shirt: 0x2f5a6a, pants: 0x2f2a26, skin: 0xd9a479, style: 'khan', khan: 0x8a3a24, iris: 0x3a2214 };
const TRADER_MODEL = 'vendor-indigo';
const CREW = [
  { look: { shirt: 0x7a5232, pants: 0x2f2a26, skin: 0xd9a479, style: 'khan', khan: 0x8a3a24, iris: 0x3a2214 }, model: 'worker-brown' },
  { look: { shirt: 0x5a4632, pants: 0x3a3430, skin: 0xe0ad84, style: 'toc', khan: 0x3a3430, iris: 0x4a2a18 }, model: 'man-brown' },
  { look: { shirt: 0x6e4a30, pants: 0x2f2a26, skin: 0xd9a479, style: 'khan', khan: 0x4a6a9a, iris: 0x3a2214 }, model: 'worker-brown' },
];
const FACING = Math.PI;
const CREW_DISTANCE = 60;
const VOYAGE = { arrive: 150, depart: 100 };
const BOB = { rate: 1.1, lift: 0.04, roll: 0.014, moored: 0.12, wake: 6 };

const signRows = (minutes) => ['THUYỀN BUÔN', boatOpen(minutes) ? boatGoods(dayOf(minutes)).map((item) => ITEMS[item].name).join(' · ') : boatHours()];

function under(object, parts) {
  for (let node = object; node; node = node.parent) if (parts.includes(node)) return true;
  return false;
}

export function createBoatPier(scene, now) {
  const { group: boat, moored } = createMerchantBoat();
  boat.position.set(BERTH.x, 0, BERTH.z);
  boat.visible = false;

  const { group: stall, sign } = createBoatStall();
  const trader = keeperNPC(TRADER_LOOK, TRADER_MODEL);
  const shop = [stall, trader.walker.group];
  for (const part of shop) {
    part.position.set(TRADER.x, DECK_Y, TRADER.z);
    part.rotation.y = FACING;
  }
  stall.traverse((node) => (node.receiveShadow = false));

  const crew = CREW.map(({ look, model }, i) => {
    const hand = keeperNPC(look, model);
    hand.walker.group.position.set(CREW_SPOTS[i].x, CREW_SPOTS[i].y, CREW_SPOTS[i].z);
    hand.walker.group.rotation.y = FACING;
    return hand;
  });
  const aboard = [trader, ...crew];
  for (const npc of aboard) showKeeper(npc, false);
  boat.add(...shop, ...crew.map((hand) => hand.walker.group));
  scene.add(boat);

  const walls = createDeckWalls();
  const at = new THREE.Vector3(LANDING.x, 0, LANDING.z);
  const stand = new THREE.Vector3(BOARDING.x, 0, BOARDING.z);
  let open = false;
  let shownSign = '';

  function berth(value) {
    open = value;
    walls.raise(open);
  }
  berth(boatOpen(now));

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
    const sway = THREE.MathUtils.lerp(BOB.moored, 1, Math.min(1, Math.abs(leg) * BOB.wake));
    boat.position.x = BERTH.x + (leg < 0 ? VOYAGE.arrive : VOYAGE.depart) * leg * Math.abs(leg);
    boat.position.y = Math.sin(t * BOB.rate) * BOB.lift * sway;
    boat.rotation.x = Math.sin(t * BOB.rate * 0.7) * BOB.roll * sway;
  }

  return {
    boat,
    at,
    stand,
    place: { look: toWorld([TRADER.x, TRADER.z]), line: BOAT_LINE },
    obstacles: walls.boxes,
    onBerth: null,
    get open() {
      return open;
    },
    floorAt: (x, z) => (open ? deckFloor(x, z) : null),
    blocksView: (x, y, z) => open && boatBlocksView(x - BERTH.x, y, z - BERTH.z),
    get clickables() {
      return boat.visible ? [boat] : [];
    },
    owns: (object) => under(object, [boat]),
    sells(object, from) {
      if (under(object, shop)) return true;
      return !under(object, [moored]) && deckFloor(from.x, from.z) === null;
    },
    update(t, camera, minutes) {
      if (boatOpen(minutes) !== open) {
        berth(!open);
        this.onBerth?.(open);
      }
      sail(t, minutes);
      const crewed = boat.visible && camera.position.distanceTo(boat.position) < CREW_DISTANCE;
      for (const npc of aboard) {
        showKeeper(npc, crewed);
        if (crewed) idleKeeper(npc, t);
      }
      if (boat.visible) refreshSign(minutes);
    },
  };
}
