import * as THREE from 'three';
import { createAttention } from './attention.js';
import { claimHold, createSlotClaims, lineSlots } from './blessingSpots.js';
import { isOpenAt } from './clock.js';
import { PET } from './config.js';
import { createLanternGlow } from './lanternGlow.js';
import { pooledLight } from './lightPool.js';
import { createPetAltar } from './petAltar.js';
import { pets } from './petHome.js';
import { createPetHouseLife } from './petHouseLife.js';
import { ALTAR, CABINET, CARE_PODS, CARE_STAND, COMPUTERS, DOORWAY, HOUSE_OBSTACLES, KEEPER_SPOT, KITCHEN, PET_HOUSE, PORCH, SHOP_SPOT, SHOP_STAND, boxOf, hiddenSides, inPetHouse, toWorld } from './petHousePlan.js';
import { createPetHouseRooms } from './petHouseRooms.js';
import { createPetHouseTech } from './petHouseTech.js';
import { createPetCabinet } from './petCabinet.js';
import { createPetStation } from './petStation.js';
import { createPetHouseShell } from './petHouseShell.js';
import { freeze } from './toon.js';
import { townWorks } from './townWorks.js';
import { idleKeeper, keeperNPC, showKeeper } from './village.js';

export const PET_CENTER_NAME = 'Nhà thú cưng';

const KEEPER_LOOK = { shirt: 0x5f9a78, pants: 0x2f2a26, skin: 0xf0c09a, style: 'bun', hairColor: 0x3a2418, iris: 0x4a2a18, apron: 0xf4efe2 };
const NIGHT_LOOK = { shirt: 0x3f5a86, pants: 0x2a2c36, skin: 0xe9b98e, style: 'bui', hairColor: 0x2a1c14, iris: 0x3a2a1c, apron: 0xe8e2f2 };
const SELLER_LOOK = { shirt: 0x5f7fb0, pants: 0x2f2a26, skin: 0xf0c09a, style: 'bui', hairColor: 0x3a2418, iris: 0x4a2a18, apron: 0xf4efe2 };
const NIGHT_SELLER_LOOK = { shirt: 0x6a86b8, pants: 0x2a2c36, skin: 0xf0c6a4, style: 'bun', hairColor: 0x2a1c14, iris: 0x3a2a1c };
const DESKS = {
  keeper: {
    spot: KEEPER_SPOT,
    staff: [{ look: KEEPER_LOOK, model: 'girl-jade' }, { look: NIGHT_LOOK, model: 'man-brown' }],
    queue: [[-0.7, 0, 0.9], [-0.6, 0.2, -1.1]],
    lines: ['Đem bé nào tới vậy?', 'Để mình xem bé này nhé.', 'Bé nào cũng dễ thương hết!'],
  },
  shop: {
    spot: SHOP_SPOT,
    staff: [{ look: SELLER_LOOK, model: 'farmgirl-blue' }, { look: NIGHT_SELLER_LOOK, model: 'aodai-blue' }],
    queue: [[-0.8, 0, 0.8], [-0.7, 0.1, 0.9]],
    lines: ['Bùa mới về đây!', 'Đi bắt thú nhớ đem bùa nha!', 'Cần món nào cứ nói mình nhé.'],
  },
};
const PEEK_DISTANCE = 26;
const SIGHT_DISTANCE = 150;
const LIGHTS = [
  { at: { x: 0, z: -5.2 }, y: 5.2, color: 0xffdfae, intensity: 44, distance: 21 },
  { at: { x: 0, z: -14 }, y: 5.4, color: 0xe6d2ff, intensity: 34, distance: 20 },
];
const INSIDE = { x: PET_HOUSE.half - 0.7, back: 0.7 - PET_HOUSE.depth, front: -0.6 };
const LOW = 0.3;
const NOTHING = new Set();

const placeOf = (local) => {
  const { x, z } = toWorld(local);
  return new THREE.Vector3(x, 0, z);
};

const within = (root, object) => {
  for (let node = object; node; node = node.parent) if (node === root) return true;
  return false;
};

function createDesk({ spot, staff: looks, queue, lines }, inside) {
  const at = placeOf(spot);
  const ahead = { x: Math.sin(spot.facing), z: Math.cos(spot.facing) };
  const staff = looks.map(({ look, model }) => {
    const npc = keeperNPC(look, model);
    const { group } = npc.walker;
    group.position.set(spot.x, 0.02, spot.z);
    group.rotation.y = spot.facing;
    inside.add(group);
    return { npc, group, attention: createAttention(group) };
  });
  const claims = createSlotClaims(lineSlots(at, spot.facing, queue.map((offsets, row) => ({ reach: spot.reach + row, offsets }))));
  let shift = staff[0];
  let clock = 0;
  const say = (text, seconds = 1.8) => shift.npc.bubble.show(text, seconds, clock);

  return {
    at,
    stand: placeOf({ x: spot.x + ahead.x * spot.reach, z: spot.z + ahead.z * spot.reach }),
    get group() {
      return shift.group;
    },
    say,
    greet: () => say(lines[Math.floor(Math.random() * lines.length)], 2),
    attend: (member, seconds) => shift.attention.attend(member, seconds),
    release: (member) => staff.forEach(({ attention }) => attention.release(member)),
    spotFor(id, from, speed) {
      const slot = claims.claim(id, clock, claimHold(from, at, speed));
      return new THREE.Vector3(slot.x, 0, slot.z);
    },
    leaveSpot: (id) => claims.release(id),
    show(t, night, shown) {
      clock = t;
      shift = staff[night ? 1 : 0];
      for (const worker of staff) showKeeper(worker.npc, shown && worker === shift);
    },
    update(t, present) {
      shift.attention.update(t);
      if (present) idleKeeper(shift.npc, t);
    },
  };
}

export function createPetCenter(scene, { owners = () => [], visitor = () => null, crowd = () => [], walkable = () => true, stored = () => [] } = {}) {
  const shell = createPetHouseShell(PET_CENTER_NAME);
  const rooms = createPetHouseRooms();
  const life = createPetHouseLife({ owners, petsOf: (id) => pets.list(id) });
  const altar = createPetAltar();
  const tech = createPetHouseTech();
  const station = createPetStation();
  const cabinet = createPetCabinet({ stored });
  const root = new THREE.Group();
  root.position.set(PET_HOUSE.x, 0, PET_HOUSE.front);
  const inside = new THREE.Group();
  const lampGlow = createLanternGlow(shell.lamps.map((position) => ({ position, tint: 0xffc070 })));
  inside.add(rooms.group, tech.group, station.group, cabinet.group, altar.group, life.root);
  root.add(shell.group, lampGlow.object, inside);
  scene.add(root);
  root.updateMatrixWorld(true);
  freeze(shell.group);
  freeze(rooms.group);
  freeze(tech.still);
  freeze(station.still);
  freeze(cabinet.still);

  const door = placeOf(DOORWAY);
  const keeper = createDesk(DESKS.keeper, inside);
  const shop = createDesk(DESKS.shop, inside);
  const desks = [keeper, shop];
  const lights = LIGHTS.map(({ at: spot, y, color, intensity, distance }) => {
    const light = pooledLight(color, 0, distance, 2);
    light.position.set(spot.x, y, spot.z);
    inside.add(light);
    return { light, intensity };
  });

  const altarAt = placeOf(ALTAR);
  let clock = 0;
  let present = true;
  let indoors = false;
  let visited = false;

  function conceal(sides) {
    shell.parts.conceal(sides);
    rooms.parts.conceal(sides);
    tech.screen.visible = !sides.has('left');
    station.group.visible = !sides.has('right');
    cabinet.group.visible = !sides.has('back');
  }

  const nearby = () =>
    crowd()
      .filter((body) => inPetHouse(body))
      .map(({ x, z, radius }) => ({ x: x - PET_HOUSE.x, z: z - PET_HOUSE.front, radius }));

  function spotAt({ x, y, z }) {
    const lx = x - PET_HOUSE.x;
    const lz = z - PET_HOUSE.front;
    if (Math.abs(lx) > INSIDE.x || lz < INSIDE.back || lz > INSIDE.front) return lz > 0 && y < LOW ? null : 'desk';
    if (lz < CABINET.z + 0.7 && Math.abs(lx - CABINET.x) < CABINET.half && y > 0.06 && y < 3.3) return 'store';
    if (Math.hypot(lx - ALTAR.x, lz - ALTAR.z) < ALTAR.radius + 0.25 && y > 0.05) return 'altar';
    if (lx < CARE_PODS[0].x + 1.15 && lz > CARE_PODS.at(-1).z - 1.2 && y > 0.06 && y < 2.4) return 'care';
    if (Math.abs(lx - SHOP_STAND.x) < SHOP_STAND.hx + 0.25 && lz > SHOP_STAND.z - 0.9 && y > 0.06) return 'shop';
    if (lx < KEEPER_SPOT.x + 1.5 && Math.abs(lz - KEEPER_SPOT.z) < 1.4 && y > LOW) return 'desk';
    if (lx > COMPUTERS.x - COMPUTERS.deep && Math.abs(lz - COMPUTERS.z) < COMPUTERS.half && y > 0.06) return 'computer';
    if (lx > KITCHEN.x - 2.2 && Math.abs(lz - KITCHEN.z) < 2.6 && y > 0.06 && y < 2.8) return 'kitchen';
    return null;
  }

  return {
    root,
    inside,
    outer: shell.outer,
    at: keeper.at,
    stand: keeper.stand,
    door,
    porch: placeOf(PORCH),
    label: placeOf({ x: 0, z: -PET_HOUSE.depth / 2 }),
    spots: {
      shop,
      altar: { at: altarAt, stand: placeOf(ALTAR.stand) },
      care: { at: placeOf({ x: CARE_PODS[0].x, z: CARE_STAND.z }), stand: placeOf(CARE_STAND) },
      kitchen: { at: placeOf(KITCHEN), stand: placeOf(KITCHEN.stand) },
      store: { at: placeOf(CABINET), stand: placeOf(CABINET.stand) },
      computer: { at: placeOf(COMPUTERS), stand: placeOf(COMPUTERS.stand) },
    },
    obstacles: HOUSE_OBSTACLES.map(boxOf),
    attend: keeper.attend,
    release: keeper.release,
    get clickables() {
      return root.visible ? [...shell.parts.shown(), ...(inside.visible ? [...rooms.parts.shown(), tech.still, ...(station.group.visible ? [station.still] : []), ...(cabinet.group.visible ? [cabinet.still] : []), ...(present ? desks.map(({ group }) => group) : []), ...life.groups()] : [])] : [];
    },
    targetOf({ object, point }) {
      const key = inside.visible ? life.keyAt(object) : null;
      if (key !== null) return { kind: 'lodger', key };
      if (within(keeper.group, object)) return { kind: 'desk' };
      if (within(shop.group, object)) return { kind: 'shop' };
      if (within(station.group, object)) return { kind: 'computer' };
      if (within(cabinet.group, object)) return { kind: 'store' };
      if (!within(shell.group, object) && !within(rooms.group, object) && !within(tech.still, object)) return null;
      const kind = spotAt(point);
      return kind && { kind };
    },
    get visited() {
      return visited;
    },
    showWhole: () => conceal(NOTHING),
    lodgerOf: (key) => life.petOf(key),
    lodgerSpot: (key) => life.spotOf(key),
    lodgerGroups: () => life.groups(),
    cheer: (key) => life.cheer(key, clock),
    flare: (color) => altar.flare(clock, color),
    moving: () => indoors && (life.moving || altar.flaring),
    spotFor: keeper.spotFor,
    leaveSpot: keeper.leaveSpot,
    say: keeper.say,
    greet: keeper.greet,
    update(dt, t, camera, night, minutes) {
      clock = t;
      const eye = camera.position;
      const reach = Math.hypot(eye.x - door.x, eye.z - door.z);
      present = townWorks.open('petCenter');
      root.visible = reach < SIGHT_DISTANCE;
      const guest = visitor();
      visited = !!guest && inPetHouse(guest);
      indoors = visited || inPetHouse(eye);
      const sides = visited ? hiddenSides(eye) : NOTHING;
      conceal(sides);
      inside.visible = root.visible && (indoors || (eye.z > door.z - 1 && reach < PEEK_DISTANCE));
      for (const desk of desks) desk.show(t, isOpenAt(PET.center.nightShift, minutes), inside.visible && present);
      shell.setNight(night);
      lampGlow.update(t, sides.has('front') ? 0 : night);
      if (!inside.visible) {
        life.rest();
        return;
      }
      rooms.setNight(night);
      for (const { light, intensity } of lights) light.intensity = night * intensity;
      altar.update(dt, t);
      cabinet.update(t);
      station.update(t, { lodgers: life.groups().length, tended: CARE_PODS.filter((_, i) => life.occupied(`heal:${i}`)).length });
      tech.update(t, { tended: CARE_PODS.map((_, i) => life.occupied(`heal:${i}`)) });
      life.update(dt, t, { minutes, night: night > 0.5, people: nearby(), walkable: (x, z) => walkable(PET_HOUSE.x + x, PET_HOUSE.front + z) });
      for (const desk of desks) desk.update(t, present);
    },
  };
}
