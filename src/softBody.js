import { unit } from './petShapes.js';

const BLOCK = 5;

function gap({ a, b, r, squash }, x, y, z) {
  let px = x - a[0];
  let py = y - a[1];
  let pz = z - a[2];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  px -= dx * t;
  py -= dy * t;
  pz -= dz * t;
  const radius = r[0] + (r[1] - r[0]) * t;
  if (!squash) return Math.hypot(px, py, pz) - radius;
  return (Math.hypot(px / squash[0], py / squash[1], pz / squash[2]) - radius) * Math.min(...squash);
}

function melt(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function softField(shapes) {
  return (x, y, z) => {
    let best = 1e3;
    for (const shape of shapes) best = melt(best, gap(shape, x, y, z), shape.melt ?? 0.1);
    return best;
  };
}

export function fieldSlope(field, [x, y, z], e = 0.01) {
  return unit([field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)]);
}

export function castOnto(field, from, toward, reach = 40) {
  const dir = unit(toward);
  const at = [...from];
  for (let i = 0; i < reach; i++) {
    const d = field(...at);
    if (d < 0.002) break;
    for (let k = 0; k < 3; k++) at[k] += dir[k] * d * 0.9;
  }
  return { at, normal: fieldSlope(field, at) };
}

export function* wrapSteps(field, limits, cell) {
  const size = limits.map(([low, high]) => Math.ceil((high - low) / cell / BLOCK) * BLOCK + 1);
  const [nx, ny, nz] = size;
  const values = new Float32Array(nx * ny * nz).fill(1);
  const index = (i, j, k) => i + nx * (j + ny * k);
  const point = (i, j, k) => [limits[0][0] + i * cell, limits[1][0] + j * cell, limits[2][0] + k * cell];
  const reach = (BLOCK * cell * Math.sqrt(3)) / 2 + cell * 2;
  for (let bk = 0; bk < nz - 1; bk += BLOCK) for (let bj = 0; bj < ny - 1; bj += BLOCK) for (let bi = 0; bi < nx - 1; bi += BLOCK) {
    if (!bi) yield;
    const middle = field(...point(bi + BLOCK / 2, bj + BLOCK / 2, bk + BLOCK / 2));
    const near = Math.abs(middle) < reach;
    if (!near && middle > 0) continue;
    for (let k = bk; k <= bk + BLOCK; k++) for (let j = bj; j <= bj + BLOCK; j++) for (let i = bi; i <= bi + BLOCK; i++) {
      const n = index(i, j, k);
      if (near) values[n] = field(...point(i, j, k));
      else if (values[n] === 1) values[n] = -1;
    }
  }
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const vertices = [];
  const faces = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (!i && j % BLOCK === 0) yield;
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
    const at = [i, j, k].map((value, n) => limits[n][0] + (value + sum[n] / count) * cell);
    const normal = fieldSlope(field, at);
    const off = field(...at);
    vertexOf[index(i, j, k)] = vertices.length;
    vertices.push({ at: at.map((value, n) => value - normal[n] * off), normal });
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    faces.push(...(flip ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]]));
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if (i === 1 && j === 1) yield;
    const here = values[index(i, j, k)] < 0;
    const at = (a, b, c) => vertexOf[index(i - a, j - b, k - c)];
    if (here !== values[index(i + 1, j, k)] < 0) quad(at(0, 1, 1), at(0, 0, 1), at(0, 0, 0), at(0, 1, 0), !here);
    if (here !== values[index(i, j + 1, k)] < 0) quad(at(1, 0, 1), at(1, 0, 0), at(0, 0, 0), at(0, 0, 1), !here);
    if (here !== values[index(i, j, k + 1)] < 0) quad(at(1, 1, 0), at(0, 1, 0), at(0, 0, 0), at(1, 0, 0), !here);
  }
  return { vertices, faces };
}

export function wrapField(field, limits, cell) {
  const steps = wrapSteps(field, limits, cell);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

const GRIP = 9;

export function bonePull(shapes, [x, y, z]) {
  const near = new Map();
  for (const shape of shapes) near.set(shape.bone, Math.min(near.get(shape.bone) ?? Infinity, gap(shape, x, y, z)));
  const top = [...near].map(([bone, d]) => [bone, Math.exp(-Math.max(d, -0.05) * GRIP)]).sort((a, b) => b[1] - a[1]).slice(0, 2);
  const total = top.reduce((sum, [, weight]) => sum + weight, 0);
  return top.map(([bone, weight]) => [bone, weight / total]);
}

export function bodyPart(list, shapes, { limits, cell, paint }) {
  const { vertices, faces } = wrapField(softField(shapes), limits, cell * (list.grain ?? 1));
  const tagged = vertices.map((vertex) => ({ ...vertex, bone: bonePull(shapes, vertex.at), tint: paint(vertex) }));
  const part = { bone: null, glow: false, position: [], normal: [], color: [], bones: [] };
  for (const face of faces) for (const i of face) {
    const { at, normal, tint, bone } = tagged[i];
    part.position.push(...at);
    part.normal.push(...normal);
    part.color.push(...tint);
    part.bones.push(bone);
  }
  list.parts.push(part);
}
