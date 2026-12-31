import * as THREE from 'three';
import { Batch, paintedTexture, shapes } from './toon.js';
import { makeRandom, between } from './random.js';
import { createDeerBody } from './spiritDeer.js';
import { blend } from './spiritFoliage.js';
import { nextStop, roamStart } from './spiritRoam.js';
import { CAVE, POOL } from './spiritPlaces.js';

const TAU = Math.PI * 2;

const DEER = {
  walk: 0.85,
  turn: 2.4,
  stride: 4.3,
  notice: 3.2,
  shy: 1.9,
  rest: [4, 9],
  drink: [6, 10],
  drinkOdds: 0.45,
  arrive: 0.35,
};
const SHOVE = { half: 0.5, reach: 0.72 };

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

function loft(stations, sides = 14) {
  const positions = [];
  const index = [];
  stations.forEach(([z, y, rx, ry], i) => {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU;
      positions.push(Math.sin(a) * rx, y + Math.cos(a) * ry, z);
      if (!i) continue;
      const p = (i - 1) * sides + k;
      const q = (i - 1) * sides + ((k + 1) % sides);
      index.push(p, p + sides, q, q, p + sides, q + sides);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function createDeer() {
  const { root, pose } = createDeerBody();
  const start = roamStart();
  const spot = { x: start.x, z: start.z };
  const now = { bow: 0, turn: 0, gait: 0, phase: 0 };
  let facing = 0.8;
  let speed = 0;
  let route = [];
  let look = null;
  let mood = 'rest';
  let timer = 3;

  function wander(away = null) {
    const thirsty = Math.random() < DEER.drinkOdds;
    const trip = nextStop(spot, { drink: thirsty, away });
    if (!trip?.route.length) {
      timer = 2;
      return;
    }
    route = trip.route;
    look = trip.look;
    mood = 'walk';
  }

  function arrive() {
    route = [];
    mood = look ? 'drink' : Math.random() < 0.5 ? 'graze' : 'rest';
    timer = between(...(look ? DEER.drink : DEER.rest));
  }

  function steer(dt) {
    while (route.length > 1 && Math.hypot(route[0].x - spot.x, route[0].z - spot.z) < 0.75) route.shift();
    const goal = route[0];
    if (!goal) return arrive();
    const gap = Math.hypot(goal.x - spot.x, goal.z - spot.z);
    if (route.length === 1 && gap < DEER.arrive) return arrive();
    const off = wrap(Math.atan2(goal.x - spot.x, goal.z - spot.z) - facing);
    facing += THREE.MathUtils.clamp(off, -DEER.turn * dt, DEER.turn * dt);
    const pace = DEER.walk * Math.max(0.15, 1 - Math.abs(off) * 0.8);
    speed += (pace - speed) * ease(4, dt);
    spot.x += Math.sin(facing) * speed * dt;
    spot.z += Math.cos(facing) * speed * dt;
  }

  return {
    group: root,
    update(t, dt, visitor) {
      const near = visitor ? Math.hypot(visitor.x - spot.x, visitor.z - spot.z) : Infinity;
      const wary = near < DEER.notice;
      timer -= dt;
      if (mood === 'walk' && !(wary && near < DEER.shy)) steer(dt);
      else speed += (0 - speed) * ease(6, dt);
      if (mood !== 'walk' && timer <= 0) wander(near < DEER.notice * 2 ? visitor : null);
      if (mood === 'drink' && look) facing += wrap(Math.atan2(look.x - spot.x, look.z - spot.z) - facing) * ease(2, dt);

      const down = !wary && speed < 0.1 && (mood === 'drink' || (mood === 'graze' && Math.sin(t * 0.5) > -0.4));
      now.bow += ((down ? 1 : 0) - now.bow) * ease(1.8, dt);
      const toVisitor = wary ? THREE.MathUtils.clamp(wrap(Math.atan2(visitor.x - spot.x, visitor.z - spot.z) - facing), -1.3, 1.3) : Math.sin(t * 0.37) * 0.4 * (down ? 0.2 : 1);
      now.turn += (toVisitor - now.turn) * ease(2.2, dt);
      now.phase += speed * DEER.stride * dt;
      now.gait += (Math.min(1, speed / DEER.walk) - now.gait) * ease(6, dt);
      root.position.set(spot.x, CAVE.y, spot.z);
      root.rotation.y = facing;
      pose({ t, chewing: down, ...now });
    },
    spine() {
      return [-SHOVE.half, 0, SHOVE.half].map((along) => ({ x: spot.x + Math.sin(facing) * along, z: spot.z + Math.cos(facing) * along }));
    },
    shove(point) {
      const dx = point.x - spot.x;
      const dz = point.z - spot.z;
      const along = THREE.MathUtils.clamp(dx * Math.sin(facing) + dz * Math.cos(facing), -SHOVE.half, SHOVE.half);
      const away = { x: dx - Math.sin(facing) * along, z: dz - Math.cos(facing) * along };
      const gap = Math.hypot(away.x, away.z);
      if (gap >= SHOVE.reach) return null;
      const push = SHOVE.reach - gap;
      return gap < 1e-3 ? { x: Math.cos(facing) * push, z: -Math.sin(facing) * push } : { x: (away.x / gap) * push, z: (away.z / gap) * push };
    },
  };
}

const KOI = [
  { count: 3, base: [0xff9a3a, 0xffd070], patch: 0xffe9b0 },
  { count: 3, base: [0xf2f0ff, 0xffffff], patch: 0xff6a4a },
  { count: 2, base: [0xffffff, 0xfff6da], patch: 0xffb93a },
];
const POND = { inner: 1.1, outer: 3.1, lift: 0.2, flat: 0.4, fallsBack: 0.62 };

function koiGeometry({ base, patch }, seed) {
  const b = new Batch();
  const paint = (x, y, z) => (Math.sin(z * 17 + seed) + Math.sin(x * 26 + z * 9 + seed * 2) > 0.55 ? patch : blend(base, 0.5 + z).getHex());
  b.add(loft([[-0.27, 0, 0.012, 0.02], [-0.18, 0, 0.035, 0.03], [-0.04, 0, 0.075, 0.042], [0.09, 0, 0.082, 0.045], [0.19, 0, 0.06, 0.036], [0.255, 0, 0.026, 0.02], [0.265, 0, 0.004, 0.004]], 10), base[0], { paint });
  const fin = (points) => {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    shape.computeVertexNormals();
    return shape;
  };
  for (const side of [-1, 1]) {
    b.add(fin([[0, 0.012, -0.24], [side * 0.03, 0.012, -0.33], [side * 0.105, 0.012, -0.43], [0, 0.012, -0.24], [side * 0.105, 0.012, -0.43], [side * 0.018, 0.012, -0.37]]), base[1]);
    b.add(fin([[side * 0.06, 0.008, 0.12], [side * 0.16, 0.008, 0.06], [side * 0.13, 0.008, -0.01]]), base[1]);
    b.add(shapes.sphere(0.009, 6, 4), 0x241c2e, { p: [side * 0.036, 0.022, 0.215] });
  }
  return b.geometry();
}

function koiMaterial(clock) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = clock;
    shader.vertexShader = `attribute float beat;\nuniform float breeze;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed.x += sin(breeze * 5.0 + beat + position.z * 9.0) * 0.055 * smoothstep(0.2, -0.42, position.z);`,
    );
  };
  material.customProgramCacheKey = () => 'spiritKoi';
  return material;
}

function createKoi(clock) {
  const group = new THREE.Group();
  const rand = makeRandom(818);
  const dummy = new THREE.Object3D();
  const material = koiMaterial(clock);
  const schools = KOI.map((kind, k) => {
    const geometry = koiGeometry(kind, k * 2.3 + 0.7);
    geometry.setAttribute('beat', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: kind.count }, () => rand() * TAU)), 1));
    const mesh = new THREE.InstancedMesh(geometry, material, kind.count);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    return { mesh, fish: Array.from({ length: kind.count }, () => ({ phase: rand() * TAU, speed: (0.12 + rand() * 0.1) * (rand() < 0.3 ? -1 : 1), ring: rand(), sway: 0.3 + rand() * 0.4, size: 1.15 + rand() * 0.5 })) };
  });
  const place = (fish, t) => {
    const a = fish.phase + t * fish.speed + Math.sin(t * 0.21 + fish.phase * 3) * 0.5;
    const r = POND.inner + (POND.outer - POND.inner) * (0.5 + 0.5 * Math.sin(t * 0.13 * fish.sway + fish.ring * TAU));
    const z = Math.sin(a) * r;
    return { x: POOL.x + Math.cos(a) * r, z: POOL.z + (z < 0 ? z * POND.fallsBack : z) };
  };
  return {
    group,
    update(t) {
      for (const { mesh, fish } of schools) {
        fish.forEach((one, i) => {
          const at = place(one, t);
          const next = place(one, t + 0.12);
          dummy.position.set(at.x, CAVE.y + POND.lift, at.z);
          dummy.rotation.set(0, Math.atan2(next.x - at.x, next.z - at.z), 0);
          dummy.scale.set(one.size, one.size * POND.flat, one.size);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

const FLUTTER = { perTree: 3, most: 60, hues: { own: 0xffe9a0, village: 0xe0b8ff, ripe: 0xa8fff0 } };

function wingTexture() {
  return paintedTexture(128, 128, (ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    const wing = ctx.createRadialGradient(0, size / 2, 4, 0, size / 2, size);
    wing.addColorStop(0, '#ffffff');
    wing.addColorStop(0.55, 'rgba(255,255,255,0.72)');
    wing.addColorStop(1, 'rgba(255,255,255,0.35)');
    ctx.fillStyle = wing;
    for (const [cx, cy, rx, ry, turn] of [[62, 42, 60, 34, -0.42], [46, 92, 42, 27, 0.55]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, turn, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    for (const [x, y] of [[116, 14], [108, 40], [86, 62], [80, 104], [48, 116]]) {
      ctx.beginPath();
      ctx.moveTo(0, size / 2);
      ctx.quadraticCurveTo(x * 0.5, y * 0.8 + 12, x, y);
      ctx.stroke();
    }
  });
}

function createButterflies(clock) {
  const rand = makeRandom(929);
  const wings = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  for (const side of [-1, 1]) {
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      positions.push(side * u * 0.17, 0, (v - 0.5) * 0.31);
      uvs.push(u, v);
    }
  }
  wings.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wings.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wings.setAttribute('beat', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: FLUTTER.most }, () => rand() * TAU)), 1));
  const material = new THREE.MeshBasicMaterial({ map: wingTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = clock;
    shader.vertexShader = `attribute float beat;\nuniform float breeze;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float flap = 0.35 + 0.95 * sin(breeze * 11.0 + beat);
        transformed.y += abs(position.x) * sin(flap);
        transformed.x *= cos(flap);
      }`,
    );
  };
  material.customProgramCacheKey = () => 'spiritWings';
  const mesh = new THREE.InstancedMesh(wings, material, FLUTTER.most);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.count = 0;
  mesh.setColorAt(0, new THREE.Color(0xffffff));
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let flock = [];
  const place = (one, t) => {
    const a = one.phase + t * one.speed;
    const r = one.reach * (0.8 + 0.25 * Math.sin(t * 0.7 + one.phase * 2));
    return { x: one.x + Math.cos(a) * r, y: CAVE.y + one.high + Math.sin(t * 1.1 + one.phase * 3) * 0.45, z: one.z + Math.sin(a) * r };
  };
  return {
    mesh,
    settle(blooms) {
      flock = blooms
        .flatMap((tree) => Array.from({ length: FLUTTER.perTree }, () => ({ x: tree.x, z: tree.z, high: tree.top * (0.35 + rand() * 0.4), reach: 1.5 + rand() * 0.9, phase: rand() * TAU, speed: (0.35 + rand() * 0.35) * (rand() < 0.5 ? -1 : 1), size: 1 + rand() * 0.5, hue: FLUTTER.hues[tree.mood] })))
        .slice(0, FLUTTER.most);
      flock.forEach((one, i) => mesh.setColorAt(i, tint.setHex(one.hue)));
      mesh.count = flock.length;
      mesh.visible = flock.length > 0;
      mesh.instanceColor.needsUpdate = true;
    },
    update(t) {
      flock.forEach((one, i) => {
        const at = place(one, t);
        const next = place(one, t + 0.1);
        dummy.position.set(at.x, at.y, at.z);
        dummy.rotation.set(-0.75, Math.atan2(next.x - at.x, next.z - at.z), 0, 'YXZ');
        dummy.scale.setScalar(one.size);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = flock.length > 0;
    },
  };
}

export function createSpiritFauna() {
  const group = new THREE.Group();
  const clock = { value: 0 };
  const deer = createDeer();
  const koi = createKoi(clock);
  const butterflies = createButterflies(clock);
  group.add(deer.group, koi.group, butterflies.mesh);
  return {
    group,
    settle: butterflies.settle,
    spine: deer.spine,
    shove: deer.shove,
    update(t, dt, visitor) {
      clock.value = t;
      deer.update(t, dt, visitor);
      koi.update(t);
      butterflies.update(t);
    },
  };
}
