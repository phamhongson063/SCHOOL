import * as THREE from 'three';

const TAU = Math.PI * 2;

const mixer = [new THREE.Color(), new THREE.Color()];

export function blend(stops, k) {
  const at = Math.min(0.9999, Math.max(0, k)) * (stops.length - 1);
  const i = Math.floor(at);
  return mixer[0].setHex(stops[i]).lerp(mixer[1].setHex(stops[i + 1]), at - i);
}

export function paintFlower(ctx, x, y, r, turn, light) {
  for (let k = 0; k < 5; k++) {
    const a = turn + (k / 5) * TAU;
    ctx.fillStyle = `hsl(0 0% ${light - (k % 2) * 7}%)`;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52, r * 0.52, r * 0.36, a, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.2, 0, TAU);
  ctx.fill();
}

export function paintLeaf(ctx, x, y, r, turn, light) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = `hsl(0 0% ${light}%)`;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.quadraticCurveTo(0, -r * 0.75, r, 0);
  ctx.quadraticCurveTo(0, r * 0.75, -r, 0);
  ctx.fill();
  ctx.fillStyle = `hsl(0 0% ${Math.min(100, light + 12)}%)`;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.quadraticCurveTo(0, -r * 0.75, r, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class Foliage {
  constructor(cells) {
    this.cells = cells;
    this.position = [];
    this.uv = [];
    this.color = [];
    this.sway = [];
  }

  quad(center, right, up, cell, tones, sways) {
    const u0 = (cell + 0.01) / this.cells;
    const u1 = (cell + 0.99) / this.cells;
    const corners = [
      [-1, -1, u0, 0.01],
      [1, -1, u1, 0.01],
      [1, 1, u1, 0.99],
      [-1, 1, u0, 0.99],
    ];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [sx, sy, u, v] = corners[i];
      this.position.push(center.x + right.x * sx + up.x * sy, center.y + right.y * sx + up.y * sy, center.z + right.z * sx + up.z * sy);
      this.uv.push(u, v);
      const tone = tones[sy > 0 ? 1 : 0];
      this.color.push(tone.r, tone.g, tone.b);
      this.sway.push(sways[sy > 0 ? 1 : 0]);
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('sway', new THREE.Float32BufferAttribute(this.sway, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

export function taperedTube(points, radiusAt, { rings = 14, sides = 8, wobble = 0.14 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(rings, false);
  const positions = [];
  const index = [];
  const spot = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    curve.getPointAt(t, spot);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU + t * 1.6;
      const r = radiusAt(t) * (1 + wobble * Math.sin(k * 2.4 + t * 5));
      const n = frames.normals[i];
      const b = frames.binormals[i];
      positions.push(spot.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r, spot.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r, spot.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r);
      if (!i) continue;
      const p = (i - 1) * sides + k;
      const q = (i - 1) * sides + ((k + 1) % sides);
      index.push(p, q, p + sides, q, q + sides, p + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const CLEAR_VIEW = [1.8, 4.2];

function thinNear(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>',
    `#include <clipping_planes_fragment>
    {
      float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
      if (smoothstep(${CLEAR_VIEW[0].toFixed(1)}, ${CLEAR_VIEW[1].toFixed(1)}, 1.0 / gl_FragCoord.w) < grain) discard;
    }`,
  );
}

export function seeThrough(material) {
  material.onBeforeCompile = thinNear;
  material.customProgramCacheKey = () => 'spiritSeeThrough';
  return material;
}

export function windMaterial(map, clock, { instanced = false } = {}) {
  const offset = instanced ? 'instanceMatrix[3].x * 1.7 + instanceMatrix[3].z + position.x * 2.0' : 'position.x * 1.3 + position.z * 0.9';
  const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    if (instanced) thinNear(shader);
    shader.uniforms.breeze = clock;
    shader.vertexShader = `attribute float sway;\nuniform float breeze;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float phase = breeze + ${offset};
        transformed.x += sin(phase * 1.1) * 0.028 * sway;
        transformed.z += cos(phase * 0.8 + position.y * 2.0) * 0.022 * sway;
      }`,
    );
  };
  material.customProgramCacheKey = () => (instanced ? 'spiritWindInstanced' : 'spiritWind');
  return material;
}
