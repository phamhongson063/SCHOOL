import * as THREE from 'three';
import { paintedTexture, shapes } from './toon.js';
import { ARCH_LENGTH, MOUTH, archAt } from './trainGateRock.js';

const V = (p) => new THREE.Vector3(...p);
const WHITE = new THREE.Color(0xffffff);
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k))).getHex();

export function vine(b, points, r0, r1, paint, { seg = 7, knots = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(V));
  const steps = Math.min(70, Math.max(6, Math.ceil(curve.getLength() / 0.13)));
  const geometry = new THREE.TubeGeometry(curve, steps, 1, seg);
  const { position } = geometry.attributes;
  const spot = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    curve.getPointAt(t, spot);
    const r = (r0 + (r1 - r0) * t) * (1 + knots * Math.sin(t * 23 + r0 * 50));
    for (let k = 0; k <= seg; k++) {
      const n = i * (seg + 1) + k;
      position.setXYZ(n, spot.x + (position.getX(n) - spot.x) * r, spot.y + (position.getY(n) - spot.y) * r, spot.z + (position.getZ(n) - spot.z) * r);
    }
  }
  geometry.computeVertexNormals();
  b.add(geometry, 0xffffff, { paint: typeof paint === 'function' ? paint : () => paint });
}

const drape = (hill, spots, lift = 0.02) => spots.map(([x, y]) => {
  const { at, normal } = hill.front(x, y);
  return at.map((value, n) => value + normal[n] * lift);
});

function leaf(b, at, toward, face, size, hex, wide = 0.42) {
  const along = V(toward).normalize();
  const side = new THREE.Vector3().crossVectors(along, V(face)).normalize().multiplyScalar(size * wide);
  const up = new THREE.Vector3().crossVectors(side, along).normalize();
  const root = V(at);
  const mid = root.clone().addScaledVector(along, size * 0.38).addScaledVector(up, size * 0.12);
  const tip = root.clone().addScaledVector(along, size);
  const [left, right] = [mid.clone().add(side), mid.clone().sub(side)];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([root, right, tip, root, tip, left].flatMap((p) => p.toArray()), 3));
  const n = V(face).normalize();
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => n.toArray()).flat(), 3));
  b.add(geometry, hex);
}

function canopy(b, rand, [cx, cy, cz], [sx, sy, sz], count, greens) {
  for (let i = 0; i < count; i++) {
    const up = 1 - 1.7 * rand();
    const ring = Math.sqrt(Math.max(0, 1 - up * up));
    const a = rand() * Math.PI * 2;
    const out = [Math.cos(a) * ring, up, Math.sin(a) * ring];
    const deep = 0.72 + 0.32 * rand();
    const at = [cx + out[0] * sx * deep, cy + out[1] * sy * deep, cz + out[2] * sz * deep];
    const toward = [out[0] + (rand() - 0.5) * 1.1, out[1] * 0.4 - 0.35 + (rand() - 0.5) * 0.6, out[2] + (rand() - 0.5) * 1.1];
    const light = (up + 0.7) / 1.7 * 0.65 + (deep - 0.72) * 0.9 + (rand() - 0.5) * 0.2;
    leaf(b, at, toward, out, 0.24 + rand() * 0.16, light > 0.5 ? mix(greens[1], greens[2], (light - 0.5) * 2) : mix(greens[0], greens[1], light * 2), 0.3);
  }
}

function fern(b, rand, [x, y, z], size, greens) {
  const blades = 6 + Math.floor(rand() * 3);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + rand() * 0.6;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const long = size * (0.75 + rand() * 0.4);
    for (let k = 0; k < 5; k++) {
      const t = k / 5;
      const at = [x + dx * long * t, y + long * (1.05 * t - 0.75 * t * t), z + dz * long * t];
      const hex = mix(greens[0], greens[2], 0.25 + t * 0.7);
      for (const s of [-1, 1]) leaf(b, at, [dx * 0.7 - dz * s, 0.35 - t * 0.5, dz * 0.7 + dx * s], [0, 1, 0], long * 0.3 * (1.1 - t * 0.7), hex, 0.34);
    }
  }
}

function shroom(b, glow, rand, [x, y, z], size, hex) {
  const lean = (rand() - 0.5) * 0.4;
  vine(b, [[x, y - 0.05, z], [x + lean * size * 0.3, y + size * 0.4, z], [x + lean * size, y + size * 0.8, z]], size * 0.13, size * 0.08, 0xe6dcc8, { seg: 6 });
  const pale = new THREE.Color(hex).lerp(WHITE, 0.55).getHex();
  glow.add(shapes.lathe([[0, -0.02], [0.3, -0.07], [0.46, -0.05], [0.47, 0.02], [0.4, 0.17], [0.24, 0.29], [0, 0.34]], 14), hex, { p: [x + lean * size, y + size * 0.78, z], s: size, r: [0, rand() * 6, -lean], paint: (px, py) => (py < 0 ? pale : mix(hex, 0xffffff, py * 0.9)) });
}

export function shard(b, [x, y, z], dir, tall, wide, hex, { tip = 0.3, pale = 0.6, sides = 6, twist = 0 } = {}) {
  const shaft = tall * (1 - tip);
  const geometry = shapes.lathe([[0, 0], [wide * 0.72, 0], [wide, shaft * 0.55], [wide * 0.86, shaft], [0, tall]], sides);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) if (position.getY(i) > shaft + 0.001) position.setX(i, position.getX(i) + wide * 0.3);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(dir).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), twist));
  const deep = new THREE.Color(hex).multiplyScalar(0.55).getHex();
  const light = new THREE.Color(hex).lerp(WHITE, pale).getHex();
  b.add(geometry, hex, { p: [x, y, z], q, flat: true, paint: (px, py, pz) => {
    const facet = 0.5 + 0.5 * Math.sin(Math.atan2(pz, px) * 3 + twist);
    const rise = py / tall;
    return rise < 0.5 ? mix(deep, hex, rise * 1.6 + facet * 0.35) : mix(hex, light, (rise - 0.5) * 1.5 + facet * 0.4);
  } });
}

function cluster(b, rand, at, dir, tall, hex, count, options) {
  const main = V(dir).normalize();
  for (let i = 0; i < count; i++) {
    const big = i === 0 ? 1 : 0.28 + rand() * 0.45;
    const stray = new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.6, rand() - 0.5).multiplyScalar(i ? 1.5 : 0.1);
    const way = main.clone().add(stray);
    const base = [at[0] + stray.x * tall * 0.17, at[1] - 0.12, at[2] + stray.z * tall * 0.17];
    const tint = new THREE.Color(hex).offsetHSL((rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.08).getHex();
    shard(b, base, way.toArray(), tall * big, tall * big * (0.13 + rand() * 0.05), tint, { twist: rand() * 6, ...options });
  }
}

const GLYPHS = [
  [[0, -1, 0, 1], [0, 0.9, 0.55, 0.3], [0, 0.1, 0.55, -0.5]],
  [[-0.5, -1, -0.5, 1], [0.5, -1, 0.5, 1], [-0.5, 0.35, 0.5, -0.35]],
  [[0, -1, 0, 1], [-0.55, 0.3, 0, 1], [0.55, 0.3, 0, 1]],
  [[-0.5, -1, 0.5, 0], [0.5, 0, -0.5, 1], [-0.5, -0.1, 0.1, -0.1]],
  [[0, -1, 0, 0.1], [0, 0.1, -0.55, 1], [0, 0.1, 0.55, 1]],
];

const PAW = [[0, -0.34, 0.52, 0.42], [-0.66, 0.2, 0.2, 0.28], [-0.25, 0.62, 0.21, 0.3], [0.25, 0.62, 0.21, 0.3], [0.66, 0.2, 0.2, 0.28]];

export function archway(b, glow, rand, { tones, rune, moss = null, broken = 0 }) {
  const cuts = [0];
  while (cuts[cuts.length - 1] < ARCH_LENGTH - 0.75) cuts.push(cuts[cuts.length - 1] + 0.5 + rand() * 0.28);
  cuts[cuts.length - 1] = ARCH_LENGTH;
  const size = { deep: 1.05, front: 0.66 };
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i], cuts[i + 1]];
    const middle = (from + to) / 2;
    const tall = 0.4 + rand() * 0.14;
    const push = (rand() - 0.5) * 0.14;
    const slip = rand() < broken ? 0.1 + rand() * 0.1 : 0;
    const geometry = new THREE.BoxGeometry(1, 1, 1, 4, 3, 2);
    const { position } = geometry.attributes;
    const seed = rand() * 50;
    for (let n = 0; n < position.count; n++) {
      let [u, v, w] = [position.getX(n) * 2, position.getY(n) * 2, position.getZ(n) * 2];
      const pinch = 1 - 0.1 * Math.max(0, Math.abs(u) + Math.abs(v) + Math.abs(w) - 1.6);
      [u, v, w] = [u * pinch, v * pinch, w * pinch];
      const rough = Math.sin(u * 3.1 + seed) * Math.cos(v * 2.7 + w * 2 + seed);
      const s = middle + (u * (to - from - 0.045)) / 2;
      const out = 0.02 + ((v + 1) / 2) * tall + rough * 0.018 + slip;
      const spot = archAt(s, out);
      position.setXYZ(n, spot.x, spot.y, size.front + push + ((w - 1) * size.deep) / 2 + rough * 0.03);
    }
    geometry.computeVertexNormals();
    const tone = tones[Math.floor(rand() * tones.length)];
    const shade = mix(tone, 0x000000, 0.38);
    b.add(geometry, tone, { flat: true, paint: (px, py, pz) => (moss && py > 2.55 && rand() < 0.5 ? moss : pz < size.front - 0.35 ? shade : mix(tone, shade, rand() * 0.35)) });
    if (Math.abs(middle - ARCH_LENGTH / 2) < (to - from) / 2) {
      const { x, y } = archAt(middle, tall / 2 + 0.02 + slip);
      for (const [px, py, rx, ry] of PAW) glow.add(shapes.sphere(1, 10, 6), rune, { p: [x + px * 0.15, y + py * 0.15, size.front + push + 0.01], s: [rx * 0.15, ry * 0.15, 0.02] });
      continue;
    }
    if (i % 2 || to - from < 0.45) continue;
    const { x, y, turn } = archAt(middle, tall / 2 + 0.02 + slip);
    const glyph = GLYPHS[Math.floor(rand() * GLYPHS.length)];
    glow.group([x, y, size.front + push + 0.012], [0, 0, turn], () => {
      for (const [x0, y0, x1, y1] of glyph) glow.add(shapes.box(Math.hypot(x1 - x0, y1 - y0) * 0.115 + 0.02, 0.026, 0.03), rune, { p: [(x0 + x1) * 0.0575, (y0 + y1) * 0.0575, 0], r: [0, 0, Math.atan2(y1 - y0, x1 - x0)] });
    });
  }
}

export function flagstones(b, rand, tones, moss = null) {
  for (const [x, z, sx, sz, h] of [[-0.05, 0.62, 2.5, 0.72, 0.2], [-0.62, 1.32, 1.5, 0.66, 0.11], [0.84, 1.28, 1.2, 0.62, 0.12], [0.1, 1.98, 1.55, 0.58, 0.07], [-1.15, 2.1, 0.75, 0.5, 0.05], [1.3, 2.02, 0.6, 0.46, 0.05]]) {
    const points = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      const k = 0.86 + rand() * 0.16;
      const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.7;
      return new THREE.Vector2((Math.cos(a) * sx * k * square) / 2, (Math.sin(a) * sz * k * square) / 2);
    });
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: h, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
    const tone = tones[Math.floor(rand() * tones.length)];
    b.add(geometry, tone, { p: [x, -0.03, z], r: [-Math.PI / 2, 0, (rand() - 0.5) * 0.12], paint: (px, py, pz) => (pz < h * 0.9 ? mix(tone, 0x000000, 0.35) : moss && rand() < 0.16 ? moss : tone) });
  }
}

export function brazier(b, [x, z], { stone, iron }) {
  const dark = mix(stone, 0x000000, 0.3);
  b.add(shapes.lathe([[0, 0], [0.34, 0], [0.35, 0.12], [0.25, 0.2], [0.17, 0.34], [0.15, 0.72], [0.21, 0.86], [0.27, 0.92], [0.27, 1], [0, 1]], 8), stone, { p: [x, 0, z], flat: true, paint: (px, py) => (py < 0.15 || (py > 0.3 && py < 0.8) ? stone : dark) });
  b.add(shapes.lathe([[0, 1], [0.13, 1], [0.27, 1.1], [0.35, 1.26], [0.37, 1.34], [0.31, 1.34], [0.24, 1.22], [0, 1.18]], 14), iron, { p: [x, 0, z] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    b.limb([x + Math.cos(a) * 0.33, 1.28, z + Math.sin(a) * 0.33], [x + Math.cos(a) * 0.39, 1.5, z + Math.sin(a) * 0.39], 0.028, iron, { capsule: false, radiusEnd: 0.008, seg: 5 });
  }
}

export function flameGeometry(b, { outer, inner }) {
  const tongue = (height, wide, hex, tipHex, x, z, lean) => {
    const geometry = shapes.lathe([[0, 0], [wide * 0.7, height * 0.06], [wide, height * 0.24], [wide * 0.78, height * 0.48], [wide * 0.34, height * 0.76], [0, height]], 8);
    b.add(geometry, hex, { p: [x, 0, z], r: [0, x * 9, lean], paint: (px, py) => mix(hex, tipHex, py / height) });
  };
  tongue(0.62, 0.17, inner, outer, 0, 0, 0.05);
  tongue(0.4, 0.11, inner, outer, 0.13, 0.05, -0.22);
  tongue(0.36, 0.1, inner, outer, -0.13, 0.04, 0.25);
  tongue(0.34, 0.09, inner, outer, 0.01, 0.13, 0);
}

const GREENS = [0x1f4a2a, 0x3f7f36, 0x9ccc58];
const BARK = [0x4a3526, 0x7a5a3e];
const bark = (px, py, pz) => mix(BARK[0], BARK[1], 0.5 + 0.5 * Math.sin(px * 19 + py * 7 + pz * 15));

function mossy({ hill, body, glow, rand }) {
  const base = hill.top(-2.3, -1.5);
  const [bx, by, bz] = base;
  vine(body, [[bx, by - 0.5, bz], [bx - 0.12, by + 0.5, bz + 0.05], [bx + 0.25, by + 1.1, bz + 0.1], [bx + 0.05, by + 1.8, bz - 0.05]], 0.42, 0.2, bark, { seg: 9, knots: 0.06 });
  vine(body, [[bx + 0.18, by + 1, bz + 0.1], [bx + 0.8, by + 1.5, bz + 0.3], [bx + 1.5, by + 1.75, bz + 0.25]], 0.17, 0.07, bark);
  vine(body, [[bx - 0.02, by + 0.8, bz], [bx - 0.7, by + 1.35, bz + 0.2], [bx - 1.15, by + 1.6, bz + 0.1]], 0.15, 0.06, bark);
  for (const [spot, size, count] of [[[bx + 0.05, by + 2.3, bz - 0.1], [1.25, 0.8, 1.1], 720], [[bx + 1.45, by + 1.95, bz + 0.2], [0.95, 0.6, 0.85], 430], [[bx - 1.15, by + 1.75, bz + 0.05], [0.85, 0.55, 0.8], 360]]) canopy(body, rand, spot, size, count, GREENS);
  const roots = [
    [[-2.05, 4.5], [-1.2, 4.62], [-0.2, 4.66], [0.9, 4.6], [1.8, 4.5], [2.2, 3.9], [2.3, 3]],
    [[-2.4, 4.1], [-2.3, 3.3], [-2.05, 2.5], [-2.35, 1.7], [-2.15, 0.9], [-2.4, 0.1]],
    [[-2.6, 4.1], [-3, 3.1], [-2.9, 2.2], [-3.4, 1.3], [-3.5, 0.3]],
    [[-2.1, 3.1], [-1.95, 2.6], [-2.0, 1.7], [-1.95, 1]],
  ];
  roots.forEach((spots, i) => vine(body, [[bx, by, bz + 0.2], ...drape(hill, spots, 0.05)], 0.2 - i * 0.02, 0.05, bark, { knots: 0.09 }));
  for (let i = 0; i < 13; i++) {
    const x = -2.1 + i * 0.35 + (rand() - 0.5) * 0.2;
    const [start] = drape(hill, [[x, Math.abs(x) < 2 ? 3.36 : 3.6 + rand() * 0.5]], 0.06);
    const long = 0.35 + rand() * (Math.abs(x) > 1.35 ? 1.5 : 0.55);
    const z = Math.max(start[2], 0.62);
    vine(body, [start, [x, start[1] - 0.2, z], [x + (rand() - 0.5) * 0.15, start[1] - long, z + 0.03]], 0.022, 0.012, 0x3d6b30, { seg: 4 });
    for (let k = 0; k < long * 11; k++) leaf(body, [x + (rand() - 0.5) * 0.08, start[1] - 0.12 - rand() * long, z + 0.03], [(rand() - 0.5) * 2, -0.9, 0.35], [0, 0.3, 1], 0.13 + rand() * 0.09, mix(GREENS[0], GREENS[2], 0.25 + rand() * 0.6), 0.34);
  }
  for (const [x, z, size] of [[-3.1, 1.05, 0.62], [-4.4, 0.95, 0.5], [3.35, 1.0, 0.68], [4.7, 0.6, 0.55], [2.35, 0.75, 0.36], [-5.1, 0.1, 0.5]]) fern(body, rand, [x, 0, z], size, GREENS);
  for (const [x, z, size, hex] of [[3.95, 1.2, 0.85, 0x6fe0c0], [4.35, 1.38, 0.5, 0x6fe0c0], [3.72, 1.5, 0.32, 0xffa8c8], [-3.75, 1.28, 0.6, 0xffa8c8], [-4.05, 1.42, 0.34, 0x8ac8ff], [-2.62, 1.0, 0.3, 0x8ac8ff]]) shroom(body, glow, rand, [x, 0, z], size, hex);
  for (const [x, y] of [[2.75, 1.5], [2.95, 1.75], [3.2, 1.45]]) {
    const { at } = hill.front(x, y);
    shroom(body, glow, rand, [at[0], at[1], at[2] + 0.06], 0.3, 0xffb878);
  }
}

function crystal({ hill, body, glow, rand }) {
  const [ice, violet] = [0x58c0f0, 0x8f8af0];
  const right = hill.top(2.3, -1.4);
  cluster(glow, rand, right, [0.5, 1, 0.22], 3.1, ice, 8);
  const left = hill.top(-3.3, -1.3);
  cluster(glow, rand, left, [-0.75, 1, 0.3], 1.9, violet, 6);
  cluster(glow, rand, [4.3, 0, 0.75], [0.35, 1, 0.5], 1.75, violet, 7);
  cluster(glow, rand, [-3.35, 0, 0.95], [-0.45, 1, 0.55], 1.25, ice, 6);
  cluster(glow, rand, [-5, 0, 0.1], [-0.6, 1, 0.3], 0.8, ice, 5);
  for (const [x, y, tall, hex] of [[2.55, 2.3, 0.75, ice], [-2.45, 2.75, 0.6, violet], [-2.9, 1.5, 0.45, ice], [2.35, 3.75, 0.55, ice]]) {
    const { at, normal } = hill.front(x, y);
    cluster(glow, rand, at, [normal[0], normal[1] + 0.35, normal[2]], tall, hex, 5);
  }
  for (let i = 0; i < 9; i++) {
    const x = -1.15 + i * 0.29 + (rand() - 0.5) * 0.1;
    const top = MOUTH.height - MOUTH.half + Math.sqrt(MOUTH.half ** 2 - x * x);
    shard(glow, [x, top + 0.03, 0.18], [0, -1, 0], 0.22 + rand() * 0.34, 0.05, 0xa8e4ff, { tip: 0.8, pale: 0.7, sides: 5 });
  }
}

function lotus(b, glow, rand, [x, y, z], size) {
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 8 - ring; i++) {
    const a = (i / (8 - ring)) * Math.PI * 2 + ring * 0.4;
    const rise = 0.35 + ring * 0.75;
    leaf(glow, [x + Math.cos(a) * 0.03, y + 0.02, z + Math.sin(a) * 0.03], [Math.cos(a), rise, Math.sin(a)], [-Math.cos(a) * rise, 1, -Math.sin(a) * rise], size * (1 - ring * 0.14), mix(0xff9ac0, 0xffe6ee, ring * 0.35 + rand() * 0.2), 0.36);
  }
  glow.add(shapes.sphere(size * 0.17, 8, 6), 0xffe08a, { p: [x, y + size * 0.16, z] });
}

function pad(b, [x, y, z], r, turn, hex) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  for (let i = 0; i <= 18; i++) {
    const a = 0.22 + (i / 18) * (Math.PI * 2 - 0.44);
    shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.015, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.015, bevelSegments: 1 }), hex, { p: [x, y, z], r: [-Math.PI / 2, 0, turn] });
}

export const POOL = { x: 3.55, z: 1.25, rx: 1.35, rz: 0.82 };

function moonlit({ hill, body, glow, rand }) {
  const crescent = new THREE.Shape();
  const [outer, inner, shift] = [1.42, 1.22, 0.52];
  const meet = Math.acos((outer ** 2 + shift ** 2 - inner ** 2) / (2 * outer * shift));
  for (let i = 0; i <= 40; i++) {
    const a = meet + (i / 40) * (Math.PI * 2 - meet * 2);
    crescent[i ? 'lineTo' : 'moveTo'](Math.cos(a) * outer, Math.sin(a) * outer);
  }
  const end = Math.atan2(-Math.sin(meet) * outer, Math.cos(meet) * outer - shift);
  for (let i = 1; i < 30; i++) {
    const a = end - (i / 30) * (Math.PI * 2 + end * 2);
    crescent.lineTo(shift + Math.cos(a) * inner, Math.sin(a) * inner);
  }
  const moon = new THREE.ExtrudeGeometry(crescent, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 3 });
  glow.add(moon, 0xe8f4d8, { p: [-0.55, 5.55, -1.5], r: [0, 0.1, 0.62], paint: (px, py, pz) => mix(0x9fd8c8, 0xfff8dc, 0.45 + pz * 1.6 + py * 0.16) });
  const ring = Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2;
    return [POOL.x + Math.cos(a) * (POOL.rx + 0.06), POOL.z + Math.sin(a) * (POOL.rz + 0.06)];
  });
  for (const [x, z] of ring) if (rand() < 0.86) body.add(shapes.ico(0.13 + rand() * 0.11, 1), mix(0x6b8a86, 0xb4c8bc, rand()), { p: [x + (rand() - 0.5) * 0.1, 0.03, z + (rand() - 0.5) * 0.1], s: [1.25, 0.75, 1], r: [0, rand() * 6, 0], flat: true });
  for (const [x, z, r, turn] of [[3.05, 1.35, 0.26, 0.5], [4.3, 1.3, 0.3, 2], [3.7, 1.72, 0.2, 4], [4.05, 0.95, 0.17, 1], [2.75, 1.05, 0.16, 3]]) pad(body, [x, 0.1, z], r, turn, mix(0x2f8a5a, 0x6fc07a, rand()));
  lotus(body, glow, rand, [3.1, 0.12, 1.32], 0.27);
  lotus(body, glow, rand, [4.28, 0.12, 1.28], 0.21);
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    const x = s > 0 ? 2.5 + rand() * 0.35 : -2.75 - rand() * 2.1;
    const z = s > 0 ? 1.8 + rand() * 0.35 : 0.85 + rand() * 0.5;
    const tall = 0.5 + rand() * 0.75;
    const lean = (rand() - 0.5) * 0.35;
    leaf(body, [x, 0, z], [lean, 1, (rand() - 0.5) * 0.3], [0.2, 0.3, 1], tall, mix(0x2a6a50, 0x8ac888, rand()), 0.06);
    if (rand() < 0.3) body.add(shapes.capsule(0.035, 0.14, 7), 0x7a5234, { p: [x + lean * tall, tall + 0.02, z] });
  }
  const weeds = [[-2.4, 3.9], [-2.0, 4.1], [-3.1, 3.2], [2.2, 4.1], [-3.5, 2.6]];
  for (const [x, y] of weeds) {
    const fall = 0.5 + rand() * 0.7;
    vine(body, drape(hill, [[x, y], [x + 0.06, y - fall * 0.5], [x - 0.04, y - fall]], 0.04), 0.035, 0.012, 0x2f7a5c, { seg: 4 });
    for (let k = 0; k < 9; k++) {
      const { at, normal } = hill.front(x + (rand() - 0.5) * 0.14, y - rand() * fall);
      leaf(body, at.map((value, n) => value + normal[n] * 0.05), [(rand() - 0.5) * 1.6, -1, 0.2], normal, 0.17 + rand() * 0.1, mix(0x256650, 0x7fd0a0, rand()), 0.4);
    }
  }
}

function infernal({ hill, body, glow, rand }) {
  const column = (x, z, top) => {
    const r = 0.37;
    const geometry = shapes.lathe([[0, -0.4], [r, -0.4], [r, top - 0.05], [r - 0.05, top], [0, top + 0.02]], 6);
    const tone = mix(0x3a2e30, 0x5e4a48, rand());
    body.add(geometry, tone, { p: [x, 0, z], r: [0, 0, (rand() - 0.5) * 0.03], flat: true, paint: (px, py) => (py > top - 0.03 ? mix(tone, 0xa08078, 0.45) : mix(0x6a2a1c, tone, (py + 0.1) / 0.8)) });
  };
  const step = 0.65;
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) for (let i = 0; i < 5; i++) {
    const x = 2.75 + i * step * 0.98 + (row % 2) * step * 0.5;
    const z = 0.55 - row * step * 0.86;
    if (x > 5.2 || (row === 0 && i === 0)) continue;
    const peak = s < 0 ? 3.9 : 2.9;
    const fall = peak - Math.abs(x - (s < 0 ? 3.3 : 3.7)) * 1.15 - (row ? 0 : 1.9) - (row === 1 ? 0.8 : 0);
    column(s * x, z, Math.max(0.18, fall + (rand() - 0.5) * 0.7));
  }
  const horn = (s, k, [x, z]) => {
    const at = hill.top(x, z);
    vine(body, [[at[0], at[1] - 0.35, at[2]], [at[0] + s * 0.55 * k, at[1] + 0.45 * k, at[2] + 0.1], [at[0] + s * 0.75 * k, at[1] + 1.25 * k, at[2] + 0.3], [at[0] + s * 0.3 * k, at[1] + 2.15 * k, at[2] + 0.55]], 0.36 * k, 0.015, (px, py) => mix(0x2c2022, 0xc8a890, ((py - at[1]) / (2.1 * k)) ** 1.4 + 0.1 * Math.sin(py * 22)), { seg: 9, knots: 0.05 });
  };
  horn(-1, 1.15, [-1.55, -1.1]);
  horn(1, 0.95, [1.6, -1.1]);
  const drip = (spots, r0, r1) => vine(glow, drape(hill, spots, 0.0), r0, r1, (px, py) => mix(0xffc44a, 0xff4a14, 0.3 + 0.5 * Math.sin(py * 5 + px * 3)), { knots: 0.22 });
  drip([[2.1, 3.4], [2.25, 2.7], [2.15, 2], [2.4, 1.2], [2.35, 0.3]], 0.11, 0.07);
  drip([[-2.2, 2.8], [-2.3, 2.1], [-2.15, 1.4]], 0.08, 0.04);
  const pool = (x, z, r) => {
    glow.add(new THREE.CircleGeometry(r, 18), 0xff7a28, { p: [x, 0.05, z], r: [-Math.PI / 2, 0, 0], s: [1.35, 1, 1], paint: (px, py) => mix(0xffd060, 0xff4a10, Math.hypot(px, py) / r) });
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2;
      body.add(shapes.ico(0.12 + rand() * 0.1, 0), 0x3c2e30, { p: [x + Math.cos(a) * r * 1.4, 0.03, z + Math.sin(a) * r * 1.05], r: [rand() * 3, rand() * 3, 0], flat: true });
    }
  };
  pool(2.75, 1.0, 0.42);
  pool(-4.1, 1.25, 0.36);
}

function voidborn({ hill, body, rand, glow }) {
  const dark = { pale: 0.28, tip: 0.38, sides: 5 };
  const spike = (x, y, z, dir, tall, wide) => shard(body, [x, y, z], dir, tall, wide, 0x4c5668, { ...dark, twist: rand() * 6 });
  const [a, c, d] = [hill.top(-2.7, -1.5), hill.top(2.7, -1.6), hill.top(0.2, -2)];
  spike(a[0], a[1] - 0.5, a[2], [-0.35, 1, 0.1], 3, 0.42);
  spike(a[0] - 0.7, a[1] - 0.9, a[2] + 0.3, [-0.7, 1, 0.2], 2, 0.3);
  spike(c[0], c[1] - 0.5, c[2], [0.45, 1, 0.1], 2.3, 0.38);
  spike(c[0] + 0.8, c[1] - 1, c[2] + 0.2, [0.8, 1, 0.25], 1.7, 0.27);
  spike(d[0], d[1] - 0.5, d[2], [-0.08, 1, 0], 2.5, 0.46);
  for (const [x, z, tall, lean] of [[-3.5, 0.9, 1.3, -0.4], [-4.1, 0.6, 0.9, -0.7], [3.6, 0.95, 1.1, 0.4], [4.4, 0.5, 1.5, 0.55], [3.2, 1.2, 0.5, 0.2]]) spike(x, -0.3, z, [lean, 1, 0.3], tall, tall * 0.17);
  for (const [x, y, tall] of [[2.4, 2.5, 0.6], [-2.5, 1.6, 0.5], [-1.9, 3.7, 0.5], [3.3, 1.3, 0.45]]) {
    const { at, normal } = hill.front(x, y);
    cluster(glow, rand, at, [normal[0], normal[1] + 0.3, normal[2]], tall, 0xb060f0, 5);
  }
}

export const DRESS = { mossy, crystal, moonlit, infernal, voidborn };

export function floatingShards(b, rand) {
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.06 + (i / 8) * 0.88) + (rand() - 0.5) * 0.12;
    const r = 3.15 + rand() * 0.75;
    const at = [Math.cos(a) * r * 1.05, 2.4 + Math.sin(a) * r * 1.02, 0.35 + rand() * 0.7];
    const tall = 0.28 + rand() * 0.42;
    shard(b, at, [Math.cos(a) + (rand() - 0.5), Math.sin(a) + 0.4, rand() - 0.5], tall, tall * 0.26, i % 3 ? 0x69748a : 0xa880ff, { tip: 0.45, pale: 0.35, sides: 5, twist: rand() * 6 });
  }
}

export function fallTexture() {
  const map = paintedTexture(64, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const edge = Math.sin(((x + 0.5) / w) * Math.PI) ** 0.6;
      ctx.fillStyle = `rgba(190,245,238,${edge * (0.42 + 0.16 * Math.sin(x * 0.9) + 0.1 * Math.sin(x * 2.3))})`;
      ctx.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 60; i++) {
      const x = 6 + ((i * 37) % 50);
      const y = (i * 83) % 256;
      const long = 30 + ((i * 29) % 70);
      for (const shift of [0, -h]) {
        const fade = ctx.createLinearGradient(0, y + shift, 0, y + shift + long);
        fade.addColorStop(0, 'rgba(255,255,255,0)');
        fade.addColorStop(0.5, `rgba(255,255,255,${0.2 + ((i * 13) % 40) / 100})`);
        fade.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = fade;
        ctx.fillRect(x, y + shift, 2 + (i % 5), long);
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

export function fallGeometry(hill) {
  const spots = [[2.75, 3.4], [2.95, 2.9], [3.05, 2.4], [3.1, 1.9], [3.15, 1.4], [3.2, 0.9], [3.25, 0.4], [3.25, 0.06]];
  let ahead = -9;
  const line = spots.map(([x, y]) => {
    const { at } = hill.front(x, y);
    ahead = Math.max(ahead, at[2] + 0.07);
    return [x, y, ahead];
  });
  const curve = new THREE.CatmullRomCurve3(line.map(V));
  const [steps, across] = [30, 4];
  const [position, uv, index] = [[], [], []];
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPoint(i / steps);
    const half = 0.24 + 0.16 * (i / steps) + 0.03 * Math.sin(i * 0.9);
    for (let k = 0; k <= across; k++) {
      const u = (k / across) * 2 - 1;
      position.push(p.x + u * half, p.y, p.z + 0.07 * (1 - u * u));
      uv.push(k / across, 1 - i / steps);
      if (i < steps && k < across) {
        const n = i * (across + 1) + k;
        index.push(n, n + across + 1, n + 1, n + 1, n + across + 1, n + across + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
