import * as THREE from 'three';
import { Batch, shapes, toonMaterial } from './toon.js';
import { makeRandom } from './random.js';
import { SPIRIT } from './config.js';
import { CAVE, PLOTS } from './spiritPlaces.js';
import { isRipe } from './spiritRules.js';

const C = { soil: 0x3b5148, rim: 0x9fb8ae, bark: 0x7a6a8a, barkDark: 0x5e5072, stem: 0x4fa88a, leaf: [0x5fe0c0, 0x8af0d8, 0x46c8b0], bloom: 0xc9a8ff, fruit: 0xffe08a, glow: 0xb8fff0 };
const RIPE_STEP = SPIRIT.days + 1;
const STEPS = Array.from({ length: RIPE_STEP + 1 }, (_, step) => step);
const SPROUT_STEPS = 1;
const HEIGHT = { sprout: 0.24, young: 0.55, full: 2.05 };
const MOUND_TOP = 0.14;

export const stepOf = (tree, day) => (isRipe(tree, day) ? RIPE_STEP : tree.cares);

function trunkHeight(step) {
  if (step <= SPROUT_STEPS) return HEIGHT.sprout + step * 0.12;
  const share = Math.min(1, (step - SPROUT_STEPS - 1) / (SPIRIT.days - SPROUT_STEPS - 1));
  return HEIGHT.young + (HEIGHT.full - HEIGHT.young) * share;
}

export const treeTop = (step) => CAVE.y + MOUND_TOP + trunkHeight(step) + (step <= SPROUT_STEPS ? 0.15 : 0.6);

function sprout(solid, glow, height) {
  solid.limb([0, MOUND_TOP, 0], [0, MOUND_TOP + height, 0], 0.018, C.stem, { capsule: false, seg: 6 });
  for (const side of [-1, 1]) solid.add(shapes.ico(0.11, 0), C.leaf[1], { p: [side * 0.1, MOUND_TOP + height, 0], s: [1, 0.3, 0.55], r: [0, 0, side * 0.4], flat: true });
  glow.add(shapes.sphere(0.045, 8, 6), C.glow, { p: [0, MOUND_TOP + height + 0.07, 0] });
}

function sapling(solid, glow, step, height) {
  const rand = makeRandom(7300 + step);
  const size = height / HEIGHT.full;
  const girth = 0.05 + 0.09 * size;
  const knots = [
    [0, MOUND_TOP - 0.05, 0],
    [0.1 * size, MOUND_TOP + height * 0.32, 0.05 * size],
    [-0.09 * size, MOUND_TOP + height * 0.62, -0.06 * size],
    [0.03 * size, MOUND_TOP + height * 0.92, 0.02 * size],
  ];
  for (let i = 0; i < knots.length - 1; i++) solid.limb(knots[i], knots[i + 1], girth * (1 - i * 0.24), i % 2 ? C.barkDark : C.bark, { seg: 7 });
  const branches = 3 + Math.round(3 * size);
  const crowns = [[knots[3][0], knots[3][1] + 0.1 * size, knots[3][2], 0.46 * size + 0.12]];
  for (let k = 0; k < branches; k++) {
    const angle = (k / branches) * Math.PI * 2 + rand() * 0.6;
    const reach = (0.42 + rand() * 0.22) * size;
    const lift = MOUND_TOP + height * (0.58 + rand() * 0.3);
    const tip = [Math.cos(angle) * reach, lift + 0.12 * size, Math.sin(angle) * reach];
    solid.limb([knots[2][0], lift - 0.14 * size, knots[2][2]], tip, girth * 0.42, C.bark, { seg: 5 });
    crowns.push([...tip, (0.28 + rand() * 0.12) * size + 0.08]);
  }
  crowns.forEach(([x, y, z, r], i) => {
    solid.add(shapes.ico(r, 1), C.leaf[i % C.leaf.length], { p: [x, y, z], s: [1.15, 0.72, 1.15], r: [0, rand() * 3, 0], flat: true });
    const ripe = step === RIPE_STEP;
    if (!ripe && step < SPIRIT.days - 2) return;
    const count = ripe ? 3 : 2;
    for (let k = 0; k < count; k++) {
      const a = rand() * Math.PI * 2;
      const drop = ripe ? -0.42 : 0.3;
      glow.add(shapes.sphere(ripe ? 0.085 : 0.045, 8, 6), ripe ? C.fruit : C.bloom, { p: [x + Math.cos(a) * r * 0.95, y + r * drop, z + Math.sin(a) * r * 0.95] });
    }
  });
  glow.add(shapes.sphere(0.05, 8, 6), C.glow, { p: [crowns[0][0], crowns[0][1] + crowns[0][3] * 0.8, crowns[0][2]] });
}

function stepGeometry(step) {
  const solid = new Batch();
  const glow = new Batch();
  const height = trunkHeight(step);
  if (step <= SPROUT_STEPS) sprout(solid, glow, height);
  else sapling(solid, glow, step, height);
  return { solid: solid.geometry(), glow: glow.geometry() };
}

function moundGeometry() {
  const b = new Batch();
  b.add(shapes.cylinder(0.5, 0.62, MOUND_TOP, 14), C.soil, { p: [0, MOUND_TOP / 2, 0] });
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    b.add(shapes.ico(0.13, 0), C.rim, { p: [Math.cos(angle) * 0.62, 0.05, Math.sin(angle) * 0.62], s: [1, 0.75, 1], r: [0, angle, 0], flat: true });
  }
  return b.geometry();
}

export function createSpiritTrees() {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const solidMaterial = toonMaterial({ vertexColors: true, emissive: 0x1f3a36 });
  const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });

  function instanced(geometry, material) {
    const mesh = new THREE.InstancedMesh(geometry, material, PLOTS.length);
    mesh.count = 0;
    mesh.visible = false;
    mesh.userData.plots = [];
    group.add(mesh);
    return mesh;
  }

  function fill(mesh, plots) {
    plots.forEach((plot, i) => {
      dummy.position.set(PLOTS[plot].x, CAVE.y, PLOTS[plot].z);
      dummy.rotation.set(0, plot * 2.4, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = plots.length;
    mesh.visible = plots.length > 0;
    mesh.userData.plots = plots;
    mesh.instanceMatrix.needsUpdate = true;
    if (plots.length) mesh.computeBoundingSphere();
  }

  const mounds = instanced(moundGeometry(), solidMaterial);
  fill(mounds, PLOTS.map((_, plot) => plot));
  const steps = STEPS.map((step) => {
    const { solid, glow } = stepGeometry(step);
    return [instanced(solid, solidMaterial), instanced(glow, glowMaterial)];
  });

  return {
    group,
    clickables: [mounds, ...steps.flat()],
    show(trees, day) {
      steps.forEach((meshes, step) => {
        const plots = trees.filter((tree) => stepOf(tree, day) === step).map((tree) => tree.plot);
        for (const mesh of meshes) fill(mesh, plots);
      });
    },
    update(t) {
      glowMaterial.color.setScalar(0.88 + 0.12 * Math.sin(t * 1.8));
    },
  };
}
