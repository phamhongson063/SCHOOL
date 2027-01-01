import * as THREE from 'three';
import { merged, rimMaterial } from './mobSwarm.js';
import { characterGradient, toonMaterial } from './toon.js';
import { mobHeight, trainMobParts } from './trainMobShapes.js';

const WINGS = { wingL: [0.24, 0.46, -0.05], wingR: [-0.24, 0.46, -0.05] };
const HOVER = { bat: 0.42, wisp: 0.3, jelly: 0.28 };
const shapes = new Map();
let skin = null;
let rim = null;
let shine = null;

function shapeOf(kind) {
  if (shapes.has(kind)) return shapes.get(kind);
  const parts = trainMobParts(kind);
  const solid = parts.filter((part) => !part.glow && !WINGS[part.bone]);
  const glow = parts.filter((part) => part.glow);
  const wings = Object.entries(WINGS).flatMap(([bone, pivot]) => {
    const own = parts.filter((part) => part.bone === bone);
    return own.length ? [{ pivot, geometry: merged(own).translate(-pivot[0], -pivot[1], -pivot[2]) }] : [];
  });
  shapes.set(kind, { body: merged(solid), glow: merged(glow), wings });
  return shapes.get(kind);
}

export function createTrainMob(kind) {
  skin ??= toonMaterial({ vertexColors: true, gradientMap: characterGradient() });
  rim ??= rimMaterial();
  shine ??= new THREE.MeshBasicMaterial({ vertexColors: true });
  const { body, glow, wings } = shapeOf(kind);
  const group = new THREE.Group();
  const frame = new THREE.Group();
  group.add(frame);
  const rims = [];
  const wrap = (geometry, parent) => {
    const mesh = new THREE.Mesh(geometry, skin);
    const edge = new THREE.Mesh(geometry, rim);
    edge.raycast = () => {};
    rims.push(edge);
    mesh.raycast = () => {};
    parent.add(mesh, edge);
  };
  wrap(body, frame);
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
  const touch = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  touch.position.y = hover + mobHeight[kind] * 0.45;
  group.add(touch);
  let beat = Math.random() * 9;
  let flap = Math.random() * 9;
  let last = null;

  return {
    group,
    touch,
    height: mobHeight[kind] + hover,
    hover,
    pose({ t, seed = 0, pace = 0, squash = 1, lean = 0, roll = 0, size = 1 }) {
      const step = last === null ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      beat += step * (2.4 + pace * 5);
      flap += step * (11 + pace * 6);
      const hop = hover ? 0 : Math.abs(Math.sin(beat)) * (0.05 + 0.2 * pace);
      const breath = hover ? 0 : Math.sin(beat * 2) * 0.025;
      const tall = (1 + breath) * squash;
      const wide = 1 + (1 - tall) * 0.6;
      frame.position.y = hover ? hover + Math.sin((t + seed) * 3) * 0.08 : hop;
      frame.scale.set(wide * size, tall * size, wide * size);
      frame.rotation.set(lean, 0, roll + (hover ? 0 : Math.sin(beat) * 0.05 * (1 + pace)), 'YXZ');
      for (const { hinge, side } of flaps) hinge.rotation.set(0, side * 0.2, side * (Math.sin(flap) * 0.6 + 0.08));
    },
    showOutline(on) {
      for (const edge of rims) edge.visible = on;
    },
  };
}
