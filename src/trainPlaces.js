import { PET } from './config.js';
import { makeRandom } from './random.js';

export const TRAIN_NAME = 'Luyện thú';
export const TRAIN_Y = 10;
export const TRAIN_HEIGHT = 18;
const PAD = { ahead: 2.6, radius: 4.2, blend: 6 };
const gateAt = (x, z, path = null) => ({ x, z, path, pad: path && { x, z: z + PAD.ahead, radius: PAD.radius, blend: PAD.blend, sink: 0 }, stand: { x, z: z + 3.1 }, exit: { x, z: z + 4.3, facing: 0 }, clear: 7.5 });
export const TRAIN_GATES = [
  gateAt(191, -38.5),
  gateAt(39, -54, [[26, -44], [31, -46.5], [36, -48], [39, -50]]),
  gateAt(143, 120),
  gateAt(-191, 12, [[-190, 30], [-189.4, 23], [-190.6, 18], [-191, 15.6]]),
];
export const HILL_GATES = TRAIN_GATES.filter(({ pad }) => pad);
export const FIELD = { x: 400, y: 10, z: -40, radius: 26 };

export const ROOMY = 1.7;
const REACH = 35;
const WALK_MARGIN = 2.4;
const FLOOR_MARGIN = 0.15;
const FLOOR_SKIRT = 1.2;
const FRONT = Math.PI / 2;
const SCATTER = { count: 26, tries: 1200, home: 2.5, door: 3.8, rock: 2.6, lane: 1.9 };

const PLANS = [
  { x: 312, z: -104, radius: 19, bend: 0, mobs: 14, seed: 118, homes: [[-4.2, 4.2], [5.6, 4], [-7.6, -3.6], [7.9, -1.8], [0.9, -3.6], [-5, -9.2], [5.6, -9]], rocks: [[-6.2, 7.4, 1.1], [-7.5, 6.6, 0.7], [7.4, 8.2, 1], [-11.6, 0.6, 1.3], [-10.4, -0.5, 0.75], [1.2, 1.6, 1.05], [2.4, 0.9, 0.6], [10.8, 2, 1.15], [11.8, 1, 0.7], [-3.6, -6.4, 0.95], [5.4, -5.6, 1.2], [6.6, -6.4, 0.65], [-9.6, -8.4, 1.1]] },
  { x: 312, z: -33, radius: 19, bend: 1.9, mobs: 14, homes: [[5, 5], [-6.4, 3.4], [8.4, -2.6], [-1.2, -1.4], [-8.4, -5], [4.4, -8.6], [-4, -9.8]], seed: 212 },
  { x: 312, z: 38, radius: 19, bend: 3.4, mobs: 12, homes: [[-9.4, 5.2], [9.6, 4.6], [-10.8, -3.2], [10.6, -3.8], [-5.6, -10.6], [6, -10.4]], seed: 447, lake: { x: 0.4, z: -1.4, rx: 6.4, rz: 5.2 } },
  { x: 312, z: 109, radius: 19, bend: 5.1, mobs: 11, homes: [[-6, 4.6], [6.6, 3.6], [-8.6, -3], [8.6, -4]], seed: 871, lair: [0, -8] },
];

const widen = ([x, z, ...rest]) => [x * ROOMY, z * ROOMY, ...rest];
const LAYOUT = PLANS.map(({ radius, homes, rocks, lake, lair, ...plan }) => ({
  ...plan,
  radius: radius * ROOMY,
  homes: homes.map(widen),
  rocks: rocks?.map(widen),
  lake: lake && { x: lake.x * ROOMY, z: lake.z * ROOMY, rx: lake.rx * ROOMY, rz: lake.rz * ROOMY },
  lair: lair && widen(lair),
}));

export const wallReach = (zone, angle) => zone.radius * (0.9 + 0.05 * Math.sin(angle * 3 + 0.8 + zone.bend) + 0.04 * Math.sin(angle * 5 - 1.1 - zone.bend));
const walkReach = (zone, angle) => wallReach(zone, angle) - WALK_MARGIN;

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

function settleHomes(zone, front) {
  const rand = makeRandom(zone.seed + 5);
  const homes = [...zone.homes];
  for (let i = 0; i < HOMES.tries && homes.length < zone.mobs; i++) {
    const angle = rand() * Math.PI * 2;
    const gap = Math.sqrt(rand()) * (walkReach(zone, angle) - HOMES.edge);
    const [x, z] = [Math.cos(angle) * gap, Math.sin(angle) * gap];
    if (inLake(zone, x, z, 2.6) || Math.hypot(x, z - front) < HOMES.door || homes.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < HOMES.gap)) continue;
    if (zone.lair && Math.hypot(x - zone.lair[0], z - zone.lair[1]) < HOMES.lair) continue;
    if (zone.rocks?.some(([rx, rz, r]) => Math.hypot(x - rx, z - rz) < r + 1.6)) continue;
    homes.push([x, z]);
  }
  return homes.sort((a, b) => b[1] - a[1]);
}

export const ZONES = LAYOUT.map((plan, no) => {
  const { name, levels } = PET.train.zones[no];
  const front = wallReach(plan, FRONT);
  const at = (x, z) => ({ x: plan.x + x, z: plan.z + z });
  const exit = { ...at(0, front - 0.8), stand: at(0, front - 3.6) };
  const spots = settleHomes(plan, front);
  const lairs = plan.lair ? [[...plan.lair, 4.2]] : [];
  const rocks = (plan.rocks ?? scatterRocks(plan, [[0, front - 3, SCATTER.door], ...lairs, ...spots.map(([x, z]) => [x, z, SCATTER.home])])).map(([x, z, r]) => ({ ...at(x, z), r }));
  const [low, high] = levels;
  const span = (high - low + 1) / spots.length;
  const homes = spots.map(([x, z], i) => ({ no: i, ...at(x, z), levels: [low + Math.floor(Math.max(0, i - 0.5) * span), Math.min(high, low + Math.ceil((i + 1.2) * span) - 1)] }));
  return { ...plan, no, name, levels, rocks, homes, exit, gate: TRAIN_GATES[no], lair: plan.lair ? at(...plan.lair) : null, arrival: { ...at(0, front - 5.4), y: TRAIN_Y, facing: Math.PI }, bounds: { x0: plan.x - REACH, z0: plan.z - REACH, x1: plan.x + REACH, z1: plan.z + REACH } };
});

export const zoneAt = ({ x, z }) => ZONES.find(({ bounds: { x0, z0, x1, z1 } }) => x >= x0 && x <= x1 && z >= z0 && z <= z1) ?? null;
export const inTrain = (point) => zoneAt(point) !== null;
export const TRAIN_EDGE = Math.max(...ZONES.map(({ bounds }) => bounds.x1)) + 1;

const polar = (zone, x, z) => ({ angle: Math.atan2(z - zone.z, x - zone.x), gap: Math.hypot(x - zone.x, z - zone.z) });

export function trainNavFloor(x, z) {
  const zone = zoneAt({ x, z });
  if (!zone) return null;
  const { angle, gap } = polar(zone, x, z);
  const blocked = gap > walkReach(zone, angle) || inLake(zone, x - zone.x, z - zone.z) || zone.rocks.some((rock) => Math.hypot(x - rock.x, z - rock.z) < rock.r * 0.95);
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
  const segments = 72;
  for (let i = 0; i < segments; i++) {
    const ends = [i, i + 1].map((k) => {
      const angle = (k / segments) * Math.PI * 2;
      const reach = walkReach(zone, angle) + 0.5;
      return { x: zone.x + Math.cos(angle) * reach, z: zone.z + Math.sin(angle) * reach };
    });
    const xs = ends.map(({ x }) => x);
    const zs = ends.map(({ z }) => z);
    boxes.push({ minX: Math.min(...xs) - 0.15, maxX: Math.max(...xs) + 0.15, minZ: Math.min(...zs) - 0.15, maxZ: Math.max(...zs) + 0.15, minY, maxY });
  }
  for (const { x, z, r } of zone.rocks) boxes.push({ minX: x - r * 0.7, maxX: x + r * 0.7, minZ: z - r * 0.7, maxZ: z + r * 0.7, minY, maxY });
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
