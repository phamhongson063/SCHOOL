import * as THREE from 'three';
import { Batch, freeze, glowPoolTexture, indexedGeometry, paintedTexture, shapes, toonMaterial } from './toon.js';
import { additive, motes, swirlTexture } from './arenaIsland.js';
import { pooledLight } from './lightPool.js';
import { makeRandom } from './random.js';
import { GILT } from './palette.js';
import { Foliage, blend, paintFlower, paintLeaf, taperedTube, windMaterial } from './spiritFoliage.js';
import { CAVE, CLIFF, CROSSINGS, PATH, PLOTS, POOL, PORTAL, ROCKS, STREAM, STREAM_HALF, pathGap, streamGap } from './spiritPlaces.js';

const TAU = Math.PI * 2;
const ROCK = [0x34434f, 0x4c606a, 0x6d8488];
const MOSS = [0x2b5a48, 0x3f8a5c, 0x8ccf6c];
const GROUND = { earth: 0x3c4f48, moss: 0x2f6a4c, bright: 0x5fae62, bed: 0x2a5560, path: 0x7d8c7c, edge: 0x24343c };
const WALL = [0x6fa39c, 0x3f6478, 0x27365a, 0x1a2140];
const JADE = 0x7fd8bc;
const CRYSTAL = [0x7df0e0, 0xa9b8ff, 0xc9a0ff];
const SHROOM = [[0x2f9a90, 0x8fd0c8], [0x7460b0, 0xb4a6d0], [0x2f86a0, 0x9cc8d8]];
const FALL = { width: 4.2, top: 12.6, lip: -16.6, foot: -15.6, rows: 20, speed: 0.7 };
const WATER_LIFT = 0.2;
const STREAM_DEPTH = { bed: -0.34, water: -0.1 };
const DOME = { around: 72, up: 26, rough: 0.1 };
const RAY = { top: 1.1, bottom: 6.2 };
const PORTAL_RING = { radius: 1.35, tube: 0.2, lift: 0.25 };
const GRID = { cells: 92, half: CAVE.walk + 3.4 };
const FLORA = { grass: 0, fern: 1, bell: 2, lily: 3, count: 4, size: 256 };
const VINE = { leaf: 0, bloom: 1, count: 2, width: 128, height: 512 };

const at = (x, y, z) => [CAVE.x + x, CAVE.y + y, CAVE.z + z];
const ripple = (x, z) => 0.5 + 0.25 * Math.sin(x * 0.61 + z * 0.37) + 0.25 * Math.sin(z * 0.83 - x * 0.29 + 1.7);
const smooth = (from, to, value) => {
  const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
const beyond = (spot, x, z, gap) => (x - spot.x) * (x - spot.x) + (z - spot.z) * (z - spot.z) > gap * gap;
const awayFromPlots = (x, z, gap) => PLOTS.every((spot) => beyond(spot, x, z, gap));
const awayFromRocks = (x, z, gap) => ROCKS.every((rock) => beyond(rock, x, z, rock.r + gap));
const fromPool = (x, z) => Math.hypot(x - POOL.x, z - POOL.z);

const ridgeAt = (x, y, z) => Math.abs(Math.sin(x * 7 + z * 4 + y * 2)) * 0.45 + Math.abs(Math.sin(z * 11 - x * 6 + y * 5)) * 0.35 + Math.abs(Math.sin(x * 19 + z * 17 + y * 13)) * 0.2;

function wallAt(angle, lift) {
  const flat = Math.sqrt(1 - lift * lift);
  const [x, z] = [Math.cos(angle) * flat, Math.sin(angle) * flat];
  const swell = 1 + DOME.rough * ridgeAt(x, lift, z);
  return { x: x * CAVE.radius * swell, y: lift * CAVE.height * swell, z: z * CAVE.radius * swell };
}

function domeMesh() {
  const geometry = new THREE.SphereGeometry(1, DOME.around, DOME.up, 0, TAU, 0, Math.PI / 2);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count * 3);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const z = points.getZ(i);
    const ridge = ridgeAt(x, y, z);
    const swell = 1 + DOME.rough * ridge;
    points.setXYZ(i, x * CAVE.radius * swell, y * CAVE.height * swell, z * CAVE.radius * swell);
    const tone = blend(WALL, y * 0.8 + (0.62 - ridge) * 1.1);
    colors.set([tone.r, tone.g, tone.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, toonMaterial({ vertexColors: true, side: THREE.BackSide, emissive: 0x101c2c }));
  mesh.position.set(CAVE.x, CAVE.y, CAVE.z);
  mesh.castShadow = true;
  return mesh;
}

function groundMesh() {
  const { cells, half } = GRID;
  const geometry = new THREE.PlaneGeometry(half * 2, half * 2, cells, cells).rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const tone = new THREE.Color();
  const mix = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i) + CAVE.x;
    const z = points.getZ(i) + CAVE.z;
    const water = streamGap(x, z);
    const lush = ripple(x * 1.3, z * 1.3);
    const reach = Math.hypot(x - CAVE.x, z - CAVE.z);
    const bank = 1 - smooth(STREAM_HALF * 0.55, STREAM_HALF * 1.35, water);
    points.setY(i, bank * STREAM_DEPTH.bed + (1 - bank) * (lush - 0.5) * 0.05 + smooth(CAVE.walk - 0.6, CAVE.walk + 2.4, reach) * 0.7);
    tone.setHex(GROUND.earth).lerp(mix.setHex(GROUND.moss), smooth(0.3, 0.62, lush));
    tone.lerp(mix.setHex(GROUND.bright), smooth(0.62, 0.95, lush) * 0.55 + (1 - smooth(1.1, 3, water)) * 0.35);
    tone.lerp(mix.setHex(GROUND.path), (1 - smooth(0.35, 0.95, pathGap(x, z) + (lush - 0.5) * 0.5)) * 0.5);
    tone.lerp(mix.setHex(GROUND.bed), bank);
    tone.lerp(mix.setHex(GROUND.edge), smooth(CAVE.walk - 2.5, CAVE.walk + 1.5, reach) * 0.7);
    colors.set([tone.r, tone.g, tone.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, toonMaterial({ vertexColors: true, emissive: 0x0e1c1c }));
  mesh.position.set(CAVE.x, CAVE.y, CAVE.z);
  mesh.receiveShadow = true;
  return mesh;
}

function addBoulder(b, rand, x, y, z, r, moss = 1) {
  const seed = rand() * 9;
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const px = points.getX(i);
    const py = points.getY(i);
    const pz = points.getZ(i);
    const dent = 1 + 0.13 * Math.sin(px * 3.1 + seed) + 0.1 * Math.sin(pz * 4.3 + seed * 2) + 0.07 * Math.sin(py * 5.2 + px * 2 + seed);
    points.setXYZ(i, px * dent, Math.min(py * dent, 0.86), pz * dent);
  }
  b.add(geometry, ROCK[1], {
    p: at(x, y, z),
    s: [r * (1 + rand() * 0.25), r * (0.72 + rand() * 0.2), r],
    r: [0, rand() * TAU, 0],
    flat: true,
    paint: (px, py, pz) => (py + Math.sin(px * 5 + pz * 4 + seed) * 0.16 > 1.02 - moss * 0.62 ? blend(MOSS, 0.25 + py * 0.55) : blend(ROCK, 0.4 + py * 0.45)),
  });
}

function rockMesh(material) {
  const b = new Batch();
  const rand = makeRandom(6633);
  for (const rock of ROCKS) addBoulder(b, rand, rock.x - CAVE.x, rock.r * 0.22, rock.z - CAVE.z, rock.r);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + rand() * 0.09;
    const reach = CAVE.walk + 1 + rand() * 1.3;
    const x = Math.cos(a) * reach;
    const z = Math.sin(a) * reach;
    if ((z > 15 && Math.abs(x) < 3.4) || (z < -15 && Math.abs(x) < 6)) continue;
    addBoulder(b, rand, x, 0.2 + rand() * 0.3, z, 0.9 + rand() * 1.5, 0.75);
  }
  const cliff = CLIFF.z - CAVE.z;
  for (let y = 0.2; y < 12.6; y += 1.5) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) addBoulder(b, rand, side * (FALL.width / 2 + 1.1 + k * 2 + rand() * 0.6), y + rand() * 0.6, cliff - 0.5 - k * 0.2 - rand() * 0.7, 1.25 + rand() * 0.75, 0.55 + rand() * 0.4);
    }
    addBoulder(b, rand, (rand() - 0.5) * 1.6, y, cliff - 1.9, 2, 0);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + rand() * 0.12;
    const x = POOL.x - CAVE.x + Math.cos(a) * (POOL.radius + 0.25);
    const z = POOL.z - CAVE.z + Math.sin(a) * (POOL.radius + 0.25);
    if (streamGap(x + CAVE.x, z + CAVE.z) < STREAM_HALF + 0.1) continue;
    addBoulder(b, rand, x, 0.05, z, 0.32 + rand() * 0.34, 0.8);
  }
  for (let i = 3; i < STREAM.length - 2; i++) {
    for (const side of [-1, 1]) {
      if (rand() < 0.35) continue;
      const dx = STREAM[i + 1].x - STREAM[i].x;
      const dz = STREAM[i + 1].z - STREAM[i].z;
      const length = Math.hypot(dx, dz);
      const reach = STREAM_HALF * (0.95 + rand() * 0.4) * side;
      const x = STREAM[i].x - (dz / length) * reach;
      const z = STREAM[i].z + (dx / length) * reach;
      if (CROSSINGS.some((spot) => Math.hypot(x - spot.x, z - spot.z) < 1.5) || !awayFromPlots(x, z, 0.9)) continue;
      addBoulder(b, rand, x - CAVE.x, -0.05, z - CAVE.z, 0.12 + rand() * 0.2, 0.7);
    }
  }
  for (const spot of CROSSINGS) {
    for (let k = -2; k <= 2; k++) {
      const x = spot.x - CAVE.x - spot.along.z * k * 0.62 + spot.along.x * (k % 2 ? 0.16 : -0.12);
      const z = spot.z - CAVE.z + spot.along.x * k * 0.62 + spot.along.z * (k % 2 ? 0.16 : -0.12);
      b.add(shapes.sphere(1, 14, 8), ROCK[2], { p: at(x, -0.07, z), r: [0, k * 1.3, 0], s: [0.33 + (k % 2 ? 0.03 : 0), 0.1, 0.28], paint: (px, py) => blend([ROCK[0], ROCK[2], 0xa9bcae], 0.45 + py * 0.5) });
    }
  }
  for (let i = 4; i < PATH.length - 6; i += 3) {
    const spot = PATH[i];
    if (streamGap(spot.x, spot.z) < 1.7) continue;
    b.add(shapes.cylinder(0.32 + rand() * 0.1, 0.4, 0.07, 13), ROCK[2], { p: at(spot.x - CAVE.x + (rand() - 0.5) * 0.4, 0.03, spot.z - CAVE.z + (rand() - 0.5) * 0.3), r: [0, rand() * 3, 0], s: [1.3, 1, 0.85], flat: true });
  }
  for (let i = 0; i < 44; i++) {
    const a = rand() * TAU;
    const reach = 4 + rand() * 16;
    const roof = CAVE.height * Math.sqrt(1 - (reach / CAVE.radius) ** 2);
    const length = 1 + rand() * 2.6;
    b.add(shapes.cone(0.26 + rand() * 0.36, length, 7), ROCK[1], { p: at(Math.cos(a) * reach, roof - length / 2 + 1.7, Math.sin(a) * reach), r: [Math.PI, 0, 0], flat: true, paint: (x, y) => blend(ROCK, 0.5 - y * 0.2) });
  }
  return b.mesh(material);
}

function glowMesh() {
  const b = new Batch();
  const rand = makeRandom(7744);
  for (const [angle, scale] of [[0.35, 1.2], [1.05, 0.8], [2.35, 1.1], [3.05, 0.9], [3.7, 1.3], [5.6, 1.1]]) {
    const x = Math.cos(angle) * (CAVE.walk - 0.2);
    const z = Math.sin(angle) * (CAVE.walk - 0.2);
    const stops = [0x5a4a9a, CRYSTAL[Math.floor(rand() * CRYSTAL.length)], 0xffffff];
    for (let k = 0; k < 7; k++) {
      const height = (0.5 + rand() * 1.5) * scale;
      const lean = [(rand() - 0.5) * 0.9, rand() * 3, (rand() - 0.5) * 0.9];
      b.group(at(x + (rand() - 0.5) * 1.1, 0.1, z + (rand() - 0.5) * 1.1), lean, () => {
        b.add(shapes.cylinder(0.1 * scale, 0.13 * scale, height, 6), stops[1], { p: [0, height / 2, 0], flat: true, paint: (px, py) => blend(stops, 0.45 + py / height * 0.5) });
        b.add(shapes.cone(0.1 * scale, 0.24 * scale, 6), stops[1], { p: [0, height + 0.12 * scale, 0], flat: true, paint: (px, py) => blend(stops, 0.8 + py) });
      });
    }
  }
  const homes = [...ROCKS.filter((_, i) => i % 2 === 0).map((rock) => ({ x: rock.x, z: rock.z, r: rock.r + 0.25 })), ...Array.from({ length: 9 }, (_, i) => ({ x: CAVE.x + Math.cos(i * 0.7 + 0.2) * (CAVE.walk - 0.6), z: CAVE.z + Math.sin(i * 0.7 + 0.2) * (CAVE.walk - 0.6), r: 0.3 }))];
  for (const home of homes) {
    const [skirt, cap] = SHROOM[Math.floor(rand() * SHROOM.length)];
    const from = rand() * TAU;
    for (let k = 0; k < 5; k++) {
      const a = from + (k - 2) * 0.32;
      const x = home.x + Math.cos(a) * (home.r + rand() * 0.25);
      const z = home.z + Math.sin(a) * (home.r + rand() * 0.25);
      if (!awayFromPlots(x, z, 0.85) || streamGap(x, z) < STREAM_HALF + 0.2) continue;
      const height = 0.08 + rand() * 0.15;
      const r = 0.045 + rand() * 0.055;
      b.add(shapes.cylinder(r * 0.22, r * 0.34, height, 6), cap, { p: at(x - CAVE.x, height / 2, z - CAVE.z) });
      b.add(shapes.cap(r, Math.PI / 2, 10, 5), cap, { p: at(x - CAVE.x, height - 0.01, z - CAVE.z), s: [1, 0.85, 1], paint: (px, py) => blend([skirt, cap], py / r) });
    }
  }
  return b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false });
}

function lotusMesh() {
  const b = new Batch();
  for (const [x, z, size, bloom] of [[-2.2, 1.6, 1.1, 1], [-1.2, 2.5, 0.8, 0], [2.6, 0.9, 0.95, 1], [-2.9, 0.1, 0.8, 0], [-0.3, 2.9, 0.6, 1], [3, -0.6, 0.7, 0]]) {
    const y = CAVE.y + WATER_LIFT + 0.02;
    b.add(shapes.cylinder(0.46 * size, 0.46 * size, 0.025, 16), 0x3f9a6a, { p: [POOL.x + x, y, POOL.z + z], paint: (px, py, pz) => blend([0x7ad08a, 0x2f7f5c], Math.hypot(px, pz) * 2) });
    if (!bloom) continue;
    for (const [ring, count, tall] of [[0.2, 8, 0.17], [0.11, 6, 0.2]]) {
      for (let k = 0; k < count; k++) {
        const a = (k / count) * TAU + ring;
        b.add(shapes.sphere(1, 7, 5), 0xffb8dc, { p: [POOL.x + x + Math.cos(a) * ring * size, y + tall * 0.62 * size, POOL.z + z + Math.sin(a) * ring * size], s: [0.075 * size, tall * size, 0.035 * size], r: [0, -a + Math.PI / 2, 0], order: 'YXZ', paint: (px, py) => blend([0xff7fc0, 0xffd6ec, 0xffffff], 0.5 + py * 0.5) });
      }
    }
    b.add(shapes.sphere(0.07 * size, 8, 6), 0xffe08a, { p: [POOL.x + x, y + 0.12 * size, POOL.z + z] });
  }
  return b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false });
}

function floraTexture() {
  const { size, count } = FLORA;
  const texture = paintedTexture(size * count, size, (ctx) => {
    ctx.clearRect(0, 0, size * count, size);
    const rand = makeRandom(8080);
    const stroke = (x0, y0, cx, cy, x1, y1, width, light) => {
      ctx.strokeStyle = `hsl(0 0% ${light}%)`;
      ctx.lineCap = 'round';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    };
    for (let i = 0; i < 24; i++) {
      const x = size * (0.34 + rand() * 0.32);
      const lean = (x / size - 0.5) * 2.2 + (rand() - 0.5) * 0.9;
      const tall = size * (0.45 + rand() * 0.5);
      const tip = x + lean * size * 0.3;
      ctx.fillStyle = `hsl(0 0% ${62 + rand() * 34}%)`;
      ctx.beginPath();
      ctx.moveTo(x - 6, size);
      ctx.quadraticCurveTo(x - 4 + lean * 8, size - tall * 0.6, tip, size - tall);
      ctx.quadraticCurveTo(x + 8 + lean * 8, size - tall * 0.55, x + 7, size);
      ctx.fill();
    }
    for (let k = 0; k < 7; k++) {
      const spread = (k - 3) / 3;
      const x0 = size * 1.5;
      const x1 = x0 + spread * size * 0.44;
      const y1 = size * (0.12 + Math.abs(spread) * 0.42);
      const cx = x0 + spread * size * 0.2;
      const cy = y1 - size * 0.05;
      stroke(x0, size, cx, cy, x1, y1, 3, 80);
      for (let t = 0.22; t < 0.98; t += 0.075) {
        const px = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const py = (1 - t) ** 2 * size + 2 * (1 - t) * t * cy + t * t * y1;
        for (const side of [-1, 1]) paintLeaf(ctx, px + side * 9 * (1.1 - t), py + 3, 15 * (1.15 - t), side * 0.6 + spread * 0.5 + (side < 0 ? Math.PI : 0), 64 + t * 32);
      }
    }
    for (let k = 0; k < 5; k++) {
      const x0 = size * (2.42 + k * 0.04);
      const x1 = size * (2.16 + k * 0.17);
      const y1 = size * (0.14 + (k % 2) * 0.16 + rand() * 0.06);
      stroke(x0, size, x0, size * 0.5, x1, y1, 4, 58);
      paintLeaf(ctx, x0 + (k - 2) * 12, size * 0.88, 30, -Math.PI / 2 + (k - 2) * 0.45, 60);
      for (let n = 0; n < 4; n++) paintFlower(ctx, x1 + (rand() - 0.5) * 26, y1 + n * 17, 15 - n, rand() * 6, 92 + rand() * 8);
    }
    for (let k = 0; k < 6; k++) paintLeaf(ctx, size * 3.5 + (k - 2.5) * 17, size * 0.8, 46, -Math.PI / 2 + (k - 2.5) * 0.34, 58 + k * 3);
    for (const [x, y, r] of [[3.3, 0.42, 30], [3.52, 0.24, 36], [3.72, 0.46, 28]]) {
      stroke(size * 3.5, size, size * x, size * 0.7, size * x, size * y, 4, 60);
      paintFlower(ctx, size * x, size * y, r, 0.4, 97);
      paintFlower(ctx, size * x, size * y, r * 0.55, 1, 100);
    }
  });
  texture.anisotropy = 4;
  return texture;
}

const GREENS = [0x1c5a46, 0x2f8456, 0x6aa66a];
const TINTS = { [FLORA.bell]: [[0x23684f, 0x6f88b4], [0x23684f, 0x8a78b0], [0x23684f, 0x68a8a4]], [FLORA.lily]: [[0x23684a, 0xa88a9c], [0x23684a, 0xaea482], [0x23684a, 0xa4b4ae]] };

function floraMesh(clock) {
  const foliage = new Foliage(FLORA.count);
  const rand = makeRandom(3131);
  const plantAt = (x, z, cell, size) => {
    size *= 0.62;
    const hues = TINTS[cell];
    const pair = hues ? hues[Math.floor(rand() * hues.length)] : null;
    const shade = rand() * 0.3;
    const low = pair ? new THREE.Color(pair[0]) : blend(GREENS, 0.08 + shade).clone();
    const high = pair ? new THREE.Color(pair[1]) : blend(GREENS, 0.5 + shade * 1.4).clone();
    const turn = rand() * Math.PI;
    for (const a of [turn, turn + Math.PI / 2]) {
      foliage.quad(new THREE.Vector3(x, CAVE.y + size * 0.47 - 0.02, z), new THREE.Vector3(Math.cos(a) * size * 0.55, 0, Math.sin(a) * size * 0.55), new THREE.Vector3(0, size * 0.5, 0), cell, [low, high], [0, 1.6]);
    }
  };
  const tryPlant = (x, z, cell, size, gap = 0.8) => {
    if (Math.hypot(x - CAVE.x, z - CAVE.z) > CAVE.walk + 0.4 || fromPool(x, z) < POOL.radius + 0.5 || streamGap(x, z) < STREAM_HALF + 0.12) return;
    if (pathGap(x, z) < 0.75 || !awayFromPlots(x, z, gap + 0.45) || !awayFromRocks(x, z, 0.02) || Math.hypot(x - PORTAL.x, z - PORTAL.z) < 2.4) return;
    if (CROSSINGS.some((spot) => Math.hypot(x - spot.x, z - spot.z) < 1.9)) return;
    plantAt(x, z, cell, size);
  };
  for (let i = 0; i < 760; i++) {
    const a = rand() * TAU;
    const reach = Math.sqrt(rand()) * CAVE.walk;
    const x = CAVE.x + Math.cos(a) * reach;
    const z = CAVE.z + Math.sin(a) * reach;
    if (ripple(x * 1.3, z * 1.3) < 0.36 + rand() * 0.3) continue;
    tryPlant(x, z, FLORA.grass, 0.3 + rand() * 0.34);
  }
  for (const rock of ROCKS) {
    for (let k = 0; k < 5; k++) {
      const a = rand() * TAU;
      tryPlant(rock.x + Math.cos(a) * (rock.r + 0.2), rock.z + Math.sin(a) * (rock.r + 0.2), [FLORA.fern, FLORA.grass, FLORA.fern, FLORA.lily][Math.floor(rand() * 4)], 0.5 + rand() * 0.45);
    }
  }
  for (let i = 2; i < STREAM.length - 1; i++) {
    for (const side of [-1, 1]) {
      const x = STREAM[i].x + (rand() - 0.5) * 0.7;
      const z = STREAM[i].z + side * (1.2 + rand() * 0.7);
      tryPlant(x, z, [FLORA.bell, FLORA.grass, FLORA.lily, FLORA.fern][Math.floor(rand() * 4)], 0.42 + rand() * 0.4);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = rand() * TAU;
    const reach = 5 + rand() * 13;
    const kind = rand() < 0.55 ? FLORA.bell : FLORA.lily;
    for (let k = 0; k < 6; k++) tryPlant(CAVE.x + Math.cos(a) * reach + (rand() - 0.5) * 1.9, CAVE.z + Math.sin(a) * reach + (rand() - 0.5) * 1.9, kind, 0.38 + rand() * 0.32);
  }
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * TAU;
    tryPlant(CAVE.x + Math.cos(a) * (CAVE.walk - rand() * 1.2), CAVE.z + Math.sin(a) * (CAVE.walk - rand() * 1.2), rand() < 0.6 ? FLORA.fern : FLORA.grass, 0.7 + rand() * 0.6);
  }
  return new THREE.Mesh(foliage.geometry(), windMaterial(floraTexture(), clock));
}

function vineTexture() {
  const { width, height, count } = VINE;
  return paintedTexture(width * count, height, (ctx) => {
    ctx.clearRect(0, 0, width * count, height);
    const rand = makeRandom(6161);
    for (let cell = 0; cell < count; cell++) {
      for (let strand = 0; strand < 2; strand++) {
        const x = width * (cell + 0.35 + strand * 0.3);
        const length = height * (0.98 - strand * 0.3);
        ctx.strokeStyle = '#bdbdbd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let y = 0; y <= length; y += 8) ctx.lineTo(x + Math.sin(y * 0.02 + strand * 2) * 10, y);
        ctx.stroke();
        for (let y = 4; y < length; y += 15) {
          const side = Math.floor(y / 15) % 2 ? 1 : -1;
          const taper = 1 - (y / length) * 0.5;
          const px = x + Math.sin(y * 0.02 + strand * 2) * 10 + side * 11 * taper;
          if (cell === VINE.bloom && rand() < 0.55) paintFlower(ctx, px, y, 14 * taper, rand() * 6, 95);
          else paintLeaf(ctx, px, y, 17 * taper, side * 0.8 + Math.PI / 2, 66 + rand() * 26);
        }
      }
    }
  });
}

function vineMesh(clock) {
  const foliage = new Foliage(VINE.count);
  const rand = makeRandom(9191);
  const hang = (x, top, z, length, width) => {
    const a = Math.atan2(z, x);
    const bloom = rand() < 0.45;
    const tones = [blend(bloom ? [0xb48aff, 0xffc4ec] : GREENS, 0.75).clone(), blend(GREENS, 0.2).clone()];
    foliage.quad(new THREE.Vector3(...at(x, top - length / 2, z)), new THREE.Vector3(-Math.sin(a) * width, 0, Math.cos(a) * width), new THREE.Vector3(0, length / 2, 0), bloom ? VINE.bloom : VINE.leaf, tones, [2.6, 0]);
  };
  for (let i = 0; i < 64; i++) {
    const a = rand() * TAU;
    const root = wallAt(a, 0.42 + rand() * 0.36);
    if (Math.sin(a) < -0.9) continue;
    hang(root.x, root.y + 0.15, root.z, Math.min(root.y - 1.6, 3.2 + rand() * 4.4), 0.42 + rand() * 0.22);
  }
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    hang(side * (2.5 + rand() * 3.4), 5 + rand() * 7.4, -16.4 + rand() * 0.5, 2 + rand() * 2.6, 0.4 + rand() * 0.2);
  }
  return new THREE.Mesh(foliage.geometry(), windMaterial(vineTexture(), clock));
}

function rootMesh(material) {
  const b = new Batch();
  const rand = makeRandom(515);
  for (let i = 0; i < 9; i++) {
    const a = 0.3 + i * 0.68 + rand() * 0.2;
    if (Math.sin(a) < -0.85 || Math.sin(a) > 0.95) continue;
    const spots = [0.86, 0.68, 0.48, 0.28, 0.1].map((lift, k) => wallAt(a + Math.sin(k * 1.7 + i) * 0.09, lift));
    b.add(taperedTube([...spots.map((spot) => at(spot.x * 0.985, spot.y * 0.985, spot.z * 0.985)), at(Math.cos(a) * (CAVE.walk - 0.9), -0.15, Math.sin(a) * (CAVE.walk - 0.9))], (t) => 0.12 + t * 0.24, { rings: 26, sides: 7 }), 0x4a3f5a, { paint: (x, y, z) => blend([0x4a4058, 0x6f6080, MOSS[1]], 0.45 + Math.sin(y * 2 + x + z) * 0.4) });
  }
  return b.mesh(material);
}

function fallTexture() {
  const texture = paintedTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(150, 226, 240, 0.42)';
    ctx.fillRect(0, 0, w, h);
    const rand = makeRandom(8855);
    for (let i = 0; i < 150; i++) {
      const x = rand() * w;
      const length = 40 + rand() * 150;
      const y = rand() * h;
      const width = 1 + rand() * 4.5;
      const veil = ctx.createLinearGradient(0, 0, 0, length);
      veil.addColorStop(0, 'rgba(240,255,255,0)');
      veil.addColorStop(0.5, `rgba(240,255,255,${0.2 + rand() * 0.45})`);
      veil.addColorStop(1, 'rgba(240,255,255,0)');
      ctx.fillStyle = veil;
      for (const shift of [0, -h]) {
        ctx.save();
        ctx.translate(x, y + shift);
        ctx.fillRect(0, 0, width, length);
        ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'destination-in';
    const edge = ctx.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(0.18, 'rgba(0,0,0,1)');
    edge.addColorStop(0.82, 'rgba(0,0,0,1)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function fallGeometry(width, forward) {
  const positions = [];
  const uvs = [];
  const index = [];
  for (let row = 0; row <= FALL.rows; row++) {
    const k = row / FALL.rows;
    const y = FALL.top + (WATER_LIFT - FALL.top) * k;
    const z = FALL.lip + (FALL.foot - FALL.lip) * Math.sqrt(k) + forward;
    const half = (width / 2) * (1 + 0.16 * k);
    for (const side of [-1, 1]) {
      positions.push(...at(side * half, y, z));
      uvs.push(side < 0 ? 0 : 1, 1 - k * 2);
    }
    if (row === 0) continue;
    const a = (row - 1) * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  return indexedGeometry(positions, uvs, index);
}

function streamTexture() {
  const texture = paintedTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3fa9bd';
    ctx.fillRect(0, 0, w, h);
    const rand = makeRandom(2323);
    for (let i = 0; i < 70; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const length = 24 + rand() * 60;
      ctx.strokeStyle = `rgba(215, 255, 250, ${0.12 + rand() * 0.42})`;
      ctx.lineWidth = 1 + rand() * 2.4;
      for (const shift of [0, -h]) {
        ctx.beginPath();
        ctx.moveTo(x, y + shift);
        ctx.bezierCurveTo(x + 7, y + shift + length * 0.3, x - 7, y + shift + length * 0.7, x + 2, y + shift + length);
        ctx.stroke();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function streamGeometry() {
  const positions = [];
  const uvs = [];
  const index = [];
  let run = 0;
  STREAM.forEach((spot, i) => {
    const before = STREAM[Math.max(0, i - 1)];
    const after = STREAM[Math.min(STREAM.length - 1, i + 1)];
    const dx = after.x - before.x;
    const dz = after.z - before.z;
    const length = Math.hypot(dx, dz);
    run += Math.hypot(spot.x - before.x, spot.z - before.z);
    const half = STREAM_HALF * 1.25;
    const y = CAVE.y + (i ? STREAM_DEPTH.water : WATER_LIFT * 0.4);
    for (const side of [-1, 1]) {
      positions.push(spot.x + (dz / length) * half * side, y, spot.z - (dx / length) * half * side);
      uvs.push(side < 0 ? 0 : 1, -run / 4);
    }
    if (!i) return;
    const a = (i - 1) * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  });
  return indexedGeometry(positions, uvs, index);
}

function poolTexture() {
  return paintedTexture(256, 256, (ctx, size) => {
    const c = size / 2;
    const deep = ctx.createRadialGradient(c, c * 0.5, 0, c, c, c);
    deep.addColorStop(0, '#d8ffff');
    deep.addColorStop(0.3, '#74dbe6');
    deep.addColorStop(1, '#2b8fa8');
    ctx.fillStyle = deep;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(235, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    for (let r = 14; r < c; r += 19) {
      ctx.beginPath();
      ctx.arc(c, c, r, 0, TAU);
      ctx.stroke();
    }
  });
}

function rayTexture() {
  return paintedTexture(256, 128, (ctx, w, h) => {
    const rand = makeRandom(4040);
    for (let i = 0; i < 26; i++) {
      const x = rand() * w;
      const width = 6 + rand() * 26;
      const fade = ctx.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0, `rgba(230,255,245,${0.25 + rand() * 0.4})`);
      fade.addColorStop(1, 'rgba(230,255,245,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(x, 0, width, h);
    }
  });
}

function portalFrame(material) {
  const b = new Batch();
  const { radius, tube, lift } = PORTAL_RING;
  const y = radius + lift;
  const z = PORTAL.z - CAVE.z;
  b.add(shapes.torus(radius, tube, 32), 0xc8d6cc, { p: at(0, y, z) });
  b.add(shapes.torus(radius + tube * 0.9, 0.045, 32), GILT, { p: at(0, y, z) });
  b.add(shapes.box(radius * 2 + 1.1, 0.24, 0.8), 0xc8d6cc, { p: at(0, 0.12, z) });
  for (const side of [-1, 1]) b.add(shapes.cone(0.22, 0.5, 8), JADE, { p: at(side * (radius + tube), 0.75, z) });
  return b.mesh(material);
}

export function createCaveScenery() {
  const group = new THREE.Group();
  const still = new THREE.Group();
  const clock = { value: 0 };
  const stone = toonMaterial({ vertexColors: true, emissive: 0x121e24 });
  const dome = domeMesh();
  const ground = groundMesh();
  const rocks = rockMesh(stone);
  const glow = glowMesh();
  still.add(dome, ground, rocks, rootMesh(stone), glow, lotusMesh(), portalFrame(stone), floraMesh(clock), vineMesh(clock));

  const current = streamTexture();
  still.add(new THREE.Mesh(streamGeometry(), new THREE.MeshBasicMaterial({ map: current, transparent: true, opacity: 0.9 })));
  freeze(still);

  const flows = [fallTexture(), fallTexture()];
  const falls = flows.map((map, i) => {
    const mesh = new THREE.Mesh(
      fallGeometry(FALL.width * (i ? 0.72 : 1), i ? 0.14 : 0),
      new THREE.MeshBasicMaterial({ map, transparent: true, opacity: i ? 0.6 : 0.92, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }),
    );
    mesh.renderOrder = 2 + i;
    return mesh;
  });

  const water = new THREE.Mesh(new THREE.CircleGeometry(POOL.radius, 40), new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(POOL.x, CAVE.y + WATER_LIFT, POOL.z);

  const mistMap = glowPoolTexture([[0, 0.8], [0.5, 0.3], [1, 0]]);
  const mists = [
    [0, 0.8, FALL.foot + 0.6, 5.6, 0.5],
    [-1.6, 0.5, FALL.foot + 1.6, 4.4, 0.3],
    [1.7, 0.5, FALL.foot + 1.4, 4.6, 0.3],
    [3.6, 0.2, -5, 5, 0.1],
    [-6, 0.2, 6.6, 5.5, 0.1],
    [-14.5, 0.3, 11.4, 6, 0.13],
  ].map(([x, y, z, size, opacity]) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistMap, color: 0xd8fbff, transparent: true, opacity, depthWrite: false }));
    sprite.position.set(...at(x, y, z));
    sprite.scale.set(size, size * 0.5, 1);
    sprite.renderOrder = 4;
    return { sprite, opacity };
  });

  const height = CAVE.height - 0.8;
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(RAY.top, RAY.bottom, height, 28, 1, true), additive({ map: rayTexture(), color: 0xc8ffe8, opacity: 0.2 }));
  ray.position.set(...at(0, height / 2, 0));

  const vortex = new THREE.Mesh(new THREE.CircleGeometry(PORTAL_RING.radius - 0.05, 36), additive({ map: swirlTexture(), opacity: 0.9 }));
  vortex.position.set(PORTAL.x, CAVE.y + PORTAL_RING.radius + PORTAL_RING.lift, PORTAL.z);
  vortex.userData.portal = true;

  const spirits = motes(150, CAVE.walk - 1, 0.3, 9, 0xaef5e0, 0.16, 41);
  spirits.points.position.set(CAVE.x, CAVE.y, CAVE.z);
  const spray = motes(46, 1.9, 0.2, 2.8, 0xe8ffff, 0.2, 57);
  spray.points.position.set(...at(0, 0, FALL.foot + 0.3));

  const lights = [
    [0x9ff0ff, 60, 26, 0, 5.5, FALL.foot + 3.4],
    [0xc8ffe4, 60, 28, 0, 8, 3],
    [0xb8a4ff, 26, 18, -13, 4.5, 1],
    [0x8ff0d8, 26, 18, 13, 4.5, 4],
    [0xffe2ac, 9, 9, 0, 2.4, PORTAL.z - CAVE.z - 1.2],
  ].map(([color, power, reach, x, y, z]) => {
    const light = pooledLight(color, power, reach, 1.6);
    light.position.set(...at(x, y, z));
    return light;
  });

  group.add(still, ...falls, water, ...mists.map(({ sprite }) => sprite), ray, vortex, spirits.points, spray.points, ...lights);

  return {
    group,
    clickables: [ground, dome, rocks, vortex],
    update(t, dt) {
      clock.value = t;
      flows.forEach((flow, i) => {
        flow.offset.y = (t * FALL.speed * (i ? 1.35 : 1)) % 1;
      });
      current.offset.y = (t * 0.16) % 1;
      water.rotation.z = t * 0.05;
      mists.forEach(({ sprite, opacity }, i) => {
        sprite.material.opacity = opacity * (0.8 + 0.2 * Math.sin(t * 1.1 + i * 2));
      });
      glow.material.color.setScalar(0.9 + 0.1 * Math.sin(t * 1.1));
      ray.material.opacity = 0.2 + 0.05 * Math.sin(t * 0.6);
      ray.rotation.y = t * 0.04;
      vortex.rotation.z = -t * 1.4;
      spirits.update(dt);
      spray.update(dt);
    },
  };
}

export function caveObstacles() {
  const boxes = [];
  const minY = CAVE.y - 1;
  const maxY = CAVE.y + 3;
  const segments = 64;
  const reach = CAVE.walk + 0.6;
  for (let i = 0; i < segments; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / segments) * TAU);
    const xs = [Math.cos(a), Math.cos(b)].map((c) => CAVE.x + c * reach);
    const zs = [Math.sin(a), Math.sin(b)].map((s) => CAVE.z + s * reach);
    boxes.push({ minX: Math.min(...xs) - 0.2, maxX: Math.max(...xs) + 0.2, minZ: Math.min(...zs) - 0.2, maxZ: Math.max(...zs) + 0.2, minY, maxY });
  }
  const strips = 8;
  const size = (POOL.radius * 2) / strips;
  for (let i = 0; i < strips; i++) {
    const z = -POOL.radius + (i + 0.5) * size;
    const half = Math.sqrt(POOL.radius ** 2 - z ** 2);
    boxes.push({ minX: POOL.x - half, maxX: POOL.x + half, minZ: POOL.z + z - size / 2, maxZ: POOL.z + z + size / 2, minY, maxY: CAVE.y + 0.8 });
  }
  boxes.push({ minX: CAVE.x - CLIFF.half, maxX: CAVE.x + CLIFF.half, minZ: CAVE.z - CAVE.radius, maxZ: CLIFF.z, minY, maxY: CAVE.y + 13 });
  return boxes;
}
