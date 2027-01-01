export const PET_HOUSE = { x: 171, front: -28, half: 10, depth: 17, height: 5, doorCells: 2, doorHalf: 1.8, doorHeight: 3.6 };

const WALL_CELL = 1;
const DOOR_ROWS = 4;
const CEILING_ROOM = 0.55;
export const HOUSE_LAYER = 'petHouse';
const DEG = Math.PI / 180;

export const toWorld = ({ x, z }) => ({ x: PET_HOUSE.x + x, z: PET_HOUSE.front + z });

export const boxOf = ({ x, z, hx, hz = hx, top }) => {
  const at = toWorld({ x, z });
  return { minX: at.x - hx, maxX: at.x + hx, minZ: at.z - hz, maxZ: at.z + hz, minY: 0, maxY: top };
};

export const KEEPER_SPOT = { x: -7.7, z: -7.4, facing: 90 * DEG, reach: 2 };
export const ALTAR = { x: 0, z: -13.6, radius: 1.75, stand: { x: 0, z: -11.1 } };
export const KITCHEN = { x: 6.4, z: -5.7, stand: { x: 3.7, z: -5.7 } };
export const PORCH = { x: 0, z: 1.6 };
export const DOORWAY = { x: 0, z: 0 };
export const SWING = { x: 4.3, z: -14.7, top: 2.5, seat: 0.55 };
export const CHASE = { x: 5.2, z: -11.2, radius: 1.15 };

export const BEDS = {
  donut: { x: -7.6, z: -10.3 },
  basket: { x: -5.1, z: -11.5 },
  hammock: { x: -7.3, z: -12.7 },
  tent: { x: -4.5, z: -14.7 },
};
export const PERCH = { x: -7.9, z: -15, y: 2.1 };
export const TOWER = { x: 7.9, z: -14.7, y: 1.72 };
export const POOL = { x: 7.5, z: -11.8, radius: 1.05 };
export const BOWLS = [
  { x: 5, z: -4.8, turn: 200 },
  { x: 5.5, z: -6.8, turn: 20 },
  { x: 7.3, z: -7.1, turn: -25 },
];

const POD_X = -8.1;
export const CARE_PODS = [-1.75, -3.05, -4.35, -5.65].map((z) => ({ x: POD_X, z, y: 0.74 }));
export const CARE_STAND = { x: -6.5, z: -3.7 };
export const COMPUTERS = { x: 5.6, z: -1.25, seats: [-0.62, 0.62] };
export const WALL_SCREEN = { x: -9.16, y: 2.18, z: -7.4, width: 2.5, height: 1.25 };
export const CUSHIONS = [
  { x: -8.5, z: -11.4, r: 0.34, color: 'honey' },
  { x: -8.7, z: -11.9, r: 0.26, color: 'blush' },
  { x: -3.5, z: -11.9, r: 0.27, color: 'sage' },
  { x: -6.3, z: -15.5, r: 0.36, color: 'sky' },
  { x: -6.85, z: -15.7, r: 0.28, color: 'blush' },
];
export const TOYS = [
  { x: 3.5, z: -15.6, r: 0.2, color: 0 },
  { x: 6.4, z: -15.6, r: 0.16, color: 2 },
  { x: 8.75, z: -10.1, r: 0.24, color: 1 },
];

const at = (spot, act, extra = {}) => ({ x: spot.x, z: spot.z, y: 0, facing: 0, act, ...extra });
const eatAt = ({ x, z, turn }) => {
  const facing = turn * DEG;
  return { x: x - Math.sin(facing) * 0.5, z: z - Math.cos(facing) * 0.5, y: 0.03, facing, act: 'eat', gate: { x: 3.6, z: -6.1 } };
};

export const LODGER_SPOTS = {
  nap: [
    at(BEDS.donut, 'sleep', { y: 0.12, facing: 60 * DEG, gate: { x: -5.9, z: -9.3 } }),
    at(BEDS.basket, 'sleep', { y: 0.14, facing: 15 * DEG, gate: { x: -3.4, z: -10.4 } }),
    at(BEDS.hammock, 'sleep', { y: 0.5, facing: 90 * DEG, gate: { x: -5.9, z: -12.6 } }),
    at(BEDS.tent, 'sleep', { y: 0.14, facing: 25 * DEG, gate: { x: -3.2, z: -12.7 } }),
  ],
  heal: CARE_PODS.map((pod) => at(pod, 'sleep', { y: pod.y, facing: 90 * DEG, gate: { x: -6.5, z: pod.z } })),
  play: [
    at(CHASE, 'chase', { gate: { x: 3.3, z: -10.2 } }),
    at(POOL, 'bounce', { y: 0.16, facing: -60 * DEG, gate: { x: 6.2, z: -10.2 } }),
    at(SWING, 'swing', { y: SWING.seat, gate: { x: 3.6, z: -12.9 } }),
    at(TOWER, 'sit', { y: TOWER.y, facing: -35 * DEG, gate: { x: 6.3, z: -13.5 } }),
  ],
  eat: BOWLS.map(eatAt),
};

export const HUB = { x: 0, z: -9.2 };

export const HOUSE_OBSTACLES = [
  { x: -1.9, z: -0.5, hx: 0.12, hz: 0.5, top: 4 },
  { x: 1.9, z: -0.5, hx: 0.12, hz: 0.5, top: 4 },
  { x: KEEPER_SPOT.x, z: KEEPER_SPOT.z, hx: 0.3, top: 1.7 },
  { x: ALTAR.x, z: ALTAR.z, hx: 1.6, top: 3 },
  { x: ALTAR.x, z: ALTAR.z - 1.55, hx: 1.75, hz: 0.25, top: 3.4 },
  { x: -2.3, z: -15.35, hx: 0.5, hz: 0.6, top: 1 },
  { x: 2.3, z: -15.35, hx: 0.5, hz: 0.6, top: 1 },
  { x: -5.9, z: -8.55, hx: 1.35, hz: 0.18, top: 0.9 },
  { x: 5.9, z: -8.6, hx: 0.95, hz: 0.18, top: 0.9 },
  { x: TOWER.x - 1.2, z: TOWER.z + 0.27, hx: 0.3, hz: 0.38, top: 1.6 },
  { x: TOWER.x - 1.75, z: TOWER.z + 0.48, hx: 0.3, hz: 0.38, top: 0.9 },
  ...CARE_PODS.map(({ x, z }) => ({ x, z, hx: 0.95, hz: 0.55, top: 1.9 })),
  { x: COMPUTERS.x, z: COMPUTERS.z, hx: 1.3, hz: 0.38, top: 1.5 },
  ...COMPUTERS.seats.map((dx) => ({ x: COMPUTERS.x + dx, z: COMPUTERS.z - 0.7, hx: 0.2, top: 0.6 })),
  { x: 8.15, z: -3.83, hx: 0.36, top: 0.9 },
  { x: 7.35, z: -3.75, hx: 0.28, top: 0.7 },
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
  { x: 8.55, z: -5.6, hx: 0.5, hz: 1.7, top: 2.4 },
  { x: KITCHEN.x + 0.5, z: -5, hx: 0.5, top: 1 },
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
    door: { x0: x - doorHalf, x1: x + doorHalf, top: doorHeight, z: front, out: 1 },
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

export const aboveCeiling = (y) => y > PET_HOUSE.height - CEILING_ROOM;

export function inPetHouse({ x, z }) {
  const { half, depth, front } = PET_HOUSE;
  return Math.abs(x - PET_HOUSE.x) < half && z < front && z > front - depth;
}
