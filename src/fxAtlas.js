import { makeRandom } from './random.js';

export const CELLS = 4;
const CELL = 96;
export const ATLAS_SIZE = CELLS * CELL;
export const SPRITES = { glow: 0, flame: 1, smoke: 2, streak: 3, leaf: 4, rock: 5, ring: 6, slash: 7, star: 8, splash: 9, feather: 10, crack: 11, swirl: 12, rune: 13, shard: 14, bolt: 15 };

const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (from, to, value) => {
  const k = clamp((value - from) / (to - from));
  return k * k * (3 - 2 * k);
};

function noiseField(seed, cells) {
  const rand = makeRandom(seed);
  const grid = Array.from({ length: (cells + 1) ** 2 }, () => rand());
  const at = (i, j) => grid[(i % cells) + (j % cells) * (cells + 1)];
  return (x, y) => {
    const fx = (((x % 1) + 1) % 1) * cells;
    const fy = (((y % 1) + 1) % 1) * cells;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = smooth(0, 1, fx - i);
    const v = smooth(0, 1, fy - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

const coarse = noiseField(11, 5);
const fine = noiseField(23, 11);
const cloud = (x, y) => coarse(x, y) * 0.65 + fine(x, y) * 0.35;

function crackLines() {
  const rand = makeRandom(57);
  const lines = [];
  const grow = (x, y, angle, length, width) => {
    let [px, py, turn] = [x, y, angle];
    for (let i = 0; i < 6; i++) {
      const step = length / 6;
      const nx = px + Math.cos(turn) * step;
      const ny = py + Math.sin(turn) * step;
      lines.push([px, py, nx, ny, width * (1 - i / 7)]);
      if (rand() < 0.4 && width > 0.02) grow(nx, ny, turn + (rand() - 0.5) * 2, length * 0.45, width * 0.55);
      [px, py] = [nx, ny];
      turn += (rand() - 0.5) * 0.8;
    }
  };
  for (let i = 0; i < 8; i++) grow(0, 0, (i / 8) * Math.PI * 2 + rand() * 0.5, 0.92, 0.05);
  return lines;
}

const CRACKS = crackLines();

function lineGap([ax, ay, bx, by, width], x, y) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) / width;
}

const PAINT = {
  glow: (x, y, r) => [1, clamp(1 - r) ** 2.2],
  flame(x, y) {
    const up = (y + 1) / 2;
    const sway = Math.sin(up * 5) * 0.12 * up;
    const width = 0.62 * Math.sin(Math.PI * clamp(1 - up) ** 0.72) ** 0.9 + 0.02;
    const edge = Math.abs(x - sway) / width + (cloud(x * 0.5 + 0.5, up * 0.7) - 0.5) * 0.9 * up;
    return [clamp(1.25 - edge * 0.8 - up * 0.2), smooth(1, 0.35, edge) * smooth(1, 0.82, up)];
  },
  smoke(x, y, r) {
    const puff = r + (cloud(x * 0.5 + 0.5, y * 0.5 + 0.5) - 0.5) * 0.85;
    return [clamp(0.62 + y * 0.28 + (fine(x * 0.5, y * 0.5) - 0.5) * 0.4), smooth(0.95, 0.25, puff) * smooth(1, 0.8, r) * 0.9];
  },
  streak: (x, y) => [1, clamp(1 - Math.abs(x) * 5.5) ** 1.5 * clamp(1 - Math.abs(y)) ** 0.7],
  leaf(x, y) {
    const width = 0.42 * Math.sin(Math.PI * clamp((y + 0.9) / 1.8)) ** 0.8;
    const edge = Math.abs(x) / (width || 1e-3);
    return [Math.abs(x) < 0.035 ? 0.62 : 0.86 + x * 0.3, Math.abs(y) < 0.9 ? smooth(1, 0.86, edge) : 0];
  },
  rock(x, y, r) {
    const angle = Math.atan2(y, x);
    const edge = 0.72 + 0.1 * Math.sin(angle * 3 + 0.6) + 0.07 * Math.sin(angle * 7);
    const facet = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 6) / 6;
    return [clamp(0.45 + y * 0.35 - x * 0.18 + Math.sin(facet * 21) * 0.13), smooth(edge, edge - 0.05, r)];
  },
  ring(x, y, r) {
    const torn = (cloud(Math.atan2(y, x) / (Math.PI * 2) + 0.5, r * 0.4) - 0.5) * 0.16;
    return [1, smooth(0.5, 0.84, r + torn) * smooth(0.98, 0.88, r + torn)];
  },
  slash(x, y) {
    const outer = Math.hypot(x + 0.25, y);
    const inner = Math.hypot(x + 0.55, y);
    return [1, smooth(0.98, 0.9, outer) * smooth(0.99, 1.14, inner)];
  },
  star(x, y, r) {
    const cross = clamp(1 - Math.abs(x) * 9 - Math.abs(y) * 0.95) + clamp(1 - Math.abs(y) * 9 - Math.abs(x) * 0.95);
    return [1, clamp(cross + clamp(1 - r * 2.6) ** 1.5)];
  },
  splash(x, y, r) {
    const angle = Math.atan2(y, x);
    const spike = 0.5 + 0.34 * Math.abs(Math.sin(angle * 4.5 + 0.7)) ** 3;
    return [clamp(0.7 + y * 0.4), smooth(spike, spike - 0.18, r) * smooth(0.02, 0.3, r + 0.15)];
  },
  feather(x, y) {
    const bow = x - y * y * 0.18;
    const width = 0.3 * Math.sin(Math.PI * clamp((y + 0.92) / 1.84)) ** 0.55;
    const barb = 0.93 + 0.07 * Math.sin((y * 22 + Math.abs(bow) * 18) * 1.5);
    return [Math.abs(bow) < 0.03 ? 0.6 : 0.95 * barb, Math.abs(y) < 0.92 ? smooth(1, 0.82, Math.abs(bow) / (width || 1e-3)) : 0];
  },
  crack(x, y, r) {
    const gap = Math.min(...CRACKS.map((line) => lineGap(line, x, y)));
    return [clamp(1.3 - gap * 0.7), clamp(smooth(1.5, 0.5, gap) + clamp(1 - gap * 0.12) ** 3 * 0.22) * smooth(1, 0.7, r)];
  },
  swirl(x, y, r) {
    const angle = Math.atan2(y, x);
    const arm = ((angle / (Math.PI * 2) + r * 1.35) * 3) % 1;
    const band = Math.abs(((arm + 1) % 1) - 0.5) * 2;
    return [clamp(0.75 + band * 0.25), smooth(0.35, 0.9, band) * smooth(1, 0.72, r) * smooth(0.08, 0.3, r) * (0.6 + cloud(x, y) * 0.5)];
  },
  rune(x, y, r) {
    const angle = Math.atan2(y, x);
    const line = (at, width) => smooth(width, width * 0.3, Math.abs(r - at));
    const marks = r > 0.72 && r < 0.86 && Math.abs(Math.sin(angle * 12)) > 0.5 && Math.abs(Math.sin(angle * 31 + r * 40)) > 0.35 ? 0.85 : 0;
    const side = (turn) => Math.abs(Math.max(...[0, 1, 2].map((k) => Math.cos(angle - turn - (k * Math.PI * 2) / 3))) * r - 0.33);
    const star = r < 0.68 ? Math.max(smooth(0.03, 0.008, side(0.52)), smooth(0.03, 0.008, side(0.52 + Math.PI))) : 0;
    return [1, clamp(line(0.94, 0.045) + line(0.68, 0.035) + marks + star)];
  },
  shard(x, y) {
    const width = y > 0.25 ? (0.95 - y) * 0.48 : 0.34 * clamp((y + 0.95) / 1.2);
    return [x > 0.02 ? 0.72 : 1, Math.abs(y) < 0.95 ? smooth(1, 0.9, Math.abs(x) / (width || 1e-3)) : 0];
  },
  bolt: (x, y) => [1, clamp(clamp(1 - Math.abs(x) * 7) + clamp(1 - Math.abs(x) * 1.25) ** 3 * 0.45)],
};

export const blankAtlas = () => new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4);

export function paintSprite(data, name) {
  const cell = SPRITES[name];
  const column = cell % CELLS;
  const row = Math.floor(cell / CELLS);
  for (let j = 0; j < CELL; j++) {
    for (let i = 0; i < CELL; i++) {
      const x = ((i + 0.5) / CELL) * 2.06 - 1.03;
      const y = ((j + 0.5) / CELL) * 2.06 - 1.03;
      const [light, alpha] = Math.max(Math.abs(x), Math.abs(y)) > 1 ? [1, 0] : PAINT[name](x, y, Math.hypot(x, y));
      const at = ((row * CELL + j) * ATLAS_SIZE + column * CELL + i) * 4;
      const shade = Math.round(clamp(light) * 255);
      data[at] = shade;
      data[at + 1] = shade;
      data[at + 2] = shade;
      data[at + 3] = Math.round(clamp(Number.isFinite(alpha) ? alpha : 0) * 255);
    }
  }
}
