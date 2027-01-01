import * as THREE from 'three';
import { smoothstep } from './math.js';
import { merged, rimMaterial } from './mobSwarm.js';
import { createBeast } from './petApexModel.js';
import { STAND } from './petPose.js';
import { characterGradient, toonMaterial } from './toon.js';
import { BEASTS, mobHeight, trainMobParts } from './trainMobShapes.js';

const TAU = Math.PI * 2;
const WINGS = { wingL: [0.24, 0.46, -0.05], wingR: [-0.24, 0.46, -0.05] };
const HOVER = { bat: 0.42, wisp: 0.3, jelly: 0.28 };
const pair = (top, reach, stride = 0.5) => ({ top, near: 0.02, full: 0.1, reach, stride, rows: null });
const six = (rows) => ({ top: 0.3, near: 0.32, full: 0.44, reach: 1, stride: 0.42, rows });
const FEET = { shroom: pair(0.2, 0.3), geode: pair(0.22, 0.36), drake: pair(0.24, 0.32), brute: pair(0.24, 0.32), titan: pair(0.42, 0.6, 0.9), beetle: six([-0.14, 0.12]), crab: six([-0.1, 0.1]) };
const GIRTH = { shroom: 0.5, bat: 0.45, geode: 0.5, beetle: 0.62, wisp: 0.4, jelly: 0.45, crab: 0.7, drake: 0.55, brute: 0.5, titan: 0.9 };
const BEAST_STRIDE = 0.95;
const RUN_FROM = 1.3;
const BLINK = { every: 3.4, span: 0.13 };
const shapes = new Map();
let skin = null;
let rim = null;
let shine = null;

function footOf({ top, near, full, reach, rows }, x, y, z) {
  const wide = Math.abs(x);
  if (wide > reach) return [1, 0];
  const pull = smoothstep(near, full, wide) * (1 - smoothstep(top * 0.5, top, y));
  const row = rows ? rows.filter((edge) => z > edge).length : 0;
  return [x > 0 === (row % 2 === 0) ? 1 : 2, pull];
}

function rigged(geometry, feet) {
  const { position } = geometry.attributes;
  const index = [];
  const weight = [];
  for (let i = 0; i < position.count; i++) {
    const [bone, pull] = footOf(feet, position.getX(i), position.getY(i), position.getZ(i));
    index.push(0, bone, 0, 0);
    weight.push(1 - pull, pull, 0, 0);
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius *= 1.3;
  return geometry;
}

function shapeOf(kind) {
  if (shapes.has(kind)) return shapes.get(kind);
  const parts = trainMobParts(kind);
  const feet = FEET[kind];
  const solid = merged(parts.filter((part) => !part.glow && !WINGS[part.bone]));
  const glow = parts.filter((part) => part.glow);
  const wings = Object.entries(WINGS).flatMap(([bone, pivot]) => {
    const own = parts.filter((part) => part.bone === bone);
    return own.length ? [{ pivot, geometry: merged(own).translate(-pivot[0], -pivot[1], -pivot[2]) }] : [];
  });
  shapes.set(kind, { body: feet ? rigged(solid, feet) : solid, glow: merged(glow), wings });
  return shapes.get(kind);
}

function legsOf(frame) {
  const [root, ...feet] = Array.from({ length: 3 }, () => new THREE.Bone());
  root.add(...feet);
  frame.add(root);
  frame.updateMatrixWorld(true);
  return { feet, skeleton: new THREE.Skeleton([root, ...feet]) };
}

function touchBall(kind, hover) {
  const touch = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  touch.position.y = hover + mobHeight[kind] * 0.45;
  return touch;
}

function createBeastMob(kind) {
  const { species, form, look } = BEASTS[kind];
  const beast = createBeast(species, form, look);
  const group = new THREE.Group();
  const frame = new THREE.Group();
  frame.add(beast.group);
  const touch = touchBall(kind, 0);
  group.add(frame, touch);
  const state = { ...STAND };
  const offset = Math.random() * 20;
  let phase = Math.random() * TAU;
  let last = null;

  return {
    group,
    touch,
    height: mobHeight[kind],
    girth: beast.girth,
    hover: 0,
    pose({ t, speed = 0, alert = 0, rest = 0, hop = 0, squash = 1, size = 1 }) {
      const step = last === null ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      phase += (TAU * speed * step) / BEAST_STRIDE;
      const k = 1 - Math.exp(-7 * step);
      const goal = { move: Math.min(1, speed / 0.7), run: smoothstep(RUN_FROM, RUN_FROM + 0.8, speed), sit: rest, wag: alert ? 0.8 : 0.3, turn: speed > 0.1 || alert ? 0 : Math.sin(t * 0.6 + offset) * 0.5 };
      for (const key of Object.keys(goal)) state[key] += (goal[key] - state[key]) * k;
      const age = t + offset;
      beast.setPose({ ...state, hop, t: age, phase, blink: age % BLINK.every < BLINK.span ? 1 : 0 });
      const wide = (1 + (1 - squash) * 0.6) * size;
      frame.scale.set(wide, squash * size, wide);
    },
    showOutline(on) {
      beast.showOutline(on ? 0 : Infinity);
    },
  };
}

export function createTrainMob(kind) {
  if (BEASTS[kind]) return createBeastMob(kind);
  skin ??= toonMaterial({ vertexColors: true, gradientMap: characterGradient() });
  rim ??= rimMaterial();
  shine ??= new THREE.MeshBasicMaterial({ vertexColors: true });
  const { body, glow, wings } = shapeOf(kind);
  const walk = FEET[kind];
  const group = new THREE.Group();
  const frame = new THREE.Group();
  group.add(frame);
  const legs = walk ? legsOf(frame) : null;
  const rims = [];
  const wrap = (geometry, parent, skeleton = null) => {
    const [mesh, edge] = [skin, rim].map((material) => {
      const layer = skeleton ? new THREE.SkinnedMesh(geometry, material) : new THREE.Mesh(geometry, material);
      layer.raycast = () => {};
      parent.add(layer);
      if (skeleton) {
        layer.updateMatrixWorld(true);
        layer.bind(skeleton);
        layer.boundingSphere = geometry.boundingSphere.clone();
      }
      return layer;
    });
    rims.push(edge);
    return mesh;
  };
  wrap(body, frame, legs?.skeleton);
  const gleam = new THREE.Mesh(glow, shine);
  gleam.raycast = () => {};
  frame.add(gleam);
  const flaps = wings.map(({ pivot, geometry }, i) => {
    const hinge = new THREE.Group();
    hinge.position.set(...pivot);
    wrap(geometry, hinge);
    frame.add(hinge);
    return { hinge, side: i ? -1 : 1 };
  });
  const hover = HOVER[kind] ?? 0;
  const touch = touchBall(kind, hover);
  group.add(touch);
  const offset = Math.random() * 9;
  let phase = offset;
  let flap = offset;
  let gait = 0;
  let last = null;

  return {
    group,
    touch,
    height: mobHeight[kind] + hover,
    girth: GIRTH[kind],
    hover,
    pose({ t, speed = 0, alert = 0, squash = 1, size = 1 }) {
      const step = last === null ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      const stride = walk?.stride ?? 1;
      gait += (Math.min(1, speed / 0.5) - gait) * (1 - Math.exp(-7 * step));
      phase += (TAU * speed * step) / stride;
      flap += step * (11 + (speed + alert) * 5);
      const age = t + offset;
      const breath = hover ? 0 : Math.sin(age * (alert ? 3.6 : 2.2)) * 0.014;
      const tall = (1 + breath) * squash;
      const wide = 1 + (1 - tall) * 0.6;
      const sway = Math.sin(phase);
      frame.position.y = hover ? hover + Math.sin(age * 3) * 0.08 : Math.abs(sway) * 0.03 * gait;
      frame.scale.set(wide * size, tall * size, wide * size);
      frame.rotation.set(hover ? gait * 0.18 : 0, 0, hover ? 0 : sway * (walk.rows ? 0.025 : 0.075) * gait);
      legs?.feet.forEach((foot, i) => {
        const swing = phase + i * Math.PI;
        foot.position.set(0, Math.max(0, Math.cos(swing)) * 0.1 * gait * (stride / 0.5), Math.sin(swing) * stride * 0.25 * gait);
      });
      for (const { hinge, side } of flaps) hinge.rotation.set(0, side * 0.2, side * (Math.sin(flap) * 0.6 + 0.08));
    },
    showOutline(on) {
      for (const edge of rims) edge.visible = on;
    },
  };
}
