import { add, mixStops, unit } from './petShapes.js';
import { makeRandom } from './random.js';
import { bodyPart, castOnto, softField } from './softBody.js';
import { ball, birdShapes, blend, both, catShapes, clamp01, claws, ears, gaze, limb, pawSpots, quad, stripes, swirl, talons, wave, wingBlades } from './petSculptApex.js';

const TAU = Math.PI * 2;
const SIDES = [1, -1];
const circle = (count, make) => Array.from({ length: count + 1 }, (_, i) => make((i / count) * TAU));
const along = (points, t) => {
  const f = Math.min(points.length - 1.0001, Math.max(0, t * (points.length - 1)));
  const i = Math.floor(f);
  return points[i].map((value, n) => value + (points[i + 1][n] - value) * (f - i));
};

function hoop(list, bone, { center, radius, tilt = 0, turn = 0, width, stops, glow = true, segments = 48, sides = 5 }) {
  const points = circle(28, (a) => {
    const [x, y] = [Math.sin(a) * radius, Math.cos(a) * radius];
    const [py, pz] = [y * Math.cos(tilt), y * Math.sin(tilt)];
    return [center[0] + x * Math.cos(turn) + pz * Math.sin(turn), center[1] + py, center[2] - x * Math.sin(turn) + pz * Math.cos(turn)];
  });
  list.tube(bone, { points, width: () => width, stops, glow, segments, sides });
  return points;
}

function spineFlames(list, bone, points, { count, size, stops, glow = false, lean = -0.7, width = 0.09 }) {
  for (let k = 0; k < count; k++) {
    const t = k / (count - 1);
    const at = along(points, t);
    const big = size * (0.7 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)));
    for (const s of k % 2 ? [0] : [-1, 1]) list.tuft(bone, { root: at, dir: unit([s * 0.42, 1, lean]), bend: [s * 0.05, 0.22, -0.16], face: [1, 0, 0], length: big * (s ? 0.8 : 1), width, flat: 0.5, stops, glow, rings: 7, sides: 6 });
  }
}

function foxOverlord(list, tone) {
  const spec = { chest: [1.02, 0.42, 0.25], hip: [1, -0.42, 0.21], waist: [1.04, 0.19], width: 0.9, arm: { x: 0.2, elbow: 0.58, reach: 0.06, r: [0.15, 0.082, 0.062] }, leg: { x: 0.19, knee: 0.58, hock: 0.32, r: [0.17, 0.09, 0.052] }, paw: [0.09, 0.09] };
  const tail = [[0, 1.02, -0.5], [0, 0.86, -0.95], [0, 0.98, -1.4], [0, 1.4, -1.62], [0, 1.82, -1.4], [0, 2.02, -1]];
  const girth = [0.2, 0.185, 0.16, 0.13, 0.1, 0.05];
  const neck = [[0, 1.12, 0.5], [0, 1.42, 0.74], [0, 1.72, 0.8]];
  const shapes = [
    ...quad(spec),
    ...tail.slice(0, -1).map((from, i) => limb('tail', from, tail[i + 1], girth[i], girth[i + 1], 0.16)),
    limb('neck', neck[0], neck[1], 0.21, 0.165, 0.16),
    limb('neck', neck[1], neck[2], 0.165, 0.13, 0.12),
    limb('head', [0, 1.78, 0.84], [0, 1.77, 0.96], 0.15, 0.135, 0.1, [1.12, 0.95, 1]),
    limb('head', [0, 1.72, 1.04], [0, 1.66, 1.36], 0.1, 0.05, 0.08, [1.1, 0.85, 1]),
    limb('jaw', [0, 1.63, 1.0], [0, 1.57, 1.28], 0.062, 0.036, 0.03, [1.1, 0.7, 1]),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.5, 0.5], [-0.05, 2.2], [-1.85, 1.5]], cell: 0.042, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.4 + normal[1] * 0.32);
    const belly = clamp01((-normal[1] - 0.35) * 4) + clamp01((normal[2] - 0.5) * 3) * clamp01((z - 0.5) * 5) * clamp01((1.62 - y) * 8);
    const plate = Math.sin((z > 0.45 ? y : z) * 52) > 0 ? 0.75 : 0.2;
    const scale = Math.sin(z * 44 + Math.cos(y * 40) * 1.2) > 0.45 ? 0.3 : 0;
    const sock = clamp01((0.5 - y) * 4);
    return blend(blend(blend(fur, mixStops(tone.flame, 0.35), scale * clamp01(0.4 - z)), mixStops(tone.pale, plate), belly * 0.95), mixStops(tone.dark, 0.5), sock);
  } });
  ears(list, [0.1, 1.86, 0.84], { dir: [0.6, 0.72, -0.8], length: 0.46, width: 0.1, stops: [tone.fur[1], tone.dark[1], tone.dark[0]], inner: [tone.fur[2], tone.pale[1]], bend: [0.06, 0.1, -0.2] });
  gaze(list, field, { from: [0.03, 1.795, 0.92], spread: 0.6, size: 0.05, color: tone.glow, slant: 0.5, lid: [tone.dark[0], tone.dark[1]] });
  list.lens('head', { at: [0, 1.69, 1.405], normal: [0, 0.2, 1], size: 0.036, stretch: 0.8, depth: 0.7, color: 0x120a0a, glow: false });
  for (const s of SIDES) {
    const horn = [[0.07, 1.9, 0.86], [0.16, 2.1, 0.74], [0.3, 2.3, 0.5], [0.34, 2.56, 0.34]].map(([x, y, z]) => [s * x, y, z]);
    list.tube('head', { points: horn, width: (t) => 0.042 * (1 - t) ** 0.55, stops: tone.horn, segments: 14, sides: 7 });
    list.tube('head', { points: [horn[2], [s * 0.44, 2.36, 0.58], [s * 0.5, 2.5, 0.62]], width: (t) => 0.028 * (1 - t) ** 0.6, stops: tone.horn, segments: 8, sides: 6 });
    list.tube('head', { points: [[s * 0.05, 1.67, 1.36], [s * 0.26, 1.74, 1.42], [s * 0.44, 1.52, 1.18], [s * 0.6, 1.62, 0.86]], width: (t) => 0.017 * (1 - t * 0.8), stops: [tone.flame[2], tone.flame[3]], glow: true, segments: 18, sides: 5 });
    list.tuft('jaw', { root: [s * 0.04, 1.6, 1.25], dir: [s * 0.1, 1, 0.1], face: [0, 0, 1], length: 0.09, width: 0.015, flat: 0.9, stops: [0xffffff, 0xffffff], rings: 3, sides: 5 });
    list.tuft('head', { root: [s * 0.055, 1.64, 1.31], dir: [s * 0.1, -1, 0.1], face: [0, 0, 1], length: 0.13, width: 0.018, flat: 0.9, stops: [0xffffff, 0xffffff], rings: 4, sides: 5 });
    for (const [dy, reach] of [[0.05, 0.34], [-0.05, 0.4], [-0.15, 0.32]]) list.tuft('head', { root: [s * 0.13, 1.77 + dy, 0.86], dir: unit([s * 0.6, dy * 2, -1]), bend: [0, 0.12, 0], face: [s, 0, 0], length: reach, width: 0.056, flat: 0.45, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], rings: 7 });
  }
  const crest = [[0, 1.9, 0.78], [0, 1.6, 0.56], [0, 1.3, 0.34], [0, 1.22, 0], [0, 1.2, -0.4]];
  spineFlames(list, 'neck', crest.slice(0, 3), { count: 8, size: 0.44, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], width: 0.075 });
  spineFlames(list, 'body', crest.slice(2), { count: 8, size: 0.34, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], width: 0.07 });
  for (let k = 0; k < 13; k++) {
    const t = k / 12;
    const at = along(tail, t * 0.96);
    const next = along(tail, Math.min(1, t * 0.96 + 0.05));
    const flow = unit(add(next, at, -1));
    const up = unit([0, flow[2] < 0 ? 1 : 0.2, flow[1] > 0.4 ? -1 : 0]);
    list.tuft('tail', { root: add(at, up, 0.1 * (1 - t * 0.6)), dir: unit(add(up, flow, 0.9)), bend: add([0, 0, 0], up, 0.2), face: [1, 0, 0], length: 0.34 + t * 0.14, width: 0.07, flat: 0.5, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], rings: 7, sides: 6 });
  }
  for (let k = 0; k < 11; k++) {
    const a = (k / 10) * TAU;
    const core = k === 10;
    list.tuft('tail', { root: [0, 1.98, -1.06], dir: unit([core ? 0 : Math.cos(a) * 0.55, 0.55 + (core ? 0 : Math.sin(a) * 0.45), 1]), bend: [0, 0.36, -0.1], face: [1, 0, 0], length: core ? 0.95 : 0.66, width: 0.1, flat: 0.7, stops: [tone.flame[1], tone.flame[2], tone.flame[3], 0xffffff], glow: k % 2 === 0, rings: 9 });
  }
  for (const { bone, at, s } of pawSpots(spec)) for (const [dy, size, out] of [[0.24, 0.28, 0], [0.34, 0.22, 0.35]]) list.tuft(bone, { root: [at[0] + s * 0.03, dy, at[2] - 0.2], dir: unit([s * (0.3 + out), 0.8, -1]), bend: [0, 0.4, 0], face: [1, 0, 0], length: size, width: 0.05, flat: 0.6, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, rings: 6, sides: 6 });
  claws(list, pawSpots(spec), { size: 0.11, stops: [0x1a0f0c, 0xf0d8b0], count: 4, spread: 0.042 });
  return { height: 2.1, spec, at: [0, 1.66, 0.76], k: 1.24 };
}

function houndHead({ bone, jaw, at, yaw, size }) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const turn = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
  const place = (p) => add(at, turn(p), size);
  const piece = (name, a, b, r0, r1, melt, squash = null) => limb(name, place(a), place(b), r0 * size, r1 * size, melt, yaw ? null : squash);
  return {
    turn,
    place,
    shapes: [
      piece(bone, [0, 0, 0], [0, -0.01, 0.16], 0.23, 0.21, 0.1, [1.1, 0.95, 1]),
      piece(bone, [0, -0.06, 0.28], [0, -0.08, 0.46], 0.135, 0.105, 0.08, [1.15, 0.85, 1]),
      ...SIDES.map((side) => piece(bone, [side * 0.07, -0.11, 0.42], [side * 0.07, -0.11, 0.43], 0.068, 0.068, 0.04)),
      piece(jaw, [0, -0.22, 0.14], [0, -0.3, 0.42], 0.115, 0.082, 0.03, [1.1, 0.7, 1]),
    ],
    dress(list, field, tone) {
      list.lens(bone, { at: place([0, -0.17, 0.34]), normal: turn([0, 0.4, 1]), size: 0.1 * size, stretch: 0.6, depth: 0.5, color: tone.flame[2] });
      list.lens(bone, { at: castOnto(field, place([0, -0.03, 1.1]), turn([0, 0, -1])).at, normal: turn([0, 0.25, 1]), size: 0.056 * size, stretch: 0.66, depth: 0.7, color: 0x150c0a, glow: false });
      for (const side of SIDES) {
        const out = turn([side * 0.42, 0, 1]);
        const hit = castOnto(field, add(place([side * 0.05, 0.07, 0.1]), unit(out), 1), unit(out).map((v) => -v));
        const lie = turn([-side * 0.5, 0, 0]);
        const up = [lie[0], 1, lie[2]];
        list.lens(bone, { at: hit.at, normal: hit.normal, size: 0.068 * size, stretch: 0.74, depth: 0.22, along: up, color: 0x120a0e, glow: false });
        list.lens(bone, { at: add(hit.at, hit.normal, 0.008), normal: hit.normal, size: 0.052 * size, stretch: 0.7, depth: 0.4, along: up, color: tone.glow });
        const across = turn([side, 0, 0]);
        list.tuft(bone, { root: add(add(hit.at, across, -0.07 * size), [0, 0.02 * size, 0]), dir: unit(add(across, [0, 0.5, 0])), bend: [0, 0.08, 0], face: hit.normal, length: 0.18 * size, width: 0.03 * size, flat: 0.5, stops: [tone.dark[0], tone.dark[1]], sink: 0, rings: 6 });
        list.tuft(bone, { root: place([side * 0.13, 0.17, 0]), dir: unit(turn([side * 0.55, 1, -0.5])), bend: turn([side * 0.1, 0, -0.2]), face: turn([0, 0, 1]), length: 0.36 * size, width: 0.085 * size, flat: 0.34, stops: [tone.fur[1], tone.dark[1], tone.dark[0]], rings: 7, sides: 7, slim: 0.62 });
        for (const [x, y, z, way, long] of [[0.06, -0.15, 0.47, -1, 0.13], [0.1, -0.15, 0.36, -1, 0.08], [0.065, -0.25, 0.43, 1, 0.11]]) list.tuft(way > 0 ? jaw : bone, { root: place([side * x, y, z]), dir: unit(turn([side * 0.1, way, 0.1])), face: turn([0, 0, 1]), length: long * size, width: 0.019 * size, flat: 0.9, stops: [0xf6e6c8, 0xffffff], rings: 4, sides: 5 });
      }
    },
  };
}

function dogOverlord(list, tone) {
  const rand = makeRandom(733);
  const spec = { chest: [0.98, 0.3, 0.4], hip: [0.82, -0.56, 0.28], waist: [0.9, 0.29], width: 1.08, arm: { x: 0.36, elbow: 0.54, reach: 0.06, r: [0.24, 0.155, 0.125] }, leg: { x: 0.27, knee: 0.52, hock: 0.3, r: [0.235, 0.14, 0.09] }, paw: [0.14, 0.11] };
  const heads = [
    houndHead({ bone: 'head', jaw: 'jaw', at: [0, 1.62, 0.78], yaw: 0, size: 1.12 }),
    houndHead({ bone: 'sideL', jaw: 'sideL', at: [0.5, 1.38, 0.66], yaw: 0.55, size: 0.95 }),
    houndHead({ bone: 'sideR', jaw: 'sideR', at: [-0.5, 1.38, 0.66], yaw: -0.55, size: 0.95 }),
  ];
  const shapes = [
    ...quad(spec),
    limb('neck', [0, 1.14, 0.42], [0, 1.52, 0.68], 0.28, 0.21, 0.18),
    ...both((s) => [limb(s > 0 ? 'sideL' : 'sideR', [s * 0.2, 1.1, 0.4], [s * 0.46, 1.32, 0.6], 0.24, 0.18, 0.18)]),
    ...heads.flatMap((head) => head.shapes),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-1.05, 1.05], [-0.05, 2.0], [-0.98, 1.55]], cell: 0.05, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops([tone.dark[0], tone.fur[0], tone.fur[1]], 0.45 + normal[1] * 0.35 + (y - 1) * 0.15);
    const pale = clamp01((-normal[1] - 0.2) * 2) * 0.35;
    const ember = clamp01((0.3 - y) * 6) * 0.7;
    return blend(blend(fur, mixStops(tone.fur, 0.9), pale), mixStops(tone.flame, 0.35 + normal[1] * 0.2), ember);
  } });
  for (const head of heads) head.dress(list, field, tone);
  const collars = [['neck', [0, 1.36, 0.58], 0.27, 0.62, 0], ['sideL', [0.36, 1.24, 0.52], 0.23, 0.7, 0.55], ['sideR', [-0.36, 1.24, 0.52], 0.23, 0.7, -0.55]];
  for (const [bone, center, radius, tilt, turn] of collars) {
    const ring = hoop(list, bone, { center, radius, tilt: Math.PI / 2 + tilt * 0.9, turn, width: 0.045, stops: tone.horn.slice(0, 2).concat(tone.horn[0]), glow: false, segments: 26, sides: 7 });
    for (let k = 0; k < 28; k += 4) list.tuft(bone, { root: ring[k], dir: unit(add(ring[k], center, -1)), face: [0.2, 0.3, 0.9], length: 0.17, width: 0.034, flat: 0.9, stops: [tone.horn[1], tone.horn[2]], rings: 4, sides: 6, sink: 0 });
  }
  for (const s of SIDES) {
    for (const cracks of [[[1.16, 0.2], [1.0, 0.1], [0.84, 0.16]], [[1.1, -0.1], [0.94, -0.2], [0.78, -0.14]], [[1.02, -0.4], [0.86, -0.48], [0.7, -0.4]], [[0.72, 0.36], [0.5, 0.3], [0.34, 0.36]], [[0.66, -0.5], [0.5, -0.46], [0.38, -0.56]]]) {
      const points = cracks.map(([y, z]) => { const hit = castOnto(field, [s * 1.5, y, z], [-s, 0, 0]); return add(hit.at, hit.normal, 0.005); });
      list.tube('body', { points, width: (t) => 0.024 * Math.sin(Math.PI * (0.1 + t * 0.85)), stops: [tone.flame[2], tone.flame[3], tone.flame[2]], glow: true, segments: 9, sides: 5 });
    }
  }
  for (const [x, z, size] of [[0, 0.16, 0.34], [0, -0.1, 0.4], [0, -0.36, 0.36], [0, -0.6, 0.28], [0.2, 0.02, 0.26], [-0.2, 0.02, 0.26], [0.2, -0.26, 0.26], [-0.2, -0.26, 0.26]]) {
    const { at } = castOnto(field, [x, 3, z], [0, -1, 0]);
    list.rock('body', { at, size, turn: z * 9 + x, stops: [tone.dark[0], tone.dark[1], tone.horn[1]], rand });
    list.tuft('body', { root: add(at, [0, size * 0.1, 0]), dir: unit([x * 1.6, 1, -0.5]), bend: [0, 0.2, -0.1], face: [1, 0, 0], length: size * 1.35, width: size * 0.24, flat: 0.8, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, rings: 7 });
  }
  for (const [x, lift] of [[0.12, 0], [-0.12, 0.1], [0, 0.24]]) {
    const points = [[x * 0.4, 0.94, -0.76], [x * 1.6, 1.02 + lift, -1.08], [x * 2.4, 1.28 + lift, -1.2], [x * 2.8, 1.52 + lift, -1.06]];
    list.tube('tail', { points, width: (t) => 0.072 - t * 0.03, stops: [tone.fur[0], tone.dark[1], tone.flame[1]], segments: 14, sides: 7 });
    for (let k = 0; k < 5; k++) list.tuft('tail', { root: points[3], dir: unit([x + Math.cos(k * 1.26) * 0.4, 1, 0.4 + Math.sin(k * 1.26) * 0.4]), bend: [0, 0.3, 0], face: [0, 0, 1], length: 0.38, width: 0.062, flat: 0.8, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, rings: 7 });
  }
  claws(list, pawSpots(spec), { size: 0.17, stops: [0x1c1210, tone.horn[2]], count: 4, spread: 0.068 });
  return { height: 1.95, spec, at: [0, 1.5, 0.66], k: 1.1, sides: { sideL: [0.24, 1.12, 0.42], sideR: [-0.24, 1.12, 0.42] } };
}

function membrane(list, bone, ribs, stops) {
  for (let r = 0; r < ribs.length - 1; r++) {
    const steps = 8;
    const rows = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      return Array.from({ length: 5 }, (_, k) => {
        const f = k / 4;
        const at = along([along(ribs[r], t), along(ribs[r + 1], t)], f);
        const sag = Math.sin(Math.PI * f) * t * 0.16;
        return [at[0], at[1] - sag * 0.5, at[2] + sag * 0.35].map((value, n) => value + (ribs[r][0][n] - value) * Math.sin(Math.PI * f) * t * t * 0.12);
      });
    });
    for (const face of [1, -1]) {
      const list2 = rows.map((row, i) => row.map((at, k) => {
        const a = rows[Math.min(steps, i + 1)][k];
        const b = rows[Math.max(0, i - 1)][k];
        const c = row[Math.min(4, k + 1)];
        const d = row[Math.max(0, k - 1)];
        const [u, v] = [add(a, b, -1), add(c, d, -1)];
        const normal = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]).map((value) => value * face);
        return { at: add(at, normal, 0.004), normal, tint: mixStops(stops, i / steps) };
      }));
      list.grid(bone, false, face > 0 ? list2.map((row) => [...row].reverse()) : list2, false);
      list.grid(bone, false, face > 0 ? list2 : list2.map((row) => [...row].reverse()), false);
    }
  }
}

function tigerOverlord(list, tone) {
  const spec = { chest: [1.12, 0.4, 0.37], hip: [0.96, -0.58, 0.265], waist: [1.02, 0.24], width: 0.98, arm: { x: 0.32, elbow: 0.6, reach: 0.1, r: [0.245, 0.15, 0.115] }, leg: { x: 0.24, knee: 0.58, hock: 0.34, r: [0.225, 0.125, 0.08] }, paw: [0.135, 0.12] };
  const shapes = [
    ...catShapes(spec, { neck: [[0, 1.26, 0.54], [0, 1.46, 0.82], 0.27, 0.2], head: [[0, 1.52, 0.92], [0, 1.5, 1.07], 0.21, 0.195], snout: [[0, 1.44, 1.19], [0, 1.42, 1.32], 0.122, 0.102], cheek: [0.073, 1.385, 1.32, 0.068], jaw: [[0, 1.31, 1.06], [0, 1.25, 1.27], 0.098, 0.076] }),
    ball('body', [0, 1.34, 0.26], 0.27, [1.15, 0.9, 1.1], 0.16),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.68, 0.68], [-0.05, 1.95], [-1.02, 1.55]], cell: 0.046, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops([tone.dark[0], tone.dark[1], tone.fur[0]], 0.45 + normal[1] * 0.35);
    const mark = z < 0.86 ? stripes(z, y - 0.16, x) : 0;
    const ring = y < 0.7 ? wave(y * 34 + Math.abs(z), 5) * clamp01((Math.abs(x) - 0.14) * 9) : 0;
    const skull = clamp01((z - 0.9) * 7) * clamp01((y - 1.3) * 9);
    return blend(blend(fur, mixStops(tone.flame, 0.42 + normal[1] * 0.16), Math.max(mark, ring) * 0.92), mixStops(tone.pale, 0.35 + normal[1] * 0.3), skull * 0.85);
  } });
  ears(list, [0.15, 1.66, 0.9], { dir: [0.7, 0.8, -0.4], length: 0.24, width: 0.09, stops: [tone.dark[1], tone.dark[0]], inner: [tone.flame[1], tone.flame[2]], flat: 0.36 });
  gaze(list, field, { from: [0.05, 1.555, 1.03], spread: 0.45, size: 0.064, color: tone.glow, slant: 0.58, stretch: 0.62, lid: [tone.dark[0], tone.dark[0]] });
  list.lens('head', { at: castOnto(field, [0, 1.475, 3], [0, 0, -1]).at, normal: [0, 0.3, 1], size: 0.055, stretch: 0.62, depth: 0.7, color: 0x180c0c, glow: false });
  for (const s of SIDES) {
    for (const [points, width] of [[[[0.1, 1.68, 0.96], [0.24, 1.86, 0.9], [0.42, 1.96, 0.7], [0.5, 2.2, 0.56]], 0.06], [[[0.17, 1.6, 0.86], [0.38, 1.66, 0.76], [0.56, 1.58, 0.62], [0.7, 1.72, 0.48]], 0.045]]) {
      const horn = points.map(([x, y, z]) => [s * x, y, z]);
      list.tube('head', { points: horn, width: (t) => width * (1 - t) ** 0.6 * (1 + 0.1 * Math.sin(t * 50)), stops: tone.horn, segments: 18, sides: 8 });
    }
    for (const [x, long] of [[0.085, 0.34], [0.05, 0.13]]) list.tuft('head', { root: [s * x, 1.365, 1.35], dir: [s * 0.1, -1, 0.12], bend: [0, 0, -0.28], face: [0, 0, 1], length: long, width: long * 0.14, flat: 0.85, stops: [0xf6e6c8, 0xffffff], rings: 7, sides: 6, sink: 0.08 });
    for (let k = 0; k < 7; k++) {
      const from = castOnto(field, [s * 1, 1.64 - k * 0.07, 0.84 - k * 0.03], [-s, 0, 0]);
      list.tuft('head', { root: from.at, dir: unit([s * 0.6, 0.35 - k * 0.14, -1]), bend: [0, 0.12, 0], face: from.normal, length: 0.42 - Math.abs(k - 3) * 0.035, width: 0.066, flat: 0.45, stops: [tone.dark[1], tone.flame[1], tone.flame[3]], rings: 7 });
    }
    const wing = s > 0 ? 'wingL' : 'wingR';
    const root = [s * 0.2, 1.38, 0.14];
    const wrist = [s * 0.95, 2.02, -0.06];
    const ribs = [[1.5, 2.72, -0.3], [1.95, 2.06, -0.62], [1.78, 1.38, -0.86], [1.22, 0.96, -0.96]].map(([x, y, z]) => [root, [(root[0] + wrist[0]) / 2, 1.78, 0.08], wrist, [(wrist[0] + s * x) / 2 + s * 0.06, (wrist[1] + y) / 2 + 0.08, (wrist[2] + z) / 2], [s * x, y, z]]);
    const inner = [root, [s * 0.34, 1.24, -0.28], [s * 0.5, 1.02, -0.66]];
    membrane(list, wing, [...ribs, [root, inner[1], inner[1], inner[2], inner[2]]], [tone.dark[1], tone.flame[0], tone.flame[1], tone.flame[2]]);
    for (const [k, rib] of ribs.entries()) list.tube(wing, { points: rib, width: (t) => (k ? 0.03 : 0.055) * (1 - t * 0.75), stops: [tone.dark[1], tone.horn[1], tone.horn[2]], segments: 16, sides: 6 });
    list.tuft(wing, { root: wrist, dir: unit([s * 0.2, 1, 0.5]), bend: [0, 0, -0.3], face: [1, 0, 0], length: 0.26, width: 0.05, flat: 0.9, stops: tone.horn, rings: 5 });
  }
  const tail = [[0, 1.04, -0.8], [0, 0.94, -1.14], [0, 1.16, -1.46], [0, 1.6, -1.5], [0, 1.96, -1.24]];
  list.tube('tail', { points: tail, width: (t) => 0.085 * (1 + 0.16 * Math.sin(t * 60)) - t * 0.02, stops: [tone.dark[1], tone.dark[0], tone.dark[1]], segments: 34, sides: 8 });
  list.tuft('tail', { root: [0, 1.94, -1.26], dir: unit([0, 0.5, 1]), bend: [0, -0.34, 0.1], face: [1, 0, 0], length: 0.62, width: 0.13, flat: 0.34, stops: tone.horn, rings: 9, sides: 7 });
  list.tuft('tail', { root: [0, 1.96, -1.24], dir: unit([0, 0.5, 1]), bend: [0, -0.34, 0.1], face: [1, 0, 0], length: 0.5, width: 0.035, flat: 1.6, stops: [tone.flame[2], tone.flame[3]], glow: true, rings: 8, sides: 5 });
  for (const { bone, at, s } of pawSpots(spec)) for (const [dy, size, out] of [[0.26, 0.3, 0], [0.38, 0.24, 0.3]]) list.tuft(bone, { root: [at[0] + s * 0.05, dy, at[2] - 0.28], dir: unit([s * (0.3 + out), 0.8, -1]), bend: [0, 0.4, 0], face: [1, 0, 0], length: size, width: 0.06, flat: 0.6, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, rings: 6, sides: 6 });
  claws(list, pawSpots(spec), { size: 0.19, stops: [0x140e0c, tone.horn[2]], count: 4, spread: 0.064 });
  return { height: 2.05, spec, at: [0, 1.44, 0.78], k: 1.2, wing: [0.2, 1.36, 0.14] };
}

function zigzag(list, bone, { from, to, jag, width, stops, count = 6, seed = 1 }) {
  const rand = makeRandom(seed);
  const points = Array.from({ length: count + 1 }, (_, i) => along([from, to], i / count).map((value) => value + (i && i < count ? (rand() - 0.5) * jag : 0)));
  for (let i = 0; i < count; i++) list.tube(bone, { points: [points[i], along([points[i], points[i + 1]], 0.5), points[i + 1]], width: () => width * (1 - (i / count) * 0.5), stops, glow: true, segments: 2, sides: 5 });
}

function owlOverlord(list, tone) {
  const shapes = birdShapes({ body: [[0, 1.14, 0.06], [0, 0.9, -0.3], 0.3, 0.2], chest: [[0, 1.2, 0.16], 0.29], neck: [[0, 1.36, 0.16], [0, 1.6, 0.28], 0.21, 0.16], head: [[0, 1.74, 0.32], [0, 1.73, 0.43], 0.165, 0.145], leg: { x: 0.19, top: 0.9, knee: 0.5, z: 0, r: [0.17, 0.08] } });
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.5, 0.5], [0.34, 2.05], [-0.65, 0.75]], cell: 0.04, paint: ({ at: [x, y, z], normal }) => {
    const plume = mixStops([tone.dark[0], tone.fur[0], tone.fur[1]], 0.42 + normal[1] * 0.34);
    const scale = Math.sin(y * 44 + Math.cos(x * 34) * 1.1) > 0.15 ? 0.9 : 0;
    const chest = clamp01(normal[2] * 1.7) * clamp01((1.5 - y) * 6);
    const hood = clamp01((y - 1.56) * 7);
    return blend(blend(plume, mixStops([tone.flame[1], tone.flame[2]], 0.5), scale * chest * 0.75), mixStops(tone.pale, 0.55 + normal[1] * 0.3), hood * 0.9);
  } });
  const beak = castOnto(field, [0, 1.7, 3], [0, 0, -1]).at;
  list.tube('head', { points: [add(beak, [0, 0.04, -0.06]), add(beak, [0, 0.055, 0.1]), add(beak, [0, 0.005, 0.22]), add(beak, [0, -0.13, 0.22])], width: (t) => 0.074 * (1 - t) ** 0.5, stops: [0xffd27a, 0xe8962e, 0x3a2410], segments: 16, sides: 8 });
  list.tuft('jaw', { root: add(beak, [0, -0.045, -0.02]), dir: [0, -0.3, 1], bend: [0, -0.15, 0], face: [0, 1, 0], length: 0.16, width: 0.042, flat: 0.6, stops: [0xe8962e, 0x5a3614], rings: 5 });
  gaze(list, field, { from: [0.04, 1.77, 0.38], spread: 0.62, size: 0.06, color: tone.glow, slant: 0.58, stretch: 0.66, lid: [tone.dark[0], tone.dark[1]] });
  const third = castOnto(field, [0, 1.86, 3], [0, 0, -1]);
  list.lens('head', { at: third.at, normal: third.normal, size: 0.034, stretch: 1.8, depth: 0.5, color: tone.flame[3] });
  for (const s of SIDES) {
    for (const [x, y, z, reach, up] of [[0.02, 1.9, 0.3, 0.5, 1], [0.07, 1.88, 0.26, 0.5, 0.7], [0.11, 1.82, 0.2, 0.44, 0.4], [0.13, 1.74, 0.18, 0.36, 0.1]]) list.tuft('head', { root: [s * x, y, z], dir: unit([s * 0.35, up, -1]), bend: [s * 0.04, 0.22, 0], face: [1, 0, 0.3], length: reach, width: 0.06, flat: 0.4, stops: [tone.pale[1], tone.flame[2], tone.flame[1]], rings: 7 });
    for (const [y, size] of [[1.34, 0.2], [1.2, 0.17]]) list.lens(s > 0 ? 'wingL' : 'wingR', { at: [s * 0.32, y, 0.16], normal: unit([s, 0.3, 0.6]), size, stretch: 0.8, depth: 0.4, color: tone.horn[1], glow: false });
  }
  const upper = { root: [0.3, 1.4, 0.04, 0.12, 0.2], tone: { bend: 0.16 }, face: [0.8, 0.15, 0.6], swing: (f) => [0.92 - f * 0.2, 1.02 - f * 0.92, -0.42 - f * 0.25] };
  const lower = { root: [0.28, 1.08, -0.02, 0.1, 0.16], tone: { bend: 0.02 }, face: [0.8, 0.25, 0.6], swing: (f) => [0.95 - f * 0.35, 0.02 - f * 0.72, -0.5 - f * 0.3] };
  for (const [wing, k] of [[upper, 1], [lower, 0.78]]) wingBlades(list, { ...wing, tiers: [
    { count: 9, length: 1.62 * k, width: 0.11, stops: [tone.dark[0], tone.fur[0], tone.flame[0], tone.flame[1]] },
    { count: 9, length: 1.66 * k, width: 0.026, stops: [tone.flame[1], tone.flame[2], tone.flame[3]], glow: true, shift: 0.03 },
    { count: 7, length: 0.98 * k, width: 0.1, stops: [tone.fur[0], tone.fur[1], tone.fur[2]], shift: 0.035 },
    { count: 6, length: 0.54 * k, width: 0.09, stops: [tone.dark[1], tone.horn[1], tone.horn[2]], shift: 0.06 },
  ] });
  for (let k = 0; k < 7; k++) {
    const f = k / 3 - 1;
    const root = [f * 0.08, 0.9, -0.42];
    const way = unit([f * 0.5, -0.2, -1]);
    const reach = 1.25 - Math.abs(f) * 0.3;
    list.tuft('tail', { root, dir: way, bend: [f * 0.12, 0.1, 0], face: [0, 1, 0.2], length: reach, width: 0.075, flat: 0.22, stops: [tone.dark[1], tone.fur[0], tone.flame[1], tone.flame[3]], rings: 9, slim: 0.42 });
    list.tuft('tail', { root: add(root, [0, 0.03, 0]), dir: way, bend: [f * 0.12, 0.1, 0], face: [0, 1, 0.2], length: reach * 0.9, width: 0.018, flat: 1, stops: [tone.flame[2], tone.flame[3]], glow: true, rings: 7, sides: 5 });
  }
  const ring = [0, 1.62, -0.28];
  for (let k = 0; k < 10; k++) {
    const [a, b] = [(k / 10) * TAU, ((k + 0.86) / 10) * TAU];
    const spot = (angle, r) => [ring[0] + Math.sin(angle) * r, ring[1] + Math.cos(angle) * r, ring[2]];
    zigzag(list, 'body', { from: spot(a, 0.74), to: spot(b, 0.74), jag: 0.13, width: 0.024, stops: [tone.flame[3], 0xffffff], count: 4, seed: 40 + k });
    if (k % 2 === 0) zigzag(list, 'body', { from: spot(a, 0.78), to: spot(a + 0.12, 1.14), jag: 0.16, width: 0.026, stops: [0xffffff, tone.flame[2]], count: 4, seed: 90 + k });
  }
  talons(list, { x: 0.19, z: 0, knee: 0.52, size: 0.19, width: 0.052, stops: [0x5a4030, 0xe8a24a, 0xf6e6c8] });
  return { height: 2.15, bird: true, at: [0, 1.56, 0.26], k: 1.22, joints: { body: [0, 1.04, 0], neck: [0, 1.34, 0.14], tail: [0, 0.92, -0.38], leg: [0.15, 0.9, 0], foot: [0.19, 0.5, 0.06], wing: [0.26, 1.26, 0.04] } };
}

function foxDivine(list, tone) {
  const spec = { chest: [1.1, 0.32, 0.215], hip: [1.06, -0.4, 0.185], waist: [1.09, 0.145], width: 0.84, arm: { x: 0.145, elbow: 0.66, reach: 0.03, r: [0.112, 0.06, 0.04] }, leg: { x: 0.15, knee: 0.66, hock: 0.37, r: [0.145, 0.07, 0.038] }, paw: [0.056, 0.064] };
  const shapes = [
    ...quad(spec),
    limb('neck', [0, 1.18, 0.4], [0, 1.56, 0.56], 0.16, 0.1, 0.14),
    ball('neck', [0, 1.26, 0.5], 0.15, [1, 1.25, 0.9], 0.14),
    limb('head', [0, 1.67, 0.6], [0, 1.66, 0.69], 0.13, 0.12, 0.08, [1.08, 1, 1]),
    limb('head', [0, 1.62, 0.75], [0, 1.58, 0.97], 0.075, 0.028, 0.07, [1, 0.9, 1]),
    limb('jaw', [0, 1.575, 0.73], [0, 1.555, 0.9], 0.04, 0.021, 0.03, [1, 0.7, 1]),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.42, 0.42], [-0.05, 1.95], [-0.75, 1.1]], cell: 0.036, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.55 + normal[1] * 0.35);
    const cloak = clamp01((normal[1] - 0.1) * 2) * clamp01((0.3 - z) * 4) * clamp01((y - 0.9) * 6);
    const star = Math.sin(x * 61 + z * 47) * Math.sin(z * 71 - y * 53) > 0.86 ? 1 : 0;
    return blend(blend(blend(fur, mixStops([tone.tint[0], tone.tint[1]], 0.25 + (1.3 - y) * 0.6), cloak * 0.95), [1, 1, 1], star * cloak), mixStops([...tone.gold], 0.5), clamp01((0.34 - y) * 5) * 0.9);
  } });
  ears(list, [0.07, 1.75, 0.6], { dir: [0.34, 1, -0.14], length: 0.46, width: 0.084, stops: [tone.fur[2], tone.fur[1], tone.tint[1], tone.tint[0]], inner: [tone.gold[1], tone.pale[1]], bend: [0.06, 0, -0.08] });
  gaze(list, field, { from: [0.025, 1.67, 0.65], spread: 0.66, size: 0.046, color: tone.glow, slant: 0.38, stretch: 0.68, lid: [tone.tint[0], tone.tint[1]] });
  list.lens('head', { at: [0, 1.587, 0.995], normal: [0, 0.1, 1], size: 0.025, stretch: 0.8, depth: 0.7, color: 0x2a1418, glow: false });
  const brow = castOnto(field, [0, 1.765, 3], [0, 0, -1]);
  list.lens('head', { at: brow.at, normal: brow.normal, size: 0.026, stretch: 1.7, depth: 0.6, color: tone.glow });
  list.tube('head', { points: Array.from({ length: 13 }, (_, i) => { const a = -2.1 + (i / 12) * 4.2; return [Math.sin(a + Math.PI) * 0.13, 1.98 + Math.cos(a + Math.PI) * 0.13, 0.62]; }), width: (t) => 0.005 + 0.024 * Math.sin(Math.PI * t), stops: [tone.gold[1], tone.gold[2], tone.gold[1]], glow: true, segments: 20, sides: 6 });
  for (const s of SIDES) {
    for (const [dy, size] of [[0.06, 0.24], [-0.06, 0.32], [-0.18, 0.34], [-0.3, 0.26]]) {
      const from = castOnto(field, [s * 0.06, 1.32 + dy, 1.6], [0, 0, -1]);
      list.tuft('neck', { root: from.at, dir: unit([s * 0.2, -1, 0.24]), bend: [0, -0.05, -0.14], face: from.normal, length: size, width: 0.062, flat: 0.45, stops: [tone.fur[1], 0xffffff, 0xffffff], rings: 7 });
    }
    list.ribbon('body', { points: [[s * 0.2, 1.24, 0.38], [s * 0.46, 1.02, 0.3], [s * 0.66, 0.84, -0.12], [s * 0.58, 1, -0.62], [s * 0.78, 0.84, -1.1], [s * 0.7, 0.96, -1.5]], width: 0.075, stops: [tone.gold[1], tone.tint[1], tone.gold[2]], center: [0, 1, 0], twist: 0.8, segments: 34 });
  }
  for (let k = 0; k < 9; k++) {
    const f = k / 4 - 1;
    const root = [f * 0.05, 1.12, -0.5];
    const spread = f * 1.25;
    const points = [root, add(root, [Math.sin(spread) * 0.42, 0.24 + Math.cos(spread) * 0.16, -0.48]), add(root, [Math.sin(spread) * 0.96, 0.62 + Math.cos(spread) * 0.42, -0.62]), add(root, [Math.sin(spread) * 1.3, 0.98 + Math.cos(spread) * 0.72, -0.38]), add(root, [Math.sin(spread) * 1.34, 1.2 + Math.cos(spread) * 0.98, -0.02])];
    list.tube('tail', { points, width: (t) => 0.03 + 0.085 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.8, stops: [0xffffff, tone.plume[1], tone.plume[2], tone.plume[3], tone.tint[0]], segments: 20, sides: 8 });
    for (const [t, size] of [[0.42, 0.022], [0.6, 0.03], [0.78, 0.024]]) for (const way of [1, -1]) list.lens('tail', { at: add(along(points, t), [0, 0, way * 0.1]), normal: [0, 0, way], size, depth: 0.6, color: 0xffffff });
    const end = points[4];
    for (let n = 0; n < 4; n++) { const a = (n / 4) * TAU; list.tuft('tail', { root: end, dir: [Math.sin(a), Math.cos(a), 0], face: [0, 0, 1], length: n % 2 ? 0.1 : 0.19, width: 0.03, flat: 0.5, stops: [tone.gold[2], 0xffffff], glow: true, rings: 3, sides: 5, sink: 0 }); }
  }
  const orbit = hoop(list, 'body', { center: [0, 1.08, -0.04], radius: 1.04, tilt: 1.98, turn: -0.4, width: 0.012, stops: [tone.glow, 0xffffff, tone.glow] });
  for (const [k, size, hex] of [[3, 0.07, tone.gold[1]], [12, 0.05, tone.glow], [21, 0.06, tone.tint[1]]]) for (const way of [1, -1]) list.lens('body', { at: orbit[k], normal: [0, 0, way], size, depth: 1, color: hex });
  return { height: 2.2, spec, at: [0, 1.54, 0.54], k: 1.36 };
}

function dogDivine(list, tone) {
  const spec = { chest: [1.16, 0.34, 0.26], hip: [1.1, -0.44, 0.22], waist: [1.12, 0.185], width: 0.9, arm: { x: 0.18, elbow: 0.68, reach: 0.03, r: [0.145, 0.072, 0.05] }, leg: { x: 0.18, knee: 0.68, hock: 0.4, r: [0.18, 0.084, 0.05] }, paw: [0.068, 0.03] };
  const neck = [[0, 1.28, 0.44], [0, 1.62, 0.66], [0, 1.9, 0.7]];
  const shapes = [
    ...quad(spec),
    limb('neck', neck[0], neck[1], 0.215, 0.155, 0.16),
    limb('neck', neck[1], neck[2], 0.155, 0.125, 0.12),
    limb('head', [0, 1.97, 0.74], [0, 1.95, 0.88], 0.15, 0.135, 0.1, [1.1, 0.95, 1]),
    limb('head', [0, 1.89, 0.98], [0, 1.84, 1.22], 0.105, 0.085, 0.08, [1.15, 0.85, 1]),
    ...both((s) => [ball('head', [s * 0.05, 1.88, 1.27], 0.042, null, 0.04), ball('head', [s * 0.09, 2.03, 0.9], 0.055, null, 0.06)]),
    limb('jaw', [0, 1.8, 0.94], [0, 1.74, 1.18], 0.07, 0.056, 0.03, [1.1, 0.7, 1]),
  ];
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.46, 0.46], [-0.05, 2.25], [-0.8, 1.42]], cell: 0.042, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.5 + normal[1] * 0.35);
    const trunk = clamp01((y - 0.7) * 5) * clamp01((1.84 - y) * 8);
    const scaled = Math.sin((z + y * 0.4) * 40 + Math.cos((y - z * 0.4) * 42) * 1.3) > 0.1 ? 0.85 : 0.3;
    const belly = clamp01((-normal[1] - 0.2) * 3) + clamp01((normal[2] - 0.55) * 4) * clamp01((z - 0.35) * 5);
    const sheen = mixStops([tone.tint[0], tone.tint[1], tone.plume[1]], scaled * 0.8 + normal[1] * 0.2);
    return blend(blend(blend(fur, sheen, trunk * 0.9), mixStops(tone.gold, Math.sin(y * 50) > 0 ? 0.9 : 0.6), belly * trunk), mixStops(tone.gold, 0.35), clamp01((0.13 - y) * 20));
  } });
  const flame = [tone.plume[1], tone.plume[2], tone.plume[3]];
  const crest = [[0, 2.08, 0.72], [0, 1.78, 0.52], [0, 1.48, 0.3], [0, 1.38, 0], [0, 1.32, -0.42]];
  spineFlames(list, 'neck', crest.slice(0, 3), { count: 12, size: 0.5, stops: [tone.gold[2], ...flame], width: 0.08 });
  spineFlames(list, 'body', crest.slice(2), { count: 9, size: 0.3, stops: [tone.gold[2], ...flame], width: 0.06 });
  gaze(list, field, { from: [0.04, 1.985, 0.86], spread: 0.55, size: 0.05, color: tone.glow, slant: 0.34, stretch: 0.8, lid: [tone.tint[0], tone.gold[1]] });
  for (const s of SIDES) {
    const horn = [[0.07, 2.1, 0.78], [0.18, 2.34, 0.66], [0.4, 2.56, 0.5], [0.42, 2.9, 0.4]].map(([x, y, z]) => [s * x, y, z]);
    list.tube('head', { points: horn, width: (t) => 0.044 * (1 - t) ** 0.5, stops: tone.gold, glow: true, segments: 14, sides: 7 });
    for (const [from, to] of [[1, [0.1, 2.56, 0.84]], [2, [0.62, 2.62, 0.66]], [2, [0.62, 2.82, 0.34]]]) list.tube('head', { points: [horn[from], along([horn[from], [s * to[0], to[1] - 0.03, to[2]]], 0.55), [s * to[0], to[1], to[2]]], width: (t) => 0.03 * (1 - t) ** 0.55, stops: [tone.gold[1], tone.gold[2], 0xffffff], glow: true, segments: 7, sides: 6 });
    list.tuft('head', { root: [s * 0.14, 2.02, 0.74], dir: unit([s * 1, 0.25, -0.4]), bend: [0, -0.2, 0], face: [0, 0.3, 1], length: 0.3, width: 0.065, flat: 0.36, stops: [tone.fur[1], tone.tint[1]], rings: 6 });
    list.tube('head', { points: [[s * 0.07, 1.87, 1.26], [s * 0.28, 1.92, 1.34], [s * 0.42, 1.7, 1.14], [s * 0.56, 1.76, 0.86], [s * 0.66, 1.62, 0.6]], width: (t) => 0.017 * (1 - t * 0.8), stops: [tone.gold[1], tone.gold[2]], segments: 22, sides: 5 });
    list.tuft('head', { root: [s * 0.055, 1.8, 1.24], dir: [s * 0.05, -1, 0.05], face: [0, 0, 1], length: 0.07, width: 0.016, flat: 0.9, stops: [0xffffff, 0xffffff], rings: 4, sides: 5 });
    list.lens('head', { at: [s * 0.045, 1.9, 1.305], normal: unit([s * 0.3, 0.2, 1]), size: 0.017, depth: 0.3, color: 0x2a1410, glow: false });
    for (const [bone, x, z] of [[s > 0 ? 'pawL' : 'pawR', 0.18, 0.4], [s > 0 ? 'footL' : 'footR', 0.18, -0.46]]) {
      for (const [dx, dz, size] of [[0.1, -0.06, 0.1], [-0.02, -0.14, 0.085], [0.06, 0.08, 0.07]]) swirl(list, bone, { at: [s * (x + dx), 0.1, z + dz], normal: unit([s, 0.1, dz * 3]), size, stops: [0xffffff, tone.glow, 0xffffff], turn: s });
      for (const [dy, reach] of [[0.36, 0.3], [0.48, 0.24]]) list.tuft(bone, { root: [s * (x + 0.03), dy, z - 0.06], dir: unit([s * 0.25, 0.7, -1]), bend: [0, 0.35, 0], face: [1, 0, 0], length: reach, width: 0.05, flat: 0.5, stops: flame, rings: 6 });
    }
  }
  for (const k of [-1, 0, 1]) list.tuft('jaw', { root: [k * 0.03, 1.69, 1.16], dir: unit([k * 0.2, -1, 0]), bend: [0, 0, -0.3], face: [0, 0, 1], length: k ? 0.26 : 0.38, width: 0.042, flat: 0.5, stops: [tone.gold[2], tone.plume[2], tone.plume[3]], rings: 7 });
  const tail = [[0, 1.2, -0.62], [0, 1.1, -0.98], [0, 1.36, -1.3], [0, 1.74, -1.3]];
  list.tube('tail', { points: tail, width: (t) => 0.07 - t * 0.02, stops: [tone.tint[1], tone.tint[0], tone.gold[1]], segments: 18, sides: 8 });
  for (let k = 0; k < 9; k++) { const a = (k / 8) * TAU; const core = k === 8; list.tuft('tail', { root: [0, 1.7, -1.3], dir: unit([core ? 0 : Math.cos(a) * 0.6, 1, core ? 0 : Math.sin(a) * 0.6]), bend: [0, 0.3, 0.16], face: [0, 0, 1], length: core ? 0.72 : 0.52, width: 0.09, flat: 0.7, stops: [tone.gold[2], ...flame], rings: 8 }); }
  const pearl = [0, 2.5, 1.02];
  for (const way of [1, -1]) list.lens('head', { at: pearl, normal: [0, 0, way], size: 0.085, depth: 1, color: tone.glow });
  return { height: 2.35, spec, at: [0, 1.84, 0.7], k: 1.22 };
}

function sword(list, bone, { at, dir, size, tone }) {
  const way = unit(dir);
  const face = [0, 0, 1];
  const across = unit([way[1], -way[0], 0]);
  list.tuft(bone, { root: at, dir: way, face, length: size, width: size * 0.062, flat: 0.3, stops: [tone.gold[2], 0xffffff, tone.plume[1], tone.plume[2]], rings: 6, sides: 4, slim: 0.34, sink: 0 });
  list.tuft(bone, { root: add(at, [0, 0, 0.014]), dir: way, face, length: size * 0.84, width: size * 0.013, flat: 1.4, stops: [tone.glow, 0xffffff], glow: true, rings: 5, sides: 4, slim: 0.4, sink: 0 });
  list.tube(bone, { points: [add(at, across, -size * 0.13), at, add(at, across, size * 0.13)], width: (t) => size * 0.026 * (0.6 + Math.sin(Math.PI * t) * 0.6), stops: tone.gold, segments: 6, sides: 6 });
  list.tube(bone, { points: [at, add(at, way, -size * 0.1), add(at, way, -size * 0.2)], width: () => size * 0.019, stops: [tone.tint[0], tone.gold[1]], segments: 4, sides: 6 });
}

function tigerDivine(list, tone) {
  const spec = { chest: [1.14, 0.38, 0.3], hip: [1.06, -0.54, 0.24], waist: [1.1, 0.205], width: 0.94, arm: { x: 0.24, elbow: 0.66, reach: 0.05, r: [0.19, 0.11, 0.08] }, leg: { x: 0.21, knee: 0.65, hock: 0.37, r: [0.205, 0.104, 0.064] }, paw: [0.104, 0.1] };
  const shapes = catShapes(spec, { neck: [[0, 1.28, 0.5], [0, 1.54, 0.74], 0.23, 0.175], head: [[0, 1.64, 0.84], [0, 1.63, 0.97], 0.19, 0.176], snout: [[0, 1.57, 1.08], [0, 1.555, 1.19], 0.107, 0.09], cheek: [0.064, 1.52, 1.19, 0.06], jaw: [[0, 1.46, 0.98], [0, 1.44, 1.15], 0.084, 0.064] });
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.55, 0.55], [-0.05, 2.0], [-0.95, 1.42]], cell: 0.042, paint: ({ at: [x, y, z], normal }) => {
    const fur = mixStops(tone.fur, 0.55 + normal[1] * 0.34);
    const mark = z < 0.78 || y < 1.4 ? stripes(z, y - 0.2, x) * clamp01((normal[1] + 0.55) * 3) : wave(y * 44 + Math.abs(x) * 26, 4) * clamp01((y - 1.68) * 14);
    const ring = y < 0.72 ? wave(y * 32, 5) * clamp01((Math.abs(x) - 0.1) * 9) * 0.8 : 0;
    return blend(fur, mixStops(tone.tint, 0.15 + normal[1] * 0.2), Math.max(mark, ring) * 0.95);
  } });
  ears(list, [0.13, 1.76, 0.82], { dir: [0.5, 1, -0.2], length: 0.18, width: 0.088, stops: [tone.fur[2], tone.tint[1]], inner: [tone.tint[1], tone.pale[1]], flat: 0.4 });
  gaze(list, field, { from: [0.04, 1.665, 0.93], spread: 0.5, size: 0.056, color: tone.glow, slant: 0.44, stretch: 0.72, lid: [tone.tint[0], tone.tint[0]] });
  list.lens('head', { at: castOnto(field, [0, 1.595, 3], [0, 0, -1]).at, normal: [0, 0.3, 1], size: 0.047, stretch: 0.62, depth: 0.7, color: 0xe08a94, glow: false });
  const crown = castOnto(field, [0, 1.775, 3], [0, 0, -1]);
  list.tuft('head', { root: crown.at, dir: [0, 1, -0.1], face: [0, 0, 1], length: 0.3, width: 0.06, flat: 0.5, stops: tone.gold, rings: 6, sink: 0.05 });
  list.lens('head', { at: add(crown.at, [0, 0.03, 0.03]), normal: [0, 0.2, 1], size: 0.032, stretch: 1.3, depth: 0.7, color: tone.glow });
  for (const s of SIDES) {
    for (const [dx, lean, reach] of [[0.06, 0.55, 0.24], [0.1, 1.1, 0.2]]) list.tuft('head', { root: [s * dx, crown.at[1] - dx * 0.25, crown.at[2] - dx * 0.5], dir: unit([s * lean, 1, -0.2]), face: [0, 0, 1], length: reach, width: 0.045, flat: 0.5, stops: tone.gold, rings: 5, sink: 0.05 });
    for (const [dy, reach] of [[0.02, 0.24], [-0.06, 0.3], [-0.14, 0.26], [-0.21, 0.2]]) {
      const from = castOnto(field, [s * 0.9, 1.62 + dy, 0.84], [-s, 0, 0]);
      list.tuft('head', { root: from.at, dir: unit([s * 0.5, dy * 2 - 0.1, -1]), bend: [0, 0.05, 0], face: from.normal, length: reach, width: 0.056, flat: 0.4, stops: [tone.fur[2], tone.fur[1], tone.tint[1]], rings: 6 });
    }
    const arm = s > 0 ? 'armL' : 'armR';
    for (const [row, size] of [[0, 0.25], [1, 0.22], [2, 0.18]]) {
      const hit = castOnto(field, [s * 1.2, 1.24 - row * 0.15, 0.42 + row * 0.02], [-s, 0, 0]);
      list.lens(arm, { at: add(hit.at, [s * (0.05 - row * 0.012), 0, 0]), normal: unit([s, 0.5, 0.1]), size: size * 1.1, stretch: 0.72, depth: 0.28, color: tone.gold[1], glow: false });
      list.lens(arm, { at: add(hit.at, [s * (0.07 - row * 0.012), 0, 0]), normal: unit([s, 0.5, 0.1]), size, stretch: 0.72, depth: 0.36, color: row % 2 ? tone.tint[0] : tone.tint[1], glow: false });
    }
    const fore = s > 0 ? 'pawL' : 'pawR';
    for (const y of [0.24, 0.34, 0.44]) hoop(list, fore, { center: [s * 0.24, y, 0.41], radius: 0.112, tilt: Math.PI / 2, width: 0.02, stops: [tone.gold[1], tone.gold[2], tone.gold[1]], glow: false, segments: 18, sides: 6 });
    const hind = castOnto(field, [s * 1.2, 1.14, -0.5], [-s, 0, 0]);
    list.lens('body', { at: hind.at, normal: unit([s, 0.4, 0]), size: 0.2, stretch: 0.8, depth: 0.3, color: tone.gold[1], glow: false });
    list.lens('body', { at: add(hind.at, [s * 0.016, 0, 0]), normal: unit([s, 0.4, 0]), size: 0.16, stretch: 0.8, depth: 0.36, color: tone.tint[0], glow: false });
  }
  const plate = castOnto(field, [0, 1.2, 3], [0, 0, -1]);
  list.lens('body', { at: plate.at, normal: [0, 0.1, 1], size: 0.19, stretch: 1.1, depth: 0.3, color: tone.gold[1], glow: false });
  list.lens('body', { at: add(plate.at, [0, 0, 0.03]), normal: [0, 0.1, 1], size: 0.11, stretch: 1.1, depth: 0.5, color: tone.glow });
  for (let k = 0; k < 9; k++) {
    const a = -1.5 + (k / 8) * 3;
    const center = [0, 1.5, -0.5];
    sword(list, k < 4 ? 'wingR' : k > 4 ? 'wingL' : 'body', { at: [center[0] + Math.sin(a) * 0.62, center[1] + Math.cos(a) * 0.62, center[2] - Math.abs(a) * 0.05], dir: [Math.sin(a), Math.cos(a), -0.12], size: 0.98 - Math.abs(k - 4) * 0.06, tone });
  }
  hoop(list, 'body', { center: [0, 1.5, -0.52], radius: 0.52, width: 0.018, stops: [tone.gold[1], tone.gold[2], tone.gold[1]] });
  const tail = [[0, 1.12, -0.74], [0.03, 1, -1.08], [-0.02, 1.18, -1.42], [0.04, 1.56, -1.56], [0, 1.9, -1.4]];
  list.tube('tail', { points: tail, width: (t) => 0.06 - t * 0.008, stops: [tone.fur[1], tone.tint[0], tone.fur[2], tone.tint[0], tone.fur[2], tone.tint[0], tone.fur[2], tone.gold[1]], segments: 28, sides: 8 });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; list.tuft('tail', { root: [0, 1.88, -1.42], dir: unit([Math.cos(a) * 0.5, 1, 0.3 + Math.sin(a) * 0.5]), bend: [0, 0.3, 0], face: [0, 0, 1], length: 0.34, width: 0.06, flat: 0.7, stops: [0xffffff, tone.plume[1], tone.plume[2]], rings: 7 }); }
  claws(list, pawSpots(spec), { size: 0.1, stops: [tone.gold[0], tone.gold[2]], count: 3, spread: 0.056 });
  return { height: 2.15, spec, at: [0, 1.5, 0.7], k: 1.3, wing: [0, 1.5, -0.5], stiff: true };
}

function owlDivine(list, tone) {
  const shapes = birdShapes({ body: [[0, 1.14, 0.04], [0, 1.04, -0.3], 0.215, 0.135], chest: [[0, 1.17, 0.1], 0.205], neck: [[0, 1.28, 0.12], [0, 1.74, 0.26], 0.135, 0.075], head: [[0, 1.86, 0.3], [0, 1.855, 0.38], 0.112, 0.1], leg: { x: 0.11, top: 0.98, knee: 0.6, z: -0.02, r: [0.11, 0.046] } });
  const field = softField(shapes);
  bodyPart(list, shapes, { limits: [[-0.36, 0.36], [0.48, 2.05], [-0.55, 0.6]], cell: 0.034, paint: ({ at: [x, y, z], normal }) => {
    const plume = mixStops([tone.gold[1], tone.gold[2], 0xffffff], 0.45 + normal[1] * 0.35);
    const row = Math.sin(y * 58 + Math.cos(x * 46) * 1.1) > 0.15 ? 0.85 : 0.15;
    return blend(plume, mixStops([tone.plume[2], tone.plume[3]], 0.4 + normal[1] * 0.3), Math.max(row * clamp01(normal[2] * 1.6) * clamp01((1.5 - y) * 6), clamp01((y - 1.5) * 3) * 0.55) + clamp01((-z - 0.05) * 4) * 0.5);
  } });
  const beak = castOnto(field, [0, 1.83, 3], [0, 0, -1]).at;
  list.tuft('head', { root: add(beak, [0, 0.015, -0.02]), dir: [0, -0.1, 1], bend: [0, -0.34, 0], face: [0, 1, 0], length: 0.18, width: 0.038, flat: 0.9, stops: [tone.gold[2], tone.gold[0]], rings: 6 });
  gaze(list, field, { from: [0.02, 1.885, 0.34], spread: 0.95, size: 0.042, color: tone.glow, slant: 0.32, stretch: 0.85, lid: [tone.tint[0], tone.gold[1]] });
  const flame = [tone.gold[2], tone.plume[1], tone.plume[2], tone.plume[3]];
  for (let k = 0; k < 7; k++) {
    const f = k / 3 - 1;
    list.tuft('head', { root: [f * 0.05, 1.95, 0.27 - Math.abs(f) * 0.03], dir: unit([f * 0.7, 1, -0.6]), bend: [f * 0.1, 0.34, -0.12], face: [0, 0, 1], length: 0.56 - Math.abs(f) * 0.14, width: 0.045, flat: 0.4, stops: flame, glow: k % 2 === 1, rings: 8 });
  }
  wingBlades(list, { root: [0.17, 1.28, 0.06, 0.1, 0.16], tone: { bend: 0.3 }, face: [0.5, 0.15, 1], swing: (f) => [0.86 + f * 0.12, 1.28 - f * 1.32, -0.24 - f * 0.34], tiers: [
    { count: 11, length: 1.66, width: 0.105, stops: [tone.gold[2], tone.plume[1], tone.plume[2], tone.plume[3]] },
    { count: 11, length: 1.72, width: 0.03, stops: [tone.gold[1], tone.gold[2], 0xffffff], glow: true, shift: 0.02 },
    { count: 9, length: 1.06, width: 0.1, stops: [0xffffff, tone.gold[2], tone.gold[1]], shift: 0.028 },
    { count: 7, length: 0.58, width: 0.088, stops: [tone.plume[2], tone.plume[3]], shift: 0.045 },
  ] });
  for (let k = 0; k < 5; k++) {
    const f = k / 2 - 1;
    const root = [f * 0.06, 1.08, -0.38];
    const long = 1 - Math.abs(f) * 0.12;
    const points = [root, add(root, [f * 0.3, -0.22, -0.5], long), add(root, [f * 0.72, -0.42, -1.04], long), add(root, [f * 1, -0.16, -1.58], long), add(root, [f * 1.05, 0.3, -1.86], long)];
    list.tube('tail', { points, width: (t) => 0.034 - t * 0.014, stops: [tone.gold[1], tone.plume[2], tone.gold[2]], segments: 22, sides: 6 });
    for (let n = 2; n < 12; n++) {
      const t = n / 12;
      const at = along(points, t);
      const flow = unit(add(along(points, Math.min(1, t + 0.06)), at, -1));
      for (const s of SIDES) list.tuft('tail', { root: at, dir: unit(add([s * 0.75, 0.25, 0], flow, 0.9)), bend: [0, 0.16, 0], face: [0, 1, 0.1], length: 0.2 + 0.16 * Math.sin(Math.PI * t), width: 0.046, flat: 0.28, stops: flame, rings: 5, sides: 5 });
    }
    const end = points[4];
    for (let n = 0; n < 6; n++) { const a = (n / 6) * TAU; list.tuft('tail', { root: end, dir: unit([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5 - 0.2]), bend: [0, 0.3, 0.1], face: [0, 0, 1], length: 0.3, width: 0.05, flat: 0.6, stops: flame, glow: n % 2 === 0, rings: 6 }); }
  }
  const sun = [0, 1.72, -0.22];
  hoop(list, 'body', { center: sun, radius: 0.6, width: 0.026, stops: [tone.gold[1], tone.gold[2], tone.gold[1]] });
  hoop(list, 'body', { center: sun, radius: 0.5, width: 0.012, stops: [tone.glow, 0xffffff, tone.glow] });
  for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; const wavy = k % 2; list.tuft('body', { root: [Math.sin(a) * 0.64, sun[1] + Math.cos(a) * 0.64, sun[2]], dir: [Math.sin(a + (wavy ? 0.3 : 0)), Math.cos(a + (wavy ? 0.3 : 0)), 0], bend: [Math.cos(a) * 0.12, -Math.sin(a) * 0.12, 0], face: [0, 0, 1], length: wavy ? 0.16 : 0.3, width: 0.045, flat: 0.4, stops: [tone.gold[1], tone.gold[2], 0xffffff], glow: true, rings: 5, sides: 5, sink: 0 }); }
  talons(list, { x: 0.11, z: -0.02, knee: 0.62, size: 0.115, width: 0.027, stops: [tone.gold[0], tone.gold[1], tone.gold[2]] });
  return { height: 2.4, bird: true, at: [0, 1.72, 0.25], k: 1.3, joints: { body: [0, 1.1, 0], neck: [0, 1.26, 0.1], tail: [0, 1.08, -0.34], leg: [0.09, 0.98, -0.02], foot: [0.11, 0.6, 0.04], wing: [0.16, 1.28, 0.04] } };
}

export const MYTHS = {
  fox: { overlord: foxOverlord, divine: foxDivine },
  corgi: { overlord: dogOverlord, divine: dogDivine },
  tiger: { overlord: tigerOverlord, divine: tigerDivine },
  owl: { overlord: owlOverlord, divine: owlDivine },
};
