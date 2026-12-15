import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { keepCanvas } from './canvasRestore.js';

let gradient = null;
let celGradient = null;
let cropGradient = null;
let sharedVertex = null;
let sharedCharacter = null;
let sharedCrop = null;
let sharedOutline = null;

function lightBands(levels) {
  const texture = new THREE.DataTexture(new Uint8Array(levels), levels.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export function characterGradient() {
  celGradient ??= lightBands([212, 255]);
  return celGradient;
}

export function characterMaterial() {
  sharedCharacter ??= toonMaterial({ vertexColors: true, gradientMap: characterGradient() });
  return sharedCharacter;
}

export function gradientMap() {
  gradient ??= lightBands([120, 180, 228, 255]);
  return gradient;
}

const NEUTRAL = { desaturate: 0.32, warmth: 0.1 };

function mute(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(luma), ${NEUTRAL.desaturate.toFixed(3)});
        float warm = clamp(diffuseColor.r - diffuseColor.b, 0.0, 1.0);
        diffuseColor.rgb = max(diffuseColor.rgb - vec3(1.0, 0.35, -0.6) * warm * ${NEUTRAL.warmth.toFixed(3)}, 0.0);
      }`,
    );
  };
  material.customProgramCacheKey = () => 'muted';
  return material;
}

export function toonMaterial({ muted = false, ...options } = {}) {
  const material = new THREE.MeshToonMaterial({ gradientMap: gradientMap(), ...options });
  return muted ? mute(material) : material;
}

export function vertexMaterial() {
  sharedVertex ??= toonMaterial({ vertexColors: true, muted: true });
  return sharedVertex;
}

export function cropMaterial() {
  cropGradient ??= lightBands([172, 218, 255]);
  sharedCrop ??= toonMaterial({ vertexColors: true, muted: true, gradientMap: cropGradient });
  return sharedCrop;
}

export function outlineMaterial() {
  sharedOutline ??= new THREE.MeshBasicMaterial({ color: 0x2b1c12, side: THREE.BackSide });
  return sharedOutline;
}

export function shade(hex, f) {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((hex >> 8) & 255) * f));
  const b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
}

export const shapes = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  rounded: (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.max(0.001, Math.min(r, w / 2, h / 2, d / 2) - 0.001)),
  cylinder: (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg),
  sphere: (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h),
  cap: (r, thetaLength, w = 16, h = 8) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, thetaLength),
  capsule: (r, len, seg = 10) => new THREE.CapsuleGeometry(r, len, 4, seg),
  cone: (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg),
  ico: (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail),
  torus: (r, tube, seg = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 6, seg, arc),
  lathe: (points, seg = 16) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg),
  tube: (points, radius, seg = 32) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, radius, 6),
};

const dummy = new THREE.Object3D();
const color = new THREE.Color();
export const UP = new THREE.Vector3(0, 1, 0);
export const X_AXIS = new THREE.Vector3(1, 0, 0);
export const GLYPHS = ['文', '智', '福', '學', '道', '神', '靈', '光', '德', '明', '聖', '仁'];
export const SERIF = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif';
const KEEP = new Set(['position', 'normal', 'uv']);

export class Batch {
  constructor() {
    this.parts = [];
    this.base = new THREE.Matrix4();
  }

  add(geometry, hex, t = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    for (const name of Object.keys(g.attributes)) {
      if (!KEEP.has(name)) g.deleteAttribute(name);
    }
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    if (t.flat || !g.attributes.normal) g.computeVertexNormals();

    dummy.position.fromArray(t.p ?? [0, 0, 0]);
    if (t.q) dummy.quaternion.copy(t.q);
    else {
      const r = t.r ?? [0, 0, 0];
      dummy.rotation.set(r[0], r[1], r[2], t.order ?? 'XYZ');
    }
    const s = t.s ?? 1;
    if (typeof s === 'number') dummy.scale.setScalar(s);
    else dummy.scale.fromArray(s);
    dummy.updateMatrix();

    color.set(hex);
    const position = g.attributes.position;
    const count = position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      if (t.paint) color.set(t.paint(position.getX(i), position.getY(i), position.getZ(i)));
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(this.base, dummy.matrix));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  limb(from, to, radius, hex, { capsule = true, radiusEnd = radius, seg = 10 } = {}) {
    const a = new THREE.Vector3().fromArray(from);
    const b = new THREE.Vector3().fromArray(to);
    const dir = b.clone().sub(a);
    const len = Math.max(0.001, dir.length());
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
    const geometry = capsule ? shapes.capsule(radius, len, seg) : shapes.cylinder(radiusEnd, radius, len, seg);
    return this.add(geometry, hex, { p: a.add(b).multiplyScalar(0.5).toArray(), q });
  }

  group(p, r, fn, s = 1) {
    const saved = this.base.clone();
    dummy.position.fromArray(p);
    dummy.rotation.set(r[0], r[1], r[2]);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    this.base.multiply(dummy.matrix);
    fn();
    this.base.copy(saved);
    return this;
  }

  geometry() {
    const merged = mergeGeometries(this.parts, false);
    for (const part of this.parts) part.dispose();
    this.parts = [];
    merged.computeBoundingSphere();
    return merged;
  }

  mesh(material = vertexMaterial(), { outline = 0, shadow = true } = {}) {
    const geometry = this.geometry();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    if (outline > 0) mesh.add(createOutline(geometry, outline));
    return mesh;
  }
}

export function createOutline(geometry, thickness) {
  const position = geometry.attributes.position.array;
  const normal = geometry.attributes.normal.array;
  const out = new Float32Array(position.length);
  for (let i = 0; i < position.length; i++) out[i] = position[i] + normal[i] * thickness;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, outlineMaterial());
  mesh.raycast = () => {};
  return mesh;
}

export function paintedTexture(width, height, paint, { keep = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return keep ? keepCanvas(texture, (ctx) => paint(ctx, width, height), { release: true }) : texture;
}

export function glowPoolTexture(stops, size = 128) {
  return paintedTexture(size, size, (ctx) => {
    const c = size / 2;
    const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
    for (const [at, alpha] of stops) gradient.addColorStop(at, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
}

export function pointsGeometry(positions, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function indexedGeometry(positions, uvs, index) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function texturedBox(w, h, d, tile = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * dims[f][0]) / tile, (uv.getY(k) * dims[f][1]) / tile);
    }
  }
  return g;
}

export function canvasTexture(size, paint, repeat = [1, 1]) {
  const texture = paintedTexture(size, size, (ctx) => paint(ctx, size));
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 4;
  return texture;
}

export function labelBox(w, h, d, edge = [0.01, 0.01]) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    if (i >= 16 && i < 20) continue;
    uv.setXY(i, edge[0], edge[1]);
  }
  return geometry;
}

export function freeze(object) {
  object.updateMatrixWorld(true);
  object.traverse((node) => {
    node.matrixAutoUpdate = false;
  });
}
