import * as THREE from 'three';
import { makeRandom } from './random.js';
import { castOnto, wrapSteps } from './softBody.js';
import { toonMaterial } from './toon.js';

export const MOUTH = { half: 1.42, height: 2.8, back: -1.7, portal: -0.75 };
export const PANEL = { y: 3.9, z: 0.42, half: 1.75, tall: 0.46 };
const SPRING = MOUTH.height - MOUTH.half;
const CELL = 0.135;
const PAINT_BATCH = 200;
const CUTS = 15;
const ROUND = 0.1;
const MELT = 0.16;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const ease = (low, high, k) => {
  const t = clamp01((k - low) / (high - low));
  return t * t * (3 - 2 * t);
};

const SIDE = 32;
const LAST = SIDE - 1;
const lattice = (() => {
  const rand = makeRandom(5150);
  return Float32Array.from({ length: SIDE ** 3 }, () => rand() * 2 - 1);
})();

export function noise(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let u = x - i;
  let v = y - j;
  let w = z - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const [i0, i1] = [i & LAST, (i + 1) & LAST];
  const [j0, j1] = [(j & LAST) * SIDE, ((j + 1) & LAST) * SIDE];
  const [k0, k1] = [(k & LAST) * SIDE * SIDE, ((k + 1) & LAST) * SIDE * SIDE];
  const near = (lattice[i0 + j0 + k0] * (1 - u) + lattice[i1 + j0 + k0] * u) * (1 - v) + (lattice[i0 + j1 + k0] * (1 - u) + lattice[i1 + j1 + k0] * u) * v;
  const far = (lattice[i0 + j0 + k1] * (1 - u) + lattice[i1 + j0 + k1] * u) * (1 - v) + (lattice[i0 + j1 + k1] * (1 - u) + lattice[i1 + j1 + k1] * u) * v;
  return near * (1 - w) + far * w;
}

const softMin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const softMax = (a, b, k) => -softMin(-a, -b, k);

function chisel([cx, cy, cz, sx, sy, sz], rand, lean) {
  const spin = rand() * 6;
  const planes = Array.from({ length: CUTS }, (_, i) => {
    const up = 1 - (2 * (i + 0.5)) / CUTS;
    const ring = Math.sqrt(1 - up * up);
    const angle = i * GOLDEN + spin + (rand() - 0.5) * 0.5;
    const n = new THREE.Vector3(Math.cos(angle) * ring, up + (rand() - 0.5) * 0.3, Math.sin(angle) * ring).normalize();
    const away = Math.hypot(n.x * sx, n.y * sy, n.z * sz) * (0.84 + rand() * 0.16);
    n.applyAxisAngle(new THREE.Vector3(0, 0, 1), lean);
    return [n.x, n.y, n.z, away];
  });
  const flat = Float64Array.from(planes.flat());
  const reach = Math.hypot(sx, sy, sz);
  return (x, y, z, limit) => {
    const [dx, dy, dz] = [x - cx, y - cy, z - cz];
    const room = limit + reach;
    if (room > 0 && dx * dx + dy * dy + dz * dz > room * room) return limit;
    let far = -1e3;
    for (let i = 0; i < flat.length; i += 4) {
      const gap = dx * flat[i] + dy * flat[i + 1] + dz * flat[i + 2] - flat[i + 3];
      if (gap > far + ROUND) far = gap;
      else if (gap > far - ROUND) {
        const h = (ROUND - Math.abs(far - gap)) / ROUND;
        far = Math.max(far, gap) + h * h * ROUND * 0.25;
      }
    }
    return far;
  };
}

const tunnel = (x, y, z) => Math.max(y < SPRING ? Math.abs(x) - MOUTH.half : Math.hypot(x, y - SPRING) - MOUTH.half, MOUTH.back - z);

const slab = (x, y, z) => {
  const sway = 0.2 * noise(x * 0.9 + 7, y * 0.9, z * 0.9) + 0.08 * noise(x * 2.4, y * 2.4 + 5, z * 2.4);
  const slope = 0.16 * (x / PANEL.half) ** 2;
  const [dx, dy, dz] = [Math.abs(x + sway) - PANEL.half - 0.2, Math.abs(y - PANEL.y - 0.13 + sway * 0.35) - PANEL.tall - 0.2 + slope, Math.abs(z - PANEL.z + 0.8) - 0.92 - sway * 0.3];
  return (Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - 0.1) * 0.85;
};

export function sculptHill({ rock, seed, cracks = 0.5, strata = 0.05, lean = 0.1, low = -0.7 }) {
  const rand = makeRandom(seed);
  const stones = rock.map((spec) => chisel(spec, rand, (rand() - 0.5) * 2 * lean));
  const shift = seed % 97;
  const fissure = (x, y, z) => {
    const where = ease(-0.25, 0.3, noise(x * 0.5, y * 0.5 - shift, z * 0.5));
    if (!where) return 0;
    const line = Math.abs(noise(x * 0.75 + shift, y * 0.6, z * 0.75) + 0.35 * noise(x * 1.9, y * 1.7 + shift, z * 1.9));
    return (1 - ease(0.015, 0.1, line)) * where;
  };
  const layer = (x, y, z) => Math.abs((((y + x * 0.16 + noise(x * 0.6, y * 0.4, z * 0.6) * 0.35) * 1.7) % 1 + 1) % 1 - 0.5) * 2;
  const field = (x, y, z) => {
    let near = 40;
    for (const stone of stones) near = softMin(near, stone(x, y, z, near + MELT), MELT);
    near = softMin(near, slab(x, y, z), 0.45);
    if (near < 0.5 && near > -0.5) {
      near += strata * ease(0.72, 1, layer(x, y, z)) + 0.05 * noise(x * 2.3, y * 2.3, z * 2.3 + shift);
      if (cracks) near += 0.13 * cracks * fissure(x, y, z);
    }
    const ragged = Math.abs(0.16 * noise(x * 1.5 + shift, y * 1.5, 3) + 0.06 * noise(x * 4, y * 4 + shift, 1));
    const edge = ((Math.abs(x) / (PANEL.half + 0.05)) ** 4 + (Math.abs(y - PANEL.y) / (PANEL.tall + 0.06)) ** 4) ** 0.25;
    const face = Math.max((edge - 1) * PANEL.tall - ragged, PANEL.z - z);
    return softMax(softMax(near, -tunnel(x, y, z), 0.14), -face, 0.06);
  };
  const reach = [0, 1, 2].map((n) => [Math.min(...rock.map((spec) => spec[n] - spec[n + 3] * 1.45)) - 0.2, Math.max(...rock.map((spec) => spec[n] + spec[n + 3] * 1.45)) + 0.2]);
  reach[1][0] = low;
  const front = (x, y) => {
    const { at, normal } = castOnto(field, [x, y, 2.5], [0, 0, -1], 90);
    return at[2] < -4 ? { at: [x, y, -1], normal: [0, 0, 1] } : { at, normal };
  };
  const top = (x, z) => castOnto(field, [x, 8, z], [0, -1, 0], 90).at;
  return { field, fissure, layer, reach, front, top, seed };
}

export function* hillMesh(hill, { tones, moss = null, mossy = 0.45, glow = null, depth = 0x0a0812 }) {
  const { vertices, faces } = yield* wrapSteps(hill.field, hill.reach, CELL);
  const position = new Float32Array(vertices.length * 3);
  const normal = new Float32Array(vertices.length * 3);
  const color = new Float32Array(vertices.length * 3);
  const heat = new Float32Array(vertices.length);
  const [dark, mid, pale] = tones.map((hex) => new THREE.Color(hex));
  const green = moss && moss.map((hex) => new THREE.Color(hex));
  const deep = new THREE.Color(depth);
  const tint = new THREE.Color();
  const patch = new THREE.Color();
  for (const [i, { at, normal: n }] of vertices.entries()) {
    if (i % PAINT_BATCH === 0) yield;
    const [x, y, z] = at;
    position.set(at, i * 3);
    normal.set(n, i * 3);
    const grain = noise(x * 0.8, y * 0.8 + 9, z * 0.8) * 0.5 + noise(x * 3.1, y * 3.1, z * 3.1) * 0.25;
    tint.copy(mid).lerp(grain > 0 ? pale : dark, clamp01(Math.abs(grain) * 1.1));
    tint.lerp(dark, 0.45 * ease(0.72, 1, hill.layer(x, y, z)));
    tint.lerp(pale, 0.35 * ease(0.35, 0.95, n[1]));
    const plate = Math.abs(x) < PANEL.half && Math.abs(y - PANEL.y) < PANEL.tall && z > PANEL.z - 0.06;
    if (plate) tint.lerp(pale, 0.35);
    if (green && !plate) {
      const cover = ease(mossy, mossy + 0.16, n[1] + 0.34 * noise(x * 1.1 + 4, y * 1.1, z * 1.1) + 0.14 * noise(x * 4, y * 4, z * 4));
      patch.copy(green[0]).lerp(green[1], clamp01(0.5 + noise(x * 1.7, y * 1.7, z * 1.7 + 3)));
      tint.lerp(patch, cover * 0.95);
    }
    const open = (gap) => clamp01(hill.field(x + n[0] * gap, y + n[1] * gap, z + n[2] * gap) / gap);
    const shadow = 0.42 + 0.3 * open(0.3) + 0.28 * open(0.9);
    const crack = plate ? 0 : hill.fissure(x, y, z);
    tint.multiplyScalar(shadow * (1 - 0.45 * crack) * (0.72 + 0.28 * ease(-0.1, 1.1, y)));
    const inside = Math.abs(x) < MOUTH.half + 0.12 && y < MOUTH.height + 0.12 && z > MOUTH.back - 0.1 ? ease(0.1, -0.8, z) : 0;
    tint.lerp(deep, inside * 0.7);
    color.set([tint.r, tint.g, tint.b], i * 3);
    heat[i] = glow ? crack * (1 - inside) * ease(0.35, 0.85, crack) : 0;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setIndex(faces.flat());
  geometry.computeBoundingSphere();
  const material = toonMaterial({ vertexColors: true });
  if (glow) {
    geometry.setAttribute('heat', new THREE.BufferAttribute(heat, 1));
    const warm = new THREE.Color(glow);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.warm = { value: warm };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float heat;\nvarying float vHeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = heat;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 warm;\nvarying float vHeat;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += warm * vHeat * 1.8 + vec3(0.5, 0.42, 0.3) * smoothstep(0.75, 1.0, vHeat);');
    };
    material.customProgramCacheKey = () => 'gateHeat';
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const LEG = SPRING;
const ARC = Math.PI * MOUTH.half;
export const ARCH_LENGTH = LEG * 2 + ARC;

export function archAt(s, out = 0) {
  if (s < LEG) return { x: -MOUTH.half - out, y: s, turn: Math.PI / 2 };
  if (s > LEG + ARC) return { x: MOUTH.half + out, y: ARCH_LENGTH - s, turn: -Math.PI / 2 };
  const angle = Math.PI - (s - LEG) / MOUTH.half;
  return { x: Math.cos(angle) * (MOUTH.half + out), y: SPRING + Math.sin(angle) * (MOUTH.half + out), turn: angle - Math.PI / 2 };
}

export const archOutline = (out) => Array.from({ length: 41 }, (_, i) => archAt((i / 40) * ARCH_LENGTH, out)).map(({ x, y }) => new THREE.Vector2(x, y - (y === 0 ? 0.1 : 0)));
