import * as THREE from 'three';
import { additive, moteTexture } from './arenaIsland.js';
import { createLanternGlow } from './lanternGlow.js';
import { ALTAR } from './petHousePlan.js';
import { makeRandom } from './random.js';
import { paintedTexture } from './toon.js';

export const RITE = { charge: 1.4, swap: 2.9, end: 5.4, top: ALTAR.tiers.at(-1)[1] };

const ORB = { y: 3.75, size: 0.36 };
const RING = { radius: 0.85, gems: 9 };
const HALOS = [{ radius: 1.45, tube: 0.045, color: 0xffe2a0, tilt: 0.42, pace: 0.5 }, { radius: 1.85, tube: 0.03, color: 0xb7f0e6, tilt: -0.3, pace: -0.36 }];
const PILLAR = { height: 6, layers: [[0.5, 0.6, 0.62, 0.9], [0.86, 0.4, -0.4, -0.5], [1.24, 0.24, 0.26, 0.3]] };
const MOTES = { count: 140, high: 5.6 };
const LILAC = 0xcdb2ff;
const MINT = 0xb7f0e6;
const TAU = Math.PI * 2;
const smooth = (k) => k * k * (3 - 2 * k);
const ramp = (value, from, to) => smooth(Math.min(1, Math.max(0, (value - from) / (to - from))));

const streaks = () =>
  paintedTexture(256, 256, (ctx, w, h = w) => {
    const rand = makeRandom(5511);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const x = rand() * w;
      const wide = 5 + rand() * 26;
      const y = rand() * h;
      const tall = h * (0.35 + rand() * 0.6);
      for (const shift of [0, -w, w]) for (const drop of [0, -h]) {
        const fade = ctx.createLinearGradient(0, y + drop, 0, y + drop + tall);
        const light = 0.1 + rand() * 0.2;
        fade.addColorStop(0, 'rgba(255,255,255,0)');
        fade.addColorStop(0.5, `rgba(255,255,255,${light})`);
        fade.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = fade;
        for (let k = 0; k < 4; k++) ctx.fillRect(x + shift - (wide * (4 - k)) / 8, y + drop, (wide * (4 - k)) / 4, tall);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  });

const fading = () =>
  paintedTexture(8, 128, (ctx, w, h = 128) => {
    const fade = ctx.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#000');
    fade.addColorStop(0.35, '#2c2c2c');
    fade.addColorStop(0.75, '#9a9a9a');
    fade.addColorStop(0.95, '#fff');
    fade.addColorStop(1, '#bbb');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  });

const seal = () =>
  paintedTexture(512, 512, (ctx, size) => {
    const c = size / 2;
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 12;
    for (const [r, wide] of [[0.95, 5], [0.88, 2], [0.6, 3], [0.34, 2]]) {
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.arc(c, c, c * r, 0, TAU);
      ctx.stroke();
    }
    ctx.lineWidth = 2.5;
    for (const start of [0, TAU / 6]) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) ctx.lineTo(c + Math.sin(start + (i * TAU) / 3) * c * 0.6, c - Math.cos(start + (i * TAU) / 3) * c * 0.6);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      ctx.beginPath();
      if (i % 4 === 0) ctx.arc(c + Math.sin(a) * c * 0.74, c - Math.cos(a) * c * 0.74, 9, 0, TAU);
      else ctx.ellipse(c + Math.sin(a) * c * 0.74, c - Math.cos(a) * c * 0.74, 3, 10, a, 0, TAU);
      ctx.fill();
    }
  });

export function createPetAltar() {
  const group = new THREE.Group();
  group.position.set(ALTAR.x, 0, ALTAR.z);
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(ORB.size), new THREE.MeshBasicMaterial({ color: LILAC }));
  orb.scale.y = 1.45;
  const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.085), new THREE.MeshBasicMaterial({ color: MINT }), RING.gems);
  gems.frustumCulled = false;
  gems.raycast = () => {};
  const glow = createLanternGlow(
    [
      { position: new THREE.Vector3(0, ORB.y, 0), tint: LILAC, intensity: 0.7 },
      { position: new THREE.Vector3(-2.35, 1.6, 0), tint: 0xff9a5a, intensity: 0.4 },
      { position: new THREE.Vector3(2.35, 1.6, 0), tint: 0x7fc4ff, intensity: 0.4 },
    ],
    { warmth: 0.1, rays: false, size: 2 },
  );
  const halos = HALOS.map(({ radius, tube, color, tilt, pace }) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color }));
    mesh.raycast = () => {};
    group.add(mesh);
    return { mesh, tilt, pace };
  });
  group.add(orb, gems, glow.object);

  const show = new THREE.Group();
  show.position.y = RITE.top;
  show.visible = false;
  const tint = new THREE.Color(0xffffff);
  const painted = [];
  const lit = (options) => {
    const material = additive({ opacity: 0, fog: false, ...options });
    painted.push(material);
    return material;
  };
  const fade = fading();
  const pillar = PILLAR.layers.map(([radius, strength, rise, spin]) => {
    const map = streaks();
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 0.7);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.16, radius, PILLAR.height, 40, 1, true).translate(0, PILLAR.height / 2, 0), lit({ map, alphaMap: fade }));
    show.add(mesh);
    return { mesh, map, strength, rise, spin };
  });
  const sealMap = seal();
  const seals = [[1.75, 0.5, 0.9], [1.1, -0.9, 0.6]].map(([radius, spin, strength], i) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2), lit({ map: sealMap }));
    mesh.position.y = 0.02 + i * 0.03;
    show.add(mesh);
    return { mesh, spin, strength };
  });
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2), lit({}));
  wave.position.y = 0.05;
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  flash.position.y = 0.9;
  const rand = makeRandom(930);
  const seeds = Array.from({ length: MOTES.count }, () => ({ at: rand(), angle: rand() * TAU, reach: 0.25 + rand() * 1.15, pace: 0.22 + rand() * 0.3 }));
  const spots = new THREE.BufferGeometry();
  spots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES.count * 3), 3));
  const dust = new THREE.Points(spots, new THREE.PointsMaterial({ size: 0.15, map: moteTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
  dust.frustumCulled = false;
  show.add(wave, flash, dust);
  for (const part of show.children) part.raycast = () => {};
  group.add(show);

  const matrix = new THREE.Matrix4();
  let spin = 0;
  let from = -Infinity;

  function perform(age, dt, t) {
    const power = ramp(age, 0, RITE.charge) * (1 - ramp(age, RITE.swap + 0.5, RITE.end));
    const burst = age < RITE.swap ? ramp(age, RITE.swap - 0.5, RITE.swap) : 1 - ramp(age, RITE.swap, RITE.swap + 0.9);
    for (const { mesh, map, strength, rise, spin: turn } of pillar) {
      map.offset.y -= dt * Math.abs(rise) * (1 + burst);
      mesh.rotation.y += dt * turn * (1 + power);
      mesh.scale.set(0.35 + 0.65 * power + burst * 0.16, 1, 0.35 + 0.65 * power + burst * 0.16);
      mesh.material.opacity = strength * (power * 0.85 + burst * 0.5);
    }
    for (const { mesh, spin: turn, strength } of seals) {
      mesh.rotation.y += dt * turn * (1 + power * 1.6);
      mesh.scale.setScalar(0.3 + 0.7 * ramp(age, 0, 0.9));
      mesh.material.opacity = strength * power * (0.82 + 0.18 * Math.sin(t * 5)) + burst * 0.3;
    }
    const ring = (age - RITE.swap) / 1.1;
    wave.visible = ring > 0 && ring < 1;
    wave.scale.setScalar(0.5 + Math.sqrt(Math.max(0, ring)) * 2.9);
    wave.material.opacity = Math.max(0, 1 - ring) ** 1.6 * 0.8;
    flash.scale.setScalar(1.2 + power * 1.6 + burst * 3.4);
    flash.material.opacity = power * 0.26 + burst * 0.72;
    const at = spots.attributes.position;
    seeds.forEach(({ at: start, angle, reach, pace }, i) => {
      const climb = (start + t * pace * (1 + burst * 0.6)) % 1;
      const turn = angle + t * 1.3 + climb * 4.2;
      const wide = reach * (1 - climb * 0.35);
      at.setXYZ(i, Math.cos(turn) * wide, climb * MOTES.high, Math.sin(turn) * wide);
    });
    at.needsUpdate = true;
    dust.material.opacity = Math.min(1, power * 0.95 + burst * 0.3);
    return power + burst * 0.5;
  }

  return {
    group,
    get flaring() {
      return show.visible;
    },
    flare(t, color = 0xf2e6ff) {
      from = t;
      tint.setHex(color);
      for (const material of painted) material.color.copy(tint);
      flash.material.color.copy(tint).lerp(new THREE.Color(0xffffff), 0.6);
      dust.material.color.copy(tint).lerp(new THREE.Color(0xffffff), 0.35);
    },
    update(dt, t) {
      const age = t - from;
      show.visible = age >= 0 && age < RITE.end;
      const power = show.visible ? perform(age, dt, t) : 0;
      spin += dt * (0.5 + power * 5);
      orb.position.y = ORB.y + Math.sin(t * 1.3) * 0.06 + power * 1.1;
      for (const { mesh, tilt, pace } of halos) {
        mesh.position.y = orb.position.y;
        mesh.rotation.set(tilt + Math.sin(t * 0.7 + pace) * 0.08, spin * pace * 2, tilt * 0.6);
        mesh.scale.setScalar(1 + power * 0.25);
      }
      orb.rotation.y = spin * 1.4;
      for (let i = 0; i < RING.gems; i++) {
        const a = spin + (i / RING.gems) * TAU;
        const reach = RING.radius * (1 + power * 0.9);
        matrix.makeRotationY(a).setPosition(Math.cos(a) * reach, orb.position.y + Math.sin(a * 2 + t) * 0.09, Math.sin(a) * reach);
        gems.setMatrixAt(i, matrix);
      }
      gems.instanceMatrix.needsUpdate = true;
      glow.update(t, 0.75 + power * 0.5);
    },
  };
}
