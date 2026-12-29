import { DOCK, DOCK_X } from './riverShape.js';

const HULL_GAP = 2.9;
const ASHORE = { back: 1.4, step: 0.9, side: 0.25 };
const SWING = { side: 0.95, back: 0.35 };
const WALL = { ramp: [0, 3.6], deck: [1, 6] };

export const HALF_BEAM = 3;
export const DECK_Y = 1.94;
export const BERTH = { x: DOCK_X, z: DOCK.z1 + HULL_GAP + HALF_BEAM };
export const GATE_HALF = 0.77;
export const RAMP = { half: 0.55, rail: 0.6, from: DOCK.z1 - 0.7 - BERTH.z, to: -2.86, foot: 0.06, top: DECK_Y + 0.04 };
export const TRADER = { x: -1.2, z: 2.35 };
export const GATE_MATE = { x: -1.25, z: -2.45 };

const FLOOR = { x0: -2.65, x1: 2.6, z0: RAMP.to, z1: 2.75 };
const LINE = [
  [-1.2, 1.5],
  [-1.2, 0.9],
  [2.2, 0.9],
  [2.2, -1.9],
  [0, -2.1],
  [0, -9],
];
const WALLS = [
  { span: [-0.7, -RAMP.rail, RAMP.from, -2.7], lift: WALL.ramp },
  { span: [RAMP.rail, 0.7, RAMP.from, -2.7], lift: WALL.ramp },
  { span: [-3.9, -0.72, -3.1, -2.74], lift: WALL.deck },
  { span: [0.72, 2.9, -3.1, -2.74], lift: WALL.deck },
  { span: [-3.9, 2.9, 2.74, 3.1], lift: WALL.deck },
  { span: [-4.1, -2.65, -3, 3], lift: WALL.deck },
  { span: [2.6, 3, -3, 3], lift: WALL.deck },
  { span: [1.36, 1.84, -0.24, 0.24], lift: WALL.deck },
  { span: [-3.7, 0.2, 1.45, 2.9], lift: WALL.deck },
  { span: [0.2, 2.7, 1.7, 2.9], lift: WALL.deck },
  { span: [-3.1, -1.6, -2.9, -1.45], lift: WALL.deck },
  { span: [-1.6, -0.9, -2.9, -2.1], lift: WALL.deck },
];

export const toWorld = ([x, z]) => ({ x: BERTH.x + x, z: BERTH.z + z });
export const BOAT_LINE = LINE.map(toWorld);
export const BOARDING = toWorld([0, -1.7]);
export const LANDING = { x: DOCK_X, z: DOCK.z1 - ASHORE.back };
export const BERTH_BOUNDS = { x0: BERTH.x - 5, x1: BERTH.x + 4, z0: DOCK.z1 - 2, z1: BERTH.z + 4 };

export const rampHeight = (dz) => RAMP.foot + ((RAMP.top - RAMP.foot) * (dz - RAMP.from)) / (RAMP.to - RAMP.from);

export function deckFloor(x, z) {
  const dx = x - BERTH.x;
  const dz = z - BERTH.z;
  if (dz >= RAMP.from && dz < RAMP.to) return Math.abs(dx) <= RAMP.rail ? rampHeight(dz) : null;
  return dz >= FLOOR.z0 && dz <= FLOOR.z1 && dx >= FLOOR.x0 && dx <= FLOOR.x1 ? DECK_Y : null;
}

export function inBerth(x, z) {
  if (deckFloor(x, z) !== null) return true;
  const dz = z - BERTH.z;
  return Math.abs(x - BERTH.x) <= SWING.side && dz >= RAMP.from - SWING.back && dz < RAMP.to;
}

export const ashoreSpot = (index) => ({
  x: DOCK_X + (index % 2 ? ASHORE.side : -ASHORE.side),
  z: DOCK.z1 - ASHORE.back - Math.floor(index / 2) * ASHORE.step,
});

export function createDeckWalls() {
  const boxes = WALLS.map(({ span: [x0, x1, z0, z1] }) => ({
    minX: BERTH.x + x0,
    maxX: BERTH.x + x1,
    minZ: BERTH.z + z0,
    maxZ: BERTH.z + z1,
    minY: Infinity,
    maxY: -Infinity,
    seeThrough: true,
  }));
  return {
    boxes,
    raise(up) {
      boxes.forEach((box, i) => {
        [box.minY, box.maxY] = up ? WALLS[i].lift : [Infinity, -Infinity];
      });
    },
  };
}
