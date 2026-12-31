import { CAVE, PLOTS, POOL, ROCKS, STREAM, caveNavFloor, pathGap, streamGap } from './spiritPlaces.js';

const CELL = 0.8;
const SPAN = Math.ceil((CAVE.walk * 2) / CELL);
const CLEARANCE = 0.45;
const PLOT_CLEARANCE = 1.35;
const ROCK_CLEARANCE = 0.75;
const EDGE = 2.4;
const DRINK = { near: 1.35, far: 1.9, reach: 1.5 };
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const pointOf = (cell) => ({ x: CAVE.x - CAVE.walk + ((cell % SPAN) + 0.5) * CELL, z: CAVE.z - CAVE.walk + (Math.floor(cell / SPAN) + 0.5) * CELL });

function cellOf({ x, z }) {
  const i = Math.floor((x - CAVE.x + CAVE.walk) / CELL);
  const j = Math.floor((z - CAVE.z + CAVE.walk) / CELL);
  return i < 0 || j < 0 || i >= SPAN || j >= SPAN ? -1 : j * SPAN + i;
}

const open = Array.from({ length: SPAN * SPAN }, (_, cell) => {
  const { x, z } = pointOf(cell);
  const ends = [[0, 0], [CLEARANCE, 0], [-CLEARANCE, 0], [0, CLEARANCE], [0, -CLEARANCE]];
  return Math.hypot(x - CAVE.x, z - CAVE.z) < CAVE.walk - EDGE && ends.every(([dx, dz]) => !Number.isNaN(caveNavFloor(x + dx, z + dz))) && PLOTS.every((spot) => Math.hypot(spot.x - x, spot.z - z) > PLOT_CLEARANCE) && ROCKS.every((rock) => Math.hypot(rock.x - x, rock.z - z) > rock.r + ROCK_CLEARANCE);
});

function nextCells(cell) {
  const i = cell % SPAN;
  const j = Math.floor(cell / SPAN);
  return SIDES.flatMap(([di, dj]) => {
    const [x, z] = [i + di, j + dj];
    if (x < 0 || z < 0 || x >= SPAN || z >= SPAN || !open[z * SPAN + x]) return [];
    return di && dj && !(open[j * SPAN + x] && open[z * SPAN + i]) ? [] : [z * SPAN + x];
  });
}

function flood(start) {
  const came = new Map([[start, start]]);
  const queue = [start];
  for (let k = 0; k < queue.length; k++) {
    for (const cell of nextCells(queue[k])) {
      if (came.has(cell)) continue;
      came.set(cell, queue[k]);
      queue.push(cell);
    }
  }
  return came;
}

function nearestOpen(point) {
  let best = -1;
  let gap = Infinity;
  open.forEach((free, cell) => {
    if (!free) return;
    const spot = pointOf(cell);
    const d = Math.hypot(spot.x - point.x, spot.z - point.z);
    if (d < gap) {
      gap = d;
      best = cell;
    }
  });
  return best;
}

function waterBy(spot) {
  let best = null;
  let gap = DRINK.reach;
  for (const water of STREAM) {
    const d = Math.hypot(water.x - spot.x, water.z - spot.z);
    if (d < gap) {
      gap = d;
      best = water;
    }
  }
  return best;
}

const cells = [...flood(nearestOpen({ x: CAVE.x - 6, z: CAVE.z - 2 })).keys()];
const banks = cells.filter((cell) => {
  const { x, z } = pointOf(cell);
  const gap = streamGap(x, z);
  return gap > DRINK.near && gap < DRINK.far && Math.hypot(x - POOL.x, z - POOL.z) > POOL.rim + 1 && waterBy({ x, z });
});
const lawns = cells.filter((cell) => {
  const { x, z } = pointOf(cell);
  return streamGap(x, z) > 2.4 && pathGap(x, z) > 1.6;
});

const pick = (list, rand) => list[Math.floor(rand() * list.length)];

export const roamStart = () => pointOf(pick(lawns, () => 0.37));

export function nextStop(from, { drink = false, away = null } = {}, rand = Math.random) {
  const pool = drink && banks.length ? banks : lawns;
  let goal = pick(pool, rand);
  if (away) {
    const far = (cell) => Math.hypot(pointOf(cell).x - away.x, pointOf(cell).z - away.z);
    for (let k = 0; k < 6; k++) {
      const other = pick(pool, rand);
      if (far(other) > far(goal)) goal = other;
    }
  }
  const start = cellOf(from);
  const came = flood(start >= 0 && open[start] ? start : nearestOpen(from));
  if (!came.has(goal)) return null;
  const route = [];
  for (let cell = goal; came.get(cell) !== cell; cell = came.get(cell)) route.push(pointOf(cell));
  return { route: route.reverse(), look: drink ? waterBy(pointOf(goal)) : null };
}
