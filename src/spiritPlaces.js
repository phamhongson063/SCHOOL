import { SPIRIT } from './config.js';

export const SPIRIT_NAME = 'Động tiên';

export const CAVE = { x: 240, y: 40, z: -100, radius: 17, height: 15, walk: 14.4 };
export const CAVE_BOUNDS = { x0: CAVE.x - 20, z0: CAVE.z - 20, x1: CAVE.x + 20, z1: CAVE.z + 20 };
export const POOL = { x: CAVE.x, z: CAVE.z - 8.5, radius: 3.5, rim: 4.1 };
export const CLIFF = { half: 6, z: CAVE.z - 12 };
export const PORTAL = { x: CAVE.x, z: CAVE.z + 13.4, stand: { x: CAVE.x, z: CAVE.z + 11.4 } };
export const ARRIVAL = { x: CAVE.x, y: CAVE.y, z: CAVE.z + 10, facing: Math.PI };

export const GATE = {
  x: -74,
  z: -37,
  pad: { x: -74, z: -34.5, radius: 3.6, blend: 7, sink: 1 },
  stand: { x: -74, z: -35.2 },
  exit: { x: -74, z: -34, facing: 0 },
  clear: 8,
  path: [
    [-60.5, -38],
    [-65, -34.5],
    [-70, -33],
    [-74, -34],
  ],
};

const RINGS = { radii: [6.4, 8.8, 11.2, 13.6], gap: 2.2, aisle: 1.9, spread: Math.PI * 0.62, reach: 13.2, back: -8 };
const STAND_GAP = 1;
const VIEW_MARGIN = 0.8;
const FLOOR_MARGIN = 0.15;

function ringPlots(radius) {
  const step = RINGS.gap / radius;
  const spots = [];
  for (let k = 0; k * step <= RINGS.spread; k++) {
    for (const side of [-1, 1]) {
      const angle = side * (Math.asin(RINGS.aisle / radius) + k * step);
      const x = POOL.x + Math.sin(angle) * radius;
      const z = POOL.z + Math.cos(angle) * radius;
      if (Math.hypot(x - CAVE.x, z - CAVE.z) > RINGS.reach || z - CAVE.z < RINGS.back) continue;
      spots.push({ x, z });
    }
  }
  return spots;
}

export const PLOTS = RINGS.radii.flatMap(ringPlots).slice(0, SPIRIT.plots);

export function plotStand(plot) {
  const spot = PLOTS[plot];
  const dx = POOL.x - spot.x;
  const dz = POOL.z - spot.z;
  const gap = Math.hypot(dx, dz);
  return { x: spot.x + (dx / gap) * STAND_GAP, z: spot.z + (dz / gap) * STAND_GAP };
}

export const inCave = ({ x, z }) => x >= CAVE_BOUNDS.x0 && x <= CAVE_BOUNDS.x1 && z >= CAVE_BOUNDS.z0 && z <= CAVE_BOUNDS.z1;

export const surfacePoint = (position) => (inCave(position) ? GATE.stand : position);

export function caveFloor(x, z) {
  if (Math.hypot(x - CAVE.x, z - CAVE.z) > CAVE.walk || Math.hypot(x - POOL.x, z - POOL.z) < POOL.rim) return null;
  return z < CLIFF.z && Math.abs(x - CAVE.x) < CLIFF.half ? null : CAVE.y;
}

export function caveBlocksView(x, y, z) {
  if (!inCave({ x, z }) || y < CAVE.y - 5 || y > CAVE.y + CAVE.height + 5) return false;
  if (y < CAVE.y + FLOOR_MARGIN) return true;
  if (z < CLIFF.z && Math.abs(x - CAVE.x) < CLIFF.half) return true;
  const reach = Math.hypot(x - CAVE.x, z - CAVE.z) / (CAVE.radius - VIEW_MARGIN);
  const lift = (y - CAVE.y) / (CAVE.height - VIEW_MARGIN);
  return reach * reach + lift * lift > 1;
}
