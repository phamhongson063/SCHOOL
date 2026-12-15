import * as THREE from 'three';
import { keepCanvas } from './canvasRestore.js';

function badgeTexture(emoji) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  paintBadge(canvas.getContext('2d'), size, emoji);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return keepCanvas(texture, (ctx) => paintBadge(ctx, size, emoji), { release: true });
}

export function badgeMaterial(emoji) {
  return new THREE.SpriteMaterial({ map: badgeTexture(emoji), transparent: true, depthWrite: false });
}

function paintBadge(ctx, size, emoji) {
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6d8';
  ctx.fill();
  ctx.lineWidth = size * 0.06;
  ctx.strokeStyle = '#c9962f';
  ctx.stroke();
  const digits = /^\d+$/.test(emoji) ? emoji.length : 0;
  ctx.fillStyle = '#6b4a12';
  ctx.font = `${digits ? 'bold ' : ''}${size * (digits > 1 ? 0.42 : 0.5)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, size / 2, size / 2 + size * 0.03);
}
