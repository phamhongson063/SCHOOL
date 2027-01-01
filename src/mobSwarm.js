import * as THREE from 'three';
import { mobParts } from './mobShapes.js';
import { characterGradient, toonMaterial } from './toon.js';

const shapes = new Map();
const OUTLINE = 0.014;

export function rimMaterial() {
  const material = new THREE.MeshBasicMaterial({ color: 0x2b1c12, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${OUTLINE};`);
  };
  return material;
}

export function merged(parts) {
  const geometry = new THREE.BufferGeometry();
  const tint = new THREE.Color();
  const colors = parts.flatMap((part) => part.color);
  for (let i = 0; i < colors.length; i += 3) {
    tint.setRGB(colors[i], colors[i + 1], colors[i + 2], THREE.SRGBColorSpace);
    colors[i] = tint.r;
    colors[i + 1] = tint.g;
    colors[i + 2] = tint.b;
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap((part) => part.position), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(parts.flatMap((part) => part.normal), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function shapeOf(kind) {
  if (!shapes.has(kind)) {
    const parts = mobParts(kind);
    shapes.set(kind, { body: merged(parts.filter((part) => !part.glow)), glow: merged(parts.filter((part) => part.glow)) });
  }
  return shapes.get(kind);
}

export function createMobSwarm(kind, limit) {
  const { body, glow } = shapeOf(kind);
  const group = new THREE.Group();
  const layers = [[body, toonMaterial({ vertexColors: true, gradientMap: characterGradient() })], [body, rimMaterial()], [glow, new THREE.MeshBasicMaterial({ vertexColors: true })]].map(([geometry, material]) => {
    const mesh = new THREE.InstancedMesh(geometry, material, limit);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  });
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const size = new THREE.Vector3();

  return {
    group,
    show(mobs, outlined) {
      mobs.forEach(({ x, y, z, facing, lean, roll, squash, scale }, i) => {
        const wide = scale * (1 + (1 - squash) * 0.6);
        matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler.set(lean, facing, roll)), size.set(wide, scale * squash, wide));
        for (const mesh of layers) mesh.setMatrixAt(i, matrix);
      });
      for (const mesh of layers) {
        mesh.count = mobs.length;
        mesh.instanceMatrix.needsUpdate = true;
      }
      layers[1].visible = outlined;
    },
    dispose() {
      for (const mesh of layers) {
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
