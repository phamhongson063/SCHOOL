import { BOAR } from './config.js';
import { clamp } from './math.js';
import { between } from './random.js';
import { pickWeighted } from './lifeRules.js';
import { BOARDS, BOAR_FIELD, boardPoint, huntStart } from './boarRules.js';
import { dayOf } from './clock.js';

const RING = [8, 12.2];
const DARE_RING = [6.2, 7.2];
const WEARY = { keep: 0.6, cut: 0.85 };
const CALL_MINUTES = 0.25;
const ROAM = 0.8;
const NEIGHBOR_GAP = [1.4, 2.6];
const ARC = { wide: 1, step: 0.6, radius: 7.5 };

export const calledToPlaces = (now) => now >= huntStart(dayOf(now)) - CALL_MINUTES;

export const eagerness = (now) => clamp(1 - (huntStart(dayOf(now)) - now) / BOAR.gather, 0, 1);

export function pastimeOptions({ soon, tired, company, weary }) {
  const spry = tired ? 0.25 : 1;
  const options = [
    { kind: 'watch', weight: tired ? 2 : 1 },
    { kind: 'stroll', weight: 1.3 * spry },
    { kind: 'chat', weight: company ? 2.6 : 0 },
    { kind: 'inspect', weight: 0.7 * spry },
    { kind: 'warm', weight: (0.5 + soon) * spry },
    { kind: 'dare', weight: (0.4 + soon * 0.6) * spry },
    { kind: 'cheer', weight: (0.3 + soon * 1.2) * spry },
  ];
  return options.map((option) => ({ ...option, weight: option.weight * (1 - WEARY.cut * (weary[option.kind] ?? 0)) }));
}

export function pickPastime(mood) {
  const { kind } = pickWeighted(pastimeOptions(mood));
  for (const name of Object.keys(mood.weary)) mood.weary[name] *= WEARY.keep;
  mood.weary[kind] = 1;
  return kind;
}

const angleOf = ({ x, z }) => Math.atan2(z - BOAR_FIELD.z, x - BOAR_FIELD.x);

const onRing = (angle, radius) => ({ x: BOAR_FIELD.x + Math.cos(angle) * radius, z: BOAR_FIELD.z + Math.sin(angle) * radius });

export function wayAround(from, to) {
  const turn = angleOf(to) - angleOf(from);
  const arc = Math.atan2(Math.sin(turn), Math.cos(turn));
  if (Math.abs(arc) <= ARC.wide) return to;
  const radius = Math.hypot(from.x - BOAR_FIELD.x, from.z - BOAR_FIELD.z);
  return onRing(angleOf(from) + Math.sign(arc) * ARC.step, clamp(radius, ARC.radius, RING[1]));
}

function insideRing({ x, z }) {
  const radius = Math.hypot(x - BOAR_FIELD.x, z - BOAR_FIELD.z);
  return onRing(angleOf({ x, z }), clamp(radius, ...RING));
}

export function strollSpot(from, friend = null) {
  if (!friend) return onRing(angleOf(from) + between(-ROAM, ROAM), between(...RING));
  const angle = Math.random() * Math.PI * 2;
  const gap = between(...NEIGHBOR_GAP);
  return insideRing({ x: friend.x + Math.cos(angle) * gap, z: friend.z + Math.sin(angle) * gap });
}

export const dareSpot = (from) => onRing(angleOf(from), between(...DARE_RING));

export function inspectSpot(from) {
  const gapTo = (board) => Math.hypot(from.x - boardPoint(board, 0, BOAR_FIELD.board).x, from.z - boardPoint(board, 0, BOAR_FIELD.board).z);
  const near = BOARDS.map((_, board) => board).sort((a, b) => gapTo(a) - gapTo(b));
  const board = near[Math.random() < 0.6 ? 0 : 1];
  const across = between(-2.2, 2.2);
  return { to: boardPoint(board, across, between(9.6, 11)), face: boardPoint(board, across * 0.5, BOAR_FIELD.board) };
}

export const chatCenter = (from, partner) => {
  const gap = Math.hypot(from.x - partner.x, from.z - partner.z) || 1;
  const reach = Math.min(0.7, gap / 2);
  return insideRing({ x: partner.x + ((from.x - partner.x) / gap) * reach, z: partner.z + ((from.z - partner.z) / gap) * reach });
};
