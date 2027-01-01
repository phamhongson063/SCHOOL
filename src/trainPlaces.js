import { PET } from './config.js';
import { makeRandom } from './random.js';

export const TRAIN_NAME = 'Luyện thú';
export const TRAIN_Y = 10;
const PAD = { ahead: 2.6, radius: 4.2, blend: 6 };
const gateAt = (x, z, path = null) => ({ x, z, path, pad: path && { x, z: z + PAD.ahead, radius: PAD.radius, blend: PAD.blend, sink: 0 }, stand: { x, z: z + 3.1 }, exit: { x, z: z + 4.3, facing: 0 }, clear: 7.5 });
export const TRAIN_GATES = [
  gateAt(191, -38.5),
  gateAt(39, -54, [[26, -44], [31, -46.5], [36, -48], [39, -50]]),
  gateAt(143, 120),
  gateAt(-191, 12, [[-190, 30], [-189.4, 23], [-190.6, 18], [-191, 15.6]]),
  gateAt(-14, -104, [[-13, -96], [-13.4, -98], [-13.8, -99.6], [-14, -100.6]]),
];
export const HILL_GATES = TRAIN_GATES.filter(({ pad }) => pad);
export const FIELD = { x: 400, y: 10, z: -40, radius: 26 };

export const ROOMY = 1.7;
const SPAN = { x: 46, z: 35 };
const STEPS = 720;
const WALK_MARGIN = 2.4;
const FLOOR_MARGIN = 0.15;
const FLOOR_SKIRT = 1.2;
const FRONT = Math.PI / 2;
const SCATTER = { count: 32, tries: 1600, home: 2.5, door: 3.8, rock: 2.6, lane: 1.9 };

const PLANS = [
  { x: 320, z: -104, radius: 19, mobs: 16, seed: 118, homes: [[-4.2, 4.2], [5.6, 4], [-7.6, -3.6], [7.9, -1.8], [0.9, -3.6], [-5, -9.2], [5.6, -9]], roof: 15, chimney: [-4, -5, 8], bumps: [[0.15, 5, 0.3], [0.85, -8, 0.2], [2.1, -5, 0.17], [2.75, 5, 0.3], [3.7, -8, 0.22], [4.6, 3, 0.35], [5.5, -9, 0.24]], marks: [0.12, 2.85, 4.62] },
  { x: 320, z: -33, radius: 19, mobs: 16, seed: 212, homes: [[5, 5], [-6.4, 3.4], [8.4, -2.6], [-1.2, -1.4], [-8.4, -5], [4.4, -8.6], [-4, -9.8]], roof: 17, chimney: [6, 2, 6], bumps: [[0, -7, 0.24], [0.72, 7, 0.24], [2.5, 6, 0.28], [3.3, -8, 0.2], [4.1, 5, 0.3], [5.2, -4, 0.2], [5.75, 6, 0.24]], marks: [0.7, 2.6, 4.05, 5.8] },
  { x: 320, z: 38, radius: 19, mobs: 14, seed: 447, homes: [[-9.4, 5.2], [9.6, 4.6], [-10.8, -3.2], [10.6, -3.8], [-5.6, -10.6], [6, -10.4]], lake: { x: 0.4, z: -1.4, rx: 6.4, rz: 5.2 }, roof: 14, chimney: [0.7, -2.4, 10], bumps: [[0.35, 6, 0.22], [1, -5, 0.16], [2.2, -4, 0.18], [2.85, 6, 0.24], [3.6, -6, 0.18], [4.4, 4, 0.28], [5.3, -6, 0.2], [5.95, 5, 0.22]], marks: [0.3, 2.95, 4.45] },
  { x: 320, z: 109, radius: 19, mobs: 13, seed: 871, homes: [[-6, 4.6], [6.6, 3.6], [-8.6, -3], [8.6, -4]], lair: [0, -11.4], roof: 16, chimney: [0, -14, 6], bumps: [[0.04, 6, 0.28], [0.85, -6, 0.2], [2.3, -6, 0.2], [3.1, 6, 0.28], [3.85, -9, 0.22], [4.71, 4, 0.3], [5.57, -9, 0.22]], marks: [0.06, 3.06, 4.36, 5.06] },
  { x: 416, z: 66, radius: 19, mobs: 12, seed: 1290, homes: [[-5.6, 4.4], [5.4, 3], [-7.4, -4.6], [7.6, -5.4], [0.4, -9.4]], roof: 20, chimney: [0, -3, 5], bumps: [[0, -6, 0.15], [0.5, 7, 0.2], [1.05, -4, 0.14], [2.05, -4, 0.14], [2.55, 7, 0.22], [3, -5, 0.16], [3.45, 6, 0.2], [4.1, -9, 0.22], [4.7, 3.5, 0.22], [5.3, -9, 0.22], [5.9, 5, 0.2]], marks: [0.52, 2.55, 3.5, 5.88] },
];
const around = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const OVAL = { x: 38, z: 30 };
const EDGE = { x: 45, z: 34 };
const ROOF = { full: 3.2, curve: 0.42 };

const widen = ([x, z, ...rest]) => [x * ROOMY, z * ROOMY, ...rest];
const LAYOUT = PLANS.map(({ radius, homes, lake, lair, chimney: [cx, cz, lift], ...plan }) => ({
  ...plan,
  radius: radius * ROOMY,
  homes: homes.map(widen),
  chimney: { x: cx, z: cz, lift },
  lake: lake && { x: lake.x * ROOMY, z: lake.z * ROOMY, rx: lake.rx * ROOMY, rz: lake.rz * ROOMY },
  lair: lair && widen(lair),
}));

function rimOf({ bumps, seed }) {
  return Float32Array.from({ length: STEPS + 1 }, (_, i) => {
    const angle = (i / STEPS) * Math.PI * 2;
    const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
    const oval = 1 / Math.hypot(cos / OVAL.x, sin / OVAL.z);
    const swell = bumps.reduce((sum, [at, size, wide]) => sum + size * Math.exp(-((around(angle - at) / wide) ** 2) / 2), 0);
    const ripple = 0.5 * Math.sin(angle * 9 + seed) + 0.35 * Math.sin(angle * 14 - seed);
    return Math.min(oval + swell + ripple, EDGE.x / Math.max(cos, 1e-6), EDGE.z / Math.max(sin, 1e-6));
  });
}

const slantsOf = (rim) => rim.map((reach, i) => Math.min(2.2, Math.hypot(1, (rim[(i + 1) % STEPS] - rim[(i - 1 + STEPS) % STEPS]) / ((4 * Math.PI) / STEPS) / reach)));

for (const plan of LAYOUT) {
  plan.rim = rimOf(plan);
  plan.slants = slantsOf(plan.rim);
}

function readRing(ring, angle) {
  const turn = angle / (Math.PI * 2);
  const at = (turn - Math.floor(turn)) * STEPS;
  const low = Math.floor(at) % STEPS;
  return ring[low] + (ring[low + 1] - ring[low]) * (at - Math.floor(at));
}

export const wallReach = (zone, angle) => readRing(zone.rim, angle);
export const slantAt = (zone, angle) => readRing(zone.slants, angle);
const walkReach = (zone, angle) => wallReach(zone, angle) - WALK_MARGIN * slantAt(zone, angle);

export function roofAt({ rim, roof, seed, chimney }, x, z) {
  const share = Math.min(1, Math.hypot(x, z) / readRing(rim, Math.atan2(z, x)));
  const swell = 1 + 0.15 * Math.sin(x * 0.15 + seed) + 0.13 * Math.sin(z * 0.19 - seed * 1.7) + 0.08 * Math.sin((x + z) * 0.33 + seed * 0.6);
  const shaft = chimney.lift * Math.exp(-((x - chimney.x) ** 2 + (z - chimney.z) ** 2) / 50);
  return (1 - share ** ROOF.full) ** ROOF.curve * (roof * swell + shaft);
}

const inLake = ({ lake }, x, z, grow = 0) => !!lake && ((x - lake.x) / (lake.rx + grow)) ** 2 + ((z - lake.z) / (lake.rz + grow)) ** 2 < 1;

function scatterRocks(zone, spots) {
  const rand = makeRandom(zone.seed);
  const rocks = [];
  for (let i = 0; i < SCATTER.tries && rocks.length < SCATTER.count; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 0.6 + rand() * 0.75;
    const gap = Math.sqrt(rand()) * (walkReach(zone, angle) - 1);
    const [x, z] = [Math.cos(angle) * gap, Math.sin(angle) * gap];
    if (inLake(zone, x, z, r + 1.4) || spots.some(([sx, sz, room]) => Math.hypot(x - sx, z - sz) < room + r)) continue;
    if (!zone.lake && Math.abs(x) < SCATTER.lane && z > 4) continue;
    if (rocks.some((rock) => Math.hypot(x - rock[0], z - rock[1]) < SCATTER.rock)) continue;
    rocks.push([x, z, r]);
  }
  return rocks;
}

const HOMES = { tries: 900, gap: 5.6, door: 8, lair: 8.5, edge: 3 };

function settleHomes(zone, front, marks) {
  const rand = makeRandom(zone.seed + 5);
  const homes = [...zone.homes];
  for (let i = 0; i < HOMES.tries && homes.length < zone.mobs; i++) {
    const angle = rand() * Math.PI * 2;
    const gap = Math.sqrt(rand()) * (walkReach(zone, angle) - HOMES.edge);
    const [x, z] = [Math.cos(angle) * gap, Math.sin(angle) * gap];
    if (inLake(zone, x, z, 2.6) || Math.hypot(x, z - front) < HOMES.door || homes.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < HOMES.gap)) continue;
    if (zone.lair && Math.hypot(x - zone.lair[0], z - zone.lair[1]) < HOMES.lair) continue;
    if (marks.some((mark) => Math.hypot(x - mark.x, z - mark.z) < mark.r + 2.6)) continue;
    homes.push([x, z]);
  }
  return homes.sort((a, b) => b[1] - a[1]);
}

const MARK = { back: 4.6, r: 1.1 };
const markOf = (plan) => (angle) => {
  const reach = wallReach(plan, angle) - MARK.back * slantAt(plan, angle);
  return { angle, x: Math.cos(angle) * reach, z: Math.sin(angle) * reach, r: MARK.r };
};

export const ZONES = LAYOUT.map((plan, no) => {
  const { name, levels } = PET.train.zones[no];
  const front = wallReach(plan, FRONT);
  const at = (x, z) => ({ x: plan.x + x, z: plan.z + z });
  const exit = { ...at(0, front - 0.8), stand: at(0, front - 3.6) };
  const marks = plan.marks.map(markOf(plan));
  const spots = settleHomes(plan, front, marks);
  const lairs = plan.lair ? [[...plan.lair, 4.2]] : [];
  const rocks = scatterRocks(plan, [[0, front - 3, SCATTER.door], ...lairs, ...marks.map(({ x, z, r }) => [x, z, r + 1.6]), ...spots.map(([x, z]) => [x, z, SCATTER.home])]).map(([x, z, r]) => ({ ...at(x, z), r }));
  const [low, high] = levels;
  const span = (high - low + 1) / spots.length;
  const homes = spots.map(([x, z], i) => ({ no: i, ...at(x, z), levels: [low + Math.floor(Math.max(0, i - 0.5) * span), Math.min(high, low + Math.ceil((i + 1.2) * span) - 1)] }));
  return { ...plan, no, name, levels, rocks, homes, exit, gate: TRAIN_GATES[no], lair: plan.lair ? at(...plan.lair) : null, marks: marks.map(({ x, z, ...mark }) => ({ ...mark, ...at(x, z) })), arrival: { ...at(0, front - 5.4), y: TRAIN_Y, facing: Math.PI }, bounds: { x0: plan.x - SPAN.x, z0: plan.z - SPAN.z, x1: plan.x + SPAN.x, z1: plan.z + SPAN.z } };
});

export const zoneAt = ({ x, z }) => ZONES.find(({ bounds: { x0, z0, x1, z1 } }) => x >= x0 && x <= x1 && z >= z0 && z <= z1) ?? null;
export const inTrain = (point) => zoneAt(point) !== null;
export const TRAIN_EDGE = Math.max(...ZONES.map(({ bounds }) => bounds.x1)) + 1;

const polar = (zone, x, z) => ({ angle: Math.atan2(z - zone.z, x - zone.x), gap: Math.hypot(x - zone.x, z - zone.z) });

export function trainNavFloor(x, z) {
  const zone = zoneAt({ x, z });
  if (!zone) return null;
  const { angle, gap } = polar(zone, x, z);
  const blocked = gap > walkReach(zone, angle) || inLake(zone, x - zone.x, z - zone.z) || [...zone.rocks, ...zone.marks].some((rock) => Math.hypot(x - rock.x, z - rock.z) < rock.r * 0.95);
  return blocked ? NaN : TRAIN_Y;
}

export function trainFloor(x, z) {
  const zone = zoneAt({ x, z });
  if (!zone) return null;
  const { angle, gap } = polar(zone, x, z);
  return gap > walkReach(zone, angle) + FLOOR_SKIRT ? null : TRAIN_Y;
}

export const trainBlocksView = (x, y, z) => y < TRAIN_Y + FLOOR_MARGIN && y > TRAIN_Y - 5 && inTrain({ x, z });

export function trainObstacles(zone) {
  const boxes = [];
  const [minY, maxY] = [TRAIN_Y - 1, TRAIN_Y + 3];
  const segments = 180;
  for (let i = 0; i < segments; i++) {
    const ends = [i, i + 1].map((k) => {
      const angle = (k / segments) * Math.PI * 2;
      const reach = walkReach(zone, angle) + 0.45;
      return { x: zone.x + Math.cos(angle) * reach, z: zone.z + Math.sin(angle) * reach };
    });
    const xs = ends.map(({ x }) => x);
    const zs = ends.map(({ z }) => z);
    boxes.push({ minX: Math.min(...xs) - 0.15, maxX: Math.max(...xs) + 0.15, minZ: Math.min(...zs) - 0.15, maxZ: Math.max(...zs) + 0.15, minY, maxY });
  }
  for (const { x, z, r } of [...zone.rocks, ...zone.marks]) boxes.push({ minX: x - r * 0.7, maxX: x + r * 0.7, minZ: z - r * 0.7, maxZ: z + r * 0.7, minY, maxY });
  if (zone.lake) {
    const { x, z, rx, rz } = zone.lake;
    const strips = 10;
    for (let i = 0; i < strips; i++) {
      const k = ((i + 0.5) / strips) * 2 - 1;
      const half = rx * Math.sqrt(1 - k * k);
      boxes.push({ minX: zone.x + x - half, maxX: zone.x + x + half, minZ: zone.z + z + (k - 1 / strips) * rz, maxZ: zone.z + z + (k + 1 / strips) * rz, minY, maxY: TRAIN_Y + 0.8 });
    }
  }
  return boxes;
}

export function gateObstacles({ x, z }, ground = 0) {
  const box = (x0, x1, z0, z1) => ({ minX: x + x0, maxX: x + x1, minZ: z + z0, maxZ: z + z1, minY: ground, maxY: ground + 5 });
  return [box(-5.2, -1.45, -4.4, 0.9), box(1.45, 5.2, -4.4, 0.9), box(-1.6, 1.6, -4.6, -0.1)];
}
