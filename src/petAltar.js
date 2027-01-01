import * as THREE from 'three';
import { createLanternGlow } from './lanternGlow.js';
import { ALTAR } from './petHousePlan.js';
import { shapes } from './toon.js';

const ORB = { y: 1.72, size: 0.24 };
const RING = { radius: 0.66, gems: 7 };
const FLARE = { seconds: 2.8, height: 4.2 };
const LILAC = 0xcdb2ff;
const MINT = 0xb7f0e6;
const TAU = Math.PI * 2;

export function createPetAltar() {
  const group = new THREE.Group();
  group.position.set(ALTAR.x, 0, ALTAR.z);
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(ORB.size), new THREE.MeshBasicMaterial({ color: LILAC }));
  orb.scale.y = 1.45;
  const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: MINT }), RING.gems);
  gems.frustumCulled = false;
  gems.raycast = () => {};
  const beam = new THREE.Mesh(shapes.cylinder(0.75, 1.15, FLARE.height, 32).translate(0, FLARE.height / 2, 0), new THREE.MeshBasicMaterial({ color: 0xf2e6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = 0.34;
  beam.visible = false;
  beam.raycast = () => {};
  const glow = createLanternGlow(
    [
      { position: new THREE.Vector3(0, ORB.y, 0), tint: LILAC, intensity: 0.7 },
      { position: new THREE.Vector3(-1.34, 0.65, 0.42), tint: 0xff9a5a, intensity: 0.4 },
      { position: new THREE.Vector3(1.34, 0.65, 0.42), tint: 0x7fc4ff, intensity: 0.4 },
    ],
    { warmth: 0.1, rays: false, size: 2 },
  );
  group.add(orb, gems, beam, glow.object);
  const matrix = new THREE.Matrix4();
  let spin = 0;
  let flareUntil = 0;

  return {
    group,
    get flaring() {
      return beam.visible;
    },
    flare(t) {
      flareUntil = t + FLARE.seconds;
    },
    update(dt, t) {
      const left = Math.max(0, flareUntil - t) / FLARE.seconds;
      const power = left > 0 ? Math.sin(Math.PI * Math.sqrt(1 - left)) : 0;
      spin += dt * (0.5 + power * 7);
      orb.position.y = ORB.y + Math.sin(t * 1.3) * 0.06 + power * 0.5;
      orb.rotation.y = spin * 1.4;
      for (let i = 0; i < RING.gems; i++) {
        const a = spin + (i / RING.gems) * TAU;
        const reach = RING.radius * (1 + power * 0.5);
        matrix.makeRotationY(a).setPosition(Math.cos(a) * reach, orb.position.y + Math.sin(a * 2 + t) * 0.09, Math.sin(a) * reach);
        gems.setMatrixAt(i, matrix);
      }
      gems.instanceMatrix.needsUpdate = true;
      beam.visible = power > 0.01;
      beam.material.opacity = power * 0.5;
      glow.update(t, 0.75 + power);
    },
  };
}
