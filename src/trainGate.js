import * as THREE from 'three';
import { additive, motes, swirlTexture } from './arenaIsland.js';
import { createLanternGlow } from './lanternGlow.js';
import { pooledLight } from './lightPool.js';
import { makeRandom } from './random.js';
import { freeze, shapes } from './toon.js';
import { TRAIN_NAME, gateObstacles } from './trainPlaces.js';
import { terrainHeight } from './terrain.js';
import { CRYSTALS, SHROOMS, blockBatch, boulder, crystalCluster, glowShroom, torch } from './trainStone.js';
import { plaqueBoard } from './village.js';

const LOOKS = [
  { rock: [0x8f867c, 0xa0968a, 0x7c7670, 0x9a8f80], moss: 0x7aa850, seed: 7402, gems: [0, 1, 2], huge: 0.6, shrooms: 7, mouth: 0x1c1428, swirl: 0xffc890, mote: 0xffd9a0, light: 0xffb870, sign: 0x4a3424 },
  { rock: [0x7a8ca4, 0x93a5ba, 0x66788f, 0x8698b4], moss: 0x8fc0c8, seed: 3318, gems: [0, 1, 0], huge: 1.9, shrooms: 0, mouth: 0x10203c, swirl: 0x9fe4ff, mote: 0xbff0ff, light: 0x8adfff, sign: 0x24405e },
  { rock: [0x6f8a84, 0x5f7c7a, 0x86a098, 0x587068], moss: 0x4f9a5a, seed: 5527, gems: [0], huge: 0.5, shrooms: 12, mouth: 0x0c2a30, swirl: 0x8affe0, mote: 0xa8ffe0, light: 0x80ffd8, sign: 0x1e4a48 },
  { rock: [0x5a4a4c, 0x6c5654, 0x483a40, 0x766058], moss: null, seed: 9043, gems: [2], huge: 1.3, shrooms: 0, lava: true, mouth: 0x2c0c0a, swirl: 0xff8a50, mote: 0xff9a50, light: 0xff7a38, sign: 0x4e1c16 },
  { rock: [0x3a2e58, 0x4c3c72, 0x2c2246, 0x5a4886], moss: null, seed: 6161, gems: [1, 1, 0], huge: 1.6, shrooms: 0, mouth: 0x0c0420, swirl: 0xd070ff, mote: 0xf0a0ff, light: 0xb860ff, sign: 0x2c1a54, roots: true },
];
const MOUTH = { half: 1.3, height: 2.7 };
const TORCHES = [[-2.15, 1.25], [2.15, 1.25]];

function hill(look) {
  const rand = makeRandom(look.seed);
  const { body, glow } = blockBatch();
  const rock = (x, y, z, r, flat = [1, 0.9, 1]) => boulder(body, rand, [x, y, z], r, { tones: look.rock, flat, moss: look.moss });
  for (const s of [-1, 1]) {
    rock(s * 2.35, 0.7, -0.1, 1.15);
    rock(s * 2.2, 2, -0.35, 1);
    rock(s * 1.5, 3.25, -0.3, 0.95);
    rock(s * 3.9, 0.8, -1.2, 1.5);
    rock(s * 3.3, 2.3, -1.6, 1.5);
    rock(s * 4.4, 0.6, -2.9, 1.3);
    rock(s * 2.4, 3.7, -2.3, 1.5);
    rock(s * 3.1, 1.3, -3.9, 1.6);
  }
  rock(0, 3.85, -0.35, 1.15, [1.5, 0.75, 1]);
  rock(0, 4.5, -2.1, 1.9, [1.3, 0.75, 1]);
  rock(0.3, 2, -4, 2.2, [1.3, 1, 0.8]);
  if (look.roots) for (const [x, y, z, r] of [[-3.6, -1.2, -3.4, 2], [3.6, -1.2, -3.4, 2], [0, -1.4, -4.2, 2.4], [-1.9, -2.4, -5, 2], [2, -2.4, -5, 2], [-4.6, -0.8, -1.8, 1.6], [4.6, -0.8, -1.8, 1.6]]) rock(x, y, z, r, [1.1, 1.1, 1]);
  for (const s of [-1, 1]) {
    body.add(shapes.cone(0.55, 1.15, 9), look.rock[1], { p: [s * 1.35, 4.75, -0.45], r: [0, 0, -s * 0.32], s: [1, 1, 0.6] });
    body.add(shapes.cone(0.32, 0.72, 8), 0xf0a890, { p: [s * 1.33, 4.68, -0.14], r: [0, 0, -s * 0.32], s: [1, 1, 0.35] });
  }
  const gem = (i) => CRYSTALS[look.gems[i % look.gems.length]];
  [[-3.3, 0.75, 1.1], [3.5, 0.6, 0.9], [-5, -0.9, 0.9], [4.9, -1.1, 1.2]].forEach(([x, z, size], i) => crystalCluster(glow, rand, [x, 0, z], size * Math.max(1, look.huge), gem(i), 6));
  if (look.huge > 1) [[-2.5, 2.9, 0.3], [2.9, 3.1, -0.1], [-3.4, 3.5, -1.2], [3.8, 2.9, -1.2], [0.9, 5.3, -1.4]].forEach(([x, y, z], i) => crystalCluster(glow, rand, [x, y, z], 0.75 * look.huge, gem(i + 1), 5));
  for (let i = 0; i < look.shrooms; i++) {
    const s = i % 2 ? 1 : -1;
    glowShroom(body, glow, rand, [s * (2.6 + rand() * 2.7), 0, 1 + rand() * 0.9], 0.35 + rand() * 0.5, SHROOMS[i % 3]);
  }
  if (look.lava) for (const [x, y, z, r] of [[-2.75, 1.35, -0.1, 0.66], [2.75, 1.4, -0.1, 0.68], [-2.25, 2.75, -0.15, 0.62], [2.3, 2.75, -0.15, 0.62], [-3.5, 1.5, -0.65, 0.72], [3.6, 1.55, -0.7, 0.72], [0.75, 4.05, -0.75, 0.9], [-0.9, 4.05, -0.75, 0.9]]) boulder(glow, rand, [x, y, z], r, { tones: [0xff6a24, 0xff8434, 0xff7a2e] });
  for (const [x, z] of TORCHES) torch(body, glow, [x, 0, z]);
  body.add(shapes.rounded(MOUTH.half * 2 + 0.5, 0.12, 1.5, 0.05), 0xb9ae9c, { p: [0, 0.03, 0.75] });
  return [body.mesh(), glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false })];
}

export function createTrainGate({ zone, onEnter }) {
  const { no, gate, levels: [low, high] } = zone;
  const look = LOOKS[no];
  const ground = terrainHeight(gate.stand.x, gate.stand.z);
  const door = { kind: 'trainGate', id: 'trainGate', index: `trainGate:${no}`, x: gate.x, z: gate.z, stand: gate.stand };
  let built = null;
  return {
    id: `trainGate${no}`,
    name: zone.name,
    bounds: { x0: gate.x - 6, z0: gate.z - 6, x1: gate.x + 6, z1: gate.z + 5 },
    staticNav: true,
    obstacles: gateObstacles(gate, ground),
    target: (hit) => (built?.clickables.includes(hit.object) ? door : null),
    actionFor: () => ({ id: 'visit', hint: 'hand' }),
    topOf: () => new THREE.Vector3(gate.x, ground + 5.6, gate.z),
    act() {
      onEnter(zone);
      return null;
    },
    load() {
      if (built) return built;
      const group = new THREE.Group();
      group.position.set(gate.x, ground, gate.z);
      const [rocks, gems] = hill(look);
      const mouth = new THREE.Mesh(new THREE.PlaneGeometry(MOUTH.half * 2 + 0.9, MOUTH.height + 0.5), new THREE.MeshBasicMaterial({ color: look.mouth }));
      mouth.position.set(0, MOUTH.height / 2 + 0.1, -0.16);
      const sign = plaqueBoard([zone.name.toUpperCase(), `${TRAIN_NAME} · Lv ${low}–${high}`], { bg: look.sign, fg: '#ffe2a8', border: 0xd8b45a });
      sign.mesh.scale.setScalar(1.25);
      sign.mesh.position.set(0, 3.15, 1.12);
      const still = new THREE.Group();
      still.add(rocks, gems, mouth, sign.mesh);
      freeze(still);
      const swirl = new THREE.Mesh(new THREE.CircleGeometry(MOUTH.half, 32), additive({ map: swirlTexture(), color: look.swirl, opacity: 0.85 }));
      const veil = new THREE.Group();
      veil.scale.y = MOUTH.height / (MOUTH.half * 2);
      veil.position.set(0, MOUTH.height / 2, -0.06);
      veil.add(swirl);
      const sparks = motes(26, 1.6, 0.1, 3.2, look.mote, 0.16, 31);
      sparks.points.position.z = 0.9;
      const halo = createLanternGlow(TORCHES.map(([x, z]) => ({ position: new THREE.Vector3(x, 1.72, z), tint: 0xff9a40, intensity: 0.7 })), { rays: false });
      const light = pooledLight(look.light, 9, 9, 2);
      light.position.set(0, 2, 1.6);
      group.add(still, veil, sparks.points, halo.object, light);
      built = {
        group,
        clickables: [rocks, mouth, swirl],
        update(t, dt = 0) {
          swirl.rotation.z = -t * 1.1;
          halo.update(t, 0.7);
          sparks.update(dt);
        },
      };
      return built;
    },
  };
}
