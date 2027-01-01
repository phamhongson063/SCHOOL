import * as THREE from 'three';
import { CARE_PODS, COMPUTERS, WALL_SCREEN } from './petHousePlan.js';
import { pawPrint } from './petHouseShell.js';
import { Batch, paintedTexture, shade, shapes, toonMaterial } from './toon.js';

const SHELL = 0xf3f4ee;
const SHELL_DARK = 0xc8d0cb;
const SAGE = 0x86b583;
const SLATE = 0x3c4a55;
const MINT = 0x8ff0dc;
const CORAL = 0xff9a86;
const AMBER = 0xffd36e;
const PODS = [0xff8f7d, 0x8cc5e0, 0xffd36e, 0x9fd08c, 0xc9b0f0, 0xf3b0cc];
const TAU = Math.PI * 2;
const REPAINT = 0.25;
const PARKED = 0.56;
const SCREEN = { width: 512, height: 256 };
const PC = { width: 256, height: 176 };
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

function paintBox(ctx, w, h) {
  backdrop(ctx, w, h);
  PODS.forEach((hex, i) => {
    const x = 52 + (i % 3) * 76;
    const y = 52 + Math.floor(i / 3) * 74;
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.roundRect(x - 31, y - 31, 62, 62, 13);
    ctx.fill();
    paw(ctx, x, y + 2, 21, `#${hex.toString(16).padStart(6, '0')}`);
  });
}

function paintChart(ctx, w, h) {
  backdrop(ctx, w, h);
  [0.35, 0.5, 0.44, 0.68, 0.6, 0.85].forEach((share, i) => {
    ctx.fillStyle = i === 5 ? '#ffd36e' : INK;
    ctx.beginPath();
    ctx.roundRect(28 + i * 35, 150 - share * 92, 23, share * 92, 6);
    ctx.fill();
  });
  paw(ctx, 52, 38, 16, '#ff9a86');
}

const lit = (texture) => new THREE.MeshBasicMaterial({ map: texture });

function carePod(b, glow, { x, z, y }) {
  b.group([x, 0, z], [0, 0, 0], () => {
    b.add(shapes.rounded(1.5, 0.16, 0.78, 0.07), SLATE, { p: [0, 0.1, 0] });
    b.add(shapes.rounded(1.72, 0.46, 0.94, 0.18), SHELL, { p: [0, 0.4, 0] });
    b.add(shapes.rounded(1.62, 0.1, 0.86, 0.05), SAGE, { p: [0, 0.63, 0] });
    b.add(shapes.rounded(1.42, 0.09, 0.7, 0.045), shade(SAGE, 1.24), { p: [0, y - 0.05, 0] });
    b.add(shapes.sphere(0.2, 14, 10), SHELL, { p: [-0.56, y + 0.03, 0], s: [0.75, 0.42, 1.35] });
    for (const side of [-1, 1]) b.add(shapes.rounded(0.3, 0.3, 0.1, 0.045), SHELL_DARK, { p: [0.12, 0.72, side * 0.47] });
    b.add(shapes.rounded(0.16, 0.62, 0.2, 0.06), SHELL_DARK, { p: [-0.82, 0.95, 0.24] });
    b.add(shapes.rounded(0.12, 0.34, 0.46, 0.05), SHELL, { p: [-0.78, 1.34, 0.12] });
  });
  glow.add(shapes.rounded(1.3, 0.05, 0.02, 0.01), MINT, { p: [x, 0.42, z + 0.475] });
  glow.add(shapes.rounded(1.3, 0.05, 0.02, 0.01), MINT, { p: [x, 0.42, z - 0.475] });
  glow.add(shapes.rounded(0.02, 0.05, 0.6, 0.01), MINT, { p: [x + 0.865, 0.42, z] });
  glow.add(shapes.rounded(0.02, 0.22, 0.34, 0.01), MINT, { p: [x - 0.715, 1.35, z + 0.12] });
}

function computers(b, glow) {
  const { x, z, seats } = COMPUTERS;
  const top = new THREE.Shape();
  top.moveTo(-1.3, 0.3);
  top.lineTo(1.3, 0.3);
  top.quadraticCurveTo(1.38, 0.02, 1.2, -0.22);
  top.quadraticCurveTo(0, -0.42, -1.2, -0.22);
  top.quadraticCurveTo(-1.38, 0.02, -1.3, 0.3);
  b.add(new THREE.ExtrudeGeometry(top, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 }), SHELL, { p: [x, 0.82, z], r: [Math.PI / 2, 0, 0] });
  for (const side of [-1, 1]) b.add(shapes.rounded(0.34, 0.72, 0.46, 0.08), side < 0 ? SAGE : SHELL_DARK, { p: [x + side * 1.02, 0.37, z + 0.03] });
  b.add(shapes.rounded(1.8, 0.5, 0.06, 0.02), SHELL_DARK, { p: [x, 0.5, z + 0.22] });
  for (const dx of seats) {
    b.add(shapes.cylinder(0.15, 0.17, 0.03, 20), SHELL_DARK, { p: [x + dx, 0.86, z + 0.08] });
    b.limb([x + dx, 0.86, z + 0.1], [x + dx, 1.06, z + 0.14], 0.035, SHELL_DARK, { capsule: false });
    b.group([x + dx, 1.27, z + 0.1], [0.1, 0, 0], () => {
      b.add(shapes.rounded(0.86, 0.6, 0.09, 0.045), SHELL, {});
      for (const side of [-1, 1]) b.add(shapes.cone(0.1, 0.18, 8), SHELL, { p: [side * 0.29, 0.36, 0], r: [0, 0, -side * 0.3], s: [1, 1, 0.5] });
      b.group([0, 0, 0.05], [0, 0, 0], () => pawPrint(b, SAGE, { depth: 0.05, fine: false }), 0.32);
    });
    b.add(shapes.rounded(0.56, 0.035, 0.2, 0.015), SHELL_DARK, { p: [x + dx, 0.87, z - 0.13], r: [-0.05, 0, 0] });
    for (let row = 0; row < 3; row++) b.add(shapes.box(0.5, 0.012, 0.035), row === 1 ? MINT : SHELL, { p: [x + dx, 0.894, z - 0.075 - row * 0.055], r: [-0.05, 0, 0] });
    b.add(shapes.sphere(0.055, 10, 8), SHELL, { p: [x + dx - 0.4, 0.865, z - 0.12], s: [0.8, 0.5, 1.15] });
  }
  b.add(shapes.lathe([[0, 0], [0.06, 0], [0.07, 0.13], [0.06, 0.14], [0, 0.1]], 14), CORAL, { p: [x, 0.85, z + 0.05] });
  for (let i = 0; i < 4; i++) glow.add(shapes.sphere(0.022, 6, 5), [MINT, AMBER, MINT, CORAL][i], { p: [x + 1.02, 0.6 - i * 0.1, z - 0.205] });
  for (const side of [-1, 1]) {
    b.add(shapes.cylinder(0.22, 0.2, 0.1, 20), side < 0 ? CORAL : SAGE, { p: [x + side * 0.62, 0.46, z - 0.7] });
    b.add(shapes.cylinder(0.035, 0.035, 0.38, 10), SHELL_DARK, { p: [x + side * 0.62, 0.22, z - 0.7] });
    b.add(shapes.cylinder(0.17, 0.19, 0.04, 18), SHELL_DARK, { p: [x + side * 0.62, 0.03, z - 0.7] });
  }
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
  for (const pod of CARE_PODS) carePod(body, glow, pod);
  computers(body, glow);
  const still = new THREE.Group();
  still.add(body.mesh(undefined, { shadow: false }), glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { shadow: false }));
  const tiltedBack = 0.1;
  for (const [i, paint] of [paintBox, paintChart].entries()) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.5), lit(paintedTexture(PC.width, PC.height, paint)));
    const pivot = new THREE.Group();
    pivot.position.set(COMPUTERS.x + COMPUTERS.seats[i], 1.27, COMPUTERS.z + 0.1);
    pivot.rotation.x = tiltedBack;
    face.position.z = -0.047;
    face.rotation.y = Math.PI;
    pivot.add(face);
    still.add(pivot);
  }

  const canvas = document.createElement('canvas');
  canvas.width = SCREEN.width;
  canvas.height = SCREEN.height;
  const ctx = canvas.getContext('2d');
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.generateMipmaps = false;
  picture.minFilter = THREE.LinearFilter;
  paintWall(ctx, SCREEN.width, SCREEN.height, 0, false);
  const screen = wallScreen(picture);

  const arcs = { shell: new THREE.TorusGeometry(0.62, 0.055, 8, 28, Math.PI), light: new THREE.TorusGeometry(0.56, 0.018, 6, 28, Math.PI), sheet: new THREE.CircleGeometry(0.55, 28, 0, Math.PI), dome: new THREE.CylinderGeometry(0.5, 0.5, 1.5, 24, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2) };
  const shellPaint = toonMaterial({ color: SHELL });
  const mintPaint = new THREE.MeshBasicMaterial({ color: MINT });
  const glassPaint = new THREE.MeshBasicMaterial({ color: 0xd9fff6, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const pods = CARE_PODS.map(({ x, z }) => {
    const ring = new THREE.Group();
    const beam = new THREE.Mesh(arcs.sheet, new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    ring.add(new THREE.Mesh(arcs.shell, shellPaint), new THREE.Mesh(arcs.light, mintPaint), beam);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(x + PARKED, 0.7, z);
    const dome = new THREE.Mesh(arcs.dome, glassPaint);
    dome.position.set(x, 0.72, z);
    dome.renderOrder = 3;
    for (const mesh of [...ring.children, dome]) mesh.raycast = () => {};
    return { x, ring, beam, dome };
  });

  const group = new THREE.Group();
  group.add(still, screen, ...pods.flatMap(({ ring, dome }) => [ring, dome]));
  let paintAt = 0;
  return {
    group,
    still,
    screen,
    update(t, { tended }) {
      pods.forEach(({ x, ring, beam, dome }, i) => {
        const busy = tended[i];
        ring.position.x = x + (busy ? Math.sin(t * 1.1 + i * 1.7) * PARKED : PARKED);
        beam.material.opacity = busy ? 0.22 + 0.08 * Math.sin(t * 6 + i) : 0;
        dome.visible = busy;
      });
      if (t < paintAt || !screen.visible) return;
      paintAt = t + REPAINT;
      paintWall(ctx, SCREEN.width, SCREEN.height, t, tended.some(Boolean));
      picture.needsUpdate = true;
    },
  };
}
