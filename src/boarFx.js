import * as THREE from 'three';
import { Batch, shapes, vertexMaterial } from './toon.js';
import { between } from './random.js';
import { BOAR } from './config.js';
import { BOAR_FIELD } from './boarRules.js';

const CHIPS = 36;
const HERD_CHIPS = CHIPS * BOAR.herd;
const CHIP = { life: [0.9, 1.5], gravity: 13, bounce: 0.34, fade: 0.3 };
const STARS = 5;
const HERD_STARS = STARS * BOAR.herd;
const STAR = { radius: 0.95, y: 2.75, speed: 3.4 };
const HEAD = 1.35;
const WAVE = { seconds: 0.42, size: 4.2, opacity: 0.75 };
const TRAIL_GAP = 0.07;
const CHIP_SPAN = BOAR_FIELD.width * 0.45;
const SHOCK = 0xff8a70;
const ROCKS = (BOAR.crew + 1) * BOAR.stones[1];
const ROCK = { hand: 1.25, target: 1.5, arc: 1.6, spread: 0.7, gravity: 14, bounce: [2.5, 4.5], fall: 0.8 };

function rockGeometry() {
  const b = new Batch();
  b.add(shapes.ico(0.17), 0x9a9383, { s: [1, 0.8, 1.1], flat: true });
  return b.geometry();
}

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
  const chipMesh = instanced(chipGeometry(), vertexMaterial(), HERD_CHIPS);
  const chips = Array.from({ length: HERD_CHIPS }, () => ({ left: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, size: 1 }));
  const starMesh = instanced(starGeometry(), new THREE.MeshBasicMaterial({ color: 0xffdf6a, side: THREE.DoubleSide }), HERD_STARS);
  const waveShape = new THREE.RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2);
  const waves = Array.from({ length: BOAR.herd }, () => {
    const mesh = new THREE.Mesh(waveShape, new THREE.MeshBasicMaterial({ color: SHOCK, transparent: true, opacity: 0, depthWrite: false }));
    mesh.visible = false;
    mesh.renderOrder = 2;
    root.add(mesh);
    return { mesh, left: 0 };
  });
  const rockMesh = instanced(rockGeometry(), vertexMaterial(), ROCKS);
  const rocks = [];
  let flying = false;
  let burst = 0;
  const trailAt = Array.from({ length: BOAR.herd }, () => 0);
  let starSize = 0;

  function shock(wave, x, z) {
    wave.left = WAVE.seconds;
    wave.mesh.position.set(x, 0.06, z);
    wave.mesh.visible = true;
  }

  function spreadWave(wave, dt) {
    if (wave.left <= 0) return;
    wave.left = Math.max(0, wave.left - dt);
    const k = 1 - wave.left / WAVE.seconds;
    wave.mesh.scale.setScalar(0.6 + (1 - (1 - k) ** 3) * WAVE.size);
    wave.mesh.material.opacity = WAVE.opacity * (1 - k);
    wave.mesh.visible = wave.left > 0;
  }

  function throwChips(pieces, at, dir) {
    flying = true;
    chipMesh.visible = true;
    const side = { x: dir.z, z: -dir.x };
    for (const chip of pieces) {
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

  function bounceOff(rock) {
    const away = Math.atan2(rock.from.z - rock.z, rock.from.x - rock.x) + between(-0.7, 0.7);
    const push = between(...ROCK.bounce);
    Object.assign(rock, { falling: ROCK.fall, vx: Math.cos(away) * push, vy: between(2, 3.5), vz: Math.sin(away) * push });
  }

  function flyRock(rock, dt, boars) {
    const boar = boars[rock.target];
    if (rock.falling === null) {
      rock.age += dt;
      const k = Math.min(1, rock.age / BOAR.stoneSeconds);
      rock.x = rock.from.x + (boar.x + rock.dx - rock.from.x) * k;
      rock.z = rock.from.z + (boar.z + rock.dz - rock.from.z) * k;
      rock.y = ROCK.hand + (ROCK.target - ROCK.hand) * k + Math.sin(Math.PI * k) * ROCK.arc;
      if (k < 1) return true;
      if (rock.right) {
        dust.burst(rock.x, rock.y, rock.z, 5, { power: 0.7, size: 1.1 });
        return false;
      }
      bounceOff(rock);
      return true;
    }
    rock.falling -= dt;
    rock.vy -= ROCK.gravity * dt;
    rock.x += rock.vx * dt;
    rock.y = Math.max(0.1, rock.y + rock.vy * dt);
    rock.z += rock.vz * dt;
    return rock.falling > 0;
  }

  function moveRocks(dt, boars) {
    for (let i = rocks.length - 1; i >= 0; i--) if (!flyRock(rocks[i], dt, boars)) rocks.splice(i, 1);
    rockMesh.count = rocks.length;
    rockMesh.visible = rocks.length > 0;
    rocks.forEach((rock, i) => {
      dummy.position.set(rock.x, rock.y, rock.z);
      dummy.rotation.set(rock.age * 9 + rock.y * 3, rock.dx * 5, rock.age * 7);
      dummy.scale.setScalar(rock.falling === null ? 1 : Math.min(1, rock.falling / 0.25));
      dummy.updateMatrix();
      rockMesh.setMatrixAt(i, dummy.matrix);
    });
    rockMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    hurl({ from, right, target }) {
      if (rocks.length >= ROCKS) return;
      rocks.push({ from, right, target, age: 0, falling: null, x: from.x, y: ROCK.hand, z: from.z, dx: between(-ROCK.spread, ROCK.spread), dz: between(-ROCK.spread, ROCK.spread), vx: 0, vy: 0, vz: 0 });
    },
    smash(at, dir) {
      throwChips(chips.slice(burst * CHIPS, (burst + 1) * CHIPS), at, dir);
      shock(waves[burst], at.x - dir.x, at.z - dir.z);
      burst = (burst + 1) % BOAR.herd;
      dust.burst(at.x, 0.4, at.z, 16, { power: 1.3, size: 2 });
    },
    trail(dt, boar, pawing, index) {
      if (!pawing && boar.speed < 5) return;
      trailAt[index] -= dt;
      if (trailAt[index] > 0) return;
      trailAt[index] = pawing ? TRAIL_GAP * 1.6 : TRAIL_GAP;
      const foot = pawing ? 0.6 : -0.7;
      dust.step(boar.x + Math.sin(boar.heading) * foot, 0.05, boar.z + Math.cos(boar.heading) * foot, boar.heading, true);
    },
    stars(t, boars) {
      if (!boars.length) {
        starSize = 0;
        starMesh.visible = false;
        return;
      }
      starSize = Math.min(1, starSize + 0.12);
      starMesh.visible = true;
      starMesh.count = boars.length * STARS;
      for (let i = 0; i < starMesh.count; i++) {
        const boar = boars[Math.floor(i / STARS)];
        const x = boar.x + Math.sin(boar.heading) * HEAD;
        const z = boar.z + Math.cos(boar.heading) * HEAD;
        const angle = t * STAR.speed + (i * Math.PI * 2) / STARS;
        dummy.position.set(x + Math.cos(angle) * STAR.radius, STAR.y + Math.sin(t * 5 + i * 1.7) * 0.1, z + Math.sin(angle) * STAR.radius);
        dummy.rotation.set(0, t * 4 + i, Math.sin(t * 3 + i) * 0.3);
        dummy.scale.setScalar(starSize * (0.9 + Math.sin(t * 8 + i * 2) * 0.15));
        dummy.updateMatrix();
        starMesh.setMatrixAt(i, dummy.matrix);
      }
      starMesh.instanceMatrix.needsUpdate = true;
    },
    update(dt, boars) {
      if (rocks.length || rockMesh.visible) moveRocks(dt, boars);
      if (flying) moveChips(dt);
      for (const wave of waves) spreadWave(wave, dt);
    },
  };
}
