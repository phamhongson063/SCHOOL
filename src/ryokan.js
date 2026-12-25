import * as THREE from 'three';
import { Batch, SERIF, canvasTexture, freeze, labelBox, paintedTexture, shade, shapes, texturedBox, toonMaterial } from './toon.js';
import { plasterMaterial } from './architecture.js';
import { tileRoofMeshes } from './scenery.js';
import { createLanternGlow } from './lanternGlow.js';
import { pooledLight } from './lightPool.js';
import { COURT } from './terrain.js';
import { STONE, STONE_DARK } from './palette.js';

const LODGE_ID = 'ryokan';

export const RYOKAN = { x: COURT.x - 22, z: COURT.z - 1, width: 11, depth: 7 };
const RYOKAN_STAND = { x: RYOKAN.x, z: RYOKAN.z + RYOKAN.depth / 2 + 2.6 };
const RYOKAN_DOOR = { x: RYOKAN.x, z: RYOKAN.z + RYOKAN.depth / 2 };

const WOOD = 0x5a3a26;
const WOOD_DARK = 0x33221a;
const DECK = 0x9a6e46;
const WALL = 0xf1eadb;
const PAPER = 0xf8f0d8;
const TILE_CAP = 0x3a4047;
const INDIGO = 0x24365e;
const CREST = 0xf4f0e4;
const PINE = [0x2f6b3a, 0x3d7d45, 0x4a8c4e];
const TRUNK = 0x5c4330;
const BAMBOO = 0xa9a35a;

const BASE = 0.3;
const GROUND_H = 2.9;
const T = 0.18;
const UPPER = { width: 9, depth: 5.2, from: 3.3, top: 6.7 };
const SKIRT = { over: 1.1, ridge: 3, height: 1.6 };
const CROWN = { over: 1.1, ridge: 2.6, height: 2.1 };
const DOOR = { width: 2.6, height: 2.3 };
const LAMP = { color: 0xffc98a, intensity: 22, distance: 13 };

function kawaraTexture() {
  return canvasTexture(128, (ctx, s) => {
    const cols = 4;
    const w = s / cols;
    for (let i = 0; i < cols; i++) {
      const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      g.addColorStop(0, '#3b4148');
      g.addColorStop(0.5, '#6d757d');
      g.addColorStop(1, '#3b4148');
      ctx.fillStyle = g;
      ctx.fillRect(i * w, 0, w, s);
    }
    ctx.fillStyle = 'rgba(16,19,23,0.5)';
    for (let j = 0; j < 4; j++) ctx.fillRect(0, j * (s / 4), s, 4);
  });
}

function shoji(b, paper, { x, y, z, w, h, cols, rows = 3, side = false }) {
  const along = (dx, dy, sw, sh, depth, color, target = b) =>
    target.add(shapes.box(side ? depth : sw, sh, side ? sw : depth), color, { p: side ? [x, y + dy, z + dx] : [x + dx, y + dy, z] });
  along(0, 0, w + 0.16, h + 0.16, 0.08, WOOD_DARK);
  along(0, 0, w, h, 0.11, PAPER, paper);
  for (let i = 1; i < cols; i++) along(-w / 2 + (i * w) / cols, 0, 0.035, h, 0.14, WOOD);
  for (let i = 1; i < rows; i++) along(0, -h / 2 + (i * h) / rows, w, 0.035, 0.14, WOOD);
}

function boxWalls(walls, { width, depth, bottom, height }) {
  const y = bottom + height / 2;
  for (const s of [-1, 1]) {
    walls.add(texturedBox(width, height, T), WALL, { p: [0, y, s * (depth / 2 - T / 2)] });
    walls.add(texturedBox(T, height, depth - 2 * T), WALL, { p: [s * (width / 2 - T / 2), y, 0] });
  }
}

function posts(b, { width, depth, bottom, top, bays, sideBays }) {
  const height = top - bottom;
  const y = (bottom + top) / 2;
  for (const s of [-1, 1]) {
    for (let i = 0; i <= bays; i++) b.add(shapes.box(0.16, height, 0.16), WOOD_DARK, { p: [-width / 2 + (i * width) / bays, y, (s * depth) / 2] });
    for (let i = 1; i < sideBays; i++) b.add(shapes.box(0.16, height, 0.16), WOOD_DARK, { p: [(s * width) / 2, y, -depth / 2 + (i * depth) / sideBays] });
  }
}

function groundFloor(b, walls, paper) {
  const { width: W, depth: D } = RYOKAN;
  const front = D / 2;
  const top = BASE + GROUND_H;
  b.add(shapes.box(W + 0.6, BASE, D + 0.6), STONE, { p: [0, BASE / 2, 0] });
  b.add(shapes.box(DOOR.width + 0.6, 0.15, 0.6), shade(STONE, 0.92), { p: [0, 0.075, front + 0.6] });
  boxWalls(walls, { width: W, depth: D, bottom: BASE, height: GROUND_H });
  posts(b, { width: W, depth: D, bottom: BASE, top, bays: 6, sideBays: 4 });
  b.add(shapes.box(W + 0.3, 0.2, D + 0.3), WOOD, { p: [0, top + 0.05, 0] });

  const skirtH = 0.75;
  for (const s of [-1, 1]) {
    b.add(shapes.box(W, skirtH, 0.06), WOOD, { p: [0, BASE + skirtH / 2, s * (front + 0.02)] });
    b.add(shapes.box(0.06, skirtH, D), WOOD, { p: [s * (W / 2 + 0.02), BASE + skirtH / 2, 0] });
  }

  for (const s of [-1, 1]) {
    shoji(b, paper, { x: s * 3.55, y: BASE + 1.62, z: front + 0.04, w: 3.1, h: 1.45, cols: 12 });
    b.add(shapes.box(3.5, 0.12, 0.7), DECK, { p: [s * 3.55, BASE + 0.32, front + 0.38] });
    for (const x of [2.0, 5.1]) b.add(shapes.box(0.1, BASE + 0.26, 0.1), WOOD_DARK, { p: [s * x, (BASE + 0.26) / 2, front + 0.62] });
    for (const z of [-1.75, 1.75]) shoji(b, paper, { x: s * (W / 2 + 0.03), y: BASE + 1.65, z, w: 1.3, h: 1.1, cols: 5, side: true });
  }

  for (const s of [-1, 1]) {
    b.add(shapes.box(0.2, DOOR.height + 0.2, 0.3), WOOD_DARK, { p: [s * (DOOR.width / 2 + 0.1), BASE + DOOR.height / 2 + 0.1, front] });
    shoji(b, paper, { x: s * (DOOR.width / 4), y: BASE + DOOR.height / 2, z: front + 0.05, w: DOOR.width / 2 - 0.16, h: DOOR.height - 0.16, cols: 5, rows: 5 });
  }
  b.add(shapes.box(DOOR.width + 0.6, 0.2, 0.34), WOOD_DARK, { p: [0, BASE + DOOR.height + 0.1, front] });

  const strips = 4;
  const stripW = DOOR.width / strips;
  const rodY = BASE + DOOR.height - 0.02;
  b.add(shapes.box(DOOR.width + 0.1, 0.05, 0.05), WOOD, { p: [0, rodY, front + 0.24] });
  for (let i = 0; i < strips; i++) {
    const x = -DOOR.width / 2 + stripW * (i + 0.5);
    b.add(shapes.box(stripW - 0.04, 0.72, 0.02), INDIGO, { p: [x, rodY - 0.38, front + 0.24] });
    b.add(shapes.cylinder(0.15, 0.15, 0.012, 20), CREST, { p: [x, rodY - 0.4, front + 0.256], r: [Math.PI / 2, 0, 0] });
  }
}

function upperFloor(b, walls, paper) {
  const { width: W, depth: D, from, top } = UPPER;
  const front = D / 2;
  boxWalls(walls, { width: W, depth: D, bottom: from, height: top - from });
  posts(b, { width: W, depth: D, bottom: from, top, bays: 4, sideBays: 2 });
  b.add(shapes.box(W + 0.3, 0.2, D + 0.3), WOOD, { p: [0, top, 0] });
  const y = 5.45;
  for (const s of [-1, 1]) {
    for (const x of [-3.375, -1.125, 1.125, 3.375]) shoji(b, paper, { x, y, z: s * (front + 0.03), w: 1.8, h: 1.35, cols: 6 });
    for (const z of [-1.3, 1.3]) shoji(b, paper, { x: s * (W / 2 + 0.03), y, z, w: 1.9, h: 1.35, cols: 6, side: true });
  }
  const railZ = front + 0.42;
  for (const rail of [4.55, 5.05]) b.add(shapes.box(W + 0.2, 0.07, 0.07), WOOD, { p: [0, rail, railZ] });
  for (let x = -W / 2; x <= W / 2 + 1e-6; x += 0.5) b.add(shapes.box(0.05, 0.9, 0.05), WOOD, { p: [x, 4.62, railZ] });
}

function ridgeCap(b, { ridge, y }) {
  b.add(shapes.box(ridge * 2 + 0.7, 0.3, 0.36), TILE_CAP, { p: [0, y + 0.05, 0] });
  b.add(shapes.box(ridge * 2 + 0.9, 0.1, 0.48), shade(TILE_CAP, 0.85), { p: [0, y + 0.23, 0] });
  for (const s of [-1, 1]) b.add(shapes.rounded(0.16, 0.6, 0.5, 0.06), TILE_CAP, { p: [s * (ridge + 0.42), y + 0.16, 0] });
}

function kawaraRoof(material, options) {
  const [tiles, under] = tileRoofMeshes({ cx: 0, cz: 0, lift: 0.3, falloff: 1.8, ...options });
  tiles.material = material;
  return [tiles, under];
}

function stoneLantern(b, paper, obstacles, x, z) {
  b.add(shapes.cylinder(0.3, 0.36, 0.16, 6), STONE_DARK, { p: [x, 0.08, z] });
  b.add(shapes.cylinder(0.11, 0.14, 0.75, 8), STONE, { p: [x, 0.53, z] });
  b.add(shapes.cylinder(0.27, 0.18, 0.14, 6), STONE_DARK, { p: [x, 0.97, z] });
  paper.add(shapes.box(0.26, 0.28, 0.26), PAPER, { p: [x, 1.18, z] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(shapes.box(0.07, 0.3, 0.07), STONE, { p: [x + sx * 0.14, 1.18, z + sz * 0.14] });
  b.add(shapes.cone(0.42, 0.3, 6), STONE_DARK, { p: [x, 1.47, z] });
  b.add(shapes.sphere(0.07, 8, 6), STONE, { p: [x, 1.65, z] });
  obstacles.push({ minX: x - 0.32, maxX: x + 0.32, minZ: z - 0.32, maxZ: z + 0.32, minY: 0, maxY: 2 });
}

function gardenPine(b, obstacles, x, z) {
  b.limb([x, 0, z], [x + 0.25, 1.1, z], 0.13, TRUNK, { capsule: false, seg: 7, radiusEnd: 0.1 });
  b.limb([x + 0.25, 1.05, z], [x - 0.1, 2.2, z + 0.1], 0.1, TRUNK, { capsule: false, seg: 7, radiusEnd: 0.06 });
  const pads = [[0.85, 1.25, 0.1, 0.62], [-0.55, 1.65, 0.15, 0.6], [0.4, 2.0, -0.35, 0.5], [-0.1, 2.45, 0.1, 0.62]];
  pads.forEach(([dx, y, dz, r], i) => b.add(shapes.sphere(r, 10, 8), PINE[i % PINE.length], { p: [x + dx, y, z + dz], s: [1, 0.42, 0.85] }));
  obstacles.push({ minX: x - 0.3, maxX: x + 0.45, minZ: z - 0.3, maxZ: z + 0.3, minY: 0, maxY: 3 });
}

function bambooFence(b, obstacles, x0, x1, z) {
  const middle = (x0 + x1) / 2;
  for (let x = x0; x <= x1 + 1e-6; x += 0.14) b.add(shapes.cylinder(0.045, 0.045, 0.95, 6), BAMBOO, { p: [x, 0.475, z] });
  for (const y of [0.3, 0.75]) b.add(shapes.cylinder(0.035, 0.035, x1 - x0 + 0.1, 6), shade(BAMBOO, 0.8), { p: [middle, y, z + 0.06], r: [0, 0, Math.PI / 2] });
  obstacles.push({ minX: x0 - 0.1, maxX: x1 + 0.1, minZ: z - 0.12, maxZ: z + 0.12, minY: 0, maxY: 2 });
}

function signBoard() {
  const texture = paintedTexture(512, 200, (ctx, w, h) => {
    ctx.fillStyle = '#2a1a12';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6a4a30';
    ctx.lineWidth = 10;
    ctx.strokeRect(9, 9, w - 18, h - 18);
    ctx.fillStyle = '#f4ead0';
    ctx.font = `700 140px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('旅', w * 0.3, h * 0.53);
    ctx.fillText('館', w * 0.7, h * 0.53);
  });
  texture.anisotropy = 4;
  const board = new THREE.Mesh(labelBox(2.3, 0.9, 0.1), toonMaterial({ map: texture }));
  board.castShadow = true;
  return board;
}

export function createRyokan(scene) {
  const { x: cx, z: cz, width: W, depth: D } = RYOKAN;
  const front = D / 2;
  const b = new Batch();
  const walls = new Batch();
  const paper = new Batch();
  const obstacles = [{ minX: -W / 2 - 0.3, maxX: W / 2 + 0.3, minZ: -front - 0.3, maxZ: front + 0.8, minY: 0, maxY: 7 }];

  groundFloor(b, walls, paper);
  upperFloor(b, walls, paper);

  const skirtEave = BASE + GROUND_H + 0.2;
  ridgeCap(b, { ridge: CROWN.ridge, y: UPPER.top + 0.15 + CROWN.height });
  for (const s of [-1, 1]) b.add(shapes.box(0.08, 0.7, 0.08), WOOD_DARK, { p: [s * 0.85, skirtEave + 0.45, front + 0.42] });

  for (const s of [-1, 1]) {
    stoneLantern(b, paper, obstacles, s * 2.1, front + 1.9);
    bambooFence(b, obstacles, s < 0 ? -5.4 : 2.7, s < 0 ? -2.7 : 5.4, front + 2.1);
  }
  gardenPine(b, obstacles, -4.6, front + 1.45);
  for (const [x, z, r] of [[0.1, 1.35, 0.42], [-0.15, 2.15, 0.38], [0.12, 2.9, 0.42]]) b.add(shapes.cylinder(r, r + 0.03, 0.06, 9), STONE_DARK, { p: [x, 0.03, front + z] });

  const group = new THREE.Group();
  group.add(b.mesh(), walls.mesh(plasterMaterial()));
  const glowPaper = toonMaterial({ vertexColors: true, emissive: 0xffb866, emissiveIntensity: 0 });
  group.add(paper.mesh(glowPaper, { shadow: false }));

  const kawara = toonMaterial({ muted: true, map: kawaraTexture(), shadowSide: THREE.DoubleSide });
  group.add(
    ...kawaraRoof(kawara, { hx: W / 2 + SKIRT.over, hz: front + SKIRT.over, ridge: SKIRT.ridge, eaveY: skirtEave, height: SKIRT.height }),
    ...kawaraRoof(kawara, { hx: UPPER.width / 2 + CROWN.over, hz: UPPER.depth / 2 + CROWN.over, ridge: CROWN.ridge, eaveY: UPPER.top + 0.15, height: CROWN.height }),
  );

  const sign = signBoard();
  sign.position.set(0, skirtEave + 0.75, front + 0.5);
  group.add(sign);

  const glow = createLanternGlow([-1, 1].map((s) => ({ position: new THREE.Vector3(s * 2.1, 1.18, front + 1.9), tint: 0xffb866 })));
  group.add(glow.object);
  let night = 0;

  group.position.set(cx, 0, cz);
  scene.add(group);
  freeze(group);

  const lamp = pooledLight(LAMP.color, 0, LAMP.distance, 2);
  lamp.position.set(cx, 2.4, cz + front + 1.6);
  scene.add(lamp);

  for (const box of obstacles) {
    box.minX += cx;
    box.maxX += cx;
    box.minZ += cz;
    box.maxZ += cz;
  }

  return {
    group,
    obstacles,
    lodge: { id: LODGE_ID, stand: RYOKAN_STAND },
    door: RYOKAN_DOOR,
    owns(object) {
      for (let node = object; node; node = node.parent) if (node === group) return true;
      return false;
    },
    setNight(k) {
      glowPaper.emissiveIntensity = k * 0.9;
      lamp.intensity = k * LAMP.intensity;
      night = k;
    },
    update(t) {
      glow.update(t, night);
    },
  };
}
