import * as THREE from 'three';
import { motes } from './arenaIsland.js';
import { pooledLight } from './lightPool.js';
import { makeRandom } from './random.js';
import { freeze, shapes, toonMaterial } from './toon.js';
import { FIELD } from './trainPlaces.js';
import { CRYSTALS, SHROOMS, blockBatch, boulder, crystalCluster, glowShroom } from './trainStone.js';

const TAU = Math.PI * 2;
const MOODS = [
  { sky: [0x8a6a9a, 0x4a3a7a, 0x1e1a48, 0x0c0a24], floor: [0x8a7466, 0xb49a7c, 0x3a2e56], ring: 0xf0d8a0, gems: [0, 1, 2], spark: 0xd8c8ff, seed: 880, lights: [0xfff0d8, 0xb8a0ff, 0x8ad8ff] },
  { sky: [0x6ac0d8, 0x3a70b0, 0x1c3070, 0x0a1438], floor: [0x5a7c98, 0x9ac8d8, 0x24386c], ring: 0xc8f8ff, gems: [0, 0, 1], spark: 0xb8f4ff, seed: 921, lights: [0xe8faff, 0x8ab8ff, 0x80ffe8] },
  { sky: [0x5ab0a0, 0x2c6a80, 0x143858, 0x081a30], floor: [0x4c7068, 0x8ab09a, 0x183c50], ring: 0xb8ffe0, gems: [0, 1], spark: 0xa8ffe0, seed: 964, lights: [0xe8fff0, 0x6ad8ff, 0xffb0e8] },
  { sky: [0xd8643a, 0x8a2c34, 0x3c1428, 0x180814], floor: [0x6a4a4c, 0x9a6c5c, 0x2c1420], ring: 0xffb060, gems: [2, 2, 1], spark: 0xffa860, seed: 1007, lights: [0xffe0c0, 0xff7a40, 0xc080ff] },
  { sky: [0x6a2a9a, 0x341668, 0x160a3a, 0x07041a], floor: [0x3c2c5c, 0x6a4a98, 0x140c30], ring: 0xff8af0, gems: [1, 1, 0], spark: 0xffa0f4, seed: 1064, lights: [0xf0d8ff, 0xc060ff, 0xff70c8] },
];
const STAGE = 7.2;

function skyMesh(SKY) {
  const geometry = new THREE.SphereGeometry(FIELD.radius, 40, 24);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const tone = new THREE.Color();
  const next = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const k = Math.min(1, Math.max(0, points.getY(i) / FIELD.radius + 0.12)) * (SKY.length - 1);
    const at = Math.min(SKY.length - 2, Math.floor(k));
    tone.setHex(SKY[at]).lerp(next.setHex(SKY[at + 1]), k - at);
    colors.set([tone.r, tone.g, tone.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
}

function floorMesh({ floor, ring }) {
  const geometry = new THREE.CircleGeometry(FIELD.radius - 1, 72, 0, TAU).rotateX(-Math.PI / 2);
  const rings = new THREE.RingGeometry(0.01, FIELD.radius - 1, 72, 52).rotateX(-Math.PI / 2);
  geometry.dispose();
  const points = rings.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const tone = new THREE.Color();
  const mix = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const [x, z] = [points.getX(i), points.getZ(i)];
    const gap = Math.hypot(x, z);
    const wave = 0.5 + 0.25 * Math.sin(x * 0.8 + z * 0.5) + 0.25 * Math.sin(z * 1.1 - x * 0.4);
    tone.setHex(floor[0]).lerp(mix.setHex(floor[1]), wave * 0.7);
    if (Math.abs(gap - 5.1) < 0.24 || Math.abs(gap - 5.9) < 0.1) tone.setHex(ring);
    tone.lerp(mix.setHex(floor[2]), Math.min(1, Math.max(0, (gap - STAGE) / 6)));
    colors.set([tone.r, tone.g, tone.b], i * 3);
    points.setY(i, gap > STAGE ? (ridge(x, z) - 0.3) * Math.min(1, (gap - STAGE) / 5) * 1.2 : 0);
  }
  rings.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  rings.computeVertexNormals();
  return new THREE.Mesh(rings, toonMaterial({ vertexColors: true, emissive: 0x2a2030 }));
}

const ridge = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.55 + Math.sin(z * 0.6) * 1.4);

function buildField(mood) {
  const group = new THREE.Group();
  group.position.set(FIELD.x, FIELD.y, FIELD.z);
  group.visible = false;
  const rand = makeRandom(mood.seed);
  const { body, glow } = blockBatch();
  for (let i = 0; i < 34; i++) {
    const angle = (i / 34) * TAU + rand() * 0.14;
    const reach = 9 + rand() * 9;
    const at = [Math.cos(angle) * reach, 0.2, Math.sin(angle) * reach];
    const size = 0.7 + rand() * 1.5;
    boulder(body, rand, at, size, { flat: [1, 1 + rand() * 1.8, 1] });
    if (rand() < 0.5) crystalCluster(glow, rand, [at[0] * 0.9, 0.1, at[2] * 0.9], 1 + rand() * 1.9, CRYSTALS[mood.gems[i % mood.gems.length]], 6);
    else for (let k = 0; k < 2; k++) glowShroom(body, glow, rand, [at[0] * 0.88 + rand(), 0, at[2] * 0.88 + rand()], 0.5 + rand() * 0.8, SHROOMS[i % 3]);
  }
  const islands = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * TAU + 0.3;
    const piece = blockBatch();
    boulder(piece.body, rand, [0, 0, 0], 0.9 + rand() * 0.8, { flat: [1.2, 0.8, 1.2] });
    piece.body.add(shapes.cone(0.9, 1.6, 7), 0x5c5166, { p: [0, -0.9, 0], r: [Math.PI, 0, 0], flat: true });
    crystalCluster(piece.glow, rand, [0, 0.55, 0], 0.9, CRYSTALS[mood.gems[i % mood.gems.length]], 4);
    const island = new THREE.Group();
    island.add(piece.body.mesh(toonMaterial({ vertexColors: true, emissive: 0x201830 }), { shadow: false }), piece.glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false }));
    const reach = 13 + rand() * 6;
    island.position.set(Math.cos(angle) * reach, 5 + rand() * 5, Math.sin(angle) * reach);
    return { island, lift: island.position.y, seed: rand() * 9 };
  });
  const still = new THREE.Group();
  still.add(skyMesh(mood.sky), floorMesh(mood), body.mesh(toonMaterial({ vertexColors: true, emissive: 0x201830 }), { shadow: false }), glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false }));
  freeze(still);
  const sparks = motes(90, 12, 0.2, 8, mood.spark, 0.14, 77);
  const lights = [
    [mood.lights[0], 60, 24, -2, 7, 5],
    [mood.lights[1], 34, 20, 6, 5, -6],
    [mood.lights[2], 26, 18, -7, 4, -5],
  ].map(([color, power, reach, x, y, z]) => {
    const light = pooledLight(color, power, reach, 1.5);
    light.position.set(x, y, z);
    return light;
  });
  group.add(still, sparks.points, ...islands.map(({ island }) => island), ...lights);
  return {
    group,
    update(t, dt) {
      sparks.update(dt);
      for (const { island, lift, seed } of islands) {
        island.position.y = lift + Math.sin(t * 0.6 + seed) * 0.35;
        island.rotation.y = t * 0.06 + seed;
      }
    },
  };
}

export function createTrainFields() {
  const built = new Map();
  const group = new THREE.Group();
  let current = null;
  return {
    group,
    show(zone) {
      if (!built.has(zone)) {
        built.set(zone, buildField(MOODS[zone]));
        group.add(built.get(zone).group);
      }
      current = built.get(zone);
      current.group.visible = true;
    },
    hide() {
      if (current) current.group.visible = false;
      current = null;
    },
    update: (t, dt) => current?.update(t, dt),
  };
}
