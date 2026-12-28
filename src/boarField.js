import * as THREE from 'three';
import { Batch, freeze, shapes, toonMaterial, vertexMaterial } from './toon.js';
import { createBlobShadow } from './groundfx.js';
import { keepCanvas } from './canvasRestore.js';
import { makeRandom } from './random.js';
import { GROUND_LAYER } from './scenery.js';
import { pooledLight } from './lightPool.js';
import { createLanternGlow } from './lanternGlow.js';
import { BOAR } from './config.js';
import { ANSWER_ZONE, BOARDS, BOAR_FIELD, boarRingBoxes, boardPoint, canHitBoar, healthOf, isFallen } from './boarRules.js';
import { createBoarFx } from './boarFx.js';
import { createDamageNumbers } from './boarDamage.js';
import { BOAR_LEGS, boarBodyGeometry, boarLegGeometry } from './boarModel.js';

const VIEW_DISTANCE = 90;
const BOAR_SCALE = 2.185;
const SHADOW_RADIUS = 1.425;
const FONT = '"BIZ UDPGothic", "Hiragino Sans", system-ui, sans-serif';
const FACE = { width: 3.7, height: 1.5, y: 1.55, pixels: [512, 208] };
const MARKS = ['#b8402f', '#2f6ea8', '#3f8a4a', '#7a4a9c'];
const WORD = { width: 3.4, height: 1.06, y: 4.6, pixels: [512, 160] };
const HEALTH = { width: 2.3, height: 0.36, y: 3.15, ahead: 0.9, pixels: [256, 40], edge: 5, pace: 9, order: 2.5, back: 'rgba(20,12,8,0.88)', high: '#4fc04a', half: '#f2c230', low: '#e5392c' };
const POSTS = 16;
const SAND_LAYER = GROUND_LAYER.earth + 0.1;
const BOARD_SCALE = 1.5;
const PLANK_WIDTH = BOAR_FIELD.width / BOARD_SCALE;
const RISE = { seconds: 0.45, gap: 0.08 };
const WOOD = { plank: 0xa9794a, dark: 0x6e4a2c, post: 0x5a3a24, straw: 0xd8b765, strawDark: 0xb08d42, sand: 0xc9a877, line: 0xe8dcc0 };
const LANTERN = { y: 2.98, color: 0xffd9a0, glow: 0.9 };
const LAMP = { color: 0xffd29a, intensity: 135, distance: 39, height: 10.5 };
const FACE_GLOW = 0.6;
const LANE = { color: 0xff3320, faint: 0.24, strong: 0.42 };
const OPEN_RING = { color: 0xffcf2a, fill: [0.12, 0.5], line: [0.35, 1], pace: 13 };
const ZONE = { line: 0.14, fill: 0.2, edge: 0.9 };
const AIM_BOX = [1.3, 1.5, 2.5];
const WOUNDED = { angry: 0.5, limping: 0.2 };
const LIE_SECONDS = 1;
const GHOST = { opacity: 0.25, pace: 9, margin: 0.8, top: 3.75, order: 3 };
const BUNTING = [0xb8402f, 0x2f6ea8, 0xe8dcc0, 0x3f8a4a];

export const boarFieldObstacles = () => {
  const half = BOAR_FIELD.width / 2 + 1.15;
  const boards = BOARDS.map((side, i) => {
    const at = boardPoint(i, 0, BOAR_FIELD.board + 0.15);
    const hx = side.x ? 0.45 : half;
    const hz = side.x ? half : 0.45;
    return { minX: at.x - hx, maxX: at.x + hx, minZ: at.z - hz, maxZ: at.z + hz, minY: 0, maxY: 3.6, board: i };
  });
  const posts = postSpots().map(({ x, z }) => ({ minX: x - 0.14, maxX: x + 0.14, minZ: z - 0.14, maxZ: z + 0.14, minY: 0, maxY: 3 }));
  const ring = boarRingBoxes().map((box) => ({ ...box, minY: 0, maxY: 4, seeThrough: true }));
  return [...boards, ...posts, ...ring];
};

function postSpots() {
  return Array.from({ length: POSTS }, (_, i) => {
    const angle = ((i + 0.5) * Math.PI * 2) / POSTS;
    return { x: BOAR_FIELD.x + Math.cos(angle) * (BOAR_FIELD.radius + 0.4), z: BOAR_FIELD.z + Math.sin(angle) * (BOAR_FIELD.radius + 0.4) };
  });
}

function createLane(root) {
  const strip = (order, opacity) => {
    const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: LANE.color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 - order, polygonOffsetUnits: -4 - order }));
    mesh.renderOrder = SAND_LAYER + 0.3 + order * 0.1;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  };
  const tracks = Array.from({ length: BOAR.herd }, () => [strip(0, LANE.faint), strip(1, LANE.strong)]);
  return (round, t) => {
    const lanes = round?.stage === 'windup' || round?.stage === 'charge' ? round.lanes : [];
    const filled = round?.stage === 'windup' ? 1 - round.left / round.limit : 1;
    tracks.forEach((strips, index) => {
      const lane = lanes[index];
      for (const mesh of strips) mesh.visible = !!lane;
      if (!lane) return;
      strips.forEach((mesh, i) => {
        mesh.position.set(lane.from.x, 0.03 + i * 0.004, lane.from.z);
        mesh.rotation.y = Math.atan2(lane.dir.x, lane.dir.z);
        mesh.scale.set(BOAR.laneHalf * 2, 1, Math.max(0.01, lane.length * (i ? filled : 1)));
      });
      strips[0].material.opacity = LANE.faint + Math.sin(t * 14) * 0.06;
    });
  };
}

function zoneMeshes() {
  const { from, to, half } = ANSWER_ZONE;
  const { line } = ZONE;
  const middle = (from + to) / 2;
  const fill = new Batch();
  const edge = new Batch();
  const slab = (batch, board, across, ahead, wide, deep) => {
    const at = boardPoint(board, across, ahead);
    const sideways = BOARDS[board].x !== 0;
    batch.add(shapes.box(sideways ? deep : wide, 0.002, sideways ? wide : deep), MARKS[board], { p: [at.x, 0, at.z] });
  };
  BOARDS.forEach((_, board) => {
    slab(fill, board, 0, middle, half * 2, to - from);
    for (const side of [-1, 1]) {
      slab(edge, board, side * (half - line / 2), middle, line, to - from);
      slab(edge, board, 0, side < 0 ? from + line / 2 : to - line / 2, half * 2 - line * 2, line);
    }
  });
  return [[fill, ZONE.fill], [edge, ZONE.edge]].map(([batch, opacity], order) => {
    const material = toonMaterial({ vertexColors: true, muted: true, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const mesh = batch.mesh(material, { shadow: false });
    mesh.position.y = 0.018 + order * 0.002;
    mesh.renderOrder = SAND_LAYER + 0.14 + order * 0.02;
    return mesh;
  });
}

function createOpenRing(root) {
  const flat = (geometry, order) => {
    const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: OPEN_RING.color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    mesh.position.set(BOAR_FIELD.x, 0.022 + order * 0.002, BOAR_FIELD.z);
    mesh.renderOrder = SAND_LAYER + 0.2 + order * 0.05;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  };
  const parts = [
    { mesh: flat(new THREE.CircleGeometry(BOAR_FIELD.ring, 64), 0), range: OPEN_RING.fill },
    { mesh: flat(new THREE.RingGeometry(BOAR_FIELD.ring - 0.2, BOAR_FIELD.ring, 64), 1), range: OPEN_RING.line },
  ];
  return (round, t) => {
    const shown = canHitBoar(round);
    const beat = 0.5 + Math.sin(t * OPEN_RING.pace) * 0.5;
    for (const { mesh, range } of parts) {
      mesh.visible = shown;
      if (shown) mesh.material.opacity = range[0] + (range[1] - range[0]) * beat;
    }
  };
}

function groundMeshes() {
  const flat = (geometry, color, order, opacity = 1) => {
    const material = toonMaterial({ color, muted: true, transparent: opacity < 1, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - order, polygonOffsetUnits: -2 - order });
    const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), material);
    mesh.position.set(BOAR_FIELD.x, 0.012 + order * 0.004, BOAR_FIELD.z);
    mesh.receiveShadow = true;
    mesh.renderOrder = SAND_LAYER + order * 0.1;
    return mesh;
  };
  return [flat(new THREE.CircleGeometry(BOAR_FIELD.radius, 72), WOOD.sand, 0), flat(new THREE.RingGeometry(BOAR_FIELD.radius - 0.55, BOAR_FIELD.radius - 0.4, 72), WOOD.line, 1, 0.8), flat(new THREE.RingGeometry(BOAR_FIELD.ring - 0.12, BOAR_FIELD.ring, 64), WOOD.line, 1, 0.8)];
}

function fenceMesh() {
  const b = new Batch();
  const rand = makeRandom(1607);
  const spots = postSpots();
  spots.forEach(({ x, z }, i) => {
    b.add(shapes.cylinder(0.08, 0.1, 2.9, 7), WOOD.post, { p: [x, 1.45, z] });
    const next = spots[(i + 1) % spots.length];
    const flags = 8;
    const turn = Math.atan2(next.z - z, next.x - x);
    const point = (t) => [x + (next.x - x) * t, 2.75 - Math.sin(Math.PI * t) * 0.5, z + (next.z - z) * t];
    for (let k = 0; k < flags; k++) {
      b.limb(point(k / flags), point((k + 1) / flags), 0.012, WOOD.dark, { capsule: false, seg: 4 });
      const [fx, fy, fz] = point((k + 0.5) / flags);
      b.add(shapes.cone(0.13, 0.28, 3), BUNTING[(i + k) % BUNTING.length], { p: [fx, fy - 0.16, fz], r: [Math.PI, turn, 0], s: [1, 1, 0.12] });
    }
  });
  BOARDS.forEach((side, i) => {
    for (const across of [-1, 1]) {
      const at = boardPoint(i, across * (BOAR_FIELD.width / 2 + 0.7), BOAR_FIELD.board + 0.35);
      b.add(shapes.cylinder(0.42, 0.42, 0.8, 12), WOOD.straw, { p: [at.x, 0.42, at.z], r: [Math.PI / 2, 0, side.x ? 0 : Math.PI / 2] });
      b.add(shapes.torus(0.43, 0.03, 14), WOOD.strawDark, { p: [at.x, 0.42, at.z], r: [0, side.x ? 0 : Math.PI / 2, 0] });
    }
  });
  for (let i = 0; i < 40; i++) {
    const angle = rand() * Math.PI * 2;
    const gap = BOAR_FIELD.radius + 0.1 + rand() * 0.7;
    b.add(shapes.ico(0.09 + rand() * 0.12), 0x9a9383, { p: [BOAR_FIELD.x + Math.cos(angle) * gap, 0.05, BOAR_FIELD.z + Math.sin(angle) * gap], flat: true });
  }
  const mesh = b.mesh();
  mesh.castShadow = true;
  return mesh;
}

function lanternMesh(material) {
  const b = new Batch();
  for (const { x, z } of postSpots()) b.add(shapes.sphere(0.17, 12, 9), LANTERN.color, { p: [x, LANTERN.y, z], s: [1, 1.15, 1] });
  return b.mesh(material, { shadow: false });
}

function boardGeometry() {
  const b = new Batch();
  const width = PLANK_WIDTH;
  for (const [i, y] of [0.98, 1.36, 1.74, 2.12].entries()) b.add(shapes.rounded(width, 0.36, 0.1, 0.03), i % 2 ? WOOD.plank : 0xb68655, { p: [0, y, -0.06] });
  for (const side of [-1, 1]) {
    b.add(shapes.cylinder(0.09, 0.11, 2.5, 8), WOOD.post, { p: [side * (width / 2 - 0.3), 1.25, -0.16] });
    b.limb([side * (width / 2 - 0.3), 1.5, -0.2], [side * (width / 2 - 0.3), 0, -0.9], 0.05, WOOD.dark, { capsule: false, seg: 6 });
  }
  return b.geometry();
}

function stumpGeometry() {
  const b = new Batch();
  const width = PLANK_WIDTH;
  const rand = makeRandom(77);
  for (const side of [-1, 1]) {
    b.add(shapes.cylinder(0.07, 0.11, 0.6, 7), WOOD.post, { p: [side * (width / 2 - 0.3), 0.3, -0.16], r: [0.12, 0, side * 0.1] });
    b.add(shapes.cone(0.07, 0.24, 5), 0xd8b58a, { p: [side * (width / 2 - 0.27), 0.7, -0.13], r: [0.12, 0, side * 0.1] });
  }
  for (let i = 0; i < 7; i++) b.add(shapes.box(0.5 + rand() * 0.6, 0.07, 0.16), i % 2 ? WOOD.plank : WOOD.dark, { p: [(rand() - 0.5) * width, 0.05 + rand() * 0.05, (rand() - 0.5) * 1.1], r: [0, rand() * Math.PI, (rand() - 0.5) * 0.3] });
  return b.geometry();
}

function wrapText(ctx, text, width, lines) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out.length <= lines && out.every((item) => ctx.measureText(item).width <= width) ? out : null;
}

function paintFace(ctx, x, y, index, text) {
  const [w, h] = FACE.pixels;
  ctx.fillStyle = '#f3e6c8';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = MARKS[index];
  ctx.fillRect(x, y, 84, h);
  ctx.fillStyle = '#fff8e6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText(String(index + 1), x + 42, y + h / 2 + 4);
  if (!text) return;
  ctx.fillStyle = '#2b1c12';
  let size = 64;
  let lines = null;
  while (!lines && size > 22) {
    size -= 4;
    ctx.font = `700 ${size}px ${FONT}`;
    lines = wrapText(ctx, text, w - 116, Math.floor((h - 24) / (size * 1.15)));
  }
  lines ??= [text];
  lines.forEach((line, i) => ctx.fillText(line, x + 84 + (w - 84) / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.15, w - 104));
}

function paintWord(ctx, word) {
  const [w, h] = WORD.pixels;
  ctx.clearRect(0, 0, w, h);
  if (!word) return;
  ctx.fillStyle = 'rgba(43,28,18,0.92)';
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 34);
  ctx.fill();
  ctx.fillStyle = '#fff4d8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 104;
  do {
    size -= 6;
    ctx.font = `800 ${size}px ${FONT}`;
  } while (size > 30 && ctx.measureText(word).width > w - 60);
  ctx.fillText(word, w / 2, h / 2 + 6);
}

function paintHealth(ctx, share) {
  const [w, h] = HEALTH.pixels;
  const { edge } = HEALTH;
  const inner = h - edge * 2;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = HEALTH.back;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, h / 2);
  ctx.fill();
  if (share <= 0) return;
  ctx.fillStyle = share > WOUNDED.angry ? HEALTH.high : share > WOUNDED.limping ? HEALTH.half : HEALTH.low;
  ctx.beginPath();
  ctx.roundRect(edge, edge, Math.max(inner, (w - edge * 2) * share), inner, inner / 2);
  ctx.fill();
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const repaint = () => {
    paint(canvas.getContext('2d'));
    texture.needsUpdate = true;
  };
  paint(canvas.getContext('2d'));
  keepCanvas(texture, paint);
  return { texture, repaint };
}

function createHealthBar(root) {
  let share = null;
  const { texture, repaint } = canvasTexture(...HEALTH.pixels, (ctx) => paintHealth(ctx, share ?? 1));
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(HEALTH.width, HEALTH.height, 1);
  sprite.renderOrder = HEALTH.order;
  sprite.visible = false;
  root.add(sprite);
  return {
    hide() {
      share = null;
      sprite.visible = false;
    },
    show(dt, boar, health) {
      const from = share ?? health;
      const next = Math.abs(health - from) < 0.004 ? health : from + (health - from) * (1 - Math.exp(-HEALTH.pace * dt));
      if (next !== share) {
        share = next;
        repaint();
      }
      sprite.visible = share > 0;
      sprite.position.set(boar.x + Math.sin(boar.heading) * HEALTH.ahead, HEALTH.y, boar.z + Math.cos(boar.heading) * HEALTH.ahead);
    },
  };
}

function blocksSight(index, eye, at) {
  const side = BOARDS[index];
  const ahead = ({ x, z }) => (x - BOAR_FIELD.x) * side.x + (z - BOAR_FIELD.z) * side.z - BOAR_FIELD.board;
  const across = ({ x, z }) => (z - BOAR_FIELD.z) * side.x - (x - BOAR_FIELD.x) * side.z;
  const behind = ahead(eye);
  const front = ahead(at);
  if (behind <= 0 || front >= 0) return false;
  const k = behind / (behind - front);
  const { lerp } = THREE.MathUtils;
  return Math.abs(lerp(across(eye), across(at), k)) < BOAR_FIELD.width / 2 + GHOST.margin && lerp(eye.y, at.y, k) < GHOST.top;
}

function isWithin(object, group) {
  for (let node = object; node; node = node.parent) if (node === group) return true;
  return false;
}

export function createBoarField(scene, { dust }) {
  const root = new THREE.Group();
  scene.add(root);
  const still = new THREE.Group();
  const lanternMaterial = toonMaterial({ vertexColors: true, emissive: LANTERN.color, emissiveIntensity: 0 });
  const glow = createLanternGlow(postSpots().map(({ x, z }) => ({ position: new THREE.Vector3(x, LANTERN.y, z), tint: LANTERN.color, intensity: 0.6 })), { rays: false });
  still.add(...groundMeshes(), ...zoneMeshes(), fenceMesh(), lanternMesh(lanternMaterial), glow.object);
  const lamp = pooledLight(LAMP.color, 0, LAMP.distance, 2);
  lamp.position.set(BOAR_FIELD.x, LAMP.height, BOAR_FIELD.z);
  root.add(lamp);
  root.add(still);
  freeze(still);

  let texts = [];
  const [fw, fh] = FACE.pixels;
  const faces = canvasTexture(fw * 2, fh * 2, (ctx) => BOARDS.forEach((_, i) => paintFace(ctx, (i % 2) * fw, Math.floor(i / 2) * fh, i, texts[i])));
  const faceMaterial = toonMaterial({ map: faces.texture, emissive: 0xffffff, emissiveMap: faces.texture, emissiveIntensity: 0 });
  const plank = boardGeometry();
  const stump = stumpGeometry();
  const boards = BOARDS.map((side, i) => {
    const group = new THREE.Group();
    const at = boardPoint(i, 0, BOAR_FIELD.board);
    group.position.set(at.x, 0, at.z);
    group.rotation.y = Math.atan2(-side.x, -side.z);
    group.scale.setScalar(BOARD_SCALE);
    const whole = new THREE.Group();
    const body = new THREE.Mesh(plank, vertexMaterial());
    body.castShadow = true;
    const geometry = new THREE.PlaneGeometry(FACE.width, FACE.height);
    const uv = geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 2) + uv.getX(k)) / 2, (1 - Math.floor(i / 2) + uv.getY(k)) / 2);
    const face = new THREE.Mesh(geometry, faceMaterial);
    face.position.set(0, FACE.y, 0.012);
    whole.add(body, face);
    const broken = new THREE.Mesh(stump, vertexMaterial());
    broken.visible = false;
    group.add(whole, broken);
    root.add(group);
    const ghost = toonMaterial({ vertexColors: true, muted: true, transparent: true, depthWrite: false });
    return { group, whole, body, ghost, faded: false, broken, at, rise: 1, down: false };
  });

  const hideShape = boarBodyGeometry();
  const frontLeg = boarLegGeometry(true);
  const hindLeg = boarLegGeometry(false);
  const aimShape = new THREE.BoxGeometry(...AIM_BOX).translate(0, 0.7, 0.1);
  const beasts = Array.from({ length: BOAR.herd }, () => {
    const group = new THREE.Group();
    group.scale.setScalar(BOAR_SCALE);
    const hide = toonMaterial({ vertexColors: true, muted: true, emissive: 0xc02010, emissiveIntensity: 0 });
    const legs = BOAR_LEGS.map(({ x, y, z, front }) => {
      const leg = new THREE.Mesh(front ? frontLeg : hindLeg, hide);
      leg.position.set(x, y, z);
      return leg;
    });
    const aimBox = new THREE.Mesh(aimShape, hide);
    aimBox.visible = false;
    group.add(new THREE.Mesh(hideShape, hide), ...legs, aimBox);
    group.visible = false;
    root.add(group);
    const shadow = createBlobShadow(root, SHADOW_RADIUS);
    shadow.setVisible(false);
    return { group, hide, legs, aimBox, shadow, health: createHealthBar(root), stride: 0, fall: 0, lain: 0 };
  });
  let word = '';
  const sign = canvasTexture(...WORD.pixels, (ctx) => paintWord(ctx, word));
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: sign.texture, transparent: true, depthWrite: false }));
  label.scale.set(WORD.width, WORD.height, 1);
  label.position.set(BOAR_FIELD.x, WORD.y, BOAR_FIELD.z);
  root.add(label);

  const fx = createBoarFx(root, dust);
  const damage = createDamageNumbers(root);
  const paintLane = createLane(root);
  const paintRing = createOpenRing(root);
  let shownRound = null;
  let nearby = false;
  let present = false;

  function write(round) {
    if (round.id === shownRound) return;
    shownRound = round.id;
    texts = round.texts;
    faces.repaint();
    word = round.word;
    sign.repaint();
    raise();
  }

  function clear() {
    if (shownRound === null) return;
    shownRound = null;
    texts = [];
    faces.repaint();
    raise();
  }

  function raise() {
    for (const board of boards) {
      if (!board.down) continue;
      board.down = false;
      board.rise = 0;
      board.broken.visible = false;
      board.whole.visible = true;
      dust.burst(board.at.x, 0.1, board.at.z, 5, { power: 0.6 });
    }
  }

  function light(t, night) {
    lamp.intensity = night * LAMP.intensity;
    lanternMaterial.emissiveIntensity = night * LANTERN.glow;
    faceMaterial.emissiveIntensity = night * FACE_GLOW;
    glow.update(t, night);
  }

  function animateBoards(dt) {
    for (const board of boards) {
      if (board.rise >= 1) continue;
      board.rise = Math.min(1, board.rise + dt / RISE.seconds);
      const k = board.rise;
      board.whole.scale.set(1, k < 1 ? Math.max(0.02, 1 - Math.cos(k * Math.PI * 1.5) * (1 - k)) : 1, 1);
    }
  }

  function clearSight(dt, eye, watcher) {
    boards.forEach((board, index) => {
      const { body, ghost } = board;
      const blocking = !!watcher && blocksSight(index, eye, watcher);
      ghost.opacity += ((blocking ? GHOST.opacity : 1) - ghost.opacity) * (1 - Math.exp(-GHOST.pace * dt));
      if (!blocking && ghost.opacity > 0.98) ghost.opacity = 1;
      board.faded = ghost.opacity < 1;
      body.material = board.faded ? ghost : vertexMaterial();
      body.renderOrder = board.faded ? GHOST.order : 0;
    });
  }

  function puff(boar) {
    dust.burst(boar.x, 0.3, boar.z, 14, { power: 1, size: 2.2 });
  }

  function showBeast(beast, visible) {
    beast.group.visible = visible;
    beast.shadow.setVisible(visible);
  }

  function hideHerd(boars, leaving) {
    beasts.forEach((beast, index) => {
      if (leaving && beast.group.visible) puff(boars[index]);
      showBeast(beast, false);
      beast.health.hide();
      beast.fall = 0;
      beast.lain = 0;
    });
  }

  function layDown(dt, boars, herd, { beaten, arriving }) {
    beasts.forEach((beast, index) => {
      if (!beaten) beast.lain = isFallen(herd[index]) ? (arriving ? LIE_SECONDS : beast.lain + dt) : 0;
      const visible = beast.lain < LIE_SECONDS;
      if (!visible && !arriving && beast.group.visible) puff(boars[index]);
      showBeast(beast, visible);
    });
  }

  function animateBoar(dt, t, boar, index, view, { down, dazed }) {
    const { round } = view;
    const beast = beasts[index];
    const { legs, hide } = beast;
    beast.fall += ((down ? 1 : 0) - beast.fall) * (1 - Math.exp(-5 * dt));
    const { fall } = beast;
    const charging = round?.stage === 'windup' && round.lanes.some((lane) => lane.boar === index);
    const health = healthOf(view.herd[index]);
    const limp = !down && health < WOUNDED.limping && boar.speed > 0.1 ? 1 : 0;
    const pawing = boar.act === 'paw';
    const flinch = boar.act === 'flinch' ? 1 : 0;
    beast.stride += boar.speed * dt * 2.6;
    const { stride } = beast;
    const sway = t + index * 1.7;
    const swing = boar.speed > 0.1 ? 0.55 + Math.min(0.35, boar.speed * 0.04) : 0;
    legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(stride + (i === 0 || i === 3 ? 0 : Math.PI)) * swing;
    });
    if (pawing) legs[0].rotation.x = -0.5 + Math.sin(sway * 17) * 0.5;
    const crouch = pawing ? 0.1 : 0;
    const bob = boar.speed > 0.1 ? Math.abs(Math.sin(stride)) * 0.07 : Math.sin(sway * 2.2) * 0.012;
    const shiver = flinch || charging ? Math.sin(t * 70) * 0.03 : 0;
    beast.group.position.set(boar.x + shiver, (bob + fall * 0.24 + flinch * 0.05) * BOAR_SCALE, boar.z);
    beast.group.rotation.set(crouch - flinch * 0.12 + (boar.speed > 5 ? 0.07 : 0) + limp * Math.sin(stride) * 0.06, boar.heading + (dazed ? Math.sin(sway * 5) * 0.12 : 0), (dazed ? Math.sin(sway * 3.4) * 0.11 * (1 - fall) : 0) + limp * Math.sin(stride) * 0.09 + fall * 1.35, 'YXZ');
    const heat = (health < WOUNDED.angry ? 0.2 : 0) + (charging ? 0.16 : 0);
    hide.emissiveIntensity += (heat - hide.emissiveIntensity) * (1 - Math.exp(-6 * dt));
    beast.shadow.place(boar.x, 0, boar.z, 0);
    fx.trail(dt, boar, pawing, index);
  }

  function animateHerd(dt, t, boars, view, beaten) {
    const { round } = view;
    const stunned = round?.stage === 'stun' && round.outcome === 'daze';
    const dizzy = [];
    boars.forEach((boar, index) => {
      const down = beaten || isFallen(view.herd[index]);
      const dazed = down || stunned;
      animateBoar(dt, t, boar, index, view, { down, dazed });
      const { group, health } = beasts[index];
      if (group.visible && view.phase !== 'open') health.show(dt, boar, healthOf(view.herd[index]));
      else health.hide();
      if (dazed && group.visible) dizzy.push(boar);
    });
    label.visible = !!round;
    label.position.y = WORD.y + Math.sin(t * 2.2) * 0.05;
    fx.stars(t, dizzy);
  }

  label.visible = false;
  const targets = [...beasts.map((beast) => beast.group), ...boards.map((board) => board.group)];
  still.traverse((node) => {
    node.raycast = () => {};
  });

  return {
    root,
    get clickables() {
      return nearby ? targets.filter((target) => target.visible && !boards.some(({ group, faded }) => faded && group === target)) : [];
    },
    owns(object) {
      for (let node = object; node; node = node.parent) if (targets.includes(node)) return true;
      return false;
    },
    smash(event) {
      const board = boards[event.board];
      if (!board || !nearby) return;
      board.down = true;
      board.rise = 1;
      board.whole.scale.set(1, 1, 1);
      board.whole.visible = false;
      board.broken.visible = true;
      fx.smash(board.at, event.dir);
    },
    hurl(event) {
      if (nearby) fx.hurl(event);
    },
    wound(boar, amount, mine) {
      if (nearby) damage.pop(boar, amount, mine);
    },
    aimedAt: (raycaster) => beasts.some(({ group, aimBox }) => group.visible && raycaster.intersectObject(aimBox, false).length > 0),
    boardAt(raycaster) {
      const hit = raycaster.intersectObjects(boards.filter((board) => !board.faded).map((board) => board.group), true)[0];
      const at = hit ? boards.findIndex(({ group }) => isWithin(hit.object, group)) : -1;
      return at < 0 ? null : at;
    },
    isFaded: (index) => !!boards[index]?.faded,
    update(dt, t, camera, hunt, { shown, beaten, now, night, watcher }) {
      nearby = Math.hypot(camera.position.x - BOAR_FIELD.x, camera.position.z - BOAR_FIELD.z) < VIEW_DISTANCE;
      root.visible = nearby;
      if (!nearby) {
        present = false;
        damage.clear();
        return;
      }
      light(t, night);
      animateBoards(dt);
      clearSight(dt, camera.position, watcher);
      fx.update(dt, hunt.boars);
      damage.update(dt, camera);
      const arriving = shown && !present;
      const leaving = present && !shown;
      present = shown;
      if (!shown) {
        hideHerd(hunt.boars, leaving);
        damage.clear();
        label.visible = false;
        paintLane(null, t);
        paintRing(null, t);
        fx.stars(t, []);
        clear();
        return;
      }
      const view = hunt.view(now);
      if (view.round) write(view.round);
      else if (!beaten) clear();
      layDown(dt, hunt.boars, view.herd, { beaten, arriving });
      animateHerd(dt, t, hunt.boars, view, beaten);
      paintLane(view.round, t);
      paintRing(view.round, t);
    },
  };
}
