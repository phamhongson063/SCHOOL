import * as THREE from 'three';
import { CABINET } from './petHousePlan.js';
import { pawPrint } from './petHouseShell.js';
import { Batch, shapes, toonMaterial } from './toon.js';

const OAK = 0xa9784c;
const OAK_LIGHT = 0xc99a66;
const OAK_DARK = 0x6a4429;
const CREAM = 0xfaf1dc;
const DEEP = 0x24545c;
const MINT = 0x8ff0dc;
const WARM = 0xffe2a0;
const BLUSH = 0xf2b5a0;
const TAU = Math.PI * 2;
const ROWS = 3;
const COLS = 6;
const SIZE = { w: 4.5, h: 2.3, d: 0.72 };
const CELL = { w: 0.69, h: 0.64, low: 0.33 };
const BALL = 0.235;
const SHELF_BOX = new THREE.Box3(new THREE.Vector3(-SIZE.w / 2, 0, -SIZE.d), new THREE.Vector3(SIZE.w / 2, SIZE.h + 0.5, SIZE.d));
export const STAR_TONES = [0xb8c4c6, 0x7fd08a, 0x6ab4f0, 0xb58af0, 0xffc64a];
const SPECIES_TONES = { fox: 0xf28a3a, corgi: 0xe8bf7e, owl: 0x8a7ad0, tiger: 0xf0a83a };
const NOTICE = 1;

const cellAt = (i) => {
  const row = Math.floor(i / COLS);
  return [(i % COLS - (COLS - 1) / 2) * CELL.w, CELL.low + (ROWS - 1 - row) * CELL.h, 0.08];
};

function furniture(b, glow) {
  const { w, h, d } = SIZE;
  b.add(shapes.rounded(w + 0.16, 0.24, d + 0.12, 0.07), OAK_DARK, { p: [0, 0.13, 0] });
  b.add(shapes.rounded(w - 0.2, h - 0.3, 0.1, 0.04), DEEP, { p: [0, h / 2 + 0.05, -d / 2 + 0.07] });
  for (const side of [-1, 1]) {
    b.add(shapes.rounded(0.24, h - 0.2, d, 0.08), OAK, { p: [side * (w / 2 - 0.1), h / 2 + 0.1, 0] });
    b.add(shapes.sphere(0.13, 16, 12), OAK_LIGHT, { p: [side * (w / 2 - 0.1), h + 0.26, 0.12] });
  }
  for (let row = 0; row <= ROWS; row++) {
    const y = CELL.low - 0.05 + row * CELL.h;
    b.add(shapes.rounded(w - 0.26, 0.075, d - 0.06, 0.03), row ? OAK_LIGHT : OAK, { p: [0, y, 0] });
    if (row) glow.add(shapes.rounded(w - 0.5, 0.022, 0.03, 0.01), row % 2 ? WARM : MINT, { p: [0, y - 0.05, d / 2 - 0.1] });
  }
  for (let col = 1; col < COLS; col++) b.add(shapes.rounded(0.05, ROWS * CELL.h, d - 0.16, 0.02), OAK, { p: [(col - COLS / 2) * CELL.w, CELL.low + (ROWS * CELL.h) / 2 - 0.05, -0.05] });
  b.add(shapes.rounded(w + 0.24, 0.2, d + 0.16, 0.08), OAK, { p: [0, h + 0.06, 0] });
  b.add(shapes.cylinder(0.5, 0.5, 0.14, 36), OAK, { p: [0, h + 0.28, d / 2 - 0.16], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.cylinder(0.41, 0.41, 0.17, 36), 0x3f8a88, { p: [0, h + 0.28, d / 2 - 0.15], r: [Math.PI / 2, 0, 0] });
  b.group([0, h + 0.25, d / 2 - 0.03], [0, 0, 0], () => pawPrint(b, CREAM, { depth: 0.08, fine: false }), 0.44);
  for (const side of [-1, 1]) {
    b.add(shapes.cone(0.2, 0.36, 14), OAK, { p: [side * 0.34, h + 0.76, d / 2 - 0.16], r: [0, 0, -side * 0.42], s: [1, 1, 0.5] });
    b.add(shapes.cone(0.12, 0.23, 12), BLUSH, { p: [side * 0.335, h + 0.74, d / 2 - 0.09], r: [0, 0, -side * 0.42], s: [1, 1, 0.4] });
  }
  for (let i = 0; i < ROWS * COLS; i++) {
    const [x, y, z] = cellAt(i);
    b.add(shapes.cylinder(0.17, 0.2, 0.045, 24), CREAM, { p: [x, y + 0.02, z] });
  }
}

export function createPetCabinet({ stored = () => [] } = {}) {
  const body = new Batch();
  const glow = new Batch();
  furniture(body, glow);
  const group = new THREE.Group();
  group.position.set(CABINET.x, 0, CABINET.z);
  const still = new THREE.Group();
  still.add(body.mesh(undefined, { shadow: false }), glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false }));
  const most = ROWS * COLS;
  const layer = (geometry, material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.count = 0;
    mesh.boundingBox = SHELF_BOX.clone();
    mesh.boundingSphere = SHELF_BOX.getBoundingSphere(new THREE.Sphere());
    mesh.raycast = () => {};
    return mesh;
  };
  const cups = layer(new THREE.SphereGeometry(BALL, 22, 11, 0, TAU, Math.PI / 2, Math.PI / 2), toonMaterial({ color: 0xffffff }));
  const lids = layer(new THREE.SphereGeometry(BALL, 22, 11, 0, TAU, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8fffa, transparent: true, opacity: 0.34, depthWrite: false }));
  const bands = layer(new THREE.TorusGeometry(BALL, 0.018, 8, 30).rotateX(Math.PI / 2), toonMaterial({ color: CREAM }));
  const pets = layer(new THREE.SphereGeometry(BALL * 0.52, 14, 10), toonMaterial({ color: 0xffffff }));
  lids.renderOrder = 2;
  group.add(still, cups, pets, bands, lids);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  let key = null;
  let lookAt = 0;

  function arrange(list) {
    const shown = list.slice(0, most);
    shown.forEach(({ species, stars }, i) => {
      const [x, y, z] = cellAt(i);
      matrix.makeTranslation(x, y + 0.05 + BALL, z);
      for (const mesh of [cups, lids, bands]) mesh.setMatrixAt(i, matrix);
      pets.setMatrixAt(i, matrix.makeTranslation(x, y + 0.1 + BALL, z));
      cups.setColorAt(i, tint.setHex(STAR_TONES[stars - 1]));
      pets.setColorAt(i, tint.setHex(SPECIES_TONES[species]));
    });
    for (const mesh of [cups, lids, bands, pets]) {
      mesh.count = shown.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    group,
    still,
    update(t) {
      if (!group.visible || t < lookAt) return;
      lookAt = t + NOTICE;
      const list = stored();
      const next = list.map(({ no, stars }) => `${no}:${stars}`).join();
      if (next === key) return;
      key = next;
      arrange([...list].sort((a, b) => b.stars - a.stars));
    },
  };
}
