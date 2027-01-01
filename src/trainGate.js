import * as THREE from 'three';
import { additive, motes } from './arenaIsland.js';
import { createLanternGlow } from './lanternGlow.js';
import { pooledLight } from './lightPool.js';
import { makeRandom } from './random.js';
import { runSlowly } from './slowJobs.js';
import { Batch, freeze, toonMaterial } from './toon.js';
import { carveName } from './trainCarving.js';
import { DRESS, POOL, archway, brazier, fallGeometry, fallTexture, flagstones, flameGeometry, floatingShards } from './trainGateDress.js';
import { hillMesh, sculptHill } from './trainGateRock.js';
import { gateObstacles } from './trainPlaces.js';
import { createPortal } from './trainPortal.js';
import { terrainHeight } from './terrain.js';

const LOOKS = [
  {
    dress: 'mossy', seed: 7402, cracks: 0.5,
    rock: [[-1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [0.3, 1.5, -2.9, 3.5, 2.7, 1.6], [-2.95, 1.7, -1.5, 1.55, 2.8, 1.5], [-4.1, 0.6, -0.75, 1.15, 1.35, 1.2], [3, 1.2, -1.5, 1.75, 2.45, 1.65], [4.35, 0.35, -0.9, 1, 1.15, 1.25], [0.25, 3.9, -0.95, 2.5, 0.95, 1.4], [-1.3, 4.3, -2.1, 1.8, 1.15, 1.4], [-2.35, 0.3, 0.25, 0.55, 0.6, 0.5], [2.55, 0.25, 0.3, 0.6, 0.5, 0.45]],
    tones: [0x554c4a, 0x8a7d70, 0xb5a794], moss: [0x3d6a30, 0x7fae48], blocks: [0xa79a86, 0x94887a, 0xb5a892],
    rune: 0xffd890, portal: { deep: 0x140a24, tint: 0xa878e0, core: 0xffe0b0 }, mote: 0xffe0a0, light: 0xffb870, flame: { outer: 0xff8a2a, inner: 0xffe890 },
    name: { ink: 0xffe9b0, cut: 0x4a3c30, edge: 0xfff0d8 }, metal: 0x4a4038,
  },
  {
    dress: 'crystal', seed: 3318, cracks: 0.45,
    rock: [[-1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [0, 1.6, -2.9, 3.4, 2.9, 1.6], [-2.9, 1.4, -1.5, 1.5, 2.3, 1.5], [-4.2, 0.5, -0.9, 1, 1.2, 1.2], [2.95, 1.6, -1.5, 1.6, 2.7, 1.55], [4.35, 0.5, -1.1, 1, 1.5, 1.3], [0, 3.85, -0.95, 2.5, 0.85, 1.35], [1.2, 4.5, -2, 1.8, 1.1, 1.3], [2.4, 0.3, 0.25, 0.5, 0.6, 0.5]],
    tones: [0x40506a, 0x70849e, 0xa9bccf], moss: [0xb9d4e4, 0xeaf6fc], mossy: 0.62, blocks: [0x8fa4bc, 0x7c92ae, 0xa5b8cc],
    rune: 0xaef0ff, portal: { deep: 0x061430, tint: 0x4aa8f0, core: 0xe8fbff }, mote: 0xbff0ff, light: 0x8adfff, flame: { outer: 0x48b0ff, inner: 0xdcfaff },
    name: { ink: 0xc8f4ff, cut: 0x24384e, edge: 0xf4fbff }, metal: 0x6c8098,
  },
  {
    dress: 'moonlit', seed: 5527, cracks: 0.25,
    rock: [[-1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [-0.2, 1.5, -2.9, 3.5, 2.6, 1.6], [-2.95, 1.5, -1.5, 1.6, 2.45, 1.55], [-4.2, 0.45, -0.8, 1.05, 1.05, 1.2], [3.05, 1.45, -1.55, 1.7, 2.5, 1.5], [4.4, 0.5, -1.2, 1, 1.4, 1.2], [0, 3.85, -0.95, 2.45, 0.85, 1.35], [0.4, 4.3, -2.1, 2.1, 0.9, 1.3], [-2.4, 0.25, 0.3, 0.55, 0.5, 0.45]],
    tones: [0x35504e, 0x5f7f7a, 0x96b2a6], moss: [0x2c6a52, 0x6ab58a], mossy: 0.52, blocks: [0x86a69c, 0x74948c, 0x9cbaae],
    rune: 0xa0ffe4, portal: { deep: 0x04202a, tint: 0x38c0b0, core: 0xf2ffe8 }, mote: 0xb8ffe8, light: 0x80ffd8, flame: { outer: 0x38d8b8, inner: 0xe8fff0 },
    name: { ink: 0xe6ffd8, cut: 0x1c3a38, edge: 0xe4f6ea }, metal: 0x4c6a62,
  },
  {
    dress: 'infernal', seed: 9043, cracks: 1, glow: 0xff4a10,
    rock: [[-1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [0, 1.6, -2.9, 3.4, 2.9, 1.6], [-2.85, 1.6, -1.6, 1.5, 2.7, 1.45], [2.85, 1.35, -1.6, 1.5, 2.4, 1.45], [0, 3.95, -0.95, 2.5, 0.95, 1.4], [-0.4, 4.6, -2, 1.9, 1.1, 1.4], [-4.2, 0.4, -2, 1, 1.2, 1.4], [4.2, 0.4, -2, 1, 1, 1.4]],
    tones: [0x2a2022, 0x4c3e3e, 0x7e6660], moss: null, blocks: [0x5e4c48, 0x4c3e3c, 0x705a52],
    rune: 0xff9a40, portal: { deep: 0x240604, tint: 0xf0501c, core: 0xffe8a0 }, mote: 0xffa050, light: 0xff7a38, flame: { outer: 0xff5a18, inner: 0xffe070 },
    name: { ink: 0xffb050, cut: 0x140c0c, edge: 0xa08478 }, metal: 0x3a3234,
  },
  {
    dress: 'voidborn', seed: 6161, cracks: 0.75, glow: 0x8a5cff, low: -3.6, lean: 0.25,
    rock: [[-1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [1.85, 3.1, -0.75, 1.05, 0.95, 1.05], [0, 1.5, -2.9, 3.4, 2.9, 1.6], [-2.85, 1.5, -1.5, 1.45, 2.6, 1.45], [2.9, 1.3, -1.5, 1.55, 2.3, 1.5], [-4.1, 0.4, -1.3, 1, 1.5, 1.3], [4.2, 0.3, -1.3, 1, 1.3, 1.3], [0.1, 3.85, -0.95, 2.4, 0.85, 1.35], [0.3, 4.4, -2.1, 1.9, 1, 1.3], [-3.3, -1.5, -2.9, 2, 1.9, 1.7], [3.3, -1.5, -2.9, 2, 1.9, 1.7], [0, -1.6, -3.4, 2.6, 2, 1.5]],
    tones: [0x232831, 0x4a525f, 0x8c96a6], moss: null, blocks: [0xa4adbb, 0x8f99a9, 0xb9c1cc],
    rune: 0x6a3cf0, portal: { deep: 0x030a1e, tint: 0x3f86e8, core: 0xf6fbff }, mote: 0xd8e6ff, light: 0xb8ccff, flame: { outer: 0x9a6cff, inner: 0xf4f0ff },
    name: { ink: 0xe4dcff, cut: 0x10141c, edge: 0xc8d2e0 }, metal: 0x4a5260,
  },
];
const BRAZIERS = [[-2.3, 1.3], [2.25, 1.3]];
const BOWL = 1.3;
const bright = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

function* raise(look) {
  const rand = makeRandom(look.seed + 1);
  const hill = sculptHill(look);
  const rock = yield* hillMesh(hill, look);
  const [body, glow] = [new Batch(), new Batch()];
  archway(body, glow, rand, { tones: look.blocks, rune: look.rune, moss: look.moss?.[1], broken: 0.2 });
  flagstones(body, rand, look.blocks, look.moss?.[1]);
  for (const at of BRAZIERS) brazier(body, at, { stone: look.blocks[1], iron: look.metal });
  yield;
  DRESS[look.dress]({ hill, body, glow, rand });
  yield;
  return { hill, rock, trim: body.mesh(toonMaterial({ vertexColors: true, side: THREE.DoubleSide })), gems: glow.mesh(bright(), { shadow: false }) };
}

function flames(look) {
  return BRAZIERS.map(([x, z]) => {
    const b = new Batch();
    flameGeometry(b, look.flame);
    const mesh = b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false });
    mesh.position.set(x, BOWL, z);
    return mesh;
  });
}

function waters(hill) {
  const map = fallTexture();
  const fall = new THREE.Mesh(fallGeometry(hill), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 30), new THREE.MeshBasicMaterial({ color: 0x1d6a6c }));
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(POOL.rx, POOL.rz, 1);
  pool.position.set(POOL.x, 0.07, POOL.z);
  const ripples = [0, 1, 2].map(() => new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 28), additive({ color: 0xa8fff0 })));
  const group = new THREE.Group();
  group.add(fall, pool, ...ripples);
  for (const ripple of ripples) {
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(3.25, 0.09, 1);
  }
  return {
    group,
    update(t) {
      map.offset.y = (t * 0.55) % 1;
      ripples.forEach((ripple, i) => {
        const k = (t * 0.45 + i / 3) % 1;
        ripple.scale.set(0.12 + k * 0.72, 0.1 + k * 0.42, 1);
        ripple.material.opacity = 0.5 * (1 - k);
      });
    },
  };
}

function orbit() {
  const b = new Batch();
  floatingShards(b, makeRandom(404));
  const mesh = b.mesh(bright(), { shadow: false });
  return { group: mesh, update: (t) => mesh.position.set(0, 0.12 * Math.sin(t * 0.8), 0.05 * Math.sin(t * 0.5)) };
}

const LIVELY = { moonlit: ({ hill }) => waters(hill), voidborn: orbit };

export function createTrainGate({ zone, onEnter }) {
  const { no, gate } = zone;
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
      const clickables = [];
      let animate = null;
      const job = runSlowly(raise(look), ({ hill, rock, trim, gems }) => {
        const portal = createPortal(look.portal);
        const title = carveName(zone.name.replace(/^Động /, ''), look.name);
        const still = new THREE.Group();
        still.add(rock, trim, gems, portal.mesh, title);
        freeze(still);
        const fires = flames(look);
        const lively = LIVELY[look.dress]?.({ hill });
        const sparks = motes(26, 1.6, 0.1, 3.2, look.mote, 0.16, 31);
        sparks.points.position.z = 0.9;
        const halo = createLanternGlow(BRAZIERS.map(([x, z]) => ({ position: new THREE.Vector3(x, BOWL + 0.28, z), tint: look.flame.outer, intensity: 0.75 })), { rays: false, warmth: 0.15 });
        const light = pooledLight(look.light, 9, 9, 2);
        light.position.set(0, 2, 2);
        group.add(still, ...fires, sparks.points, halo.object, light);
        if (lively) group.add(lively.group);
        clickables.push(rock, trim, gems, portal.mesh, title);
        animate = (t, dt) => {
          portal.update(t);
          fires.forEach((fire, i) => {
            const beat = Math.sin(t * 9 + i * 2) * 0.07 + Math.sin(t * 15.7 + i) * 0.05;
            fire.scale.set(1 - beat * 0.5, 1 + beat, 1 - beat * 0.5);
            fire.rotation.y = t * 0.9 + i;
          });
          lively?.update(t);
          halo.update(t, 0.7);
          sparks.update(dt);
        };
      });
      built = { group, clickables, job, update: (t, dt = 0) => animate?.(t, dt) };
      return built;
    },
  };
}
