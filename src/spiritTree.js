import * as THREE from 'three';
import { Batch, SERIF, glowPoolTexture, paintedTexture, shapes, toonMaterial } from './toon.js';
import { additive } from './arenaIsland.js';
import { makeRandom } from './random.js';
import { Foliage, blend, paintFlower, paintLeaf, seeThrough, taperedTube, windMaterial } from './spiritFoliage.js';
import { SPIRIT } from './config.js';
import { CAVE, PLOTS } from './spiritPlaces.js';
import { isRipe } from './spiritRules.js';

const RIPE_STEP = SPIRIT.days + 1;
const STEPS = Array.from({ length: RIPE_STEP + 1 }, (_, step) => step);
const SPROUT_STEPS = 1;
const MOUND_TOP = 0.17;
const HEIGHT = { sprout: 0.26, young: 0.85, full: 2.3 };
const TRUNK_SHARE = 0.74;
const GROW = { sprout: 2.6, tree: 1.95, mound: 1.58 };
const TAU = Math.PI * 2;

const C = {
  soil: [0x5a6a4c, 0x8a8a68],
  moss: [0x2a5a44, 0x3f8f5e, 0x86cf6a],
  stone: [0x6f8a86, 0x8fb0a6, 0x587470],
  bark: [0x4a3a5e, 0x8f7aa8, 0xc9bfe0],
  vein: 0x9ffff0,
  village: { leaf: [0x14707c, 0x35b4b0, 0x9fe8e0], bloom: [0x3f63c8, 0x86c4f6, 0xe6f8ff], shadeLeaf: 0x15585e, shadeBloom: 0x3a5cae },
  own: { leaf: [0x4a9a30, 0xb4e84a, 0xfff7a8], bloom: [0xe04aa8, 0xff86c4, 0xffe3ee], shadeLeaf: 0x3f7a2c, shadeBloom: 0xb83f94 },
  fruit: [0xff9a4a, 0xffe58a],
  seed: 0xd8fff4,
};

const BLOOM = [0, 0, 0, 0, 0, 0.34, 0.7, 0.9, 0.84];

const PADS = [
  { along: 1, turn: 0, reach: 0.05, rise: 0.3, size: 0.5, birth: 0 },
  { along: 0.8, turn: 3.5, reach: 0.62, rise: 0.2, size: 0.4, birth: 0 },
  { along: 0.72, turn: 1.4, reach: 0.68, rise: 0.22, size: 0.42, birth: 0.1 },
  { along: 0.9, turn: 5.5, reach: 0.5, rise: 0.3, size: 0.38, birth: 0.25 },
  { along: 0.55, turn: 2.6, reach: 0.95, rise: 0.12, size: 0.42, birth: 0.4 },
  { along: 0.5, turn: 0.35, reach: 0.95, rise: 0.16, size: 0.44, birth: 0.55 },
  { along: 0.6, turn: 4.6, reach: 0.85, rise: 0.1, size: 0.4, birth: 0.7 },
];

const CELLS = { leaf: 0, bloom: 1, leafVine: 2, bloomVine: 3, count: 4, size: 256 };

export const stepOf = (tree) => (isRipe(tree) ? RIPE_STEP : tree.cares);

const growthOf = (step) => Math.min(1, Math.max(0, (step - SPROUT_STEPS - 1) / (SPIRIT.days - SPROUT_STEPS - 1)));

function heightOf(step) {
  if (step <= SPROUT_STEPS) return HEIGHT.sprout + step * 0.16;
  return HEIGHT.young + (HEIGHT.full - HEIGHT.young) * growthOf(step);
}

const growOf = (step) => (step <= SPROUT_STEPS ? GROW.sprout : GROW.tree);
const baseOf = (step) => MOUND_TOP * (GROW.mound - growOf(step));
export const tallOf = (step) => (MOUND_TOP + heightOf(step)) * growOf(step) + baseOf(step);

export function bloomingTrees(trees, own) {
  return trees.flatMap((tree) => {
    const step = stepOf(tree);
    if (BLOOM[step] < 0.3) return [];
    const { x, z } = PLOTS[tree.plot];
    return [{ x, z, top: tallOf(step), mood: step === RIPE_STEP ? 'ripe' : tree.plot === own ? 'own' : 'village' }];
  });
}

export const treeTop = (step) => CAVE.y + tallOf(step) + 0.3;

function foliageTexture() {
  const { size, count } = CELLS;
  const texture = paintedTexture(size * count, size, (ctx) => {
    ctx.clearRect(0, 0, size * count, size);
    const rand = makeRandom(5150);
    const c = size / 2;
    for (const [cell, paint, radius, total] of [
      [CELLS.leaf, paintLeaf, 17, 150],
      [CELLS.bloom, paintFlower, 17, 110],
    ]) {
      for (let i = 0; i < total; i++) {
        const k = i / total;
        const a = rand() * TAU;
        const reach = Math.sqrt(1 - k) * c * 0.8 + rand() * 10;
        paint(ctx, cell * size + c + Math.cos(a) * reach, c + Math.sin(a) * reach, radius * (0.72 + rand() * 0.4), a + rand(), 78 + k * 22);
      }
    }
    for (const [cell, paint, radius] of [
      [CELLS.leafVine, paintLeaf, 15],
      [CELLS.bloomVine, paintFlower, 15],
    ]) {
      for (let strand = 0; strand < 3; strand++) {
        const x = cell * size + size * (0.24 + strand * 0.26);
        const length = size * (0.96 - strand * 0.2);
        ctx.strokeStyle = '#cfcfcf';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let y = 0; y <= length; y += 8) ctx.lineTo(x + Math.sin(y * 0.03 + strand) * 7, y);
        ctx.stroke();
        for (let y = 6; y < length; y += 13) {
          const taper = 1 - (y / length) * 0.55;
          const side = Math.floor(y / 13) % 2 ? 1 : -1;
          paint(ctx, x + Math.sin(y * 0.03 + strand) * 7 + side * 9 * taper, y, radius * taper, side * 0.7 + Math.PI / 2, 78 + (y / length) * 20);
        }
      }
    }
  });
  texture.anisotropy = 4;
  return texture;
}

function trunkAt(t, size) {
  const span = HEIGHT.full * TRUNK_SHARE * size;
  return [Math.sin(t * TAU * 0.92) * 0.24 * size, MOUND_TOP - 0.06 + t * span, (Math.sin(t * TAU * 0.7 + 0.9) - Math.sin(0.9)) * 0.13 * size];
}

const trunkRadius = (t, size) => (0.045 + 0.13 * (1 - t) ** 1.2 + 0.1 * Math.exp(-t * 12)) * size;

function addPad(foliage, wood, rand, center, size, bloom, height, hues) {
  const dir = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const count = Math.round(34 + size * 74);
  wood.add(shapes.ico(size * 0.74, 1), bloom > 0.5 ? hues.shadeBloom : hues.shadeLeaf, { p: center, s: [1, 0.46, 1], flat: true });
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 1.45;
    const a = i * 2.39996 + rand() * 0.5;
    const flat = Math.sqrt(Math.max(0, 1 - y * y));
    dir.set(Math.cos(a) * flat, y, Math.sin(a) * flat);
    const depth = 0.78 + rand() * 0.24;
    spot.set(center[0] + dir.x * size * depth, center[1] + dir.y * size * 0.52 * depth, center[2] + dir.z * size * depth);
    facing.set(dir.x + (rand() - 0.5) * 0.9, dir.y * 1.1 + 0.25 + (rand() - 0.5) * 0.7, dir.z + (rand() - 0.5) * 0.9).normalize();
    right.set(facing.z, 0, -facing.x).normalize().applyAxisAngle(facing, rand() * TAU);
    up.crossVectors(facing, right);
    const flower = rand() < bloom + (bloom > 0.3 ? dir.y * 0.3 : 0);
    const reach = size * (0.27 + rand() * 0.11);
    const lit = 0.34 + dir.y * 0.42 + (spot.y / height) * 0.16 + (rand() - 0.5) * 0.16;
    const stops = flower ? hues.bloom : hues.leaf;
    const tones = [blend(stops, lit - 0.1).clone(), blend(stops, lit + 0.1).clone()];
    foliage.quad(spot, right.multiplyScalar(reach), up.multiplyScalar(reach), flower ? CELLS.bloom : CELLS.leaf, tones, [0.5, 0.7]);
  }
}

function addVines(foliage, rand, center, size, bloom, count, low, hues) {
  const right = new THREE.Vector3();
  const spot = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + rand() * 0.7;
    const reach = size * (0.7 + rand() * 0.25);
    const top = center[1] - size * 0.12;
    const length = Math.min(top - low, size * (0.95 + rand() * 0.7));
    if (length < 0.16) continue;
    const width = size * 0.24;
    spot.set(center[0] + Math.cos(a) * reach, top - length / 2, center[2] + Math.sin(a) * reach);
    right.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(width);
    const flower = rand() < bloom;
    const stops = flower ? hues.bloom : hues.leaf;
    const tones = [blend(stops, 0.95).clone(), blend(stops, 0.4).clone()];
    foliage.quad(spot, right, new THREE.Vector3(0, length / 2, 0), flower ? CELLS.bloomVine : CELLS.leafVine, tones, [1.9, 0.5]);
  }
}

function addVeins(glow, size) {
  for (let k = 0; k < 3; k++) {
    const points = [];
    for (let i = 0; i <= 12; i++) {
      const t = 0.02 + (i / 12) * (0.72 + k * 0.08);
      const [x, y, z] = trunkAt(t, size);
      const a = k * 2.1 + t * 5.2;
      const r = trunkRadius(t, size) * 1.05;
      points.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
    }
    glow.add(taperedTube(points, (t) => 0.013 * size * (1 - t * 0.7), { rings: 22, sides: 4 }), C.vein);
  }
}

function addRoots(wood, rand, size) {
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + rand() * 0.5;
    const reach = (0.42 + rand() * 0.16) * Math.min(1, size + 0.1);
    const bend = a + (rand() - 0.5) * 0.9;
    const points = [
      [Math.cos(a) * 0.05 * size, MOUND_TOP + 0.16 * size, Math.sin(a) * 0.05 * size],
      [Math.cos(a) * reach * 0.42, MOUND_TOP + 0.045 * size, Math.sin(a) * reach * 0.42],
      [Math.cos(bend) * reach * 0.8, MOUND_TOP - 0.035, Math.sin(bend) * reach * 0.8],
      [Math.cos(bend) * reach * 1.1, MOUND_TOP - 0.13, Math.sin(bend) * reach * 1.1],
    ];
    wood.add(taperedTube(points, (t) => (0.075 * (1 - t) + 0.014) * size, { rings: 9, sides: 6 }), C.bark[0], { paint: (x, y) => blend(C.bark, 0.1 + y * 0.8) });
  }
}

function addFruits(glow, rand, center, size) {
  for (let i = 0; i < 2; i++) {
    const a = rand() * TAU;
    const reach = size * (0.62 + rand() * 0.3);
    const p = [center[0] + Math.cos(a) * reach, center[1] - size * 0.44, center[2] + Math.sin(a) * reach];
    glow.add(shapes.sphere(0.066, 10, 8), C.fruit[1], { p, s: [1, 1.08, 1], paint: (x, y) => blend(C.fruit, 0.5 + y * 7) });
    glow.limb([p[0], p[1] + 0.07, p[2]], [p[0], p[1] + 0.2, p[2]], 0.007, C.vein, { capsule: false, seg: 4 });
  }
}

function sproutParts(step, hues = C.village) {
  const wood = new Batch();
  const glow = new Batch();
  const foliage = new Foliage(CELLS.count);
  const rand = makeRandom(300 + step);
  const height = heightOf(step);
  wood.add(taperedTube([[0, MOUND_TOP - 0.05, 0], [0.05, MOUND_TOP + height * 0.4, 0.02], [-0.02, MOUND_TOP + height * 0.75, 0], [0.03, MOUND_TOP + height * 0.95, 0.01]], (t) => 0.026 * (1 - t * 0.6), { rings: 8, sides: 6 }), hues.leaf[1], { paint: (x, y) => blend(hues.leaf, y * 1.6) });
  const pairs = step + 2;
  for (let k = 0; k < pairs * 2; k++) {
    const tier = Math.floor(k / 2) / pairs;
    const a = (k % 2) * Math.PI + tier * 4.4 + 0.4;
    const y = MOUND_TOP + height * (0.45 + tier * 0.55);
    const reach = (0.17 - tier * 0.07) * (1 + step * 0.25);
    const leaf = new THREE.SphereGeometry(1, 8, 5);
    glow.add(leaf, hues.leaf[2], { p: [Math.cos(a) * reach, y + reach * 0.35, Math.sin(a) * reach], s: [reach, 0.012, reach * 0.42], r: [0, -a, 0.42], paint: (x) => blend(hues.leaf, 0.62 + x * 0.35) });
  }
  glow.add(shapes.sphere(0.055 + step * 0.012, 12, 10), C.seed, { p: [0.03, MOUND_TOP + height + 0.03, 0.01], s: [0.85, 1.25, 0.85] });
  for (let k = 0; k < 5; k++) {
    const a = rand() * TAU;
    glow.add(shapes.sphere(0.014, 6, 5), C.seed, { p: [Math.cos(a) * 0.26, MOUND_TOP + 0.02 + rand() * 0.2, Math.sin(a) * 0.26] });
  }
  const none = new THREE.Vector3(0.0001, 0, 0);
  const tone = new THREE.Color();
  foliage.quad(new THREE.Vector3(0, MOUND_TOP, 0), none, none, CELLS.leaf, [tone, tone], [0, 0]);
  return { wood, glow, foliage };
}

function treeParts(step, hues = C.village) {
  const wood = new Batch();
  const glow = new Batch();
  const foliage = new Foliage(CELLS.count);
  const rand = makeRandom(4242);
  const growth = growthOf(step);
  const height = heightOf(step);
  const size = height / HEIGHT.full;
  const bloom = BLOOM[step];
  const trunk = Array.from({ length: 9 }, (_, i) => trunkAt(i / 8, size));
  wood.add(taperedTube(trunk, (t) => trunkRadius(t, size), { rings: 22, sides: 10 }), C.bark[0], { paint: (x, y, z) => blend(C.bark, 0.08 + (y / height) * 0.75 + Math.sin(x * 40 + z * 30 + y * 9) * 0.09) });
  addRoots(wood, makeRandom(77), size);
  addVeins(glow, size);
  for (const [i, pad] of PADS.entries()) {
    const padRand = makeRandom(900 + i * 31);
    if (growth < pad.birth) continue;
    const ripeness = Math.min(1, 0.62 + (growth - pad.birth) * 1.3);
    const from = trunkAt(pad.along, size);
    const reach = pad.reach * size;
    const center = [from[0] + Math.cos(pad.turn) * reach, from[1] + pad.rise * size, from[2] + Math.sin(pad.turn) * reach];
    if (pad.reach > 0.1) {
      const middle = [from[0] + Math.cos(pad.turn + 0.35) * reach * 0.5, from[1] + pad.rise * size * 0.15, from[2] + Math.sin(pad.turn + 0.35) * reach * 0.5];
      wood.add(taperedTube([from, middle, [center[0], center[1] - pad.size * size * 0.15, center[2]]], (t) => (0.055 * (1 - t) + 0.02) * size, { rings: 9, sides: 6 }), C.bark[1], { paint: (x, y) => blend(C.bark, 0.2 + (y / height) * 0.7) });
    }
    const padSize = pad.size * size * ripeness;
    addPad(foliage, wood, padRand, center, padSize, bloom, height, hues);
    if (step >= SPIRIT.days - 3) addVines(foliage, padRand, center, padSize, bloom, pad.reach > 0.7 ? 9 : 5, MOUND_TOP + 0.55, hues);
    if (step === RIPE_STEP) addFruits(glow, padRand, center, padSize);
  }
  return { wood, glow, foliage };
}

function patchGeometry() {
  const b = new Batch();
  const rand = makeRandom(66);
  b.add(shapes.lathe([[0.56, -0.02], [0.44, 0.022], [0.24, 0.045], [0.0001, 0.05]], 14), C.soil[0], { s: [1.12, 1, 0.92], paint: (x, y) => blend(C.soil, y * 9) });
  for (let i = 0; i < 4; i++) {
    const a = 0.6 + i * 0.55 + rand() * 0.4;
    b.add(shapes.ico(0.045 + rand() * 0.04, 0), C.stone[i % C.stone.length], { p: [Math.cos(a) * 0.55, 0.015, Math.sin(a) * 0.55], s: [1.3, 0.7, 1], r: [rand(), a, rand()], flat: true });
  }
  return b.geometry();
}

function moundGeometry() {
  const b = new Batch();
  const rand = makeRandom(67);
  b.add(shapes.lathe([[0.82, -0.02], [0.7, 0.05], [0.52, 0.115], [0.3, 0.155], [0.0001, MOUND_TOP]], 20), C.moss[0], { s: [1.06, 1, 0.96], paint: (x, y, z) => blend(C.moss, y / MOUND_TOP + Math.sin(x * 13 + z * 9) * 0.14) });
  for (const [a, r] of [[0.4, 0.15], [0.75, 0.1], [2.5, 0.12], [3.9, 0.17], [4.25, 0.09], [5.4, 0.08]]) {
    b.add(shapes.ico(r, 1), C.stone[Math.floor(rand() * C.stone.length)], { p: [Math.cos(a) * 0.74, 0.03, Math.sin(a) * 0.74], s: [1.2, 0.8, 1], r: [0, a, 0], flat: true, paint: (x, y) => blend([C.stone[2], C.stone[0], C.moss[1]], 0.45 + (y / r) * 0.55) });
  }
  return b.geometry();
}

const HALO_VERTEX = `
varying vec2 vUv;
varying vec3 vTint;
void main() {
  vUv = uv;
  vTint = instanceColor;
  vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float size = length(instanceMatrix[0].xyz);
  center.xy += position.xy * size;
  center.z -= 0.5;
  gl_Position = projectionMatrix * center;
}`;

const HALO_FRAGMENT = `
uniform float pulse;
varying vec2 vUv;
varying vec3 vTint;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float glow = pow(max(0.0, 1.0 - d), 2.2);
  gl_FragColor = vec4(vTint, glow * pulse);
  #include <colorspace_fragment>
}`;

function petalTexture() {
  return paintedTexture(64, 64, (ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#fff';
    ctx.translate(size / 2, size / 2);
    ctx.rotate(0.6);
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.bezierCurveTo(-8, -20, 18, -16, 24, 0);
    ctx.bezierCurveTo(18, 10, -8, 14, -24, 0);
    ctx.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  });
}

const HALO = { free: 0x2f8f78, young: 0x2fb8b0, bloom: 0x5f9cff, ripe: 0xffc45a, own: 0xff9ad0, ownYoung: 0xd8f060 };
const PETALS_PER_TREE = 9;

export function createSpiritTrees() {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const clock = { value: 0 };
  const woodMaterial = seeThrough(toonMaterial({ vertexColors: true, emissive: 0x241c38 }));
  const moundMaterial = toonMaterial({ vertexColors: true, emissive: 0x12241f });
  const glowMaterial = seeThrough(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const foliageMaterial = windMaterial(foliageTexture(), clock, { instanced: true });

  function instanced(geometry, material, count = PLOTS.length) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.count = 0;
    mesh.visible = false;
    mesh.userData.plots = [];
    group.add(mesh);
    return mesh;
  }

  function fill(mesh, plots, scale = 1, lift = 0) {
    plots.forEach((plot, i) => {
      dummy.position.set(PLOTS[plot].x, CAVE.y + lift, PLOTS[plot].z);
      dummy.rotation.set(0, plot * 2.4, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = plots.length;
    mesh.visible = plots.length > 0;
    mesh.userData.plots = plots;
    mesh.instanceMatrix.needsUpdate = true;
    if (plots.length) mesh.computeBoundingSphere();
  }

  const patches = instanced(patchGeometry(), moundMaterial);
  const mounds = instanced(moundGeometry(), moundMaterial);
  for (const mesh of [patches, mounds]) mesh.receiveShadow = true;
  const steps = STEPS.map((step) => {
    const { wood, glow, foliage } = step <= SPROUT_STEPS ? sproutParts(step) : treeParts(step);
    return [instanced(wood.geometry(), woodMaterial), instanced(glow.geometry(), glowMaterial), instanced(foliage.geometry(), foliageMaterial)];
  });

  const ownFoliage = windMaterial(foliageMaterial.map, clock, { instanced: true });
  const ownSteps = new Map();
  let mine = null;
  function ownMeshes(step) {
    if (!ownSteps.has(step)) {
      const { wood, glow, foliage } = step <= SPROUT_STEPS ? sproutParts(step, C.own) : treeParts(step, C.own);
      ownSteps.set(step, [instanced(wood.geometry(), woodMaterial), instanced(glow.geometry(), glowMaterial), instanced(foliage.geometry(), ownFoliage)]);
      clickables.push(...ownSteps.get(step));
    }
    return ownSteps.get(step);
  }

  function raise(swell) {
    if (!mine) return;
    for (const mesh of ownMeshes(mine.step)) fill(mesh, [mine.plot], growOf(mine.step) * swell, baseOf(mine.step) + MOUND_TOP * growOf(mine.step) * (1 - swell));
  }

  const clickables = [patches, mounds, ...steps.flat()];
  const pulse = { value: 0.5 };
  const halos = instanced(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, uniforms: { pulse }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halos.frustumCulled = false;
  halos.renderOrder = 1;
  const auras = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), additive({ map: glowPoolTexture([[0, 0.85], [0.4, 0.32], [1, 0]]), opacity: 0.55 }));
  for (const mesh of [halos, auras]) mesh.setColorAt(0, tint);

  const petals = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ map: petalTexture(), size: 0.11, vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.1 }),
  );
  petals.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PLOTS.length * PETALS_PER_TREE * 3), 3));
  petals.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(PLOTS.length * PETALS_PER_TREE * 3), 3));
  petals.geometry.setDrawRange(0, 0);
  petals.frustumCulled = false;
  group.add(petals);
  let fallers = [];

  function placeGlow(mesh, trees, { own, lift, size, strength }) {
    trees.forEach((tree, i) => {
      const step = stepOf(tree);
      const tall = tallOf(step);
      const spot = PLOTS[tree.plot];
      dummy.position.set(spot.x, CAVE.y + lift(tall), spot.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(size(tall));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const flowering = BLOOM[step] >= 0.3;
      const hue = step === RIPE_STEP ? HALO.ripe : tree.plot === own ? (flowering ? HALO.own : HALO.ownYoung) : flowering ? HALO.bloom : HALO.young;
      mesh.setColorAt(i, tint.setHex(hue).multiplyScalar(strength));
    });
    mesh.count = trees.length;
    mesh.visible = trees.length > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    if (trees.length) mesh.computeBoundingSphere();
  }

  function lightFree(free, from) {
    free.forEach((plot, i) => {
      dummy.position.set(PLOTS[plot].x, CAVE.y + 0.06, PLOTS[plot].z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(2);
      dummy.updateMatrix();
      auras.setMatrixAt(from + i, dummy.matrix);
      auras.setColorAt(from + i, tint.setHex(HALO.free));
    });
    auras.count = from + free.length;
    auras.visible = auras.count > 0;
    auras.computeBoundingSphere();
  }

  function scatter(trees, own) {
    const rand = makeRandom(1212);
    fallers = trees.flatMap((tree) => {
      const step = stepOf(tree);
      if (BLOOM[step] < 0.3) return [];
      const spot = PLOTS[tree.plot];
      return Array.from({ length: PETALS_PER_TREE }, () => {
        const a = rand() * TAU;
        const reach = 0.5 + rand() * 1.9;
        return { x: spot.x + Math.cos(a) * reach, z: spot.z + Math.sin(a) * reach, top: tallOf(step) * 0.9, hues: tree.plot === own ? C.own.bloom : C.village.bloom, phase: rand(), speed: 0.07 + rand() * 0.06, swing: 0.12 + rand() * 0.16, gold: step === RIPE_STEP && rand() < 0.45 };
      });
    });
    const colors = petals.geometry.attributes.color;
    fallers.forEach((petal, i) => {
      const hue = blend(petal.gold ? C.fruit : petal.hues, petal.gold ? 0.95 : 0.55 + petal.phase * 0.35);
      colors.setXYZ(i, hue.r, hue.g, hue.b);
    });
    colors.needsUpdate = true;
    petals.geometry.setDrawRange(0, fallers.length);
    petals.visible = fallers.length > 0;
  }

  return {
    group,
    clickables,
    raise,
    shine(glow) {
      ownFoliage.color.setScalar(1 + glow * 0.9);
    },
    show(trees, { own = null, inviting = false } = {}) {
      const taken = new Set(trees.map((tree) => tree.plot));
      const free = PLOTS.map((_, plot) => plot).filter((plot) => !taken.has(plot));
      fill(patches, free);
      fill(mounds, [...taken], GROW.mound);
      for (const meshes of ownSteps.values()) for (const mesh of meshes) fill(mesh, []);
      const tree = trees.find((one) => one.plot === own);
      mine = tree ? { plot: own, step: stepOf(tree) } : null;
      raise(1);
      steps.forEach((meshes, step) => {
        const plots = trees.filter((tree) => tree.plot !== own && stepOf(tree) === step).map((tree) => tree.plot);
        for (const mesh of meshes) fill(mesh, plots, growOf(step), baseOf(step));
      });
      placeGlow(halos, trees, { own, lift: (tall) => tall * 0.72, size: (tall) => 1.1 + tall * 1.25, strength: 0.8 });
      placeGlow(auras, trees, { own, lift: () => 0.05, size: (tall) => 2.6 + tall * 0.7, strength: 0.8 });
      if (inviting) lightFree(free, trees.length);
      scatter(trees, own);
    },
    update(t) {
      clock.value = t;
      pulse.value = 0.34 + 0.06 * Math.sin(t * 1.3);
      glowMaterial.color.setScalar(0.9 + 0.1 * Math.sin(t * 1.8));
      const spots = petals.geometry.attributes.position;
      fallers.forEach((petal, i) => {
        const fall = (petal.phase + t * petal.speed) % 1;
        const drift = Math.sin(t * 1.3 + petal.phase * TAU) * petal.swing;
        spots.setXYZ(i, petal.x + drift, CAVE.y + 0.06 + petal.top * (1 - fall), petal.z + Math.cos(t + petal.phase * 9) * petal.swing);
      });
      spots.needsUpdate = fallers.length > 0;
    },
  };
}

function circleTexture() {
  return paintedTexture(512, 512, (ctx, size) => {
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = '#d6fff6';
    ctx.fillStyle = '#d6fff6';
    ctx.shadowColor = '#5fffe0';
    ctx.shadowBlur = 14;
    for (const [radius, width] of [[238, 4], [228, 1.5], [178, 2.5]]) {
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, TAU);
      ctx.stroke();
    }
    const glyphs = ['木', '火', '土', '金', '水', '天', '地', '靈'];
    ctx.font = `bold 32px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    glyphs.forEach((glyph, i) => {
      const a = (i / glyphs.length) * TAU;
      ctx.save();
      ctx.translate(c + Math.cos(a) * 203, c + Math.sin(a) * 203);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(glyph, 0, 0);
      ctx.restore();
      const b = a + TAU / glyphs.length / 2;
      ctx.beginPath();
      ctx.arc(c + Math.cos(b) * 203, c + Math.sin(b) * 203, 5, 0, TAU);
      ctx.fill();
    });
  });
}

function beamTexture() {
  return paintedTexture(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const across = ctx.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of [[0, 0], [0.25, 0.12], [0.42, 0.5], [0.5, 0.95], [0.58, 0.5], [0.75, 0.12], [1, 0]]) across.addColorStop(at, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    const rise = ctx.createLinearGradient(0, 0, 0, h);
    for (const [at, alpha] of [[0, 0], [0.5, 0.6], [0.9, 1], [1, 0]]) rise.addColorStop(at, `rgba(0,0,0,${alpha})`);
    ctx.fillStyle = rise;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });
}

const BEAM = { height: 13, width: 2.6, opacity: 0.5 };

export function createSpiritCircle() {
  const group = new THREE.Group();
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.9), additive({ map: circleTexture(), color: 0xffe2a0, opacity: 0.8 }));
  circle.rotation.x = -Math.PI / 2;
  const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: beamTexture(), color: 0xffd98a, opacity: BEAM.opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.center.set(0.5, 0);
  beam.scale.set(BEAM.width, BEAM.height, 1);
  beam.renderOrder = 1;
  group.add(circle, beam);
  return {
    mesh: group,
    update(t) {
      const breath = Math.sin(t * 1.4);
      circle.rotation.z = t * 0.12;
      circle.material.opacity = 0.72 + 0.16 * breath;
      beam.material.opacity = BEAM.opacity * (0.88 + 0.12 * breath);
    },
  };
}
