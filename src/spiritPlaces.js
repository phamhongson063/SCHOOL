import { SPIRIT } from './config.js';
import { makeRandom } from './random.js';

export const SPIRIT_NAME = 'Động tiên';

export const CAVE = { x: 240, y: 40, z: -100, radius: 23, height: 18, walk: 20 };
export const CAVE_BOUNDS = { x0: CAVE.x - 26, z0: CAVE.z - 26, x1: CAVE.x + 26, z1: CAVE.z + 26 };
export const POOL = { x: CAVE.x, z: CAVE.z - 13.5, radius: 4, rim: 4.6 };
export const CLIFF = { half: 7, z: CAVE.z - 17.6 };
export const PORTAL = { x: CAVE.x, z: CAVE.z + 19, stand: { x: CAVE.x, z: CAVE.z + 17 } };
export const ARRIVAL = { x: CAVE.x, y: CAVE.y, z: CAVE.z + 15.6, facing: Math.PI };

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

const STREAM_COURSE = [[1.2, -10.4], [5, -6.6], [5.6, -2], [1.4, 2.4], [-3.6, 5.2], [-9.4, 7.2], [-14.6, 11.4], [-21, 14.6]];
const PATH_COURSE = [[0, 17.6], [2.4, 12.6], [5.6, 8], [4.2, 3.4], [2.9, 0.4], [-0.4, -3.4], [-2.6, -7.6]];
const COURSE_STEPS = 8;
const CROSSING = { along: 0.95, across: 2.1 };
const CROSSING_AT = [[3.2, 0.7], [-7, 6.5]];
export const STREAM_HALF = 0.95;

export const ROCKS = [
  [-6.8, -9.6, 1.25], [-8.2, -8.2, 0.75], [7.6, -10.6, 1.35], [9.2, -9.4, 0.8],
  [7.8, 0.6, 0.95], [8.8, 1.5, 0.55], [-1.6, 6.6, 0.8], [-0.6, 7.3, 0.45],
  [-13, 3.4, 1.4], [-11.6, 4.3, 0.7], [12.6, -4.6, 1.2], [13.6, -3.4, 0.65],
  [9.4, 11.8, 1.3], [10.9, 11, 0.7], [-7.4, 13.4, 1.05], [-6.3, 14.2, 0.5],
  [-4.4, -1.6, 0.85], [-5.3, -0.9, 0.45], [15.8, 5.6, 1.05], [-15.8, -6.2, 1.15],
].map(([x, z, r]) => ({ x: CAVE.x + x, z: CAVE.z + z, r }));

const PLOT = { reach: 18, spread: [2.9, 4], stream: 1.9, path: 1.6, rock: 1.1, body: 0.62, stand: 1.35, tries: 30000 };
const VIEW_MARGIN = 0.8;
const FLOOR_MARGIN = 0.15;
const FLOOR_SKIRT = 1.4;

const within = (spot, x, z, reach) => (spot.x - x) * (spot.x - x) + (spot.z - z) * (spot.z - z) < reach * reach;

function smoothCourse(course) {
  const points = [];
  const at = (i) => course[Math.min(course.length - 1, Math.max(0, i))];
  for (let i = 0; i < course.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < COURSE_STEPS; k++) {
      const t = k / COURSE_STEPS;
      const spline = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      points.push({ x: CAVE.x + spline(0), z: CAVE.z + spline(1) });
    }
  }
  const [x, z] = at(course.length - 1);
  return [...points, { x: CAVE.x + x, z: CAVE.z + z }];
}

export const STREAM = smoothCourse(STREAM_COURSE);
export const PATH = smoothCourse(PATH_COURSE);

function gapTo(course, x, z) {
  let best = Infinity;
  for (let i = 1; i < course.length; i++) {
    const a = course[i - 1];
    const dx = course[i].x - a.x;
    const dz = course[i].z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const gx = a.x + dx * t - x;
    const gz = a.z + dz * t - z;
    best = Math.min(best, gx * gx + gz * gz);
  }
  return Math.sqrt(best);
}

export const streamGap = (x, z) => gapTo(STREAM, x, z);
export const pathGap = (x, z) => gapTo(PATH, x, z);

export const CROSSINGS = CROSSING_AT.map(([x, z]) => {
  const at = { x: CAVE.x + x, z: CAVE.z + z };
  let near = 1;
  for (let i = 1; i < STREAM.length - 1; i++) {
    if (Math.hypot(STREAM[i].x - at.x, STREAM[i].z - at.z) < Math.hypot(STREAM[near].x - at.x, STREAM[near].z - at.z)) near = i;
  }
  const spot = STREAM[near];
  const dx = STREAM[near + 1].x - STREAM[near - 1].x;
  const dz = STREAM[near + 1].z - STREAM[near - 1].z;
  const length = Math.hypot(dx, dz);
  return { x: spot.x, z: spot.z, along: { x: dx / length, z: dz / length } };
});

const onCrossing = (x, z) =>
  CROSSINGS.some((spot) => {
    const dx = x - spot.x;
    const dz = z - spot.z;
    return Math.abs(dx * spot.along.x + dz * spot.along.z) < CROSSING.along && Math.abs(dx * spot.along.z - dz * spot.along.x) < CROSSING.across;
  });

const fromCenter = (x, z) => Math.hypot(x - CAVE.x, z - CAVE.z);
const fromPool = (x, z) => Math.hypot(x - POOL.x, z - POOL.z);
const onCliff = (x, z) => z < CLIFF.z && Math.abs(x - CAVE.x) < CLIFF.half;

function scatterPlots() {
  const rand = makeRandom(20261);
  const plots = [];
  for (let i = 0; i < PLOT.tries && plots.length < SPIRIT.plots; i++) {
    const x = CAVE.x + (rand() * 2 - 1) * PLOT.reach;
    const z = CAVE.z + (rand() * 2 - 1) * PLOT.reach;
    const ease = 1 - i / PLOT.tries;
    const space = PLOT.spread[0] + (PLOT.spread[1] - PLOT.spread[0]) * rand() * ease;
    if (fromCenter(x, z) > PLOT.reach || fromPool(x, z) < POOL.rim + 1.3 || z < CLIFF.z + 2.6) continue;
    if (streamGap(x, z) < PLOT.stream || pathGap(x, z) < PLOT.path) continue;
    if (Math.hypot(x - PORTAL.x, z - PORTAL.z) < 4.6) continue;
    if (CROSSINGS.some((spot) => Math.hypot(x - spot.x, z - spot.z) < 3)) continue;
    if (ROCKS.some((rock) => Math.hypot(x - rock.x, z - rock.z) < rock.r + PLOT.rock)) continue;
    if (plots.some((spot) => within(spot, x, z, space))) continue;
    plots.push({ x, z });
  }
  return plots;
}

export const PLOTS = scatterPlots();

export function caveNavFloor(x, z) {
  if (!inCave({ x, z })) return null;
  const blocked =
    fromCenter(x, z) > CAVE.walk ||
    fromPool(x, z) < POOL.rim ||
    onCliff(x, z) ||
    (streamGap(x, z) < STREAM_HALF && !onCrossing(x, z)) ||
    ROCKS.some((rock) => within(rock, x, z, rock.r * 0.95)) ||
    PLOTS.some((spot) => within(spot, x, z, PLOT.body));
  return blocked ? NaN : CAVE.y;
}

function standOf(spot) {
  const home = Math.atan2(PORTAL.z - spot.z, PORTAL.x - spot.x);
  for (let k = 0; k < 16; k++) {
    const angle = home + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
    const x = spot.x + Math.cos(angle) * PLOT.stand;
    const z = spot.z + Math.sin(angle) * PLOT.stand;
    const open = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([dx, dz]) => {
      const px = x + dx;
      const pz = z + dz;
      return !Number.isNaN(caveNavFloor(px, pz)) || Math.hypot(px - spot.x, pz - spot.z) < PLOT.body + 0.2;
    });
    if (open) return { x, z };
  }
  return { x: spot.x + Math.cos(home) * PLOT.stand, z: spot.z + Math.sin(home) * PLOT.stand };
}

const STANDS = PLOTS.map(standOf);

export const plotStand = (plot) => ({ ...STANDS[plot] });

export function inCave({ x, z }) {
  return x >= CAVE_BOUNDS.x0 && x <= CAVE_BOUNDS.x1 && z >= CAVE_BOUNDS.z0 && z <= CAVE_BOUNDS.z1;
}

export const surfacePoint = (position) => (inCave(position) ? GATE.stand : position);

export const caveFloor = (x, z) => (fromCenter(x, z) > CAVE.walk + FLOOR_SKIRT ? null : CAVE.y);

export function caveBlocksView(x, y, z) {
  if (!inCave({ x, z }) || y < CAVE.y - 5 || y > CAVE.y + CAVE.height + 5) return false;
  if (y < CAVE.y + FLOOR_MARGIN || onCliff(x, z)) return true;
  const reach = fromCenter(x, z) / (CAVE.radius - VIEW_MARGIN);
  const lift = (y - CAVE.y) / (CAVE.height - VIEW_MARGIN);
  return reach * reach + lift * lift > 1;
}
