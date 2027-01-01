import * as THREE from 'three';
import { DRAGON_LENGTH, bearParts, dragonParts } from './bossShapes.js';
import { outlineMaterial } from './characterModels.js';
import { characterGradient, toonMaterial } from './toon.js';

const LINKS = 32;
const OUTLINE_RANGE = 30;
const BEAR_BONES = {
  body: { at: [0, 1.7, -0.4] },
  head: { at: [0, 2.2, 1.05], parent: 'body' },
  jaw: { at: [0, 1.95, 1.65], parent: 'head' },
  armL: { at: [0.62, 2, 0.5], parent: 'body' },
  armR: { at: [-0.62, 2, 0.5], parent: 'body' },
  pawL: { at: [0.86, 1.12, 0.6], parent: 'armL' },
  pawR: { at: [-0.86, 1.12, 0.6], parent: 'armR' },
  legL: { at: [0.52, 1.5, -1.15], parent: 'body' },
  legR: { at: [-0.52, 1.5, -1.15], parent: 'body' },
  footL: { at: [0.72, 0.7, -1.12], parent: 'legL' },
  footR: { at: [-0.72, 0.7, -1.12], parent: 'legR' },
};
const ease = (k) => k * k * (3 - 2 * k);
const ramp = (k, from, to) => ease(Math.min(1, Math.max(0, (k - from) / (to - from))));

function skinOf(parts, pullOf) {
  const out = { position: [], normal: [], color: [], skinIndex: [], skinWeight: [] };
  const tint = new THREE.Color();
  for (const part of parts) {
    for (let i = 0; i < part.position.length; i += 3) {
      const at = part.position.slice(i, i + 3);
      const [[first, strong], [second, weak] = [0, 0]] = pullOf(part, i / 3, at);
      out.position.push(...at);
      out.normal.push(part.normal[i], part.normal[i + 1], part.normal[i + 2]);
      tint.setRGB(part.color[i], part.color[i + 1], part.color[i + 2], THREE.SRGBColorSpace);
      out.color.push(tint.r, tint.g, tint.b);
      out.skinIndex.push(first, second, 0, 0);
      out.skinWeight.push(strong, weak, 0, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['skinWeight', 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(out[name], size));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.skinIndex, 4));
  return geometry;
}

function dress(parts, pullOf, root, bones) {
  const group = new THREE.Group();
  group.add(root);
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const wear = (list, material) => {
    const mesh = new THREE.SkinnedMesh(skinOf(list, pullOf), material);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    group.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    return mesh;
  };
  const solid = parts.filter((part) => !part.glow);
  const skin = wear(solid, toonMaterial({ vertexColors: true, gradientMap: characterGradient() }));
  const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });
  wear(parts.filter((part) => part.glow), glowing).raycast = () => {};
  const outline = new THREE.SkinnedMesh(skin.geometry, outlineMaterial());
  outline.frustumCulled = false;
  outline.raycast = () => {};
  group.add(outline);
  outline.bind(skeleton, new THREE.Matrix4());
  return {
    group,
    glow(level) {
      glowing.color.setScalar(level);
    },
    flash(level) {
      skin.material.emissive.setScalar(level * 0.6);
    },
    showOutline(distance) {
      outline.visible = distance < OUTLINE_RANGE;
    },
    dispose() {
      for (const mesh of group.children) {
        mesh.geometry?.dispose();
        mesh.material?.dispose();
      }
      skeleton.dispose();
    },
  };
}

function createBear() {
  const names = Object.keys(BEAR_BONES);
  const bones = {};
  for (const name of names) {
    const { at, parent } = BEAR_BONES[name];
    const from = parent ? BEAR_BONES[parent].at : [0, 0, 0];
    const bone = new THREE.Bone();
    bone.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    bones[name] = bone;
    if (parent) bones[parent].add(bone);
  }
  const index = Object.fromEntries(names.map((name, i) => [name, i]));
  const pullOf = (part, i) => (part.bones ? part.bones[i].map(([bone, weight]) => [index[bone], weight]) : [[index[part.bone], 1]]);
  const body = dress(bearParts(), pullOf, bones.body, names.map((name) => bones[name]));
  const rest = bones.body.position.clone();
  const jawSpot = new THREE.Vector3();
  const mouth = { x: 0, y: 2, z: 2.5 };

  return {
    ...body,
    height: 3.2,
    radius: 1.9,
    mouth,
    pose({ t, attack, hurt, fall, stride, speed }) {
      const breath = Math.sin(t * 1.3);
      const rear = ramp(attack, 0, 0.4) * (1 - ramp(attack, 0.48, 0.58));
      const slam = ramp(attack, 0.5, 0.58) * (1 - ramp(attack, 0.66, 1));
      const shake = Math.sin(t * 40) * 0.04 * hurt;
      const gait = Math.min(1, speed / 1.6);
      const gallop = Math.min(1, Math.max(0, (speed - 3) / 3));
      const bound = Math.sin(stride) * gallop;
      bones.body.position.set(rest.x + shake, rest.y + breath * 0.03 + Math.abs(Math.sin(stride)) * (0.05 + gallop * 0.22) * gait + rear * 0.75 - slam * 0.16 - fall * 0.95, rest.z - rear * 0.25);
      bones.body.rotation.set(-rear * 0.85 + slam * 0.14 + hurt * -0.08 + bound * 0.16, 0, Math.sin(t * 0.7) * 0.02 + fall * 0.9 + Math.sin(stride) * 0.05 * gait * (1 - gallop));
      bones.head.rotation.set(rear * 0.55 - slam * 0.2 + breath * 0.03 + fall * 0.4, Math.sin(t * 0.55) * 0.22 * (1 - attack), shake * 2);
      bones.jaw.rotation.x = 0.08 + Math.max(rear, slam) * 0.5 + hurt * 0.25;
      for (const [side, name] of [[1, 'L'], [-1, 'R']]) {
        const reach = 0.5 + gallop * 0.45;
        const front = Math.sin(stride + (side > 0 ? 0 : Math.PI * (1 - gallop))) * reach * gait;
        const back = Math.sin(stride + (side > 0 ? Math.PI : Math.PI * gallop)) * reach * gait;
        bones[`arm${name}`].rotation.set(rear * (side > 0 ? -0.75 : -0.35) + slam * 0.2 - front, 0, side * rear * 0.35);
        bones[`paw${name}`].rotation.x = rear * -0.5 + Math.max(0, front) * 0.6;
        bones[`leg${name}`].rotation.x = rear * 0.85 - slam * 0.1 - back;
        bones[`foot${name}`].rotation.x = Math.max(0, back) * 0.6;
      }
      body.glow(0.85 + 0.15 * Math.sin(t * 3) + attack * 0.2);
      bones.jaw.getWorldPosition(jawSpot);
      Object.assign(mouth, { x: jawSpot.x, y: jawSpot.y, z: jawSpot.z });
    },
  };
}

function createDragon() {
  const root = new THREE.Group();
  const links = Array.from({ length: LINKS }, (_, i) => {
    const bone = new THREE.Bone();
    bone.position.z = (-i / (LINKS - 1)) * DRAGON_LENGTH;
    root.add(bone);
    return bone;
  });
  const jaw = new THREE.Bone();
  jaw.position.set(0, -0.14, 0.2);
  links[0].add(jaw);
  const pullOf = (part, i, at) => {
    const named = part.bones ? part.bones[i][0][0] : part.bone;
    if (named === 'jaw') return [[LINKS, 1]];
    if (named === 'head') return [[0, 1]];
    const along = Math.min(LINKS - 1.001, Math.max(0, (-at[2] / DRAGON_LENGTH) * (LINKS - 1)));
    const low = Math.floor(along);
    return [[low, 1 - (along - low)], [low + 1, along - low]];
  };
  const body = dress(dragonParts(), pullOf, root, [...links, jaw]);
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const gaze = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const mouth = { x: 0, y: 3, z: 1.4 };
  let heed = 0;

  return {
    ...body,
    height: 3.6,
    radius: 1.4,
    mouth,
    pose({ t, spine, look, gape, hurt }) {
      const steps = spine.length - 1;
      const shake = Math.sin(t * 38) * 0.12 * hurt;
      heed += ((look ? 1 : 0) - heed) * 0.12;
      links.forEach((bone, i) => {
        const along = (i / (LINKS - 1)) * steps;
        const low = Math.min(steps - 1, Math.floor(along));
        const [from, to] = [spine[low], spine[low + 1]];
        bone.position.set(from.x + (to.x - from.x) * (along - low) + shake, from.y + (to.y - from.y) * (along - low), from.z + (to.z - from.z) * (along - low));
        const [front, rear] = [spine[Math.max(0, low - 1)], spine[Math.min(steps, low + 2)]];
        ahead.set(front.x - rear.x, front.y - rear.y, front.z - rear.z).normalize();
        if (i < 2 && look && heed > 0.01) gaze.set(look.x - bone.position.x, look.y - bone.position.y, look.z - bone.position.z).normalize();
        if (i < 2 && look && heed > 0.01) ahead.lerp(gaze, heed * (i ? 0.45 : 0.9) * Math.min(1, Math.max(0, ahead.dot(gaze) * 1.3 + 0.1))).normalize();
        side.set(0, 1, 0).cross(ahead);
        if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
        side.normalize();
        up.copy(ahead).cross(side);
        bone.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, ahead));
        if (i) return;
        mouth.x = bone.position.x + ahead.x * 1.5;
        mouth.y = bone.position.y + ahead.y * 1.5;
        mouth.z = bone.position.z + ahead.z * 1.5;
      });
      links[0].rotateX(0.1 - gape * 0.2);
      jaw.rotation.x = 0.06 + gape * 0.62 + hurt * 0.3;
      body.glow(0.85 + 0.15 * Math.sin(t * 2.4) + gape * 0.25);
    },
  };
}

const MAKERS = { bear: createBear, dragon: createDragon };

export const createBossModel = (kind) => MAKERS[kind]();
