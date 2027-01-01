import { PartList, add, rayOut, unit } from './petShapes.js';
import { makeRandom } from './random.js';

const FLAMES = {
  ember: { root: 0x4a120e, stops: [0x5a1610, 0xc8341a, 0xff8a2a, 0xffd866], spark: [0xff5a1e, 0xffe07a], dark: 0x2c1512 },
  honey: { root: 0x5a3410, stops: [0x6a3e12, 0xd08a1c, 0xffc23c, 0xfff0a8], spark: [0xffae2a, 0xfff2b0], dark: 0x33210f },
  ash: { root: 0x241a3c, stops: [0x2a1f48, 0x6238b0, 0xa66bff, 0xe6c8ff], spark: [0x8a4cff, 0xe9d2ff], dark: 0x17122a },
  snow: { root: 0x1c3a5c, stops: [0x2a5a8a, 0x4aa8e0, 0xa4e8ff, 0xffffff], spark: [0x58c8ff, 0xeafaff], dark: 0x1a2c40 },
};
const AURAS = {
  ember: { plume: [0xe8763a, 0xffc79a, 0xfff2e0, 0x9ff5e6], glow: 0x8ff5e4, ribbon: [0xd8fff6, 0x7fe8d8] },
  honey: { plume: [0xf0b850, 0xffe2a0, 0xfffbe8, 0xffe26a], glow: 0xffe680, ribbon: [0xfffbe0, 0xffdc70] },
  ash: { plume: [0x9095a6, 0xc4c2e0, 0xf0ecff, 0xbb94ff], glow: 0xc4a2ff, ribbon: [0xf2eaff, 0xb48cff] },
  snow: { plume: [0xf4f4f8, 0xffffff, 0xe4f6ff, 0x86dcff], glow: 0x8fe2ff, ribbon: [0xf0fbff, 0x86d4ff] },
};

export const FORMS = {
  cub: { size: 1, shape: {} },
  grown: { size: 1.24, shape: { Spine: [0.95, 0.96, 1.08], Tail: [1.14, 1.2, 1.14], LeftEar: [1.06, 1.12, 1], RightEar: [1.06, 1.12, 1], LeftEye: [0.92, 0.92, 1], RightEye: [0.92, 0.92, 1], legs: [1.06, 1.1, 1.06] } },
  fierce: { size: 1.62, shape: { Spine: [1.02, 0.93, 1.14], Tail: [1.2, 1.24, 1.2], LeftEar: [1, 1.08, 1], RightEar: [1, 1.08, 1], LeftEye: [0.86, 0.74, 1], RightEye: [0.86, 0.74, 1], legs: [1.34, 1.14, 1.34] } },
  spirit: { size: 1.46, shape: { Spine: [0.9, 0.93, 1.08], Tail: [1.05, 1.2, 1.05], LeftEar: [1.02, 1.42, 1], RightEar: [1.02, 1.42, 1], LeftEye: [0.94, 0.9, 1], RightEye: [0.94, 0.9, 1], legs: [0.92, 1.22, 0.92] } },
};

const FLUFF = { ember: [0xd8702e, 0xffe9cc], honey: [0xe8b458, 0xfff3d2], ash: [0x80858f, 0xe2e4ee], snow: [0xe8e4de, 0xffffff] };

export const FORM_FUR = {
  fierce: { ember: [0xb83e1a, 0x3e110c], honey: [0xc9841c, 0x4e2a08], ash: [0x4c4e68, 0x181826], snow: [0xcfe2f0, 0x4e7094] },
  spirit: { ember: [0xffb78c, 0xb4685c], honey: [0xffe3a2, 0xbf975a], ash: [0xc6c2e6, 0x6a6696], snow: [0xffffff, 0xa4bcd6] },
};

const LOOKS = {
  fox: { mane: 1.1, plumes: 9, plume: { length: 2.9, width: 0.5, spread: 1.3 }, bareTail: true, fangs: 0.55, spikes: true, claws: true },
  corgi: { mane: 1.05, plumes: 5, plume: { length: 2.3, width: 0.5, spread: 1 }, bareTail: true, fangs: 0.6, spikes: true, claws: true },
  tiger: { mane: 1.25, plumes: 5, plume: { length: 3, width: 0.36, spread: 1.1 }, fangs: 1, spikes: true, claws: true },
  owl: { mane: 0.8, plumes: 7, plume: { length: 2.7, width: 0.38, spread: 1.05 }, fangs: 0, spikes: false, claws: false },
};

const LEGS = { LeftLegF: [1, 1], RightLegF: [-1, 1], LeftLegB: [1, -1], RightLegB: [-1, -1] };

const around = (angle, open) => [Math.sin(angle) * Math.sin(open), Math.cos(angle) * Math.sin(open), Math.cos(open)];

function fierceParts(list, body, look, { stops, spark, dark, root }) {
  const rand = makeRandom(77);
  const { center, surface, bones, tailTip, feet } = body;
  const rows = [
    { open: 1.02, count: 15, length: 0.72, width: 0.33, back: 0.9 },
    { open: 1.3, count: 17, length: 0.95, width: 0.39, back: 1.05 },
    { open: 1.62, count: 15, length: 1.02, width: 0.4, back: 1.25 },
  ];
  rows.forEach(({ open, count, length, width, back }, row) => {
    for (let k = 0; k < count; k++) {
      const angle = ((k + (row % 2) * 0.5) / count) * Math.PI * 2;
      const top = (1 + Math.cos(angle)) / 2;
      if (row === 0 && top > 0.72) continue;
      const dir = around(angle, open);
      const { at, normal } = surface(dir);
      const size = look.mane * (0.72 + top * 0.5) * (0.88 + rand() * 0.26);
      const flow = unit([normal[0] * 0.75 + (rand() - 0.5) * 0.15, normal[1] * 0.75 + 0.12, normal[2] * 0.4 - back * 0.62]);
      list.tuft('Spine', { root: at, dir: flow, bend: [0, 0.2 + top * 0.18, -0.1], face: normal, length: length * size, width: width * size, stops });
      if (row > 0 && k % 2 === 0) list.tuft('Spine', { root: add(at, normal, 0.05), dir: unit(add(flow, [0, 0.18, 0])), bend: [0, 0.34, -0.06], face: normal, length: length * size * 0.72, width: width * size * 0.42, stops: spark, glow: true });
    }
  });
  if (look.spikes) {
    for (let k = 0; k < 6; k++) {
      const { at, normal } = surface(unit([0, Math.cos(0.35 + k * 0.24), -Math.sin(0.35 + k * 0.24)]));
      const size = 0.78 - Math.abs(k - 1.5) * 0.09;
      list.tuft('Spine', { root: at, dir: unit([0, normal[1] + 0.5, normal[2] - 0.35]), bend: [0, 0.05, -0.28], face: [1, 0, 0], length: size, width: 0.2, flat: 0.55, stops });
    }
  }
  for (const side of [-1, 1]) {
    const eye = bones[side > 0 ? 'LeftEye' : 'RightEye'];
    list.tuft('Spine', { root: [eye[0] - side * 0.3, eye[1] + 0.16, eye[2] + 0.24], dir: unit([side, 0.5, -0.12]), bend: [side * 0.04, 0.16, -0.16], face: [0, 0.3, 1], length: 0.8, width: 0.12, flat: 0.7, stops: [dark, dark, root], sink: 0 });
    for (const [drop, size] of [[0.06, 0.62], [-0.18, 0.5]]) {
      const { at, normal } = surface(unit([side * 0.9, -0.12 + drop, 0.62]));
      list.tuft('Spine', { root: at, dir: unit([side * 0.8, 0.12 + drop, -0.35]), bend: [0, 0.14, -0.3], face: normal, length: size, width: 0.16, stops });
    }
    if (look.fangs) list.tuft('Mouth', { root: [bones.Mouth[0] + side * 0.21, bones.Mouth[1] - 0.16, bones.Mouth[2] + 0.34], dir: [side * 0.08, -1, 0.14], bend: [0, 0, -0.14], face: [0, 0, 1], length: 0.42 * look.fangs, width: 0.07, flat: 0.9, stops: [0xfff8e6, 0xffffff], sink: 0.1, rings: 5 });
  }
  if (look.claws) {
    for (const name of Object.keys(LEGS)) {
      const foot = feet[name];
      for (const k of [-1, 0, 1]) list.tuft(name, { root: [foot[0] + k * 0.13, 0.12, foot[2]], dir: [k * 0.12, -0.12, 1], bend: [0, -0.16, 0], face: [0, 1, 0], length: 0.26, width: 0.06, flat: 0.9, stops: [0xe8dcc4, 0xfffaf0], rings: 4, sides: 6 });
      list.tuft(name, { root: [foot[0], 0.34, foot[2] - 0.34], dir: [0, 0.55, -1], bend: [0, 0.35, 0], face: [1, 0, 0], length: 0.5, width: 0.13, stops: spark, glow: true });
    }
  }
  for (let k = 0; k < 10; k++) {
    const angle = (k / 9) * Math.PI * 2;
    const core = k === 0;
    const dir = unit(add(tailTip.dir, core ? [0, 0, 0] : [Math.cos(angle) * 0.5, Math.sin(angle) * 0.3, 0]));
    list.tuft('Tail', { root: add(tailTip.at, tailTip.dir, core ? -0.3 : -0.5 - (k % 3) * 0.16), dir, bend: [0, 0.3, 0.1], face: [1, 0, 0], length: core ? 1.4 : 1, width: core ? 0.38 : 0.3, stops: k % 2 ? spark : stops, glow: k % 2 === 1 });
  }
}

function grownParts(list, { surface }, fluff) {
  for (const [row, open, count] of [[0, 1.0, 5], [1, 1.28, 6]]) {
    for (let k = 0; k < count; k++) {
      const angle = Math.PI + (k - (count - 1) / 2) * 0.27;
      const { at, normal } = surface(around(angle, open));
      list.tuft('Spine', { root: at, dir: unit([normal[0] * 0.5, -0.55, normal[2] * 0.7 + 0.2]), bend: [0, -0.12, -0.12], face: normal, length: 0.5 - row * 0.05, width: 0.2, flat: 0.4, stops: [fluff[1], fluff[1]] });
    }
  }
  for (const k of [-1, 0, 1]) {
    const { at, normal } = surface(unit([k * 0.1, 0.92, 0.36]));
    list.tuft('Spine', { root: at, dir: unit([k * 0.35, 0.9, 0.25]), bend: [k * 0.1, 0, -0.32], face: [0, 0, 1], length: 0.52 - Math.abs(k) * 0.12, width: 0.13, stops: fluff });
    if (k) {
      const cheek = surface(unit([k * 0.94, -0.16, 0.42]));
      for (const lift of [0, 0.2]) list.tuft('Spine', { root: cheek.at, dir: unit([k * 0.8, -0.1 + lift, -0.3]), bend: [0, 0.06, -0.15], face: cheek.normal, length: 0.42, width: 0.14, stops: fluff });
    }
  }
}

function spiritParts(list, body, look, { plume, glow, ribbon }) {
  const { surface, bones, feet } = body;
  const { length, width, spread } = look.plume;
  const middle = (look.plumes - 1) / 2;
  const base = add(bones.Tail, [0, 0.05, 0.1]);
  for (let k = 0; k < look.plumes; k++) {
    const fan = middle ? (k - middle) / middle : 0;
    const angle = fan * spread;
    const reach = length * (1 - Math.abs(fan) * 0.16);
    const dir = unit([Math.sin(angle) * 1.1, Math.cos(angle) * 0.72 + 0.12, -0.85]);
    const bend = [Math.sin(angle) * 0.2, 0.26, 0.24];
    list.tuft('Tail', { root: base, dir, bend, face: [0, 0.4, 1], length: reach, width, flat: 0.5, stops: plume, rings: 14, sides: 9, sink: 0.02, slim: 0.62 });
    const tip = add(add(base, dir, reach), bend, reach);
    list.tuft('Tail', { root: add(tip, unit(add(dir, bend, 2)), -0.42), dir: unit(add(dir, bend, 2)), bend: [0, 0.2, 0.1], face: [0, 0.4, 1], length: 0.74, width: width * 0.4, flat: 0.7, stops: [glow, 0xffffff], glow: true });
  }
  for (const [open, count, size] of [[1.16, 13, 0.85], [1.45, 13, 1.1]]) {
    for (let k = 0; k < count; k++) {
      const turn = ((k + (open > 1.3 ? 0.5 : 0)) / count) * Math.PI * 2;
      const low = (1 - Math.cos(turn)) / 2;
      const { at, normal } = surface(around(turn, open));
      list.tuft('Spine', { root: at, dir: unit([normal[0] * 0.45, normal[1] * 0.45 - low * 0.1, -0.75]), bend: [normal[0] * 0.14, 0.16 + normal[1] * 0.12, -0.1], face: normal, length: size * (0.8 + low * 0.35), width: 0.26, flat: 0.32, stops: [plume[1], plume[2], plume[2], glow], slim: 0.7 });
    }
  }
  const brow = surface(unit([0, 0.62, 0.78]));
  list.lens('Spine', { at: brow.at, normal: brow.normal, size: 0.13, stretch: 1.9, depth: 0.6, color: glow });
  for (const side of [-1, 1]) {
    list.tuft('Spine', { root: add(brow.at, [side * 0.16, -0.05, 0]), dir: unit([side, 0.75, -0.1]), bend: [0, 0.3, -0.25], face: brow.normal, length: 0.42, width: 0.055, flat: 0.5, stops: [glow, 0xffffff], glow: true, sink: 0 });
    for (let k = 0; k < 9; k++) {
      const turn = k * 0.72;
      const reach = 0.07 + k * 0.045;
      const spot = surface(unit([side, 0.16 + Math.sin(turn) * reach, -0.2 + Math.cos(turn) * reach]));
      list.lens('Spine', { at: spot.at, normal: spot.normal, size: 0.05 + k * 0.0075, depth: 0.3, color: glow });
    }
    const cheek = surface(unit([side * 0.92, -0.2, 0.55]));
    for (const lift of [0, 0.16]) list.tuft('Spine', { root: cheek.at, dir: unit([side * 0.7, 0.1 + lift, -0.5]), bend: [side * 0.05, 0.28 + lift, -0.1], face: cheek.normal, length: 0.72 - lift, width: 0.12, flat: 0.4, stops: [plume[1], plume[2], glow] });
    const ear = bones[side > 0 ? 'LeftEar' : 'RightEar'];
    list.tuft('Spine', { root: add(ear, [side * 0.16, 0.1, -0.1]), dir: unit([side * 0.55, 0.7, -0.6]), bend: [side * 0.12, 0.1, -0.3], face: [0, 0, 1], length: 0.9, width: 0.11, flat: 0.5, stops: [plume[1], plume[2], glow] });
  }
  for (const name of Object.keys(LEGS)) {
    const foot = feet[name];
    if (!foot) continue;
    for (const side of [-1, 1]) list.tuft(name, { root: [foot[0] + side * 0.2, 0.32, foot[2] - 0.3], dir: unit([side * 0.4, 0.5, -0.9]), bend: [0, 0.4, 0], face: [1, 0, 0], length: 0.5, width: 0.09, stops: [glow, 0xffffff], glow: true });
  }
  const arc = [
    [2.5, 1.9, -3], [2.3, 1.1, -2.1], [1.9, 0.95, -1.1], [1.75, 1.5, -0.1], [1.95, 2.6, -0.1], [1.45, 3.75, -0.7], [0, 4.35, -1.1],
  ];
  list.ribbon('Spine', { points: [...arc, ...arc.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])], width: 0.24, stops: ribbon, center: body.center });
}

export function formParts(form, species, coat, { triangles, bones, feet, tailTip }) {
  if (form === 'cub') return [];
  const list = new PartList();
  const center = [0, bones.Spine[1] + 0.7, 0];
  const body = { center, bones, feet, tailTip, surface: (dir) => rayOut(triangles, center, dir) };
  if (form === 'grown') grownParts(list, body, FLUFF[coat]);
  else if (form === 'fierce') fierceParts(list, body, LOOKS[species], FLAMES[coat]);
  else spiritParts(list, body, LOOKS[species], AURAS[coat]);
  return list.parts;
}

export const hidesTail = (form, species) => form === 'spirit' && LOOKS[species].bareTail === true;

export const formScale = (form, bone) => {
  const { shape } = FORMS[form];
  return shape[bone] ?? (bone in LEGS ? shape.legs : null) ?? null;
};

export function bodyFacts(vertices, faces, bones) {
  const triangles = faces.filter((face) => face.every((i) => vertices[i].bone === 'Spine')).map((face) => face.map((i) => vertices[i].at));
  const feet = {};
  for (const name of Object.keys(LEGS)) {
    const own = vertices.filter((vertex) => vertex.bone === name);
    if (!own.length) continue;
    const low = own.filter((vertex) => vertex.at[1] < Math.min(...own.map((item) => item.at[1])) + 0.25);
    feet[name] = [low.reduce((sum, vertex) => sum + vertex.at[0], 0) / low.length, 0, Math.max(...low.map((vertex) => vertex.at[2]))];
  }
  const tail = vertices.filter((vertex) => vertex.bone === 'Tail').map((vertex) => vertex.at);
  const reach = (at) => Math.hypot(...add(at, bones.Tail, -1));
  const tip = tail.reduce((best, at) => (reach(at) > reach(best) ? at : best), add(bones.Tail, [0, 0, -0.1]));
  return { triangles, bones, feet, tailTip: { at: tip, dir: unit(add(tip, bones.Tail, -1)) } };
}
