import * as THREE from 'three';
import { Batch, SERIF, indexedGeometry, paintedTexture, shade, shapes, toonMaterial } from './toon.js';
import { GILT, TIMBER_DARK } from './palette.js';

const { lerp } = THREE.MathUtils;
const WICKER = 0xc09458;
const CRATE = 0xb07c48;
const BURLAP = 0xd8c290;
const ROPE = 0xc9b283;
const LID = 0xc23a24;
const LANTERN = 0xe0341e;
const TRADE_MARK = '商';
const SEALS = {
  cream: { size: 128, disc: '#f5e8c6', ring: '#7a1c12', text: '#5a140c' },
  red: { size: 256, disc: '#a32718', ring: '#f1d9a0', text: '#fbeecb' },
};

let vivid = null;
const emblems = {};

function vividMaterial() {
  vivid ??= toonMaterial({ vertexColors: true });
  return vivid;
}

function paintEmblem(ctx, size, { disc, ring, text }) {
  const c = size / 2;
  const unit = size / 128;
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(c, c, c - 3 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ring;
  ctx.lineWidth = 5 * unit;
  ctx.beginPath();
  ctx.arc(c, c, c - 9 * unit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = text;
  ctx.font = `700 ${Math.round(size * 0.6)}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(TRADE_MARK, c, c + 2 * unit);
}

function emblemMaterial(seal) {
  const { size, ...tones } = SEALS[seal];
  emblems[seal] ??= toonMaterial({ map: paintedTexture(size, size, (ctx) => paintEmblem(ctx, size, tones)), alphaTest: 0.5 });
  return emblems[seal];
}

export const createKit = () => ({ wood: new Batch(), vivid: new Batch(), emblem: new Batch() });

export function assembleKit(kit, seal = 'cream') {
  const group = new THREE.Group();
  group.add(kit.wood.mesh(), kit.vivid.mesh(vividMaterial()), kit.emblem.mesh(emblemMaterial(seal), { shadow: false }));
  return group;
}

export function slab(point, nu, nv, offset) {
  const cols = nu + 1;
  const grid = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) grid.push(point(i / nu, j / nv));
  const count = grid.length;
  const lower = (p) => [p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]];

  const corner = Math.floor(nv / 2) * cols + Math.floor(nu / 2);
  const between = (from, to) => new THREE.Vector3().fromArray(grid[to]).sub(new THREE.Vector3().fromArray(grid[from]));
  const face = between(corner, corner + cols + 1).cross(between(corner + 1, corner + cols));
  const flip = face.dot(new THREE.Vector3().fromArray(offset)) > 0;

  const index = [];
  const triangle = (a, b, c) => (flip ? index.push(a, c, b) : index.push(a, b, c));
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const p = j * cols + i;
      const q = p + 1;
      const r = p + cols;
      const s = r + 1;
      triangle(p, q, r);
      triangle(q, s, r);
      triangle(p + count, r + count, q + count);
      triangle(q + count, r + count, s + count);
    }
  }

  const rim = [];
  for (let i = 0; i < nu; i++) rim.push(i);
  for (let j = 0; j < nv; j++) rim.push(j * cols + nu);
  for (let i = nu; i > 0; i--) rim.push(nv * cols + i);
  for (let j = nv; j > 0; j--) rim.push(j * cols);
  const walls = rim.flatMap((k) => [grid[k], lower(grid[k])]);
  const base = count * 2;
  for (let k = 0; k < rim.length; k++) {
    const here = base + k * 2;
    const next = base + ((k + 1) % rim.length) * 2;
    triangle(here, here + 1, next);
    triangle(next, here + 1, next + 1);
  }

  const vertices = [...grid, ...grid.map(lower), ...walls];
  return indexedGeometry(vertices.flat(), new Array(vertices.length * 2).fill(0), index);
}

export function trim(b, sample, radius, color, seg = 16) {
  const points = Array.from({ length: seg + 1 }, (_, i) => new THREE.Vector3().fromArray(sample(i / seg)));
  b.add(shapes.tube(points, radius, seg), color);
}

export const sagPoint = (from, to, sag, t) => [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - sag * 4 * t * (1 - t), lerp(from[2], to[2], t)];

export const rope = (b, from, to, sag, radius = 0.025) => trim(b, (t) => sagPoint(from, to, sag, t), radius, ROPE, 10);

export const line = (b, from, to, radius = 0.012) => b.limb(from, to, radius, ROPE, { capsule: false, seg: 4 });

export function emblemPatch({ emblem: b }, [cx, cy], radius, depthAt, facing, gap = 0.05) {
  const n = 6;
  const positions = [];
  const uvs = [];
  const index = [];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = cx + ((i / n) * 2 - 1) * radius;
      const y = cy + ((j / n) * 2 - 1) * radius;
      positions.push(x, y, depthAt(x, y) + facing * gap);
      uvs.push(facing > 0 ? i / n : 1 - i / n, j / n);
      if (i === n || j === n) continue;
      const p = j * (n + 1) + i;
      const r = p + n + 1;
      if (facing > 0) index.push(p, p + 1, r, p + 1, r + 1, r);
      else index.push(p, r, p + 1, p + 1, r, r + 1);
    }
  }
  b.add(indexedGeometry(positions, uvs, index), 0xffffff);
}

export function basket({ wood, vivid: bright }, x, y, z, radius, color) {
  wood.add(shapes.cylinder(radius, radius * 0.76, radius * 0.9, 12), WICKER, { p: [x, y + radius * 0.45, z] });
  for (const [ring, high] of [[1, 0.9], [0.9, 0.45]]) {
    wood.add(shapes.torus(radius * ring, radius * 0.08, 14), shade(WICKER, 0.72), { p: [x, y + radius * high, z], r: [Math.PI / 2, 0, 0] });
  }
  for (let i = 0; i < 5; i++) {
    const turn = (i / 5) * Math.PI * 2;
    bright.add(shapes.ico(radius * 0.37, 1), shade(color, i % 2 ? 0.88 : 1), { p: [x + Math.cos(turn) * radius * 0.52, y + radius, z + Math.sin(turn) * radius * 0.52] });
  }
  bright.add(shapes.ico(radius * 0.38, 1), color, { p: [x, y + radius * 1.24, z] });
}

export function crate({ wood }, x, y, z, [w, h, d], turn = 0) {
  wood.group([x, y, z], [0, turn, 0], () => {
    wood.add(shapes.box(w, h, d), CRATE, { p: [0, h / 2, 0] });
    for (const high of [0.1, 0.9]) wood.add(shapes.box(w + 0.03, h * 0.16, d + 0.03), shade(CRATE, 0.74), { p: [0, h * high, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) wood.add(shapes.box(0.07, h * 0.98, 0.07), shade(CRATE, 0.66), { p: [sx * (w / 2 - 0.015), h / 2, sz * (d / 2 - 0.015)] });
  });
}

export function bale({ wood }, x, y, z, [w, h, d], turn = 0, color = BURLAP) {
  wood.group([x, y, z], [0, turn, 0], () => {
    wood.add(shapes.rounded(w, h, d, 0.09), color, { p: [0, h / 2, 0] });
    for (const dx of [-0.27, 0.27]) wood.add(shapes.box(0.05, h + 0.03, d + 0.03), shade(ROPE, 0.62), { p: [dx * w, h / 2, 0] });
    wood.add(shapes.box(w + 0.03, h + 0.03, 0.05), shade(ROPE, 0.62), { p: [0, h / 2, 0] });
  });
}

export function jar({ wood, vivid: bright }, x, y, z, size, glaze) {
  wood.add(shapes.lathe([[0.001, 0], [0.2, 0], [0.33, 0.18], [0.36, 0.4], [0.28, 0.62], [0.2, 0.7], [0.23, 0.76], [0.001, 0.76]], 14), glaze, { p: [x, y, z], s: size });
  bright.add(shapes.cap(0.27, Math.PI / 2.2, 12, 4), LID, { p: [x, y + 0.6 * size, z], s: size });
  bright.add(shapes.torus(0.258, 0.018, 12), GILT, { p: [x, y + 0.69 * size, z], r: [Math.PI / 2, 0, 0], s: size });
}

export function silkRoll({ wood, vivid: bright }, x, y, z, length, radius, color, turn = 0) {
  const lie = [0, turn, Math.PI / 2];
  const p = [x, y + radius, z];
  bright.add(shapes.cylinder(radius, radius, length, 12), color, { p, r: lie });
  bright.add(shapes.cylinder(radius * 1.04, radius * 1.04, length * 0.12, 12), GILT, { p, r: lie });
  wood.add(shapes.cylinder(radius * 0.38, radius * 0.38, length + 0.05, 8), TIMBER_DARK, { p, r: lie });
}

export function sack({ wood }, x, y, z, size, turn = 0) {
  wood.add(shapes.sphere(0.3, 10, 7), BURLAP, { p: [x, y + 0.21 * size, z], r: [0, turn, 0], s: [1.25 * size, 0.72 * size, 0.88 * size] });
  const reach = 0.39 * size;
  wood.add(shapes.sphere(0.075 * size, 7, 5), shade(BURLAP, 0.78), { p: [x + Math.cos(turn) * reach, y + 0.22 * size, z - Math.sin(turn) * reach] });
}

export function lantern({ wood, vivid: bright }, x, top, z, size = 1) {
  const height = 0.44 * size;
  const crown = top - 0.18;
  const foot = crown - height;
  wood.limb([x, top, z], [x, crown, z], 0.01, TIMBER_DARK, { capsule: false, seg: 4 });
  bright.add(shapes.lathe([[0.001, 0], [0.11, 0], [0.2, 0.14], [0.23, 0.5], [0.2, 0.86], [0.11, 1], [0.001, 1]], 12), LANTERN, { p: [x, foot, z], s: [size, height, size] });
  for (const y of [crown, foot]) bright.add(shapes.cylinder(0.11 * size, 0.11 * size, 0.05, 10), GILT, { p: [x, y, z] });
  bright.add(shapes.cone(0.04 * size, 0.22 * size, 6), shade(LANTERN, 0.75), { p: [x, foot - 0.14 * size, z] });
}
