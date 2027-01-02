import * as THREE from 'three';
import { additive } from './arenaIsland.js';
import { CARE_PODS, POD_SIZE, WALL_SCREEN } from './petHousePlan.js';
import { Batch, indexedGeometry, shade, shapes } from './toon.js';

const SHELL = 0xf3f4ee;
const SHELL_DARK = 0xc8d0cb;
const SAGE = 0x86b583;
const SLATE = 0x3c4a55;
const MINT = 0x8ff0dc;
const CORAL = 0xff9a86;
const TAU = Math.PI * 2;
const REPAINT = 0.25;
const SCREEN = { width: 512, height: 256 };
const INK = '#8ff0dc';
const beatAt = (k) => {
  const p = ((k % 1) + 1) % 1;
  if (p > 0.4 && p < 0.46) return -0.3;
  if (p >= 0.46 && p < 0.52) return 1;
  if (p >= 0.52 && p < 0.58) return -0.45;
  return 0.09 * Math.sin(p * TAU);
};

function backdrop(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#17414c');
  sky.addColorStop(1, '#0f2b3a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(143,240,220,0.11)';
  ctx.lineWidth = 2;
  for (let x = 16; x < w; x += 32) ctx.strokeRect(x, -4, 32, h + 8);
  for (let y = 16; y < h; y += 32) ctx.strokeRect(-4, y, w + 8, 32);
}

function paw(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  for (const [dx, dy, rx, ry, lean] of [[0, 0.3, 0.52, 0.42, 0], [-0.62, -0.12, 0.17, 0.24, -0.4], [-0.23, -0.46, 0.19, 0.27, -0.12], [0.23, -0.46, 0.19, 0.27, 0.12], [0.62, -0.12, 0.17, 0.24, 0.4]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, lean, 0, TAU);
    ctx.fill();
  }
}

function pulse(ctx, x, y, w, h, t, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 90; i++) {
    const at = y - beatAt(i / 36 - t * 0.6) * h;
    if (i) ctx.lineTo(x + (w * i) / 90, at);
    else ctx.moveTo(x, at);
  }
  ctx.stroke();
}

function paintWall(ctx, w, h, t, tended) {
  backdrop(ctx, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(104, 128, 76, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(104, 128, 90, t * 0.9, t * 0.9 + 1.5);
  ctx.stroke();
  paw(ctx, 104, 128, 48, tended ? '#ff9a86' : INK);
  pulse(ctx, 222, 78, 262, 42, t, tended ? '#ff9a86' : INK);
  [0.82, 0.64, 0.91].forEach((share, i) => {
    const y = 142 + i * 34;
    const fill = share + 0.05 * Math.sin(t * 0.7 + i * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(260, y, 224, 16, 8);
    ctx.fill();
    ctx.fillStyle = ['#ff9a86', '#ffd36e', '#8ff0dc'][i];
    ctx.beginPath();
    ctx.roundRect(260, y, 224 * fill, 16, 8);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(236, y + 8, 10, 0, TAU);
    ctx.fill();
  });
}

const lit = (texture) => new THREE.MeshBasicMaterial({ map: texture });

const PILLOWS = [0xa8d8c0, 0xf6bcae, 0xf3d184, 0xa9cbe6];
const HOOD = { radius: 0.92, y: 0.62, rows: 12, cols: 24 };
const SCAN = { low: 0.72, high: 1.52 };
const SPARKS = 9;

const heartShape = (size) => {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * TAU;
    const [px, py] = [16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)];
    shape[i ? 'lineTo' : 'moveTo']((px * size) / 16, (py * size) / 16);
  }
  return shape;
};

const crossShape = (size) => {
  const arm = size / 3;
  const shape = new THREE.Shape();
  [[-arm, -size], [arm, -size], [arm, -arm], [size, -arm], [size, arm], [arm, arm], [arm, size], [-arm, size], [-arm, arm], [-size, arm], [-size, -arm], [-arm, -arm]].forEach(([px, py], i) => shape[i ? 'lineTo' : 'moveTo'](px, py));
  return shape;
};

function hoodShell(radius, flip) {
  const points = [];
  const faces = [];
  const { rows, cols } = HOOD;
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) {
    const side = (k / cols) * 2 - 1;
    const turn = Math.PI + side * 1.75;
    const top = (Math.PI / 2) * (1 - 0.06 - 0.42 * Math.abs(side) ** 3.2);
    const lift = (i / rows) * top;
    points.push(Math.cos(turn) * Math.cos(lift) * radius, Math.sin(lift) * radius, Math.sin(turn) * Math.cos(lift) * radius);
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) {
    const a = i * (cols + 1) + k;
    const quad = [a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2];
    faces.push(...(flip ? quad.reverse() : quad));
  }
  return indexedGeometry(points, new Array((points.length / 3) * 2).fill(0), faces);
}

const hoodEdge = (radius) => Array.from({ length: 41 }, (_, k) => {
  const side = (k / 40) * 2 - 1;
  const turn = Math.PI + side * 1.75;
  const lift = (Math.PI / 2) * (1 - 0.06 - 0.42 * Math.abs(side) ** 3.2);
  return new THREE.Vector3(Math.cos(turn) * Math.cos(lift) * radius, Math.sin(lift) * radius, Math.sin(turn) * Math.cos(lift) * radius);
});

function carePod(b, glow, i) {
  const [x, y, z] = [0, CARE_PODS[i].y / POD_SIZE, 0];
  const pillow = PILLOWS[i % PILLOWS.length];
  const { radius } = HOOD;
  b.add(shapes.lathe([[0, 0], [0.62, 0], [0.66, 0.05], [0.56, 0.12], [0.4, 0.2], [0, 0.2]], 36), SLATE, { p: [x, 0, z] });
  glow.add(shapes.torus(0.6, 0.022, 44), MINT, { p: [x, 0.075, z], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.lathe([[0, 0.14], [0.42, 0.14], [0.7, 0.24], [0.88, 0.42], [0.95, 0.6], [0.93, 0.68], [0.85, 0.68], [0.78, 0.56], [0, 0.5]], 44), SHELL, { p: [x, 0, z] });
  glow.add(shapes.torus(0.9, 0.022, 56), MINT, { p: [x, 0.695, z], r: [Math.PI / 2, 0, 0] });
  b.add(shapes.sphere(0.76, 28, 14), pillow, { p: [x, y - 0.1, z], s: [1, 0.15, 1] });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    b.add(shapes.sphere(0.2, 12, 9), shade(pillow, k % 2 ? 1.08 : 1.18), { p: [x + Math.cos(a) * 0.66, y - 0.04, z + Math.sin(a) * 0.66], s: [1.15, 0.5, 1.15] });
  }
  b.group([x, HOOD.y, z], [0, 0, 0], () => {
    b.add(hoodShell(radius, false), SHELL, {});
    b.add(hoodShell(radius - 0.06, true), shade(pillow, 1.1), {});
    b.add(shapes.tube(hoodEdge(radius - 0.03), 0.045, 60), SHELL_DARK);
    for (const side of [-1, 1]) {
      b.add(shapes.cone(0.2, 0.34, 14), SHELL, { p: [-0.3, 0.98, side * 0.42], r: [side * 0.4, 0, 0.22], s: [0.6, 1, 1] });
      b.add(shapes.cone(0.12, 0.22, 12), pillow, { p: [-0.245, 0.965, side * 0.42], r: [side * 0.4, 0, 0.22], s: [0.5, 1, 1] });
    }
  });
  b.add(shapes.cylinder(0.17, 0.17, 0.07, 28), SHELL_DARK, { p: [x + 0.93, 0.43, z], r: [0, 0, Math.PI / 2 - 0.35] });
}

function wallScreen(paint) {
  const { x, y, z, width, height } = WALL_SCREEN;
  const frame = new Batch();
  frame.add(shapes.rounded(width + 0.2, height + 0.2, 0.12, 0.055), SHELL, {});
  frame.add(shapes.rounded(width * 0.6, 0.07, 0.16, 0.03), SAGE, { p: [0, -height / 2 - 0.13, 0.01] });
  const group = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), lit(paint));
  face.position.z = 0.066;
  group.add(frame.mesh(undefined, { shadow: false }), face);
  group.position.set(x, y, z);
  group.rotation.y = Math.PI / 2;
  return group;
}

export function createPetHouseTech() {
  const body = new Batch();
  const glow = new Batch();
  CARE_PODS.forEach(({ x, z }, i) => body.group([x, 0, z], [0, 0, 0], () => glow.group([x, 0, z], [0, 0, 0], () => carePod(body, glow, i), POD_SIZE), POD_SIZE));
  const still = new THREE.Group();
  still.add(body.mesh(undefined, { shadow: false }), glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false }));

  const canvas = document.createElement('canvas');
  canvas.width = SCREEN.width;
  canvas.height = SCREEN.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.generateMipmaps = false;
  picture.minFilter = THREE.LinearFilter;
  paintWall(ctx, SCREEN.width, SCREEN.height, 0, false);
  const screen = wallScreen(picture);

  const heart = new THREE.ExtrudeGeometry(heartShape(0.1), { depth: 0.03, bevelEnabled: false });
  const forms = { scan: new THREE.TorusGeometry(1, 0.022, 8, 48).rotateX(Math.PI / 2), veil: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), glass: new THREE.SphereGeometry(HOOD.radius - 0.03, 32, 16, 0, TAU, 0, Math.PI / 2), spark: new THREE.ExtrudeGeometry(crossShape(0.05), { depth: 0.018, bevelEnabled: false }) };
  const glassPaint = new THREE.MeshBasicMaterial({ color: 0xd9fff6, transparent: true, opacity: 0.17, depthWrite: false });
  const pods = CARE_PODS.map((pod, i) => {
    const holder = new THREE.Group();
    holder.position.set(pod.x, 0, pod.z);
    holder.scale.setScalar(POD_SIZE);
    const light = new THREE.MeshBasicMaterial({ color: MINT });
    const badge = new THREE.Mesh(heart, light);
    badge.position.set(0.965, 0.44, 0);
    badge.rotation.set(0, Math.PI / 2, 0);
    const shine = additive({ color: MINT, opacity: 0.8 });
    const scan = new THREE.Mesh(forms.scan, shine);
    const veil = new THREE.Mesh(forms.veil, additive({ color: MINT, opacity: 0.16, side: THREE.DoubleSide }));
    const glass = new THREE.Mesh(forms.glass, glassPaint);
    glass.position.y = HOOD.y;
    glass.renderOrder = 3;
    const sparks = new THREE.InstancedMesh(forms.spark, additive({ color: 0xb8ffe6, opacity: 0.9 }), SPARKS);
    sparks.frustumCulled = false;
    for (const mesh of [badge, scan, veil, glass, sparks]) mesh.raycast = () => {};
    holder.add(badge, scan, veil, glass, sparks);
    return { holder, seed: i * 1.7, light, badge, busy: [scan, veil, glass, sparks], scan, veil, sparks };
  });
  const matrix = new THREE.Matrix4();

  function tendPod({ seed, light, badge, busy, scan, veil, sparks }, on, t) {
    light.color.setHex(on ? CORAL : MINT);
    badge.scale.setScalar(on ? 1 + Math.max(0, beatAt(t * 1.2 + seed)) * 0.28 : 1);
    for (const mesh of busy) mesh.visible = on;
    if (!on) return;
    const k = 0.5 - 0.5 * Math.cos(t * 1.3 + seed);
    const y = SCAN.low + (SCAN.high - SCAN.low) * k;
    const wide = Math.sqrt(Math.max(0.02, (HOOD.radius - 0.05) ** 2 - (y - HOOD.y) ** 2));
    scan.position.y = y;
    veil.position.y = y;
    scan.scale.set(wide, 1, wide);
    veil.scale.set(wide, 1, wide);
    for (let i = 0; i < SPARKS; i++) {
      const rise = (t * 0.32 + i / SPARKS + seed) % 1;
      const a = i * 2.4 + t * 0.35;
      const size = Math.sin(Math.PI * rise);
      const reach = 0.62 * Math.sqrt(1 - rise * 0.7);
      matrix.makeRotationY(Math.PI / 2).scale(new THREE.Vector3(size, size, size)).setPosition(Math.cos(a) * reach, 0.72 + rise * 0.85, Math.sin(a) * reach);
      sparks.setMatrixAt(i, matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }

  const group = new THREE.Group();
  group.add(still, screen, ...pods.map(({ holder }) => holder));
  let paintAt = 0;
  return {
    group,
    still,
    screen,
    update(t, { tended }) {
      pods.forEach((pod, i) => tendPod(pod, tended[i], t));
      if (t < paintAt || !screen.visible) return;
      paintAt = t + REPAINT;
      paintWall(ctx, SCREEN.width, SCREEN.height, t, tended.some(Boolean));
      picture.needsUpdate = true;
    },
  };
}
