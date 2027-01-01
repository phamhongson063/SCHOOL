import * as THREE from 'three';
import { Batch, shapes } from './toon.js';

export const ROCK = [0x5c5166, 0x736578, 0x8c7c8c, 0x4c4458];
export const CRYSTALS = [0x6ad8ff, 0xb79cff, 0xffb26a];
export const SHROOMS = [0x7ff0c8, 0xffa8d4, 0x9ad8ff];

export const ridgeAt = (x, y, z) => Math.abs(Math.sin(x * 5 + z * 3 + y * 2)) * 0.5 + Math.abs(Math.sin(z * 9 - x * 5 + y * 4)) * 0.32 + Math.abs(Math.sin(x * 17 + z * 14 + y * 11)) * 0.18;

export function boulder(b, rand, [x, y, z], r, { tones = ROCK, flat = [1, 0.82, 1], moss = null } = {}) {
  const geometry = new THREE.IcosahedronGeometry(r, 1);
  const points = geometry.attributes.position;
  const seed = rand() * 20;
  for (let i = 0; i < points.count; i++) {
    const [px, py, pz] = [points.getX(i), points.getY(i), points.getZ(i)];
    const bump = 0.84 + 0.3 * ridgeAt(px / r + seed, py / r, pz / r - seed);
    points.setXYZ(i, px * bump, py * bump, pz * bump);
  }
  const tone = tones[Math.floor(rand() * tones.length)];
  b.add(geometry, tone, { p: [x, y, z], s: flat, r: [0, rand() * 6, 0], flat: true, paint: moss ? (px, py) => (py > r * 0.5 ? moss : tone) : undefined });
}

export function crystalCluster(glow, rand, [x, y, z], size, hex, count = 5) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand();
    const tilt = i ? 0.25 + rand() * 0.45 : rand() * 0.12;
    const tall = size * (i ? 0.45 + rand() * 0.4 : 1);
    const wide = tall * 0.2;
    const tint = new THREE.Color(hex).offsetHSL((rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.12).getHex();
    const pale = new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.45).getHex();
    glow.add(shapes.lathe([[0, 0], [wide * 0.8, 0], [wide, tall * 0.62], [0, tall]], 6), tint, { p: [x + Math.cos(angle) * size * 0.14, y - tall * 0.08, z + Math.sin(angle) * size * 0.14], r: [Math.sin(angle) * tilt, rand() * 3, -Math.cos(angle) * tilt], flat: true, paint: (px, py) => (py > tall * 0.6 ? pale : tint) });
  }
}

export function glowShroom(b, glow, rand, [x, y, z], size, hex) {
  const lean = (rand() - 0.5) * 0.3;
  b.limb([x, y, z], [x + lean * size, y + size * 0.7, z], size * 0.1, 0xd8cfc0, { capsule: false, radiusEnd: size * 0.07, seg: 7 });
  glow.add(shapes.cap(size * 0.38, Math.PI * 0.52, 12, 5), hex, { p: [x + lean * size, y + size * 0.62, z], s: [1, 0.8, 1], r: [0, 0, lean * 0.6] });
}

export function torch(b, glow, [x, y, z]) {
  b.add(shapes.cylinder(0.16, 0.22, 0.14, 8), 0x6a5a52, { p: [x, y + 0.07, z] });
  b.limb([x, y + 0.1, z], [x, y + 1.35, z], 0.055, 0x5a3a22, { capsule: false });
  b.add(shapes.cylinder(0.17, 0.09, 0.2, 10), 0x8a5a2e, { p: [x, y + 1.42, z] });
  glow.add(shapes.lathe([[0, 0], [0.13, 0.06], [0.14, 0.18], [0.07, 0.36], [0, 0.5]], 9), 0xffc060, { p: [x, y + 1.46, z] });
}

export function blockBatch() {
  return { body: new Batch(), glow: new Batch() };
}
