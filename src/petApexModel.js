import * as THREE from 'three';
import { outlineMaterial } from './characterModels.js';
import { sculptPet } from './petSculpt.js';
import { characterGradient, toonMaterial } from './toon.js';

const PARENTS = { neck: 'body', head: 'neck', jaw: 'head', eyeL: 'head', eyeR: 'head', tail: 'body', armL: 'body', armR: 'body', pawL: 'armL', pawR: 'armR', legL: 'body', legR: 'body', footL: 'legL', footR: 'legR', wingL: 'body', wingR: 'body', sideL: 'body', sideR: 'body' };
const ORDER = ['body', ...Object.keys(PARENTS)];
const SHUT = 0.12;
const SIDES = [['L', 1], ['R', -1]];
const OUTLINE_RANGE = 14;
const sculpts = new Map();
let skin = null;
let shine = null;
let edge = null;

function geometryOf(parts, index) {
  const out = { position: [], normal: [], color: [], skinIndex: [], skinWeight: [] };
  const tint = new THREE.Color();
  for (const part of parts) {
    for (let i = 0; i < part.position.length; i += 3) {
      const pulls = part.bones ? part.bones[i / 3] : [[part.bone, 1]];
      out.position.push(part.position[i], part.position[i + 1], part.position[i + 2]);
      out.normal.push(part.normal[i], part.normal[i + 1], part.normal[i + 2]);
      tint.setRGB(part.color[i], part.color[i + 1], part.color[i + 2], THREE.SRGBColorSpace);
      out.color.push(tint.r, tint.g, tint.b);
      const [[first, strong], [second, weak] = [first, 0]] = pulls;
      out.skinIndex.push(index[first], index[second], 0, 0);
      out.skinWeight.push(strong, weak, 0, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['skinWeight', 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(out[name], size));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.skinIndex, 4));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius *= 1.5;
  return geometry;
}

function sculptOf(species, form, coat, tone, grain) {
  const key = `${species}:${form}:${coat}`;
  if (!sculpts.has(key)) {
    const { parts, joints, ...facts } = sculptPet(species, form, coat, tone, grain);
    const names = ORDER.filter((name) => joints[name]);
    const index = Object.fromEntries(names.map((name, i) => [name, i]));
    sculpts.set(key, { ...facts, joints, names, solid: geometryOf(parts.filter((part) => !part.glow), index), glow: geometryOf(parts.filter((part) => part.glow), index) });
  }
  return sculpts.get(key);
}

function bonesOf({ joints, names }) {
  const bones = {};
  for (const name of names) {
    const bone = new THREE.Bone();
    const from = PARENTS[name] ? joints[PARENTS[name]] : [0, 0, 0];
    bone.position.set(...joints[name].map((value, i) => value - from[i]));
    bones[name] = bone;
    if (PARENTS[name]) bones[PARENTS[name]].add(bone);
  }
  return bones;
}

function quadPose(bones, rest, legs, state) {
  const { t, phase, move, run, sit, sleep, sad, eat, wag, turn, hop } = state;
  const awake = 1 - sleep;
  const seat = sit * awake;
  const breath = Math.sin(t * (sleep > 0.5 ? 1.5 : 2.3));
  const stride = Math.sin(phase);
  const swing = (0.5 + run * 0.4) * move;
  const low = legs * (0.16 * seat + 0.5 * sleep) + 0.1 * eat;
  const pitch = -0.36 * seat + 0.16 * eat - 0.16 * hop + Math.sin(phase * 2) * 0.05 * run * move;
  bones.body.position.set(rest.body.x, rest.body.y - low + Math.abs(stride) * (0.03 + run * 0.1) * move + breath * 0.008, rest.body.z - 0.06 * seat);
  bones.body.rotation.set(pitch, 0, stride * 0.04 * move);
  bones.neck.rotation.set(0.24 * seat + 0.66 * eat + 0.42 * sleep + 0.26 * sad * awake - 0.12 * run * move + breath * 0.018, turn * 0.5 * awake, 0);
  bones.head.rotation.set(0.1 * seat + 0.24 * eat + Math.sin(t * 12) * 0.06 * eat + 0.14 * sleep + 0.16 * sad, turn * 0.6 * awake + Math.sin(t * 0.6) * 0.06 * awake, Math.sin(t * 0.43) * 0.04 * awake);
  bones.jaw.rotation.x = Math.max(0, Math.sin(t * 12)) * 0.3 * eat + 0.26 * hop + 0.05 + breath * 0.02;
  bones.tail.rotation.set(-0.55 * sad * awake - 0.7 * sleep + 0.2 * seat - 0.22 * run * move + Math.sin(t * 1.3) * 0.05, Math.sin(t * 9) * 0.32 * wag * awake + Math.sin(t * 1.1) * 0.08, stride * 0.06 * move);
  for (const [name, side] of SIDES) {
    const beat = side > 0 ? 0 : Math.PI;
    const front = Math.sin(phase + beat * (1 - run * 0.7)) * swing;
    const back = Math.sin(phase + beat * (1 - run * 0.7) + Math.PI * (1 - run * 0.15)) * swing;
    bones[`arm${name}`].rotation.set(-front - pitch - 1.25 * sleep - 0.45 * hop - 0.2 * eat, 0, side * 0.06 * seat);
    bones[`paw${name}`].rotation.x = Math.max(0, -Math.cos(phase + beat * (1 - run * 0.7))) * 0.7 * move + 0.1 * sleep + 0.5 * hop;
    bones[`leg${name}`].rotation.set(-back - pitch * 0.4 - 1.02 * seat - 1.12 * sleep + 0.4 * hop, 0, side * (0.16 * seat + 0.2 * sleep));
    bones[`foot${name}`].rotation.x = Math.max(0, -Math.cos(phase + beat * (1 - run * 0.7) + Math.PI)) * 0.55 * move + 1.28 * seat + 1.3 * sleep;
    const extra = bones[`side${name}`];
    if (extra) extra.rotation.set(0.2 * seat + 0.5 * eat + 0.5 * sleep + 0.2 * sad * awake + Math.sin(t * 2.1 + side) * 0.05, Math.sin(t * 0.8 + side * 2) * 0.14 * awake, 0);
  }
}

function birdPose(bones, rest, legs, state) {
  const { t, phase, move, run, sit, sleep, sad, eat, wag, turn, hop, fly } = state;
  const awake = 1 - sleep;
  const breath = Math.sin(t * (sleep > 0.5 ? 1.5 : 2.3));
  const ground = 1 - fly;
  const low = Math.max(sit * 0.5, sleep) * ground;
  const stride = Math.sin(phase);
  bones.body.position.set(rest.body.x, rest.body.y - legs * 0.72 * low + Math.abs(stride) * 0.03 * move * ground + breath * 0.008, rest.body.z);
  bones.body.rotation.set((0.55 + 0.25 * run) * fly + 0.5 * eat + 0.1 * sad, 0, stride * 0.05 * move * ground);
  bones.neck.rotation.set(-0.36 * fly + 0.35 * eat + 0.3 * sleep + 0.2 * sad, turn * 0.7 * awake, 0);
  bones.head.rotation.set(-0.16 * fly + Math.max(0, Math.sin(t * 11)) * 0.35 * eat + 0.3 * sleep, turn * 0.8 * awake + Math.sin(t * 0.7) * 0.1 * awake, Math.sin(t * 0.5) * 0.07 * awake);
  bones.jaw.rotation.x = 0.2 * hop;
  bones.tail.rotation.set(-0.3 * fly - 0.12 * low + Math.sin(t * 1.3) * 0.04, Math.sin(t * 8) * 0.16 * wag, 0);
  for (const [name, side] of SIDES) {
    const step = Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 0.5 * move * ground;
    bones[`leg${name}`].rotation.x = -step + 0.9 * fly - 0.7 * low - bones.body.rotation.x * ground;
    bones[`foot${name}`].rotation.x = Math.max(0, -step) * 0.6 + 0.5 * fly + 1.1 * low;
  }
}

function wingPose(bones, stiff, { t, run, move, sleep, sad, hop, fly, wag }) {
  if (!bones.wingL) return;
  if (stiff) {
    for (const [name, side] of SIDES) bones[`wing${name}`].rotation.set(0, 0, side * (Math.sin(t * 1.4) * 0.05 - 0.14 * hop + 0.5 * sleep));
    return;
  }
  const open = Math.min(1, Math.max(fly, hop, run * move * 0.6));
  const beat = Math.sin(t * (fly > 0.2 ? 11 : 8)) * Math.max(fly, hop * 0.8);
  for (const [name, side] of SIDES) bones[`wing${name}`].rotation.set(0, side * (0.85 * (1 - open) + 0.15 * sleep), side * (beat * 0.62 - 0.3 * open - (1 - open) * (0.22 + 0.25 * sad) + Math.sin(t * 1.6) * 0.03 * (1 + wag)), 'YXZ');
}

export const APEX_SIZE = { warlord: 2, celestial: 2.1, overlord: 2.55, divine: 2.65 };

const FRONT = {
  fox: { warlord: 1.03, celestial: 0.65, overlord: 0.76, divine: 0.54 },
  corgi: { warlord: 1.05, celestial: 0.71, overlord: 0.78, divine: 0.64 },
  owl: { warlord: 0.47, celestial: 0.4, overlord: 0.47, divine: 0.4 },
  tiger: { warlord: 1.05, celestial: 0.76, overlord: 0.77, divine: 0.69 },
};
export const apexGirth = (species, form, height) => 0.06 + FRONT[species][form] * height * 0.78;

export const apexReady = (species, form, coat) => sculpts.has(`${species}:${form}:${coat}`);

export function createBeast(species, form, { name, tone, grain, scale }) {
  const { height } = sculptOf(species, form, name, tone, grain);
  return { ...createApexModel(species, form, name, height * scale), girth: apexGirth(species, form, height * scale) };
}

export function createApexModel(species, form, coat, height) {
  skin ??= toonMaterial({ vertexColors: true, gradientMap: characterGradient() });
  shine ??= new THREE.MeshBasicMaterial({ vertexColors: true });
  edge ??= outlineMaterial();
  const sculpt = sculptOf(species, form, coat);
  const group = new THREE.Group();
  const frame = new THREE.Group();
  frame.scale.setScalar(height / sculpt.height);
  group.add(frame);
  const bones = bonesOf(sculpt);
  frame.add(bones.body);
  frame.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(sculpt.names.map((name) => bones[name]));
  const wear = (geometry, material) => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    frame.add(mesh);
    mesh.updateMatrixWorld(true);
    mesh.bind(skeleton);
    mesh.boundingSphere = geometry.boundingSphere.clone();
    return mesh;
  };
  wear(sculpt.solid, skin);
  const outline = wear(sculpt.solid, edge);
  const glow = wear(sculpt.glow, shine);
  for (const mesh of [outline, glow]) mesh.raycast = () => {};
  const head = new THREE.Object3D();
  group.add(head);
  const rest = { body: bones.body.position.clone() };
  const pose = sculpt.bird ? birdPose : quadPose;
  return {
    group,
    head,
    height,
    setPose(state) {
      pose(bones, rest, sculpt.legs, state);
      wingPose(bones, sculpt.stiff, state);
      const open = 1 - (1 - SHUT) * Math.max(state.sleep, state.blink);
      for (const [name] of SIDES) if (bones[`eye${name}`]) bones[`eye${name}`].scale.y = open;
    },
    showOutline(distance) {
      outline.visible = distance < OUTLINE_RANGE;
    },
  };
}
