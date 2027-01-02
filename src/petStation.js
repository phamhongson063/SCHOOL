import * as THREE from 'three';
import { COMPUTERS } from './petHousePlan.js';
import { pawPrint } from './petHouseShell.js';
import { makeRandom } from './random.js';
import { Batch, shapes } from './toon.js';

const STEEL = 0x37485a;
const STEEL_DARK = 0x222f3e;
const STEEL_LIGHT = 0x6f8799;
const SHELL = 0xeef2ee;
const MINT = 0x8ff0dc;
const CORAL = 0xff9a86;
const AMBER = 0xffd36e;
const SKY = 0x8cc5f0;
const LILAC = 0xc9b0f0;
const LEDS = [MINT, MINT, AMBER, SKY, MINT, CORAL];
const TAU = Math.PI * 2;
const MAIN = { width: 768, height: 400 };
const RACK = { width: 128, height: 320, rows: 15, cols: 5 };
const WALL = { width: 768, height: 400, cols: 3 };
const REPAINT = 0.09;
const INK = '#8ff0dc';
const SCREENS = [
  { x: -1.56, y: 2.3, w: 0.84, h: 0.5, turn: 0.34, art: 0 },
  { x: -1.56, y: 1.62, w: 0.84, h: 0.5, turn: 0.34, art: 1 },
  { x: 1.56, y: 2.3, w: 0.84, h: 0.5, turn: -0.34, art: 2 },
  { x: 1.56, y: 1.62, w: 0.84, h: 0.5, turn: -0.34, art: 3 },
  { x: -0.52, y: 2.82, w: 0.92, h: 0.5, turn: 0.05, art: 4 },
  { x: 0.52, y: 2.82, w: 0.92, h: 0.5, turn: -0.05, art: 5 },
];

const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;

function backdrop(ctx, w, h, grid = 32) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#12384a');
  sky.addColorStop(1, '#0a1f2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(143,240,220,0.09)';
  ctx.lineWidth = 1.5;
  for (let x = grid / 2; x < w; x += grid) ctx.strokeRect(x, -4, grid, h + 8);
  for (let y = grid / 2; y < h; y += grid) ctx.strokeRect(-4, y, w + 8, grid);
}

function paw(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  for (const [dx, dy, rx, ry, lean] of [[0, 0.3, 0.52, 0.42, 0], [-0.62, -0.12, 0.17, 0.24, -0.4], [-0.23, -0.46, 0.19, 0.27, -0.12], [0.23, -0.46, 0.19, 0.27, 0.12], [0.62, -0.12, 0.17, 0.24, 0.4]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, lean, 0, TAU);
    ctx.fill();
  }
}

const group3 = (value) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const write = (ctx, text, x, y, size, color, align = 'left', weight = 700) => {
  ctx.font = `${weight} ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};
const noise = (seed, t) => 0.5 + 0.25 * Math.sin(t * 1.7 + seed * 3.1) + 0.25 * Math.sin(t * 0.63 + seed * 7.7);
const code = (seed, size) => Array.from({ length: size }, (_, i) => '0123456789ABCDEF'[Math.floor((((Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1) + 1) * 16) % 16]).join('');

function paintMain(ctx, w, h, t, facts) {
  backdrop(ctx, w, h);
  write(ctx, 'HỆ THỐNG THÚ CƯNG', 24, 34, 20, '#eafffa');
  write(ctx, new Date().toLocaleTimeString('vi-VN'), w - 24, 34, 20, '#ffd36e', 'right');
  ctx.fillStyle = 'rgba(143,240,220,0.5)';
  ctx.fillRect(24, 46, w - 48, 2);
  const spots = [[58, 190], [142, 190], [252, 118], [350, 118], [456, 118], [252, 262], [350, 262], [456, 262]];
  const lines = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7]];
  ctx.lineCap = 'round';
  for (const [a, b] of lines) {
    const [from, to] = [spots[a], spots[b]];
    const mid = (from[0] + to[0]) / 2;
    ctx.strokeStyle = 'rgba(143,240,220,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.bezierCurveTo(mid, from[1], mid, to[1], ...to);
    ctx.stroke();
    const k = (t * 0.42 + a * 0.13) % 1;
    const u = 1 - k;
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.arc(u ** 3 * from[0] + 3 * u * u * k * mid + 3 * u * k * k * mid + k ** 3 * to[0], (u ** 3 + 3 * u * u * k) * from[1] + (3 * u * k * k + k ** 3) * to[1], 6, 0, TAU);
    ctx.fill();
  }
  spots.forEach(([x, y], i) => {
    const color = i < 2 ? INK : i < 5 ? '#ffae7a' : '#bfe2ff';
    const size = 25 + (i > 1 ? ((i - 2) % 3) * 4 : 0);
    ctx.fillStyle = '#0d2b3a';
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, size + 8, t * (i % 2 ? -0.9 : 0.9) + i, t * (i % 2 ? -0.9 : 0.9) + i + 1.6);
    ctx.stroke();
    paw(ctx, x, y + 2, size * 0.56, color);
    write(ctx, `${(noise(i, t * 2) * 99.9).toFixed(1)}%`, x, y + size + 24, 13, color, 'center');
  });
  const rows = [['THÚ TRONG NHÀ', facts.lodgers], ['ĐANG CHỮA', facts.tended], ['NHỊP TIM', 88 + noise(4, t * 3) * 34], ['NHIỆT ĐỘ', 37.2 + noise(8, t) * 1.3], ['EXP/GIỜ', 1200 + noise(2, t * 2.4) * 900], ['GÓI DỮ LIỆU', 48210 + t * 137]];
  rows.forEach(([name, value], i) => {
    const y = 78 + i * 41;
    ctx.fillStyle = 'rgba(143,240,220,0.08)';
    ctx.fillRect(536, y - 15, w - 560, 34);
    write(ctx, name, 546, y + 7, 13, '#9ccfc6');
    write(ctx, i === 3 ? value.toFixed(1) : group3(value), w - 32, y + 9, 22, i < 2 ? '#ffd36e' : '#eafffa', 'right');
  });
  ctx.strokeStyle = '#ff9a86';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 150; i++) {
    const p = (((i / 38 - t * 0.6) % 1) + 1) % 1;
    const beat = p > 0.42 && p < 0.47 ? -12 : p >= 0.47 && p < 0.52 ? 30 : p >= 0.52 && p < 0.57 ? -16 : 0;
    ctx.lineTo((w * i) / 150, 346 - beat * 0.7);
  }
  ctx.stroke();
  write(ctx, Array.from({ length: 9 }, (_, i) => code(Math.floor(t * 3) + i, 6)).join(' '), 24, h - 14, 15, 'rgba(143,240,220,0.75)');
}

const PANELS = [
  (ctx, w, h, t) => {
    for (let i = 0; i < 7; i++) {
      const share = 0.15 + noise(i, t * 1.6) * 0.8;
      const tall = share * (h - 62);
      ctx.fillStyle = i === 6 ? '#ffd36e' : INK;
      ctx.fillRect(18 + i * 33, h - 14 - tall, 22, tall);
      write(ctx, String(Math.round(share * 99)), 29 + i * 33, h - 20 - tall, 12, '#eafffa', 'center');
    }
    write(ctx, 'NĂNG LƯỢNG', 14, 22, 14, '#9ccfc6');
  },
  (ctx, w, h, t) => {
    const shift = (t * 2.2) % 1;
    const first = Math.floor(t * 2.2);
    for (let i = -1; i < 9; i++) {
      const at = first + i;
      write(ctx, `${code(at, 4)} ${code(at + 0.3, 8)} ${code(at + 0.7, 8)}`, 14, 24 + (i - shift + 1) * 21, 15, ((at % 5) + 5) % 5 === 0 ? '#ffd36e' : 'rgba(143,240,220,0.85)');
    }
  },
  (ctx, w, h, t) => {
    const [cx, cy, reach] = [w * 0.36, h * 0.54, h * 0.38];
    ctx.strokeStyle = 'rgba(143,240,220,0.45)';
    ctx.lineWidth = 2;
    for (const k of [1, 0.66, 0.33]) {
      ctx.beginPath();
      ctx.arc(cx, cy, reach * k, 0, TAU);
      ctx.stroke();
    }
    for (let k = 0; k < 14; k++) {
      ctx.fillStyle = `rgba(143,240,220,${0.24 * (1 - k / 14)})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, reach, t * 1.7 - (k + 1) * 0.07, t * 1.7 - k * 0.07);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) paw(ctx, cx + Math.cos(i * 2.3 + t * 0.12) * reach * (0.35 + i * 0.12), cy + Math.sin(i * 2.3 + t * 0.12) * reach * (0.35 + i * 0.12), 9, i % 2 ? '#ff9a86' : '#ffd36e');
    for (let i = 0; i < 5; i++) write(ctx, `#${i + 1} ${(noise(i + 9, t) * 24).toFixed(2)}m`, w - 12, 34 + i * 26, 14, i % 2 ? '#ff9a86' : '#ffd36e', 'right');
  },
  (ctx, w, h, t) => {
    for (const [seed, color, lift] of [[1, '#ffd36e', 0.45], [5, '#8cc5f0', 0.68]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) ctx.lineTo((w * i) / 40, h * lift + (noise(seed, t * 1.3 + i * 0.16) - 0.5) * h * 0.42);
      ctx.stroke();
      write(ctx, group3(3000 + noise(seed, t * 1.3 + 6.4) * 5200), w - 12, seed === 1 ? 24 : h - 10, 18, color, 'right');
    }
    write(ctx, 'TĂNG TRƯỞNG', 14, 22, 14, '#9ccfc6');
  },
  (ctx, w, h, t) => {
    write(ctx, 'TỔNG EXP', 14, 26, 15, '#9ccfc6');
    write(ctx, group3(1284000 + t * 61), w / 2, h * 0.52, 44, '#eafffa', 'center', 800);
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = i < ((t * 6) % 22) ? '#ffd36e' : 'rgba(255,255,255,0.14)';
      ctx.fillRect(16 + i * 10.4, h * 0.66, 7, 20);
    }
    write(ctx, `+${(noise(3, t * 2) * 90).toFixed(2)}/s`, w - 14, h - 14, 16, '#8ff0dc', 'right');
  },
  (ctx, w, h, t) => {
    ['HP', 'ATK', 'SPD'].forEach((name, i) => {
      const share = 0.3 + noise(i + 20, t) * 0.68;
      const x = w * (0.18 + i * 0.32);
      ctx.lineWidth = 11;
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.beginPath();
      ctx.arc(x, h * 0.46, 32, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = [INK, '#ff9a86', '#ffd36e'][i];
      ctx.beginPath();
      ctx.arc(x, h * 0.46, 32, -TAU / 4, -TAU / 4 + TAU * share);
      ctx.stroke();
      write(ctx, String(Math.round(share * 100)), x, h * 0.46 + 7, 20, '#eafffa', 'center');
      write(ctx, name, x, h - 24, 15, '#9ccfc6', 'center');
    });
  },
];

const lit = (texture) => new THREE.MeshBasicMaterial({ map: texture });

function liveCanvas({ width, height }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return { ctx: canvas.getContext('2d', { willReadFrequently: true }), texture };
}

function monitor(b, { x, y, w, h, turn }) {
  b.group([x, y, 0.2], [0, turn, 0], () => {
    b.add(shapes.rounded(w + 0.08, h + 0.08, 0.07, 0.03), STEEL_DARK, {});
    b.add(shapes.cylinder(0.03, 0.03, 0.2, 8), STEEL_LIGHT, { p: [0, 0, -0.12], r: [Math.PI / 2, 0, 0] });
  });
}

const together = (b, glow, at, turn, draw) => b.group(at, turn, () => glow.group(at, turn, draw));

function rack(b, glow, side) {
  together(b, glow, [side * 2.3, 0, 0.42], [0, -side * 0.42, 0], () => {
    b.add(shapes.rounded(0.74, 2.3, 0.72, 0.06), STEEL, { p: [0, 1.17, 0] });
    b.add(shapes.rounded(0.64, 2.1, 0.06, 0.03), STEEL_DARK, { p: [0, 1.17, 0.35] });
    b.add(shapes.rounded(0.8, 0.09, 0.78, 0.03), STEEL_LIGHT, { p: [0, 0.05, 0] });
    for (const dx of [-0.32, 0.32]) glow.add(shapes.rounded(0.025, 2, 0.025, 0.01), MINT, { p: [dx * 1.1, 1.17, 0.365] });
    for (const ear of [-1, 1]) b.add(shapes.cone(0.12, 0.22, 4), STEEL, { p: [ear * 0.22, 2.4, 0], r: [0, Math.PI / 4, 0], s: [1, 1, 0.6] });
  });
}

function desk(b, glow) {
  const bend = (angle, reach) => [Math.sin(angle) * reach, 0, 2.55 - Math.cos(angle) * reach];
  const wedge = (inner, outer, span) => {
    const shape = new THREE.Shape();
    const steps = 20;
    for (let i = 0; i <= steps; i++) { const a = -span + (2 * span * i) / steps; shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * outer, Math.cos(a) * outer); }
    for (let i = steps; i >= 0; i--) { const a = -span + (2 * span * i) / steps; shape.lineTo(Math.sin(a) * inner, Math.cos(a) * inner); }
    return shape;
  };
  const slab = (inner, outer, span, depth, y, tone) => b.add(new THREE.ExtrudeGeometry(wedge(inner, outer, span), { depth, bevelEnabled: false, curveSegments: 6 }), tone, { p: [0, y, 2.55], r: [-Math.PI / 2, 0, 0] });
  slab(1.16, 1.66, 0.98, 0.74, 0.02, STEEL);
  slab(1.08, 1.72, 1.02, 0.06, 0.78, SHELL);
  slab(1.12, 1.24, 1, 0.16, 0.56, STEEL_LIGHT);
  for (const angle of [-0.74, -0.37, 0, 0.37, 0.74]) {
    const [x, , z] = bend(angle, 1.3);
    together(b, glow, [x, 0.87, z], [0, -angle, 0], () => {
      together(b, glow, [0, 0, 0], [0.42, 0, 0], () => {
        b.add(shapes.rounded(0.4, 0.05, 0.26, 0.02), STEEL_DARK, {});
        for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) glow.add(shapes.box(0.042, 0.014, 0.05), LEDS[(row * 5 + col * 3 + Math.round(angle * 10 + 20)) % LEDS.length], { p: [-0.15 + col * 0.06, 0.03, -0.075 + row * 0.075] });
      });
    });
    const [lx, , lz] = bend(angle, 1.152);
    glow.add(shapes.rounded(0.34, 0.03, 0.02, 0.008), MINT, { p: [lx, 0.4, lz], r: [0, -angle, 0] });
  }
}

export function createPetStation() {
  const { x, z } = COMPUTERS;
  const body = new Batch();
  const glow = new Batch();
  const rand = makeRandom(404);
  body.add(shapes.rounded(4.1, 3.08, 0.14, 0.06), STEEL, { p: [0, 1.66, 0] });
  body.add(shapes.rounded(3.9, 2.88, 0.06, 0.04), STEEL_DARK, { p: [0, 1.66, 0.07] });
  for (const side of [-1, 1]) glow.add(shapes.rounded(0.03, 2.6, 0.03, 0.012), MINT, { p: [side * 1.99, 1.62, 0.09] });
  glow.add(shapes.rounded(3.8, 0.03, 0.03, 0.012), MINT, { p: [0, 0.34, 0.1] });
  body.add(shapes.rounded(2.3, 1.3, 0.1, 0.05), STEEL_LIGHT, { p: [0, 1.92, 0.14] });
  body.add(shapes.rounded(2.18, 1.18, 0.1, 0.04), STEEL_DARK, { p: [0, 1.92, 0.16] });
  for (const screen of SCREENS) monitor(body, screen);
  for (const side of [-1, 1]) rack(body, glow, side);
  desk(body, glow);
  for (let i = 0; i < 7; i++) {
    const from = -1.7 + i * 0.56;
    const drop = Array.from({ length: 5 }, (_, k) => new THREE.Vector3(from + Math.sin(k * 1.4 + i) * 0.05, 1.18 - k * 0.27, 0.15 + Math.sin(k * 1.1) * 0.05 + rand() * 0.02));
    body.add(shapes.tube(drop, 0.022, 10), [0x1a2430, 0x2f6f74, 0x8a4a42][i % 3]);
  }
  body.add(shapes.cylinder(0.34, 0.4, 0.1, 28), STEEL_LIGHT, { p: [0, 0.05, 1.95] });
  body.add(shapes.cylinder(0.28, 0.3, 0.06, 28), STEEL_DARK, { p: [0, 0.12, 1.95] });
  glow.add(shapes.torus(0.27, 0.018, 28), MINT, { p: [0, 0.15, 1.95], r: [Math.PI / 2, 0, 0] });

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = -Math.PI / 2;
  group.scale.setScalar(COMPUTERS.size);
  const still = new THREE.Group();
  still.add(body.mesh(undefined, { shadow: false }), glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false }));
  const wallArt = liveCanvas(WALL);
  const rowsOf = SCREENS.length / WALL.cols;
  for (const { x: sx, y, w, h, turn, art } of SCREENS) {
    const shape = new THREE.PlaneGeometry(w, h);
    const { uv } = shape.attributes;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((art % WALL.cols) + uv.getX(k)) / WALL.cols, 1 - (Math.floor(art / WALL.cols) + 1 - uv.getY(k)) / rowsOf);
    const face = new THREE.Mesh(shape, lit(wallArt.texture));
    face.position.set(sx + Math.sin(turn) * 0.04, y, 0.2 + Math.cos(turn) * 0.04);
    face.rotation.y = turn;
    still.add(face);
  }
  const main = liveCanvas(MAIN);
  const lights = liveCanvas(RACK);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 1.08), lit(main.texture));
  wall.position.set(0, 1.92, 0.215);
  still.add(wall);
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.96), lit(lights.texture));
    const turn = -side * 0.42;
    face.position.set(side * 2.3 + Math.sin(turn) * 0.386, 1.17, 0.42 + Math.cos(turn) * 0.386);
    face.rotation.y = turn;
    still.add(face);
  }
  const print = new Batch();
  pawPrint(print, MINT, { depth: 0.1, fine: false });
  const ghost = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending });
  const hologram = print.mesh(ghost, { shadow: false });
  hologram.scale.setScalar(0.4);
  hologram.position.set(0, 0.78, 1.95);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.9, 28, 1, true), new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.position.set(0, 0.6, 1.95);
  for (const mesh of [hologram, cone]) mesh.raycast = () => {};
  group.add(still, hologram, cone);

  function paintRack(t) {
    const { ctx } = lights;
    const { width, height, rows, cols } = RACK;
    ctx.fillStyle = '#121c28';
    ctx.fillRect(0, 0, width, height);
    const tall = height / rows;
    for (let row = 0; row < rows; row++) {
      ctx.fillStyle = '#2b3a4a';
      ctx.fillRect(7, row * tall + 3, width - 14, tall - 6);
      ctx.fillStyle = '#182432';
      for (let k = 0; k < 5; k++) ctx.fillRect(14, row * tall + 6 + k * 2.4, 42, 1.3);
      for (let col = 0; col < cols; col++) {
        const on = Math.sin(t * (2 + ((row * 7 + col * 3) % 5)) + row * 2.3 + col * 1.7) > -0.15;
        ctx.fillStyle = on ? hex(LEDS[(row * 3 + col) % LEDS.length]) : '#233242';
        ctx.fillRect(66 + col * 11, row * tall + tall / 2 - 3, 7, 6);
      }
    }
    lights.texture.needsUpdate = true;
  }

  function paintWall(t) {
    const { ctx } = wallArt;
    const [w, h] = [WALL.width / WALL.cols, WALL.height / rowsOf];
    PANELS.forEach((paint, i) => {
      ctx.save();
      ctx.translate((i % WALL.cols) * w, Math.floor(i / WALL.cols) * h);
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      backdrop(ctx, w, h, 24);
      paint(ctx, w, h, t);
      ctx.restore();
    });
    wallArt.texture.needsUpdate = true;
  }

  function paintCenter(t, facts) {
    paintMain(main.ctx, MAIN.width, MAIN.height, t, facts);
    main.texture.needsUpdate = true;
  }

  const ROUND = [paintCenter, paintWall, paintRack];
  for (const paint of ROUND) paint(0, { lodgers: 0, tended: 0 });
  let paintAt = 0;
  let turnOf = 0;
  return {
    group,
    still,
    update(t, facts) {
      if (!group.visible) return;
      hologram.rotation.y = t * 0.9;
      hologram.position.y = 0.78 + Math.sin(t * 1.6) * 0.04;
      ghost.opacity = 0.56 + 0.1 * Math.sin(t * 7);
      if (t < paintAt) return;
      paintAt = t + REPAINT;
      ROUND[turnOf](t, facts);
      turnOf = (turnOf + 1) % ROUND.length;
    },
  };
}
