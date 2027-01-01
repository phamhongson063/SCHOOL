import * as THREE from 'three';
import { Batch, cropMaterial, shapes, vertexMaterial, UP } from './toon.js';
import { makeRandom } from './random.js';
import { earthMaterial, groundDecal, GROUND_LAYER, roundedRectGeometry, roundTree } from './scenery.js';
import { bedsGeometry, raggedPatch, soilMaterial } from './soil.js';
import { BEDS, FIELDS, FIELD_OF, FIRST_SPOT, SPOT_BED, bedHead, bedPlace, bedPoint, bedsOf, fieldObstacles, fieldOf, layoutSpots, leasePrice, leasesFromSave, leasesToSave, signPoint, spotAt, spotsFromSave, spotsToSave, standFor, standsAt } from './fieldPlan.js';
import { CROPS } from './cropData.js';
import { CROP_MODELS, RIPE, SPENT, mound } from './crops.js';
import { bedNeeds, drinks, growing, needsCure, thirsty } from './bedStatus.js';
import { LOW_POWER } from './quality.js';
import { gameNow, durationText, countdownText, DAY_MINUTES } from './clock.js';
import { elementNote, findElement } from './petElements.js';
import { ENERGY, FARMING, MIND, VILLAGER, growDays } from './config.js';
import { holesWanted, renewWorth, studyReserve } from './holdings.js';
import { clearProfit, cropProfitPerDay, leaseProfit, sowProfit, tendProfit } from './profitRules.js';
import { trade } from './trade.js';
import { bestQuote } from './boatTrade.js';
import { ITEMS, PLAYER, seedId } from './inventory.js';
import { SPIRIT_SEED, findsSeed } from './spiritRules.js';
import { iconTag } from './itemArt.js';
import { coins, notEnough } from './format.js';
import { economy } from './economy.js';
import { badgeMaterial } from './studyIcon.js';
import { writeGameItem } from './seal.js';
import { worldKey } from './saveKeys.js';
import { readSaved } from './persist.js';

export { FIELD_TREES } from './fieldPlan.js';

const STORAGE_KEY = worldKey('fieldPlots');
const LEASE_KEY = worldKey('fieldLeases');
const LEGACY_KEY = worldKey('farm');
const LEGACY_LEASE_KEY = worldKey('farmLeases');
const GROWTH_STEPS = RIPE - 1;
const CLEAR_SECONDS = 0.5;
const BUSY_HOLE = 'Có người đang làm hốc này rồi!';
const BUSY_BED = 'Có người đang thuê luống này rồi!';
const SHAPED_FROM = 3;
const REAL_TIME_FLOOR = 1e11;
const cropOf = (spot) => CROPS[spot.crop] ?? CROPS.tomato;
const varietyOf = (spot) => cropOf(spot).varieties[spot.variety] ?? cropOf(spot).varieties[0];
const randomVariety = (crop) => Math.floor(Math.random() * CROPS[crop].varieties.length);
const stageMinutes = (spot) => (growDays(spot.crop) * DAY_MINUTES) / GROWTH_STEPS;
const thirstMinutes = (spot) => stageMinutes(spot) * FARMING.thirstShare;

function plantTop(spot) {
  const crop = cropOf(spot);
  const height = crop.stageHeight(spot.stage, varietyOf(spot).height);
  return spot.stage < SHAPED_FROM ? height : height + crop.crown;
}
const CLODS = [0x6b4428, 0x7d5532, 0x8a5c38, 0x5c3920];
const WEEDS = [0x6fae3f, 0x5a9a36, 0x86c75a];

const bedOf = (index) => SPOT_BED[index];
const LEASE_CHOICE = 'lease:';
const leaseOptions = (bed, renew = false) =>
  FARMING.leases.map((offer, i) => ({
    id: `${LEASE_CHOICE}${i}`,
    icon: '📜',
    art: 'scroll',
    name: `${renew ? '+' : ''}${offer.days} ngày · ${coins(leasePrice(offer, bed))}`,
    label: `${renew ? 'Gia hạn' : 'Thuê'} ${offer.days} ngày, ${coins(leasePrice(offer, bed))}`,
  }));

class Leases {
  constructor() {
    this.beds = BEDS.map(() => null);
    try {
      const saved = readSaved(LEASE_KEY);
      leasesFromSave(saved, saved ? null : readSaved(LEGACY_LEASE_KEY)).forEach((lease, bed) => {
        if (typeof lease?.owner === 'string' && Number.isFinite(lease.until)) this.beds[bed] = { owner: lease.owner, until: lease.until };
      });
      if (!saved) this.save();
    } catch {}
  }

  save() {
    try {
      writeGameItem(LEASE_KEY, JSON.stringify(leasesToSave(this.beds)));
    } catch {}
  }

  holder(bed, now) {
    const lease = this.beds[bed];
    return lease && lease.until > now ? lease : null;
  }

  holds(bed, actor, now) {
    return this.holder(bed, now)?.owner === actor;
  }

  heldBy(actor, now) {
    return this.beds.flatMap((_, bed) => (this.holds(bed, actor, now) ? [bed] : []));
  }

  free(now) {
    return this.beds.flatMap((_, bed) => (this.holder(bed, now) ? [] : [bed]));
  }

  rent(bed, actor, offer, purse, now) {
    const lease = this.holder(bed, now);
    if (lease && lease.owner !== actor) return null;
    const price = leasePrice(offer, bed);
    if (!purse.spend(price)) return false;
    economy.collect(price, actor, 'land');
    this.beds[bed] = { owner: actor, until: (lease?.until ?? now) + offer.days * DAY_MINUTES };
    this.save();
    return this.beds[bed];
  }
}

function seedOptions(purse) {
  return Object.keys(CROPS)
    .filter((id) => purse.count(seedId(id)) > 0)
    .map((id) => ({ id, icon: CROPS[id].icon, art: id, name: `${CROPS[id].name} ×${purse.count(seedId(id))}` }));
}

const C = {
  hole: 0x4a2e1c,
  wet: 0x4a2e1c,
  stem: 0x4f8a2f,
  leafLight: 0x86c75a,
  drop: 0x4aa8ff,
  jar: 0x6a3a22,
  water: 0x5bb8e6,
  mine: 0x3d8bff,
  taken: 0xb8322a,
};

const fresh = () => ({ stage: 0, stageStart: 0, watered: false, late: false, missed: 0, crop: null, variety: 0, owner: null });
const vigor = (spot) => Math.max(FARMING.minVigor, 1 - FARMING.missPenalty * spot.missed);
const yieldOf = (spot) => Math.max(1, Math.round(varietyOf(spot).fruits * vigor(spot)));

const FOLLOW_UP = { plant: 'water', harvest: 'clear' };

const ACTIONS = {
  plant(spot, now, farm, choice, actor) {
    if (spot.stage > 0) return 'Chỗ này trồng rồi!';
    const id = CROPS[choice] ? choice : null;
    if (!id) return 'Hết hạt giống rồi! Ra tiệm mua nhé.';
    if (!farm.ledger.purse(actor).take(seedId(id), 1)) return `Hết ${CROPS[id].seedName.toLowerCase()} rồi!`;
    Object.assign(spot, fresh(), { stage: 1, stageStart: now, owner: actor, crop: id, variety: randomVariety(id) });
    return `🌱 Gieo ${CROPS[id].name.toLowerCase()} xong!`;
  },
  water(spot) {
    if (spot.stage === 0) return 'Chưa gieo hạt mà!';
    if (spot.stage === RIPE) return 'Chín rồi, hái thôi!';
    if (spot.stage === SPENT) return 'Hái rồi, dọn thôi!';
    if (!drinks(spot)) return 'Sắp chín rồi, khỏi tưới nữa!';
    if (spot.watered) return 'Đất còn ẩm mà!';
    if (spot.late) return 'Lỡ mất rồi, đợi giai đoạn sau!';
    spot.watered = true;
    return '💧 Tưới xong!';
  },
  fertilize(spot, now, farm, choice, actor) {
    if (!growing(spot)) return 'Không cần bón lúc này!';
    if (spot.missed <= 0) return 'Cây đang khoẻ, chưa cần bón!';
    if (!farm.ledger.purse(actor).take('fertilizer', 1)) return 'Hết phân bón rồi! Ra tiệm mua nhé.';
    spot.missed -= 1;
    return spot.missed ? `🧪 Bón xong! Cây còn yếu ${spot.missed} phần.` : '🧪 Bón xong! Cây khoẻ hẳn rồi.';
  },
  harvest(spot, now, farm, choice, actor) {
    if (spot.stage !== RIPE) return spot.stage === 0 ? 'Chưa trồng gì cả!' : 'Chưa tới lứa thu đâu!';
    const count = yieldOf(spot);
    const purse = farm.ledger.purse(actor);
    purse.add(spot.crop, count);
    const lucky = findsSeed(spot.crop);
    if (lucky) purse.add(SPIRIT_SEED, 1);
    const found = findElement(purse, 'farm');
    spot.stage = SPENT;
    spot.stageStart = now;
    spot.watered = false;
    return `${iconTag({ icon: cropOf(spot).icon, art: spot.crop })} +${count}${lucky ? ` · ${iconTag(ITEMS[SPIRIT_SEED])} +1` : ''}${elementNote(found)}`;
  },
  clear(spot) {
    if (spot.stage !== SPENT) return 'Chưa cần dọn!';
    Object.assign(spot, fresh());
    return '🧹 Dọn sạch rồi!';
  },
  look(spot, now, farm, choice, actor) {
    if (spot.stage > 0 && spot.owner !== actor) return `Cây của ${farm.nameOf(spot.owner)} đó!`;
    if (growing(spot)) return null;
    if (spot.stage === SPENT) return 'Cây đã thu, cần dọn!';
    return 'Đất trống.';
  },
};

class FarmState {
  constructor(count, { ledger, nameOf }) {
    this.ledger = ledger;
    this.nameOf = nameOf;
    this.spots = Array.from({ length: count }, fresh);
    this.leases = new Leases();
    this.load();
  }

  load() {
    try {
      const saved = readSaved(STORAGE_KEY);
      const legacy = saved ? null : readSaved(LEGACY_KEY);
      if (!saved && !legacy) return false;
      const now = gameNow();
      for (const [i, spot] of spotsFromSave(saved, legacy)) {
        const target = this.spots[i];
        const stage = Math.floor(Number(spot?.stage));
        target.stage = stage >= 0 && stage <= SPENT ? stage : 0;
        const crop = target.stage > 0 ? (CROPS[spot?.crop] ? spot.crop : 'tomato') : null;
        target.crop = crop;
        target.owner = crop ? (typeof spot?.owner === 'string' ? spot.owner : PLAYER) : null;
        target.variety = crop && CROPS[crop].varieties[spot?.variety] ? spot.variety : crop ? randomVariety(crop) : 0;
        const legacyWet = Number(spot?.wetAt) > 0 ? Number(spot.wetAt) : 0;
        const start = Number(spot?.stageStart) > 0 ? Number(spot.stageStart) : legacyWet;
        target.stageStart = start > REAL_TIME_FLOOR ? gameNow(start) : start > 0 ? start : now;
        target.watered = spot?.watered === true || legacyWet > 0;
        target.late = spot?.late === true;
        target.missed = Math.max(0, Math.floor(Number(spot?.missed) || 0));
      }
      const harvested = Math.floor(Number(legacy?.harvested) || 0);
      if (harvested > 0) this.ledger.purse(PLAYER).add('tomato', harvested);
      this.save();
      return true;
    } catch {
      return false;
    }
  }

  save() {
    try {
      writeGameItem(STORAGE_KEY, JSON.stringify(spotsToSave(this.spots)));
    } catch {}
  }

  thirsty(spot) {
    return thirsty(spot);
  }

  tick(now) {
    let changed = false;
    for (const spot of this.spots) {
      if (spot.stage === SPENT && now - spot.stageStart >= FARMING.spentMinutes) {
        Object.assign(spot, fresh());
        changed = true;
        continue;
      }
      if (!growing(spot)) continue;
      const span = stageMinutes(spot);
      while (growing(spot) && now - spot.stageStart >= span) {
        if (drinks(spot) && !spot.watered) spot.missed += 1;
        spot.stage += 1;
        spot.stageStart += span;
        spot.watered = false;
        spot.late = false;
        changed = true;
      }
      if (this.thirsty(spot) && now - spot.stageStart >= thirstMinutes(spot)) {
        spot.late = true;
        changed = true;
      }
    }
    if (changed) this.save();
    return changed;
  }

  timeLeft(index, now) {
    const spot = this.spots[index];
    if (!growing(spot)) return null;
    return Math.max(0, (RIPE - spot.stage) * stageMinutes(spot) - (now - spot.stageStart));
  }

  growth(index, now) {
    const spot = this.spots[index];
    if (!growing(spot)) return null;
    const span = stageMinutes(spot);
    return Math.min(1, Math.max(0, ((spot.stage - 1) * span + (now - spot.stageStart)) / (GROWTH_STEPS * span)));
  }

  actionFor(index, actor = PLAYER) {
    const spot = this.spots[index];
    if (spot.stage > 0 && spot.stage !== SPENT && spot.owner !== actor) return { id: 'look', hint: null };
    const purse = this.ledger.purse(actor);
    if (spot.stage === 0) {
      const now = gameNow();
      const bed = bedOf(index);
      if (!this.leases.holds(bed, actor, now)) return { id: 'look', hint: null };
      const options = seedOptions(purse);
      return options.length ? { id: 'plant', hint: 'seed', choices: { title: 'Chọn hạt giống', options, menu: true } } : { id: 'plant', hint: 'seed' };
    }
    if (spot.stage === RIPE) {
      const pick = { kind: 'harvest', applyAt: 'start', count: yieldOf(spot), item: spot.crop };
      return { id: 'harvest', hint: 'hand', effect: cropOf(spot).harvest === 'dig' ? { kind: 'clear', duration: 0.5, then: pick } : pick };
    }
    if (spot.stage === SPENT) return { id: 'clear', hint: 'hoe', effect: { kind: 'clear', duration: CLEAR_SECONDS } };
    if (this.thirsty(spot)) return { id: 'water', hint: 'water', effect: { kind: 'water', duration: 0.5 } };
    if (needsCure(spot) && purse.count('fertilizer') > 0) return { id: 'fertilize', hint: 'hoe', effect: { kind: 'clear', duration: 0.5 } };
    return { id: 'look', hint: null };
  }

  followUp(name, index, actor = PLAYER) {
    const next = FOLLOW_UP[name];
    return next && this.actionFor(index, actor).id === next ? next : null;
  }

  rent(index, now, choice, actor) {
    const offer = FARMING.leases[Number(String(choice).slice(LEASE_CHOICE.length))];
    if (!offer) return null;
    const bed = bedOf(index);
    const renew = this.leases.holds(bed, actor, now);
    const lease = this.leases.rent(bed, actor, offer, this.ledger.purse(actor), now);
    if (lease === null) return `Luống của ${this.nameOf(this.leases.holder(bed, now).owner)} rồi!`;
    if (lease === false) return notEnough(leasePrice(offer, bed));
    return `📜 ${renew ? 'Gia hạn' : 'Thuê luống'} xong, còn ${durationText(lease.until - now)}`;
  }

  leaseAction(bed, actor = PLAYER) {
    const lease = this.leases.holder(bed, gameNow());
    if (!lease) return { id: 'rent', hint: 'hand', choices: { title: 'Thuê luống', options: leaseOptions(bed), menu: true } };
    if (lease.owner !== actor) return { id: 'look', hint: null };
    return { id: 'rent', hint: 'hand', choices: { title: 'Gia hạn luống', options: leaseOptions(bed, true), menu: true } };
  }

  signLease(bed, actor, offer) {
    const purse = this.ledger.purse(actor);
    return this.leases.rent(bed, actor, FARMING.leases[offer] ?? FARMING.leases[0], purse, gameNow());
  }

  stakeLabel(bed, now) {
    const lease = this.leases.holder(bed, now);
    if (!lease) return null;
    return lease.owner === PLAYER ? `Còn ${countdownText(lease.until - now)}` : `Luống của ${this.nameOf(lease.owner)}`;
  }

  label(index, now) {
    if (this.spots[index].stage !== 0) return null;
    const lease = this.leases.holder(bedOf(index), now);
    if (lease?.owner !== PLAYER || lease.until - now >= DAY_MINUTES) return null;
    return `Còn ${countdownText(lease.until - now)}`;
  }

  act(name, index, now, choice, actor = PLAYER) {
    this.changed = false;
    if (name === 'rent' || String(choice).startsWith(LEASE_CHOICE)) return this.rent(index, now, choice, actor);
    if (name === 'plant' && !this.leases.holds(bedOf(index), actor, now)) return 'Phải thuê luống này trước!';
    const spot = this.spots[index];
    const shared = name === 'clear' && spot?.stage === SPENT;
    const action = spot && spot.stage > 0 && spot.owner !== actor && !shared ? ACTIONS.look : ACTIONS[name];
    if (!action || !spot) return null;
    const before = JSON.stringify(spot);
    const reply = action(spot, now, this, choice, actor);
    this.changed = JSON.stringify(spot) !== before;
    if (this.changed) this.save();
    return reply;
  }
}

const TIMER_REACH = 2.6;

const STAGES = [
  (b) => b.add(shapes.cylinder(0.15, 0.17, 0.02, 12), C.hole, { p: [0, 0.004, 0] }),
  (b, rand) => mound(b, rand, 3),
  (b, rand) => {
    mound(b, rand);
    b.limb([0, 0.02, 0], [0, 0.2, 0], 0.016, C.stem, { capsule: false, seg: 5 });
    for (const side of [-1, 1]) {
      b.add(shapes.ico(0.07, 0), C.leafLight, { p: [side * 0.065, 0.21, 0], s: [1, 0.3, 0.55], r: [0, 0, side * 0.35], flat: true });
    }
  },
];

const tint = new THREE.Color();

function weakness(plant) {
  return plant.stage >= SHAPED_FROM ? Math.min(plant.missed, 5) / 5 : 0;
}

function tintOf(plant) {
  const w = weakness(plant);
  return tint.setRGB(1, 1 - 0.12 * w, 1 - 0.45 * w);
}

function yawOf(spot, plant) {
  if (!CROPS[plant.crop]?.aligned) return spot.yaw;
  return Math.atan2(spot.ux, spot.uz) + (spot.yaw > Math.PI ? 0 : Math.PI);
}

function modelKey(stage, crop, variety) {
  return stage < SHAPED_FROM ? `base:${stage}` : `${crop}:${variety}:${stage}`;
}

const STAKE_BOARD_Y = 0.78;
const position = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const scale = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const euler = new THREE.Euler();
const cropMatrix = new THREE.Matrix4();
const cropNormal = new THREE.Matrix3();
const cropTint = new THREE.Color();
const cropPoint = new THREE.Vector3();
let hiddenMaterial = null;
const modelGeometries = new Map();

function modelGeometry(key, build) {
  if (!modelGeometries.has(key)) {
    const b = new Batch();
    build(b);
    modelGeometries.set(key, b.geometry());
  }
  return modelGeometries.get(key);
}

const instanceKey = (mesh, k) => `${mesh.id}:${mesh.instanceMatrix.array.subarray(k * 16, k * 16 + 16).join(',')}:${mesh.instanceColor ? mesh.instanceColor.array.subarray(k * 3, k * 3 + 3).join(',') : ''}`;

function instanceBlock(mesh, k) {
  const { position: points, normal, color } = mesh.geometry.attributes;
  const positions = new Float32Array(points.count * 3);
  const normals = new Float32Array(points.count * 3);
  const colors = new Float32Array(points.count * 3);
  mesh.getMatrixAt(k, cropMatrix);
  cropNormal.getNormalMatrix(cropMatrix);
  if (mesh.instanceColor) mesh.getColorAt(k, cropTint);
  else cropTint.setRGB(1, 1, 1);
  for (let i = 0, at = 0; i < points.count; i++, at += 3) {
    cropPoint.fromBufferAttribute(points, i).applyMatrix4(cropMatrix).toArray(positions, at);
    cropPoint.fromBufferAttribute(normal, i).applyMatrix3(cropNormal).normalize().toArray(normals, at);
    colors[at] = color.getX(i) * cropTint.r;
    colors[at + 1] = color.getY(i) * cropTint.g;
    colors[at + 2] = color.getZ(i) * cropTint.b;
  }
  return { positions, normals, colors };
}

function mergeBlocks(blocks) {
  const geometry = new THREE.BufferGeometry();
  const total = blocks.reduce((sum, block) => sum + block.positions.length, 0);
  if (!total) return geometry;
  const positions = new Float32Array(total);
  const normals = new Float32Array(total);
  const colors = new Float32Array(total);
  let at = 0;
  for (const block of blocks) {
    positions.set(block.positions, at);
    normals.set(block.normals, at);
    colors.set(block.colors, at);
    at += block.positions.length;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}
const RIPE_ICON = { scale: 0.42, lift: 0.4 };
const CURE_ICON = '💊';
let ripeMaterial = null;
let cureMaterial = null;

class FarmView {
  constructor(spots, state, field) {
    this.spots = spots;
    this.state = state;
    this.field = field;
    this.beds = bedsOf(field);
    this.holes = this.beds.reduce((sum, bed) => sum + BEDS[bed].holes, 0);
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.clickables = [];
    this.slots = [];
    this.planted = new Map();
    this.anims = new Map();
    this.buildField();
    this.models = new Map();
    const addModel = (key, build, options) => this.models.set(key, this.instanced(key, build, options));
    STAGES.forEach((build, stage) => addModel(modelKey(stage), (b) => build(b, makeRandom(100 + stage))));
    for (const [id, crop] of Object.entries(CROPS)) {
      crop.varieties.forEach((variety, v) => {
        for (let stage = SHAPED_FROM; stage <= SPENT; stage++) {
          addModel(modelKey(stage, id, v), (b) => CROP_MODELS[id](b, stage, variety), { tinted: true, shadow: !LOW_POWER });
        }
      });
    }
    hiddenMaterial ??= new THREE.MeshBasicMaterial({ visible: false });
    for (const mesh of this.models.values()) mesh.material = hiddenMaterial;
    this.crops = [true, false].map((shadow) => this.cropBatch(shadow));
    this.wet = this.instanced('wet', (b) => b.add(shapes.cylinder(0.22, 0.22, 0.012, 16), C.wet, { p: [0, 0.006, 0] }), { shadow: false, click: false });
    this.drops = this.instanced(
      'drops',
      (b) => {
        b.add(shapes.sphere(0.065, 10, 8), C.drop, { p: [0, 0, 0] });
        b.add(shapes.cone(0.062, 0.12, 10), C.drop, { p: [0, 0.075, 0] });
      },
      { shadow: false, click: false },
    );
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.306, 0.36, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.renderOrder = 3;
    this.ring.visible = false;
    this.group.add(this.ring);
    for (const child of this.group.children) {
      if (child === this.drops || child === this.ring) continue;
      child.updateMatrix();
      child.matrixAutoUpdate = false;
    }
    this.ripeIcons = new THREE.Group();
    this.cureIcons = new THREE.Group();
    this.group.add(this.ripeIcons, this.cureIcons);
    this.buildStakes();
    this.refresh();
  }

  placeIcons(group, material, indices) {
    const icons = group.children;
    while (icons.length < indices.length) {
      const sprite = new THREE.Sprite(material);
      sprite.scale.setScalar(RIPE_ICON.scale);
      sprite.renderOrder = 6;
      group.add(sprite);
    }
    icons.forEach((sprite, k) => {
      const index = indices[k];
      sprite.visible = index !== undefined;
      if (!sprite.visible) return;
      const spot = this.spots[index];
      sprite.position.set(spot.x, spot.y + plantTop(this.state.spots[index]) * spot.scale + RIPE_ICON.lift, spot.z);
    });
  }

  buildStakes() {
    const marker = (build) => {
      const b = new Batch();
      build(b);
      const mesh = new THREE.InstancedMesh(b.geometry(), vertexMaterial(), this.beds.length);
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
      this.clickables.push(mesh);
      return mesh;
    };
    this.stakes = marker((b) => {
      b.add(shapes.box(0.1, 0.85, 0.1), 0x8a5a2b, { p: [0, 0.425, 0] });
      b.add(shapes.box(0.42, 0.28, 0.05), 0xc9a26a, { p: [0, STAKE_BOARD_Y, 0] });
    });
    const flag = (color) => marker((b) => b.add(shapes.box(0.34, 0.22, 0.03), color, { p: [0, STAKE_BOARD_Y, -0.03] }));
    this.flags = flag(C.mine);
    this.takenFlags = flag(C.taken);
    this.stakeBeds = [];
    this.flagBeds = [];
    this.takenBeds = [];
    this.stakeKey = null;
    this.stakeAt = 0;
  }

  refreshStakes() {
    const now = gameNow();
    const leases = this.state.leases;
    const holders = this.beds.map((bed) => leases.holder(bed, now));
    const key = holders.map((lease) => lease?.owner ?? '-').join('|');
    if (key === this.stakeKey) return;
    this.stakeKey = key;
    this.stakeBeds = [];
    this.flagBeds = [];
    this.takenBeds = [];
    this.beds.forEach((bed, k) => {
      const { x, z } = signPoint(bed);
      matrix.makeRotationY(BEDS[bed].heading).setPosition(x, 0, z);
      this.stakes.setMatrixAt(this.stakeBeds.length, matrix);
      this.stakeBeds.push(bed);
      const lease = holders[k];
      if (!lease) return;
      const [mesh, beds] = lease.owner === PLAYER ? [this.flags, this.flagBeds] : [this.takenFlags, this.takenBeds];
      mesh.setMatrixAt(beds.length, matrix);
      beds.push(bed);
    });
    for (const [mesh, beds] of [[this.stakes, this.stakeBeds], [this.flags, this.flagBeds], [this.takenFlags, this.takenBeds]]) {
      mesh.count = beds.length;
      mesh.visible = beds.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
  }

  decal(geometry, material, layer) {
    const mesh = groundDecal(geometry, material, layer);
    this.group.add(mesh);
    this.clickables.push(mesh);
  }

  buildField() {
    const info = FIELD_OF[this.field];
    const soil = soilMaterial();
    for (const patch of info.soil) this.decal(raggedPatch(patch.x0, patch.z0, patch.x1, patch.z1, patch.seed), soil, GROUND_LAYER.field);
    const earth = earthMaterial();
    for (const path of info.paths) this.decal(roundedRectGeometry(path.x0, path.z0, path.x1, path.z1, path.radius), earth, GROUND_LAYER.earth);
    const b = new Batch();
    this.addBeds(b);
    for (const { x, z } of info.jars) this.jar(b, x, z);
    const rand = makeRandom(info.seed);
    for (const [x, z] of info.trees) roundTree(b, rand, { x, z, h: 4 + Math.floor(rand() * 2) });
    const mesh = b.mesh();
    this.group.add(mesh);
    this.clickables.push(mesh);
  }

  addBeds(b) {
    const list = this.beds.map((bed) => BEDS[bed]);
    const beds = new THREE.Mesh(bedsGeometry(list), vertexMaterial());
    beds.castShadow = true;
    beds.receiveShadow = true;
    this.group.add(beds);
    this.clickables.push(beds);
    for (const bed of list) {
      const rand = makeRandom(bed.seed + 57);
      for (let i = 0; i < 26; i++) {
        const u = -0.3 + rand() * (bed.length + 0.6);
        const side = rand() < 0.5 ? -1 : 1;
        const { x, z } = bedPoint(bed, u, bed.shape.offset(bed.s0 + u) + side * (0.38 + rand() * 0.28));
        const r = 0.03 + rand() * 0.035;
        b.add(shapes.ico(r, 0), CLODS[i % CLODS.length], { p: [x, r * 0.4, z], s: [1.3, 0.7, 1.1], r: [0, rand() * 3, 0], flat: true });
      }
      for (let i = 0; i < 3; i++) {
        const u = rand() * bed.length;
        const { x, z } = bedPoint(bed, u, (rand() < 0.5 ? -1 : 1) * (0.75 + rand() * 0.6));
        for (let k = 0; k < 4; k++) {
          const a = rand() * Math.PI * 2;
          b.add(shapes.cone(0.018, 0.1 + rand() * 0.08, 4), WEEDS[k % WEEDS.length], {
            p: [x + Math.cos(a) * 0.04, 0.05, z + Math.sin(a) * 0.04],
            r: [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4],
            flat: true,
          });
        }
      }
    }
  }

  jar(b, x, z) {
    const profile = [[0, 0], [0.28, 0], [0.4, 0.15], [0.45, 0.38], [0.38, 0.62], [0.29, 0.72], [0.32, 0.78]];
    b.add(shapes.lathe(profile, 14), C.jar, { p: [x, 0, z] });
    b.add(shapes.cylinder(0.29, 0.29, 0.02, 14), C.water, { p: [x, 0.7, z] });
  }

  cropBatch(shadow) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), cropMaterial());
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.raycast = () => {};
    mesh.userData.key = '';
    mesh.userData.blocks = new Map();
    this.group.add(mesh);
    return mesh;
  }

  mergeCrops() {
    for (const batch of this.crops) {
      const keys = [];
      const owners = [];
      for (const mesh of this.models.values()) {
        if (mesh.castShadow !== batch.castShadow) continue;
        for (let k = 0; k < mesh.count; k++) {
          keys.push(instanceKey(mesh, k));
          owners.push([mesh, k]);
        }
      }
      const key = keys.join('|');
      if (key === batch.userData.key) continue;
      const cached = batch.userData.blocks;
      const blocks = new Map();
      keys.forEach((blockKey, i) => blocks.set(blockKey, cached.get(blockKey) ?? blocks.get(blockKey) ?? instanceBlock(...owners[i])));
      batch.userData.key = key;
      batch.userData.blocks = blocks;
      batch.geometry.dispose();
      batch.geometry = mergeBlocks(keys.map((blockKey) => blocks.get(blockKey)));
      batch.visible = keys.length > 0;
    }
  }

  instanced(key, build, { shadow = true, click = true, tinted = false } = {}) {
    const mesh = new THREE.InstancedMesh(modelGeometry(key, build), vertexMaterial(), this.holes);
    if (tinted) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.holes * 3).fill(1), 3);
    mesh.count = 0;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(mesh);
    if (click) this.clickables.push(mesh);
    return mesh;
  }

  place(mesh, indices, transform) {
    indices.forEach((index, k) => {
      transform(this.spots[index], this.state.spots[index]);
      mesh.setMatrixAt(k, matrix.compose(position, rotation, scale));
    });
    if (transform === this.plantTransform) {
      this.planted.set(mesh, indices);
      indices.forEach((index, k) => {
        this.slots[index] = { mesh, k };
        if (mesh.instanceColor) mesh.setColorAt(k, tintOf(this.state.spots[index]));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    mesh.count = indices.length;
    mesh.visible = indices.length > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingSphere = null;
  }

  refresh() {
    this.refreshStakes();
    const lists = new Map();
    const wet = [];
    const thirsty = [];
    const ripe = [];
    const cure = [];
    this.state.spots.forEach((spot, i) => {
      if (fieldOf(i) !== this.field) return;
      const key = modelKey(spot.stage, spot.crop, spot.variety);
      if (!lists.has(key)) lists.set(key, []);
      lists.get(key).push(i);
      if (spot.watered) wet.push(i);
      if (this.state.thirsty(spot)) thirsty.push(i);
      if (spot.stage === RIPE && spot.owner === PLAYER) ripe.push(i);
      if (needsCure(spot) && spot.owner === PLAYER) cure.push(i);
    });
    ripeMaterial ??= badgeMaterial('🧺');
    cureMaterial ??= badgeMaterial(CURE_ICON);
    this.placeIcons(this.ripeIcons, ripeMaterial, ripe);
    this.placeIcons(this.cureIcons, cureMaterial, cure);
    for (const [key, mesh] of this.models) this.place(mesh, lists.get(key) ?? [], this.plantTransform);
    this.place(this.wet, wet, (spot) => {
      position.set(spot.x, spot.y, spot.z);
      rotation.identity();
      scale.setScalar(1);
    });
    this.place(this.drops, thirsty, (spot, plant) => {
      position.set(spot.x, spot.y + plantTop(plant) * spot.scale + 0.3, spot.z);
      rotation.identity();
      scale.setScalar(1);
    });
    this.mergeCrops();
  }

  plantTransform(spot, plant) {
    position.set(spot.x, spot.y, spot.z);
    rotation.setFromAxisAngle(UP, yawOf(spot, plant));
    const squash = CROPS[plant.crop]?.aligned ? 1 : 1 - 0.35 * weakness(plant);
    scale.set(spot.scale, spot.scale * squash, spot.scale);
  }

  animate(index, kind, duration) {
    if (kind === 'clear') {
      this.anims.set(index, { start: performance.now(), duration: duration * 1000 });
      return;
    }
    if (this.anims.delete(index)) this.refresh();
  }

  wither(index, { start, duration }) {
    const slot = this.slots[index];
    if (this.state.spots[index].stage !== SPENT || !slot) {
      this.anims.delete(index);
      return;
    }
    const p = Math.min(1, (performance.now() - start) / duration);
    const ease = p * p;
    const spot = this.spots[index];
    position.set(spot.x, spot.y - ease * 0.12, spot.z);
    rotation.setFromEuler(euler.set(ease * 0.9, yawOf(spot, this.state.spots[index]), 0, 'YXZ'));
    scale.setScalar(spot.scale * (1 - ease * 0.85));
    slot.mesh.setMatrixAt(slot.k, matrix.compose(position, rotation, scale));
    slot.mesh.instanceMatrix.needsUpdate = true;
  }

  update(t) {
    if (this.state.tick(gameNow())) this.refresh();
    if (t >= this.stakeAt) {
      this.stakeAt = t + 1;
      this.refreshStakes();
    }
    for (const [index, anim] of this.anims) this.wither(index, anim);
    if (this.anims.size) this.mergeCrops();
    this.drops.position.y = Math.sin(t * 3) * 0.05;
    if (ripeMaterial) ripeMaterial.opacity = 0.35 + 0.65 * Math.abs(Math.sin(t * 3.2));
    if (this.ring.visible) this.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
  }

  bedOf(mesh, instanceId) {
    if (instanceId == null) return null;
    if (mesh === this.stakes) return this.stakeBeds[instanceId] ?? null;
    if (mesh === this.flags) return this.flagBeds[instanceId] ?? null;
    if (mesh === this.takenFlags) return this.takenBeds[instanceId] ?? null;
    return null;
  }

  spotOf(mesh, instanceId) {
    if (instanceId == null) return null;
    return this.planted.get(mesh)?.[instanceId] ?? null;
  }

  hide() {
    this.anims.clear();
    this.highlight(null);
  }

  highlight(spot) {
    this.ring.visible = !!spot;
    if (spot) this.ring.position.set(spot.x, spot.y + 0.02, spot.z);
  }
}

export function createFarm({ ledger, nameOf, nav }) {
  const spots = layoutSpots();
  const state = new FarmState(spots.length, { ledger, nameOf });
  const claims = new Map();
  const bedClaims = new Map();
  const takenIn = (map, key, who) => {
    const claimant = map.get(key);
    return !!claimant && claimant !== who;
  };
  const holderOfJob = (job) => (job.action === 'lease' ? [bedClaims, job.bed] : [claims, job.index]);
  const holderOfTarget = (target) => (target.stake !== undefined ? [bedClaims, target.stake] : [claims, target.index]);
  const built = {};
  const views = {};
  let lastTick = 0;

  let quiet = false;
  const refreshAll = () => {
    if (quiet) return;
    for (const view of Object.values(views)) view?.refresh();
  };
  const viewOf = (index) => views[fieldOf(index)];

  const placed = (index, action) => {
    if (!action.effect) return action;
    const spot = spots[index];
    const height = plantTop(state.spots[index]) * spot.scale;
    const where = { groundY: spot.y, at: { x: spot.x, y: spot.y, z: spot.z }, height };
    const effect = { ...action.effect, ...where };
    if (effect.then) effect.then = { ...effect.then, ...where, height: Math.min(height, 0.15) };
    return { ...action, effect };
  };

  const tick = () => {
    const changed = state.tick(gameNow());
    if (changed) refreshAll();
    return changed;
  };

  function leaseOffer(purse, seed, bed) {
    const horizon = growDays(seed) * VILLAGER.leaseCycles;
    const budget = purse.money - VILLAGER.leaseReserve;
    let pick = -1;
    FARMING.leases.forEach((offer, i) => {
      if (leasePrice(offer, bed) <= budget && (i === 0 || offer.days <= horizon)) pick = i;
    });
    if (pick < 0 && purse.money >= leasePrice(FARMING.leases[0], bed)) pick = 0;
    return pick;
  }

  function leaseBed(bed, purse, seed) {
    if (bed === undefined) return null;
    const offer = leaseOffer(purse, seed, bed);
    if (offer < 0) return null;
    const profit = leaseProfit({ holes: BEDS[bed].holes, offer: FARMING.leases[offer], priceOf: trade.quoteFor });
    return profit > 0 ? { action: 'lease', bed, offer, profit, index: FIRST_SPOT[bed], stand: bedHead(bed) } : null;
  }

  function renewDue(worker, beds, want) {
    const now = gameNow();
    const holes = beds.reduce((sum, held) => sum + BEDS[held].holes, 0);
    return beds.find((held) => state.leases.holder(held, now).until - now < VILLAGER.renewBefore * DAY_MINUTES && holes - BEDS[held].holes < want && !takenIn(bedClaims, held, worker.id));
  }

  function renewJob(worker, beds, purse, seed, want) {
    const bed = renewDue(worker, beds, want);
    const job = leaseBed(bed, purse, seed);
    if (!job) return null;
    const left = purse.money - leasePrice(FARMING.leases[job.offer], bed);
    return renewWorth({ seeds: purse.total('seed'), left, reserve: studyReserve(!!worker.seated), holes: BEDS[bed].holes }) ? job : null;
  }

  function holdingsOf(actor, beds) {
    let owned = 0;
    let ripe = 0;
    let open = 0;
    state.spots.forEach((plant, index) => {
      if (plant.stage === 0) {
        if (beds.includes(bedOf(index))) open += 1;
      } else if (plant.owner === actor) {
        owned += 1;
        if (plant.stage === RIPE) ripe += 1;
      }
    });
    return { owned, ripe, open };
  }

  function openBed(actor, from, shortfall) {
    const gap = (bed) => {
      const mid = bedPoint(BEDS[bed], BEDS[bed].length / 2, 0);
      return Math.hypot(mid.x - from.x, mid.z - from.z);
    };
    const open = state.leases.free(gameNow()).filter((bed) => BEDS[bed].holes <= shortfall * 2 && !takenIn(bedClaims, bed, actor));
    return open.sort((a, b) => gap(a) - gap(b))[0];
  }

  function leaseCash(worker) {
    const want = holesWanted(worker.farmFunds());
    const beds = state.leases.heldBy(worker.id, gameNow());
    const renew = renewDue(worker, beds, want);
    if (renew !== undefined) return leasePrice(FARMING.leases[0], renew);
    const { owned, open } = holdingsOf(worker.id, beds);
    const bed = owned + open < want ? openBed(worker.id, worker.position, want - owned - open) : undefined;
    return bed === undefined ? 0 : leasePrice(FARMING.leases[0], bed);
  }

  const profitAt = (plant, action) => tendProfit(action, { fruits: varietyOf(plant).fruits, price: action === 'harvest' ? bestQuote(plant.crop) : trade.quoteFor(plant.crop), missed: plant.missed });

  function jobsFor(worker, seedChoice) {
    const purse = ledger.purse(worker.id);
    const produceRate = trade.payRate('produce');
    let fertilizer = purse.count('fertilizer');
    const found = [];
    const consider = (index, action, rank, profit, choice) => {
      if (!(profit > 0) || (ENERGY.costs[action] ?? 0) > purse.energy) return false;
      const claimant = claims.get(index);
      if (claimant && claimant !== worker.id) return false;
      const spot = spots[index];
      const score = rank * 1000 + Math.hypot(spot.x - worker.position.x, spot.z - worker.position.z) + Math.random() * 6;
      found.push({ index, action, choice, score, profit });
      return true;
    };
    state.spots.forEach((plant, index) => {
      if (plant.stage === SPENT && plant.owner !== worker.id) {
        consider(index, 'clear', 3.5, clearProfit(MIND.clearShare.other, produceRate));
        return;
      }
      if (plant.stage === 0 || plant.owner !== worker.id) return;
      if (plant.stage === RIPE) consider(index, 'harvest', 0, profitAt(plant, 'harvest'));
      else if (plant.stage === SPENT) consider(index, 'clear', 1, clearProfit(MIND.clearShare.own, produceRate));
      else if (state.thirsty(plant)) consider(index, 'water', 2, profitAt(plant, 'water'));
      else if (fertilizer > 0 && plant.missed > 0 && consider(index, 'fertilize', 3, profitAt(plant, 'fertilize'))) fertilizer -= 1;
    });
    const byScore = () => found.sort((a, b) => a.score - b.score);
    const rankLease = (job, rank) => {
      if (job) found.push({ ...job, score: rank * 1000 + Math.hypot(job.stand.x - worker.position.x, job.stand.z - worker.position.z) });
    };
    const want = holesWanted(worker.farmFunds());
    const beds = state.leases.heldBy(worker.id, gameNow());
    rankLease(renewJob(worker, beds, purse, seedChoice, want), 2.5);
    const stock = Object.keys(CROPS)
      .map((crop) => ({ crop, left: purse.count(seedId(crop)), price: trade.quoteFor(crop) }))
      .filter(({ left }) => left > 0)
      .sort((a, b) => cropProfitPerDay(b.crop, b.price) - cropProfitPerDay(a.crop, a.price));
    state.spots.forEach((plant, index) => {
      if (plant.stage !== 0 || !beds.includes(bedOf(index))) return;
      const seed = stock.find(({ left }) => left > 0);
      if (seed && consider(index, 'plant', 2.8, sowProfit(seed.crop, seed.price), seed.crop)) seed.left -= 1;
    });
    const { owned, open } = holdingsOf(worker.id, beds);
    if (seedChoice && owned + open < want) rankLease(leaseBed(openBed(worker.id, worker.position, want - owned - open), purse, seedChoice), 4.5);
    return byScore();
  }

  const crew = {
    nav,
    grow: () => tick(),
    changed: () => !!state.changed,
    quietly(run) {
      if (quiet) return run();
      quiet = true;
      try {
        return run();
      } finally {
        quiet = false;
        refreshAll();
      }
    },
    spot: (index) => spots[index],
    standFor: (index, from) => standFor(spots[index], from),
    claim(job, who) {
      const [map, key] = holderOfJob(job);
      map.set(key, who);
    },
    followUp: (action, index, actor) => state.followUp(action, index, actor),
    release(job, who) {
      const [map, key] = holderOfJob(job);
      if (map.get(key) === who) map.delete(key);
    },
    releaseAll(who) {
      for (const map of [claims, bedClaims]) for (const [key, owner] of map) if (owner === who) map.delete(key);
    },
    effectFor(index, action, actor) {
      const planned = state.actionFor(index, actor);
      return planned.id === action ? placed(index, planned).effect ?? null : null;
    },
    act(action, index, choice, actor) {
      const reply = state.act(action, index, gameNow(), choice, actor);
      refreshAll();
      return reply;
    },
    signOf: (bed) => signPoint(bed),
    signLease(bed, actor, offer) {
      const lease = state.signLease(bed, actor, offer);
      refreshAll();
      return lease;
    },
    animate: (index, kind, duration) => viewOf(index)?.animate(index, kind, duration),
    randomPlot(actor) {
      const mine = [];
      state.spots.forEach((plant, index) => {
        if (plant.stage > 0 && plant.owner === actor) mine.push(index);
      });
      return mine.length ? mine[Math.floor(Math.random() * mine.length)] : -1;
    },
    leasedBeds(actor) {
      return state.leases.heldBy(actor, gameNow()).map((bed) => BEDS[bed]);
    },
    plots(actor) {
      return holdingsOf(actor, state.leases.heldBy(actor, gameNow()));
    },
    jobFor(worker, seedChoice) {
      return jobsFor(worker, seedChoice)[0] ?? null;
    },
    leaseCash,
    tripFor(worker, seedChoice) {
      return jobsFor(worker, seedChoice);
    },
  };

  function fieldRegion(field, region) {
    return {
      ...region,
      staticNav: true,
      farmland: true,
      target(hit, from) {
        const bed = views[field]?.bedOf(hit.object, hit.instanceId) ?? null;
        if (bed !== null) {
          return { index: FIRST_SPOT[bed], stake: bed, ...signPoint(bed), stand: bedHead(bed) };
        }
        const index = views[field]?.spotOf(hit.object, hit.instanceId) ?? spotAt(spots, hit.point);
        if (index == null || index < 0 || fieldOf(index) !== field) return null;
        const spot = spots[index];
        return { index, x: spot.x, z: spot.z, stand: standFor(spot, from) };
      },
      actionFor(target) {
        if (takenIn(...holderOfTarget(target), PLAYER)) return { id: 'busy', hint: null };
        if (target.stake !== undefined) return state.leaseAction(target.stake);
        return placed(target.index, state.actionFor(target.index));
      },
      followUp(action, target) {
        return target.stake !== undefined ? null : state.followUp(action, target.index);
      },
      hold(target) {
        const [map, key] = holderOfTarget(target);
        if (takenIn(map, key, PLAYER)) return false;
        map.set(key, PLAYER);
        return true;
      },
      timeLeft(target) {
        return target.stake !== undefined ? null : state.timeLeft(target.index, gameNow());
      },
      labelOf(target) {
        if (target.stake !== undefined) return state.stakeLabel(target.stake, gameNow());
        return state.label(target.index, gameNow());
      },
      growth(target) {
        return target.stake !== undefined ? null : state.growth(target.index, gameNow());
      },
      nearbyTarget(position) {
        const now = gameNow();
        let best = -1;
        let bestDistance = TIMER_REACH;
        state.spots.forEach((plant, index) => {
          if (plant.owner !== PLAYER || fieldOf(index) !== field || state.timeLeft(index, now) == null) return;
          const distance = Math.hypot(spots[index].x - position.x, spots[index].z - position.z);
          if (distance < bestDistance) {
            best = index;
            bestDistance = distance;
          }
        });
        return best < 0 ? null : { index: best, x: spots[best].x, z: spots[best].z };
      },
      topOf(target) {
        if (target.stake !== undefined) return new THREE.Vector3(target.x, 1.15, target.z);
        const spot = spots[target.index];
        return new THREE.Vector3(spot.x, spot.y + plantTop(state.spots[target.index]) * spot.scale + 0.18, spot.z);
      },
      act(action, target, choice) {
        if (takenIn(...holderOfTarget(target), PLAYER)) {
          state.changed = false;
          return target.stake !== undefined ? BUSY_BED : BUSY_HOLE;
        }
        const reply = state.act(action, target.index, gameNow(), choice);
        refreshAll();
        return reply;
      },
      didChange() {
        return !!state.changed;
      },
      highlight(target) {
        views[field]?.highlight(target && target.stake === undefined ? spots[target.index] : null);
      },
      animate(target, kind, duration) {
        viewOf(target.index)?.animate(target.index, kind, duration);
      },
      load() {
        if (built[field]) built[field].refresh();
        else built[field] = new FarmView(spots, state, field);
        const view = built[field];
        views[field] = view;
        return {
          group: view.group,
          clickables: view.clickables,
          update: (t) => view.update(t),
          dispose: () => {
            view.hide();
            views[field] = null;
          },
        };
      },
    };
  }

  const [main, ...extraRegions] = FIELDS.map((info) =>
    fieldRegion(info.id, { id: info.region, name: info.name, bounds: info.bounds, obstacles: fieldObstacles(info.id) }),
  );

  return Object.assign(main, {
    crew,
    extraRegions,
    tick() {
      const now = performance.now();
      if (now - lastTick < 500) return false;
      lastTick = now;
      tick();
      return true;
    },
    leasesOf(actor) {
      const now = gameNow();
      return state.leases.heldBy(actor, now).map((bed) => ({
        bed,
        place: bedPlace(bed),
        left: state.leases.holder(bed, now).until - now,
        point: bedHead(bed),
        needs: bedNeeds(state.spots.slice(FIRST_SPOT[bed], FIRST_SPOT[bed] + BEDS[bed].holes), actor),
      }));
    },
    chores(actor = PLAYER, at = null) {
      const now = gameNow();
      const found = new Map();
      state.spots.forEach((plant, index) => {
        if (plant.owner !== actor) return;
        const bed = bedOf(index);
        if (!state.leases.holds(bed, actor, now)) return;
        const kind = plant.stage === RIPE ? 'ripe' : state.thirsty(plant) ? 'water' : null;
        if (!kind) return;
        const key = `${kind}:${bed}`;
        if (!found.has(key)) found.set(key, { key, kind, bed, crops: [], here: standsAt(bed, at), place: bedPlace(bed), point: bedHead(bed) });
        const crops = found.get(key).crops;
        const name = cropOf(plant).name;
        if (!crops.includes(name)) crops.push(name);
      });
      return [...found.values()];
    },
  });
}
