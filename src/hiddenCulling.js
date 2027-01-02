import * as THREE from 'three';
import { groundMaterial } from './scenery.js';

const SKETCH = { pixels: 5000, tile: 8 };
const GROUP = { cell: 16, large: 24 };
const CALM = { refresh: 0.25, movers: 0.09 };
const RECHECK = 4;
const PLACE = [0, 5, 8, 12, 13, 14];
const PANEL = { area: 1, reach: 110, size: 14, pixels: 6 };
const SURVEY_SECONDS = 2;
const SURVEY_BUDGET = 2;
const LIVELY_MARGIN = 0.8;
const NEARER = 1.002;
const NEAR = 0.05;

const isSolid = (material) => material.visible && !material.transparent && !material.alphaTest && material.depthWrite && material.colorWrite && material.side !== THREE.BackSide && !material.isShaderMaterial;

const canCover = (mesh) => mesh.castShadow && !mesh.isInstancedMesh && !mesh.isSkinnedMesh && !Array.isArray(mesh.material) && mesh.material !== groundMaterial() && isSolid(mesh.material);

function panelsOf(mesh) {
  const { index, attributes: { position } } = mesh.geometry;
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [a, b, c] = corners;
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const panels = [];
  const { start, count } = mesh.geometry.drawRange;
  const end = Math.min(start + count, index ? index.count : position.count);
  for (let i = start; i < end; i += 3) {
    corners.forEach((corner, k) => corner.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
    normal.subVectors(b, a).cross(edge.subVectors(c, a));
    const area = normal.length() / 2;
    if (area < PANEL.area) continue;
    normal.normalize();
    panels.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, normal.x, normal.y, normal.z, normal.dot(a), area);
  }
  return new Float32Array(panels);
}

function createSketch() {
  const { tile } = SKETCH;
  let width = 0;
  let height = 0;
  let across = 0;
  let down = 0;
  let drawn = new Float32Array(0);
  let rows = drawn;
  let solid = drawn;
  let tiles = drawn;
  const ring = new Float64Array(24);
  const clipped = new Float64Array(24);

  function fit(aspect) {
    const w = Math.max(16, Math.round(Math.sqrt(SKETCH.pixels * aspect)));
    const h = Math.max(16, Math.round(w / aspect));
    if (w !== width || h !== height) {
      width = w;
      height = h;
      across = Math.ceil(w / tile);
      down = Math.ceil(h / tile);
      [drawn, rows, solid] = [0, 0, 0].map(() => new Float32Array(w * h));
      tiles = new Float32Array(across * down);
    }
    drawn.fill(0);
  }

  function fill(points, count) {
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < count; i++) {
      const y = points[i * 3 + 1];
      if (y < low) low = y;
      if (y > high) high = y;
    }
    const y0 = Math.max(0, Math.ceil(low - 0.5));
    const y1 = Math.min(height - 1, Math.floor(high - 0.5));
    if (y0 > y1) return;
    let slopeX = 0;
    let slopeY = 0;
    let best = 0;
    const [x0, yy0, z0] = points;
    for (let i = 1; i + 1 < count; i++) {
      const ax = points[i * 3] - x0;
      const ay = points[i * 3 + 1] - yy0;
      const az = points[i * 3 + 2] - z0;
      const bx = points[i * 3 + 3] - x0;
      const by = points[i * 3 + 4] - yy0;
      const bz = points[i * 3 + 5] - z0;
      const det = ax * by - bx * ay;
      if (Math.abs(det) <= best) continue;
      best = Math.abs(det);
      slopeX = (az * by - bz * ay) / det;
      slopeY = (ax * bz - bx * az) / det;
    }
    if (best < 1e-6) return;
    for (let y = y0; y <= y1; y++) {
      const line = y + 0.5;
      let left = Infinity;
      let right = -Infinity;
      for (let i = 0, j = count - 1; i < count; j = i++) {
        const ya = points[j * 3 + 1];
        const yb = points[i * 3 + 1];
        if (ya > line === yb > line) continue;
        const xa = points[j * 3];
        const x = xa + ((line - ya) / (yb - ya)) * (points[i * 3] - xa);
        if (x < left) left = x;
        if (x > right) right = x;
      }
      const from = Math.max(0, Math.ceil(left - 0.5));
      const to = Math.min(width - 1, Math.floor(right - 0.5));
      let depth = z0 + (from + 0.5 - x0) * slopeX + (line - yy0) * slopeY;
      for (let k = y * width + from, end = y * width + to; k <= end; k++, depth += slopeX) if (depth > drawn[k]) drawn[k] = depth;
    }
  }

  return {
    fit,
    draw(panel, at, m) {
      let inside = 0;
      let outLeft = 0;
      let outRight = 0;
      let outLow = 0;
      let outHigh = 0;
      for (let i = 0; i < 3; i++) {
        const x = panel[at + i * 3];
        const y = panel[at + i * 3 + 1];
        const z = panel[at + i * 3 + 2];
        const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
        const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
        const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
        ring[i * 3] = cx;
        ring[i * 3 + 1] = cy;
        ring[i * 3 + 2] = cw;
        if (cw >= NEAR) inside++;
        if (cx < -cw) outLeft++;
        if (cx > cw) outRight++;
        if (cy < -cw) outLow++;
        if (cy > cw) outHigh++;
      }
      if (!inside || outLeft === 3 || outRight === 3 || outLow === 3 || outHigh === 3) return;
      let points = ring;
      let count = 3;
      if (inside < 3) {
        count = 0;
        points = clipped;
        for (let i = 0, j = 2; i < 3; j = i++) {
          const wa = ring[j * 3 + 2];
          const wb = ring[i * 3 + 2];
          if (wa >= NEAR !== wb >= NEAR) {
            const t = (NEAR - wa) / (wb - wa);
            clipped[count * 3] = ring[j * 3] + t * (ring[i * 3] - ring[j * 3]);
            clipped[count * 3 + 1] = ring[j * 3 + 1] + t * (ring[i * 3 + 1] - ring[j * 3 + 1]);
            clipped[count * 3 + 2] = NEAR;
            count++;
          }
          if (wb >= NEAR) {
            clipped[count * 3] = ring[i * 3];
            clipped[count * 3 + 1] = ring[i * 3 + 1];
            clipped[count * 3 + 2] = wb;
            count++;
          }
        }
      }
      for (let i = 0; i < count; i++) {
        const near = 1 / points[i * 3 + 2];
        points[i * 3] = (points[i * 3] * near * 0.5 + 0.5) * width;
        points[i * 3 + 1] = (points[i * 3 + 1] * near * 0.5 + 0.5) * height;
        points[i * 3 + 2] = near;
      }
      fill(points, count);
    },
    settle() {
      for (let y = 0; y < height; y++) {
        const start = y * width;
        for (let x = 0; x < width; x++) {
          const k = start + x;
          let low = drawn[k];
          if (x > 0 && drawn[k - 1] < low) low = drawn[k - 1];
          if (x < width - 1 && drawn[k + 1] < low) low = drawn[k + 1];
          rows[k] = low;
        }
      }
      tiles.fill(Infinity);
      for (let y = 0; y < height; y++) {
        const start = y * width;
        const band = Math.floor(y / tile) * across;
        for (let x = 0; x < width; x++) {
          const k = start + x;
          let low = rows[k];
          if (y > 0 && rows[k - width] < low) low = rows[k - width];
          if (y < height - 1 && rows[k + width] < low) low = rows[k + width];
          solid[k] = low;
          const cell = band + ((x / tile) | 0);
          if (low < tiles[cell]) tiles[cell] = low;
        }
      }
    },
    get scale() {
      return height;
    },
    hides(boxes, at, m, onlyOffScreen) {
      let beyond = 31;
      let crossing = false;
      let left = Infinity;
      let right = -Infinity;
      let low = Infinity;
      let high = -Infinity;
      let nearest = 0;
      for (let i = 0; i < 8; i++) {
        const x = boxes[at + (i & 1 ? 3 : 0)];
        const y = boxes[at + (i & 2 ? 4 : 1)];
        const z = boxes[at + (i & 4 ? 5 : 2)];
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
        const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
        beyond &= (cx < -w ? 1 : 0) | (cx > w ? 2 : 0) | (cy < -w ? 4 : 0) | (cy > w ? 8 : 0) | (w < NEAR ? 16 : 0);
        if (w < NEAR) {
          crossing = true;
          continue;
        }
        const near = 1 / w;
        const sx = cx * near;
        const sy = cy * near;
        if (sx < left) left = sx;
        if (sx > right) right = sx;
        if (sy < low) low = sy;
        if (sy > high) high = sy;
        if (near > nearest) nearest = near;
      }
      if (beyond) return true;
      if (crossing || onlyOffScreen) return false;
      const x0 = Math.max(0, Math.floor((left * 0.5 + 0.5) * width));
      const x1 = Math.min(width - 1, Math.floor((right * 0.5 + 0.5) * width));
      const y0 = Math.max(0, Math.floor((low * 0.5 + 0.5) * height));
      const y1 = Math.min(height - 1, Math.floor((high * 0.5 + 0.5) * height));
      const limit = nearest * NEARER;
      for (let ty = (y0 / tile) | 0; ty <= ((y1 / tile) | 0); ty++) {
        for (let tx = (x0 / tile) | 0; tx <= ((x1 / tile) | 0); tx++) {
          if (tiles[ty * across + tx] > limit) continue;
          const yEnd = Math.min(y1, ty * tile + tile - 1);
          const xEnd = Math.min(x1, tx * tile + tile - 1);
          for (let y = Math.max(y0, ty * tile); y <= yEnd; y++) for (let k = y * width + Math.max(x0, tx * tile), end = y * width + xEnd; k <= end; k++) if (solid[k] <= limit) return false;
        }
      }
      return true;
    },
  };
}

function spanOf(boxes, from, to) {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = from; i < to; i++) {
    for (let k = 0; k < 3; k++) {
      box[k] = Math.min(box[k], boxes[i * 6 + k]);
      box[k + 3] = Math.max(box[k + 3], boxes[i * 6 + k + 3]);
    }
  }
  return box;
}

const ballOf = ([x0, y0, z0, x1, y1, z1]) => [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2];

export function createHiddenCulling({ renderer, scene, camera }) {
  const sketch = createSketch();
  const view = new THREE.Matrix4();
  const seenFrom = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const planes = new Float64Array(20);
  const sphere = new THREE.Sphere();
  const bounds = new THREE.Box3();
  const records = new WeakMap();
  const ground = groundMaterial();
  const crowd = { movers: [], stills: [], covers: [] };
  let boxes = new Float64Array(0);
  let groups = [];
  let surveyAt = -Infinity;
  let sketchedAt = -Infinity;
  let moversAt = -Infinity;
  let round = 0;

  function setHidden(record, hide) {
    if (record.hidden === hide) return;
    const { layers } = record.mesh;
    if (hide) {
      if (layers.mask === 0) return;
      record.mask = layers.mask;
      layers.mask = 0;
    } else layers.mask = record.mask;
    record.hidden = hide;
  }

  function everyHidden(act) {
    for (const list of [crowd.stills, crowd.movers]) for (const record of list) if (record.hidden) act(record);
  }

  function showAll() {
    everyHidden((record) => setHidden(record, false));
    seenFrom.elements.fill(0);
  }

  function keepShadows() {
    const { shadowMap } = renderer;
    const drawShadows = shadowMap.render.bind(shadowMap);
    shadowMap.render = (...args) => {
      if (!shadowMap.needsUpdate) return drawShadows(...args);
      everyHidden(({ mesh, mask }) => (mesh.layers.mask = mask));
      drawShadows(...args);
      everyHidden(({ mesh }) => (mesh.layers.mask = 0));
    };
  }
  keepShadows();
  renderer.domElement.addEventListener('webglcontextrestored', keepShadows);
  scene.onBeforeRender = (_renderer, _scene, eye) => {
    if (eye !== camera) showAll();
  };

  function recordOf(mesh) {
    let record = records.get(mesh);
    if (!record) records.set(mesh, (record = { mesh, box: new Float64Array(6), at: new Float64Array(16), moves: 0, geometry: null, panels: null, hidden: false, mask: 1 }));
    return record;
  }

  function samePlace({ at, geometry, mesh }) {
    if (geometry !== mesh.geometry) return false;
    const { elements } = mesh.matrixWorld;
    for (const i of PLACE) if (at[i] !== elements[i]) return false;
    return true;
  }

  function measure(record) {
    const { mesh, box, at } = record;
    const { geometry } = mesh;
    const still = geometry.userData.still || mesh.userData.still;
    const lively = mesh.isSkinnedMesh || (!still && (mesh.isInstancedMesh || geometry.attributes.position.version > 0));
    if (lively || record.moves) {
      const shape = mesh.boundingSphere === undefined ? geometry : mesh;
      if (shape.boundingSphere === null) shape.computeBoundingSphere();
      sphere.copy(shape.boundingSphere).applyMatrix4(mesh.matrixWorld);
      sphere.radius += LIVELY_MARGIN;
      sphere.getBoundingBox(bounds);
    } else {
      const shape = mesh.isInstancedMesh ? mesh : geometry;
      if (shape.boundingBox === null) shape.computeBoundingBox();
      bounds.copy(shape.boundingBox).applyMatrix4(mesh.matrixWorld);
    }
    box[0] = bounds.min.x;
    box[1] = bounds.min.y;
    box[2] = bounds.min.z;
    box[3] = bounds.max.x;
    box[4] = bounds.max.y;
    box[5] = bounds.max.z;
    if (record.geometry) record.moves += 1;
    record.geometry = geometry;
    at.set(mesh.matrixWorld.elements);
    record.lively = lively;
    record.panels = null;
  }

  const shown = (node) => {
    for (let at = node; at; at = at.parent) {
      if (!at.visible) return false;
      if (at === scene) return true;
    }
    return false;
  };

  function cellOf({ box, mesh }) {
    if (mesh.material === ground || Math.max(box[3] - box[0], box[5] - box[2]) > GROUP.large) return null;
    return Math.floor((box[0] + box[3]) / 2 / GROUP.cell) * 4096 + Math.floor((box[2] + box[5]) / 2 / GROUP.cell);
  }

  function arrange(stills) {
    const cells = new Map();
    for (const record of stills) {
      const key = cellOf(record) ?? record;
      const cell = cells.get(key);
      if (cell) cell.push(record);
      else cells.set(key, [record]);
    }
    crowd.stills = [];
    groups = [];
    boxes = new Float64Array(stills.length * 6);
    for (const cell of cells.values()) {
      const from = crowd.stills.length;
      for (const record of cell) {
        boxes.set(record.box, crowd.stills.length * 6);
        crowd.stills.push(record);
      }
      const box = spanOf(boxes, from, crowd.stills.length);
      groups.push({ from, to: crowd.stills.length, box, ball: ballOf(box), dark: false });
    }
  }

  function survey() {
    const stills = [];
    const movers = [];
    const covers = [];
    const visit = (node) => {
      if (!node.visible) return;
      if (node.isMesh && node.frustumCulled && node.geometry.attributes.position) {
        const record = recordOf(node);
        if (!record.geometry || record.lively || !samePlace(record)) measure(record);
        if (record.lively || record.moves) movers.push(record);
        else {
          stills.push(record);
          if (canCover(node)) covers.push(record);
        }
      }
      for (const child of node.children) visit(child);
    };
    visit(scene);
    const kept = new Set(stills);
    for (const record of movers) kept.add(record);
    everyHidden((record) => kept.has(record) || setHidden(record, false));
    const same = stills.length === crowd.surveyed?.length && stills.every((record, i) => record === crowd.surveyed[i]);
    crowd.surveyed = stills;
    crowd.movers = movers;
    crowd.covers = covers;
    if (!same) arrange(stills);
  }

  function aim() {
    frustum.planes.forEach(({ normal, constant }, i) => {
      if (i === 4) return;
      const at = (i > 4 ? 4 : i) * 4;
      planes[at] = normal.x;
      planes[at + 1] = normal.y;
      planes[at + 2] = normal.z;
      planes[at + 3] = constant;
    });
  }

  function offScreen(x, y, z, radius) {
    for (let i = 0; i < 20; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -radius) return true;
    return false;
  }

  function sketchCovers(m) {
    const { x, y, z } = camera.position;
    const began = performance.now();
    const closeness = PANEL.pixels / (sketch.scale * sketch.scale * (m[5] * m[5] + m[1] * m[1] + m[9] * m[9]) * 0.25);
    for (const record of crowd.covers) {
      if (record.hidden) continue;
      const { mesh, box } = record;
      const cx = (box[0] + box[3]) / 2;
      const cy = (box[1] + box[4]) / 2;
      const cz = (box[2] + box[5]) / 2;
      const radius = (box[3] - box[0] + box[4] - box[1] + box[5] - box[2]) / 2;
      const far = PANEL.reach + radius;
      if ((cx - x) ** 2 + (cz - z) ** 2 > far * far || offScreen(cx, cy, cz, radius)) continue;
      if (mesh.layers.mask === 0 || !isSolid(mesh.material) || !shown(mesh)) continue;
      if (!record.panels) {
        if (performance.now() - began > SURVEY_BUDGET) continue;
        record.panels = panelsOf(mesh);
      }
      const { panels } = record;
      const oneSided = mesh.material.side === THREE.FrontSide;
      for (let at = 0; at < panels.length; at += PANEL.size) {
        const facing = panels[at + 9] * x + panels[at + 10] * y + panels[at + 11] * z - panels[at + 12];
        if (oneSided && facing <= 0) continue;
        const away = (panels[at] - x) ** 2 + (panels[at + 1] - y) ** 2 + (panels[at + 2] - z) ** 2;
        if (panels[at + 13] < closeness * away) continue;
        sketch.draw(panels, at, m);
      }
    }
  }

  function testStills(m) {
    const { stills } = crowd;
    round = (round + 1) % RECHECK;
    for (const group of groups) {
      const { from, to, box, ball } = group;
      const alone = to - from === 1;
      const dark = offScreen(ball[0], ball[1], ball[2], ball[3]) || (!alone && sketch.hides(box, 0, m, false));
      if (dark && group.dark) continue;
      group.dark = dark;
      for (let i = from; i < to; i++) {
        const record = stills[i];
        if (dark) setHidden(record, true);
        else if (record.hidden || i % RECHECK === round) setHidden(record, sketch.hides(boxes, i * 6, m, record.mesh.material === ground));
      }
    }
  }

  function testMovers(m) {
    for (const record of crowd.movers) {
      if (!samePlace(record)) measure(record);
      const { box } = record;
      const cx = (box[0] + box[3]) / 2;
      const cy = (box[1] + box[4]) / 2;
      const cz = (box[2] + box[5]) / 2;
      setHidden(record, offScreen(cx, cy, cz, Math.hypot(box[3] - box[0], box[4] - box[1], box[5] - box[2]) / 2) || sketch.hides(box, 0, m, false));
    }
  }

  return {
    apply(t) {
      if (t < surveyAt || t - surveyAt > SURVEY_SECONDS) {
        surveyAt = t;
        survey();
      }
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const m = view.elements;
      const calm = view.equals(seenFrom);
      if (!calm || t < sketchedAt || t - sketchedAt > CALM.refresh) {
        seenFrom.copy(view);
        sketchedAt = t;
        frustum.setFromProjectionMatrix(view);
        aim();
        sketch.fit(camera.aspect);
        sketchCovers(m);
        sketch.settle();
        testStills(m);
        testMovers(m);
        moversAt = t;
      } else if (t - moversAt > CALM.movers) {
        moversAt = t;
        testMovers(m);
      }
    },
  };
}
