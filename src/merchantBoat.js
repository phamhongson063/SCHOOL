import * as THREE from 'three';
import { Batch, UP, shade, shapes } from './toon.js';
import { assembleKit, basket, crate, createKit, emblemPatch, jar, lantern, line, rope, sack, sagPoint, silkRoll, slab, trim } from './boatShapes.js';
import { DOCK, DOCK_X } from './riverShape.js';
import { GILT, TEAK, TIMBER_DARK } from './palette.js';

const { lerp } = THREE.MathUtils;

const LENGTH = { keel: 4.1, rail: 5.2 };
const BEAM = { mid: 1.3, stern: 1.02, bow: 0.46 };
const SHEER = { waist: 0.74, stern: 1.2, bow: 0.95 };
const KEEL = { depth: -0.3, stern: 0.35, bow: 0.9 };
const SHELL = 0.07;

const PLANK = 0x9a663a;
const PLANK_DEEP = 0x835430;
const BILGE = 0x5c3c24;
const RAIL = 0x4e301c;
const DECKING = [0xc49a62, 0xb58a54];
const PAINT_RED = 0xb2301e;
const PAPER = 0xf2dfb2;
const CREAM = 0xe6d3a6;
const TILE = 0x4d6b5c;
const BAMBOO = 0xc8a868;
const SAILCLOTH = [0xc4603a, 0xb5522f];
const OCHRE = 0xe0a838;
const JADE = 0x3f8f7a;
const BUNTING = [0xd2341f, OCHRE, 0xf2e6c8, JADE];

const STRAKES = [
  { from: 0, to: 0.3, color: BILGE },
  { from: 0.3, to: 0.5, color: PLANK_DEEP },
  { from: 0.5, to: 0.68, color: PLANK },
  { from: 0.68, to: 0.84, color: PLANK_DEEP },
  { from: 0.84, to: 1, color: PAINT_RED, painted: true },
];

const DECK = { y: 0.42, from: -0.8, to: 0.68 };
const FOREDECK = { drop: 0.2, to: 0.985 };
const POOP = { y: 1.2, from: -0.985, to: -0.76 };
const HOUSE = { front: -1.75, back: -3.85, side: 0.95, top: 2.34 };
const ROOF = { x: -2.8, half: 1.45, ridge: 3.02, drop: 0.72, run: 1.38, lift: 0.22 };
const MAIN_MAST = { foot: [1.2, 0.42, 0], top: [1.05, 7.9, 0] };
const FORE_MAST = { foot: [3.55, 0.8, 0], top: [3.95, 5, 0] };
const STAFF = { foot: [-4.9, 1.2, -0.75], top: [-5.3, 4.5, -0.75], tie: 0.59 };
const MAIN_SAIL = { luff: 2.05, lean: 0.15, foot: 2.1, rise: 3, length: 3.1, z: -0.16, depth: 0.34, panels: 6 };
const FORE_SAIL = { luff: 4.15, lean: 0, foot: 1.95, rise: 1.65, length: 1.75, z: -0.12, depth: 0.2, panels: 5 };
const SAIL_CREST = { at: [0.67, 4.17], radius: 0.78 };
const SAIL_THICKNESS = 0.03;

export const BOAT_BERTH = { x: DOCK_X, z: DOCK.z1 + 1.75 };
export const DECKHAND = { x: -0.78, y: DECK.y, z: -0.88 };

const VIEW_BLOCKS = [
  { x: [-5.3, -4.4], y: [-1, 2.1], z: [-1.05, 1.05] },
  { x: [-4.4, -1.35], y: [-1, 2.25], z: [-1, 1] },
  { x: [-4.6, -1.3], y: [2.25, 3.5], z: [-1.42, 1.42] },
  { x: [-1.35, 2.1], y: [-1, 7.1], z: [-0.55, 0.1] },
  { x: [2.1, 4.2], y: [-1, 4.8], z: [-0.55, 0.1] },
  { x: [4.2, 5.3], y: [-1, 1.8], z: [-0.55, 0.1] },
];
const within = (value, [low, high]) => value > low && value < high;
export const boatBlocksView = (x, y, z) => VIEW_BLOCKS.some((box) => within(z, box.z) && within(x, box.x) && within(y, box.y));

const beamAt = (u) => lerp(BEAM.mid, u < 0 ? BEAM.stern : BEAM.bow, Math.abs(u) ** 2.3);
const sheerAt = (u) => SHEER.waist + (u < 0 ? SHEER.stern : SHEER.bow) * Math.abs(u) ** 2.6;
const keelAt = (u) => KEEL.depth + (u < 0 ? KEEL.stern : KEEL.bow) * Math.abs(u) ** 4;
const fullness = (v) => Math.sin((v * Math.PI) / 2) ** 0.55;

function hullPoint(u, v, side) {
  return [u * lerp(LENGTH.keel, LENGTH.rail, v), lerp(keelAt(u), sheerAt(u), v), side * beamAt(u) * fullness(v)];
}

function insidePoint(u, y, across) {
  const v = THREE.MathUtils.clamp((y - keelAt(u)) / (sheerAt(u) - keelAt(u)), 0, 1);
  const [x, , half] = hullPoint(u, v, 1);
  return [x, y, across * (half - SHELL + 0.01)];
}

function hull({ wood, vivid }) {
  for (const { from, to, color, painted } of STRAKES) {
    const b = painted ? vivid : wood;
    for (const side of [-1, 1]) b.add(slab((s, t) => hullPoint(lerp(-1, 1, s), lerp(from, to, t), side), 24, 1, [0, 0, -side * SHELL]), color);
    for (const end of [-1, 1]) {
      const transom = (s, t) => {
        const [x, y, half] = hullPoint(end, lerp(from, to, t), 1);
        return [x, y, lerp(-half, half, s)];
      };
      b.add(slab(transom, 1, 1, [-end * SHELL, 0, 0]), color);
    }
  }
  for (const side of [-1, 1]) {
    const along = (v, lift, out) => (s) => {
      const [x, y, z] = hullPoint(lerp(-1, 1, s), v, side);
      return [x, y + lift, z + side * out];
    };
    trim(wood, along(1, 0.03, -0.035), 0.06, RAIL, 28);
    trim(wood, along(0.5, 0, 0.01), 0.045, RAIL, 28);
    trim(vivid, along(0.84, 0, 0.012), 0.028, GILT, 28);
  }
  for (const [end, out, radius] of [[1, 0.24, 0.08], [-1, 0.14, 0.07]]) {
    const [x, y, half] = hullPoint(end, 1, 1);
    wood.limb([x, y + 0.04, -half - out], [x, y + 0.04, half + out], radius, RAIL, { capsule: false, seg: 8 });
  }
}

function eyes({ vivid }) {
  const u = 0.8;
  const v = 0.64;
  const step = 0.02;
  for (const side of [-1, 1]) {
    const at = new THREE.Vector3(...hullPoint(u, v, side));
    const along = new THREE.Vector3(...hullPoint(u + step, v, side)).sub(at);
    const up = new THREE.Vector3(...hullPoint(u, v + step, side)).sub(at);
    const normal = along.cross(up).multiplyScalar(side).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, normal);
    for (const [radius, lift, color] of [[0.2, 0.02, 0xc8321e], [0.165, 0.035, 0xf8f2e2], [0.085, 0.05, 0x1c1410]]) {
      vivid.add(shapes.cylinder(radius, radius, 0.04, 18), color, { p: at.clone().addScaledVector(normal, lift).toArray(), q });
    }
  }
}

function planking(b, from, to, seg, heightAt) {
  const count = 8;
  for (let k = 0; k < count; k++) {
    const board = (s, t) => {
      const u = lerp(from, to, s);
      return insidePoint(u, heightAt(u), ((k + t) / count) * 2 - 1);
    };
    b.add(slab(board, seg, 1, [0, -0.04, 0]), DECKING[k % 2]);
  }
}

const bulkhead = (b, u, y0, y1, facing) => b.add(slab((s, t) => insidePoint(u, lerp(y0, y1, t), lerp(-1, 1, s)), 6, 1, [-facing * 0.05, 0, 0]), PLANK);

function decks({ wood }) {
  const foreHeight = (u) => sheerAt(u) - FOREDECK.drop;
  planking(wood, DECK.from, DECK.to, 12, () => DECK.y);
  planking(wood, DECK.to, FOREDECK.to, 5, foreHeight);
  planking(wood, POOP.from, POOP.to, 4, () => POOP.y);
  bulkhead(wood, DECK.to, DECK.y, foreHeight(DECK.to), -1);
  bulkhead(wood, POOP.to, DECK.y, POOP.y, 1);
}

const roofFall = (t) => ROOF.drop * (1 - (1 - t) ** 1.6);

function roofPoint(side, s, t) {
  const along = lerp(-1, 1, s);
  const swoop = along ** 4;
  return [ROOF.x + along * (ROOF.half + 0.1 * t), ROOF.ridge + 0.14 * swoop - roofFall(t) + ROOF.lift * swoop * t, side * ROOF.run * t];
}

function houseWalls({ wood, vivid }) {
  const { front, back, side: half, top } = HOUSE;
  const length = front - back;
  const middle = (front + back) / 2;
  for (const side of [-1, 1]) {
    const z = side * (half - 0.02);
    wood.add(shapes.box(length, 0.74, 0.06), TEAK, { p: [middle, DECK.y + 0.37, z] });
    for (let k = 1; k < 7; k++) wood.add(shapes.box(0.03, 0.7, 0.08), shade(TEAK, 0.72), { p: [back + (length * k) / 7, DECK.y + 0.37, z] });
    for (const y of [1.18, 2]) wood.add(shapes.box(length, 0.07, 0.11), TIMBER_DARK, { p: [middle, y, z] });
    vivid.add(shapes.box(length, 0.3, 0.05), PAINT_RED, { p: [middle, 2.18, z] });
    vivid.add(shapes.box(length, 0.035, 0.09), GILT, { p: [middle, 2.06, z] });
    for (const bay of [-1, 1]) {
      const x = middle + (bay * length) / 4;
      vivid.add(shapes.box(length / 2 - 0.12, 0.78, 0.03), PAPER, { p: [x, 1.59, z] });
      for (const dx of [-0.36, -0.12, 0.12, 0.36]) wood.add(shapes.box(0.03, 0.78, 0.06), TIMBER_DARK, { p: [x + dx, 1.59, z] });
      for (const dy of [-0.2, 0.2]) wood.add(shapes.box(length / 2 - 0.12, 0.03, 0.06), TIMBER_DARK, { p: [x, 1.59 + dy, z] });
    }
    for (const x of [back, middle, front]) vivid.add(shapes.cylinder(0.06, 0.07, top - DECK.y, 10), PAINT_RED, { p: [x, (top + DECK.y) / 2, side * half] });

    wood.add(shapes.box(0.06, top - DECK.y - 0.1, 0.5), TEAK, { p: [front, (top + DECK.y) / 2, side * 0.66] });
    vivid.add(shapes.box(0.03, 0.62, 0.34), PAPER, { p: [front + 0.025, 1.6, side * 0.66] });
    for (const dz of [-0.09, 0.09]) wood.add(shapes.box(0.05, 0.62, 0.025), TIMBER_DARK, { p: [front + 0.03, 1.6, side * 0.66 + dz] });
    for (const dy of [-0.31, 0, 0.31]) wood.add(shapes.box(0.05, 0.03, 0.38), TIMBER_DARK, { p: [front + 0.03, 1.6 + dy, side * 0.66] });
    vivid.add(shapes.box(0.03, 0.8, 0.36), OCHRE, { p: [front + 0.05, 1.66, side * 0.195] });
    vivid.add(shapes.box(0.035, 0.06, 0.36), PAINT_RED, { p: [front + 0.05, 1.29, side * 0.195] });
  }
  wood.add(shapes.box(0.03, 1.7, 0.84), 0x2a1a12, { p: [front - 0.04, 1.27, 0] });
  vivid.add(shapes.box(0.08, 0.28, half * 2), PAINT_RED, { p: [front + 0.01, 2.2, 0] });
  vivid.add(shapes.box(0.04, 0.035, half * 2), GILT, { p: [front + 0.05, 2.08, 0] });
  wood.add(shapes.box(0.06, top - DECK.y, half * 2), TEAK, { p: [back, (top + DECK.y) / 2, 0] });
}

function houseRoof({ wood, vivid }) {
  for (const side of [-1, 1]) {
    wood.add(slab((s, t) => roofPoint(side, s, t), 12, 5, [0, -0.07, 0]), TILE);
    for (let k = 0; k <= 12; k++) {
      const s = lerp(0.03, 0.97, k / 12);
      trim(wood, (t) => {
        const [x, y, z] = roofPoint(side, s, t);
        return [x, y + 0.012, z];
      }, 0.034, shade(TILE, 1.18), 5);
    }
    trim(vivid, (s) => roofPoint(side, s, 1), 0.045, GILT, 14);
    for (const end of [0, 1]) trim(vivid, (t) => roofPoint(side, end, t), 0.055, PAINT_RED, 6);
  }
  trim(wood, (s) => {
    const [x, y] = roofPoint(1, s, 0);
    return [x, y + 0.06, 0];
  }, 0.085, shade(TILE, 0.72), 14);
  for (const end of [0, 1]) {
    const [x, y] = roofPoint(1, end, 0);
    const out = end ? 1 : -1;
    vivid.limb([x, y + 0.06, 0], [x + out * 0.2, y + 0.34, 0], 0.07, GILT, { capsule: false, radiusEnd: 0.015, seg: 8 });
  }
  vivid.add(shapes.sphere(0.11, 12, 9), GILT, { p: [ROOF.x, ROOF.ridge + 0.2, 0] });
  for (const [x, facing] of [[HOUSE.front, 1], [HOUSE.back, -1]]) {
    const gable = (s, t) => {
      const z = lerp(-HOUSE.side, HOUSE.side, s);
      return [x, lerp(HOUSE.top - 0.02, ROOF.ridge - 0.03 - roofFall(Math.abs(z) / ROOF.run), t), z];
    };
    vivid.add(slab(gable, 8, 1, [-facing * 0.05, 0, 0]), CREAM);
  }
}

function sailShape({ luff, lean, foot, rise, length, z, depth, panels }) {
  const middle = luff - length / 2;
  const reach = length / 2 + 0.15;
  const depthAt = (x) => z - depth * Math.max(0, 1 - ((x - middle) / reach) ** 2);
  const point = (s, t) => {
    const angle = 0.04 + 0.91 * t ** 1.3;
    const bite = 1 - 0.05 * s * Math.abs(Math.sin(t * panels * Math.PI));
    const out = s * bite * length * (1 - 0.24 * t ** 1.5);
    const x = luff - lean * t - out * Math.cos(angle);
    return [x, foot + rise * t + out * Math.sin(angle), depthAt(x)];
  };
  return { point, depthAt, panels };
}

function hoist({ wood, vivid }, { point, panels }) {
  for (let k = 0; k < panels; k++) {
    vivid.add(slab((s, t) => point(s, (k + t) / panels), 8, 3, [0, 0, SAIL_THICKNESS]), SAILCLOTH[k % 2]);
  }
  for (let k = 0; k <= panels; k++) {
    const batten = (s) => {
      const [x, y, z] = point(s, k / panels);
      return [x, y, z + SAIL_THICKNESS / 2];
    };
    trim(wood, batten, k === 0 || k === panels ? 0.05 : 0.032, BAMBOO, 8);
  }
}

function pennant({ vivid }, [x, y, z], length, height, color) {
  vivid.add(slab((s, t) => [x - length * s, y - 0.08 * s + (t - 0.5) * height * (1 - 0.92 * s), z + 0.12 * Math.sin(s * 6)], 8, 1, [0, 0, 0.015]), color);
}

function rigging(kit) {
  const { wood, vivid } = kit;
  const main = sailShape(MAIN_SAIL);
  const masts = [[MAIN_MAST, 0.11, 0.06], [FORE_MAST, 0.08, 0.045]];
  for (const [{ foot, top }, radius, radiusEnd] of masts) {
    wood.limb(foot, top, radius, TIMBER_DARK, { capsule: false, radiusEnd, seg: 10 });
    vivid.add(shapes.sphere(radius, 10, 8), GILT, { p: top });
  }
  hoist(kit, main);
  hoist(kit, sailShape(FORE_SAIL));
  emblemPatch(kit, SAIL_CREST.at, SAIL_CREST.radius, main.depthAt, -1);
  emblemPatch(kit, SAIL_CREST.at, SAIL_CREST.radius, (x) => main.depthAt(x) + SAIL_THICKNESS, 1);

  const { foot, top, tie } = STAFF;
  wood.limb(foot, top, 0.045, TIMBER_DARK, { capsule: false, radiusEnd: 0.03, seg: 8 });
  vivid.add(shapes.sphere(0.06, 8, 6), GILT, { p: top });
  const knot = foot.map((value, i) => lerp(value, top[i], tie));
  for (let k = MAIN_SAIL.panels / 2; k <= MAIN_SAIL.panels; k++) line(wood, main.point(1, k / MAIN_SAIL.panels), knot);
  line(wood, [1.06, 7.2, 0], [3.92, 4.8, 0]);
  line(wood, [3.94, 4.85, 0], [5.15, 1.75, 0]);
  for (const x of [0.5, 1.9]) line(wood, [1.08, 6.6, 0.05], [x, 0.8, 1.25]);

  pennant(kit, [1.02, 7.72, 0], 1.3, 0.34, BUNTING[0]);
  pennant(kit, [3.9, 4.86, 0], 0.8, 0.24, OCHRE);
  const flag = (s, t) => {
    const notch = 1 - 0.28 * s * (1 - Math.abs(2 * t - 1));
    return [top[0] - 1.05 * s * notch + 0.075 * t, top[1] - 0.06 - 0.62 * t - 0.06 * s, top[2] + 0.1 * Math.sin(s * 5)];
  };
  vivid.add(slab(flag, 6, 4, [0, 0, 0.015]), BUNTING[0]);

  const from = [1.06, 7.42, 0];
  rope(wood, from, top, 0.35, 0.012);
  const count = 12;
  for (let i = 1; i < count; i++) {
    const [x, y, z] = sagPoint(from, top, 0.35, i / count);
    vivid.add(shapes.cone(0.12, 0.26, 4), BUNTING[i % BUNTING.length], { p: [x, y - 0.13, z], r: [Math.PI, 0, 0], s: [1, 1, 0.12] });
  }
}

function cargo(kit) {
  const { y } = DECK;
  basket(kit, 0.58, y, -0.82, 0.24, 0xe04428);
  basket(kit, 1.1, y, -0.84, 0.24, 0xf0cc4e);
  basket(kit, 0.86, y, -0.36, 0.22, 0x5a9a40);
  silkRoll(kit, 1.86, y, -0.9, 0.8, 0.12, 0xd8466a);
  silkRoll(kit, 1.86, y, -0.65, 0.8, 0.12, 0x2f8f9a);
  silkRoll(kit, 1.86, y + 0.2, -0.775, 0.8, 0.12, 0xf0c04a);
  crate(kit, 2.68, y, -0.46, [0.68, 0.52, 0.6], 0.08);
  crate(kit, 2.64, y + 0.53, -0.46, [0.5, 0.4, 0.46], -0.18);
  crate(kit, 2.66, y, 0.42, [0.62, 0.56, 0.6], -0.1);
  jar(kit, 1.9, y, 0.62, 0.95, 0x7a4a30);
  jar(kit, 2.1, y, 0.02, 0.8, 0x4f6a5a);
  jar(kit, -1.28, y, -0.92, 0.72, 0x5a4a3a);
  sack(kit, 0.1, y, 0.72, 1.05, 0.2);
  sack(kit, -0.62, y, 0.74, 1.05, 2.9);
  sack(kit, -0.26, y + 0.36, 0.72, 1, 0.5);
  sack(kit, 0.75, y, 0.74, 0.95, 1.2);
}

function steering({ wood }) {
  wood.limb([-5.3, 2.25, 0], [-4.75, -0.3, 0], 0.07, RAIL, { capsule: false, seg: 8 });
  wood.add(shapes.box(0.85, 1.15, 0.08), PLANK_DEEP, { p: [-5.3, 0.3, 0], r: [0, 0, 0.21] });
  for (const dy of [-0.35, 0, 0.35]) wood.add(shapes.box(0.88, 0.07, 0.11), RAIL, { p: [-5.3 - dy * 0.21, 0.3 + dy, 0], r: [0, 0, 0.21] });
  wood.limb([-5.28, 2.18, 0], [-4.35, 2.02, 0], 0.04, BAMBOO, { capsule: false, seg: 6 });
}

function anchor({ wood }) {
  const x = 5.22;
  const z = -0.64;
  line(wood, [x, 1.75, z], [x, 1.5, z], 0.02);
  wood.limb([x, 1.52, z], [x, 0.72, z], 0.045, RAIL, { capsule: false, seg: 6 });
  for (const dx of [-0.26, 0.26]) wood.limb([x, 0.72, z], [x + dx, 0.98, z], 0.035, RAIL, { capsule: false, seg: 6 });
  wood.limb([x, 1.38, z - 0.16], [x, 1.38, z + 0.16], 0.03, RAIL, { capsule: false, seg: 6 });
}

function moorings() {
  const b = new Batch();
  const edge = -BOAT_BERTH.z + DOCK.z1;
  const ramp = { y: 0.545, z: edge + 0.1, length: 1.41, tilt: -0.68 };
  b.group([0, ramp.y, ramp.z], [ramp.tilt, 0, 0], () => {
    b.add(shapes.box(0.62, 0.05, ramp.length), DECKING[0]);
    for (let k = 0; k < 5; k++) b.add(shapes.box(0.62, 0.03, 0.05), RAIL, { p: [0, 0.04, (k / 4 - 0.5) * (ramp.length - 0.16)] });
  });
  const post = (DOCK.x1 - DOCK.x0) / 2 - 0.08;
  for (const [u, side, sag] of [[0.7, 1, 0.24], [-0.6, -1, 0.2]]) {
    const [x, y, z] = hullPoint(u, 1, -1);
    rope(b, [x, y + 0.05, z], [side * post, 0.62, edge - 0.15], sag, 0.022);
    b.add(shapes.torus(0.1, 0.025, 10), BAMBOO, { p: [side * post, 0.62, edge - 0.15], r: [Math.PI / 2, 0, 0] });
  }
  return b.mesh();
}

export function createMerchantBoat() {
  const kit = createKit();
  hull(kit);
  eyes(kit);
  decks(kit);
  houseWalls(kit);
  houseRoof(kit);
  rigging(kit);
  cargo(kit);
  steering(kit);
  anchor(kit);
  for (const z of [-0.74, 0.74]) lantern(kit, -1.48, 2.6, z, 0.9);

  const group = new THREE.Group();
  const moored = moorings();
  group.add(assembleKit(kit), moored);
  group.traverse((node) => (node.receiveShadow = false));
  return { group, moored };
}
