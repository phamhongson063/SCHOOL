import * as THREE from 'three';
import { Batch, SERIF, freeze, paintedTexture, shapes, toonMaterial } from './toon.js';
import { additive, motes, swirlTexture } from './arenaIsland.js';
import { pooledLight } from './lightPool.js';
import { makeRandom } from './random.js';
import { terrainHeight } from './terrain.js';
import { GATE, SPIRIT_NAME } from './spiritPlaces.js';

const ROCK = [0x8f8b82, 0x7f7c75, 0x9a968c, 0x6f7a6c];
const MOSS = 0x5f9a52;
const MOUTH = { half: 1.15, height: 2.7, z: 0.1 };
const PLAQUE = { width: 1.9, height: 0.62, y: 3.35, z: 1.02 };
const LAMP = { x: 2.7, z: 1.7 };

function gateMesh() {
  const b = new Batch();
  const rand = makeRandom(9966);
  const stone = () => ROCK[Math.floor(rand() * ROCK.length)];
  const rock = (x, y, z, size, s = [1, 0.9, 1]) => b.add(shapes.ico(size, 0), stone(), { p: [x, y, z], s, r: [rand() * 3, rand() * 3, rand() * 3], flat: true });
  for (const side of [-1, 1]) {
    rock(side * 2.15, 0.5, 0, 1.25);
    rock(side * 2.1, 1.7, -0.1, 1.1);
    rock(side * 1.85, 2.9, -0.2, 1.05);
    rock(side * 3.4, 0.4, -0.7, 1.3);
    rock(side * 3.2, 1.9, -1.3, 1.4);
    rock(side * 4.6, 0.6, -1.7, 1.2);
    rock(side * 2.3, 3.7, -1.7, 1.5);
  }
  rock(0, 3.75, -0.2, 1.2, [1.7, 0.75, 1]);
  rock(0, 4.7, -1.5, 1.7, [1.5, 0.8, 1]);
  rock(0, 2.2, -2.7, 2.3, [1.4, 1.2, 0.8]);
  for (const [x, y, z, size] of [[-1.7, 3.9, 0.3, 0.55], [1.2, 4.5, 0.1, 0.6], [2.8, 2.9, -0.4, 0.5], [-3.2, 2.9, -0.6, 0.6]]) b.add(shapes.ico(size, 1), MOSS, { p: [x, y, z], s: [1.4, 0.4, 1.1], flat: true });
  b.add(shapes.box(MOUTH.half * 2 + 0.5, 0.14, 1.5), 0xb3ab99, { p: [0, 0.05, 0.7] });
  b.add(shapes.box(PLAQUE.width + 0.18, PLAQUE.height + 0.16, 0.12), 0x5a3a22, { p: [0, PLAQUE.y, PLAQUE.z - 0.07] });
  for (const side of [-1, 1]) {
    const x = side * LAMP.x;
    b.add(shapes.box(0.4, 0.14, 0.4), 0x8a8273, { p: [x, 0.07, LAMP.z] });
    b.add(shapes.box(0.18, 0.7, 0.18), 0xb3ab99, { p: [x, 0.48, LAMP.z] });
    b.add(shapes.box(0.36, 0.07, 0.36), 0x8a8273, { p: [x, 0.86, LAMP.z] });
    b.add(shapes.cone(0.34, 0.26, 4), 0x8a8273, { p: [x, 1.3, LAMP.z], r: [0, Math.PI / 4, 0] });
  }
  return b.mesh(toonMaterial({ vertexColors: true }));
}

function lampMesh() {
  const b = new Batch();
  for (const side of [-1, 1]) b.add(shapes.box(0.26, 0.28, 0.26), 0x9ff5e2, { p: [side * LAMP.x, 1.03, LAMP.z] });
  return b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false });
}

function plaqueMesh() {
  const map = paintedTexture(384, 126, (ctx, w, h) => {
    ctx.fillStyle = '#2f4a44';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#bff5e2';
    ctx.font = `900 ${h * 0.72}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('仙洞', w / 2, h * 0.53);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PLAQUE.width, PLAQUE.height), new THREE.MeshBasicMaterial({ map }));
  mesh.position.set(0, PLAQUE.y, PLAQUE.z);
  return mesh;
}

function gateObstacles(ground) {
  const box = (x0, x1, z0, z1) => ({ minX: GATE.x + x0, maxX: GATE.x + x1, minZ: GATE.z + z0, maxZ: GATE.z + z1, minY: ground - 1, maxY: ground + 5 });
  return [box(-4.6, -1.4, -2.4, 0.7), box(1.4, 4.6, -2.4, 0.7), box(-1.6, 1.6, -3.6, -0.1), box(-LAMP.x - 0.2, -LAMP.x + 0.2, LAMP.z - 0.2, LAMP.z + 0.2), box(LAMP.x - 0.2, LAMP.x + 0.2, LAMP.z - 0.2, LAMP.z + 0.2)];
}

export function createSpiritGate({ onEnter }) {
  const ground = terrainHeight(GATE.stand.x, GATE.stand.z);
  let built = null;
  const door = { kind: 'spiritGate', id: 'spiritGate', index: 'spiritGate', x: GATE.x, z: GATE.z, stand: GATE.stand };
  return {
    onwardTarget: { ...door, onward: true },
    region: {
      id: 'spiritGate',
      name: SPIRIT_NAME,
      bounds: { x0: GATE.x - 6, z0: GATE.z - 5, x1: GATE.x + 6, z1: GATE.z + 6 },
      staticNav: true,
      obstacles: gateObstacles(ground),
      target(hit) {
        return built?.clickables.includes(hit.object) ? door : null;
      },
      actionFor() {
        return { id: 'visit', hint: 'hand' };
      },
      topOf() {
        return new THREE.Vector3(GATE.x, ground + 4.6, GATE.z);
      },
      act(action, target) {
        onEnter(target.onward);
        return null;
      },
      load() {
        if (built) return built;
        const group = new THREE.Group();
        group.position.set(GATE.x, ground, GATE.z);
        const still = new THREE.Group();
        const body = gateMesh();
        still.add(body, lampMesh(), plaqueMesh());
        const mouth = new THREE.Mesh(new THREE.PlaneGeometry(MOUTH.half * 2 + 0.6, MOUTH.height + 0.3), new THREE.MeshBasicMaterial({ color: 0x0d2a30 }));
        mouth.position.set(0, MOUTH.height / 2, MOUTH.z - 0.04);
        still.add(mouth);
        const swirl = new THREE.Mesh(new THREE.CircleGeometry(MOUTH.half, 32), additive({ map: swirlTexture(), color: 0x9ff5e2, opacity: 0.85 }));
        const veil = new THREE.Group();
        veil.scale.y = MOUTH.height / (MOUTH.half * 2);
        veil.position.set(0, MOUTH.height / 2, MOUTH.z);
        veil.add(swirl);
        const sparks = motes(34, 1.5, 0.1, 3.4, 0xaef5e0, 0.18, 88);
        sparks.points.position.z = 0.9;
        const light = pooledLight(0x9ff5e2, 9, 9, 2);
        light.position.set(0, 1.7, 1.3);
        freeze(still);
        group.add(still, veil, sparks.points, light);
        built = {
          group,
          clickables: [body, mouth, swirl],
          update(t, dt = 0) {
            swirl.material.opacity = 0.75 + 0.15 * Math.sin(t * 1.7);
            swirl.rotation.z = -t * 1.1;
            sparks.update(dt);
          },
        };
        return built;
      },
    },
  };
}
