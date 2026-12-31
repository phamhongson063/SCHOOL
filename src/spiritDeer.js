import * as THREE from 'three';
import { Batch, shapes, toonMaterial } from './toon.js';
import { makeRandom } from './random.js';
import { blend, taperedTube } from './spiritFoliage.js';

const TAU = Math.PI * 2;
const COAT = [0xbab4e2, 0xf1eefd, 0xffffff];
const TIP = [0xffffff, 0xd9d2ff, 0x9fe8f0];
const ANTLER = [0xe8b45a, 0xfff0c0, 0xd2fff4];
const PETAL = [0xff8cc8, 0xffe0f0];
const GLOW = 0x9ffff0;
const MARK = 0x62dcd2;
const CELL = 0.023;
const BLOCK = 6;
const LIMITS = { x: [-0.26, 0.26], y: [0.03, 1.9], z: [-0.92, 1.02] };
const GRIP = 26;
const REACH = { torso: 0.6, limbs: 1.35 };

const BONES = {
  body: { at: [0, 1, 0] },
  neck: { at: [0, 1.1, 0.38], parent: 'body' },
  nape: { at: [0, 1.36, 0.51], parent: 'neck' },
  head: { at: [0, 1.65, 0.62], parent: 'nape' },
  tail: { at: [0, 1.1, -0.6], parent: 'body' },
};
const LEGS = [
  { name: 'frontLeft', side: 1, front: true, beat: 0 },
  { name: 'frontRight', side: -1, front: true, beat: Math.PI },
  { name: 'hindLeft', side: 1, front: false, beat: Math.PI * 1.5 },
  { name: 'hindRight', side: -1, front: false, beat: Math.PI * 0.5 },
];
for (const { name, side, front } of LEGS) {
  BONES[name] = { at: front ? [side * 0.1, 0.96, 0.34] : [side * 0.11, 0.98, -0.42], parent: 'body' };
  BONES[`${name}Low`] = { at: front ? [side * 0.108, 0.5, 0.36] : [side * 0.112, 0.5, -0.55], parent: name };
}

const TORSO = [
  { bone: 'body', a: [0, 1.0, 0.27], b: [0, 1.03, -0.12], r: [0.212, 0.172] },
  { bone: 'body', a: [0, 1.03, -0.12], b: [0, 1.045, -0.43], r: [0.172, 0.196] },
  { bone: 'body', a: [0, 1.12, 0.26], b: [0, 1.13, -0.42], r: [0.115, 0.115] },
  { bone: 'body', a: [0, 0.97, 0.4], b: [0, 1.08, 0.42], r: [0.135, 0.15] },
  { bone: 'neck', a: [0, 1.09, 0.4], b: [0, 1.36, 0.51], r: [0.158, 0.108] },
  { bone: 'nape', a: [0, 1.36, 0.51], b: [0, 1.64, 0.615], r: [0.108, 0.078] },
  { bone: 'head', a: [0, 1.708, 0.64], b: [0, 1.7, 0.7], r: [0.084, 0.078], melt: 0.05 },
  { bone: 'head', a: [0, 1.672, 0.66], b: [0, 1.636, 0.8], r: [0.058, 0.034], melt: 0.03 },
  { bone: 'head', a: [0, 1.69, 0.72], b: [0, 1.638, 0.9], r: [0.062, 0.034], melt: 0.03 },
  { bone: 'head', a: [0, 1.636, 0.9], b: [0, 1.628, 0.935], r: [0.034, 0.031], melt: 0.02 },
  { bone: 'tail', a: [0, 1.13, -0.58], b: [0, 1.05, -0.7], r: [0.05, 0.066], melt: 0.06 },
  { bone: 'tail', a: [0, 1.05, -0.7], b: [0, 0.9, -0.77], r: [0.066, 0.016], melt: 0.03 },
];
const limb = (leg) => {
  const low = `${leg.name}Low`;
  const s = leg.side;
  return leg.front
    ? [
        { bone: leg.name, a: [s * 0.095, 1.0, 0.33], b: [s * 0.115, 0.79, 0.3], r: [0.115, 0.074] },
        { bone: leg.name, a: [s * 0.115, 0.79, 0.3], b: [s * 0.108, 0.5, 0.36], r: [0.072, 0.043] },
        { bone: low, a: [s * 0.108, 0.5, 0.36], b: [s * 0.106, 0.16, 0.35], r: [0.043, 0.029] },
        { bone: low, a: [s * 0.106, 0.16, 0.35], b: [s * 0.106, 0.08, 0.375], r: [0.034, 0.031] },
      ]
    : [
        { bone: leg.name, a: [s * 0.1, 1.0, -0.43], b: [s * 0.128, 0.79, -0.36], r: [0.16, 0.1] },
        { bone: leg.name, a: [s * 0.128, 0.79, -0.36], b: [s * 0.112, 0.5, -0.55], r: [0.096, 0.043] },
        { bone: low, a: [s * 0.112, 0.52, -0.555], b: [s * 0.107, 0.17, -0.5], r: [0.044, 0.03] },
        { bone: low, a: [s * 0.107, 0.17, -0.5], b: [s * 0.107, 0.08, -0.47], r: [0.035, 0.031] },
      ];
};
const LIMBS = LEGS.map(limb);
const PARTS = [...TORSO, ...LIMBS.flat()];

function gap(part, x, y, z) {
  const { a, b, r } = part;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  const gx = px - dx * t;
  const gy = py - dy * t;
  const gz = pz - dz * t;
  return Math.sqrt(gx * gx + gy * gy + gz * gz) - (r[0] + (r[1] - r[0]) * t);
}

function melt(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function skinGap(x, y, z) {
  let torso = 1;
  if (y > REACH.torso) for (const part of TORSO) torso = melt(torso, gap(part, x, y, z), part.melt ?? 0.09);
  let best = torso;
  if (y > REACH.limbs) return best;
  for (const parts of LIMBS) {
    if (parts[0].a[0] * x < -0.004) continue;
    let leg = 1;
    for (const part of parts) leg = melt(leg, gap(part, x, y, z), 0.045);
    best = Math.min(best, melt(torso, leg, 0.085));
  }
  return best;
}

function slope(x, y, z) {
  const e = 0.004;
  const n = [0, 0, 0];
  for (const [i, j, k] of [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]]) {
    const d = skinGap(x + i * e, y + j * e, z + k * e);
    n[0] += i * d;
    n[1] += j * d;
    n[2] += k * d;
  }
  const length = Math.hypot(...n) || 1;
  return n.map((v) => v / length);
}

function surfacePoint(from, toward) {
  const length = Math.hypot(...toward);
  const dir = toward.map((v) => v / length);
  const spot = [...from];
  for (let i = 0; i < 40; i++) {
    const d = skinGap(...spot);
    if (d < 0.0008) break;
    spot.forEach((v, k) => (spot[k] = v + dir[k] * d * 0.9));
  }
  return spot;
}

function sampleGrid() {
  const size = ['x', 'y', 'z'].map((axis) => Math.ceil((LIMITS[axis][1] - LIMITS[axis][0]) / CELL / BLOCK) * BLOCK + 1);
  const [nx, ny, nz] = size;
  const values = new Float32Array(nx * ny * nz).fill(1);
  const at = (i, j, k) => [LIMITS.x[0] + i * CELL, LIMITS.y[0] + j * CELL, LIMITS.z[0] + k * CELL];
  const reach = (BLOCK * CELL * Math.sqrt(3)) / 2 + 0.05;
  for (let bk = 0; bk < nz - 1; bk += BLOCK) {
    for (let bj = 0; bj < ny - 1; bj += BLOCK) {
      for (let bi = 0; bi < nx - 1; bi += BLOCK) {
        const middle = skinGap(...at(bi + BLOCK / 2, bj + BLOCK / 2, bk + BLOCK / 2));
        const near = Math.abs(middle) < reach;
        for (let k = bk; k <= bk + BLOCK; k++) {
          for (let j = bj; j <= bj + BLOCK; j++) {
            for (let i = bi; i <= bi + BLOCK; i++) {
              const n = i + nx * (j + ny * k);
              if (near) values[n] = skinGap(...at(i, j, k));
              else if (values[n] === 1 && middle < 0) values[n] = -1;
            }
          }
        }
      }
    }
  }
  return { values, size };
}

function wrapSkin() {
  const { values, size } = sampleGrid();
  const [nx, ny, nz] = size;
  const index = (i, j, k) => i + nx * (j + ny * k);
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const points = [];
  const facing = [];
  const faces = [];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const v = corners.map(([a, b, c]) => values[index(i + a, j + b, k + c)]);
        const inside = v.filter((d) => d < 0).length;
        if (!inside || inside === 8) continue;
        const sum = [0, 0, 0];
        let count = 0;
        for (const [p, q] of edges) {
          if (v[p] < 0 === v[q] < 0) continue;
          const t = v[p] / (v[p] - v[q]);
          for (let n = 0; n < 3; n++) sum[n] += corners[p][n] + (corners[q][n] - corners[p][n]) * t;
          count += 1;
        }
        const spot = [LIMITS.x[0] + (i + sum[0] / count) * CELL, LIMITS.y[0] + (j + sum[1] / count) * CELL, LIMITS.z[0] + (k + sum[2] / count) * CELL];
        const normal = slope(...spot);
        const off = skinGap(...spot);
        vertexOf[index(i, j, k)] = points.length / 3;
        points.push(...spot.map((value, n) => value - normal[n] * off));
        facing.push(normal);
      }
    }
  }
  const quad = (a, b, c, d, flip) => {
    if ([a, b, c, d].some((v) => v < 0)) return;
    faces.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const here = values[index(i, j, k)] < 0;
        const cell = (a, b, c) => vertexOf[index(i - a, j - b, k - c)];
        if (here !== values[index(i + 1, j, k)] < 0) quad(cell(0, 1, 1), cell(0, 0, 1), cell(0, 0, 0), cell(0, 1, 0), !here);
        if (here !== values[index(i, j + 1, k)] < 0) quad(cell(1, 0, 1), cell(1, 0, 0), cell(0, 0, 0), cell(0, 0, 1), !here);
        if (here !== values[index(i, j, k + 1)] < 0) quad(cell(1, 1, 0), cell(0, 1, 0), cell(0, 0, 0), cell(1, 0, 0), !here);
      }
    }
  }
  return { points, facing, faces };
}

function addFur(skin) {
  const rand = makeRandom(4747);
  const tufts = [];
  const add = (from, toward, drop, length, width, rise, tint) => {
    const root = surfacePoint(from, toward);
    const normal = slope(...root);
    const fall = drop.map((v, k) => v + normal[k] * rise);
    const size = Math.hypot(...fall);
    tufts.push({ root: root.map((v, k) => v - normal[k] * 0.012), fall: fall.map((v) => (v / size) * length), normal, width, tint });
  };
  for (let row = 0; row < 11; row++) {
    const t = row / 10;
    const count = 13;
    for (let k = 0; k < count; k++) {
      const a = ((k + (row % 2) * 0.5) / count - 0.5) * 2.5 + (rand() - 0.5) * 0.12;
      const y = 0.95 + t * 0.46;
      const z = 0.4 + t * 0.13;
      add([Math.sin(a) * 0.5, y + 0.03, z + Math.cos(a) * 0.5], [-Math.sin(a), 0, -Math.cos(a)], [Math.sin(a) * 0.12, -1, 0.05], 0.15 - t * 0.05 + rand() * 0.035, 0.021, 0.3, 0);
    }
  }
  for (let row = 0; row < 20; row++) {
    const t = row / 19;
    for (const side of [-1.6, -0.6, 0.6, 1.6]) add([side * 0.03, 1.27 + t * 0.6, 0.1 + t * 0.4], [0, -0.45, 1], [side * 0.42, -1, -0.42 + rand() * 0.2], 0.17 - Math.abs(t - 0.4) * 0.1 + rand() * 0.04, 0.019, 0.3, 1);
  }
  for (let k = 0; k < 44; k++) {
    const a = rand() * TAU;
    const y = 0.92 + rand() * 0.2;
    const z = -0.76 + (y - 0.9) * 0.55;
    add([Math.sin(a) * 0.3, y, z + Math.cos(a) * 0.3], [-Math.sin(a), 0, -Math.cos(a)], [Math.sin(a) * 0.25, -1, -0.2], 0.12 + rand() * 0.06, 0.021, 0.28, 1);
  }
  const { points, facing, faces } = skin;
  const tints = new Map();
  for (const tuft of tufts) {
    const { root, fall, normal, width, tint } = tuft;
    const across = [normal[1] * fall[2] - normal[2] * fall[1], normal[2] * fall[0] - normal[0] * fall[2], normal[0] * fall[1] - normal[1] * fall[0]];
    const size = Math.hypot(...across) || 1;
    const side = across.map((v) => (v / size) * width);
    const base = points.length / 3;
    const spots = [
      [0, -0.7], [0, 0.7], [0.5, -1], [0.5, 1], [1, 0],
    ].map(([t, w]) => root.map((v, k) => v + fall[k] * t + side[k] * w * (1 - t * 0.35) + normal[k] * Math.sin(t * Math.PI) * 0.012));
    spots.forEach((spot, k) => {
      points.push(...spot);
      tints.set(base + k, { t: [0, 0, 0.5, 0.5, 1][k], tint, root });
      facing.push(normal);
    });
    for (const [a, b, c] of [[0, 3, 1], [0, 2, 3], [2, 4, 3]]) faces.push(base + a, base + b, base + c);
  }
  return tints;
}

function skinGeometry(names) {
  const skin = wrapSkin();
  const tints = addFur(skin);
  const count = skin.points.length / 3;
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [skin.points[i * 3], skin.points[i * 3 + 1], skin.points[i * 3 + 2]];
    const fur = tints.get(i);
    const facing = skin.facing[i];
    normal.set(facing, i * 3);
    const [rx, ry, rz] = fur?.root ?? [x, y, z];
    const pull = {};
    for (const part of PARTS) pull[part.bone] = Math.min(pull[part.bone] ?? 1, gap(part, rx, ry, rz));
    const top = Object.entries(pull)
      .map(([bone, d]) => [names.indexOf(bone), Math.exp(-Math.max(d, -0.02) * GRIP * 2)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const total = top.reduce((sum, [, weight]) => sum + weight, 0);
    top.forEach(([bone, weight], k) => {
      skinIndex[i * 4 + k] = bone;
      skinWeight[i * 4 + k] = weight / total;
    });
    const under = facing[1] * 0.3 + (ry > 0.72 ? 0.62 + (ry - 1.02) * 0.55 : 0.5 + ry * 0.3);
    const muzzle = Math.max(0, (rz - 0.78) * 2.2) * (ry > 1.5 ? 1 : 0);
    const tone = fur ? blend(fur.tint ? TIP : [COAT[1], COAT[2]], fur.tint ? fur.t * 0.95 : 0.35 + fur.t * 0.65) : blend(COAT, under);
    color.set([tone.r * (1 - muzzle * 0.12), tone.g * (1 - muzzle * 0.3), tone.b * (1 - muzzle * 0.16)], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(skin.points, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(skin.faces);
  return geometry;
}

function furMaterial() {
  const material = toonMaterial({ vertexColors: true, emissive: 0x34324a, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.6);
      outgoingLight += vec3(0.42, 0.62, 0.72) * rim * 0.55;
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'spiritDeer';
  return material;
}

const smoothTube = (points, radiusAt, rings, sides) => taperedTube(points, radiusAt, { rings, sides, wobble: 0 });

function addBlossom(b, at, size, tilt) {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + tilt;
    b.add(shapes.sphere(1, 7, 5), PETAL[0], { p: [at[0] + Math.cos(a) * size * 0.62, at[1] + Math.sin(a) * size * 0.62, at[2]], s: [size * 0.6, size * 0.4, size * 0.16], r: [0, 0, a], paint: (x) => blend(PETAL, 0.5 - x * 0.5) });
  }
  b.add(shapes.sphere(size * 0.26, 7, 5), 0xfff2a8, { p: [at[0], at[1], at[2] + size * 0.12] });
}

function crownParts() {
  const b = new Batch();
  for (const side of [-1, 1]) {
    const at = ([x, y, z]) => [side * x, y, z];
    const gold = { paint: (x, y) => blend(ANTLER, (y - 1.76) * 1.25) };
    const beam = [[0.042, 1.76, 0.63], [0.085, 1.88, 0.585], [0.19, 2.02, 0.53], [0.29, 2.19, 0.53], [0.315, 2.37, 0.6], [0.265, 2.53, 0.68]].map(at);
    b.add(smoothTube(beam, (t) => 0.0225 * (1 - t) ** 0.7 + 0.004, 34, 8), ANTLER[0], gold);
    for (const [tine, girth] of [
      [[[0.082, 1.87, 0.588], [0.1, 1.93, 0.68], [0.095, 2.03, 0.745], [0.075, 2.12, 0.755]], 0.013],
      [[[0.18, 2.005, 0.533], [0.27, 2.06, 0.47], [0.36, 2.15, 0.45], [0.405, 2.26, 0.475]], 0.0135],
      [[[0.285, 2.175, 0.53], [0.25, 2.27, 0.45], [0.2, 2.38, 0.425], [0.17, 2.49, 0.45]], 0.0125],
      [[[0.312, 2.32, 0.575], [0.385, 2.4, 0.57], [0.43, 2.5, 0.6], [0.435, 2.58, 0.64]], 0.0105],
    ]) {
      const points = tine.map(at);
      b.add(smoothTube(points, (t) => girth * (1 - t) ** 0.7 + 0.003, 16, 7), ANTLER[0], gold);
      b.add(shapes.sphere(0.011, 8, 6), GLOW, { p: points[3] });
    }
    b.add(shapes.sphere(0.012, 8, 6), GLOW, { p: beam[5] });
    for (const [spot, size, tilt] of [[[0.105, 1.905, 0.625], 0.03, 0.2], [[0.225, 2.075, 0.555], 0.034, 0.9], [[0.31, 2.27, 0.575], 0.028, 0.5], [[0.35, 2.13, 0.475], 0.022, 1.2]]) addBlossom(b, at(spot), size, tilt);
    for (const [x, y, z, drop] of [[0.262, 2.13, 0.5, 0.15], [0.385, 2.2, 0.46, 0.2]]) {
      b.add(shapes.cylinder(0.0016, 0.0016, drop, 4), GLOW, { p: at([x, y - drop / 2, z]) });
      b.add(shapes.sphere(0.011, 7, 6), 0xfff2c0, { p: at([x, y - drop, z]), s: [0.8, 1.5, 0.8] });
    }
  }
  const brow = surfacePoint([0, 1.9, 0.95], [0, -0.75, -1]);
  b.add(new THREE.OctahedronGeometry(0.02), GLOW, { p: brow, s: [0.6, 1.35, 0.5], r: [-0.65, 0, 0] });
  return b;
}

function faceParts() {
  const b = new Batch();
  b.add(shapes.sphere(1, 12, 9), 0x4a3c5c, { p: surfacePoint([0, 1.68, 1.15], [0, -0.18, -1]).map((v, k) => (k === 2 ? v - 0.004 : v)), s: [0.022, 0.0135, 0.0085], paint: (x, y) => blend([0x3a2f4a, 0x7d6a92], 0.4 + y * 0.6) });
  for (const side of [-1, 1]) {
    const eye = surfacePoint([side * 0.4, 1.722, 0.78], [-side, 0, -0.2]);
    const normal = slope(...eye);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal));
    const lift = (d, up = 0, along = 0) => [eye[0] + normal[0] * d, eye[1] + normal[1] * d + up, eye[2] + normal[2] * d + along];
    b.add(shapes.sphere(1, 14, 10), 0x5a4a80, { p: lift(-0.001), q, s: [0.026, 0.0235, 0.0085] });
    b.add(shapes.sphere(1, 14, 10), 0x1c1530, { p: lift(0.002), q, s: [0.0215, 0.0205, 0.0085], paint: (x, y) => blend([0x4a6cc0, 0x231a3c, 0x140e24], 0.5 + y * 0.6) });
    b.add(shapes.sphere(0.0062, 8, 6), 0xffffff, { p: lift(0.0095, 0.0075, 0.005) });
    b.add(shapes.sphere(0.003, 6, 5), 0xd8f4ff, { p: lift(0.0095, -0.007, -0.006) });
    const lash = [-0.026, -0.01, 0.012, 0.028].map((along, k) => {
      const p = lift(0.006, [0.006, 0.0225, 0.022, 0.004][k], -along);
      return p;
    });
    b.add(smoothTube(lash, () => 0.0026, 8, 5), 0x2a2040);
    const ear = new THREE.SphereGeometry(1, 14, 10);
    const points = ear.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      const taper = 1 - 0.55 * Math.max(0, x) ** 1.6;
      points.setXYZ(i, x, points.getY(i) * taper - x * x * 0.12, points.getZ(i) * taper + (1 - Math.abs(points.getY(i))) * 0.35);
    }
    ear.computeVertexNormals();
    b.add(ear, COAT[2], { p: [side * 0.148, 1.8, 0.6], s: [0.098, 0.043, 0.017], r: [0.1, side > 0 ? 0.35 : Math.PI - 0.35, side * 0.42], paint: (x, y, z) => (z > 0.42 ? blend([0xf6b4d6, 0xffe2f0], 0.4 + Math.abs(x) * 0.6) : blend(COAT, 0.72 + x * 0.28)) });
  }
  return b;
}

function markParts() {
  const b = new Batch();
  const spots = [[-0.5, 1.13, 0.016], [-0.41, 1.17, 0.021], [-0.31, 1.18, 0.018], [-0.21, 1.17, 0.022], [-0.1, 1.165, 0.017], [0.01, 1.165, 0.02], [0.12, 1.17, 0.015], [-0.45, 1.075, 0.014], [-0.35, 1.095, 0.017], [-0.24, 1.085, 0.014], [-0.13, 1.09, 0.016], [-0.02, 1.085, 0.013], [-0.4, 1.005, 0.012], [-0.29, 1.015, 0.013]];
  for (const side of [-1, 1]) {
    for (const [z, y, r] of spots) {
      const at = surfacePoint([side * 0.5, y, z], [-side, 0, 0]);
      const normal = slope(...at);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal));
      b.add(new THREE.CircleGeometry(r, 14), MARK, { p: at.map((v, k) => v + normal[k] * 0.004), q });
    }
  }
  return b;
}

export function createDeerBody() {
  const root = new THREE.Group();
  const names = Object.keys(BONES);
  const bones = {};
  for (const name of names) {
    const { at, parent } = BONES[name];
    const from = parent ? BONES[parent].at : [0, 0, 0];
    const bone = new THREE.Bone();
    bone.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    bones[name] = bone;
    if (parent) bones[parent].add(bone);
  }
  const skin = new THREE.SkinnedMesh(skinGeometry(names), furMaterial());
  skin.add(bones.body);
  skin.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(names.map((name) => bones[name])));
  skin.frustumCulled = false;
  root.add(skin);

  const plain = toonMaterial({ vertexColors: true, emissive: 0x34324a });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const pin = (name, batch, material) => {
    const mesh = batch.mesh(material, { shadow: false });
    mesh.receiveShadow = false;
    mesh.position.set(...BONES[name].at.map((v) => -v));
    bones[name].add(mesh);
  };
  pin('head', faceParts(), plain);
  pin('head', crownParts(), glow);
  pin('body', markParts(), glow);
  for (const leg of LEGS) {
    const hoof = new Batch();
    const [x, , z] = leg.front ? [leg.side * 0.106, 0, 0.385] : [leg.side * 0.107, 0, -0.46];
    hoof.add(shapes.cylinder(0.03, 0.041, 0.075, 12), ANTLER[0], { p: [x, 0.0375, z], s: [1, 1, 1.22], paint: (px, py) => blend([0xb07a34, 0xf0c470], 0.5 + py * 9) });
    hoof.add(shapes.torus(0.033, 0.0055, 16), GLOW, { p: [x, 0.083, z], r: [Math.PI / 2, 0, 0], s: [1, 1.12, 1] });
    pin(`${leg.name}Low`, hoof, glow);
  }

  return {
    root,
    pose({ t, gait, phase, bow, turn, chewing }) {
      const { body, neck, nape, head, tail } = bones;
      body.position.y = 1 + Math.abs(Math.sin(phase)) * 0.016 * gait + Math.sin(t * 1.5) * 0.004 - bow * 0.045;
      body.rotation.set(bow * 0.09, 0, Math.sin(phase) * 0.012 * gait);
      const nod = Math.sin(phase * 2) * 0.03 * gait;
      neck.rotation.set(bow * 0.98 + nod + 0.03 * Math.sin(t * 0.8), turn * 0.32, 0);
      nape.rotation.set(bow * 0.92 + nod * 0.6, turn * 0.34, 0);
      head.rotation.set(-bow * 0.5 - nod + (chewing ? Math.sin(t * 5) * 0.03 : 0), turn * 0.34, Math.sin(t * 0.6) * 0.03);
      tail.rotation.set(0.12 * gait + Math.sin(t * 1.3) * 0.05, 0, Math.sin(t * 2.3) * 0.16);
      for (const leg of LEGS) {
        const swing = phase + leg.beat;
        const lift = Math.max(0, Math.cos(swing));
        bones[leg.name].rotation.x = -Math.sin(swing) * 0.36 * gait - bow * 0.09 + (leg.front ? -0.16 : 0.2) * lift * gait;
        bones[`${leg.name}Low`].rotation.x = (leg.front ? 0.78 : -0.42) * lift * gait;
      }
      glow.color.setScalar(0.93 + 0.07 * Math.sin(t * 1.6));
    },
  };
}
