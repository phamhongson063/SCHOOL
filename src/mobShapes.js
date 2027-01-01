import { PartList, mixStops } from './petShapes.js';
import { bodyPart } from './softBody.js';

const LOOKS = {
  dragon: { skin: [0x0f4a4c, 0x1f8580, 0x6fd0bd], belly: [0xd9c79a, 0xf6ecc8], horn: [0xd9cda6, 0xfff6da], crest: [0xb8401c, 0xf08a2c, 0xffc860], glow: 0xffe27a },
  bear: { skin: [0x2e211c, 0x5a3d2e, 0x93694c], belly: [0xa98562, 0xdcbd94], horn: [0x6b7074, 0xc2c8c6], crest: [0x3c6a34, 0x5f9040, 0x8fc060], glow: 0xffa030 },
};
export const MOB_HEIGHT = 0.86;

const both = (make) => [make(1), make(-1)];

const shapes = () => [
  { bone: 'body', a: [0, 0.4, -0.05], b: [0, 0.46, 0.05], r: [0.33, 0.34], squash: [1.06, 0.94, 1], melt: 0.1 },
  { bone: 'body', a: [0, 0.26, -0.24], b: [0, 0.34, -0.5], r: [0.16, 0.05], melt: 0.12 },
  ...both((s) => ({ bone: 'body', a: [s * 0.17, 0.12, 0.06], b: [s * 0.18, 0.08, 0.17], r: [0.12, 0.1], squash: [1, 0.8, 1], melt: 0.06 })),
  ...both((s) => ({ bone: 'body', a: [s * 0.32, 0.36, 0.12], b: [s * 0.4, 0.26, 0.24], r: [0.09, 0.08], melt: 0.06 })),
];

export function mobParts(kind) {
  const look = LOOKS[kind];
  const list = new PartList();
  bodyPart(list, shapes(), {
    limits: [[-0.6, 0.6], [-0.06, 0.95], [-0.7, 0.6]],
    cell: 0.05,
    paint({ at: [x, y, z], normal }) {
      const pale = Math.min(1, Math.max(0, (normal[2] - 0.35) * 2.2)) * Math.min(1, Math.max(0, (0.44 - y) * 7)) * (Math.abs(x) < 0.24 ? 1 : 0);
      const skin = mixStops(look.skin, 0.45 + normal[1] * 0.35);
      return skin.map((value, i) => value + (mixStops(look.belly, 0.6)[i] - value) * pale);
    },
  });
  for (const side of [-1, 1]) {
    list.tuft('body', { root: [side * 0.16, 0.72, 0.06], dir: [side * 0.45, 1, -0.15], bend: [-side * 0.12, 0.05, -0.1], face: [0, 0, 1], length: 0.26, width: 0.055, flat: 0.95, stops: look.horn, rings: 5 });
    list.lens('body', { at: [side * 0.13, 0.52, 0.345], normal: [side * 0.3, 0.1, 1], along: [side * 0.5, 1, 0], size: 0.075, stretch: 1.15, depth: 0.4, color: look.glow });
    list.tuft('body', { root: [side * 0.07, 0.37, 0.37], dir: [side * 0.1, -1, 0.2], face: [0, 0, 1], length: 0.09, width: 0.022, flat: 0.9, stops: [0xf6ecd4, 0xffffff], rings: 4 });
    for (const k of [-1, 0, 1]) list.tuft('body', { root: [side * 0.4 + k * 0.035, 0.25, 0.28], dir: [side * 0.15 + k * 0.2, -0.35, 1], face: [0, 1, 0], length: 0.11, width: 0.022, flat: 0.9, stops: look.horn, rings: 4 });
  }
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    list.tuft('body', { root: [0, 0.76 - k * 0.36, -0.08 - k * 0.3], dir: [0, 1 - k * 0.5, -0.5 - k * 0.5], bend: [0, 0, -0.08], face: [1, 0, 0], length: 0.24 - k * 0.07, width: 0.075, flat: 0.4, stops: look.crest, rings: 5 });
  }
  return list.parts;
}
