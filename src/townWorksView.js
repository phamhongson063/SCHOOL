import * as THREE from 'three';
import { makeRandom } from './random.js';
import { Batch, freeze, shapes } from './toon.js';
import { townWorks } from './townWorks.js';

const RANGE = 45;
const BAR = { width: 2.2, height: 0.2, y: 4.9 };
const SMOKE = { count: 6, rise: 3.2, seconds: 3.6 };
const WOOD = [0x6b4a30, 0x84603f, 0x523723];
const TILE = 0x8a4a2e;

function debris(seed) {
  const b = new Batch();
  const rand = makeRandom(seed);
  for (let i = 0; i < 9; i++) b.add(shapes.rounded(0.16 + rand() * 0.08, 0.05, 0.8 + rand() * 0.7, 0.015), WOOD[i % WOOD.length], { p: [(rand() - 0.5) * 1, 0.06 + i * 0.035, (rand() - 0.5) * 0.6], r: [(rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.3] });
  for (let i = 0; i < 12; i++) b.add(shapes.rounded(0.22, 0.03, 0.17, 0.012), TILE, { p: [(rand() - 0.5) * 1.7, 0.03 + rand() * 0.12, (rand() - 0.5) * 1.3], r: [(rand() - 0.5) * 0.9, rand() * Math.PI, (rand() - 0.5) * 0.9] });
  return b.mesh();
}

export function createTownWorksView(scene, sites) {
  const smokeShape = new THREE.SphereGeometry(1, 10, 8);
  const smokeMaterial = new THREE.MeshBasicMaterial({ color: 0x6a6460, transparent: true, opacity: 0.34, depthWrite: false });
  const plane = new THREE.PlaneGeometry(1, 1);
  const backMaterial = new THREE.MeshBasicMaterial({ color: 0x2a1a12, transparent: true, opacity: 0.8 });
  const barMaterial = new THREE.MeshBasicMaterial({ color: 0xe0903a });
  const lowMaterial = new THREE.MeshBasicMaterial({ color: 0xd8402e });

  const views = sites.map(({ id, at, look }, i) => {
    const size = Math.hypot(at.x - look.x, at.z - look.z) || 1;
    const out = { x: (at.x - look.x) / size, z: (at.z - look.z) / size };
    const root = new THREE.Group();
    root.visible = false;
    scene.add(root);
    const pile = debris(811 + i);
    pile.position.set(look.x - out.z * 2.7 + out.x * 0.9, 0, look.z + out.x * 2.7 + out.z * 0.9);
    root.add(pile);
    freeze(pile);
    const smoke = Array.from({ length: SMOKE.count }, () => {
      const puff = new THREE.Mesh(smokeShape, smokeMaterial);
      puff.raycast = () => {};
      root.add(puff);
      return puff;
    });
    const bar = new THREE.Group();
    bar.position.set(look.x, BAR.y, look.z);
    const back = new THREE.Mesh(plane, backMaterial);
    back.scale.set(BAR.width + 0.1, BAR.height + 0.1, 1);
    const fill = new THREE.Mesh(plane, barMaterial);
    fill.position.z = 0.01;
    for (const mesh of [back, fill]) mesh.raycast = () => {};
    bar.add(back, fill);
    root.add(bar);
    return { id, root, pile, smoke, bar, fill, look };
  });

  return {
    update(t, camera) {
      for (const { id, root, pile, smoke, bar, fill, look } of views) {
        const share = townWorks.share(id);
        root.visible = share < 1 && Math.hypot(camera.position.x - look.x, camera.position.z - look.z) < RANGE;
        if (!root.visible) continue;
        const broken = !townWorks.open(id);
        pile.visible = broken;
        bar.quaternion.copy(camera.quaternion);
        fill.scale.set(Math.max(0.01, BAR.width * share), BAR.height, 1);
        fill.position.x = (-BAR.width * (1 - share)) / 2;
        fill.material = broken ? lowMaterial : barMaterial;
        smoke.forEach((puff, i) => {
          puff.visible = broken;
          if (!broken) return;
          const k = (t / SMOKE.seconds + i / SMOKE.count) % 1;
          puff.position.set(pile.position.x + Math.sin(i * 2.3 + t * 0.5) * 0.25 * (1 + k), 0.3 + k * SMOKE.rise, pile.position.z + Math.cos(i * 1.7 + t * 0.4) * 0.25 * (1 + k));
          puff.scale.setScalar((0.14 + k * 0.42) * Math.min(1, (1 - k) * 2.5));
        });
      }
    },
  };
}
