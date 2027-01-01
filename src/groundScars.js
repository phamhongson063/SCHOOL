import * as THREE from 'three';
import { LOW_POWER } from './quality.js';
import { between, makeRandom } from './random.js';
import { ROAD } from './road.js';
import { groundColorAt } from './scenery.js';
import { toonMaterial } from './toon.js';

const SCARS = LOW_POWER ? 6 : 10;
const DEBRIS = LOW_POWER ? 26 : 54;
const SIDES = 30;
const OPEN = 0.16;
const HOLD = [22, 30];
const SINK = 5;
const MERGE = 0.5;
const GLOW_SECONDS = 2.6;
const GRAVITY = 17;
const BOUNCE = 0.36;
const ORDER = { mask: 40, pit: 41 };
const SOIL = 0x6b5138;
const ROWS = [[1, 0], [0.96, -0.34], [0.84, -0.7], [0.55, -0.92], [0.2, -1]];
const DEPTH_SHADE = [0.5, 0.32, 0.2, 0.13, 0.09];
const RIM = [[1, 0.35], [1.07, 1], [1.17, 0.55], [1.34, 0]];
const RAYS = 8;
const TAU = Math.PI * 2;
const PIECES = 3;

const outline = (() => {
  const rand = makeRandom(71);
  return Array.from({ length: SIDES }, (_, i) => 0.94 + 0.09 * Math.sin(i * 1.9 + 0.7) + (rand() - 0.5) * 0.2);
})();

function surface(rows, shade) {
  const at = [];
  const tone = [];
  const ring = (row, k) => {
    const angle = ((k % SIDES) / SIDES) * TAU;
    const [reach, height] = row(k % SIDES);
    return [Math.cos(angle) * reach, height, Math.sin(angle) * reach];
  };
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < SIDES; k++) {
      const [a, b, c, d] = [ring(rows[i], k), ring(rows[i], k + 1), ring(rows[i + 1], k + 1), ring(rows[i + 1], k)];
      for (const [x, y, z] of [[a, b, d], [b, c, d]]) at.push(...x, ...y, ...z);
      for (let n = 0; n < 2; n++) for (let v = 0; v < 3; v++) tone.push(...Array(3).fill(shade(i, k, n)));
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  return shape;
}

function upright(shape) {
  const at = shape.attributes.position;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i);
    b.fromBufferAttribute(at, i + 1);
    c.fromBufferAttribute(at, i + 2);
    if (b.clone().sub(a).cross(c.clone().sub(a)).y >= 0) continue;
    at.setXYZ(i + 1, c.x, c.y, c.z);
    at.setXYZ(i + 2, b.x, b.y, b.z);
  }
  shape.computeVertexNormals();
  return shape;
}

function pitShape() {
  const rand = makeRandom(19);
  const bumps = ROWS.map((_, i) => Array.from({ length: SIDES }, () => (i && i < ROWS.length ? (rand() - 0.5) * 0.16 : 0)));
  const rows = ROWS.map(([reach, depth], i) => (k) => [outline[k] * reach * (1 + bumps[i][k] * 0.6), depth + bumps[i][k]]);
  rows.push(() => [0.001, -1]);
  return upright(surface(rows, (i, k, n) => DEPTH_SHADE[Math.min(i, DEPTH_SHADE.length - 1)] * (0.84 + ((k * 7 + i * 3 + n) % 5) * 0.07)));
}

function rimShape() {
  const rand = makeRandom(43);
  const swell = Array.from({ length: SIDES }, (_, k) => Math.max(0.06, 0.62 + 0.4 * Math.sin(k * 1.3) + (rand() - 0.5) * 0.9));
  const rows = RIM.map(([reach, height], i) => (k) => [outline[k] * reach + (i ? 0.05 * Math.sin(k * 2.3 + i) : 0), height * swell[k]]);
  return upright(surface(rows, (i, k, n) => 0.84 + ((k * 5 + i * 2 + n) % 4) * 0.09));
}

function maskShape() {
  return upright(surface([(k) => [outline[k], 0], () => [0.001, 0]], () => 1));
}

function crackShape() {
  const rand = makeRandom(29);
  const points = [];
  for (let ray = 0; ray < RAYS; ray++) {
    let angle = (ray / RAYS) * TAU + (rand() - 0.5) * 0.5;
    let [x, z] = [Math.cos(angle) * 0.85, Math.sin(angle) * 0.85];
    const steps = 5;
    const reach = 0.5 + rand() * 0.9;
    for (let i = 0; i < steps; i++) {
      const [nx, nz] = [x + (Math.cos(angle) * reach) / steps, z + (Math.sin(angle) * reach) / steps];
      const wide = (k) => 0.1 * (1 - k / steps) + 0.004;
      const [sx, sz] = [-Math.sin(angle), Math.cos(angle)];
      const corners = [[x + sx * wide(i), z + sz * wide(i)], [x - sx * wide(i), z - sz * wide(i)], [nx + sx * wide(i + 1), nz + sz * wide(i + 1)], [nx - sx * wide(i + 1), nz - sz * wide(i + 1)]];
      for (const k of [0, 2, 1, 1, 2, 3]) points.push(corners[k][0], 0, corners[k][1]);
      [x, z] = [nx, nz];
      angle += (rand() - 0.5) * 1.1;
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return shape;
}

function clodShape(seed) {
  const rand = makeRandom(seed);
  const shape = new THREE.IcosahedronGeometry(1, 0);
  const at = shape.attributes.position;
  const pull = new Map();
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((value) => value.toFixed(2)).join();
    if (!pull.has(key)) pull.set(key, 0.68 + rand() * 0.55);
    at.setXYZ(i, at.getX(i) * pull.get(key), at.getY(i) * pull.get(key) * 0.72, at.getZ(i) * pull.get(key));
  }
  shape.computeVertexNormals();
  return shape;
}

export function createGroundScars(scene, floorAt) {
  const mask = new THREE.InstancedMesh(maskShape(), new THREE.MeshBasicMaterial({ colorWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), SCARS);
  const pitLook = toonMaterial({ vertexColors: true });
  Object.assign(pitLook, { depthTest: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc });
  const pit = new THREE.InstancedMesh(pitShape(), pitLook, SCARS);
  const rim = new THREE.InstancedMesh(rimShape(), toonMaterial({ vertexColors: true }), SCARS);
  const cracks = new THREE.InstancedMesh(crackShape(), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), SCARS);
  const clods = Array.from({ length: PIECES }, (_, i) => new THREE.InstancedMesh(clodShape(5 + i * 9), toonMaterial(), SCARS * Math.ceil(DEBRIS / PIECES)));
  mask.renderOrder = ORDER.mask;
  pit.renderOrder = ORDER.pit;
  const meshes = [mask, pit, rim, cracks, ...clods];
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.raycast = () => {};
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, nothing);
    scene.add(mesh);
  }
  const perKind = clods[0].count / SCARS;
  const scars = Array.from({ length: SCARS }, () => null);
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const size = new THREE.Vector3();
  const tint = new THREE.Color();
  const soil = new THREE.Color();
  let clock = 0;

  function throwClod(at, radius) {
    const angle = Math.random() * TAU;
    const speed = between(1.6, 7.4) * (0.75 + radius * 0.16);
    const start = radius * between(0.1, 0.75);
    return { x: at.x + Math.cos(angle) * start, y: at.y + 0.05, z: at.z + Math.sin(angle) * start, vx: Math.cos(angle) * speed, vy: between(3.6, 10.5), vz: Math.sin(angle) * speed, size: between(0.045, 0.11) + (Math.random() < 0.16 ? between(0.04, 0.09) : 0), turn: [Math.random() * TAU, Math.random() * TAU, 0], spin: [between(-11, 11), between(-11, 11), between(-11, 11)], resting: false };
  }

  function carve(index, at, radius) {
    groundColorAt(at.x, at.z, tint);
    const turf = tint.clone();
    const paved = at.z > ROAD.z0 && at.z < ROAD.z1;
    soil.setHex(SOIL).lerp(turf, paved ? 0 : 0.14);
    pit.setColorAt(index, soil);
    rim.setColorAt(index, tint.copy(soil).lerp(paved ? soil : turf, 0.3).multiplyScalar(1.12));
    const pieces = Array.from({ length: perKind * PIECES }, () => throwClod(at, radius));
    pieces.forEach((_, i) => clods[i % PIECES].setColorAt(index * perKind + Math.floor(i / PIECES), tint.copy(soil).lerp(paved ? soil : turf, Math.random() * 0.4).multiplyScalar(between(0.75, 1.25))));
    for (const mesh of [pit, rim, ...clods]) mesh.instanceColor.needsUpdate = true;
    scars[index] = { ...at, radius, turn: Math.random() * TAU, born: clock, until: clock + between(...HOLD), pieces, settled: false };
  }

  function fly(piece, dt) {
    if (piece.resting) return;
    piece.vy -= GRAVITY * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.z += piece.vz * dt;
    piece.turn.forEach((_, i) => (piece.turn[i] += piece.spin[i] * dt));
    const floor = (floorAt(piece.x, piece.z) ?? -50) + piece.size * 0.5;
    if (piece.y > floor || piece.vy > 0) return;
    piece.y = floor;
    piece.vy *= -BOUNCE;
    piece.vx *= 0.55;
    piece.vz *= 0.55;
    piece.spin = piece.spin.map((value) => value * 0.5);
    piece.resting = piece.vy < 0.7;
  }

  function lay(mesh, index, scar, height, wide, tall) {
    turn.setFromEuler(euler.set(0, scar.turn, 0));
    mesh.setMatrixAt(index, wide > 0.01 ? matrix.compose(spot.set(scar.x, scar.y + height, scar.z), turn, size.set(wide, Math.max(0.001, tall), wide)) : nothing);
  }

  function draw(index, scar, dt) {
    const age = clock - scar.born;
    const filled = Math.min(1, Math.max(0, (clock - scar.until) / SINK));
    const open = Math.min(1, age / OPEN) * (filled < 1 ? 1 - filled ** 3 : 0);
    const wide = scar.radius * open;
    lay(mask, index, scar, 0.022, wide, 1);
    lay(pit, index, scar, 0.022, wide, scar.radius * 0.5 * (1 - filled) * Math.min(1, age / OPEN));
    lay(rim, index, scar, 0.012, wide, Math.min(0.36, scar.radius * 0.17) * (1 - filled));
    lay(cracks, index, scar, 0.03, scar.radius * Math.min(1, age / (OPEN * 1.6)) * (1 - filled), 1);
    const heat = Math.max(0, 1 - age / GLOW_SECONDS);
    cracks.setColorAt(index, tint.setHex(0x1c120b).lerp(soil.setHex(0xff8426), heat));
    scar.pieces.forEach((piece, i) => {
      fly(piece, dt);
      const shown = piece.size * (1 - filled);
      turn.setFromEuler(euler.set(...piece.turn));
      clods[i % PIECES].setMatrixAt(index * perKind + Math.floor(i / PIECES), shown > 0.004 ? matrix.compose(spot.set(piece.x, piece.y - filled * piece.size, piece.z), turn, size.setScalar(shown)) : nothing);
    });
  }

  return {
    add(at, radius) {
      const floor = floorAt(at.x, at.z);
      if (floor === null) return;
      const near = scars.findIndex((scar) => scar && Math.hypot(scar.x - at.x, scar.z - at.z) < Math.max(scar.radius, radius) * MERGE);
      const empty = near >= 0 ? near : scars.findIndex((scar) => !scar);
      const index = empty >= 0 ? empty : scars.reduce((oldest, scar, i) => (scar.born < scars[oldest].born ? i : oldest), 0);
      const grown = near >= 0 ? Math.max(radius, scars[near].radius) : radius;
      const place = near >= 0 && scars[near].radius >= radius ? scars[near] : { x: at.x, z: at.z };
      carve(index, { x: place.x, y: floor, z: place.z }, grown);
    },
    update(dt) {
      clock += dt;
      let drawn = false;
      let any = false;
      scars.forEach((scar, index) => {
        if (!scar) return;
        any = true;
        const resting = clock > scar.born + GLOW_SECONDS + 0.2 && clock < scar.until && scar.pieces.every((piece) => piece.resting);
        if (resting && scar.settled) return;
        draw(index, scar, dt);
        scar.settled = resting;
        drawn = true;
        if (clock > scar.until + SINK) scars[index] = null;
      });
      for (const mesh of meshes) mesh.visible = any;
      if (!drawn) return;
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      cracks.instanceColor.needsUpdate = true;
    },
  };
}
