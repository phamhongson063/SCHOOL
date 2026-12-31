import * as THREE from 'three';
import { Batch, freeze, glowPoolTexture, indexedGeometry, paintedTexture, shapes, toonMaterial } from './toon.js';
import { additive, motes, swirlTexture } from './arenaIsland.js';
import { pooledLight } from './lightPool.js';
import { makeRandom } from './random.js';
import { GILT } from './palette.js';
import { CAVE, CLIFF, POOL, PORTAL } from './spiritPlaces.js';

const ROCK = [0x4a5a62, 0x56676c, 0x3f4d57, 0x617670];
const FLOOR = { stone: 0x5b7068, moss: 0x4d8068, path: 0x9fb0a6 };
const JADE = 0x7fd8bc;
const CRYSTAL = [0x7df0e0, 0xa9b8ff, 0xc9a0ff];
const FALL = { width: 3.6, top: 10.4, lip: -11.2, foot: -10.4, rows: 18, speed: 0.75 };
const WATER_LIFT = 0.24;
const DOME = { around: 44, up: 16, rough: 0.09 };
const RAY = { top: 0.9, bottom: 4.6 };
const PORTAL_RING = { radius: 1.35, tube: 0.2, lift: 0.25 };

const at = (x, y, z) => [CAVE.x + x, CAVE.y + y, CAVE.z + z];

function domeMesh() {
  const source = new THREE.SphereGeometry(1, DOME.around, DOME.up, 0, Math.PI * 2, 0, Math.PI / 2);
  const points = source.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const z = points.getZ(i);
    const wave = 0.5 + 0.25 * Math.sin(x * 9 + z * 5) + 0.25 * Math.sin(y * 11 - z * 8 + x * 4);
    const swell = 1 + DOME.rough * wave;
    points.setXYZ(i, x * CAVE.radius * swell, y * CAVE.height * swell, z * CAVE.radius * swell);
  }
  const geometry = source.toNonIndexed();
  source.dispose();
  geometry.computeVertexNormals();
  const rand = makeRandom(4411);
  const color = new THREE.Color();
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 3; i += 3) {
    color.setHex(ROCK[Math.floor(rand() * ROCK.length)]);
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, toonMaterial({ vertexColors: true, side: THREE.BackSide, emissive: 0x16242c }));
  mesh.position.set(CAVE.x, CAVE.y, CAVE.z);
  mesh.castShadow = true;
  return mesh;
}

function floorMesh(material) {
  const b = new Batch();
  const rand = makeRandom(5522);
  b.add(shapes.cylinder(CAVE.radius + 1.4, CAVE.radius + 1.4, 0.4, 48), FLOOR.stone, { p: at(0, -0.2, 0) });
  for (let i = 0; i < 34; i++) {
    const angle = rand() * Math.PI * 2;
    const reach = Math.sqrt(rand()) * (CAVE.walk - 1);
    b.add(shapes.cylinder(0.5 + rand() * 1.1, 0.5 + rand() * 1.1, 0.02, 9), FLOOR.moss, { p: at(Math.cos(angle) * reach, 0.004 + i * 0.0006, Math.sin(angle) * reach) });
  }
  for (let z = PORTAL.z - CAVE.z - 1.4, i = 0; z > POOL.z - CAVE.z + POOL.rim + 0.3; z -= 1.05, i++) {
    b.add(shapes.cylinder(0.52, 0.56, 0.05, 8), FLOOR.path, { p: at((i % 2 ? 0.16 : -0.16) + (rand() - 0.5) * 0.12, 0.04, z), r: [0, rand() * 3, 0], s: [1.25, 1, 0.8] });
  }
  return b.mesh(material);
}

function rockMesh(material) {
  const b = new Batch();
  const rand = makeRandom(6633);
  const stone = () => ROCK[Math.floor(rand() * ROCK.length)];
  const cliff = CLIFF.z - CAVE.z;
  for (let y = 0.4; y < 10.6; y += 1.25) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const x = side * (FALL.width / 2 + 1.2 + k * 1.75 + rand() * 0.4);
        b.add(shapes.ico(1.25 + rand() * 0.5, 0), stone(), { p: at(x, y + rand() * 0.4, cliff - 0.7 - k * 0.3 - rand() * 0.5), s: [1, 0.85, 1], r: [rand() * 3, rand() * 3, 0], flat: true });
      }
    }
    b.add(shapes.ico(1.7, 0), stone(), { p: at((rand() - 0.5) * 1.4, y, cliff - 1.7), s: [1.3, 0.9, 1], r: [rand() * 3, rand() * 3, 0], flat: true });
  }
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const reach = POOL.radius + 0.28;
    b.add(shapes.ico(0.34 + rand() * 0.2, 0), stone(), { p: [POOL.x + Math.cos(angle) * reach, CAVE.y + 0.1, POOL.z + Math.sin(angle) * reach], s: [1.1, 0.8, 1], r: [0, rand() * 3, 0], flat: true });
  }
  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * Math.PI * 2 + rand() * 0.1;
    const x = Math.cos(angle) * (CAVE.walk + 1.5);
    const z = Math.sin(angle) * (CAVE.walk + 1.5);
    if (z > 11 && Math.abs(x) < 3.2) continue;
    b.add(shapes.ico(0.8 + rand() * 0.9, 0), stone(), { p: at(x, 0.2, z), s: [1, 0.8 + rand() * 0.5, 1], r: [0, rand() * 3, 0], flat: true });
  }
  for (let i = 0; i < 38; i++) {
    const angle = rand() * Math.PI * 2;
    const reach = 3 + rand() * 11;
    const roof = CAVE.height * Math.sqrt(1 - (reach / CAVE.radius) ** 2);
    const length = 0.9 + rand() * 1.9;
    b.add(shapes.cone(0.24 + rand() * 0.28, length, 6), stone(), { p: at(Math.cos(angle) * reach, roof - length / 2 + 1.3, Math.sin(angle) * reach), r: [Math.PI, 0, 0], flat: true });
  }
  return b.mesh(material);
}

function crystalMesh() {
  const b = new Batch();
  const rand = makeRandom(7744);
  for (let i = 0; i < 13; i++) {
    const angle = (i / 13) * Math.PI * 2 + 0.24;
    const x = Math.cos(angle) * (CAVE.walk + 0.7);
    const z = Math.sin(angle) * (CAVE.walk + 0.7);
    if ((z > 10 && Math.abs(x) < 4) || (z < -10 && Math.abs(x) < 5.5)) continue;
    const hex = CRYSTAL[i % CRYSTAL.length];
    for (let k = 0; k < 4; k++) {
      const height = 0.6 + rand() * 1.3;
      b.add(shapes.cone(0.13 + rand() * 0.1, height, 5), hex, { p: at(x + (rand() - 0.5) * 0.9, height / 2 + 0.2, z + (rand() - 0.5) * 0.9), r: [(rand() - 0.5) * 0.6, 0, (rand() - 0.5) * 0.6], flat: true });
    }
  }
  return b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }), { shadow: false });
}

function lotusMesh() {
  const b = new Batch();
  for (const [x, z, size] of [[-1.9, 1.3, 1], [1.7, 1.7, 0.85], [2.3, -0.1, 0.7], [-2.4, -0.4, 0.75]]) {
    const y = CAVE.y + WATER_LIFT + 0.03;
    b.add(shapes.cylinder(0.42 * size, 0.42 * size, 0.03, 12), 0x3f9a6a, { p: [POOL.x + x, y, POOL.z + z] });
    for (let k = 0; k < 7; k++) {
      const angle = (k / 7) * Math.PI * 2;
      b.add(shapes.ico(0.13 * size, 0), 0xffb8dc, { p: [POOL.x + x + Math.cos(angle) * 0.14 * size, y + 0.12 * size, POOL.z + z + Math.sin(angle) * 0.14 * size], s: [0.7, 1.3, 0.7], r: [Math.sin(angle) * 0.6, 0, -Math.cos(angle) * 0.6], flat: true });
    }
    b.add(shapes.sphere(0.07 * size, 8, 6), 0xffe08a, { p: [POOL.x + x, y + 0.16 * size, POOL.z + z] });
  }
  return b.mesh(toonMaterial({ vertexColors: true, emissive: 0x2c2430 }), { shadow: false });
}

function fallTexture() {
  const texture = paintedTexture(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(150, 226, 240, 0.5)';
    ctx.fillRect(0, 0, w, h);
    const rand = makeRandom(8855);
    for (let i = 0; i < 90; i++) {
      const x = rand() * w;
      const length = 40 + rand() * 130;
      const y = rand() * h;
      ctx.fillStyle = `rgba(240, 255, 255, ${0.18 + rand() * 0.45})`;
      for (const shift of [0, -h]) ctx.fillRect(x, y + shift, 1.5 + rand() * 4, length);
    }
    ctx.globalCompositeOperation = 'destination-in';
    const edge = ctx.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(0.12, 'rgba(0,0,0,1)');
    edge.addColorStop(0.88, 'rgba(0,0,0,1)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function fallGeometry(width, forward) {
  const positions = [];
  const uvs = [];
  const index = [];
  for (let row = 0; row <= FALL.rows; row++) {
    const k = row / FALL.rows;
    const arc = Math.sqrt(k);
    const y = FALL.top + (WATER_LIFT - FALL.top) * k;
    const z = FALL.lip + (FALL.foot - FALL.lip) * arc + forward;
    const half = (width / 2) * (1 + 0.16 * k);
    for (const side of [-1, 1]) {
      positions.push(...at(side * half, y, z));
      uvs.push(side < 0 ? 0 : 1, 1 - k * 2);
    }
    if (row === 0) continue;
    const a = (row - 1) * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  return indexedGeometry(positions, uvs, index);
}

function poolTexture() {
  return paintedTexture(256, 256, (ctx, size) => {
    const c = size / 2;
    const deep = ctx.createRadialGradient(c, c * 0.5, 0, c, c, c);
    deep.addColorStop(0, '#d8ffff');
    deep.addColorStop(0.3, '#74dbe6');
    deep.addColorStop(1, '#2b8fa8');
    ctx.fillStyle = deep;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(235, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    for (let r = 14; r < c; r += 17) {
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function rayTexture() {
  return paintedTexture(256, 128, (ctx, w, h) => {
    const fade = ctx.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(230,255,245,0.8)');
    fade.addColorStop(1, 'rgba(230,255,245,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  });
}

function portalFrame(material) {
  const b = new Batch();
  const { radius, tube, lift } = PORTAL_RING;
  const y = radius + lift;
  const z = PORTAL.z - CAVE.z;
  b.add(shapes.torus(radius, tube, 32), 0xc8d6cc, { p: at(0, y, z) });
  b.add(shapes.torus(radius + tube * 0.9, 0.045, 32), GILT, { p: at(0, y, z) });
  b.add(shapes.box(radius * 2 + 1.1, 0.24, 0.8), 0xc8d6cc, { p: at(0, 0.12, z) });
  for (const side of [-1, 1]) b.add(shapes.cone(0.22, 0.5, 8), JADE, { p: at(side * (radius + tube), 0.75, z) });
  return b.mesh(material);
}

export function createCaveScenery() {
  const group = new THREE.Group();
  const still = new THREE.Group();
  const stone = toonMaterial({ vertexColors: true, emissive: 0x1a282c });
  const dome = domeMesh();
  const floor = floorMesh(stone);
  const rocks = rockMesh(stone);
  still.add(dome, floor, rocks, crystalMesh(), lotusMesh(), portalFrame(stone));
  freeze(still);

  const flows = [fallTexture(), fallTexture()];
  const falls = flows.map((map, i) => {
    const mesh = new THREE.Mesh(
      fallGeometry(FALL.width * (i ? 0.72 : 1), i ? 0.14 : 0),
      new THREE.MeshBasicMaterial({ map, transparent: true, opacity: i ? 0.6 : 0.92, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }),
    );
    mesh.renderOrder = 2 + i;
    return mesh;
  });

  const water = new THREE.Mesh(new THREE.CircleGeometry(POOL.radius, 40), new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(POOL.x, CAVE.y + WATER_LIFT, POOL.z);

  const mistMap = glowPoolTexture([[0, 0.8], [0.5, 0.3], [1, 0]]);
  const mists = [
    [0, 0.7, FALL.foot + 0.5, 4.6, 0.55],
    [-1.3, 0.5, FALL.foot + 1.4, 3.6, 0.35],
    [1.4, 0.5, FALL.foot + 1.2, 3.8, 0.35],
  ].map(([x, y, z, size, opacity]) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistMap, color: 0xd8fbff, transparent: true, opacity, depthWrite: false }));
    sprite.position.set(...at(x, y, z));
    sprite.scale.set(size, size * 0.55, 1);
    sprite.renderOrder = 4;
    return { sprite, opacity };
  });

  const height = CAVE.height - 0.8;
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(RAY.top, RAY.bottom, height, 28, 1, true), additive({ map: rayTexture(), color: 0xc8ffe8, opacity: 0.2 }));
  ray.position.set(...at(0, height / 2, 0));

  const vortex = new THREE.Mesh(new THREE.CircleGeometry(PORTAL_RING.radius - 0.05, 36), additive({ map: swirlTexture(), opacity: 0.9 }));
  vortex.position.set(PORTAL.x, CAVE.y + PORTAL_RING.radius + PORTAL_RING.lift, PORTAL.z);
  vortex.userData.portal = true;

  const spirits = motes(110, CAVE.walk - 1, 0.3, 9, 0xaef5e0, 0.2, 41);
  spirits.points.position.set(CAVE.x, CAVE.y, CAVE.z);
  const spray = motes(46, 1.7, 0.2, 2.6, 0xe8ffff, 0.22, 57);
  spray.points.position.set(...at(0, 0, FALL.foot + 0.3));

  const fallLight = pooledLight(0x9ff0ff, 34, 20, 1.7);
  fallLight.position.set(...at(0, 4.5, FALL.foot + 2.6));
  const groveLight = pooledLight(0xc8ffe4, 30, 22, 1.7);
  groveLight.position.set(...at(0, 6.5, 2));
  const doorLight = pooledLight(0xffe2ac, 9, 9, 2);
  doorLight.position.set(...at(0, 2.4, PORTAL.z - CAVE.z - 1.2));

  group.add(still, ...falls, water, ...mists.map(({ sprite }) => sprite), ray, vortex, spirits.points, spray.points, fallLight, groveLight, doorLight);

  return {
    group,
    clickables: [floor, dome, rocks, vortex],
    update(t, dt) {
      flows.forEach((flow, i) => {
        flow.offset.y = (t * FALL.speed * (i ? 1.35 : 1)) % 1;
      });
      water.rotation.z = t * 0.05;
      mists.forEach(({ sprite, opacity }, i) => {
        sprite.material.opacity = opacity * (0.8 + 0.2 * Math.sin(t * 1.1 + i * 2));
      });
      ray.material.opacity = 0.17 + 0.05 * Math.sin(t * 0.6);
      ray.rotation.y = t * 0.04;
      vortex.rotation.z = -t * 1.4;
      spirits.update(dt);
      spray.update(dt);
    },
  };
}

export function caveObstacles() {
  const boxes = [];
  const minY = CAVE.y - 1;
  const maxY = CAVE.y + 3;
  const segments = 48;
  const reach = CAVE.walk + 0.6;
  for (let i = 0; i < segments; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / segments) * Math.PI * 2);
    const xs = [Math.cos(a), Math.cos(b)].map((c) => CAVE.x + c * reach);
    const zs = [Math.sin(a), Math.sin(b)].map((s) => CAVE.z + s * reach);
    boxes.push({ minX: Math.min(...xs) - 0.2, maxX: Math.max(...xs) + 0.2, minZ: Math.min(...zs) - 0.2, maxZ: Math.max(...zs) + 0.2, minY, maxY });
  }
  const strips = 8;
  const size = (POOL.radius * 2) / strips;
  for (let i = 0; i < strips; i++) {
    const z = -POOL.radius + (i + 0.5) * size;
    const half = Math.sqrt(POOL.radius ** 2 - z ** 2);
    boxes.push({ minX: POOL.x - half, maxX: POOL.x + half, minZ: POOL.z + z - size / 2, maxZ: POOL.z + z + size / 2, minY, maxY: CAVE.y + 0.8 });
  }
  boxes.push({ minX: CAVE.x - CLIFF.half, maxX: CAVE.x + CLIFF.half, minZ: CAVE.z - CAVE.radius, maxZ: CLIFF.z, minY, maxY: CAVE.y + 11 });
  return boxes;
}
