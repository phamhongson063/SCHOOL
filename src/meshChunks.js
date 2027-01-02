import * as THREE from 'three';

function triangleCells(geometry, size, axes) {
  const { position } = geometry.attributes;
  const index = geometry.index?.array;
  const corners = index ? index.length : position.count;
  const cells = new Map();
  const middle = (corner, axis) => {
    let sum = 0;
    for (let i = 0; i < 3; i++) sum += position.getComponent(index ? index[corner + i] : corner + i, axis);
    return Math.floor(sum / 3 / size);
  };
  for (let corner = 0; corner < corners; corner += 3) {
    const key = axes.map((axis) => middle(corner, axis)).join();
    if (!cells.has(key)) cells.set(key, []);
    const cell = cells.get(key);
    for (let i = 0; i < 3; i++) cell.push(index ? index[corner + i] : corner + i);
  }
  return [...cells.values()];
}

function cellGeometry(source, corners) {
  const geometry = new THREE.BufferGeometry();
  let vertices = corners;
  if (source.index) {
    const order = new Map();
    const index = corners.map((vertex) => {
      if (!order.has(vertex)) order.set(vertex, order.size);
      return order.get(vertex);
    });
    vertices = [...order.keys()];
    geometry.setIndex(index);
  }
  for (const [name, { array, itemSize, normalized }] of Object.entries(source.attributes)) {
    const part = new array.constructor(vertices.length * itemSize);
    vertices.forEach((vertex, i) => {
      for (let k = 0; k < itemSize; k++) part[i * itemSize + k] = array[vertex * itemSize + k];
    });
    geometry.setAttribute(name, new THREE.BufferAttribute(part, itemSize, normalized));
  }
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

export function splitMesh(mesh, size, axes = [0, 2]) {
  const cells = triangleCells(mesh.geometry, size, axes);
  if (cells.length < 2) return [mesh];
  const parts = cells.map((corners) => {
    const part = new THREE.Mesh(cellGeometry(mesh.geometry, corners), mesh.material);
    part.castShadow = mesh.castShadow;
    part.receiveShadow = mesh.receiveShadow;
    return part;
  });
  mesh.geometry.dispose();
  return parts;
}
