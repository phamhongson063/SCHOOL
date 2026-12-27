import * as THREE from 'three';
import { Batch, freeze, shapes, toonMaterial } from './toon.js';
import { GROUND_LAYER, earthMaterial, groundDecal, roundedRectGeometry } from './scenery.js';
import { idleKeeper, keeperNPC, plaqueBoard, showKeeper } from './village.js';
import { createAttention } from './attention.js';
import { claimHold, createSlotClaims, lineSlots } from './blessingSpots.js';
import { createLanternGlow } from './lanternGlow.js';
import { pooledLight } from './lightPool.js';
import { boarOnDuty } from './keeperShift.js';
import { BOAR_DESK } from './boarRules.js';
import { GILT, LACQUER_BRIGHT, STONE, STONE_DARK, TIMBER, TIMBER_DARK } from './palette.js';

const SELLER_LOOK = { shirt: 0x7a5236, pants: 0x2f2a26, skin: 0xd9a47a, style: 'toc', hairColor: 0x2a2420, iris: 0x3a2214 };
const SELLER_MODEL = 'worker-brown';
const VIEW_DISTANCE = 90;
const SELLER_DISTANCE = 60;
const FACING = Math.PI / 2;
const STALL = { ahead: 0.55, width: 1.4, depth: 0.5, height: 0.78 };
const POST = { side: 0.95, height: 3 };
const SIGN_Y = 2.72;
const LANTERN = { y: 2.2, ahead: 0.12, color: 0xffd9a0, glow: 0.9 };
const LAMP = { color: 0xffd29a, intensity: 16, distance: 9, height: 2.5, ahead: 1.2 };
const PATCH = { back: 0.8, front: 2.4, side: 1.5 };
const QUEUE = [
  { reach: BOAR_DESK.reach, offsets: [-0.9, 0, 0.9] },
  { reach: BOAR_DESK.reach + 1.1, offsets: [-1.2, 0, 1.2] },
];

export const boarDeskObstacles = () => [
  { minX: BOAR_DESK.x - 0.3, maxX: BOAR_DESK.x + STALL.ahead + STALL.depth / 2, minZ: BOAR_DESK.z - POST.side - 0.08, maxZ: BOAR_DESK.z + POST.side + 0.08, minY: 0, maxY: POST.height },
];

const lanternSpots = () => [-1, 1].map((side) => new THREE.Vector3(side * POST.side, LANTERN.y, LANTERN.ahead));

function stallMesh() {
  const b = new Batch();
  const { width: w, depth: d, height: h, ahead } = STALL;
  b.group([0, 0, ahead], [0, 0, 0], () => {
    b.add(shapes.rounded(w, 0.06, d, 0.025), TIMBER, { p: [0, h - 0.03, 0] });
    b.add(shapes.box(w - 0.04, 0.34, 0.02), LACQUER_BRIGHT, { p: [0, h - 0.21, d / 2 + 0.005] });
    b.add(shapes.box(w - 0.04, 0.03, 0.025), GILT, { p: [0, h - 0.045, d / 2 + 0.01] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(shapes.box(0.07, h - 0.06, 0.07), TIMBER_DARK, { p: [sx * (w / 2 - 0.07), (h - 0.06) / 2, sz * (d / 2 - 0.07)] });
    b.add(shapes.cylinder(0.17, 0.13, 0.14, 12), TIMBER_DARK, { p: [-0.42, h + 0.07, 0] });
    for (const [x, y, z, r] of [[-0.48, 0.16, 0.03, 0.07], [-0.36, 0.16, 0.04, 0.065], [-0.42, 0.17, -0.06, 0.07], [-0.42, 0.24, 0, 0.06]]) b.add(shapes.ico(r), y > 0.2 ? STONE_DARK : STONE, { p: [x, h + y, z], flat: true });
    b.add(shapes.rounded(0.34, 0.09, 0.22, 0.02), TIMBER_DARK, { p: [0.36, h + 0.045, 0] });
    for (const [x, turn] of [[0.29, -0.12], [0.36, 0.05], [0.43, 0.16]]) b.add(shapes.box(0.08, 0.012, 0.16), GILT, { p: [x, h + 0.1, 0], r: [0, turn, 0] });
  });
  for (const side of [-1, 1]) {
    b.add(shapes.cylinder(0.055, 0.07, POST.height, 8), TIMBER_DARK, { p: [side * POST.side, POST.height / 2, 0] });
    b.add(shapes.sphere(0.08, 8, 6), GILT, { p: [side * POST.side, POST.height + 0.04, 0] });
  }
  b.add(shapes.box(POST.side * 2 + 0.3, 0.09, 0.09), TIMBER_DARK, { p: [0, POST.height - 0.02, 0] });
  const mesh = b.mesh();
  mesh.castShadow = true;
  return mesh;
}

function lanternMesh(material) {
  const b = new Batch();
  for (const { x, y, z } of lanternSpots()) b.add(shapes.sphere(0.15, 12, 9), LANTERN.color, { p: [x, y, z], s: [1, 1.15, 1] });
  return b.mesh(material, { shadow: false });
}

export function createBoarDesk(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const at = new THREE.Vector3(BOAR_DESK.x, 0, BOAR_DESK.z);
  const stand = new THREE.Vector3(BOAR_DESK.x + BOAR_DESK.reach, 0, BOAR_DESK.z);

  const patch = groundDecal(roundedRectGeometry(at.x - PATCH.back, at.z - PATCH.side, at.x + PATCH.front, at.z + PATCH.side, 0.5), earthMaterial(), GROUND_LAYER.earth);
  freeze(patch);

  const booth = new THREE.Group();
  booth.position.copy(at);
  booth.rotation.y = FACING;
  const lanternMaterial = toonMaterial({ vertexColors: true, emissive: LANTERN.color, emissiveIntensity: 0 });
  const sign = plaqueBoard(['VÉ SĂN HEO']);
  sign.mesh.position.set(0, SIGN_Y, 0.06);
  booth.add(stallMesh(), lanternMesh(lanternMaterial), sign.mesh);
  freeze(booth);

  const glow = createLanternGlow(lanternSpots().map((spot) => ({ position: booth.localToWorld(spot), tint: LANTERN.color, intensity: 0.6 })), { rays: false });
  const lamp = pooledLight(LAMP.color, 0, LAMP.distance, 2);
  lamp.position.set(at.x + LAMP.ahead, LAMP.height, at.z);

  const npc = keeperNPC(SELLER_LOOK, SELLER_MODEL);
  const seller = npc.walker.group;
  seller.position.copy(at);
  seller.rotation.y = FACING;
  root.add(patch, booth, glow.object, lamp, seller);
  const attention = createAttention(seller);
  const claims = createSlotClaims(lineSlots(BOAR_DESK, FACING, QUEUE));
  let clock = 0;
  let nearby = false;
  let present = false;

  return {
    root,
    at,
    stand,
    attend: attention.attend,
    release: attention.release,
    get clickables() {
      if (!nearby) return [];
      return present ? [booth, seller] : [booth];
    },
    owns(object) {
      for (let node = object; node; node = node.parent) if (node === booth || node === seller) return true;
      return false;
    },
    spotFor(id, from, speed) {
      const slot = claims.claim(id, clock, claimHold(from, at, speed));
      return new THREE.Vector3(slot.x, 0, slot.z);
    },
    leaveSpot: (id) => claims.release(id),
    say(text, seconds = 1.8) {
      npc.bubble.show(text, seconds, clock);
    },
    update(t, camera, night, minutes) {
      clock = t;
      const distance = camera.position.distanceTo(at);
      nearby = distance < VIEW_DISTANCE;
      present = boarOnDuty(minutes);
      root.visible = nearby;
      const shown = distance < SELLER_DISTANCE && present;
      showKeeper(npc, shown);
      if (!nearby) return;
      lanternMaterial.emissiveIntensity = night * LANTERN.glow;
      lamp.intensity = night * LAMP.intensity;
      glow.update(t, night);
      attention.update(t);
      if (shown) idleKeeper(npc, t);
    },
  };
}
