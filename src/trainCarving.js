import * as THREE from 'three';
import { repaintCanvas } from './canvasRestore.js';
import { paintedTexture } from './toon.js';
import { PANEL } from './trainGateRock.js';

const FACE = '"Baloo 2", "BIZ UDPGothic", system-ui, sans-serif';
const DENSITY = 280;
const LIFT = 0.012;
const css = (hex, f = 1) => `#${new THREE.Color(hex).multiplyScalar(f).getHexString()}`;

function letters(w, h, text, size, { ink, cut }) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const write = (dx, dy) => ctx.fillText(text, w / 2 + dx * size, h * 0.54 + dy * size);
  Object.assign(ctx, { font: `600 ${size}px ${FACE}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' });
  ctx.strokeStyle = css(cut, 0.5);
  ctx.fillStyle = css(cut, 0.5);
  ctx.lineWidth = size * 0.07;
  ctx.strokeText(text, w / 2, h * 0.54);
  write(0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = css(ink, 0.45);
  write(0.015, 0.035);
  ctx.fillStyle = css(ink);
  write(0.022, 0.06);
  return canvas;
}

export function carveName(text, look) {
  const [width, height] = [PANEL.half * 2, PANEL.tall * 2];
  const [w, h] = [Math.round(width * DENSITY), Math.round(height * DENSITY)];
  const map = paintedTexture(w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = `600 100px ${FACE}`;
    const size = Math.min(h * 0.72, (100 * w * 0.84) / ctx.measureText(text).width);
    Object.assign(ctx, { font: `600 ${size}px ${FACE}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' });
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = css(look.edge);
    ctx.lineWidth = size * 0.07;
    ctx.strokeText(text, w / 2 + size * 0.018, h * 0.54 + size * 0.032);
    ctx.globalAlpha = 1;
    ctx.drawImage(letters(w, h, text, size, look), 0, 0);
  });
  map.anisotropy = 8;
  document.fonts?.load(`600 40px ${FACE}`, text).then(() => repaintCanvas(map), () => {});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.position.set(0, PANEL.y, PANEL.z + LIFT);
  return mesh;
}
