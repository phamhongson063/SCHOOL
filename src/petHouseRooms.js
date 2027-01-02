import * as THREE from 'three';
import { cornerOf, createParts, sideOf } from './petHouseParts.js';
import { ALTAR, BEDS, BOWLS, CHASE, CUSHIONS, FOUNTAIN, PERCH, PET_HOUSE, PLANTERS, POOL, SACKS, SINK, SWING, TOWER, TOYS } from './petHousePlan.js';
import { pawPrint } from './petHouseShell.js';
import { buildPetShop } from './petShopStand.js';
import { makeRandom } from './random.js';
import { roundedRectShape } from './scenery.js';
import { canvasTexture, indexedGeometry, shade, shapes, toonMaterial } from './toon.js';

const OAK = 0xa9784c;
const OAK_DARK = 0x6a4429;
const CREAM = 0xfaf1dc;
const SAGE = 0x86b583;
const BLUSH = 0xf2b5a0;
const HONEY = 0xf0c46c;
const SKY = 0x8fb8d4;
const DUSK = 0x6f7fb0;
const PLUM = 0x8a78b8;
const ROPE = 0xd9bd8a;
const STONE = 0xc9c0b2;
const STONE_DARK = 0xa49a8c;
const LEAVES = [0x5f9f4c, 0x77b457, 0x4c8a45];
const BALLS = [0xf28a7a, 0xf5cf6a, 0x8cc5e0, 0x9fd08c, 0xf3b0cc];
const CUSHION_COLORS = { honey: HONEY, blush: BLUSH, sage: SAGE, sky: SKY };
const TAU = Math.PI * 2;
const WALL_X = PET_HOUSE.half - 0.75;
const RUN = PET_HOUSE.half - 2;
const BACK_Z = 0.75 - PET_HOUSE.depth;
const MIDDLE_Z = -PET_HOUSE.depth / 2;
const flat = [-Math.PI / 2, 0, 0];

const planks = () =>
  canvasTexture(
    256,
    (ctx, size) => {
      const rand = makeRandom(415);
      const tones = ['#c79a68', '#bf9060', '#d0a473', '#b98a5b', '#c99e6e'];
      const rows = 8;
      const tall = size / rows;
      for (let row = 0; row < rows; row++) {
        const shift = rand() * size;
        for (let k = 0; k < 2; k++) {
          ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
          ctx.fillRect(((shift + (k * size) / 2) % size) - size, row * tall, size / 2, tall);
          ctx.fillRect((shift + (k * size) / 2) % size, row * tall, size / 2, tall);
          ctx.fillStyle = 'rgba(90,55,30,0.55)';
          ctx.fillRect((shift + (k * size) / 2) % size, row * tall, 2, tall);
        }
        ctx.fillStyle = 'rgba(90,55,30,0.45)';
        ctx.fillRect(0, row * tall, size, 2);
      }
    },
    [0.34, 0.34],
  );

function blob(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, -z, 0)), true);
  return new THREE.Shape(curve.getPoints(60).map(({ x, y }) => new THREE.Vector2(x, y)));
}

function rug(b, points, hex, edge, y) {
  const middle = points.reduce(([a, c], [x, z]) => [a + x / points.length, c + z / points.length], [0, 0]);
  const inset = points.map(([x, z]) => [middle[0] + (x - middle[0]) * 0.92, middle[1] + (z - middle[1]) * 0.92]);
  b.add(new THREE.ExtrudeGeometry(blob(points), { depth: 0.018, bevelEnabled: false }), edge, { p: [0, y, 0], r: flat });
  b.add(new THREE.ShapeGeometry(blob(inset), 4), hex, { p: [0, y + 0.021, 0], r: flat });
}

function rugs(b) {
  rug(b, [[-10.9, -14.6], [-7.6, -14.2], [-4.2, -15], [-3.2, -17.6], [-3.5, -21.2], [-7, -21.9], [-10.9, -21.8]], 0x9fb3d6, 0x7d92bc, 0.008);
  rug(b, [[10.9, -14.8], [7.8, -14.5], [4, -14.8], [3.1, -17.2], [3.2, -21.1], [6.8, -21.9], [10.9, -21.8]], 0xbfe0b4, 0x93c08b, 0.008);
  rug(b, [[10.9, -1.3], [8.4, -1.2], [6.3, -2], [5.4, -4.95], [6.3, -7.7], [8.4, -8.6], [10.9, -8.5]], 0xa9d8d0, 0x7cb8b0, 0.008);
  for (const [x, z, r, hex] of [[4.6, -19, 0.34, 0xf5cf6a], [7.7, -15.3, 0.42, 0xf3b0a0], [4.1, -15.6, 0.25, 0xf7f0dc], [8.3, -18.8, 0.3, 0xf7f0dc]]) b.add(shapes.cylinder(r, r, 0.006, 24), hex, { p: [x, 0.031, z] });
  const rand = makeRandom(58);
  for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 7; iz++) b.add(shapes.box(0.69, 0.03, 0.69), shade((ix + iz) % 2 ? 0xf6e7c8 : 0xe9a98c, 0.96 + rand() * 0.07), { p: [5.9 + ix * 0.72, 0.012, -12.9 + iz * 0.72] });
  b.add(shapes.rounded(2.4, 0.024, 1.1, 0.01), 0xb5584a, { p: [0, 0.014, -1.75] });
  b.add(shapes.rounded(2.2, 0.026, 0.9, 0.01), 0xd98a72, { p: [0, 0.016, -1.75] });
}

function wainscot(bodyOf) {
  const slat = 0.42;
  const tall = 1.15;
  const piece = (part, x, z, turn, i) => {
    bodyOf(part).add(shapes.box(slat - 0.02, tall, 0.06), i % 3 ? 0xdcc8a4 : 0xd3bd96, { p: [x, tall / 2, z], r: [0, turn, 0] });
  };
  let i = 0;
  for (let x = -RUN; x <= RUN + 0.01; x += slat) piece('back', x, BACK_Z + 0.02, 0, i++);
  for (let x = 2.35; x <= RUN; x += slat) for (const side of [-1, 1]) piece('front', side * x, -0.77, 0, i++);
  for (let z = BACK_Z + 1.25; z <= -1.95; z += slat) for (const side of [-1, 1]) piece(sideOf(side), side * (WALL_X - 0.02), z, Math.PI / 2, i++);
  for (const [x, z] of [[-RUN - 0.2, BACK_Z + 1.05], [RUN + 0.2, BACK_Z + 1.05], [-RUN - 0.2, -1.8], [RUN + 0.2, -1.8]]) {
    for (let k = 0; k < 4; k++) {
      const a = Math.atan2(z < -7 ? -1 : 1, Math.sign(x)) + (k - 1.5) * 0.393;
      piece(cornerOf(x, z < -7 ? 'back' : 'front'), x + Math.cos(a) * 1.03, z + Math.sin(a) * 1.03, Math.PI / 2 - a, i++);
    }
  }
  bodyOf('back').add(shapes.rounded(RUN * 2 + 0.6, 0.09, 0.14, 0.03), OAK, { p: [0, tall + 0.03, BACK_Z + 0.05] });
  for (const side of [-1, 1]) {
    bodyOf(sideOf(side)).add(shapes.rounded(0.14, 0.09, PET_HOUSE.depth - 3.5, 0.03), OAK, { p: [side * (WALL_X - 0.05), tall + 0.03, MIDDLE_Z] });
    bodyOf('front').add(shapes.rounded(RUN - 2, 0.09, 0.14, 0.03), OAK, { p: [side * (RUN / 2 + 1.2), tall + 0.03, -0.8] });
  }
}

function beams(b, glow) {
  const y = PET_HOUSE.height - 0.2;
  for (const z of [-4.6, -11.5, -18.4]) b.add(shapes.rounded(PET_HOUSE.half * 2 - 1.6, 0.26, 0.3, 0.06), OAK, { p: [0, y, z] });
  for (const x of [-3.1, 3.1]) b.add(shapes.rounded(0.24, 0.2, PET_HOUSE.depth - 1.6, 0.05), OAK_DARK, { p: [x, y + 0.08, MIDDLE_Z] });
  const rand = makeRandom(22);
  for (const [x0, z0, x1, z1, sag] of [[-11, -9.7, -3.1, -11.5, 0.6], [-3.1, -11.5, 0, -18.4, 0.5], [0, -18.4, 3.1, -11.5, 0.5], [3.1, -11.5, 11, -9.7, 0.6], [-3.1, -11.5, -10.9, -21, 0.8], [3.1, -11.5, 10.9, -21, 0.8]]) {
    const points = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(x0 + ((x1 - x0) * i) / 12, y - 0.18 - Math.sin((Math.PI * i) / 12) * sag, z0 + ((z1 - z0) * i) / 12));
    b.add(shapes.tube(points, 0.014, 24), OAK_DARK);
    for (let i = 1; i < 12; i += 1) glow.add(shapes.sphere(0.055 + rand() * 0.02, 6, 5), i % 3 ? 0xffe3a0 : 0xffd0b0, { p: [points[i].x, points[i].y - 0.07, points[i].z] });
  }
  for (const [x, z, drop, r] of [[-6.8, -4.6, 1.9, 0.42], [7, -11.5, 1.8, 0.48], [6.8, -18.4, 1.7, 0.42], [-6.8, -18.4, 1.5, 0.42], [3.4, -4.6, 1.4, 0.36]]) {
    b.limb([x, y, z], [x, y - drop, z], 0.015, OAK_DARK, { capsule: false, seg: 5 });
    glow.add(shapes.lathe([[0.02, r * 1.1], [r * 0.5, r * 0.98], [r * 0.95, r * 0.5], [r, 0], [r * 0.85, -r * 0.34], [r * 0.5, -r * 0.5], [0, -r * 0.54]], 20), 0xffedc4, { p: [x, y - drop - r, z] });
    b.add(shapes.torus(r * 0.98, 0.025, 24), OAK, { p: [x, y - drop - r, z], r: [Math.PI / 2, 0, 0] });
  }
}

function emblem(b, x, z, turn, hex, draw) {
  b.group([x, 3.15, z], [0, turn, 0], () => {
    b.add(shapes.cylinder(0.52, 0.52, 0.08, 30), OAK, { r: [Math.PI / 2, 0, 0] });
    b.add(shapes.cylinder(0.44, 0.44, 0.1, 30), hex, { p: [0, 0, 0.01], r: [Math.PI / 2, 0, 0] });
    b.group([0, 0, 0.08], [0, 0, 0], draw);
  });
}

function emblems(left, right) {
  const b = right;
  emblem(b, WALL_X - 0.08, -12.9, -Math.PI / 2, 0xe08a6c, () => {
    b.add(shapes.capsule(0.055, 0.28), CREAM, { r: [0, 0, 1.05] });
    for (const end of [-1, 1]) for (const side of [-1, 1]) b.add(shapes.sphere(0.085, 10, 8), CREAM, { p: [end * 0.19 - side * 0.035, end * -0.1 - side * 0.065, 0], s: [1, 1, 0.6] });
  });
  const moon = new THREE.Shape();
  moon.absarc(0, 0, 0.27, 0.9, TAU - 0.9, false);
  moon.absarc(0.16, 0, 0.215, TAU - 1.35, 1.35, true);
  emblem(left, -WALL_X + 0.08, -17.3, Math.PI / 2, DUSK, () => left.add(new THREE.ExtrudeGeometry(moon, { depth: 0.04, bevelEnabled: false, curveSegments: 20 }), 0xffe9a8, { p: [0.02, 0, -0.03] }));
  emblem(b, WALL_X - 0.08, -17.3, -Math.PI / 2, 0x77b06e, () => {
    b.add(shapes.sphere(0.25, 18, 14), 0xf5cf6a, { s: [1, 1, 0.3] });
    b.add(shapes.torus(0.25, 0.03, 20, Math.PI), 0xf28a7a, { p: [0, -0.12, 0.05] });
  });
}

function kitchen(b, wall) {
  const x = SINK.x + 0.05;
  const along = (z) => z + SINK.z + 5.6;
  b.add(shapes.rounded(0.85, 0.86, 3.3, 0.07), 0xf3ddbd, { p: [x, 0.43, SINK.z] });
  b.add(shapes.rounded(0.98, 0.09, 3.45, 0.04), OAK, { p: [x - 0.02, 0.91, SINK.z] });
  for (const z of [-6.65, -5.6, -4.55].map(along)) {
    b.add(shapes.rounded(0.05, 0.56, 0.88, 0.02), SAGE, { p: [x - 0.44, 0.44, z] });
    b.add(shapes.sphere(0.04, 8, 6), OAK_DARK, { p: [x - 0.48, 0.58, z + 0.3] });
  }
  wall.add(shapes.rounded(0.42, 0.07, 3, 0.03), OAK, { p: [x + 0.3, 1.95, along(-5.85)] });
  const jars = [[-7, 0.17, 0xc98a4c], [-6.55, 0.14, 0x9fd08c], [-6.15, 0.19, 0xe8705f], [-5.65, 0.15, 0xf5cf6a], [-5.2, 0.18, 0xb98a52]];
  for (const [z, r, hex] of jars) {
    wall.add(shapes.lathe([[0, 0], [r, 0], [r * 1.08, r * 0.8], [r, r * 2], [r * 0.8, r * 2.3], [0, r * 2.3]], 18), hex, { p: [x + 0.3, 1.985, along(z)] });
    wall.add(shapes.cylinder(r * 0.88, r * 0.88, 0.05, 16), CREAM, { p: [x + 0.3, 2.01 + r * 2.3, along(z)] });
  }
  b.add(shapes.lathe([[0, 0], [0.26, 0], [0.33, 0.15], [0.33, 0.44], [0.3, 0.5], [0.27, 0.44], [0, 0.42]], 22), BLUSH, { p: [x, 0.955, along(-6.6)] });
  for (const [dx, dz, size, hex] of [[0, 0, 0.14, 0xe8553f], [0.14, 0.08, 0.12, 0xf0913f], [-0.12, 0.1, 0.12, 0xe8553f], [0.02, -0.15, 0.13, 0x9fd08c]]) b.add(shapes.sphere(size, 12, 9), hex, { p: [x + dx, 1.48, along(-6.6) + dz] });
  b.group([x - 0.05, 0.99, along(-5.4)], [0, 0.5, 0], () => {
    b.add(shapes.rounded(0.62, 0.05, 0.4, 0.02), OAK_DARK, {});
    b.add(shapes.sphere(0.2, 16, 10), 0x8fb0c4, { p: [-0.03, 0.09, 0], s: [1.2, 0.42, 0.6] });
    b.add(shapes.cone(0.12, 0.2, 4), 0x7899b0, { p: [0.28, 0.09, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 0.3] });
  });
  const sack = (px, pz, size, hex, turn) => b.group([px, 0, pz], [0, turn, 0], () => {
    b.add(shapes.lathe([[0, 0], [0.3, 0.01], [0.38, 0.2], [0.35, 0.5], [0.22, 0.68], [0.27, 0.8], [0.3, 0.84], [0.24, 0.85], [0.17, 0.72], [0, 0.72]], 20), hex, {});
    b.add(shapes.torus(0.225, 0.03, 20), 0xb5584a, { p: [0, 0.68, 0], r: [Math.PI / 2, 0, 0] });
    b.group([0, 0.36, 0.36], [-0.05, 0, 0], () => pawPrint(b, OAK_DARK, { depth: 0.05, fine: false }), 0.3);
  }, size);
  for (const { x: sx, z: sz, size, hex, turn } of SACKS) sack(sx, sz, size, hex, turn);

  for (const [i, { x: bx, z: bz }] of BOWLS.entries()) {
    const hex = [0xe08a6c, 0x7fb3cf, 0xf0c46c][i];
    b.add(shapes.cylinder(0.42, 0.44, 0.03, 26), shade(hex, 1.18), { p: [bx, 0.045, bz] });
    b.add(shapes.lathe([[0, 0.02], [0.27, 0.02], [0.22, 0.16], [0.2, 0.2], [0.17, 0.19], [0.15, 0.13], [0, 0.12]], 24), hex, { p: [bx, 0.05, bz] });
    const rand = makeRandom(300 + i);
    for (let k = 0; k < 12; k++) b.add(shapes.sphere(0.035 + rand() * 0.015, 5, 4), [0xb9803f, 0x9a6632, 0xcf9a55][k % 3], { p: [bx + (rand() - 0.5) * 0.22, 0.2 + rand() * 0.02, bz + (rand() - 0.5) * 0.22] });
  }
  b.add(shapes.lathe([[0, 0], [0.5, 0], [0.55, 0.06], [0.52, 0.24], [0.47, 0.25], [0.44, 0.17], [0.13, 0.16], [0.1, 0.42], [0.27, 0.5], [0.3, 0.56], [0.26, 0.57], [0.22, 0.53], [0, 0.52]], 28), 0xeaf0ee, { p: [FOUNTAIN.x, 0.03, FOUNTAIN.z] });
}

function cushion(b, { x, y, z }, r, hex, squash = 0.34) {
  b.add(shapes.sphere(r, 20, 14), hex, { p: [x, y + r * squash, z], s: [1, squash, 1] });
  b.add(shapes.sphere(r * 0.09, 8, 6), shade(hex, 0.8), { p: [x, y + r * squash * 2 - 0.012, z], s: [1, 0.5, 1] });
}

function napNook(b, glow) {
  const { donut, basket, hammock, tent } = BEDS;
  b.add(shapes.torus(0.43, 0.17, 30), 0xe9b7a6, { p: [donut.x, 0.16, donut.z], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.92] });
  b.add(shapes.cylinder(0.42, 0.42, 0.1, 26), CREAM, { p: [donut.x, 0.09, donut.z] });

  for (let ring = 0; ring < 5; ring++) b.add(shapes.torus(0.42 + ring * 0.018, 0.045, 30), ring % 2 ? 0xc99a5c : 0xb98a4e, { p: [basket.x, 0.07 + ring * 0.075, basket.z], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.cylinder(0.41, 0.4, 0.12, 24), SKY, { p: [basket.x, 0.11, basket.z] });
  const handle = Array.from({ length: 11 }, (_, i) => new THREE.Vector3(basket.x + Math.cos((Math.PI * i) / 10) * 0.48, 0.36 + Math.sin((Math.PI * i) / 10) * 0.5, basket.z - 0.12));
  b.add(shapes.tube(handle, 0.035, 20), 0xb98a4e);

  for (const side of [-1, 1]) {
    const px = hammock.x + side * 1.05;
    for (const dz of [-0.28, 0.28]) b.limb([px + side * 0.1, 0, hammock.z + dz], [px, 1.25, hammock.z], 0.05, OAK, { capsule: false });
    b.add(shapes.sphere(0.085, 10, 8), HONEY, { p: [px, 1.27, hammock.z] });
    for (const dz of [-0.3, 0, 0.3]) b.limb([px, 1.18, hammock.z], [hammock.x + side * 0.66, 0.66, hammock.z + dz], 0.014, ROPE, { capsule: false, seg: 5 });
  }
  for (const [turn, drop, paint] of [[-1, 0, (px) => (Math.floor((px + 2) * 5) % 2 ? 0xa493cf : 0xe6def5)], [1, 0.012, () => PLUM]]) {
    const sling = new THREE.PlaneGeometry(1.36, 0.74, 16, 8).rotateX((turn * Math.PI) / 2);
    const cloth = sling.attributes.position;
    for (let i = 0; i < cloth.count; i++) cloth.setY(i, 0.22 * (cloth.getX(i) / 0.68) ** 2 + 0.1 * (cloth.getZ(i) / 0.37) ** 2 - drop);
    sling.computeVertexNormals();
    b.add(sling, PLUM, { p: [hammock.x, 0.44, hammock.z], paint });
  }

  const peak = [tent.x, 2.1, tent.z - 0.1];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 5 + Math.PI / 2 + (i * TAU) / 5 - 0.3;
    b.limb([tent.x + Math.cos(a) * 0.95, 0, tent.z + Math.sin(a) * 0.95], [peak[0] - Math.cos(a) * 0.1, peak[1] + 0.2, peak[2] - Math.sin(a) * 0.1], 0.03, OAK, { capsule: false });
  }
  const open = 0.62;
  const drapes = (shrink) => {
    const canvas = new THREE.CylinderGeometry(0.06, 1.02, 2, 30, 6, true, 0.45 + open, TAU - open * 2);
    const drape = canvas.attributes.position;
    for (let i = 0; i < drape.count; i++) {
      const low = (1 - drape.getY(i)) / 2;
      const wave = shrink * (1 + 0.045 * low * Math.sin(Math.atan2(drape.getX(i), drape.getZ(i)) * 10));
      drape.setX(i, drape.getX(i) * wave);
      drape.setZ(i, drape.getZ(i) * wave);
    }
    if (shrink < 1) canvas.setIndex(Array.from(canvas.index.array).reverse());
    canvas.computeVertexNormals();
    return canvas;
  };
  b.add(drapes(1), CREAM, { p: [tent.x, 1.02, tent.z], paint: (x, y, z) => (Math.floor(((Math.atan2(x, z) + Math.PI) / TAU) * 14) % 2 ? 0xf7efe0 : 0xf3cdbd) });
  b.add(drapes(0.985), 0xe8d3bd, { p: [tent.x, 1.02, tent.z] });
  cushion(b, { x: tent.x, y: 0.02, z: tent.z }, 0.66, DUSK, 0.17);
  cushion(b, { x: tent.x - 0.42, y: 0.16, z: tent.z - 0.34 }, 0.24, HONEY, 0.5);

  const { x, z } = PERCH;
  b.limb([x, 0, z], [x + 0.05, 1, z + 0.02], 0.2, 0x8a6242, { capsule: false, radiusEnd: 0.15, seg: 12 });
  b.limb([x + 0.05, 0.95, z + 0.02], [x - 0.08, 2.9, z - 0.1], 0.15, 0x8a6242, { capsule: false, radiusEnd: 0.08, seg: 12 });
  b.limb([x, 1.6, z], [x + 0.85, 2.02, z + 0.25], 0.075, 0x8a6242, { radiusEnd: 0.05 });
  b.limb([x, 2.1, z], [x + 0.2, 2.5, z + 0.75], 0.06, 0x8a6242);
  b.add(shapes.cylinder(0.34, 0.3, 0.07, 20), 0xc9a06c, { p: [x + 0.72, 2.05, z + 0.22] });
  const rand = makeRandom(640);
  for (let i = 0; i < 44; i++) {
    const a = rand() * TAU;
    const reach = Math.sqrt(rand()) * 0.95;
    b.add(shapes.sphere(0.2 + rand() * 0.14, 8, 6), LEAVES[i % 3], { p: [x + 0.1 + Math.cos(a) * reach, 3.05 + (1 - reach) * 0.65 + rand() * 0.25, z + 0.15 + Math.sin(a) * reach * 0.8], s: [1.1, 0.82, 1] });
  }
  for (const [dx, dz, drop] of [[0.75, 0.5, 0.5], [-0.35, 0.75, 0.35], [0.45, -0.3, 0.62], [0.1, 0.85, 0.72]]) {
    b.limb([x + dx, 3.1, z + dz], [x + dx, 3.1 - drop, z + dz], 0.008, OAK_DARK, { capsule: false, seg: 4 });
    star(glow, [x + dx, 3 - drop, z + dz], 0.1, 0xffe08a);
  }
  for (const { x: px, z: pz, r, color } of CUSHIONS) cushion(b, { x: px, y: 0.02, z: pz }, r, CUSHION_COLORS[color]);
}

function star(batch, p, size, hex) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 ? size * 0.5 : size;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  batch.add(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), hex, { p });
}

function playroom(b) {
  const rand = makeRandom(902);
  b.add(shapes.torus(POOL.radius - 0.12, 0.2, 36), 0xf3b0a0, { p: [POOL.x, 0.2, POOL.z], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.15] });
  b.add(shapes.cylinder(POOL.radius - 0.16, POOL.radius - 0.16, 0.12, 30), 0xf6d9cc, { p: [POOL.x, 0.07, POOL.z] });
  for (let i = 0; i < 88; i++) {
    const a = i * 2.4;
    const reach = Math.sqrt((i + 0.5) / 88) * (POOL.radius - 0.34);
    b.add(shapes.sphere(0.1, 7, 5), BALLS[Math.floor(rand() * BALLS.length)], { p: [POOL.x + Math.cos(a) * reach, 0.19 + rand() * 0.07, POOL.z + Math.sin(a) * reach] });
  }

  const { x, z, y } = TOWER;
  const poles = [[-0.55, -0.5, 1.68], [0.5, -0.5, 2.65], [0.52, 0.42, 0.95], [-0.5, 0.42, 1.68]];
  b.add(shapes.rounded(1.9, 0.12, 1.7, 0.05), OAK, { p: [x, 0.07, z] });
  for (const [dx, dz, tall] of poles) {
    const coils = Math.round(tall / 0.06);
    const wound = Array.from({ length: coils + 1 }, (_, i) => [i % 2 ? 0.128 : 0.104, (i / coils) * tall]);
    b.add(shapes.lathe(wound, 12), ROPE, { p: [x + dx, 0, z + dz], paint: (px, py, pz) => (Math.hypot(px, pz) > 0.116 ? ROPE : shade(ROPE, 0.78)) });
  }
  const deck = (dx, dz, top, r, hex) => {
    b.add(shapes.cylinder(r, r, 0.1, 26), OAK, { p: [x + dx, top - 0.09, z + dz] });
    b.add(shapes.cylinder(r - 0.03, r - 0.01, 0.06, 26), hex, { p: [x + dx, top - 0.03, z + dz] });
  };
  deck(0, 0, y, 0.72, SAGE);
  deck(0.52, 0.42, 0.95, 0.42, BLUSH);
  deck(0.5, -0.5, 2.65, 0.4, HONEY);
  b.add(shapes.sphere(0.34, 18, 14), BLUSH, { p: [x + 0.5, 2.9, z - 0.5], s: [1, 0.85, 1] });
  for (const side of [-1, 1]) b.add(shapes.cone(0.11, 0.2, 9), BLUSH, { p: [x + 0.5 + side * 0.18, 3.2, z - 0.5], r: [0, 0, -side * 0.3] });
  const slide = new THREE.CatmullRomCurve3([[-0.62, y - 0.04, 0.05], [-0.95, y - 0.12, 0.17], [-1.4, y * 0.5, 0.36], [-1.85, 0.2, 0.54], [-2.2, 0.1, 0.68]].map(([dx, top, dz]) => new THREE.Vector3(x + dx, top, z + dz)));
  const across = new THREE.Vector3(0.37, 0, 0.93);
  const profile = [[-0.3, 0.16], [-0.27, 0.05], [-0.15, 0], [0.15, 0], [0.27, 0.05], [0.3, 0.16]];
  const spine = slide.getSpacedPoints(24);
  const chute = spine.flatMap((p) => profile.flatMap(([off, lift]) => [p.x + across.x * off, p.y + lift, p.z + across.z * off]));
  const faces = [];
  for (let i = 0; i < spine.length - 1; i++) {
    for (let k = 0; k < profile.length - 1; k++) {
      const at = i * profile.length + k;
      faces.push(at, at + 1, at + profile.length, at + 1, at + profile.length + 1, at + profile.length);
    }
  }
  const noUv = new Array((chute.length / 3) * 2).fill(0);
  b.add(indexedGeometry(chute, noUv, faces), 0x8cc5e0);
  b.add(indexedGeometry(chute.map((v, i) => (i % 3 === 1 ? v - 0.03 : v)), noUv, [...faces].reverse()), 0x6fa9c6);
  for (const off of [-0.3, 0.3]) b.add(shapes.tube(spine.map((p) => p.clone().addScaledVector(across, off).add(new THREE.Vector3(0, 0.16, 0))), 0.045, 30), 0xf5cf6a);

  for (const side of [-1, 1]) {
    for (const dz of [-0.36, 0.36]) b.limb([SWING.x + side * 0.95, 0, SWING.z + dz], [SWING.x + side * 0.85, SWING.top, SWING.z], 0.05, side < 0 ? 0xf28a7a : 0x8cc5e0, { capsule: false });
    b.add(shapes.sphere(0.1, 10, 8), HONEY, { p: [SWING.x + side * 0.86, SWING.top + 0.02, SWING.z] });
  }
  b.add(shapes.cylinder(0.05, 0.05, 1.8, 10), OAK, { p: [SWING.x, SWING.top, SWING.z], r: [0, 0, Math.PI / 2] });

  b.add(shapes.torus(CHASE.radius, 0.035, 40), 0x93c08b, { p: [CHASE.x, 0.035, CHASE.z], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.3] });
  for (const { x: px, z: pz, r, color } of TOYS) {
    b.add(shapes.sphere(r, 16, 12), BALLS[color], { p: [px, r + 0.02, pz] });
    b.add(shapes.torus(r * 0.99, 0.018, 24), CREAM, { p: [px, r + 0.02, pz], r: [0.5, 0.4, 0] });
  }
  b.group([8.2, 0.1, -15.9], [0, 0.5, 0], () => {
    b.add(shapes.capsule(0.05, 0.34), CREAM, { r: [0, 0, Math.PI / 2] });
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.add(shapes.sphere(0.07, 9, 7), CREAM, { p: [s * 0.22, 0, t * 0.055] });
  });
}

const PETAL = { tall: 2.5, wide: 0.62, thick: 0.16, rows: 14, around: 12 };
const PETALS = [42, 98, 152].flatMap((offset) => [-1, 1].map((side) => ({ side, angle: Math.PI / 2 + (side * -offset * Math.PI) / 180 })));

function petal(size) {
  const points = [];
  const faces = [];
  const { tall, wide, thick, rows, around } = PETAL;
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    const spread = Math.max(0.02, Math.sin(Math.PI * (0.2 + 0.8 * u)) ** 0.8) * wide * size;
    const lean = 0.5 * Math.sin(u * 1.9) - 0.34 * u * u;
    for (let k = 0; k < around; k++) {
      const a = (k / around) * TAU;
      const side = Math.cos(a) * spread;
      points.push(side, u * tall * size, lean * size + Math.sin(a) * thick * size * (1 - u * 0.55) - (side * side) * 0.5);
    }
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < around; k++) {
    const [a, b] = [i * around + k, i * around + ((k + 1) % around)];
    faces.push(a, a + around, b, b, a + around, b + around);
  }
  return indexedGeometry(points, new Array((points.length / 3) * 2).fill(0), faces);
}

function altar(b, glow) {
  const { x, z, tiers } = ALTAR;
  b.add(shapes.cylinder(3.85, 3.85, 0.012, 56), 0x8f86b8, { p: [x, 0.014, z] });
  b.add(shapes.cylinder(3.66, 3.66, 0.014, 56), 0xd6cfe8, { p: [x, 0.018, z] });
  let low = 0;
  tiers.forEach(([radius, top], i) => {
    b.add(shapes.lathe([[0, 0], [radius - 0.02, 0], [radius, 0.025], [radius, top - low - 0.03], [radius - 0.03, top - low], [0, top - low]], 56), [STONE_DARK, STONE, 0xe8e0d2][i], { p: [x, low, z] });
    glow.add(shapes.torus(radius - 0.14, 0.022, 64), [0xb7f0e6, 0xffe2a0, 0xd9c4ff][i], { p: [x, top + 0.004, z], r: [Math.PI / 2, 0, 0] });
    low = top;
  });
  b.group([x, low + 0.002, z], [-Math.PI / 2, 0, 0], () => pawPrint(b, 0xcfc2e4, { depth: 0.03, fine: false }), 1.25);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    glow.add(shapes.sphere(0.05, 10, 8), i % 2 ? 0xffe2a0 : 0xb7f0e6, { p: [x + Math.cos(a) * 2, tiers[1][1] + 0.01, z + Math.sin(a) * 2], s: [1, 0.5, 1] });
  }
  for (const { side, angle } of PETALS) {
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const turn = Math.atan2(dx, dz);
    const core = side < 0 ? 0xff9a5a : 0x7fc4ff;
    const tip = side < 0 ? 0xffd08a : 0xc4ecff;
    b.group([x + dx * 2.42, tiers[0][1] - 0.02, z + dz * 2.42], [0, turn, 0], () => b.add(petal(1), 0xefe7da, {}));
    glow.group([x + dx * 2.3, tiers[0][1] + 0.14, z + dz * 2.3], [0, turn, 0], () => {
      glow.add(petal(0.62), core, { p: [0, 0.06, -0.02] });
      glow.add(shapes.ico(0.12, 1), tip, { p: [0, 2.56, 0.16], flat: true });
    });
  }
}

function mural(b) {
  b.group([0, 4.8, BACK_Z + 0.1], [0, 0, 0], () => {
    b.add(shapes.cylinder(1.12, 1.12, 0.08, 44), OAK, { r: [Math.PI / 2, 0, 0] });
    b.add(shapes.cylinder(1, 1, 0.1, 44), 0x7c72ac, { p: [0, 0, 0.01], r: [Math.PI / 2, 0, 0] });
    b.group([0, -0.05, 0.07], [0, 0, 0], () => pawPrint(b, CREAM, { depth: 0.05, fine: false }), 1.05);
  }, 1.15);
}

function planters(b) {
  const rand = makeRandom(1410);
  for (const { x, z, long } of PLANTERS) {
    b.add(shapes.rounded(long, 0.36, 0.34, 0.08), OAK, { p: [x, 0.2, z] });
    for (let i = 0; i < long * 11; i++) {
      const size = 0.1 + rand() * 0.09;
      const px = x + (rand() - 0.5) * (long - 0.25);
      b.add(shapes.sphere(size, 7, 5), LEAVES[i % 3], { p: [px, 0.42 + rand() * 0.16, z + (rand() - 0.5) * 0.2] });
      if (rand() < 0.4) b.add(shapes.sphere(0.05, 5, 4), BALLS[Math.floor(rand() * 5)], { p: [px, 0.64 + rand() * 0.06, z + (rand() - 0.5) * 0.24] });
    }
  }
}

export function createPetHouseRooms() {
  const shine = toonMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.16 });
  const parts = createParts({
    body: (batch) => batch.mesh(undefined, { shadow: false }),
    shine: (batch) => batch.mesh(shine, { shadow: false }),
  });
  const bodyOf = (part) => parts.batch(part);
  const b = bodyOf('room');
  const glow = parts.batch('room', 'shine');
  rugs(b);
  wainscot(bodyOf);
  beams(bodyOf('top'), parts.batch('top', 'shine'));
  emblems(bodyOf('left'), bodyOf('right'));
  kitchen(b, bodyOf('right'));
  napNook(b, glow);
  playroom(b);
  altar(b, glow);
  planters(b);
  buildPetShop(b, glow);
  mural(bodyOf('back'));
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(0.3 - PET_HOUSE.half, 0.3 - PET_HOUSE.depth, PET_HOUSE.half - 0.3, -0.3, 1.5), 8).rotateX(-Math.PI / 2), toonMaterial({ muted: true, map: planks() }));
  floor.position.y = 0.006;
  floor.receiveShadow = true;
  floor.name = 'petFloor';
  parts.attach('room', floor);
  parts.build();
  return {
    parts,
    group: parts.group,
    setNight(k) {
      shine.emissiveIntensity = 0.16 + k * 0.3;
    },
  };
}
