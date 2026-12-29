import * as THREE from 'three';
import { Batch, shade, shapes } from './toon.js';
import { assembleKit, bale, basket, crate, createKit, emblemPatch, jar, lantern, line, rope, sack, sagPoint, silkRoll, slab, trim } from './boatShapes.js';
import { DOCK } from './riverShape.js';
import { BERTH, DECK_Y, GATE_HALF, GATE_MATE, HALF_BEAM, RAMP, rampHeight } from './boatDeck.js';
import { GILT, TEAK, TIMBER_DARK } from './palette.js';

const { lerp } = THREE.MathUtils;

const REACH = { rail: 11, sternKeel: 9.2, bowKeel: 8 };
const BEAM = { mid: HALF_BEAM, stern: 2.35, bow: 1.2 };
const SHEER = { waist: 2.6, stern: 2.5, bow: 1.7 };
const KEEL = { depth: -0.4, stern: 0.5, bow: 1.5 };
const SHELL = 0.1;
const TUCK = 0.07;

const PLANK = 0xb87d42;
const PLANK_DEEP = 0x9c6636;
const HULL_BASE = 0xdccfa8;
const RAIL = 0x4e301c;
const DECKING = [0xcba067, 0xbb9058];
const PAINT_RED = 0xb2301e;
const PAINT_GREEN = 0x2f6a60;
const PAPER = 0xf2dfb2;
const CREAM = 0xe6d3a6;
const TILE = 0x4d6b5c;
const BATTEN = 0x8a4c2c;
const BAMBOO = 0xc8a868;
const SAILCLOTH = [0xf4e8c8, 0xe9dab0];
const OCHRE = 0xe0a838;
const JADE = 0x3f8f7a;
const SHADOW = 0x1e130c;
const BUNTING = [0xd2341f, OCHRE, 0xf2e6c8, JADE];
const GLAZE = { brown: 0x7a4a30, green: 0x4f6a5a, dark: 0x5a4a3a };
const SILK = { rose: 0xd8466a, teal: 0x2f8f9a, gold: 0xf0c04a, violet: 0x7a4a9a };
const PRODUCE = { red: 0xe04428, yellow: 0xf0cc4e, green: 0x5a9a40 };

const STRAKES = [
  { from: 0, to: 0.2, color: HULL_BASE },
  { from: 0.2, to: 0.32, color: PLANK_DEEP },
  { from: 0.32, to: 0.44, color: PLANK },
  { from: 0.44, to: 0.56, color: PLANK_DEEP },
  { from: 0.56, to: 0.68, color: PLANK },
  { from: 0.68, to: 0.78, color: PLANK_DEEP },
  { from: 0.78, to: 0.88, color: PAINT_GREEN, painted: true },
  { from: 0.88, to: 1, color: PAINT_RED, painted: true },
];
const PORTS = [-0.66, -0.52, -0.38, -0.24, 0.13, 0.26, 0.4, 0.54];
const HOLD = { u: 0.3, half: 0.088, clear: 0.22, from: 0.3, to: 0.667 };
const GATE = { u: GATE_HALF / REACH.rail, sill: 0.78, post: 1.12 };

const DECK = { y: DECK_Y, from: -0.84, to: 0.62 };
const FOREDECK = { drop: 0.45, to: 0.985 };
const POOP = { y: 4.2, from: -0.985, to: -0.8 };
const STOREYS = [
  { front: -3.7, back: -8.6, side: 2.05, floor: DECK.y, top: 4.05, bays: 4 },
  { front: -4.4, back: -8.2, side: 1.6, floor: POOP.y, top: 6.1, bays: 3 },
  { front: -5, back: -7.6, side: 1.15, floor: 6.22, top: 7.94, bays: 2 },
];
const GALLERIES = [
  { front: -3, back: -8.7, side: 2.5, y: POOP.y, depth: 0.15, opening: -1.42 },
  { front: -3.9, back: -8.5, side: 1.95, y: 6.22, depth: 0.12 },
];
const EAVE = { out: 0.42, fall: 0.3, lift: 0.14 };
const ROOF = { x: -6.3, half: 1.8, ridge: 8.75, drop: 0.85, run: 1.7, lift: 0.3 };

const MAIN_MAST = { foot: [1.6, DECK.y, 0], top: [1.35, 14.2, 0], radius: 0.2, tip: 0.1 };
const FORE_MAST = { foot: [7.3, 2.7, 0], top: [7.95, 10.6, 0], radius: 0.15, tip: 0.07 };
const MIZZEN_MAST = { foot: [-9.7, POOP.y, 0], top: [-9.95, 10.4, 0], radius: 0.13, tip: 0.06, tie: 0.82 };
const MAIN_SAIL = { luff: 3.1, lean: 0.2, foot: 5.4, rise: 4.3, length: 5.4, z: -0.28, depth: 0.6, panels: 8 };
const FORE_SAIL = { luff: 9, lean: 0, foot: 5, rise: 2.9, length: 3.5, z: -0.2, depth: 0.4, panels: 6 };
const MIZZEN_SAIL = { luff: -9.3, lean: 0, foot: 6, rise: 2.2, length: 2.4, z: -0.18, depth: 0.28, panels: 5 };
const SAIL_CREST = { at: [0.73, 8.53], radius: 1.3 };
const SAIL_THICKNESS = 0.04;
const BOOM = { foot: [1.66, 4.4, 0], tip: [2.95, 6, -3.65], stay: [5.9, 2.75, -2.7], load: 2.95 };

export const CREW_SPOTS = [
  { ...GATE_MATE, y: DECK.y },
  { x: -5.6, y: POOP.y, z: -2.05 },
  { x: 6.75, y: 2.68, z: -1.65 },
];

const VIEW_BLOCKS = [
  { x: [-11.2, 11.2], y: [-1, 1.85], z: [-3, 3] },
  { x: [-11.2, -0.8], y: [1.85, 2.7], z: [-3, -2.7] },
  { x: [0.8, 11.2], y: [1.85, 2.7], z: [-3, -2.7] },
  { x: [-11.2, 11.2], y: [1.85, 2.7], z: [2.7, 3] },
  { x: [2.62, 3.85], y: [1.85, 3.3], z: [-2.5, 2.5] },
  { x: [3.85, 6.2], y: [1.85, 4.35], z: [-2.5, 2.5] },
  { x: [6.2, 11.3], y: [1.85, 3.4], z: [-2.3, 2.3] },
  { x: [-11.3, -3.65], y: [1.85, 5.1], z: [-2.9, 2.9] },
  { x: [-3.65, -2.6], y: [3.75, 5.1], z: [-2.9, 2.9] },
  { x: [-8.9, -3.5], y: [5.1, 7.1], z: [-2.35, 2.35] },
  { x: [-8.4, -4.2], y: [7.1, 9.2], z: [-1.75, 1.75] },
  { x: [-2.4, 3.2], y: [5.25, 13.1], z: [-0.95, 0.3] },
  { x: [5.4, 9.1], y: [4.5, 10.1], z: [-0.65, 0.2] },
  { x: [-11.8, -9.2], y: [5.1, 9.8], z: [-0.5, 0.2] },
];
const within = (value, [low, high]) => value > low && value < high;
export const boatBlocksView = (x, y, z) => VIEW_BLOCKS.some((box) => within(z, box.z) && within(x, box.x) && within(y, box.y));

const beamAt = (u) => lerp(BEAM.mid, u < 0 ? BEAM.stern : BEAM.bow, Math.abs(u) ** 2.3);
const sheerAt = (u) => SHEER.waist + (u < 0 ? SHEER.stern : SHEER.bow) * Math.abs(u) ** 2.6;
const keelAt = (u) => KEEL.depth + (u < 0 ? KEEL.stern : KEEL.bow) * Math.abs(u) ** 4;
const belly = (v) => Math.sin((Math.min(1, v * 1.5) * Math.PI) / 2) ** 0.4 * (1 - TUCK * Math.max(0, (v - 0.7) / 0.3) ** 2);

function hullPoint(u, v, side) {
  return [u * lerp(u < 0 ? REACH.sternKeel : REACH.bowKeel, REACH.rail, v), lerp(keelAt(u), sheerAt(u), v), side * beamAt(u) * belly(v)];
}

function insidePoint(u, y, across) {
  const v = THREE.MathUtils.clamp((y - keelAt(u)) / (sheerAt(u) - keelAt(u)), 0, 1);
  const [x, , half] = hullPoint(u, v, 1);
  return [x, y, across * (half - SHELL + 0.01)];
}

const railSpans = (side, v) => (side < 0 && v >= GATE.sill ? [[-1, -GATE.u], [GATE.u, 1]] : [[-1, 1]]);

function hull({ wood, vivid }) {
  for (const { from, to, color, painted } of STRAKES) {
    const b = painted ? vivid : wood;
    for (const side of [-1, 1]) {
      for (const [u0, u1] of railSpans(side, from)) b.add(slab((s, t) => hullPoint(lerp(u0, u1, s), lerp(from, to, t), side), Math.ceil((u1 - u0) * 14), 1, [0, 0, -side * SHELL]), color);
    }
    for (const end of [-1, 1]) {
      const transom = (s, t) => {
        const [x, y, half] = hullPoint(end, lerp(from, to, t), 1);
        return [x, y, lerp(-half, half, s)];
      };
      b.add(slab(transom, 1, 1, [-end * SHELL, 0, 0]), color);
    }
  }
  for (const side of [-1, 1]) {
    const band = (b, v, lift, out, radius, color) => {
      for (const [u0, u1] of railSpans(side, v)) {
        trim(b, (s) => {
          const [x, y, z] = hullPoint(lerp(u0, u1, s), v, side);
          return [x, y + lift, z + side * out];
        }, radius, color, Math.ceil((u1 - u0) * 16));
      }
    };
    band(wood, 1, 0.04, -0.05, 0.09, RAIL);
    band(wood, 0.78, 0, 0.01, 0.085, RAIL);
    band(wood, 0.2, 0, 0.01, 0.06, RAIL);
    band(vivid, 0.88, 0, 0.015, 0.04, GILT);
    for (let k = 0; k <= 22; k++) {
      const u = lerp(-0.92, 0.92, k / 22);
      if (side < 0 && Math.abs(u) < GATE.u) continue;
      const [x, y, z] = hullPoint(u, 0.945, side);
      wood.add(shapes.box(0.11, 0.3, 0.07), RAIL, { p: [x, y, z + side * 0.01] });
    }
  }
  for (const [end, out, radius] of [[1, 0.32, 0.12], [-1, 0.2, 0.1]]) {
    const [x, y, half] = hullPoint(end, 1, 1);
    wood.limb([x, y + 0.05, -half - out], [x, y + 0.05, half + out], radius, RAIL, { capsule: false, seg: 8 });
  }
}

function gate({ wood, vivid }) {
  for (const end of [-1, 1]) {
    const [x, , z] = hullPoint(end * GATE.u, 1, -1);
    vivid.add(shapes.box(0.16, GATE.post, 0.2), PAINT_RED, { p: [x, DECK.y + GATE.post / 2 - 0.05, z + 0.05] });
    vivid.add(shapes.box(0.2, 0.06, 0.24), GILT, { p: [x, DECK.y + GATE.post - 0.05, z + 0.05] });
    vivid.add(shapes.sphere(0.1, 10, 8), GILT, { p: [x, DECK.y + GATE.post + 0.05, z + 0.05] });
  }
  wood.add(shapes.box(GATE_HALF * 2, 0.05, 0.3), RAIL, { p: [0, DECK.y - 0.01, -2.9] });
}

function hullPatch(b, side, [u0, u1], [v0, v1], lift, color) {
  const patch = (s, t) => {
    const [x, y, z] = hullPoint(lerp(u0, u1, s), lerp(v0, v1, t), side);
    return [x, y, z + side * lift];
  };
  b.add(slab(patch, 3, 3, [0, 0, -side * 0.08]), color);
}

function cargoPorts({ wood, vivid }) {
  for (const side of [-1, 1]) {
    for (const u of PORTS) {
      if (side < 0 && Math.abs(u - HOLD.u) < HOLD.clear) continue;
      hullPatch(wood, side, [u - 0.036, u + 0.036], [0.47, 0.65], 0.035, RAIL);
      hullPatch(vivid, side, [u - 0.028, u + 0.028], [0.492, 0.628], 0.06, PAINT_RED);
      const [x, y, z] = hullPoint(u, 0.56, side);
      vivid.add(shapes.sphere(0.05, 8, 6), GILT, { p: [x, y, z + side * 0.07] });
    }
  }
}

function holdDoor(kit) {
  const { wood } = kit;
  const { u, half, from, to } = HOLD;
  hullPatch(wood, -1, [u - half - 0.014, u + half + 0.014], [from - 0.03, to + 0.03], 0.035, RAIL);
  hullPatch(wood, -1, [u - half, u + half], [from, to], 0.055, SHADOW);
  for (const end of [-1, 1]) {
    const leaf = [u + end * (half + 0.02), u + end * (half + 0.095)].sort((a, b) => a - b);
    hullPatch(wood, -1, leaf, [from, to], 0.06, PLANK);
    for (const v of [from + 0.07, to - 0.07]) hullPatch(wood, -1, leaf, [v - 0.018, v + 0.018], 0.085, RAIL);
  }
  const [x] = hullPoint(u, 0.45, -1);
  crate(kit, x - 0.4, 0.55, -2.44, [0.62, 0.56, 0.6], 0.06);
  bale(kit, x + 0.38, 0.55, -2.41, [0.7, 0.46, 0.6], -0.05);
}

function planking(b, from, to, seg, heightAt) {
  const count = 12;
  for (let k = 0; k < count; k++) {
    const board = (s, t) => {
      const u = lerp(from, to, s);
      return insidePoint(u, heightAt(u), ((k + t) / count) * 2 - 1);
    };
    b.add(slab(board, seg, 1, [0, -0.05, 0]), DECKING[k % 2]);
  }
}

const bulkhead = (b, u, y0, y1, facing) => b.add(slab((s, t) => insidePoint(u, lerp(y0, y1, t), lerp(-1, 1, s)), 6, 1, [-facing * 0.06, 0, 0]), PLANK);

function decks({ wood }) {
  const foreHeight = (u) => sheerAt(u) - FOREDECK.drop;
  planking(wood, DECK.from, DECK.to, 12, () => DECK.y);
  planking(wood, DECK.to, FOREDECK.to, 6, foreHeight);
  planking(wood, POOP.from, POOP.to, 4, () => POOP.y);
  bulkhead(wood, DECK.to, DECK.y, foreHeight(DECK.to), -1);
  bulkhead(wood, POOP.to, DECK.y, POOP.y, 1);
}

function storey({ wood, vivid }, { front, back, side: half, floor, top, bays }) {
  const length = front - back;
  const middle = (front + back) / 2;
  const bay = length / bays;
  const sill = floor + 0.62;
  const head = top - 0.36;
  const lit = { y: (sill + head) / 2, height: head - sill };
  const door = 0.45;
  const wing = half - door;
  for (const side of [-1, 1]) {
    const z = side * (half - 0.02);
    wood.add(shapes.box(length, sill - floor, 0.06), TEAK, { p: [middle, (floor + sill) / 2, z] });
    for (const y of [sill, head]) wood.add(shapes.box(length, 0.08, 0.12), TIMBER_DARK, { p: [middle, y, z] });
    vivid.add(shapes.box(length, top - head, 0.05), PAINT_RED, { p: [middle, (top + head) / 2, z] });
    vivid.add(shapes.box(length, 0.04, 0.1), GILT, { p: [middle, head + 0.07, z] });
    for (let k = 0; k < bays; k++) {
      const x = back + bay * (k + 0.5);
      vivid.add(shapes.box(bay - 0.12, lit.height, 0.03), PAPER, { p: [x, lit.y, z] });
      for (const dx of [-0.3, -0.1, 0.1, 0.3]) wood.add(shapes.box(0.03, lit.height, 0.06), TIMBER_DARK, { p: [x + dx * bay, lit.y, z] });
      for (const dy of [-0.2, 0.2]) wood.add(shapes.box(bay - 0.12, 0.03, 0.06), TIMBER_DARK, { p: [x, lit.y + dy * lit.height, z] });
    }
    for (let k = 0; k <= bays; k++) vivid.add(shapes.cylinder(0.07, 0.08, top - floor, 10), PAINT_RED, { p: [back + bay * k, (top + floor) / 2, side * half] });

    const cz = side * (door + wing / 2);
    wood.add(shapes.box(0.06, top - floor, wing), TEAK, { p: [front, (top + floor) / 2, cz] });
    vivid.add(shapes.box(0.03, lit.height * 0.9, wing - 0.22), PAPER, { p: [front + 0.03, lit.y, cz] });
    for (const dz of [-0.25, 0, 0.25]) wood.add(shapes.box(0.05, lit.height * 0.9, 0.03), TIMBER_DARK, { p: [front + 0.035, lit.y, cz + dz * (wing - 0.22)] });
    for (const dy of [-0.45, 0, 0.45]) wood.add(shapes.box(0.05, 0.035, wing - 0.18), TIMBER_DARK, { p: [front + 0.035, lit.y + dy * lit.height, cz] });
    vivid.add(shapes.box(0.03, 0.8, 0.4), OCHRE, { p: [front + 0.05, head - 0.4, side * 0.215] });
    vivid.add(shapes.box(0.035, 0.07, 0.4), PAINT_RED, { p: [front + 0.05, head - 0.77, side * 0.215] });
  }
  wood.add(shapes.box(0.03, head - floor, door * 2), SHADOW, { p: [front - 0.02, (head + floor) / 2, 0] });
  vivid.add(shapes.box(0.09, top - head, half * 2), PAINT_RED, { p: [front + 0.01, (top + head) / 2, 0] });
  vivid.add(shapes.box(0.05, 0.04, half * 2), GILT, { p: [front + 0.05, head + 0.07, 0] });
  wood.add(shapes.box(0.06, top - floor, half * 2), TEAK, { p: [back, (top + floor) / 2, 0] });
}

function balustrade({ vivid }, from, to) {
  const span = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const count = Math.max(1, Math.round(span / 0.62));
  for (const [lift, radius, color] of [[0.76, 0.045, PAINT_RED], [0.46, 0.026, GILT], [0.14, 0.03, PAINT_RED]]) {
    vivid.limb([from[0], from[1] + lift, from[2]], [to[0], to[1] + lift, to[2]], radius, color, { capsule: false, seg: 6 });
  }
  for (let k = 0; k <= count; k++) {
    const [x, y, z] = from.map((value, i) => lerp(value, to[i], k / count));
    vivid.add(shapes.box(0.07, 0.8, 0.07), PAINT_RED, { p: [x, y + 0.4, z] });
    vivid.add(shapes.box(0.095, 0.06, 0.095), GILT, { p: [x, y + 0.83, z] });
  }
}

function eaves({ wood, vivid }, { front, back, side: half, y, depth, opening }) {
  const { out, fall, lift } = EAVE;
  const start = opening ? opening / (half + out) : -1;
  const base = y - depth + 0.02;
  const drop = (t) => base - fall * (1 - (1 - t) ** 1.5);
  const flank = (side) => (s, t) => [lerp(back, front + out * t, s), drop(t) + lift * s ** 6 * t, side * (half + out * t)];
  const face = (s, t) => {
    const across = lerp(start, 1, s);
    return [front + out * t, drop(t) + lift * across ** 6 * t, across * (half + out * t)];
  };
  for (const [slope, seg] of [[flank(-1), 12], [flank(1), 12], [face, 10]]) {
    wood.add(slab(slope, seg, 3, [0, -0.06, 0]), TILE);
    trim(vivid, (s) => slope(s, 1), 0.04, GILT, seg);
    for (let k = 1; k < seg; k++) trim(wood, (t) => slope(k / seg, t), 0.028, shade(TILE, 1.18), 3);
  }
}

function gallery(kit, spec) {
  const { front, back, side: half, y, depth, opening } = spec;
  const strips = 8;
  const board = (half * 2) / strips;
  for (let k = 0; k < strips; k++) kit.wood.add(shapes.box(front - back, depth, board), DECKING[k % 2], { p: [(front + back) / 2, y - depth / 2, -half + board * (k + 0.5)] });
  eaves(kit, spec);
  const edge = half - 0.08;
  for (const side of [-1, 1]) balustrade(kit, [back, y, side * edge], [front - 0.08, y, side * edge]);
  balustrade(kit, [front - 0.08, y, opening ?? -edge], [front - 0.08, y, edge]);
}

function stairs({ wood }, from, to, width) {
  const steps = 8;
  for (const dz of [-width / 2, width / 2]) wood.limb([from[0], from[1], from[2] + dz], [to[0], to[1], to[2] + dz], 0.05, RAIL, { capsule: false, seg: 6 });
  for (let k = 1; k < steps; k++) {
    const [x, y, z] = from.map((value, i) => lerp(value, to[i], k / steps));
    wood.add(shapes.box(0.2, 0.05, width), PLANK, { p: [x, y, z] });
  }
}

const roofFall = (t) => ROOF.drop * (1 - (1 - t) ** 1.6);

function roofPoint(side, s, t) {
  const along = lerp(-1, 1, s);
  const swoop = along ** 4;
  return [ROOF.x + along * (ROOF.half + 0.1 * t), ROOF.ridge + 0.14 * swoop - roofFall(t) + ROOF.lift * swoop * t, side * ROOF.run * t];
}

function roof({ wood, vivid }, { front, back, side: half, top }) {
  for (const side of [-1, 1]) {
    wood.add(slab((s, t) => roofPoint(side, s, t), 12, 5, [0, -0.07, 0]), TILE);
    for (let k = 0; k <= 14; k++) {
      const s = lerp(0.03, 0.97, k / 14);
      trim(wood, (t) => {
        const [x, y, z] = roofPoint(side, s, t);
        return [x, y + 0.012, z];
      }, 0.036, shade(TILE, 1.18), 5);
    }
    trim(vivid, (s) => roofPoint(side, s, 1), 0.05, GILT, 14);
    for (const end of [0, 1]) trim(vivid, (t) => roofPoint(side, end, t), 0.06, PAINT_RED, 6);
  }
  trim(wood, (s) => {
    const [x, y] = roofPoint(1, s, 0);
    return [x, y + 0.06, 0];
  }, 0.095, shade(TILE, 0.72), 14);
  for (const end of [0, 1]) {
    const [x, y] = roofPoint(1, end, 0);
    const out = end ? 1 : -1;
    vivid.limb([x, y + 0.06, 0], [x + out * 0.22, y + 0.38, 0], 0.08, GILT, { capsule: false, radiusEnd: 0.015, seg: 8 });
  }
  vivid.add(shapes.sphere(0.13, 12, 9), GILT, { p: [ROOF.x, ROOF.ridge + 0.22, 0] });
  for (const [x, facing] of [[front, 1], [back, -1]]) {
    const gable = (s, t) => {
      const z = lerp(-half, half, s);
      return [x, lerp(top - 0.02, ROOF.ridge - 0.03 - roofFall(Math.abs(z) / ROOF.run), t), z];
    };
    vivid.add(slab(gable, 8, 1, [-facing * 0.05, 0, 0]), CREAM);
  }
}

function castle(kit) {
  for (const spec of STOREYS) storey(kit, spec);
  for (const spec of GALLERIES) gallery(kit, spec);
  roof(kit, STOREYS[2]);
  stairs(kit, [-1.7, DECK.y, -1.9], [-2.98, POOP.y - 0.02, -1.9], 0.8);
  for (const side of [-1, 1]) {
    lantern(kit, -2.78, 3.84, side * 1.1, 0.8);
    for (const x of [-4.9, -6.3, -7.7]) lantern(kit, x, 5.86, side * 2.2, 0.95);
    lantern(kit, -4.6, 7.95, side * 1.3, 0.9);
  }
}

function sailShape({ luff, lean, foot, rise, length, z, depth, panels }) {
  const middle = luff - length / 2;
  const reach = length / 2 + 0.2;
  const depthAt = (x) => z - depth * Math.max(0, 1 - ((x - middle) / reach) ** 2);
  const point = (s, t) => {
    const angle = 0.04 + 0.91 * t ** 1.3;
    const bite = 1 - 0.04 * s * Math.abs(Math.sin(t * panels * Math.PI));
    const out = s * bite * length * (1 - 0.24 * t ** 1.5);
    const x = luff - lean * t - out * Math.cos(angle);
    return [x, foot + rise * t + out * Math.sin(angle), depthAt(x)];
  };
  return { point, depthAt, panels };
}

function hoist({ wood, vivid }, { point, panels }) {
  const middle = (s, t) => {
    const [x, y, z] = point(s, t);
    return [x, y, z + SAIL_THICKNESS / 2];
  };
  for (let k = 0; k < panels; k++) {
    vivid.add(slab((s, t) => point(s, (k + t) / panels), 8, 3, [0, 0, SAIL_THICKNESS]), SAILCLOTH[k % 2]);
  }
  for (let k = 0; k <= panels; k++) trim(wood, (s) => middle(s, k / panels), k === 0 || k === panels ? 0.075 : 0.045, BATTEN, 8);
  for (const s of [0, 1]) trim(vivid, (t) => middle(s, t), 0.04, PAINT_RED, panels * 3);
}

function pennant({ vivid }, [x, y, z], length, height, color) {
  vivid.add(slab((s, t) => [x - length * s, y - 0.08 * s + (t - 0.5) * height * (1 - 0.92 * s), z + 0.12 * Math.sin(s * 6)], 8, 1, [0, 0, 0.015]), color);
}

function rigging(kit) {
  const { wood, vivid } = kit;
  for (const { foot, top, radius, tip } of [MAIN_MAST, FORE_MAST, MIZZEN_MAST]) {
    wood.limb(foot, top, radius, TIMBER_DARK, { capsule: false, radiusEnd: tip, seg: 10 });
    vivid.add(shapes.sphere(tip * 1.8, 10, 8), GILT, { p: top });
  }
  const main = sailShape(MAIN_SAIL);
  for (const sail of [main, sailShape(FORE_SAIL), sailShape(MIZZEN_SAIL)]) hoist(kit, sail);
  emblemPatch(kit, SAIL_CREST.at, SAIL_CREST.radius, main.depthAt, -1, 0.07);
  emblemPatch(kit, SAIL_CREST.at, SAIL_CREST.radius, (x) => main.depthAt(x) + SAIL_THICKNESS, 1, 0.07);

  const { foot, top, tie } = MIZZEN_MAST;
  const knot = foot.map((value, i) => lerp(value, top[i], tie));
  for (let k = MAIN_SAIL.panels / 2 + 1; k <= MAIN_SAIL.panels; k++) line(wood, main.point(1, k / MAIN_SAIL.panels), knot, 0.016);
  line(wood, [1.37, 13.3, 0], [7.9, 10.3, 0], 0.016);
  line(wood, [7.94, 10.4, 0], [10.9, 4.4, 0], 0.016);
  for (const x of [0.5, 1.6, 2.7]) line(wood, [1.4, 11.8, 0.1], [x, 2.65, 2.72], 0.016);

  pennant(kit, [1.3, 13.95, 0], 1.9, 0.5, BUNTING[0]);
  pennant(kit, [7.88, 10.4, 0], 1.2, 0.36, OCHRE);
  const flag = (s, t) => {
    const notch = 1 - 0.28 * s * (1 - Math.abs(2 * t - 1));
    return [top[0] - 0.04 - 1.5 * s * notch, top[1] - 0.08 - 0.62 * t - 0.06 * s, top[2] + 0.12 * Math.sin(s * 5)];
  };
  vivid.add(slab(flag, 6, 4, [0, 0, 0.015]), BUNTING[0]);

  const from = [1.36, 13.5, 0];
  rope(wood, from, top, 0.5, 0.016);
  const count = 16;
  for (let i = 1; i < count; i++) {
    const [x, y, z] = sagPoint(from, top, 0.5, i / count);
    vivid.add(shapes.cone(0.16, 0.36, 4), BUNTING[i % BUNTING.length], { p: [x, y - 0.18, z], r: [Math.PI, 0, 0], s: [1, 1, 0.12] });
  }
}

function derrick(kit) {
  const { wood } = kit;
  const { foot, tip, load } = BOOM;
  const [x, y, z] = tip;
  wood.limb(foot, tip, 0.1, BAMBOO, { capsule: false, radiusEnd: 0.07, seg: 8 });
  wood.add(shapes.torus(0.24, 0.05, 10), RAIL, { p: foot, r: [Math.PI / 2, 0, 0] });
  wood.add(shapes.cylinder(0.13, 0.13, 0.1, 10), RAIL, { p: [x, y - 0.12, z], r: [Math.PI / 2, 0, 0] });
  const size = [0.9, 0.7, 0.8];
  const knot = load + size[1] + 0.55;
  line(wood, [x, y - 0.12, z], [x, knot, z], 0.025);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) line(wood, [x, knot, z], [x + (sx * size[0]) / 2, load + size[1], z + (sz * size[2]) / 2], 0.018);
  crate(kit, x, load, z, size);
  line(wood, tip, BOOM.stay, 0.016);
}

function cargo(kit) {
  const { y } = DECK;
  const big = [1.1, 0.9, 1];
  const mid = [1, 0.8, 0.9];
  for (const [x, turn] of [[3.2, 0.04], [4.38, -0.03], [5.52, 0.05]]) crate(kit, x, y, -1.85, big, turn);
  crate(kit, 4.42, y + 0.91, -1.86, mid, 0.06);
  crate(kit, 5.5, y + 0.91, -1.85, mid, -0.08);
  bale(kit, 5.48, y + 1.72, -1.84, [0.96, 0.62, 0.84], 0.07, 0xc9a86a);
  silkRoll(kit, 4.42, y + 1.72, -2.04, 0.96, 0.15, SILK.rose);
  silkRoll(kit, 4.42, y + 1.72, -1.73, 0.96, 0.15, SILK.teal);
  silkRoll(kit, 4.42, y + 1.98, -1.89, 0.96, 0.15, SILK.gold);
  basket(kit, 3.2, y + 0.91, -1.85, 0.28, PRODUCE.red);

  crate(kit, 3.55, y, 0, big, 0.08);
  crate(kit, 4.85, y, 0.05, big, -0.05);
  bale(kit, 4.8, y + 0.91, 0, [1.25, 0.7, 0.95], 0.04);
  basket(kit, 4.8, y + 1.62, 0, 0.36, PRODUCE.yellow);
  basket(kit, 3.55, y + 0.91, 0, 0.28, PRODUCE.green);

  for (const [x, turn] of [[3.2, -0.05], [4.4, 0.04], [5.5, -0.04]]) crate(kit, x, y, 1.85, big, turn);
  crate(kit, 4.42, y + 0.91, 1.85, mid, 0.05);
  bale(kit, 5.48, y + 0.91, 1.85, [1, 0.7, 0.88], -0.06, 0xc9a86a);
  for (const [z, tone] of [[1.68, SILK.violet], [2.0, SILK.gold]]) silkRoll(kit, 4.42, y + 1.72, z, 0.9, 0.14, tone);
  basket(kit, 3.2, y + 0.91, 1.85, 0.28, PRODUCE.yellow);

  for (const [x, turn] of [[0.62, 0.15], [1.52, -0.1], [2.3, 0.3]]) sack(kit, x, y, 2.4, 1.15, turn);
  sack(kit, 1.08, y + 0.4, 2.42, 1.15, 0.35);
  bale(kit, 1.95, y + 0.42, 2.44, [0.7, 0.42, 0.5], 0.1);
  jar(kit, -3.25, y, 2.3, 1.25, GLAZE.brown);
  jar(kit, -2.72, y, 2.52, 0.9, GLAZE.green);
  basket(kit, -3.3, y, 1.72, 0.28, PRODUCE.green);

  const chain = [-1.35, 0, 1.35].map((z) => [-2.72, y + 0.78, z]);
  for (const [px, py, pz] of chain) {
    kit.vivid.add(shapes.cylinder(0.035, 0.05, 0.84, 8), PAINT_RED, { p: [px, py - 0.36, pz] });
    kit.vivid.add(shapes.sphere(0.055, 8, 6), GILT, { p: [px, py + 0.09, pz] });
  }
  for (let k = 1; k < chain.length; k++) rope(kit.wood, chain[k - 1], chain[k], 0.14, 0.02);

  const hatch = { x: -0.3, z: -0.75, width: 1.9, depth: 1.5 };
  kit.wood.add(shapes.box(hatch.width, 0.02, hatch.depth), RAIL, { p: [hatch.x, y + 0.006, hatch.z] });
  for (let k = 0; k < 8; k++) kit.wood.add(shapes.box(0.17, 0.02, hatch.depth - 0.14), DECKING[k % 2], { p: [hatch.x + (k - 3.5) * 0.225, y + 0.012, hatch.z] });
  kit.vivid.add(shapes.box(2.5, 0.014, 0.95), GILT, { p: [-1.2, y + 0.006, 0.93] });
  kit.vivid.add(shapes.box(2.38, 0.014, 0.83), PAINT_RED, { p: [-1.2, y + 0.011, 0.93] });
}

function windlass({ wood }) {
  const at = { x: 8.75, y: 3.12 };
  for (const z of [-0.8, 0.8]) wood.add(shapes.box(0.2, 0.85, 0.16), RAIL, { p: [at.x, at.y + 0.42, z] });
  wood.add(shapes.cylinder(0.17, 0.17, 1.5, 10), PLANK, { p: [at.x, at.y + 0.58, 0], r: [Math.PI / 2, 0, 0] });
  wood.add(shapes.cylinder(0.23, 0.23, 0.55, 10), BAMBOO, { p: [at.x, at.y + 0.58, 0], r: [Math.PI / 2, 0, 0] });
}

function steering({ wood }) {
  const tilt = 0.276;
  const at = [-10.6, 0.9, 0];
  wood.limb([-11.25, 5.6, 0], [-9.55, -0.4, 0], 0.11, RAIL, { capsule: false, seg: 8 });
  wood.add(shapes.box(1.5, 2.4, 0.12), PLANK_DEEP, { p: at, r: [0, 0, tilt] });
  for (const dy of [-0.85, 0, 0.85]) wood.add(shapes.box(1.54, 0.12, 0.17), RAIL, { p: [at[0] - dy * tilt, at[1] + dy, 0], r: [0, 0, tilt] });
  wood.limb([-11.2, 5.42, 0], [-10.05, 5.2, 0], 0.055, BAMBOO, { capsule: false, seg: 6 });
}

function anchor({ wood }) {
  const x = 11.05;
  const z = -1.3;
  line(wood, [x, 4.35, z], [x, 3.9, z], 0.03);
  wood.limb([x, 3.95, z], [x, 2.5, z], 0.07, RAIL, { capsule: false, seg: 6 });
  for (const dx of [-0.45, 0.45]) wood.limb([x, 2.5, z], [x + dx, 2.95, z], 0.055, RAIL, { capsule: false, seg: 6 });
  wood.limb([x, 3.7, z - 0.28], [x, 3.7, z + 0.28], 0.045, RAIL, { capsule: false, seg: 6 });
}

function gangplank(b) {
  const { half, rail, from, to } = RAMP;
  const back = from - 0.12;
  const run = to - back;
  const rise = rampHeight(to) - rampHeight(back);
  const length = Math.hypot(run, rise);
  b.group([0, (rampHeight(to) + rampHeight(back)) / 2, (to + back) / 2], [-Math.atan2(rise, run), 0, 0], () => {
    for (let k = 0; k < 4; k++) b.add(shapes.box(half / 2 - 0.012, 0.05, length), DECKING[k % 2], { p: [(k - 1.5) * (half / 2), -0.03, 0] });
    for (const side of [-1, 1]) b.add(shapes.box(0.08, 0.14, length), RAIL, { p: [side * (half + 0.02), -0.05, 0] });
    for (let k = 0; k < 11; k++) b.add(shapes.box(half * 2, 0.025, 0.05), RAIL, { p: [0, 0.005, (k / 10 - 0.5) * (length - 0.3)] });
  });
  const stakes = [-5.5, -4.3, -3.15];
  for (const side of [-1, 1]) {
    const tops = stakes.map((z) => [side * (rail + 0.02), rampHeight(z) + 0.82, z]);
    for (const [x, y, z] of tops) b.add(shapes.cylinder(0.03, 0.04, 0.95, 8), RAIL, { p: [x, y - 0.44, z] });
    for (let k = 1; k < tops.length; k++) rope(b, tops[k - 1], tops[k], 0.1, 0.022);
  }
}

function moorings() {
  const b = new Batch();
  gangplank(b);
  const edge = DOCK.z1 - BERTH.z;
  const post = (DOCK.x1 - DOCK.x0) / 2 - 0.08;
  for (const [u, side] of [[0.6, 1], [-0.55, -1]]) {
    const [x, y, z] = hullPoint(u, 1, -1);
    rope(b, [x, y + 0.06, z], [side * post, 0.62, edge - 0.15], 0.6, 0.032);
    b.add(shapes.torus(0.11, 0.032, 10), BAMBOO, { p: [side * post, 0.62, edge - 0.15], r: [Math.PI / 2, 0, 0] });
  }
  return b.mesh();
}

export function createMerchantBoat() {
  const kit = createKit();
  hull(kit);
  gate(kit);
  cargoPorts(kit);
  holdDoor(kit);
  decks(kit);
  castle(kit);
  rigging(kit);
  derrick(kit);
  cargo(kit);
  windlass(kit);
  steering(kit);
  anchor(kit);

  const group = new THREE.Group();
  const moored = moorings();
  group.add(assembleKit(kit, 'red'), moored);
  group.traverse((node) => (node.receiveShadow = false));
  return { group, moored };
}
