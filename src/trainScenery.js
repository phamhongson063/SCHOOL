import * as THREE from 'three';
import { additive, motes, swirlTexture } from './arenaIsland.js';
import { createLanternGlow } from './lanternGlow.js';
import { pooledLight } from './lightPool.js';
import { makeRandom } from './random.js';
import { freeze, shapes, toonMaterial } from './toon.js';
import { ROOMY, TRAIN_Y, roofAt, slantAt, wallReach } from './trainPlaces.js';
import { dressRoof } from './trainRoof.js';
import { CRYSTALS, SHROOMS, blockBatch, boulder, crystalCluster, glowShroom, ridgeAt, torch } from './trainStone.js';

const TAU = Math.PI * 2;
const DOME = { around: 168, up: 30, rough: 0.1 };
const SIDES = { count: 18, depth: 3.4, blind: 0.62 };
const GROUND = { x: 51, z: 40 };
const LOOKS = [
  { wall: [0x8a7488, 0x5c4c68, 0x3a3048, 0x241d34], soil: { base: 0x7a6858, pale: 0xa08a70, dark: 0x4e4250, moss: 0x5e8a50 }, glow: [0x1c1624, 0x18121a], gems: [0, 1, 2], clusters: 0.34, huge: 1, ring: { x: 0.9, z: -3.6, radius: 2.9 }, mote: 0xffd9a0, portal: 0xffe2b0, seed: 5150, lights: [[0xffd2a0, 46, 0, 7], [0xffb070, 40, 0.9, -4], [0x9ab8ff, 30, -9, -6], [0xc8a0ff, 26, 9, -8]] },
  { wall: [0x6a9ab8, 0x3c6490, 0x2a3c70, 0x1a2250], soil: { base: 0x54708a, pale: 0x8ab4c8, dark: 0x2c3c5c, moss: 0x4a9a9a }, glow: [0x101c30, 0x0e1a28], gems: [0, 0, 1], clusters: 0.8, huge: 1.9, mote: 0xaef0ff, portal: 0xa8f0ff, seed: 6021, lights: [[0xa0e8ff, 50, 0, 7], [0x8ab8ff, 44, 0, -4], [0xb8a0ff, 34, -9, -5], [0x80ffe8, 30, 9, -7]] },
  { wall: [0x4a8a88, 0x2c5c6c, 0x1c3a54, 0x12243c], soil: { base: 0x4c6658, pale: 0x86a088, dark: 0x24404a, moss: 0x4a9a62 }, glow: [0x0c1c20, 0x0c181a], gems: [0, 1], clusters: 0.18, huge: 0.8, mote: 0xa8ffe0, portal: 0xb0ffe8, seed: 7344, lights: [[0x9affe0, 46, 0, 8], [0x6ad8ff, 54, 0.4, -1.4], [0xffb0e8, 26, -10, -5], [0xa0ffb8, 26, 10, -6]] },
  { wall: [0x8a4a40, 0x5a2c34, 0x3a1c28, 0x200e18], soil: { base: 0x5a4248, pale: 0x8a6a60, dark: 0x2e1c24, moss: 0x8a4630 }, glow: [0x24100e, 0x1e0e0c], gems: [2, 2, 1], clusters: 0.45, huge: 1.5, lava: true, mote: 0xff9a50, portal: 0xffa868, seed: 8190, lights: [[0xffa070, 50, 0, 7], [0xff6a30, 56, 0, -8], [0xff8a50, 30, -9, -2], [0xc080ff, 24, 9, -6]] },
  { wall: [0x5a3a90, 0x35206a, 0x1c1046, 0x0a0622], soil: { base: 0x3e3064, pale: 0x7454a4, dark: 0x1a1238, moss: 0x8a3a9a }, glow: [0x160a2a, 0x120822], gems: [1, 1, 0], clusters: 0.55, huge: 1.7, mote: 0xffa8f4, portal: 0xf0a0ff, seed: 9377, lights: [[0xe0b8ff, 52, 0, 7], [0xb060ff, 48, 0, -5], [0xff78d0, 32, -9, -4], [0x70a8ff, 30, 9, -6]] },
];
const COLUMNS = [0.42, 1.02, 2.06, 2.5, 3.14, 3.62, 4.1, 4.95, 5.35, 5.72];
const TORCH_ANGLES = [1.41, 1.73, 2.6, 0.5, 3.3, 6.05, 4.15, 5.25];
const smooth = (from, to, value) => {
  const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

function domeMesh(zone, { wall, glow }) {
  const { around, up, rough } = DOME;
  const positions = [];
  const colors = [];
  const index = [];
  const tone = new THREE.Color();
  const next = new THREE.Color();
  for (let j = 0; j <= up; j++) {
    const lift = Math.sin((j / up) * (Math.PI / 2));
    const flat = Math.cos((j / up) * (Math.PI / 2)) ** 0.62;
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * TAU;
      const reach = wallReach(zone, angle);
      const [x, z] = [Math.cos(angle) * flat * reach, Math.sin(angle) * flat * reach];
      const ridge = ridgeAt(x * 0.06, lift * 1.6, z * 0.06);
      const swell = 1 + rough * ridge;
      positions.push(x * (1 + (swell - 1) * 0.7), roofAt(zone, x, z) * swell, z * (1 + (swell - 1) * 0.7));
      const k = lift * (wall.length - 1);
      const at = Math.min(wall.length - 2, Math.floor(k));
      tone.setHex(wall[at]).lerp(next.setHex(wall[at + 1]), k - at).multiplyScalar(0.72 + ridge * 0.55);
      colors.push(tone.r, tone.g, tone.b);
    }
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) {
    const a = j * (around + 1) + i;
    index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  indexed.setIndex(index);
  const geometry = indexed.toNonIndexed();
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, toonMaterial({ vertexColors: true, emissive: glow[0], side: THREE.FrontSide }));
}

function groundMesh(zone, { wall, soil, glow, lava }) {
  const cells = lava ? 260 : 170;
  const geometry = new THREE.PlaneGeometry(GROUND.x * 2, GROUND.z * 2, cells, Math.round((cells * GROUND.z) / GROUND.x)).rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const tone = new THREE.Color();
  const mix = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const [x, z] = [points.getX(i), points.getZ(i)];
    const angle = Math.atan2(z, x);
    const inside = (wallReach(zone, angle) - Math.hypot(x, z)) / slantAt(zone, angle);
    const wave = 0.5 + 0.25 * Math.sin(x * 0.7 + z * 0.4) + 0.25 * Math.sin(z * 0.9 - x * 0.33 + 1.2);
    const { lake } = zone;
    const wet = lake ? Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) : 9;
    points.setY(i, (wave - 0.5) * 0.04 + smooth(-3, 1.8, -inside) * 1.1 - smooth(1.8, 5, -inside) * 2 - (1 - smooth(0.72, 1, wet)) * 0.9);
    tone.setHex(soil.base).lerp(mix.setHex(soil.pale), smooth(0.55, 0.95, wave) * 0.6);
    tone.lerp(mix.setHex(soil.moss), smooth(0.62, 0.9, 0.5 + 0.5 * Math.sin(x * 0.5 - z * 0.8 + 2)) * 0.45);
    const path = Math.abs(x - Math.sin(z * 0.28) * 1.4);
    tone.lerp(mix.setHex(soil.pale), (1 - smooth(0.7, 1.7, path)) * 0.55);
    tone.lerp(mix.setHex(soil.dark), smooth(-6.5, 0, -inside) * 0.8);
    tone.lerp(mix.setHex(0xe8dcb0), smooth(0.92, 1.02, wet) * (1 - smooth(1.04, 1.24, wet)) * 0.6);
    if (lava) tone.lerp(mix.setHex(0xff7a2a), smooth(0.9, 0.99, 1 - Math.abs(Math.sin(x * 0.62 + Math.sin(z * 0.8) * 1.3) * Math.cos(z * 0.45 - x * 0.22))) * 0.9);
    tone.lerp(mix.setHex(wall[3]), smooth(-0.6, 1.8, -inside));
    colors.set([tone.r, tone.g, tone.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, toonMaterial({ vertexColors: true, emissive: glow[1] }));
}

function voidShell(zone, { wall }) {
  return new THREE.Mesh(new THREE.SphereGeometry(zone.radius * 2.4, 24, 16), new THREE.MeshBasicMaterial({ color: wall[3], side: THREE.BackSide, fog: false }));
}

const torchSpots = (zone) => TORCH_ANGLES.map((angle) => {
  const reach = wallReach(zone, angle) - 3.1 * slantAt(zone, angle);
  return [Math.cos(angle) * reach, Math.sin(angle) * reach];
});

function archway(body, rand, x, z) {
  for (let i = 0; i < 15; i++) {
    const a = -0.25 + ((Math.PI + 0.5) * i) / 14;
    boulder(body, rand, [x + Math.cos(a) * 1.75, 1.65 + Math.sin(a) * 1.75, z], 0.42 + rand() * 0.14, { flat: [1, 1, 0.9] });
  }
}

function rocksAndLights(zone, look, torches) {
  const rand = makeRandom(look.seed);
  const { body, glow } = blockBatch();
  const moss = look.soil.moss;
  const sides = Array.from({ length: SIDES.count }, () => blockBatch());
  const sideOf = (angle) => sides[Math.round((((angle % TAU) + TAU) % TAU) / (TAU / SIDES.count)) % SIDES.count];
  const gem = () => CRYSTALS[look.gems[Math.floor(rand() * look.gems.length)]];
  for (const { x, z, r } of zone.rocks) {
    boulder(body, rand, [x - zone.x, r * 0.35, z - zone.z], r * 1.08, { moss: rand() < 0.5 ? moss : null });
    if (rand() < look.clusters * 0.6) crystalCluster(glow, rand, [x - zone.x + r * 0.9, 0, z - zone.z + r * 0.5], 0.5 + rand() * 0.5 * look.huge, gem());
  }
  for (let i = 0; i < 118; i++) {
    const angle = rand() * TAU;
    const nearDoor = Math.abs(Math.atan2(Math.sin(angle - Math.PI / 2), Math.cos(angle - Math.PI / 2))) < 0.16;
    const reach = wallReach(zone, angle) - (1.1 - rand() * 0.9) * slantAt(zone, angle);
    const at = [Math.cos(angle) * reach, 0.2, Math.sin(angle) * reach];
    if (nearDoor) continue;
    const side = sideOf(angle);
    boulder(side.body, rand, at, 0.6 + rand() * 1.1, { flat: [1, 0.9 + rand() * 0.9, 1] });
    if (rand() < look.clusters) crystalCluster(side.glow, rand, [at[0] * 0.93, 0.15, at[2] * 0.93], (0.8 + rand() * 1.1) * look.huge, gem(), 6);
    else if (rand() < 0.6 && !look.lava) for (let k = 0; k < 3; k++) glowShroom(side.body, side.glow, rand, [at[0] * 0.91 + (rand() - 0.5) * 0.8, 0.05, at[2] * 0.91 + (rand() - 0.5) * 0.8], 0.3 + rand() * 0.45, SHROOMS[i % 3]);
  }
  for (let i = 0; i < COLUMNS.length; i++) {
    const angle = COLUMNS[i] + (rand() - 0.5) * 0.12;
    const reach = wallReach(zone, angle) - 1.5 * slantAt(zone, angle);
    const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    const tall = roofAt(zone, x * 0.96, z * 0.96) + 1;
    const wide = 0.9 + rand() * 0.6;
    const { body: shaft, glow: gleam } = sideOf(angle);
    for (let k = 0; k <= 9; k++) {
      const waist = 0.5 + 0.9 * Math.abs(k / 9 - 0.45);
      boulder(shaft, rand, [x + (rand() - 0.5) * 0.3, (tall * k) / 9, z + (rand() - 0.5) * 0.3], wide * waist * 1.5, { tones: [look.wall[0], look.wall[1], look.wall[1]], flat: [1, Math.max(1, tall / (9 * wide * waist)) * 0.8, 1], moss: k === 1 && !look.lava ? moss : null });
    }
    if (rand() < look.clusters + 0.2) crystalCluster(gleam, rand, [x * 0.95, 0.1, z * 0.95], 1 + rand() * look.huge, gem(), 5);
  }
  const roof = dressRoof({ zone, look, body, glow, rand });
  if (zone.lake) {
    const { x, z, rx, rz } = zone.lake;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * TAU + rand() * 0.2;
      const at = [x + Math.cos(angle) * (rx + 0.25), 0.02, z + Math.sin(angle) * (rz + 0.25)];
      if (i % 3 === 0) glowShroom(body, glow, rand, at, 0.4 + rand() * 0.4, SHROOMS[i % 3]);
      else boulder(body, rand, at, 0.22 + rand() * 0.25, { flat: [1.2, 0.6, 1] });
    }
  }
  if (zone.lair) {
    const [x, z] = [zone.lair.x - zone.x, zone.lair.z - zone.z];
    for (let i = 0; i < 7; i++) {
      const angle = Math.PI + 0.35 + (i / 6) * (Math.PI - 0.7);
      const at = [x + Math.cos(angle) * 4.4, 0, z + Math.sin(angle) * 3.6];
      body.add(shapes.cone(0.34, 2.2 + rand() * 1.3, 7), 0xd8c8b0, { p: [at[0], 1, at[2]], r: [Math.sin(angle) * -0.3, 0, Math.cos(angle) * 0.3], flat: true });
      crystalCluster(glow, rand, [at[0] * 0.98, 0, at[2]], 0.8 + rand() * 0.7, CRYSTALS[2], 5);
    }
  }
  for (const [x, z] of torches) torch(body, glow, [x, 0, z]);
  archway(sideOf(Math.PI / 2).body, rand, 0, zone.exit.z - zone.z + 0.15);
  const stone = toonMaterial({ vertexColors: true, emissive: look.glow[1] });
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  return {
    shine,
    roof,
    middle: [body.mesh(stone), glow.mesh(shine, { shadow: false })],
    rim: sides.flatMap((side, i) => {
      const angle = (i * TAU) / SIDES.count;
      return [[side.body, stone], [side.glow, shine]].filter(([batch]) => batch.parts.length).map(([batch, material]) => ({ mesh: batch.mesh(material, { shadow: batch === side.body }), angle }));
    }),
  };
}

function portal(z, turn, color, mark) {
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.45, 36), additive({ map: swirlTexture(), color, opacity: 0.9 }));
  vortex.position.set(0, 1.65, z);
  vortex.rotation.y = turn;
  Object.assign(vortex.userData, mark);
  const back = new THREE.Mesh(new THREE.CircleGeometry(1.6, 30), new THREE.MeshBasicMaterial({ color: 0x1c1420 }));
  back.rotation.y = turn;
  back.position.set(0, 1.65, z + (turn ? 0.06 : -0.06));
  back.raycast = () => {};
  return { vortex, back };
}

function lakeMesh({ x, z, rx, rz }) {
  const geometry = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const colors = [];
  const tone = new THREE.Color();
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    tone.setHex(i ? 0x6af0e0 : 0x1c6a98);
    colors.push(tone.r, tone.g, tone.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false }));
  mesh.scale.set(rx, 1, rz);
  mesh.position.set(x, -0.12, z);
  const rings = Array.from({ length: 4 }, (_, i) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd8fff6, transparent: true, opacity: 0, depthWrite: false }));
    ring.position.set(x + [-2.4, 2.2, 0.6, -0.8][i], -0.1, z + [0.8, -1.2, 1.9, -2][i]);
    return ring;
  });
  for (const part of [mesh, ...rings]) part.raycast = () => {};
  return { parts: [mesh, ...rings], update: (t) => rings.forEach((ring, i) => {
    const k = (t * 0.28 + i * 0.27) % 1;
    ring.scale.setScalar(0.3 + k * 1.9);
    ring.material.opacity = (1 - k) * 0.5;
  }) };
}

function pickFloor() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GROUND.x * 2, GROUND.z * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false }));
  floor.position.y = 0.02;
  return floor;
}

export function createTrainScenery(zone) {
  const look = LOOKS[zone.no];
  const torches = torchSpots(zone);
  const group = new THREE.Group();
  group.position.set(zone.x, TRAIN_Y, zone.z);
  const still = new THREE.Group();
  const { shine, middle, rim, roof } = rocksAndLights(zone, look, torches);
  const solid = [voidShell(zone, look), domeMesh(zone, look), groundMesh(zone, look), ...middle, ...rim.map(({ mesh }) => mesh)];
  if (look.ring) {
    const { x, z, radius } = look.ring;
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.13, radius + 0.13, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe0c890, transparent: true, opacity: 0.5, depthWrite: false }));
    ring.position.set(x * ROOMY, 0.045, z * ROOMY);
    solid.push(ring);
  }
  for (const mesh of solid) mesh.raycast = () => {};
  const floor = pickFloor();
  still.add(...solid, floor);
  freeze(still);
  const door = portal(zone.exit.z - zone.z + 0.1, Math.PI, look.portal, { trainDoor: true });
  const lake = zone.lake ? lakeMesh(zone.lake) : null;
  const sparks = motes(260, zone.radius + 2, 0.3, 10, look.mote, 0.13, 61 + zone.no);
  const halo = createLanternGlow(torches.map(([x, z]) => ({ position: new THREE.Vector3(x, 1.72, z), tint: 0xff9a40, intensity: 0.8 })), { rays: false });
  const lights = look.lights.map(([color, power, x, z], i) => {
    const light = pooledLight(color, power * 1.75, i < 2 ? 54 : 42, 1.4);
    light.position.set(x * ROOMY * (i < 2 ? 1 : 1.35), i < 2 ? 8 : 6.4, z * ROOMY * 1.1);
    return light;
  });
  group.add(still, door.back, door.vortex, ...(lake?.parts ?? []), ...roof.parts, sparks.points, halo.object, ...lights);
  return {
    group,
    clickables: [floor, door.vortex],
    update(t, dt, { x, z }) {
      const facing = Math.atan2(z - zone.z, x - zone.x);
      const buried = Math.hypot(x - zone.x, z - zone.z) > wallReach(zone, facing) - SIDES.depth * slantAt(zone, facing);
      for (const { mesh, angle } of rim) mesh.visible = !buried || Math.cos(angle - facing) < Math.cos(SIDES.blind);
      door.vortex.rotation.z = t * 1.2;
      shine.color.setScalar(0.92 + 0.08 * Math.sin(t * 1.3));
      lake?.update(t);
      roof.update(t);
      halo.update(t, 1);
      sparks.update(dt);
    },
  };
}
