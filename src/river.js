import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { splitMesh } from './meshChunks.js';
import { Batch, canvasTexture, freeze, shade, shapes, toonMaterial, vertexMaterial } from './toon.js';
import { between, makeRandom } from './random.js';
import { earthMaterial, groundDecal, GROUND_LAYER, roundedRectGeometry } from './scenery.js';
import { FISHING, WORLD } from './config.js';
import { gameNow } from './clock.js';
import { createLanternGlow } from './lanternGlow.js';
import { BOAT_X, CROSSING, DOCK, DOCKS, DOCK_X, ISLE, SEGMENT, clearOfCrossing, dockX, inIsleSpan, isleNorth, isleSouth, laneSouth, nearDock, northBank, southBank } from './riverShape.js';
import { createFishZones } from './fishZones.js';
import { TIMBER, TIMBER_DARK } from './palette.js';

const SPAN = { x0: WORLD.x0 - 200, x1: WORLD.x1 + 200 };
const SPAN_SCALE = (SPAN.x1 - SPAN.x0) / 200;
const PATH = { x0: 44.4, x1: 46.6, z0: 39, bypassX0: 47.8, bypassX1: 49.8, bendZ0: 56, bendZ1: 58 };
const REACH = { x0: WORLD.x0 - 2, x1: WORLD.x1 + 2 };
const STEP = 1;
const ISLE_STEP = 0.5;
const FISH_PICK_RADIUS = 6;
const DROPS = 300;
const RING_SECONDS = 1.3;
const SPLASH_GROW = 4.5;
const RIPPLE_GROW = 2.2;
const RIPPLE_REACH = 2;
const REED = [0x7fa443, 0x9ab84a, 0x6a8a3a];
const PEBBLES = [0x9e9484, 0xb3ab99, 0x857c6c];
const FLOW_SPEED = 0.05;
const HYACINTHS = 30;
const DETAIL_CHUNK = 50;

function ribbon(x0, x1, edgeA, edgeB, step = STEP) {
  const positions = [];
  const uvs = [];
  const indices = [];
  let row = 0;
  for (let x = x0; x <= x1 + 1e-6; x += step, row++) {
    const a = edgeA(x);
    const b = edgeB(x);
    positions.push(x, 0, a, x, 0, b);
    uvs.push(x, -a, x, -b);
    if (row === 0) continue;
    const i = (row - 1) * 2;
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  for (let i = 0; i < geometry.attributes.normal.count; i++) geometry.attributes.normal.setXYZ(i, 0, 1, 0);
  geometry.computeBoundingSphere();
  return geometry;
}

function waterGeometry() {
  const north = (x) => northBank(x) - 0.3;
  const south = (x) => southBank(x) + 0.3;
  const strips = [
    ribbon(SPAN.x0, ISLE.x0, north, south),
    ribbon(ISLE.x0, ISLE.x1, north, (x) => Math.min(isleNorth(x) + 0.3, ISLE.z), ISLE_STEP),
    ribbon(ISLE.x0, ISLE.x1, (x) => Math.max(isleSouth(x) - 0.3, ISLE.z), south, ISLE_STEP),
    ribbon(ISLE.x1, SPAN.x1, north, south),
  ];
  const geometry = mergeGeometries(strips, false);
  for (const strip of strips) strip.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}

function flowTexture() {
  return canvasTexture(
    256,
    (ctx, s) => {
      const rand = makeRandom(5252);
      ctx.fillStyle = '#e4f1f7';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 90; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const len = 18 + rand() * 46;
        const light = rand() < 0.6;
        ctx.strokeStyle = light ? `rgba(255,255,255,${0.35 + rand() * 0.4})` : `rgba(120,165,190,${0.18 + rand() * 0.2})`;
        ctx.lineWidth = 1 + rand() * 2.2;
        ctx.lineCap = 'round';
        for (const dx of [-s, 0, s]) {
          for (const dy of [-s, 0, s]) {
            ctx.beginPath();
            ctx.moveTo(x + dx, y + dy);
            ctx.quadraticCurveTo(x + dx + len / 2, y + dy + (rand() - 0.5) * 6, x + dx + len, y + dy);
            ctx.stroke();
          }
        }
      }
    },
    [1 / 7, 1 / 7],
  );
}

function boat(b, z) {
  const hull = 0x6a4a2c;
  b.group([BOAT_X, 0, z], [0, 0.08, 0], () => {
    b.add(shapes.box(3.4, 0.35, 1.1), hull, { p: [0, 0.05, 0] });
    for (const side of [-1, 1]) {
      b.add(shapes.box(0.9, 0.35, 0.9), hull, { p: [side * 1.95, 0.12, 0], r: [0, 0, side * 0.35], s: [1, 1, 0.85] });
      b.add(shapes.box(3.6, 0.08, 0.08), TIMBER_DARK, { p: [0, 0.26, side * 0.55] });
    }
    b.add(shapes.box(3.2, 0.04, 0.95), 0x8a6a42, { p: [0, 0.2, 0] });
    b.add(new THREE.CylinderGeometry(0.62, 0.62, 1.4, 12, 1, true, 0, Math.PI), 0x9a7a4a, { p: [0.2, 0.22, 0], r: [0, 0, Math.PI / 2] });
    b.limb([1.6, 0.25, 0.2], [2.9, 1.6, 0.9], 0.03, 0xc8a868, { capsule: false, seg: 5 });
  });
}

function dock(b, { x0, x1, z0, z1 }) {
  const mid = (x0 + x1) / 2;
  let k = 0;
  for (let z = z0; z < z1; z += 0.32, k++) {
    b.add(shapes.box(x1 - x0, 0.06, 0.28), k % 2 ? 0x8a603a : TIMBER, { p: [(x0 + x1) / 2, 0.035, z + 0.14] });
  }
  for (const x of [x0 + 0.08, x1 - 0.08]) {
    b.add(shapes.box(0.1, 0.1, z1 - z0), TIMBER_DARK, { p: [x, -0.02, (z0 + z1) / 2] });
    for (let z = z0 + 1.2; z <= z1; z += 2) b.add(shapes.cylinder(0.09, 0.1, 1.2, 6), TIMBER_DARK, { p: [x, -0.45, z] });
    b.add(shapes.cylinder(0.07, 0.08, 1.6, 6), TIMBER_DARK, { p: [x, 0.8, z1 - 0.15] });
    b.add(shapes.box(0.35, 0.05, 0.05), TIMBER_DARK, { p: [x + (x < mid ? 0.12 : -0.12), 1.55, z1 - 0.15] });
  }
}

function shoreline(b, rand) {
  const scrap = new Batch();
  const skip = (x) => Math.abs(x - DOCK_X) < 5 || Math.abs(x - BOAT_X) < 3 || !clearOfCrossing(x, 1.5);
  for (let i = 0; i < 90 * SPAN_SCALE; i++) {
    const x = SPAN.x0 + 8 + rand() * (SPAN.x1 - SPAN.x0 - 16);
    if (skip(x)) continue;
    const north = rand() < 0.55;
    reeds(north && nearDock(x, 5) ? scrap : b, rand, x, north ? northBank(x) + 0.1 + rand() * 0.4 : southBank(x) - 0.1 - rand() * 0.4);
  }
  for (let i = 0; i < 140 * SPAN_SCALE; i++) {
    const x = SPAN.x0 + 4 + rand() * (SPAN.x1 - SPAN.x0 - 8);
    if (Math.abs(x - DOCK_X) < 2) continue;
    const north = rand() < 0.5;
    const z = north ? northBank(x) - 0.1 + rand() * 0.25 : southBank(x) - 0.15 + rand() * 0.25;
    pebble(north && nearDock(x, 2) ? scrap : b, rand, x, z, i);
  }
  for (let i = 0; i < 70; i++) {
    const x = ISLE.x0 + 3 + rand() * (ISLE.x1 - ISLE.x0 - 6);
    if (!clearOfCrossing(x, 1.5)) continue;
    const north = rand() < 0.55;
    reeds(b, rand, x, north ? isleNorth(x) - 0.1 - rand() * 0.4 : isleSouth(x) + 0.1 + rand() * 0.4);
  }
  for (let i = 0; i < 90; i++) {
    const x = ISLE.x0 + 1 + rand() * (ISLE.x1 - ISLE.x0 - 2);
    if (!clearOfCrossing(x)) continue;
    const north = rand() < 0.5;
    pebble(b, rand, x, north ? isleNorth(x) + 0.1 - rand() * 0.25 : isleSouth(x) - 0.1 + rand() * 0.25, i);
  }
}

function reeds(b, rand, x, z) {
  const blades = 4 + Math.floor(rand() * 4);
  for (let k = 0; k < blades; k++) {
    const h = 0.6 + rand() * 0.8;
    const a = rand() * Math.PI * 2;
    b.add(shapes.cone(0.025, h, 4), REED[k % REED.length], {
      p: [x + Math.cos(a) * 0.12, h / 2 - 0.05, z + Math.sin(a) * 0.12],
      r: [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2],
      flat: true,
    });
  }
}

function pebble(b, rand, x, z, i) {
  const r = 0.08 + rand() * 0.16;
  b.add(shapes.ico(r, 0), shade(PEBBLES[i % PEBBLES.length], 0.85 + rand() * 0.25), { p: [x, r * 0.25, z], s: [1.4, 0.55, 1.1], r: [0, rand() * 3, 0], flat: true });
}

let lanternMaterial = null;

const DOCK_LANTERNS = DOCKS.flatMap((item) => [
  [item.x0 + 0.22, 0xd8321e, item.z1],
  [item.x1 - 0.22, 0xf2b630, item.z1],
]);

function dockLanterns() {
  lanternMaterial ??= toonMaterial({ vertexColors: true, emissive: 0xff8a3a, emissiveIntensity: 0 });
  const b = new Batch();
  for (const [x, color, end] of DOCK_LANTERNS) {
    const z = end - 0.15;
    b.add(shapes.sphere(0.18, 10, 8), color, { p: [x, 1.25, z], s: [1, 1.25, 1] });
    b.add(shapes.cylinder(0.08, 0.09, 0.05, 8), 0xf2c14e, { p: [x, 1.48, z] });
    b.add(shapes.cylinder(0.09, 0.08, 0.05, 8), 0xf2c14e, { p: [x, 1.02, z] });
  }
  return b.mesh(lanternMaterial, { shadow: false });
}

function hyacinthGeometry() {
  const b = new Batch();
  const rand = makeRandom(6464);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.4;
    const r = 0.16 + rand() * 0.08;
    b.add(shapes.sphere(0.07, 8, 6), 0x9cc85a, { p: [Math.cos(a) * 0.1, 0.04, Math.sin(a) * 0.1], s: [1, 0.8, 1] });
    b.add(shapes.sphere(0.13, 10, 6), i % 2 ? 0x3f8a3a : 0x5fae48, {
      p: [Math.cos(a) * r, 0.16 + rand() * 0.06, Math.sin(a) * r],
      s: [0.9, 0.35, 1.15],
      r: [0, -a, 0.5],
      flat: true,
    });
  }
  b.add(shapes.cylinder(0.24, 0.28, 0.04, 10), 0x4f7a3a, { p: [0, 0, 0] });
  b.limb([0, 0.1, 0], [0.02, 0.48, 0.01], 0.015, 0x6aa242, { capsule: false, seg: 5 });
  for (let k = 0; k < 6; k++) {
    const a = k * 2.2;
    b.add(shapes.sphere(0.045, 6, 5), k % 2 ? 0xb58ad8 : 0x9a6ac8, { p: [0.02 + Math.cos(a) * 0.04, 0.32 + k * 0.035, 0.01 + Math.sin(a) * 0.04] });
  }
  return b.geometry();
}

function fishGeometry() {
  const b = new Batch();
  b.add(
    shapes.lathe([[0.001, 0], [0.018, 0.02], [0.04, 0.08], [0.058, 0.16], [0.06, 0.22], [0.05, 0.28], [0.028, 0.325], [0.001, 0.34]], 14),
    0xa8b6bc,
    { p: [0, 0, -0.17], r: [Math.PI / 2, 0, 0], s: [0.62, 1, 1] },
  );
  b.add(shapes.sphere(0.05, 10, 6), 0x4f6672, { p: [0, 0.03, 0.01], s: [0.55, 0.5, 3] });
  b.add(shapes.sphere(0.05, 10, 6), 0xe9eef0, { p: [0, -0.028, 0.03], s: [0.6, 0.45, 2.6] });
  b.add(shapes.box(0.008, 0.075, 0.05), 0x7f939c, { p: [0, 0.03, -0.205], r: [-0.7, 0, 0] });
  b.add(shapes.box(0.008, 0.075, 0.05), 0x7f939c, { p: [0, -0.03, -0.205], r: [0.7, 0, 0] });
  b.add(shapes.box(0.006, 0.05, 0.09), 0x5d7480, { p: [0, 0.068, 0.02], r: [-0.35, 0, 0] });
  for (const side of [-1, 1]) {
    b.add(shapes.box(0.04, 0.006, 0.03), 0x8fa3ab, { p: [side * 0.035, -0.02, 0.1], r: [0, 0, side * 0.5] });
    b.add(shapes.sphere(0.015, 8, 6), 0xffffff, { p: [side * 0.024, 0.014, 0.25] });
    b.add(shapes.sphere(0.009, 6, 4), 0x111111, { p: [side * 0.032, 0.014, 0.255] });
  }
  return b.geometry();
}

function edgeReach(x0, x1, edge, pick) {
  let value = pick === Math.min ? Infinity : -Infinity;
  for (let x = x0; x <= x1 + 1e-6; x += 0.2) value = pick(value, edge(x));
  return value;
}

function waterObstacles() {
  const boxes = [];
  const box = (x0, x1, minZ, maxZ) => boxes.push({ minX: x0, maxX: x1, minZ, maxZ, minY: -1, maxY: 2, water: true });
  const southChannel = (x0, x1) => box(x0, x1, edgeReach(x0, x1, isleSouth, Math.min), edgeReach(x0, x1, southBank, Math.max));
  const segment = (x0, x1) => {
    const north = edgeReach(x0, x1, northBank, Math.min);
    if (x1 <= ISLE.x0 || x0 >= ISLE.x1) return box(x0, x1, north, edgeReach(x0, x1, southBank, Math.max));
    box(x0, x1, north, edgeReach(x0, x1, isleNorth, Math.max));
    southChannel(x0, x1);
  };
  const crossingHalf = CROSSING.half + CROSSING.rail;
  const gaps = [
    ...DOCKS.map((item) => ({ x0: item.x0 - 0.1, x1: item.x1 + 0.1, fill: (x0, x1) => box(x0, x1, item.z1, edgeReach(x0, x1, southBank, Math.max)) })),
    { x0: CROSSING.x - crossingHalf, x1: CROSSING.x + crossingHalf, fill: southChannel },
  ];
  let x = REACH.x0;
  while (x < REACH.x1 - 1e-6) {
    const gap = gaps.find((g) => x >= g.x0 - 1e-6 && x < g.x1);
    if (gap) {
      gap.fill(gap.x0, gap.x1);
      x = gap.x1;
      continue;
    }
    const step = inIsleSpan(x) || inIsleSpan(x + SEGMENT) ? 1 : SEGMENT;
    const next = Math.min(x + step, REACH.x1, ...gaps.filter((g) => g.x0 > x + 1e-6).map((g) => g.x0));
    segment(x, next);
    x = next;
  }
  return boxes;
}

export function createRiver() {
  const zones = createFishZones(gameNow());
  const spots = zones.spots;
  const obstacles = waterObstacles();

  const group = new THREE.Group();
  const flow = flowTexture();
  const water = new THREE.Mesh(
    waterGeometry(),
    toonMaterial({ color: 0x4f9fc9, map: flow, transparent: true, opacity: 0.92 }),
  );
  water.position.y = 0.03;
  water.receiveShadow = true;
  group.add(water);
  const earth = earthMaterial();
  const banks = [
    groundDecal(ribbon(SPAN.x0, SPAN.x1, (x) => northBank(x) - 1.8, (x) => northBank(x) + 0.35), earth, GROUND_LAYER.earth, 0.012),
    groundDecal(ribbon(SPAN.x0, SPAN.x1, (x) => southBank(x) - 0.35, (x) => southBank(x) + 1.6), earth, GROUND_LAYER.earth, 0.012),
    groundDecal(ribbon(ISLE.x0, ISLE.x1, (x) => isleNorth(x) - 0.35, (x) => Math.min(isleNorth(x) + 1.8, ISLE.z), ISLE_STEP), earth, GROUND_LAYER.earth, 0.012),
    groundDecal(ribbon(ISLE.x0, ISLE.x1, (x) => Math.max(isleSouth(x) - 1.8, ISLE.z), (x) => isleSouth(x) + 0.35, ISLE_STEP), earth, GROUND_LAYER.earth, 0.012),
    groundDecal(roundedRectGeometry(PATH.bypassX0, PATH.z0, PATH.bypassX1, PATH.bendZ1, 0.5), earth, GROUND_LAYER.earth),
    groundDecal(roundedRectGeometry(PATH.x0, PATH.bendZ0, PATH.bypassX1, PATH.bendZ1, 0.5), earth, GROUND_LAYER.earth),
    groundDecal(roundedRectGeometry(PATH.x0, PATH.bendZ0, PATH.x1, northBank(DOCK_X) - 0.2, 0.5), earth, GROUND_LAYER.earth),
    ...DOCKS.filter((item) => item.path).map((item) => groundDecal(roundedRectGeometry(item.x0 - 0.3, item.path, item.x1 + 0.3, northBank(dockX(item)) - 0.2, 0.5), earth, GROUND_LAYER.earth)),
  ];
  group.add(...banks);
  const b = new Batch();
  for (const item of DOCKS) dock(b, item);
  boat(b, northBank(BOAT_X) + 2.6);
  shoreline(b, makeRandom(8181));
  const details = splitMesh(b.mesh(), DETAIL_CHUNK);
  group.add(...details, dockLanterns());
  const lanternGlow = createLanternGlow(DOCK_LANTERNS.map(([x, tint, end]) => ({ position: new THREE.Vector3(x, 1.25, end - 0.15), tint })));
  group.add(lanternGlow.object);
  let night = 0;

  const hyacinth = hyacinthGeometry();
  const floaters = Array.from({ length: HYACINTHS }, () => {
    const mesh = new THREE.Mesh(hyacinth, vertexMaterial());
    mesh.visible = false;
    mesh.receiveShadow = true;
    return mesh;
  });
  group.add(...floaters);
  freeze(group);

  const drifting = [];
  const spin = new THREE.Quaternion();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let spawnAt = 0;
  let clock = 0;

  const laneZ = (x, offset) => {
    const north = northBank(x);
    const south = laneSouth(x);
    const lo = north + 4.2;
    const hi = south - 1;
    let z = lo > hi ? (north + south) / 2 : Math.min(hi, Math.max(lo, (north + south) / 2 + offset));
    if (nearDock(x, 3)) z = Math.max(z, DOCK.z1 + 0.8);
    return z;
  };
  const spawn = (x) => {
    drifting.push({ x, offset: between(0.8, 2.4), speed: between(0.35, 0.6), turn: Math.random() * Math.PI * 2, spin: between(-0.25, 0.25), phase: Math.random() * Math.PI * 2, scale: between(0.8, 1.25) });
  };
  for (let i = 0; i < HYACINTHS / 2; i++) spawn(between(SPAN.x0 + 10, SPAN.x1 - 10));

  const fishMaterial = vertexMaterial();
  const fishShape = fishGeometry();
  const jumpers = Array.from({ length: FISHING.zones * 6 }, () => {
    const mesh = new THREE.Mesh(fishShape, fishMaterial);
    mesh.rotation.order = 'YXZ';
    mesh.visible = false;
    mesh.castShadow = false;
    group.add(mesh);
    return { mesh, t: -1, wait: 0, duration: 1, height: 0.6, travel: 0.8, from: new THREE.Vector3(), dir: new THREE.Vector3() };
  });
  const ringShape = new THREE.RingGeometry(0.12, 0.2, 24);
  ringShape.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: FISHING.zones * 16 }, () => {
    const mesh = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, depthWrite: false }));
    mesh.visible = false;
    mesh.renderOrder = 2;
    group.add(mesh);
    return { mesh, t: -1, grow: SPLASH_GROW, alpha: 0.75 };
  });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xdff2ff }), DROPS);
  drops.count = 0;
  drops.frustumCulled = false;
  drops.castShadow = false;
  group.add(drops);
  const flying = [];
  const dropMatrix = new THREE.Matrix4();
  group.matrixWorldAutoUpdate = true;

  function ring(x, z, grow, alpha) {
    const item = rings.find((candidate) => candidate.t < 0);
    if (!item) return;
    item.t = 0;
    item.grow = grow;
    item.alpha = alpha;
    item.mesh.position.set(x, 0.06, z);
    item.mesh.scale.setScalar(1);
    item.mesh.visible = true;
  }

  function ripple(spot) {
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.sqrt(Math.random()) * RIPPLE_REACH;
    const z = Math.max(spot.float.z - 0.4, spot.float.z + Math.sin(angle) * reach);
    ring(spot.float.x + Math.cos(angle) * reach, z, RIPPLE_GROW * between(0.7, 1.2), 0.45);
  }

  function splash(x, z, strength = 1) {
    ring(x, z, SPLASH_GROW * strength, 0.75);
    const count = Math.round(5 + strength * 8);
    for (let i = 0; i < count && flying.length < DROPS; i++) {
      const angle = Math.random() * Math.PI * 2;
      const out = between(0.3, 0.9) * strength;
      flying.push({ x, y: 0.06, z, vx: Math.cos(angle) * out, vy: between(1.2, 2.3) * strength, vz: Math.sin(angle) * out });
    }
  }

  function jump(spot) {
    const roll = Math.random();
    const count = roll < 0.2 ? 1 : roll < 0.5 ? 2 : roll < 0.75 ? 3 : roll < 0.92 ? 4 : 5;
    const angle = Math.random() * Math.PI * 2;
    const reach = between(0.3, 1.3);
    const cx = spot.float.x + Math.cos(angle) * reach;
    const cz = Math.max(spot.float.z - 0.4, spot.float.z + Math.sin(angle) * reach);
    const heading = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const jumper = jumpers.find((item) => item.t < 0 && item.wait <= 0);
      if (!jumper) return;
      const turn = heading + between(-0.6, 0.6);
      jumper.from.set(cx + between(-0.5, 0.5), 0, Math.max(spot.float.z - 0.4, cz + between(-0.5, 0.5)));
      jumper.dir.set(Math.sin(turn), 0, Math.cos(turn));
      jumper.duration = between(0.8, 1.15);
      jumper.height = between(0.55, 1.15);
      jumper.travel = between(0.6, 1.4);
      jumper.wait = i === 0 ? 0.001 : between(0.08, 0.4) * i;
      jumper.mesh.rotation.y = turn;
    }
  }

  function animateJumps(dt) {
    for (const spot of spots) {
      if (spot.fish <= 0) continue;
      if (clock >= spot.rippleAt) {
        spot.rippleAt = clock + between(0.4, 1.1);
        ripple(spot);
      }
      if (clock < spot.jumpAt) continue;
      spot.jumpAt = clock + between(1.2, 3.2);
      jump(spot);
    }
    for (const jumper of jumpers) {
      if (jumper.wait > 0) {
        jumper.wait -= dt;
        if (jumper.wait > 0) continue;
        jumper.wait = 0;
        jumper.t = 0;
        jumper.mesh.visible = true;
        splash(jumper.from.x, jumper.from.z, 0.9);
      }
      if (jumper.t < 0) continue;
      jumper.t += dt / jumper.duration;
      const k = Math.min(1, jumper.t);
      const { mesh, from, dir } = jumper;
      mesh.position.set(from.x + dir.x * jumper.travel * k, -0.15 + Math.sin(Math.PI * k) * jumper.height, from.z + dir.z * jumper.travel * k);
      mesh.rotation.x = -Math.cos(Math.PI * k) * 1.05;
      mesh.rotation.z = Math.sin(k * Math.PI * 6) * 0.25;
      if (jumper.t < 1) continue;
      jumper.t = -1;
      mesh.visible = false;
      splash(mesh.position.x, mesh.position.z, 1.15);
    }
    for (const ring of rings) {
      if (ring.t < 0) continue;
      ring.t += dt / RING_SECONDS;
      if (ring.t >= 1) {
        ring.t = -1;
        ring.mesh.visible = false;
        continue;
      }
      ring.mesh.scale.setScalar(1 + ring.t * ring.grow);
      ring.mesh.material.opacity = ring.alpha * (1 - ring.t);
    }
    let alive = 0;
    for (const drop of flying) {
      drop.vy -= 7 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.z += drop.vz * dt;
      if (drop.y < 0.03) continue;
      drops.setMatrixAt(alive, dropMatrix.makeTranslation(drop.x, drop.y, drop.z));
      flying[alive++] = drop;
    }
    flying.length = alive;
    drops.count = alive;
    if (alive) drops.instanceMatrix.needsUpdate = true;
  }

  return {
    obstacles,
    spots,
    setSnap: (fn) => zones.setSnap(fn),
    hasFish: (spot) => zones.hasFish(spot),
    restock: (minutes) => zones.refill(minutes),
    get hasRoom() {
      return zones.hasRoom;
    },
    get anglers() {
      return zones.anglers;
    },
    pick: (point, who) => zones.pick(point, who),
    berthFor: (who, spot, point) => zones.berthFor(who, spot, point),
    aim: (who, berth) => zones.aim(who, berth),
    hold: (who, berth) => zones.hold(who, berth),
    leave: (who) => zones.leave(who),
    take: (spot) => zones.take(spot),
    setNight(k) {
      night = k;
      if (lanternMaterial) lanternMaterial.emissiveIntensity = k * 1.8;
    },
    update(dt, minutes) {
      clock += dt;
      zones.refill(minutes);
      if (!group.parent) return;
      animateJumps(dt);
      lanternGlow.update(clock, night);
      flow.offset.x -= dt * FLOW_SPEED;
      flow.offset.y = Math.sin(clock * 0.35) * 0.015;
      if (clock >= spawnAt && drifting.length < HYACINTHS) {
        spawn(SPAN.x0 + 2);
        spawnAt = clock + between(14, 30);
      }
      let alive = 0;
      for (const item of drifting) {
        item.x += item.speed * dt;
        if (item.x > SPAN.x1 - 2) continue;
        item.turn += item.spin * dt;
        place.set(item.x, 0.03 + Math.sin(clock * 1.3 + item.phase) * 0.02, laneZ(item.x, item.offset));
        spin.setFromAxisAngle(UP, item.turn);
        floaters[alive].matrix.compose(place, spin, size.setScalar(item.scale));
        floaters[alive].matrixWorldNeedsUpdate = true;
        drifting[alive++] = item;
      }
      drifting.length = alive;
      floaters.forEach((mesh, i) => (mesh.visible = i < alive));
    },
    region(options) {
      return {
        id: 'river',
        name: 'Bến sông Hoài',
        bounds: { x0: WORLD.x0 - 10, z0: 66, x1: WORLD.x1 + 10, z1: 84 },
        staticNav: true,
        shore: { edge: northBank, reach: 12, hush: 6 },
        target(hit) {
          if (hit.object !== water) return null;
          const spot = zones.nearestFish(hit.point, FISH_PICK_RADIUS);
          const berth = spot && zones.berthFor(options.player, spot, hit.point);
          if (!berth) return null;
          return { kind: 'angle', spot, berth, index: `fish:${spot.id}`, x: berth.float.x, z: berth.float.z, stand: berth.stand };
        },
        blankTap(hit) {
          if (hit.object !== water) return null;
          return zones.nearestFish(hit.point, FISH_PICK_RADIUS) ? 'Chỗ này đông người rồi, tìm chỗ khác nhé!' : 'Chỗ này không có cá.';
        },
        actionFor() {
          return { id: 'fish', hint: 'hand' };
        },
        topOf(target) {
          return new THREE.Vector3(target.x, 0.7, target.z);
        },
        act(action, target) {
          return options.startFishing(target.spot, target.berth);
        },
        load() {
          return { group, clickables: [water, ...banks, ...details], obstacles: [] };
        },
      };
    },
  };
}
