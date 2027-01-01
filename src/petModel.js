import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { characterGradient, toonMaterial } from './toon.js';
import { outlineMaterial } from './characterModels.js';
import { POSE_BONES, petPose } from './petPose.js';
import { APEX_SIZE, apexGirth, apexReady, createApexModel } from './petApexModel.js';
import { petRadius } from './petYield.js';
import { FORMS, FORM_FUR, bodyFacts, formParts, formScale, hidesTail } from './petForms.js';

const MODELS = {
  fox: { url: 'assets/pet/fox.glb', height: 0.62, round: true, pose: { eyeOut: 1 } },
  corgi: { url: 'assets/pet/corgi.glb', height: 0.56, round: true, pose: { smiling: true } },
  owl: { url: 'assets/pet/owl.glb', height: 0.52, round: false, pose: { style: 'bird' } },
  tiger: { url: 'assets/pet/tiger.glb', height: 0.8, round: false, pose: {} },
};
const HIP_BONES = ['LeftLegB', 'LeftLegF', 'RightLegB', 'RightLegF', 'Spine'];
const SPINE_BONES = ['Tail', 'Mouth', 'RightEar', 'LeftEar', 'Head', 'RightHand', 'LeftHand', 'RightEye', 'LeftEye'];
const HIP_HEIGHT = 1.018;
export const WILD_COAT = 'wild';
const ROUND_BONES = ['Spine', 'Tail'];
const EDGES = [[0, 1], [1, 2], [2, 0]];
const SPLIT = [[0, 3, 5], [3, 1, 4], [5, 4, 2], [3, 4, 5]];
const OUTLINE_RANGE = 12;
const CULL_PADDING = 1.6;
const FINAL_PADDING = 2.6;
const MOTES = { count: { fierce: 7, spirit: 7, warlord: 12, celestial: 12, overlord: 18, divine: 18 }, radius: 0.028, colors: { fierce: { ember: 0xffa03a, honey: 0xffd45a, ash: 0xb07aff, snow: 0x9fe6ff }, spirit: { ember: 0x9ff5e6, honey: 0xffeb9a, ash: 0xd0b4ff, snow: 0xb4ecff }, warlord: { ember: 0xff7a1e, honey: 0xffc02a, ash: 0x9a5cff, snow: 0x6ad0ff }, celestial: { ember: 0xffd76a, honey: 0xffe08a, ash: 0xffd98a, snow: 0xffe08a }, overlord: { ember: 0xff5a1e, honey: 0xffa01e, ash: 0xb060ff, snow: 0x4ab4ff }, divine: { ember: 0xfff0b0, honey: 0xfff0b0, ash: 0xf0d8ff, snow: 0xd8f6ff } } };
const TAU = Math.PI * 2;
const FUR = { hue: [0.02, 0.13], saturation: 0.45, palest: 0.78, brightest: 0.86 };
const COATS = {
  wild: [0xa08260, 0x4f3b28],
  snow: [0xf6f3ee, 0x8f8a86],
  honey: [0xf2c46a, 0x8a5a24],
  ash: [0x8e93a0, 0x3f434f],
};

const templates = new Map();
let loading = null;
const materials = new Map();
const trims = new Map();
const bareBodies = new Map();

const fourOf = (attribute, i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i), attribute.getW(i)];

const vectorAt = (attribute, i) => new THREE.Vector3().fromBufferAttribute(attribute, i);

function weldedNormals(position, index) {
  const keys = new Map();
  const spot = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((value) => value.toFixed(5)).join();
    if (!keys.has(key)) keys.set(key, keys.size);
    return keys.get(key);
  });
  const sums = Array.from({ length: keys.size }, () => new THREE.Vector3());
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k));
    const origin = vectorAt(position, a);
    const normal = vectorAt(position, b).sub(origin).cross(vectorAt(position, c).sub(origin));
    for (const corner of [a, b, c]) sums[spot[corner]].add(normal);
  }
  for (const sum of sums) sum.normalize();
  return spot.map((at) => sums[at]);
}

function strongestBone({ skinIndex, skinWeight }, i) {
  const weights = fourOf(skinWeight, i);
  return fourOf(skinIndex, i)[weights.indexOf(Math.max(...weights))];
}

function blendSkin({ skinIndex, skinWeight }, a, b) {
  const shares = new Map();
  for (const i of [a, b]) {
    const weights = fourOf(skinWeight, i);
    fourOf(skinIndex, i).forEach((bone, k) => shares.set(bone, (shares.get(bone) ?? 0) + weights[k] / 2));
  }
  const top = [...shares].sort((x, y) => y[1] - x[1]).slice(0, 4);
  while (top.length < 4) top.push([0, 0]);
  const total = top.reduce((sum, [, weight]) => sum + weight, 0);
  return { bones: top.map(([bone]) => bone), weights: top.map(([, weight]) => weight / total) };
}

function bulge(a, b, normalA, normalB) {
  const edge = b.clone().sub(a).divideScalar(3);
  const nearA = a.clone().add(edge).addScaledVector(normalA, -edge.dot(normalA));
  const nearB = b.clone().sub(edge).addScaledVector(normalB, edge.dot(normalB));
  return a.clone().add(b).addScaledVector(nearA.add(nearB), 3).divideScalar(8);
}

function roundGeometry(geometry, roundBones) {
  const { attributes, index } = geometry;
  const { position, uv, skinIndex, skinWeight } = attributes;
  const normals = weldedNormals(position, index);
  const out = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] };
  const push = (vertex) => {
    out.position.push(...vertex.at);
    out.normal.push(...vertex.normal);
    out.uv.push(...vertex.uv);
    out.skinIndex.push(...vertex.bones);
    out.skinWeight.push(...vertex.weights);
  };
  const corner = (i) => ({
    i,
    at: vectorAt(position, i),
    normal: normals[i],
    uv: [uv.getX(i), uv.getY(i)],
    bones: fourOf(skinIndex, i),
    weights: fourOf(skinWeight, i),
  });
  const middle = (a, b) => ({
    at: bulge(a.at, b.at, a.normal, b.normal),
    normal: a.normal.clone().add(b.normal).normalize(),
    uv: a.uv.map((value, k) => (value + b.uv[k]) / 2),
    ...blendSkin(attributes, a.i, b.i),
  });
  for (let i = 0; i < index.count; i += 3) {
    const face = [0, 1, 2].map((k) => corner(index.getX(i + k)));
    if (!face.every((vertex) => roundBones.has(strongestBone(attributes, vertex.i)))) {
      face.forEach(push);
      continue;
    }
    const all = [...face, ...EDGES.map(([a, b]) => middle(face[a], face[b]))];
    for (const part of SPLIT) for (const k of part) push(all[k]);
  }
  const rounded = new THREE.BufferGeometry();
  rounded.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  rounded.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3));
  rounded.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  rounded.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.skinIndex, 4));
  rounded.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.skinWeight, 4));
  return mergeVertices(rounded, 1e-5);
}

function dyedTexture(map, [light, dark]) {
  const { image } = map;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  const channels = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const [from, to] = [channels(dark), channels(light)];
  const tone = new THREE.Color();
  const hsl = {};
  for (let i = 0; i < data.length; i += 4) {
    tone.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255).getHSL(hsl, THREE.LinearSRGBColorSpace);
    if (hsl.h < FUR.hue[0] || hsl.h > FUR.hue[1] || hsl.s < FUR.saturation || hsl.l > FUR.palest) continue;
    const k = Math.min(1, Math.max(data[i], data[i + 1], data[i + 2]) / 255 / FUR.brightest);
    for (let c = 0; c < 3; c++) data[i + c] = from[c] + (to[c] - from[c]) * k;
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = map.flipY;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function materialOf(species, coat, form) {
  const fur = FORM_FUR[form]?.[coat] ?? COATS[coat];
  const key = `${species}:${coat}:${form}`;
  if (!materials.has(key)) {
    const { map } = templates.get(species);
    materials.set(key, toonMaterial({ map: fur ? dyedTexture(map, fur) : map, gradientMap: characterGradient() }));
  }
  return materials.get(key);
}

function bonesOf(skeleton) {
  const isBone = (node) => node.isBone;
  const limbs = (bone) => bone.children.filter(isBone);
  const hips = skeleton.bones.find((bone) => limbs(bone).length === HIP_BONES.length && limbs(limbs(bone)[HIP_BONES.length - 1]).length === SPINE_BONES.length);
  const named = { Hips: hips };
  limbs(hips).forEach((bone, i) => (named[HIP_BONES[i]] = bone));
  limbs(named.Spine).forEach((bone, i) => (named[SPINE_BONES[i]] = bone));
  return named;
}

const skinOf = (rig) => {
  let skin = null;
  rig.traverse((node) => {
    if (node.isSkinnedMesh) skin = node;
  });
  return skin;
};

function bodyOf(scene, skin, named) {
  const { bones, boneInverses } = skin.skeleton;
  const unit = named.Hips.position.y / HIP_HEIGHT;
  const spine = bones.indexOf(named.Spine);
  const toBody = new THREE.Matrix4()
    .makeScale(1 / unit, 1 / unit, 1 / unit)
    .multiply(stageOf(scene, named.Hips).matrixWorld.clone().invert());
  const toRest = toBody.clone().multiply(named.Spine.matrixWorld).multiply(boneInverses[spine]);
  const nameOf = new Map(Object.entries(named).map(([name, bone]) => [bones.indexOf(bone), name]));
  const { position, index } = { position: skin.geometry.attributes.position, index: skin.geometry.index };
  const vertices = Array.from({ length: position.count }, (_, i) => ({ at: vectorAt(position, i).applyMatrix4(toRest).toArray(), bone: nameOf.get(strongestBone(skin.geometry.attributes, i)) ?? null }));
  const faces = Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => index.getX(i * 3 + k)));
  const joints = Object.fromEntries(Object.entries(named).map(([name, bone]) => [name, new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toBody).toArray()]));
  const boneIndex = Object.fromEntries(Object.entries(named).map(([name, bone]) => [name, bones.indexOf(bone)]));
  return { facts: bodyFacts(vertices, faces, joints), fromRest: toRest.clone().invert(), boneIndex, geometry: skin.geometry, tailBone: boneIndex.Tail };
}

function stageOf(scene, hips) {
  let stage = hips;
  for (let node = hips; node && node !== scene; node = node.parent) if (Math.abs(node.scale.x - 1) > 1e-6) stage = node;
  return stage === hips ? scene : stage;
}

function trimGeometry(parts, { fromRest, boneIndex }) {
  if (!parts.length) return null;
  const turn = new THREE.Matrix3().getNormalMatrix(fromRest);
  const out = { position: [], normal: [], color: [], skinIndex: [], skinWeight: [] };
  const point = new THREE.Vector3();
  const tint = new THREE.Color();
  for (const part of parts) {
    const bone = boneIndex[part.bone];
    for (let i = 0; i < part.position.length; i += 3) {
      out.position.push(...point.fromArray(part.position, i).applyMatrix4(fromRest));
      out.normal.push(...point.fromArray(part.normal, i).applyMatrix3(turn).normalize());
      tint.setRGB(part.color[i], part.color[i + 1], part.color[i + 2], THREE.SRGBColorSpace);
      out.color.push(tint.r, tint.g, tint.b);
      out.skinIndex.push(bone, 0, 0, 0);
      out.skinWeight.push(1, 0, 0, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['skinWeight', 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(out[name], size));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.skinIndex, 4));
  return geometry;
}

function trimOf(species, coat, form) {
  const key = `${species}:${coat}:${form}`;
  if (!trims.has(key)) {
    const template = templates.get(species);
    const parts = formParts(form, species, coat in COATS ? coat : 'ember', template.facts);
    trims.set(key, { solid: trimGeometry(parts.filter((part) => !part.glow), template), glow: trimGeometry(parts.filter((part) => part.glow), template) });
  }
  return trims.get(key);
}

function bareBody(species) {
  if (!bareBodies.has(species)) {
    const { geometry, tailBone } = templates.get(species);
    const bare = geometry.clone();
    const kept = [];
    for (let i = 0; i < geometry.index.count; i += 3) {
      const face = [0, 1, 2].map((k) => geometry.index.getX(i + k));
      if (!face.every((vertex) => strongestBone(geometry.attributes, vertex) === tailBone)) kept.push(...face);
    }
    bare.setIndex(kept);
    bareBodies.set(species, bare);
  }
  return bareBodies.get(species);
}

let trimMaterial = null;
let glowMaterial = null;
let moteShape = null;
const moteMaterials = new Map();

function createMotes(form, coat) {
  const color = MOTES.colors[form]?.[coat];
  if (!color) return null;
  const count = MOTES.count[form];
  moteShape ??= new THREE.SphereGeometry(MOTES.radius, 8, 6);
  if (!moteMaterials.has(color)) moteMaterials.set(color, new THREE.MeshBasicMaterial({ color }));
  const mesh = new THREE.InstancedMesh(moteShape, moteMaterials.get(color), count);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  const matrix = new THREE.Matrix4();
  const rising = form === 'fierce' || form === 'warlord' || form === 'overlord';
  return {
    mesh,
    update(t, height) {
      for (let i = 0; i < count; i++) {
        const turn = (i / count) * TAU + t * (rising ? 0.35 : 0.7);
        const life = (t * (rising ? 0.55 : 0.12) + i * 0.618) % 1;
        const reach = height * (rising ? 0.42 + life * 0.12 : 0.62 + Math.sin(t * 0.9 + i * 2) * 0.07);
        const size = rising ? Math.sin(Math.PI * life) * 1.2 : 0.8 + 0.5 * Math.sin(t * 2.2 + i * 1.7);
        const lift = height * (rising ? 0.2 + life * 1.05 : 0.5 + Math.sin(t * 0.8 + i * 1.3) * 0.34);
        matrix.makeScale(size, size, size).setPosition(Math.cos(turn) * reach, lift, Math.sin(turn) * reach);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

async function fetchPet(species) {
  const { url, height, round } = MODELS[species];
  const { scene } = await new GLTFLoader().loadAsync(url);
  const skin = skinOf(scene);
  const named = bonesOf(skin.skeleton);
  skin.geometry = roundGeometry(skin.geometry, new Set(round ? ROUND_BONES.map((name) => skin.skeleton.bones.indexOf(named[name])) : []));
  const { map } = skin.material;
  map.anisotropy = 4;
  scene.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
  templates.set(species, { scene, map, scale: height / size.y, outline: outlineMaterial(), ...bodyOf(scene, skin, named) });
}

export function loadPetModels() {
  loading ??= Promise.all(Object.keys(MODELS).map((species) => fetchPet(species).catch((error) => console.error('Pet model failed to load', species, error))));
  return loading;
}

export const petHeight = (species, form = 'cub') => MODELS[species].height * (APEX_SIZE[form] ?? FORMS[form].size);

export const modelReady = (species, coat, form) => !(form in APEX_SIZE) || apexReady(species, form, coat in COATS ? coat : 'ember');

export const petGirth = (species, form) => (form in APEX_SIZE ? apexGirth(species, form, petHeight(species, form)) : petRadius(petHeight(species, form)));

export const petFlies = (species) => MODELS[species].pose.style === 'bird';

export const hasPetModel = (species) => templates.has(species);

function createFinalModel(species, coat, form) {
  const height = petHeight(species, form);
  const model = createApexModel(species, form, coat in COATS ? coat : 'ember', height);
  const motes = createMotes(form, coat) ?? createMotes(form, 'ember');
  model.group.add(motes.mesh);
  return {
    ...model,
    setPose(state) {
      model.setPose(state);
      motes.update(state.t, height);
    },
  };
}

export function createPetModel(species, coat, form = 'cub') {
  if (form in APEX_SIZE) return createFinalModel(species, coat, form);
  const template = templates.get(species);
  const rig = cloneRig(template.scene);
  rig.scale.multiplyScalar(template.scale * FORMS[form].size);
  const skin = skinOf(rig);
  if (hidesTail(form, species)) skin.geometry = bareBody(species);
  skin.material = materialOf(species, coat, form);
  skin.castShadow = false;
  skin.receiveShadow = false;
  const worn = [];
  const wear = (geometry, material) => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(skin.skeleton, skin.bindMatrix);
    mesh.raycast = () => {};
    mesh.position.copy(skin.position);
    mesh.quaternion.copy(skin.quaternion);
    mesh.scale.copy(skin.scale);
    skin.parent.add(mesh);
    worn.push(mesh);
    return mesh;
  };
  const trim = trimOf(species, coat, form);
  const outlines = [wear(skin.geometry, template.outline)];
  if (trim.solid) {
    trimMaterial ??= toonMaterial({ vertexColors: true, gradientMap: characterGradient() });
    wear(trim.solid, trimMaterial);
    outlines.push(wear(trim.solid, template.outline));
  }
  if (trim.glow) {
    glowMaterial ??= new THREE.MeshBasicMaterial({ vertexColors: true });
    wear(trim.glow, glowMaterial);
  }
  const group = new THREE.Group();
  group.add(rig);
  const head = new THREE.Object3D();
  group.add(head);
  group.updateMatrixWorld(true);
  skin.computeBoundingSphere();
  skin.boundingSphere.radius *= form === 'cub' || form === 'grown' ? CULL_PADDING : FINAL_PADDING;
  for (const mesh of worn) mesh.boundingSphere = skin.boundingSphere;
  const motes = createMotes(form, coat);
  if (motes) group.add(motes.mesh);
  const height = petHeight(species, form);

  const named = bonesOf(skin.skeleton);
  const unit = named.Hips.position.y / HIP_HEIGHT;
  const bones = POSE_BONES.map((name) => {
    const bone = named[name];
    return { name, bone, position: bone.position.clone(), quaternion: bone.quaternion.clone(), scale: bone.scale.clone(), build: formScale(form, name) ?? [1, 1, 1] };
  });
  const euler = new THREE.Euler();
  const turn = new THREE.Quaternion();

  return {
    group,
    head,
    height,
    setPose(state) {
      const pose = petPose(state, MODELS[species].pose);
      motes?.update(state.t, height);
      for (const { name, bone, position, quaternion, scale, build } of bones) {
        const { p, r, s, order = 'XYZ' } = pose[name];
        bone.position.copy(position);
        if (p) bone.position.set(position.x + p[0] * unit, position.y + p[1] * unit, position.z + p[2] * unit);
        bone.quaternion.copy(quaternion);
        if (r) bone.quaternion.premultiply(turn.setFromEuler(euler.set(r[0], r[1], r[2], order)));
        const [sx, sy, sz] = s ?? [1, 1, 1];
        bone.scale.set(scale.x * sx * build[0], scale.y * sy * build[1], scale.z * sz * build[2]);
      }
    },
    showOutline(distance) {
      for (const outline of outlines) outline.visible = distance < OUTLINE_RANGE;
    },
  };
}
