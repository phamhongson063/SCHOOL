import * as THREE from 'three';

const DIVIDE = { triangles: 5000, span: 12, treeSpan: 40, part: 2500, scrap: 600, smallest: 10 };
const EMPTY = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3));
const parted = new WeakMap();
const divided = new WeakSet();
const point = new THREE.Vector3();
const matrix = new THREE.Matrix4();

const isStatic = (attribute) => attribute.isBufferAttribute && !attribute.isInterleavedBufferAttribute && attribute.usage === THREE.StaticDrawUsage;

function cellSize(bounds, triangles) {
  const size = bounds.getSize(point);
  return Math.max(DIVIDE.smallest, Math.sqrt((size.x * size.z * DIVIDE.part) / triangles));
}

function sortedByCell(count, size, locate, scrap) {
  const cells = new Map();
  for (let i = 0; i < count; i++) {
    locate(i);
    const x = Math.floor(point.x / size);
    const z = Math.floor(point.z / size);
    const key = `${x},${z}`;
    const cell = cells.get(key);
    if (cell) cell.items.push(i);
    else cells.set(key, { x, z, items: [i] });
  }
  const sorted = [...cells.values()].sort((a, b) => b.items.length - a.items.length);
  const kept = sorted.filter(({ items }, i) => !i || items.length >= scrap);
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  for (const cell of sorted.slice(kept.length)) {
    const host = kept.reduce((best, other) => (gap(cell, other) < gap(cell, best) ? other : best));
    for (const i of cell.items) host.items.push(i);
  }
  return kept.map(({ items }) => items);
}

function reorder(attribute, cells, stride) {
  const source = attribute.array.slice();
  let at = 0;
  for (const cell of cells) {
    for (const i of cell) {
      for (let k = 0; k < stride; k++) attribute.array[at + k] = source[i * stride + k];
      at += stride;
    }
  }
  if (attribute.version > 0) attribute.needsUpdate = true;
}

function partsOf(geometry) {
  if (parted.has(geometry)) return parted.get(geometry);
  const { index, attributes } = geometry;
  const { position } = attributes;
  const vertex = (i) => (index ? index.getX(i) : i);
  const count = triangles(geometry);
  const locate = (i) => {
    point.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      point.x += position.getX(vertex(i * 3 + k)) / 3;
      point.z += position.getZ(vertex(i * 3 + k)) / 3;
    }
  };
  const cells = sortedByCell(count, cellSize(geometry.boundingBox, count), locate, DIVIDE.scrap);
  if (index) reorder(index, cells, 3);
  else for (const attribute of Object.values(attributes)) reorder(attribute, cells, 3 * attribute.itemSize);
  let start = 0;
  const parts = cells.map((cell) => {
    const part = new THREE.BufferGeometry();
    Object.assign(part.attributes, attributes);
    part.index = index;
    part.setDrawRange(start, cell.length * 3);
    part.boundingBox = new THREE.Box3();
    for (let i = start; i < start + cell.length * 3; i++) part.boundingBox.expandByPoint(point.fromBufferAttribute(position, vertex(i)));
    part.boundingSphere = part.boundingBox.getBoundingSphere(new THREE.Sphere());
    part.userData.still = true;
    start += cell.length * 3;
    return part;
  });
  parted.set(geometry, parts);
  return parts;
}

function follow(part, mesh) {
  for (const key of ['material', 'castShadow', 'receiveShadow', 'renderOrder', 'customDepthMaterial']) Object.defineProperty(part, key, { get: () => mesh[key], set() {}, configurable: true });
  part.matrixAutoUpdate = false;
  part.raycast = () => {};
  return part;
}

function standFor(mesh, whole) {
  const cast = mesh.raycast;
  whole.matrixWorld = mesh.matrixWorld;
  mesh.raycast = (raycaster, hits) => {
    const from = hits.length;
    whole.material = mesh.material;
    cast.call(whole, raycaster, hits);
    for (let i = from; i < hits.length; i++) hits[i].object = mesh;
  };
}

function divideMesh(mesh) {
  const whole = new THREE.Mesh(mesh.geometry, mesh.material);
  const parts = partsOf(mesh.geometry).map((geometry) => follow(new THREE.Mesh(geometry), mesh));
  mesh.geometry = EMPTY;
  standFor(mesh, whole);
  mesh.add(...parts);
  mesh.updateMatrixWorld(true);
}

export function divideInstances(mesh) {
  if (!mesh.count) return mesh;
  mesh.computeBoundingBox();
  if (!wide(mesh, mesh.boundingBox, DIVIDE.treeSpan)) return mesh;
  const each = triangles(mesh.geometry);
  const locate = (i) => {
    mesh.getMatrixAt(i, matrix);
    point.setFromMatrixPosition(matrix);
  };
  const cells = sortedByCell(mesh.count, cellSize(mesh.boundingBox, each * mesh.count), locate, DIVIDE.scrap / each);
  const parts = cells.map((cell) => {
    const part = new THREE.InstancedMesh(mesh.geometry, mesh.material, cell.length);
    const slice = (source) => {
      const array = new source.array.constructor(cell.length * source.itemSize);
      cell.forEach((i, at) => array.set(source.array.subarray(i * source.itemSize, (i + 1) * source.itemSize), at * source.itemSize));
      return new THREE.InstancedBufferAttribute(array, source.itemSize);
    };
    part.instanceMatrix = slice(mesh.instanceMatrix);
    if (mesh.instanceColor) part.instanceColor = slice(mesh.instanceColor);
    part.computeBoundingBox();
    part.computeBoundingSphere();
    part.userData.still = true;
    return follow(part, mesh);
  });
  const whole = new THREE.InstancedMesh(mesh.geometry, mesh.material, 0);
  Object.assign(whole, { instanceMatrix: mesh.instanceMatrix, count: mesh.count });
  mesh.count = 0;
  standFor(mesh, whole);
  mesh.add(...parts);
  return mesh;
}

const triangles = ({ index, attributes: { position } }) => (index ? index.count : position?.count ?? 0) / 3;

function wide(mesh, bounds, span) {
  const size = bounds.getSize(point);
  const scale = mesh.matrixWorld.getMaxScaleOnAxis();
  return Math.max(size.x, size.z) * scale > span;
}

function canDivide(mesh) {
  const { geometry } = mesh;
  if (mesh.isInstancedMesh || mesh.isSkinnedMesh || !mesh.frustumCulled || Array.isArray(mesh.material) || mesh.children.length || Object.keys(geometry.morphAttributes).length) return false;
  if (geometry.drawRange.count !== Infinity || !Object.values(geometry.attributes).every(isStatic)) return false;
  if (triangles(geometry) < DIVIDE.triangles) return false;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return wide(mesh, geometry.boundingBox, DIVIDE.span);
}

export function divideLarge(root) {
  const found = [];
  root.traverse((node) => {
    if (node.isMesh && !divided.has(node) && canDivide(node)) found.push(node);
  });
  for (const mesh of found) {
    divided.add(mesh);
    divideMesh(mesh);
  }
  return found;
}
