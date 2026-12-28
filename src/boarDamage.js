import * as THREE from 'three';
import { DIGITS } from './bubble.js';
import { keepCanvas } from './canvasRestore.js';
import { between } from './random.js';

const POOL = 20;
const CELL = { width: 320, height: 256, unit: 11, gap: 5, margin: 90 };
const GLYPH = { width: 8, height: 14, minus: 4.6, slant: -0.14 };
const LAYERS = { edge: 6.2, rim: 4.6, core: 3.1, gloss: 0.75 };
const NUMBER = { height: 1.1, mine: 1.3, heavier: 0.1, order: 5 };
const FLASH = { size: 2.1, seconds: 0.24, spikes: 11, order: 4 };
const FLIGHT = { from: 3.8, rise: 1.15, ahead: 0.9, seconds: 1.15, mine: 1.45, fade: 0.62, follow: 5, spread: 0.6, scatter: 0.55 };
const PUNCH = { grow: 0.09, peak: 1.55, damp: 9, beat: 19 };
const SIDES = [0.25, -0.6, 0.95, -0.15, -1, 0.6];
const LOOKS = {
  crew: { edge: '#4a0d08', rim: '#fff3dc', core: ['#ffd9a0', '#ff6a3c', '#d81f1f'], flash: 0xff7a3a },
  mine: { edge: '#5a2a00', rim: '#fffbe6', core: ['#fff6a8', '#ffc61f', '#ff8a00'], flash: 0xffd84a },
};
const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function paintedTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return keepCanvas(texture, paint, { release: true });
}

function glyphsOf(amount) {
  const minus = { path: new Path2D(`M0 ${GLYPH.height / 2 + 0.6}H${GLYPH.minus}`), width: GLYPH.minus, flip: false };
  const digits = [...String(amount)].map((digit) => ({ path: new Path2D(DIGITS[digit]), width: GLYPH.width, flip: digit === '9' }));
  return [minus, ...digits];
}

function paintNumber(ctx, amount, look) {
  const { width, height, gap, margin } = CELL;
  const glyphs = glyphsOf(amount);
  const total = glyphs.reduce((sum, glyph) => sum + glyph.width, gap * (glyphs.length - 1));
  const unit = Math.min(CELL.unit, (width - margin) / total);
  const trace = (line, style, dx = 0, dy = 0) => {
    ctx.lineWidth = line;
    ctx.strokeStyle = style;
    let x = dx;
    for (const { path, width: wide, flip } of glyphs) {
      ctx.save();
      ctx.translate(x, dy);
      if (flip) ctx.transform(-1, 0, 0, -1, GLYPH.width, GLYPH.height);
      ctx.stroke(path);
      ctx.restore();
      x += wide + gap;
    }
  };
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.transform(1, 0, GLYPH.slant, 1, 0, 0);
  ctx.scale(unit, unit);
  ctx.translate(-total / 2, -GLYPH.height / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(20, 4, 0, 0.6)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 6;
  trace(LAYERS.edge, look.edge);
  ctx.shadowColor = 'transparent';
  trace(LAYERS.rim, look.rim);
  const core = ctx.createLinearGradient(0, -1, 0, GLYPH.height + 1);
  look.core.forEach((color, i) => core.addColorStop(i / (look.core.length - 1), color));
  trace(LAYERS.core, core);
  const gloss = ctx.createLinearGradient(0, 0, 0, GLYPH.height * 0.62);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  trace(LAYERS.gloss, gloss, -0.55, -0.6);
  ctx.restore();
}

function paintFlash(ctx) {
  const half = 128;
  const glow = ctx.createRadialGradient(half, half, 0, half, half, half);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.35, 'rgba(255, 255, 255, 0.75)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.clearRect(0, 0, half * 2, half * 2);
  ctx.fillStyle = glow;
  ctx.beginPath();
  for (let i = 0; i < FLASH.spikes * 2; i++) {
    const angle = (i * Math.PI) / FLASH.spikes;
    const reach = half * (i % 2 ? 0.34 : 0.74 + 0.24 * Math.abs(Math.sin(i * 2.3)));
    ctx.lineTo(half + Math.cos(angle) * reach, half + Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.fill();
}

function punch(age) {
  if (calmMotion.matches) return 1;
  if (age < PUNCH.grow) return THREE.MathUtils.lerp(0.35, PUNCH.peak, age / PUNCH.grow);
  const after = age - PUNCH.grow;
  return 1 + (PUNCH.peak - 1) * Math.exp(-PUNCH.damp * after) * Math.cos(PUNCH.beat * after);
}

export function createDamageNumbers(root) {
  const textures = new Map();
  const flashTexture = paintedTexture(256, 256, paintFlash);
  const right = new THREE.Vector3();
  const sprite = (map, order, options = {}) => {
    const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, ...options }));
    mesh.renderOrder = order;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  };
  const numberTexture = (amount, kind) => {
    const key = `${kind}:${amount}`;
    if (!textures.has(key)) textures.set(key, paintedTexture(CELL.width, CELL.height, (ctx) => paintNumber(ctx, amount, LOOKS[kind])));
    return textures.get(key);
  };
  const pops = Array.from({ length: POOL }, () => ({
    number: sprite(numberTexture(1, 'crew'), NUMBER.order),
    flash: sprite(flashTexture, FLASH.order, { blending: THREE.AdditiveBlending }),
    boar: null,
    age: 0,
  }));
  let turn = 0;

  const headOf = (boar) => ({ x: boar.x + Math.sin(boar.heading) * FLIGHT.ahead, z: boar.z + Math.cos(boar.heading) * FLIGHT.ahead });

  function hide(pop) {
    pop.boar = null;
    pop.number.visible = false;
    pop.flash.visible = false;
  }

  function fly(pop, dt) {
    pop.age += dt;
    const k = pop.age / pop.life;
    if (k >= 1) {
      hide(pop);
      return;
    }
    const head = headOf(pop.boar);
    const pull = 1 - Math.exp(-FLIGHT.follow * dt);
    pop.x += (head.x - pop.x) * pull;
    pop.z += (head.z - pop.z) * pull;
    const climb = 1 - (1 - k) ** 3;
    const side = pop.side * FLIGHT.spread * (0.5 + climb);
    const fading = Math.max(0, (k - FLIGHT.fade) / (1 - FLIGHT.fade));
    const height = NUMBER.height * pop.size * punch(pop.age) * (1 - fading * 0.25);
    const { number, flash } = pop;
    number.position.set(pop.x + right.x * side, FLIGHT.from + pop.lift + climb * FLIGHT.rise, pop.z + right.z * side);
    number.scale.set((height * CELL.width) / CELL.height, height, 1);
    number.material.opacity = 1 - fading;
    number.material.rotation = pop.tilt * (1 - climb);
    const spark = pop.age / FLASH.seconds;
    flash.visible = spark < 1 && !calmMotion.matches;
    if (!flash.visible) return;
    flash.position.copy(number.position);
    flash.scale.setScalar(FLASH.size * pop.size * (0.45 + 0.75 * Math.sqrt(spark)));
    flash.material.opacity = (1 - spark) ** 1.5;
  }

  return {
    pop(boar, amount, mine) {
      const pop = pops[turn];
      const kind = mine ? 'mine' : 'crew';
      const head = headOf(boar);
      Object.assign(pop, {
        boar,
        x: head.x,
        z: head.z,
        age: 0,
        life: mine ? FLIGHT.mine : FLIGHT.seconds,
        size: (mine ? NUMBER.mine : 1) * (1 + NUMBER.heavier * (amount - 1)),
        side: mine ? 0 : SIDES[turn % SIDES.length] + between(-0.15, 0.15),
        lift: mine ? 0 : between(0, FLIGHT.scatter),
        tilt: between(-0.3, 0.3),
      });
      pop.number.material.map = numberTexture(amount, kind);
      pop.number.renderOrder = NUMBER.order + (mine ? 0.5 : 0);
      pop.number.visible = true;
      pop.flash.material.color.setHex(LOOKS[kind].flash);
      pop.flash.material.rotation = between(0, Math.PI);
      turn = (turn + 1) % POOL;
    },
    update(dt, camera) {
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      for (const pop of pops) if (pop.boar) fly(pop, dt);
    },
    clear() {
      for (const pop of pops) if (pop.boar) hide(pop);
    },
  };
}
