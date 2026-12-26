import * as THREE from 'three';
import { Batch, shapes, vertexMaterial } from './toon.js';
import { between } from './random.js';
import { BOAR_FIELD } from './boarRules.js';

const CHIPS = 36;
const CHIP = { life: [0.9, 1.5], gravity: 13, bounce: 0.34, fade: 0.3 };
const STARS = 5;
const STAR = { radius: 0.95, y: 2.75, speed: 3.4 };
const HEAD = 1.35;
const WAVE = { seconds: 0.42, size: 4.2, opacity: 0.75 };
const TRAIL_GAP = 0.07;
const CHIP_SPAN = BOAR_FIELD.width * 0.45;
const HOT = new THREE.Color(0xfff2c0);
const COLD = new THREE.Color(0xff8a70);

function chipGeometry() {
  const b = new Batch();
  b.add(shapes.box(0.52, 0.07, 0.15), 0xb68655, { p: [0, 0, 0] });
  b.add(shapes.cone(0.075, 0.22, 4), 0xe0bd8e, { p: [0.35, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.6] });
  return b.geometry();
}

function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const radius = i % 2 ? 0.11 : 0.25;
    if (i) shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  return new THREE.ShapeGeometry(shape);
}

export function createBoarFx(root, dust) {
  const dummy = new THREE.Object3D();
  const instanced = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  };
  const chipMesh = instanced(chipGeometry(), vertexMaterial(), CHIPS);
  const chips = Array.from({ length: CHIPS }, () => ({ left: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, size: 1 }));
  const starMesh = instanced(starGeometry(), new THREE.MeshBasicMaterial({ color: 0xffdf6a, side: THREE.DoubleSide }), STARS);
  const waveMaterial = new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0, depthWrite: false });
  const waveMesh = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2), waveMaterial);
  waveMesh.visible = false;
  waveMesh.renderOrder = 2;
  root.add(waveMesh);
  let flying = false;
  let wave = 0;
  let trailAt = 0;
  let starSize = 0;

  function shock(x, z, tint) {
    wave = WAVE.seconds;
    waveMaterial.color.copy(tint);
    waveMesh.position.set(x, 0.06, z);
    waveMesh.visible = true;
  }

  function throwChips(at, dir) {
    flying = true;
    chipMesh.visible = true;
    const side = { x: dir.z, z: -dir.x };
    for (const chip of chips) {
      const across = between(-CHIP_SPAN, CHIP_SPAN);
      const push = between(1.5, 6.5);
      const spread = between(-2.6, 2.6) + across * 0.8;
      Object.assign(chip, {
        left: between(...CHIP.life),
        x: at.x + side.x * across,
        y: between(0.9, 3.3),
        z: at.z + side.z * across,
        vx: dir.x * push + side.x * spread,
        vy: between(2.5, 6.5),
        vz: dir.z * push + side.z * spread,
        rx: between(0, 6),
        ry: between(0, 6),
        rz: between(0, 6),
        sx: between(-12, 12),
        sy: between(-9, 9),
        size: between(0.55, 1.35),
      });
    }
  }

  function moveChips(dt) {
    let alive = false;
    chips.forEach((chip, i) => {
      chip.left -= dt;
      if (chip.left > 0) {
        alive = true;
        chip.vy -= CHIP.gravity * dt;
        chip.x += chip.vx * dt;
        chip.y += chip.vy * dt;
        chip.z += chip.vz * dt;
        if (chip.y < 0.06 && chip.vy < 0) {
          chip.y = 0.06;
          chip.vy *= -CHIP.bounce;
          chip.vx *= 0.55;
          chip.vz *= 0.55;
          chip.sx *= 0.4;
          chip.sy *= 0.4;
        }
        chip.rx += chip.sx * dt;
        chip.ry += chip.sy * dt;
      }
      dummy.position.set(chip.x, chip.y, chip.z);
      dummy.rotation.set(chip.rx, chip.ry, chip.rz);
      dummy.scale.setScalar(chip.left > 0 ? chip.size * Math.min(1, chip.left / CHIP.fade) : 0);
      dummy.updateMatrix();
      chipMesh.setMatrixAt(i, dummy.matrix);
    });
    chipMesh.instanceMatrix.needsUpdate = true;
    flying = alive;
    chipMesh.visible = alive;
  }

  return {
    smash(at, dir, right) {
      throwChips(at, dir);
      shock(at.x - dir.x, at.z - dir.z, right ? HOT : COLD);
      dust.burst(at.x, 0.4, at.z, 16, { power: 1.3, size: 2 });
    },
    thud(x, z) {
      shock(x, z, COLD);
      dust.burst(x, 0.15, z, 8, { power: 0.9, size: 1.5 });
    },
    trail(dt, boar, pawing) {
      if (!pawing && boar.speed < 5) return;
      trailAt -= dt;
      if (trailAt > 0) return;
      trailAt = pawing ? TRAIL_GAP * 1.6 : TRAIL_GAP;
      const foot = pawing ? 0.6 : -0.7;
      dust.step(boar.x + Math.sin(boar.heading) * foot, 0.05, boar.z + Math.cos(boar.heading) * foot, boar.heading, true);
    },
    stars(t, on, boar = null) {
      if (!on) {
        starSize = 0;
        starMesh.visible = false;
        return;
      }
      starSize = Math.min(1, starSize + 0.12);
      starMesh.visible = true;
      const x = boar.x + Math.sin(boar.heading) * HEAD;
      const z = boar.z + Math.cos(boar.heading) * HEAD;
      for (let i = 0; i < STARS; i++) {
        const angle = t * STAR.speed + (i * Math.PI * 2) / STARS;
        dummy.position.set(x + Math.cos(angle) * STAR.radius, STAR.y + Math.sin(t * 5 + i * 1.7) * 0.1, z + Math.sin(angle) * STAR.radius);
        dummy.rotation.set(0, t * 4 + i, Math.sin(t * 3 + i) * 0.3);
        dummy.scale.setScalar(starSize * (0.9 + Math.sin(t * 8 + i * 2) * 0.15));
        dummy.updateMatrix();
        starMesh.setMatrixAt(i, dummy.matrix);
      }
      starMesh.instanceMatrix.needsUpdate = true;
    },
    update(dt) {
      if (flying) moveChips(dt);
      if (wave <= 0) return;
      wave = Math.max(0, wave - dt);
      const k = 1 - wave / WAVE.seconds;
      waveMesh.scale.setScalar(0.6 + (1 - (1 - k) ** 3) * WAVE.size);
      waveMaterial.opacity = WAVE.opacity * (1 - k);
      waveMesh.visible = wave > 0;
    },
  };
}
