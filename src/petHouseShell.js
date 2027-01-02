import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { plasterMaterial } from './architecture.js';
import { cornerOf, createParts, sideOf } from './petHouseParts.js';
import { LID_Y, PET_HOUSE } from './petHousePlan.js';
import { makeRandom } from './random.js';
import { roundedRectShape, tileRoofMeshes } from './scenery.js';
import { canvasTexture, indexedGeometry, shade, shapes, toonMaterial } from './toon.js';
import { plaqueBoard } from './village.js';

const CREAM = 0xf8ecd2;
const SAGE = 0x7fae7c;
const BLUSH = 0xf2b5a0;
const OAK = 0x9a6a42;
const OAK_DARK = 0x6a4429;
const STONES = [0xc9bfae, 0xb9ae9c, 0xd6cdbd];
const GLASS = 0xffe9b8;
const LEAVES = [0x5f9f4c, 0x77b457, 0x4c8a45];
const BLOOMS = [0xf28ab2, 0xfaf3e6, 0xf5d36a, 0xe8705f];
const ROUND = 1.6;
const OUTER = 0.2;
const INNER = 0.75;
const THICK = INNER - OUTER;
const ROOF = { cx: 0, cz: -PET_HOUSE.depth / 2, hx: PET_HOUSE.half + 1, hz: PET_HOUSE.depth / 2 + 1.1, ridge: 3, eaveY: PET_HOUSE.height - 0.05, height: 4.7, lift: 0.25, thickness: 0.26, rings: 16, curve: 0.68, falloff: 3, tile: 1.5 };
const EARS = [
  { x: -4.5, z: -7, tilt: 0.2, turn: 0.12, size: 1 },
  { x: 4.5, z: -7, tilt: -0.2, turn: -0.12, size: 1 },
];
const PORTHOLE = { x: 6.6, y: 2.75, radius: 1.15 };
const SIDE_PORTHOLES = [{ z: -3.1, radius: 0.78, left: true }, { z: -15.2, radius: 0.78 }, { z: -19.5, radius: 0.78 }];
const portholesOn = (side) => SIDE_PORTHOLES.filter((hole) => side < 0 || !hole.left);
const DORMER = { y: PET_HOUSE.height + 2.3, z: -0.1, radius: 1.05, depth: 5.8 };
const TAIL = { from: [8.6, 8.2, -19.8], bend: [[10.9, 8.9, -20.3], [12.4, 10.4, -20.5], [12.3, 12.3, -20.5], [11.2, 13.7, -20.4], [11.3, 15.2, -20.3]], steps: 56, tip: 0.7, thin: 0.4, plump: 1, widest: 0.62 };
const LAMPS = [{ x: -2.5, z: 4.4 }, { x: 2.5, z: 4.1 }];
const TRAIL = { from: 2.2, to: 29.2, stride: 1.25, side: 0.42, x: 0.25 };
const TAU = Math.PI * 2;

const stone = (w, h, d) => new RoundedBoxGeometry(w, h, d, 1, 0.06);

const roofY = (x, z) => {
  const t = Math.max(0, Math.min((ROOF.hx - Math.abs(x)) / (ROOF.hx - ROOF.ridge), 1 - Math.abs(z - ROOF.cz) / ROOF.hz));
  return ROOF.eaveY + ROOF.height * t ** ROOF.curve;
};

const shingles = () =>
  canvasTexture(256, (ctx, size) => {
    const tones = ['#7fb082', '#74a578', '#8bbb8a', '#6d9d73'];
    const rows = 4;
    const step = size / rows;
    const rand = makeRandom(77);
    ctx.fillStyle = '#5d8a66';
    ctx.fillRect(0, 0, size, size);
    for (let row = -1; row <= rows; row++) {
      for (let col = -1; col <= rows; col++) {
        const x = (col + (row % 2 ? 0.5 : 0)) * step;
        const y = row * step;
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.beginPath();
        ctx.moveTo(x + 2, y);
        ctx.lineTo(x + step - 2, y);
        ctx.lineTo(x + step - 2, y + step * 0.55);
        ctx.arc(x + step / 2, y + step * 0.55, step / 2 - 2, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,230,0.12)';
        ctx.fillRect(x + step * 0.28, y + 4, step * 0.1, step * 0.6);
      }
    }
  });

function panel(half, { door = false, holes = [] } = {}) {
  const { height, doorHalf, doorHeight } = PET_HOUSE;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  if (door) {
    shape.lineTo(-doorHalf, 0);
    shape.lineTo(-doorHalf, doorHeight - doorHalf);
    shape.absarc(0, doorHeight - doorHalf, doorHalf, Math.PI, 0, true);
    shape.lineTo(doorHalf, 0);
  }
  shape.lineTo(half, 0);
  shape.lineTo(half, height);
  shape.lineTo(-half, height);
  shape.closePath();
  for (const { x, y, radius } of holes) {
    const hole = new THREE.Path();
    hole.absarc(x, y, radius, 0, TAU, true);
    shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false, curveSegments: 20 });
}

function cornerWall(outer, inner, height) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, Math.PI / 2, false);
  shape.absarc(0, 0, inner, Math.PI / 2, 0, true);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 10 });
  return geometry.rotateX(-Math.PI / 2);
}

const corners = () => {
  const { half, depth } = PET_HOUSE;
  const x = half - OUTER - ROUND;
  return [
    { name: cornerOf(1, 'back'), p: [x, 0, -depth + OUTER + ROUND], r: [0, 0, 0] },
    { name: cornerOf(-1, 'back'), p: [-x, 0, -depth + OUTER + ROUND], r: [0, Math.PI / 2, 0] },
    { name: cornerOf(-1, 'front'), p: [-x, 0, -OUTER - ROUND], r: [0, Math.PI, 0] },
    { name: cornerOf(1, 'front'), p: [x, 0, -OUTER - ROUND], r: [0, -Math.PI / 2, 0] },
  ];
};

function walls(plasterOf) {
  const { half, depth, height } = PET_HOUSE;
  const across = half - OUTER - ROUND;
  const along = depth / 2 - OUTER - ROUND;
  const fronts = [-1, 1].map((side) => ({ x: side * PORTHOLE.x, y: PORTHOLE.y, radius: PORTHOLE.radius }));
  plasterOf('front').add(panel(across, { door: true, holes: fronts }), CREAM, { p: [0, 0, -INNER] });
  plasterOf('back').add(panel(across), CREAM, { p: [0, 0, -depth + OUTER] });
  for (const side of [-1, 1]) {
    const holes = portholesOn(side).map(({ z, radius }) => ({ x: -side * (z + depth / 2), y: PORTHOLE.y, radius }));
    plasterOf(sideOf(side)).add(panel(along, { holes }), CREAM, { p: [side * (half - INNER), 0, -depth / 2], r: [0, (side * Math.PI) / 2, 0] });
  }
  for (const spot of corners()) plasterOf(spot.name).add(cornerWall(ROUND, ROUND - THICK, height), CREAM, spot);
}

function plinth(bodyOf) {
  const { half, depth, doorHalf } = PET_HOUSE;
  const rand = makeRandom(91);
  const course = (from, to, place) => {
    let at = from;
    while (at < to - 0.05) {
      const long = Math.min(to - at, 0.5 + rand() * 0.45);
      const tall = 0.42 + rand() * 0.2;
      place(at + long / 2, long - 0.03, tall, STONES[Math.floor(rand() * STONES.length)]);
      at += long;
    }
  };
  const reach = half - OUTER - ROUND;
  for (const [from, to] of [[-reach, -doorHalf - 0.3], [doorHalf + 0.3, reach]]) course(from, to, (x, long, tall, hex) => bodyOf('front').add(stone(long, tall, 0.24), hex, { p: [x, tall / 2, -OUTER + 0.04] }));
  course(-reach, reach, (x, long, tall, hex) => bodyOf('back').add(stone(long, tall, 0.24), hex, { p: [x, tall / 2, -depth + OUTER - 0.04] }));
  for (const side of [-1, 1]) course(-depth + OUTER + ROUND, -OUTER - ROUND, (z, long, tall, hex) => bodyOf(sideOf(side)).add(stone(0.24, tall, long), hex, { p: [side * (half - OUTER + 0.04), tall / 2, z] }));
  for (const { name, p, r } of corners()) {
    for (let i = 0; i < 4; i++) {
      const a = r[1] + ((i + 0.5) / 4) * (Math.PI / 2);
      const tall = 0.42 + rand() * 0.2;
      bodyOf(name).add(stone(0.24, tall, 0.64), STONES[i % 3], { p: [p[0] + Math.cos(a) * (ROUND + 0.04), tall / 2, p[2] - Math.sin(a) * (ROUND + 0.04)], r: [0, a, 0] });
    }
  }
}

function earShape(size) {
  const shape = new THREE.Shape();
  shape.moveTo(-1.35 * size, 0);
  shape.bezierCurveTo(-1.45 * size, 1.1 * size, -0.95 * size, 2.3 * size, -0.12 * size, 3.05 * size);
  shape.quadraticCurveTo(0, 3.14 * size, 0.12 * size, 3.05 * size);
  shape.bezierCurveTo(0.95 * size, 2.3 * size, 1.45 * size, 1.1 * size, 1.35 * size, 0);
  shape.closePath();
  return shape;
}

const ear = (size, depth, bevel) => new THREE.ExtrudeGeometry(earShape(size), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: size > 0.5 ? 3 : 1, curveSegments: size > 0.5 ? 10 : 4 });

function earPair(b, spots, { scale, outer, inner, sink = 0 }) {
  for (const { x, y, z, tilt, turn, size } of spots) {
    b.group([x, y - sink, z], [-0.1, turn, tilt], () => {
      b.add(ear(size * scale, 0.34 * scale, 0.16 * scale), outer, { p: [0, 0, -0.34 * scale] });
      b.add(ear(size * scale * 0.68, 0.08 * scale, 0.05 * scale), inner, { p: [0, 0.3 * scale, 0.13 * scale] });
    });
  }
}

export function pawPrint(b, hex, { depth = 0.1, fine = true } = {}) {
  const pad = () => (fine ? shapes.sphere(1, 16, 10) : shapes.sphere(1, 9, 6));
  b.add(pad(), hex, { p: [0, -0.16, 0], s: [0.42, 0.33, depth] });
  for (const side of [-1, 1]) b.add(pad(), hex, { p: [side * 0.22, -0.3, 0], s: [0.2, 0.17, depth] });
  for (const [x, y, lean, size] of [[-0.5, 0.1, 0.45, 0.14], [-0.19, 0.37, 0.14, 0.155], [0.19, 0.37, -0.14, 0.155], [0.5, 0.1, -0.45, 0.14]]) b.add(pad(), hex, { p: [x, y, 0], s: [size, size * 1.35, depth], r: [0, 0, lean] });
}

function roofTrim(b, glow) {
  const edge = [];
  const reachX = ROOF.hx - 0.03;
  const reachZ = ROOF.hz - 0.03;
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) edge.push([x * reachX, ROOF.cz + z * reachZ]);
  edge.forEach(([x0, z0], i) => {
    const [x1, z1] = edge[(i + 1) % 4];
    const length = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.round(length / 0.62);
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const near = Math.max(0, 1 - (Math.min(t, 1 - t) * length) / ROOF.falloff);
      b.add(shapes.sphere(0.3, 9, 6), k % 2 ? CREAM : shade(CREAM, 0.93), { p: [x0 + (x1 - x0) * t, ROOF.eaveY - 0.26 + ROOF.lift * near ** 2, z0 + (z1 - z0) * t], s: i % 2 ? [0.3, 0.75, 1.06] : [1.06, 0.75, 0.3] });
    }
  });
  const crest = Array.from({ length: 9 }, (_, i) => {
    const x = -ROOF.ridge - 0.35 + ((ROOF.ridge + 0.35) * 2 * i) / 8;
    return new THREE.Vector3(x, ROOF.eaveY + ROOF.height + 0.02 + 0.08 * (Math.abs(x) / ROOF.ridge) ** 2, ROOF.cz);
  });
  b.add(shapes.tube(crest, 0.24, 24), CREAM);
  tail(b);
  earPair(b, EARS.map((spot) => ({ ...spot, y: roofY(spot.x, spot.z) })), { scale: 1, outer: SAGE, inner: BLUSH, sink: 0.55 });

  const { y, z, radius, depth } = DORMER;
  b.add(shapes.cylinder(radius + 0.24, radius + 0.24, depth, 32), SAGE, { p: [0, y, z - depth / 2], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.torus(radius + 0.06, 0.15, 36), OAK, { p: [0, y, z] });
  const hood = Array.from({ length: 17 }, (_, i) => {
    const a = Math.PI * (1.12 - (1.24 * i) / 16);
    return new THREE.Vector3(Math.cos(a) * (radius + 0.42), y + Math.sin(a) * (radius + 0.36), z - 0.1);
  });
  b.add(shapes.tube(hood, 0.24, 36), SAGE);
  glow.add(shapes.cylinder(radius, radius, 0.06, 32), GLASS, { p: [0, y, z + 0.02], r: [Math.PI / 2, 0, 0] });
  b.group([0, y + 0.02, z + 0.08], [0, 0, 0], () => pawPrint(b, OAK_DARK, { depth: 0.08 }), 1.25);
}

function tail(b) {
  const { from, bend, steps, tip, thin, plump, widest } = TAIL;
  const path = new THREE.CatmullRomCurve3([from, ...bend].map((p) => new THREE.Vector3(...p)));
  const frames = path.computeFrenetFrames(steps, false);
  const sides = 18;
  const swell = (k) => k * k * (3 - 2 * k);
  const girth = (k) => (k < widest ? thin + (plump - thin) * swell(k / widest) : plump * (1 - ((k - widest) / (1 - widest)) ** 1.7) ** 0.85);
  const positions = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const center = path.getPointAt(i / steps);
    const r = Math.max(0.01, girth(i / steps));
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * TAU;
      const p = center.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
      positions.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < steps; i++) for (let s = 0; s < sides; s++) {
    const k = i * (sides + 1) + s;
    index.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2);
  }
  const split = Math.round(steps * tip);
  for (const [a, z, hex] of [[0, split, SAGE], [split, steps, CREAM]]) b.add(indexedGeometry(positions, new Array((positions.length / 3) * 2).fill(0), index.slice(a * sides * 6, z * sides * 6)), hex);
}

function inBoth(batches, p, r, fn) {
  const [first, ...rest] = batches;
  first.group(p, r, () => (rest.length ? inBoth(rest, p, r, fn) : fn()));
}

function vine(b, rand, points, { leaves, bloom }) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  b.add(new THREE.TubeGeometry(path, 40, 0.045, 6), OAK_DARK);
  for (let i = 0; i < leaves; i++) {
    const p = path.getPointAt(rand());
    const size = 0.13 + rand() * 0.13;
    const spot = [p.x + (rand() - 0.5) * 0.5, p.y + (rand() - 0.5) * 0.45, p.z + rand() * 0.12];
    b.add(shapes.sphere(size, 7, 5), LEAVES[i % LEAVES.length], { p: spot, s: [1.2, 0.95, 0.6], r: [0, 0, rand() * 3] });
    if (rand() < bloom) b.add(shapes.sphere(0.07 + rand() * 0.04, 5, 4), rand() < 0.75 ? BLOOMS[0] : BLOOMS[1], { p: [spot[0], spot[1], spot[2] + size * 0.6], s: [1, 1, 0.7] });
  }
}

function vines(b, rand) {
  const face = -OUTER + 0.08;
  vine(b, rand, [[10.1, 0.1, face], [10.3, 1.6, face], [9.8, 3, face], [9.6, 4.6, face], [9.2, 5.9, face], [7.6, 6.3, face], [5.6, 6.1, face]], { leaves: 78, bloom: 0.5 });
  vine(b, rand, [[-2.5, 0.1, 0.1], [-2.35, 1.4, 0.14], [-2.1, 2.7, 0.14], [-1.3, 3.65, 0.14], [-0.5, 3.98, 0.14]], { leaves: 46, bloom: 0.45 });
}

function porthole(b, glow, { radius }) {
  glow.add(shapes.cylinder(radius, radius, 0.05, 30), GLASS, { p: [0, 0, -0.28], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.torus(radius + 0.04, 0.13, 36), OAK, { p: [0, 0, 0.03] });
  for (const turn of [0, Math.PI / 2]) b.add(shapes.rounded(radius * 2, 0.07, 0.07, 0.02), OAK, { p: [0, 0, -0.2], r: [0, 0, turn] });
  b.add(shapes.torus(radius + 0.02, 0.1, 30), OAK, { p: [0, 0, -THICK - 0.03] });
  earPair(b, [-1, 1].map((side) => ({ x: side * radius * 0.68, y: radius * 0.82, z: 0.02, tilt: -side * 0.42, turn: 0, size: 1 })), { scale: 0.2 * radius, outer: OAK, inner: BLUSH });
}

function blossoms(b, rand, { x, z, w, d, y = 0, count = 16, plump = 1 }) {
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU;
    const reach = Math.sqrt(rand());
    const size = (0.16 + rand() * 0.16) * plump;
    const spot = [x + Math.cos(a) * reach * w, y + size * 0.55, z + Math.sin(a) * reach * d];
    b.add(shapes.sphere(size, 7, 5), LEAVES[i % LEAVES.length], { p: spot, s: [1.15, 0.9, 1.05], r: [0, rand() * 3, 0] });
    if (rand() < 0.7) b.add(shapes.sphere(0.065 + rand() * 0.035, 5, 4), BLOOMS[Math.floor(rand() * BLOOMS.length)], { p: [spot[0] + (rand() - 0.5) * 0.16, spot[1] + size * 0.8, spot[2] + rand() * 0.14], s: [1, 0.8, 1] });
  }
}

function windows(bodyOf, glassOf, rand) {
  const b = bodyOf('front');
  const glow = glassOf('front');
  for (const side of [-1, 1]) {
    inBoth([b, glow], [side * PORTHOLE.x, PORTHOLE.y, -OUTER], [0, 0, 0], () => {
      porthole(b, glow, PORTHOLE);
      b.add(shapes.rounded(2.1, 0.3, 0.42, 0.1), OAK, { p: [0, -PORTHOLE.radius - 0.28, 0.26] });
      blossoms(b, rand, { x: 0, z: 0.3, w: 0.92, d: 0.14, y: -PORTHOLE.radius - 0.16, count: 15, plump: 0.8 });
    });
    const pair = [bodyOf(sideOf(side)), glassOf(sideOf(side))];
    for (const { z, radius } of portholesOn(side)) inBoth(pair, [side * (PET_HOUSE.half - OUTER), PORTHOLE.y, z], [0, (side * Math.PI) / 2, 0], () => porthole(...pair, { radius }));
  }
}

function doorway(b) {
  const { doorHalf, doorHeight } = PET_HOUSE;
  const spring = doorHeight - doorHalf;
  const arch = [new THREE.Vector3(-doorHalf - 0.08, 0, 0), new THREE.Vector3(-doorHalf - 0.08, spring * 0.5, 0)];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (1 - i / 14);
    arch.push(new THREE.Vector3(Math.cos(a) * (doorHalf + 0.08), spring + Math.sin(a) * (doorHalf + 0.08), 0));
  }
  arch.push(new THREE.Vector3(doorHalf + 0.08, spring * 0.5, 0), new THREE.Vector3(doorHalf + 0.08, 0, 0));
  b.add(shapes.tube(arch.map((p) => p.clone().setZ(-OUTER + 0.06)), 0.24, 60), OAK);
  b.add(shapes.tube(arch.map((p) => p.clone().setZ(-INNER - 0.02)), 0.16, 60), OAK);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0.08);
    leaf.lineTo(doorHalf - 0.06, 0.08);
    leaf.lineTo(doorHalf - 0.06, doorHeight - 0.1);
    leaf.absarc(doorHalf, spring, doorHalf - 0.06, Math.PI / 2, Math.PI, false);
    leaf.closePath();
    b.group([side * (doorHalf + 0.22), 0, 0], [0, side > 0 ? 0.32 - Math.PI : -0.32, 0], () => {
      b.add(new THREE.ExtrudeGeometry(leaf, { depth: 0.09, bevelEnabled: false, curveSegments: 12 }), SAGE, { p: [0.06 - doorHalf, 0, -0.05] });
    });
  }
}

function lampPosts(b, glow) {
  for (const { x, z } of LAMPS) {
    b.add(shapes.cylinder(0.16, 0.22, 0.16, 12), STONES[1], { p: [x, 0.08, z] });
    b.limb([x, 0.1, z], [x, 2.05, z], 0.06, OAK_DARK, { capsule: false, radiusEnd: 0.045 });
    glow.add(shapes.sphere(0.25, 18, 14), GLASS, { p: [x, 2.28, z], s: [1.08, 0.94, 1] });
    earPair(b, [-1, 1].map((side) => ({ x: x + side * 0.15, y: 2.43, z, tilt: -side * 0.36, turn: 0, size: 1 })), { scale: 0.085, outer: OAK_DARK, inner: BLUSH });
    b.add(shapes.cylinder(0.11, 0.08, 0.07, 12), OAK_DARK, { p: [x, 2.05, z] });
  }
}

function topiary(b, { x, z, height }) {
  b.add(shapes.lathe([[0, 0], [0.27, 0], [0.36, 0.34], [0.4, 0.42], [0.33, 0.45], [0.28, 0.38], [0, 0.38]], 20), BLUSH, { p: [x, 0, z] });
  b.limb([x, 0.3, z], [x, height, z], 0.05, OAK_DARK, { capsule: false });
  const rand = makeRandom(Math.round(x * 50));
  b.add(shapes.sphere(0.46, 18, 14), LEAVES[0], { p: [x, height + 0.25, z] });
  for (let i = 0; i < 34; i++) {
    const y = 1 - (i / 33) * 2;
    const a = i * 2.4;
    const r = Math.sqrt(1 - y * y);
    b.add(shapes.sphere(0.13 + rand() * 0.04, 6, 4), LEAVES[i % 3], { p: [x + Math.cos(a) * r * 0.42, height + 0.25 + y * 0.42, z + Math.sin(a) * r * 0.42] });
  }
  for (const side of [-1, 1]) b.add(shapes.cone(0.17, 0.42, 10), LEAVES[1], { p: [x + side * 0.27, height + 0.77, z], r: [0, 0, -side * 0.32], s: [1, 1, 0.6] });
}

function garden(b, rand) {
  for (const [x, z, w, d, count] of [[-6.2, 1.25, 1.25, 0.42, 30], [6.4, 1.2, 1.4, 0.42, 32], [-11.2, 0.7, 0.7, 0.5, 12], [11.3, 0.5, 0.6, 0.5, 11], [-3.3, 3.1, 0.55, 0.35, 8], [3.5, 3.4, 0.6, 0.35, 9]]) {
    b.add(shapes.cylinder(1, 1, 0.08, 24), 0x7a5a3e, { p: [x, 0.03, z], s: [w + 0.16, 1, d + 0.16] });
    blossoms(b, rand, { x, z, w, d, count, plump: 1.1 });
  }
  topiary(b, { x: -3.3, z: 1.9, height: 1.05 });
  topiary(b, { x: 3.4, z: 2.2, height: 0.9 });
}

const doorstep = (b) => b.add(shapes.rounded(PET_HOUSE.doorHalf * 2 + 1, 0.1, 1.3, 0.04), STONES[2], { p: [0, 0.02, 0.35] });

function pawTrail(b) {
  const { from, to, stride, side, x } = TRAIL;
  let left = true;
  for (let z = from; z < to; z += stride, left = !left) {
    const off = x + (left ? -side : side) + Math.sin(z * 0.33) * 0.12;
    const hex = STONES[Math.floor(z * 7) % 3];
    const pad = (dx, dz, rx, rz) => b.add(shapes.cylinder(1, 1.05, 0.05, 10), hex, { p: [off + dx, 0.022, z + dz], s: [rx, 1, rz] });
    pad(0, 0.1, 0.27, 0.22);
    for (const [dx, dz] of [[-0.27, -0.13], [-0.1, -0.27], [0.1, -0.27], [0.27, -0.13]]) pad(dx, dz, 0.08, 0.1);
  }
}

export function createPetHouseShell(name) {
  const glass = toonMaterial({ vertexColors: true, emissive: 0xffb45c, emissiveIntensity: 0.12 });
  const parts = createParts({
    body: (batch) => batch.mesh(),
    plaster: (batch) => batch.mesh(plasterMaterial()),
    glass: (batch) => batch.mesh(glass, { shadow: false }),
    path: (batch) => batch.mesh(undefined, { shadow: false }),
  });
  const bodyOf = (part) => parts.batch(part);
  const glassOf = (part) => parts.batch(part, 'glass');
  const rand = makeRandom(1207);
  walls((part) => parts.batch(part, 'plaster'));
  plinth(bodyOf);
  roofTrim(bodyOf('roof'), glassOf('roof'));
  windows(bodyOf, glassOf, rand);
  doorway(bodyOf('front'));
  lampPosts(bodyOf('front-yard'), glassOf('front-yard'));
  garden(bodyOf('front-yard'), rand);
  vines(bodyOf('front-yard'), rand);
  doorstep(parts.batch('sill', 'path'));
  pawTrail(parts.batch('ground', 'path'));

  const [tiles, under] = tileRoofMeshes(ROOF);
  tiles.material = toonMaterial({ muted: true, map: shingles(), shadowSide: THREE.DoubleSide });
  tiles.name = 'petRoof';
  under.name = 'petRoofUnder';
  const ceiling = new THREE.ShapeGeometry(roundedRectShape(-PET_HOUSE.half + 0.6, -PET_HOUSE.depth + 0.6, PET_HOUSE.half - 0.6, -0.6, ROUND), 8).rotateX(Math.PI / 2);
  const lid = new THREE.Mesh(ceiling, toonMaterial({ muted: true, color: 0xfbf3df }));
  lid.position.set(0, LID_Y, -PET_HOUSE.depth);

  const sign = plaqueBoard([name.toUpperCase()], { bg: 0x6a4429, fg: '#fff3d6', border: 0xf8ecd2 });
  sign.mesh.scale.setScalar(1.6);
  sign.mesh.position.set(0, 4.95, 0.02);

  parts.attach('roof', tiles, under);
  parts.attach('top', lid);
  parts.attach('front-yard', sign.mesh);
  parts.build();
  return {
    parts,
    group: parts.group,
    outer: () => parts.meshesOf(['roof', 'front-yard', 'ground']),
    lamps: LAMPS.map(({ x, z }) => new THREE.Vector3(x, 2.28, z)),
    setNight(k) {
      glass.emissiveIntensity = 0.12 + k * 0.85;
    },
  };
}
