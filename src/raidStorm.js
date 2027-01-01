import * as THREE from 'three';
import { LOW_POWER } from './quality.js';
import { between } from './random.js';

const DROPS = LOW_POWER ? 450 : 1100;
const BOX = { x: 34, y: 15, z: 26 };
const LOOKS = {
  dragon: { color: 0xa9cdf0, fall: -17, wind: [-5.5, 2], long: 1.05, wide: 0.022, alpha: 0.5, cloud: 0x2c3040, bolt: 0xaee0ff },
  bear: { color: 0xd8bf94, fall: -1.2, wind: [-15, 2.5], long: 1.2, wide: 0.026, alpha: 0.42, cloud: 0x4a4034, bolt: 0xffe0a0 },
};
const EVERY = { cloud: 0.3, gust: 0.16, bolt: [1.6, 4.2], twister: [6, 11], splash: 0.05 };
const RISE = 0.8;
const FAR = { min: 9, max: 17 };
const LEAVES = [0x6fa048, 0x9cba5a, 0xc8a044, 0xb5702c];

const VERTEX = `
attribute vec3 seed;
uniform vec3 center;
uniform vec3 drift;
uniform vec3 fallen;
uniform vec2 shape;
varying vec2 vUv;
varying float vNear;
void main() {
  vec3 box = vec3(${BOX.x}.0, ${BOX.y}.0, ${BOX.z}.0);
  vec3 at = mod(seed * box + fallen, box) - box * vec3(0.5, 0.0, 0.5);
  vec4 seen = modelViewMatrix * vec4(center + at, 1.0);
  vec3 along = normalize(mat3(modelViewMatrix) * drift);
  vec3 across = normalize(cross(along, normalize(-seen.xyz)));
  seen.xyz += across * position.x * shape.x + along * position.y * shape.y;
  vNear = smoothstep(2.5, 6.0, -seen.z);
  vUv = position.xy + 0.5;
  gl_Position = projectionMatrix * seen;
}`;

const FRAGMENT = `
uniform vec3 color;
uniform float alpha;
varying vec2 vUv;
varying float vNear;
void main() {
  float ink = (1.0 - abs(vUv.x - 0.5) * 2.0) * sin(vUv.y * 3.14159);
  gl_FragColor = vec4(color, ink * alpha * vNear);
}`;

export function createRaidStorm({ scene, fx }) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: DROPS * 3 }, Math.random), 3));
  geometry.instanceCount = DROPS;
  const uniforms = { center: { value: new THREE.Vector3() }, drift: { value: new THREE.Vector3(0, -1, 0) }, fallen: { value: new THREE.Vector3() }, shape: { value: new THREE.Vector2(0.02, 1) }, color: { value: new THREE.Color() }, alpha: { value: 0 } };
  const rain = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  rain.frustumCulled = false;
  rain.raycast = () => {};
  rain.renderOrder = 5;
  rain.visible = false;
  scene.add(rain);
  const veil = document.getElementById('raidFlash');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const due = { cloud: 0, gust: 0, bolt: 0, twister: 0, splash: 0 };
  let strength = 0;
  let clock = 0;
  let kind = 'dragon';
  let flash = 0;
  let flashShown = '0';

  const around = (center, near = FAR.min, far = FAR.max) => {
    const angle = Math.random() * Math.PI * 2;
    const reach = between(near, far);
    return { x: center.x + Math.cos(angle) * reach, y: center.y, z: center.z + Math.sin(angle) * reach * 0.8 };
  };
  const ready = (name, wait) => {
    if (clock < due[name]) return false;
    due[name] = clock + wait;
    return true;
  };

  function strike(center, floorAt) {
    const at = around(center);
    at.y = (floorAt(at.x, at.z) ?? center.y) + 0.06;
    fx.sim.lightning(at, LOOKS[kind].bolt, { height: 15, width: 0.8, forks: 6 });
    flash = 1;
  }

  function gusts(center, look) {
    const { sim } = fx;
    if (ready('cloud', EVERY.cloud)) {
      const at = around(center, 2, 16);
      sim.emit({ ...at, y: center.y + between(10.5, 13) }, { sprite: 'smoke', v: [look.wind[0] * 0.12, 0, look.wind[1] * 0.2], life: 5, size: between(6, 9), grow: 1.25, color: look.cloud, alpha: 0.6 * strength, glow: 0, turn: Math.random() * 6, spin: 0.15, rise: 0.3 });
    }
    if (ready('gust', EVERY.gust)) {
      const at = { x: center.x + between(4, 17), y: center.y + between(0.3, 4.5), z: center.z + between(-8, 8) };
      const v = [look.wind[0] * between(0.6, 1), between(-0.4, 0.8), look.wind[1] * between(-1, 1.4)];
      for (let i = 0; i < 2; i++) sim.emit({ x: at.x + between(-1, 1), y: at.y + between(-0.5, 0.5), z: at.z + between(-1, 1) }, { sprite: 'leaf', v, life: between(1.4, 2.4), size: between(0.13, 0.24), color: LEAVES[Math.floor(Math.random() * LEAVES.length)], glow: 0, turn: Math.random() * 6, spin: between(-11, 11), gravity: -0.5 });
      if (kind === 'bear') sim.smoke({ ...at, y: center.y + 0.3 }, 1, { color: 0xc9b08a, size: 1.5, life: 1.5, power: 2, lift: 0.6, alpha: 0.32 });
      else sim.emit(at, { sprite: 'streak', v, life: 0.5, size: between(1.6, 2.6), color: 0xdcecff, alpha: 0.3, axis: true });
    }
    if (kind === 'dragon' && ready('splash', EVERY.splash)) {
      const at = { x: center.x + between(-9, 15), y: center.y + 0.06, z: center.z + between(-6, 6) };
      sim.emit(at, { sprite: 'ring', flat: true, size: 0.14, grow: 2.6, life: 0.35, color: 0xbfdcff, alpha: 0.6 });
    }
  }

  return {
    update(dt, { active, boss, center, near, floorAt }) {
      clock += dt;
      if (active) kind = boss;
      strength += ((active && near ? 1 : 0) - strength) * (1 - Math.exp(-RISE * dt));
      if (strength < 0.01) strength = 0;
      rain.visible = strength > 0;
      flash *= Math.exp(-6 * dt);
      const shown = calm.matches ? '0' : (flash * 0.28 * strength).toFixed(2);
      if (shown !== flashShown) {
        flashShown = shown;
        veil.style.opacity = shown;
      }
      if (!rain.visible || !center) return;
      const look = LOOKS[kind];
      const gust = 1 + Math.sin(clock * 0.9) * 0.3;
      const drift = uniforms.drift.value.set(look.wind[0] * gust, look.fall, look.wind[1] * gust);
      uniforms.fallen.value.addScaledVector(drift, dt);
      uniforms.center.value.set(center.x + 3, center.y, center.z);
      uniforms.shape.value.set(look.wide, look.long);
      uniforms.color.value.setHex(look.color, THREE.LinearSRGBColorSpace);
      uniforms.alpha.value = look.alpha * strength;
      if (!active || !near) return;
      gusts(center, look);
      if (ready('bolt', between(...EVERY.bolt))) strike(center, floorAt);
      if (ready('twister', between(...EVERY.twister))) {
        const at = around(center, 10, 16);
        fx.sim.twister({ ...at, y: (floorAt(at.x, at.z) ?? center.y) + 0.06 }, kind === 'bear' ? 0xd9c49a : 0xa8d8e8, { span: 3.4, height: 7.5, reach: 2, drift: [between(-5, 5), between(-3, 3)], dense: 2.2 });
      }
    },
  };
}
