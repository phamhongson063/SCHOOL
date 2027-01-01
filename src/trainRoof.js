import * as THREE from 'three';
import { additive, swirlTexture } from './arenaIsland.js';
import { paintedTexture, shapes } from './toon.js';
import { roofAt, slantAt, wallReach } from './trainPlaces.js';
import { CRYSTALS, SHROOMS, boulder, crystalCluster, glowShroom } from './trainStone.js';

const TAU = Math.PI * 2;
const DOWN = Math.PI;
const LEAF = [0x6f9e4a, 0x8cbf5a, 0x4f7f3c];

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const between = (rand, low, high) => low + rand() * (high - low);

function spot(zone, rand, [near, far]) {
  const angle = rand() * TAU;
  const k = Math.sqrt(between(rand, near ** 2, far ** 2));
  const reach = wallReach(zone, angle) * k;
  const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
  return { x, z, top: roofAt(zone, x, z) };
}

function crystalDown(glow, rand, { x, z, top }, size, hex, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + rand();
    const tilt = i ? between(rand, 0.15, 0.55) : 0;
    const tall = size * (i ? between(rand, 0.4, 0.8) : 1);
    const wide = tall * 0.17;
    const pale = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.5).getHex();
    glow.add(shapes.lathe([[0, 0], [wide * 0.85, 0], [wide, tall * 0.55], [0, tall]], 6), hex, { p: [x + Math.cos(angle) * size * 0.16, top + 0.3, z + Math.sin(angle) * size * 0.16], r: [DOWN + Math.sin(angle) * tilt, rand() * 3, Math.cos(angle) * tilt], flat: true, paint: (px, py) => (py > tall * 0.6 ? pale : hex) });
  }
}

function stalactites({ zone, body, glow, rand, look }, count, { tip = null, long = [1, 4.6] } = {}) {
  for (let i = 0; i < count; i++) {
    const at = spot(zone, rand, [0.05, 0.86]);
    const family = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < family; k++) {
      const tall = between(rand, ...long) * (k ? 0.55 : 1);
      const x = at.x + (k ? between(rand, -1.3, 1.3) : 0);
      const z = at.z + (k ? between(rand, -1.3, 1.3) : 0);
      const top = roofAt(zone, x, z) + 0.5;
      const wide = 0.2 + tall * 0.13;
      body.add(shapes.lathe([[0, 0], [wide * 1.5, 0], [wide, tall * 0.16], [wide * 0.5, tall * 0.55], [0, tall]], 7), look.wall[1 + Math.floor(rand() * 2)], { p: [x, top, z], r: [DOWN, rand() * 3, 0], flat: true });
      if (tip !== null && !k) glow.add(shapes.sphere(0.09 + tall * 0.02, 7, 5), tip, { p: [x, top - tall - 0.02, z], s: [1, 1.5, 1] });
    }
  }
}

function strand(points, drop, sway, rand) {
  const turn = rand() * TAU;
  return Array.from({ length: points + 1 }, (_, i) => {
    const k = i / points;
    return [Math.sin(turn + k * 2.4) * sway * k, -drop * k, Math.cos(turn + k * 2) * sway * k];
  });
}

function roots({ zone, body, glow, rand }, count) {
  for (let i = 0; i < count; i++) {
    const at = spot(zone, rand, [0.1, 0.84]);
    const path = strand(6, between(rand, 2, 6.5), between(rand, 0.4, 1.6), rand).map(([x, y, z]) => new THREE.Vector3(at.x + x, at.top + 0.4 + y, at.z + z));
    body.add(shapes.tube(path, between(rand, 0.06, 0.2), 9), pick(rand, [0x6a4a34, 0x7d5a3e, 0x553a2a]));
    for (const { x, y, z } of path.slice(1)) for (let k = 0; k < 3; k++) body.add(shapes.sphere(between(rand, 0.16, 0.34), 5, 4), pick(rand, LEAF), { p: [x + between(rand, -0.3, 0.3), y + between(rand, -0.2, 0.2), z + between(rand, -0.3, 0.3)], s: [1, 0.55, 1], flat: true });
    if (rand() < 0.5) glow.add(shapes.sphere(0.13, 7, 5), pick(rand, SHROOMS), { p: path.at(-1).toArray() });
  }
}

function wormThreads({ zone, glow, rand }, count) {
  for (let i = 0; i < count; i++) {
    const at = spot(zone, rand, [0.05, 0.82]);
    for (let k = 0; k < 5; k++) {
      const [x, z] = [at.x + between(rand, -1.6, 1.6), at.z + between(rand, -1.6, 1.6)];
      const drop = between(rand, 1, 4.4);
      const top = roofAt(zone, x, z) + 0.3;
      glow.limb([x, top, z], [x, top - drop, z], 0.012, 0x4ab8b0, { capsule: false, seg: 3 });
      for (let b = 1; b <= 4; b++) glow.add(shapes.sphere(0.035 + b * 0.012, 5, 4), b % 2 ? 0x9affe8 : 0xd8fff6, { p: [x, top - (drop * b) / 4, z] });
    }
  }
}

function ribs({ zone, body, glow, rand, look }, count, { gems = false, lava = false } = {}) {
  for (let i = 0; i < count; i++) {
    const from = ((i + 0.5) / count) * Math.PI + between(rand, -0.14, 0.14);
    const bow = between(rand, -5, 5);
    for (let s = 0; s <= 22; s++) {
      const k = s / 22;
      const side = k * 2 - 1;
      const angle = side < 0 ? from + Math.PI : from;
      const reach = wallReach(zone, angle) * Math.abs(side) * 0.93;
      const [x, z] = [Math.cos(angle) * reach - Math.sin(from) * bow * (1 - side * side), Math.sin(angle) * reach + Math.cos(from) * bow * (1 - side * side)];
      const top = roofAt(zone, x, z);
      boulder(body, rand, [x, top - 0.15, z], between(rand, 0.75, 1.25), { tones: [look.wall[1], look.wall[2], look.wall[1]], flat: [1.25, 0.85, 1.25] });
      if (gems && s % 4 === 2) crystalDown(glow, rand, { x, z, top: top - 0.5 }, between(rand, 1.4, 3), pick(rand, look.gems.map((g) => CRYSTALS[g])), 4);
      if (lava && s % 2) glow.add(shapes.sphere(0.42, 7, 5), s % 4 === 1 ? 0xff6a1e : 0xffa83a, { p: [x, top - 0.72, z], s: [1.5, 0.4, 1.5] });
    }
  }
}

function floatingIsles({ zone, body, glow, rand, look }, count) {
  for (let i = 0; i < count; i++) {
    const at = spot(zone, rand, [0.12, 0.72]);
    const y = Math.max(8.4, at.top * between(rand, 0.56, 0.74));
    const size = between(rand, 1, 2.3);
    body.add(shapes.lathe([[0, -size * 1.5], [size * 0.35, -size * 0.9], [size * 0.85, -size * 0.25], [size, 0.05], [size * 0.8, 0.24], [0, 0.3]], 9), look.wall[0], { p: [at.x, y, at.z], r: [between(rand, -0.15, 0.15), rand() * 6, between(rand, -0.15, 0.15)], flat: true, paint: (x, py) => (py > 0 ? look.soil.moss : look.wall[1]) });
    crystalCluster(glow, rand, [at.x, y + 0.2, at.z], size * 0.9, CRYSTALS[pick(rand, look.gems)], 4);
    crystalDown(glow, rand, { x: at.x, z: at.z, top: y - size * 1.15 }, size * 0.7, 0xff8af0, 3);
  }
}

function stars({ zone, glow, rand }, count) {
  for (let i = 0; i < count; i++) {
    const at = spot(zone, rand, [0, 0.94]);
    glow.add(shapes.ico(between(rand, 0.04, 0.13), 0), pick(rand, [0xffffff, 0xffc8f8, 0xb8d0ff, 0xd8a8ff]), { p: [at.x, at.top - between(rand, 0.3, 1.4), at.z] });
  }
}

const beamMap = () =>
  paintedTexture(64, 256, (ctx, w, h = 256) => {
    const down = ctx.createLinearGradient(0, 0, 0, h);
    down.addColorStop(0, '#fff');
    down.addColorStop(0.5, '#777');
    down.addColorStop(1, '#000');
    ctx.fillStyle = down;
    ctx.fillRect(0, 0, w, h);
  });

function skylight(zone, { color, size }) {
  const { x, z } = zone.chimney;
  const top = roofAt(zone, x, z) - 0.5;
  const eye = new THREE.Mesh(new THREE.CircleGeometry(size, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, fog: false }));
  eye.position.set(x, top, z);
  const rim = new THREE.Mesh(new THREE.RingGeometry(size, size * 1.7, 32).rotateX(Math.PI / 2), additive({ color, opacity: 0.28, fog: false }));
  rim.position.set(x, top - 0.1, z);
  const beams = [[1, 1.7, 0.2], [0.6, 1.1, 0.24]].map(([up, low, opacity]) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(size * up, size * low, top, 28, 1, true), additive({ map: beamMap(), color, opacity, side: THREE.DoubleSide, fog: false }));
    mesh.position.set(x, top / 2, z);
    return { mesh, opacity };
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(size * 1.9, 32).rotateX(-Math.PI / 2), additive({ color, opacity: 0.14 }));
  pool.position.set(x, 0.07, z);
  return {
    parts: [eye, rim, pool, ...beams.map(({ mesh }) => mesh)],
    update(t) {
      for (const [i, { mesh, opacity }] of beams.entries()) mesh.material.opacity = opacity * (0.85 + 0.15 * Math.sin(t * 0.7 + i * 2));
    },
  };
}

function falls({ zone, body, glow, rand, look }, { color, pale, width = 1.9 }) {
  const map = paintedTexture(128, 256, (ctx, w, h = 256) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = (i * 47.3) % w;
      const y = (i * 91.7) % h;
      const tall = 50 + ((i * 37) % 110);
      const fade = ctx.createLinearGradient(0, y, 0, y + tall);
      fade.addColorStop(0, 'rgba(255,255,255,0)');
      fade.addColorStop(0.5, 'rgba(255,255,255,0.55)');
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      for (const drop of [0, -h]) {
        ctx.setTransform(1, 0, 0, 1, 0, drop);
        ctx.fillStyle = fade;
        ctx.fillRect(x, y, 3 + (i % 5) * 2, tall);
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const parts = [];
  const sheets = zone.marks.map(({ angle }) => {
    const reach = wallReach(zone, angle) - 1.5 * slantAt(zone, angle);
    const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    const tall = Math.min(11, roofAt(zone, x * 0.94, z * 0.94) + 0.6);
    const back = [Math.cos(angle), Math.sin(angle)];
    for (let i = 0; i < 9; i++) {
      const k = (i / 8) * 2 - 1;
      boulder(body, rand, [x + back[1] * k * width * 1.25 - back[0] * (1 - Math.abs(k)) * 1.3, 0.1, z - back[0] * k * width * 1.25 - back[1] * (1 - Math.abs(k)) * 1.3], between(rand, 0.35, 0.7), { tones: [look.wall[0], look.wall[1]] });
      boulder(body, rand, [x + back[1] * k * width * 1.2, tall + 0.1, z - back[0] * k * width * 1.2], between(rand, 0.6, 1.05), { tones: [look.wall[1], look.wall[2]] });
    }
    glow.add(shapes.cylinder(width * 1.15, width * 1.15, 0.04, 26), color, { p: [x - back[0] * 0.2, 0.05, z - back[1] * 0.2] });
    const sheet = (wide, off, material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(wide * 0.7, wide, tall, 18, 1, true, -Math.PI / 2, Math.PI), material);
      mesh.position.set(x + Math.cos(angle) * off, tall / 2, z + Math.sin(angle) * off);
      mesh.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
      parts.push(mesh);
      return mesh;
    };
    sheet(width * 0.86, 0.25, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    return sheet(width, 0, additive({ map, color: pale, opacity: 0.85, side: THREE.DoubleSide }));
  });
  return { parts, update: (t) => (map.offset.y = t * 0.55) && sheets.length };
}

function vortex(zone, { color }) {
  const { x, z } = zone.chimney;
  const top = roofAt(zone, x, z) - 1.2;
  const discs = [[7.5, 0.5, 0.05], [4.6, 0.75, -0.09]].map(([size, opacity, pace], i) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(size, 48).rotateX(Math.PI / 2), additive({ map: swirlTexture(), color, opacity, fog: false }));
    mesh.position.set(x, top - i * 0.5, z);
    return { mesh, pace };
  });
  return { parts: discs.map(({ mesh }) => mesh), update: (t) => discs.forEach(({ mesh, pace }) => (mesh.rotation.y = t * pace)) };
}

function giantShroom({ body, glow, rand }, { x, z }, tall, hex) {
  const lean = between(rand, -0.5, 0.5);
  body.add(shapes.tube([[0, 0], [lean * 0.4, tall * 0.35], [lean, tall * 0.7], [lean * 1.1, tall]].map(([dx, y]) => new THREE.Vector3(x + dx, y, z)), tall * 0.085, 10), 0xd8c8b0);
  const cap = [x + lean * 1.1, tall * 0.94, z];
  glow.add(shapes.cap(tall * 0.42, Math.PI * 0.5, 22, 8), hex, { p: cap, s: [1, 0.72, 1] });
  body.add(shapes.cylinder(tall * 0.41, tall * 0.1, 0.14, 22), 0xf0e2c8, { p: [cap[0], cap[1] - 0.02, cap[2]] });
  for (let i = 0; i < 9; i++) {
    const a = rand() * TAU;
    const k = between(rand, 0.2, 0.85);
    glow.add(shapes.sphere(tall * 0.035, 7, 5), 0xf6fff0, { p: [cap[0] + Math.cos(a) * tall * 0.41 * k, cap[1] + Math.sqrt(1 - k * k) * tall * 0.3, cap[2] + Math.sin(a) * tall * 0.41 * k], s: [1, 0.5, 1] });
  }
}

function brokenArch({ body, glow, rand, look }, { x, z, angle }) {
  const [ax, az] = [-Math.sin(angle), Math.cos(angle)];
  for (let i = 0; i < 17; i++) {
    const a = -0.1 + ((Math.PI + 0.2) * i) / 16;
    if (i > 10 && i < 13) continue;
    boulder(body, rand, [x + ax * Math.cos(a) * 2.9, 0.4 + Math.sin(a) * 4.6, z + az * Math.cos(a) * 2.9], between(rand, 0.5, 0.75), { tones: [look.wall[0], look.wall[1]] });
  }
  for (let i = 0; i < 5; i++) glow.add(shapes.ico(between(rand, 0.14, 0.3), 0), 0xff9af4, { p: [x + ax * between(rand, -2, 2), between(rand, 1.4, 4.6), z + az * between(rand, -2, 2)] });
}

const localMarks = (zone) => zone.marks.map((mark) => ({ ...mark, x: mark.x - zone.x, z: mark.z - zone.z }));

const THEMES = [
  (kit) => {
    stalactites(kit, 30);
    roots(kit, 26);
    for (const mark of localMarks(kit.zone)) {
      giantShroom(kit, mark, between(kit.rand, 5.6, 7), pick(kit.rand, SHROOMS));
      for (let i = 0; i < 7; i++) glowShroom(kit.body, kit.glow, kit.rand, [mark.x + between(kit.rand, -2, 2), 0.03, mark.z + between(kit.rand, -2, 2)], between(kit.rand, 0.5, 1.2), SHROOMS[i % 3]);
    }
    return [skylight(kit.zone, { color: 0xfff0c0, size: 2.5 })];
  },
  (kit) => {
    stalactites(kit, 20);
    ribs(kit, 3, { gems: true });
    for (let i = 0; i < 22; i++) crystalDown(kit.glow, kit.rand, spot(kit.zone, kit.rand, [0.1, 0.84]), between(kit.rand, 1.6, 5), CRYSTALS[pick(kit.rand, kit.look.gems)], 5);
    for (const { x, z } of localMarks(kit.zone)) crystalCluster(kit.glow, kit.rand, [x, 0, z], between(kit.rand, 5.5, 7.5), CRYSTALS[pick(kit.rand, kit.look.gems)], 9);
    return [skylight(kit.zone, { color: 0xb8f0ff, size: 1.8 })];
  },
  (kit) => {
    stalactites(kit, 46, { tip: 0xa8fff0, long: [1.6, 5.4] });
    wormThreads(kit, 34);
    return [skylight(kit.zone, { color: 0xe8f4ff, size: 3.4 }), falls(kit, { color: 0x3a9ac0, pale: 0xc8fbff })];
  },
  (kit) => {
    stalactites(kit, 40, { tip: 0xffa040, long: [1.4, 5] });
    ribs(kit, 4, { lava: true });
    return [falls(kit, { color: 0xe8480e, pale: 0xffd060, width: 1.6 })];
  },
  (kit) => {
    stalactites(kit, 22, { tip: 0xff8af0 });
    floatingIsles(kit, 15);
    stars(kit, 210);
    for (const mark of localMarks(kit.zone)) brokenArch(kit, mark);
    return [vortex(kit.zone, { color: 0xd890ff })];
  },
];

export function dressRoof(kit) {
  const shows = THEMES[kit.zone.no](kit);
  const parts = shows.flatMap((show) => show.parts);
  for (const part of parts) part.raycast = () => {};
  return { parts, update: (t) => shows.forEach((show) => show.update(t)) };
}
