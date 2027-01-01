import * as THREE from 'three';
import { pooledLight } from './lightPool.js';
import { Batch, canvasTexture, freeze, holdStill, labelBox, shade, shapes, toonMaterial } from './toon.js';
import { makeRandom } from './random.js';
import { groundDecal, GROUND_LAYER, roundedRectGeometry, roundTree } from './scenery.js';
import { createShophouse, createMarket, createChiefHouse, createFishShop, setNightGlow } from './architecture.js';
import { createEatery, setEateryGlow } from './eatery.js';
import { createWalker } from './characters.js';
import { hasModel, createModel } from './characterModels.js';
import { createBubble } from './bubble.js';
import { homelandOf } from './profileRules.js';
import { SHOPKEEPERS } from './economy.js';
import { SHOP, CHIEF, EATERY, FISH_SHOP, LODGE_ROOMS, FLUORESCENT } from './config.js';
import { roomTier, lodgeLabel } from './lodging.js';
import { coins } from './format.js';
import { PLAYER } from './inventory.js';
import { createLanternGlow } from './lanternGlow.js';
import { keepCanvas } from './canvasRestore.js';
import { GOLD_IMAGE, GOLD_MARK } from './goldArt.js';
import { NPC } from './npcIds.js';
import { townWorks } from './townWorks.js';

export const VILLAGE_BOUNDS = { x0: 37, z0: 17, x1: 155, z1: 54 };

export const NORTH_FRONT = 28;
export const SOUTH_FRONT = 43;
export const PAVING_LAYER = GROUND_LAYER.mark + 1;
export const ABOVE_PAVING = PAVING_LAYER + 1;
const EXITS = [
  { x: -43, z: 35.5 },
  { x: 153, z: 35.5 },
  { x: -176, z: 35.5 },
];

const HOUSES = [
  { id: 1, side: 'north', x: 72.6, width: 7, depth: 9, stories: 1, size: 'medium', seed: 11 },
  { id: 2, side: 'north', x: 88.7, width: 6, depth: 8, stories: 1, size: 'small', seed: 23 },
  { id: 3, side: 'north', x: 105.05, width: 7.5, depth: 10, stories: 2, size: 'large', seed: 37 },
  { id: 6, side: 'south', x: 72.6, width: 6, depth: 9, stories: 2, size: 'medium', seed: 67 },
  { id: 7, side: 'south', x: 88.2, width: 6, depth: 8, stories: 1, size: 'small', seed: 71 },
  { id: 8, side: 'south', x: 104.55, width: 7.5, depth: 10, stories: 2, size: 'large', seed: 83 },
];

const LODGE_SPOTS = [
  { id: 'cheap', side: 'north', x: 121.4, width: 6, depth: 8, stories: 1, seed: 131, sign: { bg: 0x3a2c22, fg: '#e8dcc0', border: 0x6a5a48 } },
  { id: 'cozy', side: 'north', x: 137.5, width: 7, depth: 9, stories: 1, seed: 149, sign: { bg: 0x1c1310, fg: '#f2c14e', border: 0x8a1d14 } },
  { id: 'grand', side: 'south', x: 121.65, width: 7.5, depth: 10, stories: 2, seed: 157, sign: { bg: 0x8a1d14, fg: '#ffe08a', border: 0xf2c14e } },
];

const MARKET = { side: 'north', x: 54.5, seed: 7 };
const CHIEF_HOUSE = { side: 'south', x: 55.5, seed: 5 };
const EATERY_SPOT = { side: 'north', x: 26.6, seed: 9 };
export const EAST_EATERY = { id: 'east', side: 'south', x: 168, seed: 19, keeper: 'Út Hoa', sign: 'QUÁN ĐẦU CẦU' };
const EAST_COOK_LOOK = { shirt: 0xb8603a, pants: 0x2f2a26, skin: 0xe8b890, style: 'bun', hairColor: 0x2a2018, iris: 0x4a2a18, apron: 0xf4efe2 };
const FISH_SHOP_SPOT = { x: 51, z: 61.5, seed: 21 };
const FISH_ZONE_Z1 = 66;

const KEEPER_LOOK = { shirt: 0x9a3a4a, pants: 0x2f2a26, skin: 0xf0c09a, style: 'bui', iris: 0x5a3220, apron: 0x6a4a8a };
const COOK_LOOK = { shirt: 0x5a7a4a, pants: 0x2f2a26, skin: 0xe6b08a, style: 'curly', hairColor: 0x3a2418, iris: 0x4a2a18, apron: 0xf4efe2 };
const FISHMONGER_LOOK = { shirt: 0x3a6a8a, pants: 0x2f2a26, skin: 0xd9a479, style: 'khan', khan: 0x2f5a7a, iris: 0x4a2a18, apron: 0xd8d0b8 };
const CHIEF_LOOK = { shirt: 0x2e2a4a, pants: 0xf1ebdc, skin: 0xd9a479, style: 'khan', khan: 0x1f1e26, hairColor: 0x9a958e, old: true, beardColor: 0xdedad2, iris: 0x3a2214 };

const LANTERN_COLORS = [0xd8321e, 0xf2b630, 0xe0622a, 0x2f7ab8, 0xc0281a, 0x3a9a5a];

const frame = (side, x) => lotFrame(side, x, side === 'north' ? NORTH_FRONT : SOUTH_FRONT);

export function lotFrame(side, x, front) {
  const north = side === 'north';
  const turn = north ? 0 : Math.PI;
  const toWorld = (p) => (north ? { x: x + p.x, z: front + p.z } : { x: x - p.x, z: front - p.z });
  const box = (b) =>
    north
      ? { minX: x + b.minX, maxX: x + b.maxX, minZ: front + b.minZ, maxZ: front + b.maxZ, minY: b.minY ?? 0, maxY: b.maxY ?? 3, view: b.view && box(b.view) }
      : { minX: x - b.maxX, maxX: x - b.minX, minZ: front - b.maxZ, maxZ: front - b.minZ, minY: b.minY ?? 0, maxY: b.maxY ?? 3, view: b.view && box(b.view) };
  const facing = (f) => (north ? f : f + Math.PI);
  return { front, turn, toWorld, box, facing };
}

function westFrame(x, z) {
  const box = (b) => ({ minX: x - b.maxZ, maxX: x - b.minZ, minZ: z + b.minX, maxZ: z + b.maxX, minY: b.minY ?? 0, maxY: b.maxY ?? 3, view: b.view && box(b.view) });
  return {
    turn: -Math.PI / 2,
    toWorld: (p) => ({ x: x - p.z, z: z + p.x }),
    box,
    facing: (f) => f - Math.PI / 2,
  };
}

function placeBuilding(built, spec) {
  const f = frame(spec.side, spec.x);
  built.group.position.set(spec.x, 0, f.front);
  built.group.rotation.y = f.turn;
  built.group.updateMatrixWorld(true);
  return f;
}

function richText(ctx, text, x, y, maxWidth, size) {
  if (!text.includes(GOLD_MARK) || !GOLD_IMAGE?.complete) {
    ctx.fillText(text.replaceAll(GOLD_MARK, ''), x, y, maxWidth);
    return;
  }
  const iconW = size * 1.3;
  const iconH = size * 0.82;
  const parts = text.split(GOLD_MARK);
  const widths = parts.map((part) => ctx.measureText(part).width);
  const full = widths.reduce((sum, w) => sum + w, 0) + iconW * (parts.length - 1);
  const scale = Math.min(1, maxWidth / full);
  ctx.save();
  ctx.translate(x - (full * scale) / 2, y);
  ctx.scale(scale, scale);
  ctx.textAlign = 'left';
  let left = 0;
  parts.forEach((part, i) => {
    if (i) {
      ctx.drawImage(GOLD_IMAGE, left, -iconH / 2, iconW, iconH);
      left += iconW;
    }
    ctx.fillText(part, left, 0);
    left += widths[i];
  });
  ctx.restore();
}

export function housePlaqueLines(house, nameOf) {
  const owner = house.owner ? (house.owner === PLAYER ? 'Nhà của bạn' : nameOf(house.owner)) : null;
  return [`Nhà số ${house.id}`, owner ?? `Bán · ${coins(house.price)}`];
}

export function houseLabel(estate, house, nameOf) {
  if (!house.owner) return `Nhà số ${house.id} · ${estate.sizeName(house)} · bán ${coins(house.price)}`;
  return `Nhà số ${house.id} · chủ: ${house.owner === PLAYER ? 'bạn' : nameOf(house.owner)}`;
}

export function visitHouse(options, house) {
  if (house.owner === PLAYER) {
    if (!options.isNight()) return 'Nhà của mình. Tối về đây ngủ cho lại sức nhé!';
    options.sleep();
    return null;
  }
  return houseLabel(options.estate, house, options.nameOf);
}

export function plaqueBoard(lines, { bg = 0x1c1310, fg = '#f2c14e', border = 0x8a1d14 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new THREE.Mesh(labelBox(1.6, 0.45, 0.06), toonMaterial({ map: texture }));
  mesh.castShadow = false;
  let shown = lines;
  keepCanvas(texture, () => paint(shown));
  const paint = (rows) => {
    shown = rows;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = `#${bg.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (rows.length === 1) {
      ctx.font = '700 64px "BIZ UDPGothic", system-ui, sans-serif';
      richText(ctx, rows[0], canvas.width / 2, canvas.height / 2 + 4, canvas.width - 50, 64);
    } else {
      ctx.font = '700 50px "BIZ UDPGothic", system-ui, sans-serif';
      richText(ctx, rows[0], canvas.width / 2, 50, canvas.width - 50, 50);
      ctx.font = '600 36px "BIZ UDPGothic", system-ui, sans-serif';
      richText(ctx, rows[1], canvas.width / 2, 104, canvas.width - 50, 36);
    }
    texture.needsUpdate = true;
  };
  paint(lines);
  if (GOLD_IMAGE && !GOLD_IMAGE.complete) GOLD_IMAGE.addEventListener('load', () => paint(shown), { once: true });
  return { mesh, paint };
}

let lanternMaterial = null;

function lanternString(b, glow, lights, x, rand) {
  const z0 = NORTH_FRONT - 0.2;
  const z1 = SOUTH_FRONT + 0.2;
  const top = 4.3;
  const sag = 0.7;
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    points.push(new THREE.Vector3(x + Math.sin(t * Math.PI) * 0.15, top - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t));
  }
  b.add(shapes.tube(points, 0.018, 24), 0x3a2414);
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const at = new THREE.Vector3(x + Math.sin(t * Math.PI) * 0.15, top - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t);
    const color = LANTERN_COLORS[Math.floor(rand() * LANTERN_COLORS.length)];
    b.limb(at.toArray(), [at.x, at.y - 0.18, at.z], 0.008, 0x3a2414, { capsule: false, seg: 4 });
    glow.add(shapes.sphere(0.2, 10, 8), color, { p: [at.x, at.y - 0.4, at.z], s: [1, 1.2, 1] });
    lights.push({ position: new THREE.Vector3(at.x, at.y - 0.4, at.z), tint: color });
    b.add(shapes.cylinder(0.09, 0.1, 0.05, 8), 0xf2c14e, { p: [at.x, at.y - 0.18, at.z] });
    b.add(shapes.cylinder(0.1, 0.09, 0.05, 8), 0xf2c14e, { p: [at.x, at.y - 0.64, at.z] });
    b.add(shapes.cone(0.04, 0.16, 6), color, { p: [at.x, at.y - 0.74, at.z], r: [Math.PI, 0, 0] });
  }
}

const cssHex = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

function brickTexture() {
  return canvasTexture(
    256,
    (ctx, s) => {
      const rand = makeRandom(3131);
      ctx.fillStyle = '#8a5a3e';
      ctx.fillRect(0, 0, s, s);
      const rows = 8;
      const h = s / rows;
      const w = s / 4;
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 ? w / 2 : 0;
        for (let c = -1; c < 5; c++) {
          const x = c * w + offset;
          ctx.fillStyle = cssHex(shade(0xb4643f, 0.82 + rand() * 0.3));
          ctx.fillRect(x + 2, r * h + 2, w - 4, h - 4);
          ctx.fillStyle = 'rgba(255,220,180,0.1)';
          ctx.fillRect(x + 2, r * h + 2, w - 4, 3);
          for (let k = 0; k < 3; k++) {
            ctx.fillStyle = `rgba(70,40,25,${0.12 + rand() * 0.15})`;
            ctx.beginPath();
            ctx.ellipse(x + 6 + rand() * (w - 12), r * h + 5 + rand() * (h - 10), 1 + rand() * 3, 1 + rand() * 2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    },
    [0.45, 0.45],
  );
}

export function brickMaterial() {
  return toonMaterial({ muted: true, map: brickTexture() });
}

export function paving() {
  return toonMaterial({
    muted: true,
    map: brickTexture(),
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
}

function decor() {
  const group = new THREE.Group();
  const street = groundDecal(roundedRectGeometry(44.5, NORTH_FRONT - 0.6, 150, SOUTH_FRONT + 0.6, 0.6), paving(), PAVING_LAYER, 0.014);
  const walks = [street];
  group.add(street);
  const rand = makeRandom(4646);
  const b = new Batch();
  const glow = new Batch();
  const lights = [];
  for (const x of [52, 70.5, 86.5, 102.3, 119.3]) lanternString(b, glow, lights, x, rand);
  const obstacles = [];
  for (const [x, z] of [
    [152.5, 29.2],
    [33.6, 45.6],
    [149, 42.8],
  ]) {
    roundTree(b, rand, { x, z, h: 4 + Math.floor(rand() * 2) });
    obstacles.push({ minX: x + 0.2, minZ: z + 0.2, maxX: x + 0.8, maxZ: z + 0.8, minY: 0, maxY: 3 });
  }
  const mesh = b.mesh();
  group.add(mesh);
  lanternMaterial ??= toonMaterial({ vertexColors: true, emissive: 0xff7a2a, emissiveIntensity: 0 });
  const lit = glow.mesh(lanternMaterial, { shadow: false });
  group.add(lit);
  return { group, walks, obstacles, lights };
}

const shopkeeperName = (id) => SHOPKEEPERS.find((keeper) => keeper.id === id)?.name ?? '';

export function keeperNPC(look, model, name = '') {
  const walker = model && hasModel(model) ? createModel(model) : createWalker(look);
  walker.group.rotation.order = 'YXZ';
  const bubble = createBubble();
  bubble.sprite.position.set(0, 2.05, 0);
  bubble.setName(name, null, homelandOf(null, name)?.flag);
  walker.group.add(bubble.sprite);
  return { walker, bubble, phase: Math.random() * Math.PI * 2 };
}

export function showKeeper(npc, shown) {
  npc.walker.group.visible = shown;
  npc.walker.group.matrixWorldAutoUpdate = shown;
}

export function idleKeeper(npc, t) {
  npc.bubble.update(t);
  npc.walker.head.rotation.y = Math.sin(t * 0.5 + npc.phase) * 0.45;
  npc.walker.head.rotation.x = Math.sin(t * 0.9 + npc.phase) * 0.05;
  npc.walker.pose?.();
}

const ZONES = [
  { x0: VILLAGE_BOUNDS.x0, x1: 68 },
  { x0: 68, x1: 98 },
  { x0: 98, x1: 128 },
  { x0: 128, x1: VILLAGE_BOUNDS.x1 },
  { x0: VILLAGE_BOUNDS.x1, x1: EAST_EATERY.x + 8, z0: SOUTH_FRONT - 2, name: 'Đầu cầu' },
];

export function buildEatery({ side, x, front, seed, look, model = null, name, sign, lineToward = -1 }) {
  const built = createEatery({ seed });
  const f = lotFrame(side, x, front);
  built.group.position.set(x, 0, front);
  built.group.rotation.y = f.turn;
  built.group.updateMatrixWorld(true);
  const counter = f.toWorld(built.counter);
  const cookAt = f.toWorld(built.keeper);
  const cook = keeperNPC(look, model, name);
  cook.walker.group.position.set(cookAt.x, 0, cookAt.z);
  cook.walker.group.rotation.y = f.facing(built.keeper.facing ?? 0);
  const board = plaqueBoard([sign], { bg: 0x8a1d14, fg: '#ffe08a', border: 0xf2c14e });
  board.mesh.position.set(built.plaque.x, built.plaque.y, built.plaque.z);
  const line = [built.counter, { x: built.counter.x, z: 1.6 }, { x: built.counter.x + 10 * lineToward, z: 1.6 }].map(f.toWorld);
  return { group: built.group, obstacles: built.obstacles.map(f.box), counter, cookAt, cook, board, line };
}

export function keeperLight(from, to) {
  const light = pooledLight(FLUORESCENT, 0, KEEPER_LIGHT.distance, 2);
  light.position.set(from.x + (to.x - from.x) * KEEPER_LIGHT.toward, KEEPER_LIGHT.height, from.z + (to.z - from.z) * KEEPER_LIGHT.toward);
  return light;
}

export const keeperGlow = (k) => k * KEEPER_LIGHT.intensity;
const DETAIL_DISTANCE = 70;
const SIGN_DISTANCE = 45;
const KEEPER_DISTANCE = 60;
const KEEPER_LIGHT = { intensity: 18, distance: 10, height: 2.8, toward: 0.6 };
const FLOOR_HEIGHT = 0.3;

let hitMaterial = null;

function zoneIndex(x) {
  const index = ZONES.findIndex((zone) => x >= zone.x0 && x < zone.x1);
  return index < 0 ? 0 : index;
}

export function createVillage() {
  const zones = ZONES.map(() => ({ group: holdStill(new THREE.Group()), clickables: [] }));
  const obstacles = [];
  const buildings = [];
  const doors = new Map();
  const plaques = new Map();
  hitMaterial ??= new THREE.MeshBasicMaterial({ visible: false });

  function addBuilding(building, x, sign) {
    const zone = zones[zoneIndex(x)];
    building.details = building.group.children.filter((child) => child.isMesh && !child.castShadow);
    const box = new THREE.Box3().setFromObject(building.group);
    const size = box.getSize(new THREE.Vector3());
    building.center = box.getCenter(new THREE.Vector3());
    building.base = building.group.getWorldPosition(new THREE.Vector3()).y;
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), hitMaterial);
    proxy.position.copy(building.center);
    proxy.raycast = (raycaster, intersects) => {
      if (!raycaster.ray.intersectsBox(box)) return;
      const hit = raycaster.intersectObject(building.group, true)[0];
      if (hit) intersects.push({ ...hit, object: proxy });
    };
    building.proxy = proxy;
    building.sign = sign;
    building.group.add(sign.mesh);
    building.group.traverse((node) => {
      if (node.isMesh) node.renderOrder = ABOVE_PAVING;
    });
    zone.group.add(building.group, proxy);
    freeze(building.group);
    freeze(proxy);
    zone.clickables.push(proxy);
    if (building.npc) {
      zone.group.add(building.npc.walker.group);
      zone.clickables.push(building.npc.walker.group);
    }
    buildings.push(building);
  }

  const market = createMarket({ seed: MARKET.seed });
  const marketFrame = placeBuilding(market, MARKET);
  obstacles.push(...market.obstacles.map(marketFrame.box));
  const counter = marketFrame.toWorld(market.counter);
  const keeperAt = marketFrame.toWorld(market.keeper);
  const keeper = keeperNPC(KEEPER_LOOK, 'granny', shopkeeperName(NPC.keeper));
  keeper.walker.group.position.set(keeperAt.x, 0, keeperAt.z);
  keeper.walker.group.rotation.y = marketFrame.facing(market.keeper.facing ?? 0);
  const marketSign = plaqueBoard(['TIỆM BUÔN'], { bg: 0x8a1d14, fg: '#ffe08a', border: 0xf2c14e });
  marketSign.mesh.position.set(market.plaque.x, market.plaque.y, market.plaque.z);
  addBuilding({ kind: 'shop', group: market.group, stand: counter, look: keeperAt, npc: keeper }, MARKET.x, marketSign);

  const chief = createChiefHouse({ seed: CHIEF_HOUSE.seed });
  const chiefFrame = placeBuilding(chief, CHIEF_HOUSE);
  obstacles.push(...chief.obstacles.map(chiefFrame.box));
  const desk = chiefFrame.toWorld(chief.desk);
  const chiefAt = chiefFrame.toWorld(chief.chief);
  const chiefNPC = keeperNPC(CHIEF_LOOK, 'scholar', shopkeeperName(NPC.chief));
  chiefNPC.walker.group.position.set(chiefAt.x, 0, chiefAt.z);
  chiefNPC.walker.group.rotation.y = chiefFrame.facing(chief.chief.facing ?? 0);
  const chiefSign = plaqueBoard(['NHÀ LÝ TRƯỞNG'], { bg: 0x1c1310, fg: '#f2c14e', border: 0xa12a1c });
  chiefSign.mesh.position.set(chief.plaque.x, chief.plaque.y, chief.plaque.z);
  addBuilding({ kind: 'chief', group: chief.group, stand: desk, look: chiefAt, npc: chiefNPC }, CHIEF_HOUSE.x, chiefSign);

  const eatery = buildEatery({ ...EATERY_SPOT, front: NORTH_FRONT, look: COOK_LOOK, model: 'granny-navy', name: shopkeeperName(NPC.cook), sign: 'QUÁN ĂN' });
  obstacles.push(...eatery.obstacles);
  const { counter: eateryCounter, cookAt, cook } = eatery;
  addBuilding({ kind: 'eatery', group: eatery.group, stand: eateryCounter, look: cookAt, npc: cook }, EATERY_SPOT.x, eatery.board);

  const eastEatery = buildEatery({ ...EAST_EATERY, front: SOUTH_FRONT, look: EAST_COOK_LOOK, name: EAST_EATERY.keeper });
  obstacles.push(...eastEatery.obstacles);
  addBuilding({ kind: 'eatery', id: EAST_EATERY.id, group: eastEatery.group, stand: eastEatery.counter, look: eastEatery.cookAt, npc: eastEatery.cook }, EAST_EATERY.x, eastEatery.board);

  const fishShop = createFishShop({ seed: FISH_SHOP_SPOT.seed });
  const fishFrame = westFrame(FISH_SHOP_SPOT.x, FISH_SHOP_SPOT.z);
  fishShop.group.position.set(FISH_SHOP_SPOT.x, 0, FISH_SHOP_SPOT.z);
  fishShop.group.rotation.y = fishFrame.turn;
  fishShop.group.updateMatrixWorld(true);
  obstacles.push(...fishShop.obstacles.map(fishFrame.box));
  const fishCounter = fishFrame.toWorld(fishShop.counter);
  const fishmongerAt = fishFrame.toWorld(fishShop.keeper);
  const fishmonger = keeperNPC(FISHMONGER_LOOK, null, shopkeeperName(NPC.fishmonger));
  fishmonger.walker.group.position.set(fishmongerAt.x, 0, fishmongerAt.z);
  fishmonger.walker.group.rotation.y = fishFrame.facing(fishShop.keeper.facing);
  const fishSign = plaqueBoard(['HÀNG CÁ'], { bg: 0x1f4a6a, fg: '#f4efe2', border: 0xf2c14e });
  fishSign.mesh.position.set(fishShop.plaque.x, fishShop.plaque.y, fishShop.plaque.z);
  addBuilding({ kind: 'fish', group: fishShop.group, stand: fishCounter, look: fishmongerAt, npc: fishmonger }, FISH_SHOP_SPOT.x, fishSign);

  const lightGroup = new THREE.Group();
  const keeperLights = [
    [keeperAt, counter],
    [chiefAt, desk],
    [cookAt, eateryCounter],
    [eastEatery.cookAt, eastEatery.counter],
    [fishmongerAt, fishCounter],
  ].map(([from, to]) => {
    const light = keeperLight(from, to);
    lightGroup.add(light);
    return light;
  });

  function streetHouse(spec, kind, lines, signStyle) {
    const house = createShophouse({ seed: spec.seed, width: spec.width, depth: spec.depth, stories: spec.stories });
    const f = placeBuilding(house, spec);
    obstacles.push(...house.obstacles.map(f.box));
    const door = f.toWorld(house.door);
    const sign = plaqueBoard(lines, signStyle);
    sign.mesh.position.set(house.plaque.x, house.plaque.y, house.plaque.z);
    const anchor = new THREE.Vector3().copy(sign.mesh.position).applyMatrix4(house.group.matrixWorld);
    addBuilding({ kind, id: spec.id, group: house.group, stand: door, look: f.toWorld({ x: house.door.x, z: house.door.z - 1 }) }, spec.x, sign);
    return { door, sign, anchor };
  }

  for (const spec of HOUSES) {
    const { door, sign, anchor } = streetHouse(spec, 'house', [`Nhà số ${spec.id}`, 'Đang bán']);
    doors.set(spec.id, door);
    plaques.set(spec.id, { sign, anchor });
  }

  const lodges = LODGE_SPOTS.map((spec) => {
    const { door } = streetHouse(spec, 'lodge', [LODGE_ROOMS[spec.id].name.toUpperCase(), `${roomTier(spec.id).price} 🪙 / đêm`], spec.sign);
    return { id: spec.id, stand: door };
  });

  const street = decor();
  const middle = zones[1];
  middle.group.add(street.group);
  middle.clickables.push(...street.walks);
  freeze(street.group);
  obstacles.push(...street.obstacles);
  const lights = [...street.lights];
  for (const building of buildings) {
    for (const light of building.group.userData.lights ?? []) lights.push({ position: building.group.localToWorld(light.position.clone()), tint: light.tint });
  }
  const lanternGlow = createLanternGlow(lights);
  middle.group.add(lanternGlow.object);

  const buildingOf = (object) => {
    for (const building of buildings) {
      for (let node = object; node; node = node.parent) {
        if (node === building.group || node === building.proxy || node === building.npc?.walker.group) return building;
      }
    }
    return null;
  };

  const touchesNpc = (building, object) => {
    for (let node = object; node; node = node.parent) if (node === building.npc?.walker.group) return true;
    return false;
  };

  const walksOnFloor = (building, hit) =>
    !touchesNpc(building, hit.object) && !!hit.face && hit.face.normal.y > 0.7 && hit.point.y <= building.base + FLOOR_HEIGHT;

  const marketLine = [market.counter, { x: market.counter.x, z: 1.5 }, { x: market.counter.x - 12, z: 1.5 }].map(marketFrame.toWorld);
  const chiefLine = [chief.desk, { x: chief.desk.x, z: 1.5 }, { x: chief.desk.x + 12, z: 1.5 }].map(chiefFrame.toWorld);
  const fishLine = [fishShop.counter, { x: fishShop.counter.x, z: 1.5 }, { x: fishShop.counter.x - 6.5, z: 1.5 }].map(fishFrame.toWorld);
  const places = {
    eatery: { id: 'main', x: eateryCounter.x, z: eateryCounter.z, look: cookAt, line: eatery.line },
    eastEatery: { id: EAST_EATERY.id, x: eastEatery.counter.x, z: eastEatery.counter.z, look: eastEatery.cookAt, line: eastEatery.line },
    fish: { x: fishCounter.x, z: fishCounter.z, look: fishmongerAt, line: fishLine },
    shop: { x: counter.x, z: counter.z, look: keeperAt, line: marketLine },
    chief: { x: desk.x, z: desk.z, look: chiefAt, line: chiefLine },
    lodges,
    doors,
    exits: EXITS,
  };

  const houses = HOUSES.map(({ id, size }) => ({ id, size }));
  let bound = null;
  let now = 0;
  let night = 0;
  let lodAt = 0;

  function refreshPlaques() {
    if (!bound) return;
    for (const house of bound.estate.houses) {
      const plaque = plaques.get(house.id);
      if (!plaque) continue;
      plaque.sign.paint(housePlaqueLines(house, bound.nameOf));
    }
  }

  function labelOf(target) {
    if (!bound) return null;
    if (target.kind === 'shop') return bound.isShopOpen() ? 'Tiệm buôn · bán nông sản, mua hạt giống' : `Tiệm buôn · đóng cửa (mở ${bound.shopHours()})`;
    if (target.kind === 'chief') return bound.isChiefOpen() ? 'Nhà Lý trưởng · mua bán nhà' : `Nhà Lý trưởng · nghỉ (làm việc ${bound.chiefHours()})`;
    if (target.kind === 'fish') return bound.isFishShopOpen() ? 'Hàng cá · bán thủy sản, mua đồ câu' : `Hàng cá · đóng cửa (mở ${bound.fishShopHours()})`;
    if (target.kind === 'eatery') return bound.isEateryOpen() ? 'Quán ăn · ăn uống nạp năng lượng' : `Quán ăn · đóng cửa (mở ${bound.eateryHours()})`;
    if (target.kind === 'lodge') return lodgeLabel(target.id, PLAYER);
    const house = bound.estate.houses.find((item) => item.id === target.id);
    return house ? houseLabel(bound.estate, house, bound.nameOf) : null;
  }

  const shared = {
    id: 'village',
    name: 'Phố cổ',
    staticNav: true,
    target(hit) {
      const building = buildingOf(hit.object);
      if (!building || walksOnFloor(building, hit)) return null;
      return { kind: building.kind, id: building.id, index: `${building.kind}:${building.id ?? ''}`, x: building.look.x, z: building.look.z, stand: building.stand };
    },
    actionFor() {
      return { id: 'visit', hint: 'hand' };
    },
    topOf(target) {
      if (target.kind === 'house') return plaques.get(target.id).anchor.clone().add(new THREE.Vector3(0, 0.6, 0));
      return new THREE.Vector3(target.x, 3.6, target.z);
    },
    act(action, target) {
      if (target.kind === 'shop') {
        if (!bound.isShopOpen()) return `Tiệm đóng cửa rồi, mở ${bound.shopHours()} nhé!`;
        keeper.bubble.show('Mời vô, mời vô!', 1.8, now);
        bound.openShop();
        return null;
      }
      if (target.kind === 'fish') {
        if (!bound.isFishShopOpen()) return `Hàng cá đóng cửa rồi, mở ${bound.fishShopHours()} nhé!`;
        fishmonger.bubble.show('Cá tươi rói đây!', 1.8, now);
        bound.openFishShop();
        return null;
      }
      if (target.kind === 'chief') {
        if (!bound.isChiefOpen()) return `Lý trưởng nghỉ rồi, làm việc ${bound.chiefHours()}.`;
        bound.openChief();
        return null;
      }
      if (target.kind === 'eatery') {
        if (!bound.isEateryOpen()) return `Quán đóng cửa rồi, mở ${bound.eateryHours()} nhé!`;
        const east = target.id === EAST_EATERY.id;
        (east ? eastEatery.cook : cook).bubble.show('Ăn gì con?', 1.8, now);
        bound.openEatery(east ? EAST_EATERY.keeper : null);
        return null;
      }
      if (target.kind === 'lodge') return bound.rentLodge(target.id);
      const home = bound.estate.houses.find((item) => item.id === target.id);
      return home ? visitHouse(bound, home) : labelOf(target);
    },
  };

  return {
    lights: lightGroup,
    houses,
    obstacles,
    places,
    setNight(k) {
      night = k;
      setNightGlow(k);
      setEateryGlow(k);
      for (const light of keeperLights) light.intensity = k * KEEPER_LIGHT.intensity;
      if (lanternMaterial) lanternMaterial.emissiveIntensity = k * 1.6;
    },
    update(t, ctx, camera) {
      now = t;
      lanternGlow.update(t, night);
      const minute = ctx.minute;
      const shopOn = minute >= SHOP.open && minute < SHOP.close;
      const chiefOn = minute >= CHIEF.open && minute < CHIEF.close;
      const eateryOn = minute >= EATERY.open && minute < EATERY.close;
      const fishOn = minute >= FISH_SHOP.open && minute < FISH_SHOP.close;
      for (const [npc, on] of [
        [keeper, shopOn && townWorks.open('shop')],
        [chiefNPC, chiefOn && townWorks.open('chief')],
        [cook, eateryOn && townWorks.open('eatery')],
        [eastEatery.cook, eateryOn],
        [fishmonger, fishOn && townWorks.open('fish')],
      ]) {
        const near = on && camera.position.distanceTo(npc.walker.group.position) < KEEPER_DISTANCE;
        showKeeper(npc, near);
        if (!near) continue;
        idleKeeper(npc, t);
      }
      if (t < lodAt) return;
      lodAt = t + 0.5;
      for (const building of buildings) {
        const d = camera.position.distanceTo(building.center);
        const details = d < DETAIL_DISTANCE || night > 0.25;
        for (const mesh of building.details) mesh.visible = details;
        building.sign.mesh.visible = d < SIGN_DISTANCE;
      }
    },
    regions(options) {
      bound = options;
      refreshPlaques();
      options.estate.onChange(refreshPlaques);
      return ZONES.map((zone, i) => ({
        ...shared,
        name: zone.name ?? shared.name,
        bounds: { x0: zone.x0, z0: zone.z0 ?? VILLAGE_BOUNDS.z0, x1: zone.x1, z1: i === zoneIndex(FISH_SHOP_SPOT.x) ? FISH_ZONE_Z1 : VILLAGE_BOUNDS.z1 },
        load() {
          return { group: zones[i].group, clickables: zones[i].clickables, obstacles: [] };
        },
      }));
    },
  };
}
