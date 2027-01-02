import * as THREE from 'three';
import { splitMesh } from './meshChunks.js';
import { Batch } from './toon.js';

const CHUNK = 6;

export const SIDES = ['front', 'back', 'left', 'right'];
export const sideOf = (sign) => (sign < 0 ? 'left' : 'right');
export const cornerOf = (x, z) => `${z}-${sideOf(x)}`;

const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });

export function createParts(layers) {
  const parts = new Map();
  const of = (name) => {
    if (!parts.has(name)) parts.set(name, { batches: {}, meshes: [], hidden: false });
    return parts.get(name);
  };
  const group = new THREE.Group();

  function conceal(part, hidden) {
    if (part.hidden === hidden) return;
    part.hidden = hidden;
    for (const { mesh, material } of part.meshes) {
      if (mesh.castShadow) mesh.material = hidden ? ghost : material;
      else mesh.visible = !hidden;
    }
  }

  return {
    group,
    batch(name, layer = 'body') {
      return (of(name).batches[layer] ??= new Batch());
    },
    attach(name, ...meshes) {
      for (const mesh of meshes) of(name).meshes.push({ mesh, material: mesh.material });
      group.add(...meshes);
    },
    build() {
      for (const [name, part] of parts) {
        for (const [layer, batch] of Object.entries(part.batches)) this.attach(name, ...splitMesh(layers[layer](batch), CHUNK));
        part.batches = {};
      }
    },
    conceal(hidden) {
      for (const [name, part] of parts) conceal(part, name.split('-').some((side) => hidden.has(side)));
    },
    meshesOf: (names) => names.flatMap((name) => of(name).meshes.map(({ mesh }) => mesh)),
    shown: () => [...parts.values()].filter((part) => !part.hidden).flatMap((part) => part.meshes.map(({ mesh }) => mesh)),
  };
}
