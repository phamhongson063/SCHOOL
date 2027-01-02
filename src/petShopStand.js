import { SHOP_STAND } from './petHousePlan.js';
import { pawPrint } from './petHouseShell.js';
import { shapes } from './toon.js';

const OAK = 0xa9784c;
const OAK_DARK = 0x6a4429;
const CREAM = 0xfaf1dc;
const BODY = 0xf3ddbd;
const SAGE = 0x86b583;
const BLUSH = 0xe59a84;
const RED = 0xc9382e;
const GOLD = 0xf0b93c;
const SKY = 0x9fd4ec;
const MINT = 0xa9e4d4;
const TOP = 0.88;

function counter(b) {
  const { hx, hz } = SHOP_STAND;
  b.add(shapes.rounded(hx * 2 - 0.16, TOP - 0.08, hz * 2 - 0.1, 0.08), BODY, { p: [0, TOP / 2, 0] });
  b.add(shapes.rounded(hx * 2 - 0.06, 0.1, hz * 2, 0.04), OAK_DARK, { p: [0, 0.06, 0] });
  b.add(shapes.rounded(hx * 2 + 0.08, 0.09, hz * 2 + 0.12, 0.04), OAK, { p: [0, TOP - 0.045, 0] });
  for (const side of [-1, 1]) b.add(shapes.rounded(hx - 0.56, 0.48, 0.05, 0.02), SAGE, { p: [side * (hx / 2 + 0.16), 0.44, -hz + 0.04] });
  b.add(shapes.rounded(0.62, 0.02, hz * 2 + 0.15, 0.008), BLUSH, { p: [0, TOP + 0.008, 0] });
  b.add(shapes.rounded(0.62, 0.6, 0.02, 0.008), BLUSH, { p: [0, TOP - 0.29, -hz - 0.07] });
  b.add(shapes.rounded(0.62, 0.05, 0.026, 0.01), CREAM, { p: [0, TOP - 0.53, -hz - 0.072] });
  b.group([0, TOP - 0.28, -hz - 0.09], [0, Math.PI, 0], () => pawPrint(b, CREAM, { depth: 0.05, fine: false }), 0.34);
}

function lanterns(b, glow) {
  for (const side of [-1, 1]) {
    const x = side * (SHOP_STAND.hx - 0.14);
    b.add(shapes.cylinder(0.1, 0.12, 0.05, 18), OAK_DARK, { p: [x, TOP + 0.025, 0.14] });
    glow.add(shapes.lathe([[0.03, 0.15], [0.1, 0.12], [0.135, 0], [0.1, -0.12], [0.03, -0.15]], 18), 0xffe0a0, { p: [x, TOP + 0.2, 0.14] });
    for (const y of [0.15, -0.15]) b.add(shapes.cylinder(0.055, 0.055, 0.03, 14), OAK_DARK, { p: [x, TOP + 0.2 + y, 0.14] });
  }
}

function scrolls(b) {
  b.add(shapes.rounded(0.56, 0.05, 0.4, 0.02), OAK_DARK, { p: [0, 0.025, 0] });
  for (const [x, y, z, turn] of [[-0.15, 0.1, 0, 0.06], [0, 0.1, 0.02, -0.05], [0.15, 0.1, -0.01, 0.04], [-0.07, 0.2, 0, -0.04], [0.08, 0.2, 0.01, 0.07]]) {
    b.group([x, y, z], [Math.PI / 2, 0, turn], () => {
      b.add(shapes.cylinder(0.06, 0.06, 0.3, 14), 0xf7e6bd, {});
      b.add(shapes.cylinder(0.064, 0.064, 0.05, 14), RED, {});
      for (const end of [-1, 1]) b.add(shapes.cylinder(0.022, 0.022, 0.05, 8), OAK_DARK, { p: [0, end * 0.17, 0] });
    });
  }
}

function chimes(b, glow) {
  for (const side of [-1, 1]) b.limb([side * 0.26, 0, 0], [side * 0.22, 0.62, 0], 0.016, OAK_DARK, { capsule: false, seg: 8 });
  b.limb([-0.27, 0.61, 0], [0.27, 0.61, 0], 0.018, OAK, { seg: 8 });
  for (const [x, drop, hex] of [[-0.12, 0.14, SKY], [0.11, 0.19, 0xf3b9cb]]) {
    b.limb([x, 0.6, 0], [x, 0.6 - drop, 0], 0.006, OAK_DARK, { capsule: false, seg: 5 });
    glow.add(shapes.cap(0.085, Math.PI * 0.62, 16, 9), hex, { p: [x, 0.53 - drop, 0] });
    b.add(shapes.rounded(0.05, 0.15, 0.008, 0.003), CREAM, { p: [x, 0.36 - drop, 0], r: [0, 0.3, 0] });
  }
}

function envelopes(b) {
  for (const [x, lean, turn] of [[-0.1, -0.24, 0.2], [0.02, -0.2, 0], [0.13, -0.24, -0.22]]) {
    b.group([x, 0.17, 0], [lean, turn, 0], () => {
      b.add(shapes.rounded(0.2, 0.32, 0.018, 0.008), RED, {});
      b.add(shapes.cylinder(0.055, 0.055, 0.012, 18), GOLD, { p: [0, 0, -0.012], r: [Math.PI / 2, 0, 0] });
      b.add(shapes.rounded(0.2, 0.014, 0.022, 0.004), GOLD, { p: [0, 0.1, 0] });
    });
  }
  b.add(shapes.rounded(0.44, 0.06, 0.16, 0.02), OAK_DARK, { p: [0.015, 0.03, 0.02] });
}

function washStones(b) {
  b.add(shapes.lathe([[0, 0], [0.14, 0], [0.2, 0.06], [0.21, 0.1], [0.18, 0.1], [0.13, 0.05], [0, 0.04]], 20), 0xe9e2d2, {});
  for (const [x, y, z, r] of [[-0.07, 0.11, 0.02, 0.07], [0.07, 0.11, 0.04, 0.065], [0, 0.11, -0.07, 0.065], [0.01, 0.19, 0.01, 0.06]]) b.add(shapes.sphere(r, 12, 8), MINT, { p: [x, y, z], s: [1.1, 0.72, 0.95] });
}

export function buildPetShop(b, glow) {
  const { x, z } = SHOP_STAND;
  b.group([x, 0, z], [0, 0, 0], () => {
    counter(b);
  });
  const both = (p, r, fn) => b.group(p, r, () => glow.group(p, r, fn));
  both([x, 0, z], [0, 0, 0], () => lanterns(b, glow));
  b.group([x + 0.66, TOP, z - 0.05], [0, 0, 0], () => scrolls(b), 0.85);
  b.group([x + 0.28, TOP, z - 0.04], [0, 0, 0], () => envelopes(b), 0.8);
  const hang = (fn) => b.group([x - 0.34, TOP, z + 0.06], [0, 0, 0], () => glow.group([x - 0.34, TOP, z + 0.06], [0, 0, 0], fn, 0.74), 0.74);
  hang(() => chimes(b, glow));
  b.group([x - 0.72, TOP, z - 0.07], [0, 0, 0], () => washStones(b), 0.88);
}
