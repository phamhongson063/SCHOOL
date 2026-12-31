import * as THREE from 'three';
import { glowPoolTexture, paintedTexture } from './toon.js';
import { additive } from './arenaIsland.js';
import { makeRandom } from './random.js';
import { SPIRIT } from './config.js';

const TAU = Math.PI * 2;
const SPAN = 3.6;
const BLOOM_AT = 1.75;
const RAIN = { count: 240, from: 0.1, last: 1.75, fall: 0.75, colors: [0xbff8ff, 0xffffff, 0x9ff0d8] };
const SWIRL = { count: 90, turns: 2.6, colors: [0xfff2a8, 0xffd0ee, 0xc8fff2] };
const TRAIL = { each: 9, gap: 0.022 };
const FLIGHT = { bulb: { from: 0.1, gap: 0.2, time: 1.05 }, gem: { from: 0.3, gap: 0.28, time: 0.95 } };
const BURST = 60;
const POINTS = RAIN.count + SWIRL.count + (SPIRIT.care.intellect + SPIRIT.care.diamond) * TRAIL.each + BURST;

const smooth = (k) => k * k * (3 - 2 * k);
const clamp = (k) => Math.min(1, Math.max(0, k));

const emojiTexture = (emoji) =>
  paintedTexture(128, 128, (ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    ctx.font = `${size * 0.74}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, size / 2, size * 0.54);
  });

const waveTexture = () =>
  paintedTexture(256, 256, (ctx, size) => {
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);
    const ring = ctx.createRadialGradient(c, c, 0, c, c, c);
    for (const [at, alpha] of [[0, 0], [0.5, 0.04], [0.74, 0.3], [0.83, 0.95], [0.88, 0.35], [1, 0]]) ring.addColorStop(at, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = ring;
    ctx.fillRect(0, 0, size, size);
  });

export function createSpiritRitual() {
  const group = new THREE.Group();
  group.visible = false;
  const rand = makeRandom(6464);
  const glow = glowPoolTexture([[0, 1], [0.3, 0.55], [1, 0]]);
  const spriteOf = (map, color, blending = THREE.AdditiveBlending) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending }));
    sprite.renderOrder = 7;
    group.add(sprite);
    return sprite;
  };
  const gift = (emoji, color) => {
    const map = emojiTexture(emoji);
    return () => {
      const halo = spriteOf(glow, color);
      const icon = spriteOf(map, 0xffffff, THREE.NormalBlending);
      icon.renderOrder = 8;
      return { halo, icon };
    };
  };
  const newBulb = gift('💡', 0xffe27a);
  const newGem = gift('💎', 0x7fdcff);
  const bulbs = Array.from({ length: SPIRIT.care.intellect }, newBulb);
  const gems = Array.from({ length: SPIRIT.care.diamond }, newGem);
  const cloud = spriteOf(glow, 0xb8fff4);
  const flash = spriteOf(glow, 0xfff0d8);
  const wave = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), additive({ map: waveTexture(), color: 0xffe9b8 }));
  wave.rotation.x = -Math.PI / 2;
  wave.renderOrder = 6;
  group.add(wave);

  const sparks = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ map: glow, size: 0.2, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  const spots = new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3);
  const tones = new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3);
  sparks.geometry.setAttribute('position', spots);
  sparks.geometry.setAttribute('color', tones);
  sparks.frustumCulled = false;
  sparks.renderOrder = 6;
  group.add(sparks);

  const pick = (colors) => new THREE.Color(colors[Math.floor(rand() * colors.length)]);
  const rain = Array.from({ length: RAIN.count }, () => ({ a: rand() * TAU, r: Math.sqrt(rand()), at: RAIN.from + rand() * (RAIN.last - RAIN.from), tone: pick(RAIN.colors) }));
  const swirl = Array.from({ length: SWIRL.count }, (_, i) => ({ k: i / SWIRL.count, lag: rand() * 0.12, tone: pick(SWIRL.colors) }));
  const burst = Array.from({ length: BURST }, () => ({ a: rand() * TAU, up: rand(), far: 0.5 + rand() * 0.9, tone: pick(SWIRL.colors) }));
  const warm = new THREE.Color(0xffe27a);
  const cool = new THREE.Color(0x7fdcff);
  const target = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let play = null;
  let slot = 0;

  function spark(x, y, z, tone, strength) {
    spots.setXYZ(slot, x, y, z);
    tones.setXYZ(slot, tone.r * strength, tone.g * strength, tone.b * strength);
    slot += 1;
  }

  function along(k, bow) {
    const e = smooth(k);
    spot.lerpVectors(play.from, target, e);
    spot.y += Math.sin(e * Math.PI) * bow;
    const swing = Math.sin(e * Math.PI) * play.side * bow * 0.7;
    spot.x += play.across.x * swing;
    spot.z += play.across.z * swing;
    return spot;
  }

  function fly(gifts, plan, tone, aim) {
    gifts.forEach(({ halo, icon }, i) => {
      const k = (play.age - plan.from - i * plan.gap) / plan.time;
      const shown = k > 0 && k < 1;
      halo.visible = shown;
      icon.visible = shown;
      aim(i);
      play.side = i % 2 ? -1 : 1;
      const bow = 1.1 + i * 0.35;
      if (shown) {
        along(k, bow);
        const size = 0.52 * Math.min(1, k * 6) * (1 - smooth(clamp((k - 0.78) / 0.22)) * 0.75);
        icon.position.copy(spot);
        halo.position.copy(spot);
        icon.scale.setScalar(size);
        halo.scale.setScalar(size * 2.6);
      }
      for (let n = 0; n < TRAIL.each; n++) {
        const back = k - (n + 1) * TRAIL.gap * 1.6;
        if (back <= 0 || back >= 1) {
          spark(0, -999, 0, tone, 0);
          continue;
        }
        along(back, bow);
        spark(spot.x, spot.y, spot.z, tone, (1 - n / TRAIL.each) * 0.9);
      }
    });
  }

  function shower() {
    const { base, tall, reach, age } = play;
    const top = base.y + tall + 1.1;
    for (const drop of rain) {
      const k = (age - drop.at) / RAIN.fall;
      if (k <= 0 || k >= 1) {
        spark(0, -999, 0, drop.tone, 0);
        continue;
      }
      const r = drop.r * reach;
      spark(base.x + Math.cos(drop.a) * r, top - (top - base.y - 0.1) * k * (0.35 + 0.65 * k), base.z + Math.sin(drop.a) * r, drop.tone, 1 - k * 0.45);
    }
    const veil = clamp(age / 0.35) * (1 - clamp((age - RAIN.last) / 0.5));
    cloud.position.set(base.x, top + 0.1, base.z);
    cloud.scale.set(reach * 2.6, reach * 0.95, 1);
    cloud.material.opacity = veil * 0.75;
  }

  function spiral() {
    const { base, tall, reach, age } = play;
    for (const mote of swirl) {
      const k = clamp((age - 0.25 - mote.lag) / 1.6) * 1.35 - mote.k * 0.35;
      if (k <= 0 || k >= 1) {
        spark(0, -999, 0, mote.tone, 0);
        continue;
      }
      const a = k * SWIRL.turns * TAU + (mote.k > 0.5 ? Math.PI : 0);
      const r = reach * (0.55 + 0.35 * Math.sin(k * Math.PI));
      spark(base.x + Math.cos(a) * r, base.y + 0.15 + tall * k, base.z + Math.sin(a) * r, mote.tone, Math.sin(k * Math.PI));
    }
  }

  function flourish() {
    const { base, tall, reach, age } = play;
    const k = clamp((age - BLOOM_AT) / 1.1);
    const live = k > 0 && k < 1;
    flash.visible = live;
    wave.visible = live;
    const out = 1 - (1 - k) ** 3;
    if (live) {
      flash.position.set(base.x, base.y + tall * 0.62, base.z);
      flash.scale.setScalar(tall * (0.9 + out * 1.3));
      flash.material.opacity = (1 - k) ** 1.6 * 0.95;
      wave.position.set(base.x, base.y + 0.1, base.z);
      wave.scale.setScalar(0.6 + out * reach * 2);
      wave.material.opacity = (1 - k) * 0.9;
    }
    for (const mote of burst) {
      if (!live) {
        spark(0, -999, 0, mote.tone, 0);
        continue;
      }
      const r = out * reach * mote.far * 1.5;
      spark(base.x + Math.cos(mote.a) * r, base.y + tall * (0.35 + mote.up * 0.6) + out * 0.5 - k * k * 1.3, base.z + Math.sin(mote.a) * r, mote.tone, 1 - k);
    }
  }

  return {
    group,
    get growing() {
      return !!play && !play.bloomed;
    },
    get glow() {
      if (!play) return 0;
      return play.age < BLOOM_AT ? clamp(play.age / BLOOM_AT) * 0.25 : (1 - clamp((play.age - BLOOM_AT) / 1.5)) ** 1.5;
    },
    get swell() {
      if (!play?.bloomed) return 1;
      const k = clamp((play.age - BLOOM_AT) / 0.7);
      return 0.84 + 0.16 * (1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2);
    },
    start({ from, base, tall, onBloom }) {
      const dx = base.x - from.x;
      const dz = base.z - from.z;
      const length = Math.hypot(dx, dz) || 1;
      play = { age: 0, bloomed: false, onBloom, side: 1, from: new THREE.Vector3(from.x, from.y + 1.25, from.z), base, tall, reach: Math.max(0.9, tall * 0.42), across: { x: -dz / length, z: dx / length } };
      group.visible = true;
    },
    update(dt) {
      if (!play) return;
      play.age += dt;
      const { base, tall } = play;
      slot = 0;
      shower();
      spiral();
      fly(bulbs, FLIGHT.bulb, warm, (i) => target.set(base.x + (i - 1) * tall * 0.14, base.y + tall * 0.8, base.z));
      fly(gems, FLIGHT.gem, cool, (i) => target.set(base.x, base.y + tall * (0.16 + i * 0.1), base.z));
      flourish();
      spots.needsUpdate = true;
      tones.needsUpdate = true;
      if (!play.bloomed && play.age >= BLOOM_AT) {
        play.bloomed = true;
        play.onBloom?.();
      }
      if (play.age >= SPAN) {
        play = null;
        group.visible = false;
      }
    },
  };
}
