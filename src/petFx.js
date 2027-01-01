import * as THREE from 'three';
import { ATLAS_SIZE, CELLS, SPRITES, blankAtlas, paintSprite } from './fxAtlas.js';
import { FxSim, MODES, STYLES } from './fxSim.js';
import { createGroundScars } from './groundScars.js';
import { pooledLight } from './lightPool.js';

const LIMIT = 1400;
const FOLLOW_SECONDS = 2.4;
const SCAR_SIZE = 1.3;
const CLODS = [0x6b5138, 0x846a4c, 0x4a3727];
const NIGHT_LIGHT = 0.25;
const FLASH = { strength: 34, reach: 16, fade: 7 };
const CHARM_COLORS = { paper: 0xf4ead2, silver: 0xd6e6f4, gold: 0xffd45a };
const CHARM = { flight: 0.6, shakes: [0.95, 1.45, 1.95], total: 2.45 };

const VERTEX = `
attribute vec4 spot;
attribute vec4 aim;
attribute vec4 tint;
attribute vec4 look;
varying vec2 vUv;
varying vec4 vTint;
varying float vGlow;
void main() {
  vec2 corner = position.xy;
  float cell = look.x;
  vUv = (vec2(mod(cell, ${CELLS}.0), floor(cell / ${CELLS}.0)) + corner + 0.5) / ${CELLS}.0;
  vTint = tint;
  vGlow = look.w;
  float c = cos(look.y);
  float s = sin(look.y);
  vec2 wide = vec2(corner.x, corner.y * look.z) * spot.w;
  vec4 seen;
  if (aim.w > 1.5) {
    vec3 flat3 = vec3(c * wide.x - s * wide.y, 0.0, s * wide.x + c * wide.y);
    seen = modelViewMatrix * vec4(spot.xyz + flat3, 1.0);
  } else {
    seen = modelViewMatrix * vec4(spot.xyz, 1.0);
    if (aim.w > 0.5) {
      vec3 along = mat3(modelViewMatrix) * aim.xyz;
      float size = length(along);
      along = size > 1e-5 ? along / size : vec3(0.0, 1.0, 0.0);
      vec3 across = cross(along, normalize(-seen.xyz));
      float spread = length(across);
      across = spread > 1e-4 ? across / spread : vec3(1.0, 0.0, 0.0);
      seen.xyz += across * wide.x + along * wide.y;
    } else {
      seen.xy += vec2(c * wide.x - s * wide.y, s * wide.x + c * wide.y);
    }
  }
  gl_Position = projectionMatrix * seen;
}`;

const FRAGMENT = `
uniform sampler2D atlas;
varying vec2 vUv;
varying vec4 vTint;
varying float vGlow;
void main() {
  vec4 ink = texture2D(atlas, vUv);
  float alpha = ink.a * vTint.a;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(ink.rgb * vTint.rgb * alpha, alpha * (1.0 - vGlow * 0.72));
}`;

const mix = (from, to, k) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k });
const grounded = (at) => ({ x: at.x, y: at.floor === undefined ? at.y - 0.3 : at.floor + 0.06, z: at.z });

function createBoard() {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  const streams = Object.fromEntries(['spot', 'aim', 'tint', 'look'].map((name) => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return [name, attribute];
  }));
  geometry.instanceCount = 0;
  const ink = blankAtlas();
  const atlas = new THREE.DataTexture(ink, ATLAS_SIZE, ATLAS_SIZE, THREE.RGBAFormat);
  atlas.minFilter = THREE.LinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    uniforms: { atlas: { value: atlas } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.raycast = () => {};
  const unpainted = Object.keys(SPRITES);

  function paintSome(count) {
    if (!unpainted.length) return;
    for (const name of unpainted.splice(0, count)) paintSprite(ink, name);
    atlas.needsUpdate = true;
  }

  function write(particles) {
    const { spot, aim, tint, look } = streams;
    const count = Math.min(LIMIT, particles.length);
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const k = p.age / p.life;
      const at = i * 4;
      spot.array[at] = p.x;
      spot.array[at + 1] = p.y;
      spot.array[at + 2] = p.z;
      spot.array[at + 3] = p.size * (1 + (p.grow - 1) * k);
      const around = p.axis === 'orbit';
      aim.array[at] = around ? -Math.sin(p.orbit.angle) * p.orbit.speed : p.axis ? p.axis[0] : p.vx;
      aim.array[at + 1] = around ? p.vy * 0.4 : p.axis ? p.axis[1] : p.vy;
      aim.array[at + 2] = around ? Math.cos(p.orbit.angle) * p.orbit.speed : p.axis ? p.axis[2] : p.vz;
      aim.array[at + 3] = p.mode;
      for (let n = 0; n < 3; n++) tint.array[at + n] = p.color[n] + (p.fade[n] - p.color[n]) * k;
      tint.array[at + 3] = p.alpha * Math.min(1, k / Math.max(0.001, p.rise)) * Math.min(1, (1 - k) * 2.2);
      look.array[at] = p.sprite;
      look.array[at + 1] = p.mode === MODES.axis ? 0 : p.turn;
      look.array[at + 2] = p.long;
      look.array[at + 3] = p.glow;
    }
    geometry.instanceCount = count;
    if (!count) return;
    for (const attribute of Object.values(streams)) attribute.needsUpdate = true;
  }

  return { mesh, write, paintSome, paintAll: () => paintSome(unpainted.length) };
}

export function createPetFx(scene, { shake = null, floorAt = () => null } = {}) {
  const scars = createGroundScars(scene, floorAt);
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const board = createBoard();
  root.add(board.mesh);
  const lamp = pooledLight(0xffffff, 0, FLASH.reach, 2);
  scene.add(lamp);
  const charmShape = new THREE.PlaneGeometry(0.16, 0.34);
  const anchors = [];
  const papers = [];
  let night = 0;
  let flash = 0;

  const sim = new FxSim({
    limit: LIMIT,
    shake,
    scar(at, radius) {
      scars.add(at, radius * SCAR_SIZE);
      sim.rubble(at, Math.round(16 * radius), { power: 4.6 + radius, size: 0.2, life: 1.1, colors: CLODS });
      sim.smoke(at, Math.round(5 * radius), { color: 0x9a8264, size: 0.9 * radius, power: 1.8 * radius, lift: 1.5, alpha: 0.5 });
    },
    flash(at, color, power) {
      if (night < NIGHT_LIGHT) return;
      lamp.position.set(at.x, at.y + 1, at.z);
      lamp.color.setHex(color);
      flash = Math.max(flash, power);
    },
  });

  function anchored(source) {
    if (typeof source !== 'function') return source;
    const at = { ...source() };
    anchors.push({ at, source, until: sim.clock + FOLLOW_SECONDS });
    return at;
  }

  function throwCharm(charm, from, target) {
    board.paintAll();
    const to = anchored(target);
    const color = CHARM_COLORS[charm];
    const mesh = new THREE.Mesh(charmShape, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.raycast = () => {};
    root.add(mesh);
    papers.push({ mesh, from, to, age: 0 });
    sim.later(CHARM.flight, () => {
      sim.burst(to, color, { size: 1.8, life: 0.4 });
      sim.circle(grounded(to), color, { size: 1.9, life: CHARM.total - CHARM.flight });
      sim.wind(grounded(to), color, { count: 60, span: 1.6, reach: 0.9, height: 1.4, speed: 8, leaves: false });
    });
    for (const start of CHARM.shakes) {
      sim.later(start, () => {
        sim.shock(grounded(to), color, { size: 2 });
        sim.sparks(to, color, 8, { power: 2.4, gravity: 0 });
      });
    }
    return { impact: CHARM.total, rest: 0 };
  }

  function movePapers(dt) {
    for (let i = papers.length - 1; i >= 0; i--) {
      const { mesh, from, to } = papers[i];
      const age = (papers[i].age += dt);
      if (age >= CHARM.total) {
        root.remove(mesh);
        mesh.material.dispose();
        papers.splice(i, 1);
      } else if (age < CHARM.flight) {
        const at = mix(from, to, age / CHARM.flight);
        mesh.position.set(at.x, at.y + Math.sin((Math.PI * age) / CHARM.flight) * 1.1, at.z);
        mesh.rotation.set(age * 9, age * 14, 0);
      } else {
        const shaking = CHARM.shakes.some((start) => age >= start && age < start + 0.3);
        mesh.position.set(to.x, to.y + 0.62 + Math.sin(age * 3) * 0.04, to.z);
        mesh.rotation.set(0, age * 2.2, shaking ? Math.sin(age * 46) * 0.35 : 0);
      }
    }
  }

  return {
    sim,
    play(style, from, to, color, size = 1) {
      board.paintAll();
      return STYLES[style](sim.scaled(size), anchored(from), anchored(to), color);
    },
    throwCharm,
    shake: (amount) => shake?.(amount),
    setNight(k) {
      night = k;
    },
    caught(at) {
      board.paintAll();
      sim.burst(at, 0xffe9a0, { size: 2.8, life: 0.6 });
      sim.circle(grounded(at), 0xffe28a, { size: 2.6 });
      sim.shock(grounded(at), 0xffe28a, { size: 4 });
      sim.sparks(at, 0xffe28a, 40, { power: 5, gravity: -2, life: 0.9 });
      sim.every(0, 0.6, 22, () => sim.emit({ x: at.x + (Math.random() - 0.5) * 1.6, y: at.y - 0.2, z: at.z + (Math.random() - 0.5) * 1.6 }, { sprite: 'star', v: [0, 1.6, 0], life: 0.8, size: 0.3, color: 0xfff0b0 }));
    },
    struck(at, color, size = 1) {
      const big = sim.scaled(size);
      big.emit(at, { sprite: 'splash', size: 1.5, grow: 1.5, life: 0.32, color: 0xffffff, turn: Math.random() * 6, rise: 0.03 });
      big.emit(at, { sprite: 'splash', size: 2, grow: 1.5, life: 0.42, color, turn: Math.random() * 6, rise: 0.03 });
      big.burst(at, color, { size: 0.9, life: 0.26 });
      big.sparks(at, color, 20, { power: 6, life: 0.55 });
      big.shock(grounded(at), color, { size: 2.6 });
    },
    broke(at) {
      sim.smoke(at, 6, { color: 0xe8dcc0, size: 0.6 });
      sim.sparks(at, 0xe8dcc0, 16, { power: 3.4 });
    },
    burn(at) {
      sim.fire(at, 0xff7a2a, 16, { power: 0.9, size: 0.42 });
      sim.smoke(at, 2, { size: 0.5 });
    },
    heal(at) {
      sim.circle(grounded(at), 0x9af0b0, { size: 1.5 });
      sim.wind(grounded(at), 0x9af0b0, { count: 30, span: 0.6, reach: 0.7, height: 1.2, leaves: false });
      sim.every(0, 0.5, 12, () => sim.emit({ x: at.x + (Math.random() - 0.5) * 0.8, y: at.y - 0.3, z: at.z + (Math.random() - 0.5) * 0.8 }, { sprite: 'star', v: [0, 1.1, 0], life: 0.7, size: 0.22, color: 0xc8ffd4 }));
    },
    dust(at) {
      sim.smoke(grounded(at), 1, { color: 0xc9b08a, size: 0.34, life: 0.5, power: 0.5, lift: 0.5, alpha: 0.4 });
    },
    clear() {
      sim.clear();
      anchors.length = 0;
      for (const { mesh } of papers.splice(0)) {
        root.remove(mesh);
        mesh.material.dispose();
      }
      board.write([]);
      root.visible = false;
    },
    update(dt) {
      board.paintSome(1);
      for (let i = anchors.length - 1; i >= 0; i--) {
        const { at, source, until } = anchors[i];
        if (sim.clock > until) anchors.splice(i, 1);
        else Object.assign(at, source() ?? {});
      }
      sim.update(dt);
      scars.update(dt);
      movePapers(dt);
      board.write(sim.particles);
      flash *= Math.exp(-FLASH.fade * dt);
      lamp.intensity = sim.busy && night >= NIGHT_LIGHT ? Math.max(0.01, flash * FLASH.strength) : 0;
      root.visible = sim.particles.length > 0 || papers.length > 0;
    },
  };
}
