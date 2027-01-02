export const PET_HOUSE = { x: 169, front: -28, half: 12, depth: 23, height: 7, doorCells: 2, doorHalf: 1.8, doorHeight: 3.6 };

const WALL_CELL = 1;
const WALL_FACE = { outer: 0.2, inner: 0.8 };
const DOOR_ROWS = 4;
const CEILING_ROOM = 0.55;
export const HOUSE_LAYER = 'petHouse';
const DEG = Math.PI / 180;

export const toWorld = ({ x, z }) => ({ x: PET_HOUSE.x + x, z: PET_HOUSE.front + z });

export const boxOf = ({ x, z, hx, hz = hx, top }) => {
  const at = toWorld({ x, z });
  return { minX: at.x - hx, maxX: at.x + hx, minZ: at.z - hz, maxZ: at.z + hz, minY: 0, maxY: top };
};

export const KEEPER_SPOT = { x: -9.7, z: -13, facing: 90 * DEG, reach: 2 };
export const SHOP_SPOT = { x: -5.1, z: -1.25, facing: 180 * DEG, reach: 2 };
export const SHOP_STAND = { x: -5.1, z: -2.05, hx: 1.15, hz: 0.32 };
export const ALTAR = { x: 0, z: -11.5, radius: 2.75, tiers: [[2.75, 0.17], [2.25, 0.34], [1.75, 0.51]], stand: { x: 0, z: -7.7 } };
export const KITCHEN = { x: 8.4, z: -10.6, stand: { x: 5.5, z: -10.6 } };
export const SINK = { x: 10.55, z: -11.1 };
export const PORCH = { x: 0, z: 1.6 };
export const DOORWAY = { x: 0, z: 0 };
export const SWING = { x: 5, z: -20.5, top: 2.5, seat: 0.55 };
export const CHASE = { x: 5.6, z: -17, radius: 1.35 };

export const BEDS = {
  donut: { x: -9.5, z: -15.6 },
  basket: { x: -6.3, z: -16.4 },
  hammock: { x: -9, z: -18.2 },
  tent: { x: -5.4, z: -20.4 },
};
export const PERCH = { x: -9.7, z: -20.9, y: 2.1 };
export const TOWER = { x: 9.7, z: -20.6, y: 1.72 };
export const POOL = { x: 9.5, z: -16.8, radius: 1.15 };
export const BOWLS = [
  { x: 6.7, z: -9.3, turn: 200 },
  { x: 7, z: -11.9, turn: 20 },
  { x: 9.1, z: -12.3, turn: -25 },
];

const POD_X = -9.75;
export const POD_SIZE = 1.22;
export const POD_FIT = 1.3;
export const CARE_PODS = [-2.3, -5, -7.7, -10.4].map((z) => ({ x: POD_X, z, y: 0.66 * POD_SIZE }));
export const CARE_STAND = { x: -7.3, z: -6.35 };
export const COMPUTERS = { x: 11.1, z: -4.95, size: 1.38, half: 3.75, deep: 3.5, stand: { x: 7.1, z: -4.95 } };
export const CABINET = { x: 0, z: -21.8, half: 2.4, stand: { x: 0, z: -20.2 } };
export const WALL_SCREEN = { x: -11.16, y: 3.5, z: -6.35, width: 2.5, height: 1.25 };
export const CUSHIONS = [
  { x: -10.5, z: -16.8, r: 0.34, color: 'honey' },
  { x: -10.7, z: -17.3, r: 0.26, color: 'blush' },
  { x: -4.2, z: -17.2, r: 0.27, color: 'sage' },
  { x: -7.4, z: -21.3, r: 0.36, color: 'sky' },
  { x: -8, z: -21.5, r: 0.28, color: 'blush' },
];
export const TOYS = [
  { x: 3.4, z: -21.6, r: 0.2, color: 0 },
  { x: 7.3, z: -21.7, r: 0.16, color: 2 },
  { x: 10.7, z: -14.9, r: 0.24, color: 1 },
];

const at = (spot, act, extra = {}) => ({ x: spot.x, z: spot.z, y: 0, facing: 0, act, ...extra });
const eatAt = ({ x, z, turn }) => {
  const facing = turn * DEG;
  return { x: x - Math.sin(facing) * 0.5, z: z - Math.cos(facing) * 0.5, y: 0.03, facing, act: 'eat', gate: { x: 5, z: -10.6 } };
};

export const LODGER_SPOTS = {
  nap: [
    at(BEDS.donut, 'sleep', { y: 0.12, facing: 60 * DEG, gate: { x: -7.9, z: -14.9 } }),
    at(BEDS.basket, 'sleep', { y: 0.14, facing: 15 * DEG, gate: { x: -4.5, z: -15.3 } }),
    at(BEDS.hammock, 'sleep', { y: 0.5, facing: 90 * DEG, gate: { x: -7.5, z: -18 } }),
    at(BEDS.tent, 'sleep', { y: 0.14, facing: 25 * DEG, gate: { x: -4, z: -18.4 } }),
  ],
  heal: CARE_PODS.map((pod) => at({ x: pod.x - 0.18, z: pod.z }, 'sleep', { y: pod.y, facing: 90 * DEG, gate: { x: -7.7, z: pod.z } })),
  play: [
    at(CHASE, 'chase', { gate: { x: 3.6, z: -15.6 } }),
    at(POOL, 'bounce', { y: 0.16, facing: -60 * DEG, gate: { x: 7.9, z: -15.2 } }),
    at(SWING, 'swing', { y: SWING.seat, gate: { x: 4, z: -18.9 } }),
    at(TOWER, 'sit', { y: TOWER.y, facing: -35 * DEG, gate: { x: 7.9, z: -19 } }),
  ],
  eat: BOWLS.map(eatAt),
};

export const PLANTERS = [{ x: 8, z: -14.1, long: 2.2 }];
export const SACKS = [{ x: 10.35, z: -13, size: 0.95, hex: 0xe2cba0, turn: -0.9 }, { x: 10.7, z: -13.75, size: 0.72, hex: 0xd6b98a, turn: -1.2 }];
export const FOUNTAIN = { x: 8.9, z: -9.6 };

export const HUBS = { left: { x: -4.2, z: -13.4 }, back: { x: 0, z: -16.5 }, right: { x: 4.2, z: -13.4 } };

export const HOUSE_OBSTACLES = [
  { x: -1.9, z: -0.5, hx: 0.12, hz: 0.5, top: 4 },
  { x: 1.9, z: -0.5, hx: 0.12, hz: 0.5, top: 4 },
  { x: KEEPER_SPOT.x, z: KEEPER_SPOT.z, hx: 0.3, top: 1.7 },
  { x: SHOP_SPOT.x, z: SHOP_SPOT.z, hx: 0.3, top: 1.7 },
  { ...SHOP_STAND, hx: SHOP_STAND.hx + 0.05, hz: SHOP_STAND.hz + 0.05, top: 1.3 },
  ...[[2.7, 1.1], [2.3, 1.7], [1.7, 2.3], [1.1, 2.7]].map(([hx, hz]) => ({ x: ALTAR.x, z: ALTAR.z, hx, hz, top: 2 })),
  ...PLANTERS.map(({ x, z, long }) => ({ x, z, hx: long / 2, hz: 0.18, top: 0.9 })),
  { x: TOWER.x - 1.2, z: TOWER.z + 0.27, hx: 0.3, hz: 0.38, top: 1.6 },
  { x: TOWER.x - 1.75, z: TOWER.z + 0.48, hx: 0.3, hz: 0.38, top: 0.9 },
  ...CARE_PODS.map(({ x, z }) => ({ x, z, hx: 1.05, hz: 1, top: 2.2 })),
  ...[
    { x: 0, z: 0.05, hx: 2.05, hz: 0.2, top: 4 },
    ...[-1, 1].map((side) => ({ x: side * 2.3, z: 0.42, hx: 0.46, hz: 0.46, top: 3.2 })),
    ...[-0.9, -0.45, 0, 0.45, 0.9].map((angle) => ({ x: Math.sin(angle) * 1.42, z: 2.55 - Math.cos(angle) * 1.42, hx: 0.3, hz: 0.3, top: 1.2 })),
    { x: 0, z: 1.95, hx: 0.36, hz: 0.36, top: 1.6 },
  ].map(({ x, z, hx, hz, top }) => ({ x: COMPUTERS.x - z * COMPUTERS.size, z: COMPUTERS.z + x * COMPUTERS.size, hx: hz * COMPUTERS.size, hz: hx * COMPUTERS.size, top })),
  { x: CABINET.x, z: CABINET.z, hx: CABINET.half, hz: 0.42, top: 2.6 },
  ...SACKS.map(({ x, z, size }) => ({ x, z, hx: size * 0.38, top: 0.9 })),
  ...CUSHIONS.map(({ x, z, r }) => ({ x, z, hx: r * 0.75, top: 0.6 })),
  ...TOYS.map(({ x, z, r }) => ({ x, z, hx: r, top: 0.6 })),
  { x: BEDS.donut.x, z: BEDS.donut.z, hx: 0.55, top: 0.7 },
  { x: BEDS.basket.x, z: BEDS.basket.z, hx: 0.5, top: 0.7 },
  { x: BEDS.hammock.x, z: BEDS.hammock.z, hx: 1.1, hz: 0.45, top: 1.3 },
  { x: BEDS.tent.x, z: BEDS.tent.z, hx: 0.85, top: 2 },
  { x: PERCH.x, z: PERCH.z, hx: 0.75, top: 3 },
  { x: TOWER.x, z: TOWER.z, hx: 0.95, top: 3 },
  { x: POOL.x, z: POOL.z, hx: 1.1, top: 0.6 },
  { x: SWING.x, z: SWING.z, hx: 0.95, hz: 0.85, top: 2.6 },
  { x: SINK.x, z: SINK.z, hx: 0.5, hz: 1.7, top: 2.4 },
  { x: FOUNTAIN.x, z: FOUNTAIN.z, hx: 0.5, top: 1 },
  ...BOWLS.map(({ x, z }) => ({ x, z, hx: 0.2, top: 0.6 })),
  { x: -6.2, z: 1.3, hx: 1.3, hz: 0.5, top: 1.1 },
  { x: 6.4, z: 1.3, hx: 1.5, hz: 0.5, top: 1.1 },
  { x: -3.3, z: 1.9, hx: 0.45, top: 1.9 },
  { x: 3.4, z: 2.2, hx: 0.45, top: 1.9 },
  { x: -2.5, z: 4.4, hx: 0.16, top: 2.4 },
  { x: 2.5, z: 4.1, hx: 0.16, top: 2.4 },
];

export function buildPetHouse(world) {
  const { x, front, half, depth, height, doorCells } = PET_HOUSE;
  const [x0, x1, z0, z1] = [x - half, x + half - 1, front - depth, front - 1];
  const top = height - 1;
  world.fill(x0, 0, z0, x1, top, z0, 'plaster', HOUSE_LAYER);
  world.fill(x0, 0, z0, x0, top, z1, 'plaster', HOUSE_LAYER);
  world.fill(x1, 0, z0, x1, top, z1, 'plaster', HOUSE_LAYER);
  world.fill(x0, 0, z1, x - doorCells - 1, top, z1, 'plaster', HOUSE_LAYER);
  world.fill(x + doorCells, 0, z1, x1, top, z1, 'plaster', HOUSE_LAYER);
  world.fill(x - doorCells, DOOR_ROWS, z1, x + doorCells - 1, top, z1, 'plaster', HOUSE_LAYER);
  world.fill(x0, height, z0, x1, height, z1, 'roof', HOUSE_LAYER);
}

export function petHouseRoom() {
  const { x, front, half, depth, height, doorHalf, doorHeight } = PET_HOUSE;
  return {
    x0: x - half + WALL_CELL,
    x1: x + half - WALL_CELL,
    z0: front - depth + WALL_CELL,
    z1: front - WALL_CELL,
    top: height,
    sealed: true,
    door: { x0: x - doorHalf, x1: x + doorHalf, top: doorHeight, z: front, face: front - WALL_FACE.outer, sill: front - WALL_FACE.inner, out: 1 },
  };
}

export function hiddenSides(eye) {
  const { x, front, half, depth } = PET_HOUSE;
  const hidden = new Set();
  if (eye.z > front - WALL_CELL) hidden.add('front');
  if (eye.z < front - depth + WALL_CELL) hidden.add('back');
  if (eye.x < x - half + WALL_CELL) hidden.add('left');
  if (eye.x > x + half - WALL_CELL) hidden.add('right');
  return hidden;
}

const OPEN_SIDE = { near: 2, far: 0, low: 0 };
const SOLID = { near: 0.7, far: 0.7, low: -1 };
const LID_INSET = 1.1;
export const LID_Y = PET_HOUSE.height - 0.03;
const COVER_DISTANCE = 45;

function screenOf(across, along, { near, far, low }) {
  const { half, depth, height } = PET_HOUSE;
  const nearX = across * (half - near);
  const nearZ = along > 0 ? -near : near - depth;
  const farX = -across * (half - far);
  const farZ = along > 0 ? far - depth : -far;
  const side = half - far;
  const ends = across && along ? [{ x: nearX, z: farZ }, { x: farX, z: nearZ }] : across ? [{ x: nearX, z: -far }, { x: nearX, z: far - depth }] : [{ x: -side, z: nearZ }, { x: side, z: nearZ }];
  const [a, b] = ends.map(toWorld);
  return [[a, low], [b, low], [b, height], [a, height]].map(([{ x, z }, y]) => ({ x, y, z }));
}

export function openSideOf(eye) {
  const open = hiddenSides(eye);
  const across = open.has('left') ? -1 : open.has('right') ? 1 : 0;
  const along = open.has('front') ? 1 : open.has('back') ? -1 : 0;
  if (!across && !along) return null;
  return { corners: screenOf(across, along, OPEN_SIDE), doorShown: along <= 0 };
}

export function solidSideOf(eye) {
  const { x, front, half, depth } = PET_HOUSE;
  const across = eye.x < x - half ? -1 : eye.x > x + half ? 1 : 0;
  const along = eye.z > front ? 1 : eye.z < front - depth ? -1 : 0;
  if (!across && !along) return null;
  if (Math.hypot(eye.x - x, eye.z - front) > COVER_DISTANCE) return null;
  return { corners: screenOf(across, along, SOLID), doorShown: along > 0 };
}

export function lidOver(eye) {
  const { half, depth, height } = PET_HOUSE;
  if (eye.y > height - CEILING_ROOM) return null;
  const side = half - LID_INSET;
  const [a, b] = [toWorld({ x: -side, z: -LID_INSET }), toWorld({ x: side, z: LID_INSET - depth })];
  return [[a.x, a.z], [b.x, a.z], [b.x, b.z], [a.x, b.z]].map(([x, z]) => ({ x, y: LID_Y, z }));
}

export const aboveCeiling = (y) => y > PET_HOUSE.height - CEILING_ROOM;

export function inPetHouse({ x, z }) {
  const { half, depth, front } = PET_HOUSE;
  return Math.abs(x - PET_HOUSE.x) < half && z < front && z > front - depth;
}
