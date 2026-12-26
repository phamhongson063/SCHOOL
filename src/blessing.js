import * as THREE from 'three';
import { pooledLight } from './lightPool.js';
import { napWhenHidden } from './canvasRestore.js';
import { Batch, freeze, paintedTexture, shapes, toonMaterial, SERIF, GLYPHS } from './toon.js';
import { makeRandom } from './random.js';
import { clockText, dayOf, minuteOfDay } from './clock.js';
import { BLESSING } from './config.js';
import { PLAZA } from './school.js';
import { plazaFloor, PLAZA_ZONE } from './quarter.js';
import { idleKeeper, keeperNPC, showKeeper } from './village.js';
import { createAttention } from './attention.js';
import { blessingSlots } from './economy.js';
import { sessionKey } from './blessingRules.js';
import { blessingOnDuty } from './keeperShift.js';
import { arcSlots, claimHold, createSlotClaims, inSector, lineSlots } from './blessingSpots.js';
import { LACQUER, STONE, STONE_DARK, TIMBER_DARK } from './palette.js';
import { setRich } from './goldArt.js';

const STONE_LIGHT = 0xcfc6b2;
const BRONZE = 0x6e8577;
const BRONZE_DARK = 0x55695c;
const GILT = 0xc9a24a;
const SOIL = 0x5c3920;
const LEAVES = [0x4f9e40, 0x3a7d36, 0x5fae48];
const PETALS = [0xe8475f, 0xf28ab2, 0xf5d36a, 0xfaf3e6, 0xb07ad9, 0xf08a3c];
const PEDESTAL_TOP = 1.27;
const HEAD_Y = PEDESTAL_TOP + 2.62;
const RING_BED = { inner: 3, outer: 4 };
const CORNER_BEDS = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * 8, z: sz * 5, hx: 3, hz: 1.8 })));
const EDGE_BEDS = [
  { x: -7.5, z: 8.4, hx: 5.2, hz: 0.45 },
  { x: 8.5, z: 8.4, hx: 5.2, hz: 0.45 },
];
const FADE = 3;
const VIEW_DISTANCE = 120;
const CROWN = { count: 8, radius: 1.25, height: HEAD_Y + 1.15, size: 0.62, spin: 0.35, bob: 0.12 };
const SKY = { count: 6, radius: 2.6, height: HEAD_Y + 2.3, size: 0.9, spin: -0.18, bob: 0.25 };
const BURST = { y: PEDESTAL_TOP + 1.7, size: 13, glow: 6.5, spin: 0.035 };
const GROUND_RING = 6.5;
const SPARKS = 60;
const SPARK_REACH = 7.5;
const FLOOR_RAYS = { x: 13.5, z: 9.5 };
const AURA_GOLD = 0xffd36e;
const AURA_CYCLE = 0.08;
const BURST_AHEAD = 1.1;
const LAMP = { y: HEAD_Y + 0.6, ahead: -2.6, distance: 16, idle: 14, blessed: 24 };
const BODY_GLOW = { idle: 0.16, blessed: 0.3 };
const OFFICIAL = { x: PLAZA.x - 8, z: PLAZA.z0 + 1.1, facing: Math.PI, model: 'scholar-ink', rows: [{ reach: 2.1, offsets: [-0.9, 0, 0.9] }, { reach: 3.3, offsets: [-1.2, 0, 1.2] }] };
const DESK = { ahead: 0.5, width: 1.3, depth: 0.5, height: 0.76 };
const DESK_AT = { x: OFFICIAL.x + Math.sin(OFFICIAL.facing) * DESK.ahead, z: OFFICIAL.z + Math.cos(OFFICIAL.facing) * DESK.ahead };
const PAPER = 0xf1e6c8;
const INK = 0x2a2522;
const OFFICIAL_LOOK = { shirt: 0x7a1f1a, pants: 0x2a2320, skin: 0xd9a479, style: 'khan', khan: 0x1f1e26, hairColor: 0x4a4440, beardColor: 0xdedad2, iris: 0x3a2214 };
const OFFICIAL_DISTANCE = 60;
const ALTAR = {
  ahead: RING_BED.outer + 0.8,
  facing: Math.PI,
  rows: [
    { radius: RING_BED.outer + 0.8, angles: [-0.46, -0.23, 0, 0.23, 0.46] },
    { radius: RING_BED.outer + 2, angles: [-0.4, -0.2, 0, 0.2, 0.4] },
  ],
  zone: { radius: RING_BED.outer + 3.2, spread: 0.75 },
};
const STAY_TRIES = 16;
const OFFICIAL_LINES = ['Ngươi muốn nhận chúc phúc à?', 'Lại đây ta xem nào.', 'Chăm học thì thần linh phù hộ.'];
const LIGHT = 'rgba(255,255,255,1)';

function officialDesk(b) {
  const { width: w, depth: d, height: h } = DESK;
  b.add(shapes.rounded(w, 0.07, d, 0.03), LACQUER, { p: [0, h - 0.035, 0] });
  b.add(shapes.box(w + 0.02, 0.025, 0.025), GILT, { p: [0, h - 0.06, d / 2] });
  b.add(shapes.box(w - 0.12, 0.16, 0.03), LACQUER, { p: [0, h - 0.16, d / 2 - 0.04] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(shapes.box(0.07, h - 0.07, 0.07), TIMBER_DARK, { p: [sx * (w / 2 - 0.08), (h - 0.07) / 2, sz * (d / 2 - 0.07)] });
  b.add(shapes.cylinder(0.045, 0.045, 0.5, 10), PAPER, { p: [-0.25, h + 0.045, 0.05], r: [0, 0, Math.PI / 2] });
  for (const sx of [-1, 1]) b.add(shapes.cylinder(0.02, 0.02, 0.08, 8), TIMBER_DARK, { p: [-0.25 + sx * 0.29, h + 0.045, 0.05], r: [0, 0, Math.PI / 2] });
  b.add(shapes.rounded(0.18, 0.04, 0.12, 0.015), INK, { p: [0.28, h + 0.02, 0.08] });
  b.add(shapes.cylinder(0.05, 0.045, 0.16, 10), BRONZE_DARK, { p: [0.48, h + 0.08, -0.1] });
  for (const lean of [-0.12, 0.1]) b.add(shapes.cylinder(0.008, 0.008, 0.24, 6), TIMBER_DARK, { p: [0.48 + lean * 0.15, h + 0.2, -0.1], r: [0, 0, lean] });
}

function lotusPedestal(b) {
  b.add(shapes.box(4.2, 0.3, 4.2), STONE_DARK, { p: [0, 0.15, 0] });
  b.add(shapes.cylinder(1.9, 2, 0.35, 8), STONE, { p: [0, 0.475, 0], r: [0, Math.PI / 8, 0] });
  b.add(shapes.cylinder(1.05, 1.25, 0.5, 16), STONE_LIGHT, { p: [0, 0.9, 0] });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.add(shapes.sphere(0.32, 8, 6), STONE_LIGHT, { p: [Math.cos(a) * 1.08, 1.12, Math.sin(a) * 1.08], s: [0.7, 0.45, 1], r: [0, -a, 0] });
  }
  b.add(shapes.cylinder(1.1, 1, 0.12, 16), STONE, { p: [0, PEDESTAL_TOP - 0.06, 0] });
}

function scholarDeity(b) {
  const y = PEDESTAL_TOP;
  b.add(shapes.cylinder(0.42, 0.8, 1.5, 16), BRONZE, { p: [0, y + 0.75, 0] });
  b.add(shapes.cylinder(0.82, 0.82, 0.08, 16), GILT, { p: [0, y + 0.04, 0] });
  b.add(shapes.cylinder(0.36, 0.42, 0.75, 14), BRONZE, { p: [0, y + 1.875, 0] });
  b.add(shapes.cylinder(0.44, 0.44, 0.1, 16), GILT, { p: [0, y + 1.55, 0] });
  b.add(shapes.box(0.08, 0.7, 0.04), GILT, { p: [0, y + 1.9, -0.37] });
  b.add(shapes.sphere(0.42, 14, 8), BRONZE, { p: [0, y + 2.2, 0], s: [1.25, 0.55, 0.9] });
  for (const s of [-1, 1]) {
    b.limb([s * 0.48, y + 2.15, 0], [s * 0.2, y + 1.78, -0.38], 0.15, BRONZE_DARK, { capsule: false, seg: 10, radiusEnd: 0.22 });
    b.add(shapes.cone(0.26, 0.5, 10), BRONZE_DARK, { p: [s * 0.3, y + 1.5, -0.32], r: [0.25, 0, 0] });
    b.add(shapes.sphere(0.09, 8, 6), BRONZE, { p: [s * 0.13, y + 1.8, -0.44] });
  }
  b.add(shapes.cylinder(0.07, 0.07, 0.72, 10), STONE_LIGHT, { p: [0, y + 1.82, -0.48], r: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) b.add(shapes.cylinder(0.09, 0.09, 0.06, 10), GILT, { p: [s * 0.38, y + 1.82, -0.48], r: [0, 0, Math.PI / 2] });
  b.add(shapes.cylinder(0.12, 0.13, 0.18, 10), BRONZE, { p: [0, y + 2.4, 0] });
  b.add(shapes.sphere(0.27, 14, 10), BRONZE, { p: [0, y + 2.62, 0] });
  b.add(shapes.cone(0.13, 0.38, 8), BRONZE_DARK, { p: [0, y + 2.36, -0.17], r: [Math.PI, 0, 0] });
  b.add(shapes.cylinder(0.24, 0.27, 0.3, 14), BRONZE_DARK, { p: [0, y + 2.9, 0.02] });
  b.add(shapes.box(0.5, 0.22, 0.18), BRONZE_DARK, { p: [0, y + 2.98, 0.2] });
  b.add(shapes.box(0.36, 0.06, 0.06), GILT, { p: [0, y + 2.8, -0.24] });
  for (const s of [-1, 1]) b.add(shapes.box(0.5, 0.05, 0.16), BRONZE_DARK, { p: [s * 0.47, y + 2.95, 0.22], r: [0, 0, s * 0.12] });
  b.add(shapes.torus(0.5, 0.035, 28), GILT, { p: [0, HEAD_Y, 0.36] });
}

function sprinkle(b, rand, count, inside, spot) {
  for (let placed = 0, tries = 0; placed < count && tries < count * 6; tries++) {
    const p = spot(rand);
    if (!inside(p.x, p.z)) continue;
    placed++;
    b.add(shapes.ico(0.13 + rand() * 0.06, 0), LEAVES[Math.floor(rand() * LEAVES.length)], { p: [p.x, 0.2, p.z], s: [1, 0.7, 1], flat: true });
    b.add(shapes.sphere(0.08 + rand() * 0.05, 6, 4), PETALS[Math.floor(rand() * PETALS.length)], { p: [p.x + (rand() - 0.5) * 0.1, 0.32 + rand() * 0.08, p.z + (rand() - 0.5) * 0.1] });
  }
}

function ringBed(b, rand) {
  b.add(shapes.cylinder(RING_BED.outer, RING_BED.outer, 0.12, 40), SOIL, { p: [0, 0.06, 0] });
  for (const r of [RING_BED.inner, RING_BED.outer]) b.add(shapes.torus(r, 0.09, 48), STONE, { p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0] });
  sprinkle(
    b,
    rand,
    90,
    (x, z) => Math.hypot(x, z) > RING_BED.inner + 0.2 && Math.hypot(x, z) < RING_BED.outer - 0.2,
    (r) => {
      const a = r() * Math.PI * 2;
      const d = RING_BED.inner + r() * (RING_BED.outer - RING_BED.inner);
      return { x: Math.cos(a) * d, z: Math.sin(a) * d };
    },
  );
}

function boxBed(b, rand, { x, z, hx, hz }) {
  b.add(shapes.box(hx * 2, 0.12, hz * 2), SOIL, { p: [x, 0.06, z] });
  for (const s of [-1, 1]) {
    b.add(shapes.box(hx * 2 + 0.2, 0.2, 0.1), STONE, { p: [x, 0.1, z + s * (hz + 0.05)] });
    b.add(shapes.box(0.1, 0.2, hz * 2), STONE, { p: [x + s * (hx + 0.05), 0.1, z] });
  }
  sprinkle(
    b,
    rand,
    Math.round(hx * hz * 6),
    () => true,
    (r) => ({ x: x + (r() * 2 - 1) * (hx - 0.15), z: z + (r() * 2 - 1) * (hz - 0.15) }),
  );
}

function paintGroundRing(ctx, size) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  const wash = ctx.createRadialGradient(c, c, 0, c, c, c);
  wash.addColorStop(0, 'rgba(255,255,255,0.3)');
  wash.addColorStop(0.55, 'rgba(255,255,255,0.1)');
  wash.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = LIGHT;
  ctx.shadowColor = LIGHT;
  ctx.shadowBlur = size * 0.012;
  for (const [r, w] of [
    [0.92, 0.006],
    [0.84, 0.003],
    [0.62, 0.004],
  ]) {
    ctx.lineWidth = size * w;
    ctx.beginPath();
    ctx.arc(c, c, c * r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = LIGHT;
  ctx.font = `${size * 0.05}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    ctx.save();
    ctx.translate(c + Math.cos(a) * c * 0.73, c + Math.sin(a) * c * 0.73);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(GLYPHS[i % GLYPHS.length], 0, 0);
    ctx.restore();
  }
}

function paintBurst(ctx, size, rays, seed) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  const rand = makeRandom(seed);
  for (let i = 0; i < rays; i++) {
    const a = ((i + rand() * 0.6) / rays) * Math.PI * 2;
    const length = c * (0.45 + rand() * 0.55);
    const half = 0.006 + rand() * 0.012;
    const ray = ctx.createRadialGradient(c, c, c * 0.08, c, c, length);
    ray.addColorStop(0, 'rgba(255,255,255,0.32)');
    ray.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    ray.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a - half) * length, c + Math.sin(a - half) * length);
    ctx.lineTo(c + Math.cos(a + half) * length, c + Math.sin(a + half) * length);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function paintGlow(ctx, size) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, 'rgba(255,255,255,0.28)');
  glow.addColorStop(0.35, 'rgba(255,255,255,0.1)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
}

function paintHalo(ctx, size) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  const core = ctx.createRadialGradient(c, c, 0, c, c, c);
  core.addColorStop(0, 'rgba(255,255,255,0.5)');
  core.addColorStop(0.3, 'rgba(255,255,255,0.2)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  const rays = 16;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    const length = c * (i % 2 ? 0.7 : 0.98);
    const ray = ctx.createRadialGradient(c, c, 0, c, c, length);
    ray.addColorStop(0, 'rgba(255,255,255,0.3)');
    ray.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a - 0.05) * length, c + Math.sin(a - 0.05) * length);
    ctx.lineTo(c + Math.cos(a + 0.05) * length, c + Math.sin(a + 0.05) * length);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function paintGlyph(ctx, size, glyph) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, 'rgba(255,255,255,0.5)');
  glow.addColorStop(0.5, 'rgba(255,255,255,0.15)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = LIGHT;
  ctx.shadowColor = LIGHT;
  ctx.shadowBlur = size * 0.1;
  ctx.font = `700 ${size * 0.58}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, c, c * 1.04);
}

function paintSpark(ctx, size) {
  const c = size / 2;
  const dot = ctx.createRadialGradient(c, c, 0, c, c, c);
  dot.addColorStop(0, 'rgba(255,255,255,1)');
  dot.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  dot.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = dot;
  ctx.fillRect(0, 0, size, size);
}

const glowMaterial = (map, extra = {}) =>
  new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });

function glyphOrbit({ count, radius, height, size }, offset) {
  const orbit = new THREE.Group();
  const items = Array.from({ length: count }, (_, i) => {
    const glyph = GLYPHS[(i + offset) % GLYPHS.length];
    const map = paintedTexture(128, 128, (ctx, w) => paintGlyph(ctx, w, glyph));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const angle = (i / count) * Math.PI * 2;
    sprite.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    sprite.scale.setScalar(size);
    sprite.renderOrder = 4;
    orbit.add(sprite);
    return { sprite, phase: i * 1.3 + offset };
  });
  return { orbit, items };
}

function paintFloorRays(ctx, size) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  const wash = ctx.createRadialGradient(c, c, 0, c, c, c);
  wash.addColorStop(0, 'rgba(255,255,255,0.22)');
  wash.addColorStop(0.4, 'rgba(255,255,255,0.07)');
  wash.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  const rand = makeRandom(91);
  const rays = 30;
  for (let i = 0; i < rays; i++) {
    const a = ((i + rand() * 0.5) / rays) * Math.PI * 2;
    const half = 0.025 + rand() * 0.03;
    const ray = ctx.createRadialGradient(c, c, c * 0.15, c, c, c);
    ray.addColorStop(0, 'rgba(255,255,255,0.2)');
    ray.addColorStop(0.6, 'rgba(255,255,255,0.07)');
    ray.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a - half) * c, c + Math.sin(a - half) * c);
    ctx.lineTo(c + Math.cos(a + half) * c, c + Math.sin(a + half) * c);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function burstSprite(rays, seed) {
  const material = new THREE.SpriteMaterial({ map: paintedTexture(512, 512, (ctx, w) => paintBurst(ctx, w, rays, seed)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const sprite = new THREE.Sprite(material);
  sprite.position.y = BURST.y;
  sprite.scale.setScalar(BURST.size);
  sprite.renderOrder = 3;
  return sprite;
}

const lerp = (a, b, k) => a + (b - a) * k;

const ZONE = { border: 1.6, wall: 1.7, motes: 90, rise: 0.55, px: 24, blank: 0.3 };
const ROUND_SEGMENTS = 64;

function frameGeometry(width, depth, inset) {
  const x0 = -width / 2;
  const x1 = width / 2;
  const y0 = -depth / 2;
  const y1 = depth / 2;
  const strips = [
    [x0, y0, x1, y0 + inset],
    [x0, y1 - inset, x1, y1],
    [x0, y0 + inset, x0 + inset, y1 - inset],
    [x1 - inset, y0 + inset, x1, y1 - inset],
  ];
  const positions = [];
  const uvs = [];
  const normals = [];
  const index = [];
  strips.forEach(([a, b, c, d], i) => {
    for (const [x, y] of [[a, b], [c, b], [c, d], [a, d]]) {
      positions.push(x, y, 0);
      uvs.push((x - x0) / width, (y - y0) / depth);
      normals.push(0, 0, 1);
    }
    const k = i * 4;
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

function paintZoneFloor(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const band = ZONE.border * ZONE.px;
  for (let i = 0; i < band; i += 2) {
    const k = 1 - i / band;
    ctx.strokeStyle = `rgba(255,255,255,${(0.75 * k * k).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(i + 1, i + 1, w - 2 * i - 2, h - 2 * i - 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.strokeRect(band * 0.35, band * 0.35, w - band * 0.7, h - band * 0.7);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const step = ZONE.px * 2.2;
  const inset = band * 0.35;
  const diamond = (x, y, r) => {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
  };
  for (let x = inset + step; x < w - inset - step / 2; x += step) {
    diamond(x, inset, 5);
    diamond(x, h - inset, 5);
  }
  for (let y = inset + step; y < h - inset - step / 2; y += step) {
    diamond(inset, y, 5);
    diamond(w - inset, y, 5);
  }
  for (const [x, y] of [[inset, inset], [w - inset, inset], [inset, h - inset], [w - inset, h - inset]]) diamond(x, y, 12);
}

function paintZoneWall(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const rand = makeRandom(911);
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const width = 2 + rand() * 6;
    const top = h * (0.15 + rand() * 0.5);
    const g = ctx.createLinearGradient(0, h, 0, top);
    g.addColorStop(0, `rgba(255,255,255,${(0.35 + rand() * 0.4).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, width, h - top);
  }
  const base = ctx.createLinearGradient(0, h, 0, 0);
  base.addColorStop(0, 'rgba(255,255,255,0.55)');
  base.addColorStop(0.35, 'rgba(255,255,255,0.12)');
  base.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
}

const zoneMoteVertex = /* glsl */ `
  attribute float alpha;
  attribute float size;
  uniform float scale;
  varying float vAlpha;
  void main() {
    vAlpha = alpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * scale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const zoneMoteFragment = /* glsl */ `
  uniform vec3 color;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, d);
    a = a * a * vAlpha;
    gl_FragColor = vec4(color * a, a);
  }
`;

function createZoneGlow() {
  const { x0, x1, z0, z1, y } = PLAZA_ZONE;
  const width = x1 - x0;
  const depth = z1 - z0;
  const group = new THREE.Group();
  group.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  group.visible = false;

  const floorMaterial = glowMaterial(paintedTexture(Math.round(width * ZONE.px), Math.round(depth * ZONE.px), paintZoneFloor), { opacity: 0, color: AURA_GOLD });
  const floor = new THREE.Mesh(frameGeometry(width, depth, ZONE.border + ZONE.blank), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.06;
  floor.renderOrder = 2;
  floor.raycast = () => {};
  group.add(floor);

  const walls = [];
  for (const [length, x, z, turn] of [
    [width, 0, -depth / 2, 0],
    [width, 0, depth / 2, Math.PI],
    [depth, -width / 2, 0, Math.PI / 2],
    [depth, width / 2, 0, -Math.PI / 2],
  ]) {
    const map = paintedTexture(256, 128, paintZoneWall);
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.set(length / 6, 1);
    const material = glowMaterial(map, { opacity: 0, color: AURA_GOLD, side: THREE.DoubleSide, forceSinglePass: true });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(length, ZONE.wall), material);
    wall.position.set(x, ZONE.wall / 2, z);
    wall.rotation.y = turn;
    wall.renderOrder = 3;
    wall.raycast = () => {};
    walls.push(wall);
    group.add(wall);
  }

  const perimeter = 2 * (width + depth);
  const positions = new Float32Array(ZONE.motes * 3);
  const alphas = new Float32Array(ZONE.motes);
  const sizes = new Float32Array(ZONE.motes);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  const uniforms = { color: { value: new THREE.Color(AURA_GOLD) }, scale: { value: 1 } };
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({ uniforms, vertexShader: zoneMoteVertex, fragmentShader: zoneMoteFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.raycast = () => {};
  const buffer = new THREE.Vector2();
  points.onBeforeRender = (renderer, _scene, camera) => {
    renderer.getDrawingBufferSize(buffer);
    uniforms.scale.value = buffer.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  };
  group.add(points);

  const pointOnEdge = (t) => {
    let d = (((t % 1) + 1) % 1) * perimeter;
    if (d < width) return [-width / 2 + d, -depth / 2];
    d -= width;
    if (d < depth) return [width / 2, -depth / 2 + d];
    d -= depth;
    if (d < width) return [width / 2 - d, depth / 2];
    d -= width;
    return [-width / 2, depth / 2 - d];
  };
  const motes = Array.from({ length: ZONE.motes }, (_, i) => ({ t: i / ZONE.motes, age: Math.random(), life: 2 + Math.random() * 2, size: 0.12 + Math.random() * 0.12 }));

  let clock = 0;
  return {
    group,
    update(dt, visible, k) {
      group.visible = visible && k > 0.01;
      if (!group.visible) return;
      clock += dt;
      const pulse = 0.8 + 0.2 * Math.sin(clock * 1.6);
      floorMaterial.opacity = 0.55 * k * pulse;
      for (const wall of walls) {
        wall.material.opacity = 0.35 * k * (0.85 + 0.15 * Math.sin(clock * 2.1));
        wall.material.map.offset.x = (wall.material.map.offset.x + dt * 0.04) % 1;
      }
      motes.forEach((mote, i) => {
        mote.age += dt / mote.life;
        if (mote.age >= 1) {
          mote.age -= 1;
          mote.t = Math.random();
        }
        const [mx, mz] = pointOnEdge(mote.t);
        positions[i * 3] = mx;
        positions[i * 3 + 1] = 0.1 + mote.age * ZONE.wall * 1.2;
        positions[i * 3 + 2] = mz;
        alphas[i] = Math.sin(Math.PI * mote.age) * k;
        sizes[i] = mote.size * (1 - 0.4 * mote.age);
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.alpha.needsUpdate = true;
      geometry.attributes.size.needsUpdate = true;
    },
  };
}

function createAura(statueMaterial) {
  const group = new THREE.Group();
  const gold = new THREE.Color(AURA_GOLD);
  const hue = new THREE.Color();
  const tint = (color, k, shift) => color.copy(gold).lerp(hue.setHSL((((shift % 1) + 1) % 1), 0.9, 0.62), k);

  const ringMaterial = glowMaterial(paintedTexture(1024, 1024, (ctx, w) => paintGroundRing(ctx, w)));
  const ring = new THREE.Mesh(new THREE.CircleGeometry(GROUND_RING, ROUND_SEGMENTS), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  ring.renderOrder = 2;
  const ringSpin = new THREE.Group();
  ringSpin.add(ring);

  const floorMap = paintedTexture(1024, 1024, (ctx, w) => paintFloorRays(ctx, w));
  floorMap.center.set(0.5, 0.5);
  const floorMaterial = glowMaterial(floorMap);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, ROUND_SEGMENTS).scale(FLOOR_RAYS.x, FLOOR_RAYS.z, 1), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.07;
  floor.renderOrder = 2;

  const glowSpriteMaterial = new THREE.SpriteMaterial({ map: paintedTexture(256, 256, (ctx, w) => paintGlow(ctx, w)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = new THREE.Sprite(glowSpriteMaterial);
  glow.position.y = BURST.y;
  glow.scale.setScalar(BURST.glow);
  glow.renderOrder = 3;
  const bursts = [burstSprite(40, 17), burstSprite(28, 53)];
  bursts[1].scale.setScalar(BURST.size * 0.8);

  const haloMaterial = new THREE.SpriteMaterial({ map: paintedTexture(256, 256, (ctx, w) => paintHalo(ctx, w)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMaterial);
  halo.position.set(0, HEAD_Y, 0.4);
  halo.scale.setScalar(2.2);
  halo.renderOrder = 4;

  const disc = new THREE.CircleGeometry(0.5, ROUND_SEGMENTS);
  for (const sprite of [glow, ...bursts, halo]) sprite.geometry = disc;

  const crown = glyphOrbit(CROWN, 0);
  const sky = glyphOrbit(SKY, CROWN.count);

  const launch = (spark, distance) => {
    const heading = Math.random() * Math.PI * 2;
    const rise = -0.15 + Math.random() * 1.3;
    spark.dx = Math.cos(rise) * Math.cos(heading);
    spark.dy = Math.sin(rise);
    spark.dz = Math.cos(rise) * Math.sin(heading);
    spark.d = distance;
    spark.v = 0.6 + Math.random() * 0.8;
    spark.hue = Math.random();
    return spark;
  };
  const sparkData = Array.from({ length: SPARKS }, () => launch({}, Math.random() * SPARK_REACH));
  const sparkPositions = new Float32Array(SPARKS * 3);
  const sparkColors = new Float32Array(SPARKS * 3);
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeometry.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  const sparkMaterial = new THREE.PointsMaterial({
    map: paintedTexture(64, 64, (ctx, w) => paintSpark(ctx, w)),
    size: 0.22,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sparkGeometry, sparkMaterial);
  sparks.frustumCulled = false;
  sparks.renderOrder = 4;

  group.add(floor, ringSpin, glow, ...bursts, halo, crown.orbit, sky.orbit, sparks);
  group.visible = false;
  const nap = napWhenHidden(group);
  const lamp = pooledLight(AURA_GOLD, 0, LAMP.distance, 2);
  lamp.position.set(0, LAMP.y, LAMP.ahead);
  let clock = 0;
  const color = new THREE.Color();

  return {
    group,
    lamp,
    update(dt, visible, k, { toward, night }) {
      const on = Math.max(k, night);
      group.visible = visible && on > 0.01;
      nap(group.visible, dt);
      if (!group.visible) {
        lamp.intensity = 0;
        statueMaterial.emissiveIntensity = 0;
        return;
      }
      clock += dt;
      const cycle = clock * AURA_CYCLE;
      const pulse = 0.85 + 0.15 * Math.sin(clock * 1.4);
      const level = (idle, blessed) => lerp(idle, blessed, k) * on;
      const dark = 0.35 + 0.65 * night;
      tint(lamp.color, k, cycle);
      lamp.intensity = level(LAMP.idle, LAMP.blessed) * dark * pulse;
      tint(statueMaterial.emissive, k, cycle + 0.1);
      statueMaterial.emissiveIntensity = level(BODY_GLOW.idle, BODY_GLOW.blessed) * dark * pulse;
      for (const sprite of [glow, ...bursts]) sprite.position.set(toward.x * BURST_AHEAD, BURST.y, toward.z * BURST_AHEAD);
      ringSpin.rotation.y += dt * 0.08;
      floorMap.rotation += dt * 0.03;
      ringMaterial.opacity = level(0.45, 0.8) * pulse;
      tint(ringMaterial.color, k, cycle + 0.5);
      floorMaterial.opacity = level(0.75, 1) * (0.85 + 0.15 * Math.sin(clock * 0.7));
      tint(floorMaterial.color, k, cycle + 0.25);
      glowSpriteMaterial.opacity = level(0.85, 1) * pulse;
      tint(glowSpriteMaterial.color, k, cycle);
      bursts[0].material.rotation += dt * BURST.spin;
      bursts[1].material.rotation -= dt * BURST.spin * 1.4;
      bursts.forEach((burst, i) => {
        burst.material.opacity = level(0.7, 1) * (0.75 + 0.25 * Math.sin(clock * 0.8 + i * 2));
        tint(burst.material.color, k, cycle + i * 0.33);
      });
      haloMaterial.opacity = level(0.85, 1) * pulse;
      haloMaterial.rotation += dt * 0.15;
      tint(haloMaterial.color, k, cycle + 0.66);
      for (const [orbit, spec, items] of [
        [crown.orbit, CROWN, crown.items],
        [sky.orbit, SKY, sky.items],
      ]) {
        orbit.visible = k > 0.01;
        orbit.rotation.y += dt * spec.spin;
        if (!orbit.visible) continue;
        items.forEach(({ sprite, phase }, i) => {
          sprite.position.y = spec.height + Math.sin(clock * 1.2 + phase) * spec.bob;
          sprite.material.opacity = k * (0.45 + 0.2 * Math.sin(clock * 2 + phase));
          tint(sprite.material.color, k, cycle + i / items.length);
        });
      }
      const sparkLevel = level(0.55, 1);
      sparkData.forEach((spark, i) => {
        spark.d += dt * spark.v;
        if (spark.d > SPARK_REACH) launch(spark, 0.4);
        const fade = Math.sin((spark.d / SPARK_REACH) * Math.PI) * sparkLevel;
        sparkPositions[i * 3] = spark.dx * spark.d;
        sparkPositions[i * 3 + 1] = BURST.y + spark.dy * spark.d;
        sparkPositions[i * 3 + 2] = spark.dz * spark.d;
        tint(color, k, cycle + spark.hue);
        sparkColors[i * 3] = color.r * fade;
        sparkColors[i * 3 + 1] = color.g * fade;
        sparkColors[i * 3 + 2] = color.b * fade;
      });
      sparkGeometry.attributes.position.needsUpdate = true;
      sparkGeometry.attributes.color.needsUpdate = true;
    },
  };
}

const windowIndexAt = (minutes) => {
  const m = minuteOfDay(minutes);
  return blessingSlots(dayOf(minutes)).find(({ start, end }) => m >= start && m < end)?.index ?? -1;
};

function strengthAt(minutes) {
  const index = windowIndexAt(minutes);
  if (index < 0) return 0;
  const m = minuteOfDay(minutes);
  const [start, end] = BLESSING.windows[index];
  return Math.min(1, (m - start) / FADE, (end - m) / FADE);
}

function minutesLeftAt(minutes) {
  const index = windowIndexAt(minutes);
  return index < 0 ? 0 : BLESSING.windows[index][1] - minuteOfDay(minutes);
}

function sessionAt(minutes) {
  const index = windowIndexAt(minutes);
  return index < 0 ? null : sessionKey(dayOf(minutes), BLESSING.windows[index][0]);
}

function upcomingWindow(minutes, lead) {
  const m = minuteOfDay(minutes);
  const slot = blessingSlots(dayOf(minutes)).find(({ start }) => m >= start - lead && m < start);
  if (!slot) return null;
  return { key: sessionKey(dayOf(minutes), slot.start), hours: `${clockText(slot.start)}–${clockText(slot.end)}` };
}

function nextWindowText(minutes) {
  const m = minuteOfDay(minutes);
  const day = dayOf(minutes);
  const slot = blessingSlots(day).find(({ start }) => start > m) ?? blessingSlots(day + 1)[0];
  if (!slot) return `${clockText(BLESSING.windows[0][0])}–${clockText(BLESSING.windows[0][1])}`;
  return `${clockText(slot.start)}–${clockText(slot.end)}`;
}

const inBed = (x, z) => [...CORNER_BEDS, ...EDGE_BEDS].some((bed) => Math.abs(x - bed.x) < bed.hx + 0.5 && Math.abs(z - bed.z) < bed.hz + 0.5);

function createOfficial(scene) {
  const npc = keeperNPC(OFFICIAL_LOOK, OFFICIAL.model);
  const at = new THREE.Vector3(OFFICIAL.x, PLAZA.rise, OFFICIAL.z);
  npc.walker.group.position.copy(at);
  npc.walker.group.rotation.y = OFFICIAL.facing;
  scene.add(npc.walker.group);
  const deskBatch = new Batch();
  officialDesk(deskBatch);
  const desk = deskBatch.mesh();
  desk.position.set(DESK_AT.x, PLAZA.rise, DESK_AT.z);
  desk.rotation.y = OFFICIAL.facing;
  scene.add(desk);
  freeze(desk);
  const attention = createAttention(npc.walker.group);
  const rows = lineSlots(at, OFFICIAL.facing, OFFICIAL.rows);
  const front = rows[0][Math.floor(rows[0].length / 2)];
  let present = true;
  return {
    ...npc,
    at,
    stand: new THREE.Vector3(front.x, PLAZA.rise, front.z),
    rows,
    attend: attention.attend,
    release: attention.release,
    desk,
    get present() {
      return present;
    },
    owns(object) {
      for (let node = object; node; node = node.parent) if (node === npc.walker.group || node === desk) return true;
      return false;
    },
    update(t, camera, onDuty) {
      present = onDuty;
      attention.update(t);
      const near = onDuty && camera.position.distanceTo(at) < OFFICIAL_DISTANCE;
      showKeeper(npc, near);
      if (!near) return;
      idleKeeper(npc, t);
    },
  };
}

export function createBlessing(scene) {
  const rand = makeRandom(9091);
  const b = new Batch();
  lotusPedestal(b);
  scholarDeity(b);
  const ringFlowers = new Batch();
  ringBed(ringFlowers, rand);
  const flowers = new Batch();
  for (const bed of [...CORNER_BEDS, ...EDGE_BEDS]) boxBed(flowers, rand, bed);

  const statue = new THREE.Group();
  statue.position.set(PLAZA.x, PLAZA.rise, PLAZA.z);
  const statueMaterial = toonMaterial({ vertexColors: true, muted: true, emissive: AURA_GOLD, emissiveIntensity: 0 });
  const body = b.mesh(statueMaterial);
  const ring = ringFlowers.mesh();
  statue.add(flowers.mesh(), ring, body);
  const statueAt = { x: PLAZA.x, z: PLAZA.z };
  const altarRows = arcSlots(statueAt, ALTAR.facing, ALTAR.rows);
  const altarFront = altarRows[0][Math.floor(altarRows[0].length / 2)];
  const altarCenter = { x: PLAZA.x + Math.sin(ALTAR.facing) * ALTAR.ahead, z: PLAZA.z + Math.cos(ALTAR.facing) * ALTAR.ahead };
  const inAltarZone = (x, z) => inSector(statueAt, ALTAR.facing, ALTAR.zone, x, z);
  scene.add(statue);
  freeze(statue);

  const aura = createAura(statueMaterial);
  aura.group.position.set(PLAZA.x, PLAZA.rise, PLAZA.z);
  scene.add(aura.group);
  aura.lamp.position.add(aura.group.position);
  scene.add(aura.lamp);
  const toward = new THREE.Vector3();

  const official = createOfficial(scene);
  const officialClaims = createSlotClaims(official.rows);
  const altarClaims = createSlotClaims(altarRows);
  const zone = createZoneGlow();
  scene.add(zone.group);

  const box = (x, z, hx, hz, maxY) => ({ minX: PLAZA.x + x - hx, maxX: PLAZA.x + x + hx, minZ: PLAZA.z + z - hz, maxZ: PLAZA.z + z + hz, minY: 0, maxY });
  const obstacles = [
    box(0, 0, 2.1, 2.1, HEAD_Y + 0.8),
    box(0, 0, RING_BED.outer + 0.1, RING_BED.outer + 0.1, 0.5),
    ...[...CORNER_BEDS, ...EDGE_BEDS].map((bed) => box(bed.x, bed.z, bed.hx + 0.1, bed.hz + 0.1, 0.5)),
    {
      minX: DESK_AT.x - DESK.width / 2,
      maxX: DESK_AT.x + DESK.width / 2,
      minZ: Math.min(DESK_AT.z - DESK.depth / 2, OFFICIAL.z - 0.35),
      maxZ: Math.max(DESK_AT.z + DESK.depth / 2, OFFICIAL.z + 0.35),
      minY: 0,
      maxY: 2,
    },
  ];

  const members = new Map();
  const testing = new Set();
  const drop = (id) => {
    members.delete(id);
    testing.delete(id);
  };
  let clock = 0;
  const active = (minutes) => strengthAt(minutes) > 0;
  const inside = (position) => plazaFloor(position.x, position.z) !== null;
  const member = (id, minutes) => {
    const session = sessionAt(minutes);
    return !!session && members.get(id) === session;
  };

  const api = {
    obstacles,
    get clickables() {
      return official.present ? [statue, official.desk, official.walker.group] : [statue, official.desk];
    },
    official,
    statueAt,
    altar: new THREE.Vector3(altarFront.x, PLAZA.rise, altarFront.z),
    onPlaza: inside,
    ownsStatue: (object) => object === body || object === ring,
    active,
    member,
    testing: (id, minutes) => member(id, minutes) && testing.has(id),
    session: sessionAt,
    minutesLeft: minutesLeftAt,
    nextWindow: nextWindowText,
    upcoming: upcomingWindow,
    blessed(id, position, minutes) {
      if (!members.has(id)) return false;
      if (member(id, minutes) && inside(position)) return true;
      drop(id);
      return false;
    },
    join(id, minutes) {
      const session = active(minutes) ? sessionAt(minutes) : null;
      if (!session) return false;
      members.set(id, session);
      testing.delete(id);
      official.bubble.show('Thần linh phù hộ ngươi!', 2.2, clock);
      return true;
    },
    startTest(id, minutes) {
      if (!member(id, minutes)) return false;
      testing.add(id);
      return true;
    },
    standing(id, minutes) {
      return member(id, minutes) ? { session: members.get(id), testing: testing.has(id) } : null;
    },
    resume(id, saved, minutes) {
      if (!active(minutes) || saved?.session !== sessionAt(minutes)) return false;
      members.set(id, saved.session);
      if (saved.testing === true) testing.add(id);
      else testing.delete(id);
      return true;
    },
    altarFor(id, from, speed) {
      return altarClaims.claim(id, clock, claimHold(from, altarCenter, speed));
    },
    greet() {
      official.bubble.show(OFFICIAL_LINES[Math.floor(Math.random() * OFFICIAL_LINES.length)], 2, clock);
    },
    standFor(id, from, speed) {
      return officialClaims.claim(id, clock, claimHold(from, official.at, speed));
    },
    leaveSpot(id) {
      officialClaims.release(id);
      altarClaims.release(id);
    },
    clearOfAltar(position) {
      return !inAltarZone(position.x, position.z);
    },
    stayPoint() {
      for (let tries = 0; tries < STAY_TRIES; tries++) {
        const a = Math.random() * Math.PI * 2;
        const r = RING_BED.outer + 0.9 + Math.random() * 1.6;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (inBed(x, z) || inAltarZone(PLAZA.x + x, PLAZA.z + z)) continue;
        return new THREE.Vector3(PLAZA.x + x, 0, PLAZA.z + z);
      }
      return new THREE.Vector3(PLAZA.x, 0, PLAZA.z + RING_BED.outer + 1.2);
    },
    update(dt, minutes, camera, night = 0) {
      clock += dt;
      official.update(clock, camera, blessingOnDuty(minutes));
      const near = camera.position.distanceTo(aura.group.position) < VIEW_DISTANCE;
      toward.subVectors(camera.position, aura.group.position).setY(0);
      if (toward.lengthSq() > 1e-6) toward.normalize();
      aura.update(dt, near, strengthAt(minutes), { toward, night });
      zone.update(dt, near, strengthAt(minutes));
    },
  };
  return api;
}

export function createBlessingDialog({ blessing, minutes, onJoin, onStart }) {
  const dialog = document.getElementById('blessingDialog');
  const text = document.getElementById('blessingText');
  const yes = document.getElementById('blessingYes');
  const no = document.getElementById('blessingNo');
  let confirmed = null;
  no.addEventListener('click', () => dialog.close());
  yes.addEventListener('click', () => {
    dialog.close();
    confirmed?.();
  });

  function show(message, { accept = null, label = 'OK' } = {}) {
    setRich(text, message);
    confirmed = accept;
    no.hidden = !accept;
    yes.textContent = label;
    dialog.showModal();
    yes.focus({ preventScroll: true });
  }

  const tooEarly = (now) => `Giờ chúc phúc chưa tới. Ngươi hãy quay lại vào khung giờ kế tiếp (${blessing.nextWindow(now)}) nhé.`;

  return {
    get isOpen() {
      return dialog.open;
    },
    open(id) {
      const now = minutes();
      blessing.greet();
      if (blessing.member(id, now)) return;
      if (!blessing.active(now)) show(tooEarly(now));
      else {
        const left = blessing.minutesLeft(now);
        const invite = left < BLESSING.lateMinutes ? `Buổi chúc phúc chỉ còn ${Math.max(1, Math.ceil(left))} phút. Ngươi vẫn muốn tham gia chứ?` : 'Ngươi có muốn tham gia nhận chúc phúc không?';
        show(`${invite} Lệ phí ${BLESSING.fee} 🪙.`, { accept: onJoin, label: 'Tham gia' });
      }
    },
    openStatue(id) {
      const now = minutes();
      if (blessing.testing(id, now)) return;
      if (!blessing.active(now)) show(tooEarly(now));
      else if (!blessing.member(id, now)) show('Ngươi hãy tới gặp quan để tham gia nhận chúc phúc trước.');
      else show('Ngươi đã sẵn sàng nhận kiểm tra chưa?', { accept: onStart, label: 'Bắt đầu' });
    },
  };
}
