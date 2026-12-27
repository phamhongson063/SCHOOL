import { BOAR, ENERGY, MIND } from './config.js';
import { DAY_MINUTES, dayOf } from './clock.js';
import { clamp } from './math.js';
import { shuffle } from './random.js';
import { DECKS, unitOf } from './studyDecks.js';
import { absorption } from './absorption.js';
import { fluency } from './fluency.js';
import { certify } from './certify.js';
import { pickWeighted } from './lifeRules.js';

export const BOAR_NAME = 'Vua Heo Rừng';
export const BOAR_PLACE = 'Bãi heo rừng';
export const BOAR_FIELD = { x: 112, z: -36, radius: 15.75, board: 13.5, width: 6, ring: 4.6 };
export const BOAR_ENTRANCE = { corner: 1, x: 100.6 };
export const BOAR_DESK = { x: 97.6, z: -21, reach: 2 };
export const BOARDS = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];

export const ANSWER_ZONE = { from: 5.5, to: 12.5, half: 3.5 };
const ZONE_INSET = 0.5;

const POSTS = [
  [0, 9],
  [2, 10.2],
  [-2, 10.2],
  [0, 6.9],
  [2.9, 11.4],
  [-2.9, 11.4],
  [1, 11.7],
  [-1, 11.7],
  [2.7, 8.7],
  [-2.7, 8.7],
  [0, 10.5],
  [1.5, 7.9],
  [-1.5, 7.9],
  [2.9, 7.2],
  [-2.9, 7.2],
  [1.4, 6.3],
  [-1.4, 6.3],
];
const REST_RING = 12.3;
const REST_SPREAD = 0.24;
const RING_KEEP = BOAR_FIELD.ring + 1.15;
const RING_STEP = 0.35;
const RING_STRIP = 0.4;
const AIM_SPREAD = 2;
const LANE_CLEAR = 0.8;

export const boardPoint = (board, across, ahead) => {
  const side = BOARDS[board];
  return { x: BOAR_FIELD.x + side.x * ahead - side.z * across, z: BOAR_FIELD.z + side.z * ahead + side.x * across };
};

export const postAt = (board, index) => boardPoint(board, ...POSTS[index % POSTS.length]);

export function restSpot(index) {
  const corner = Math.PI / 4 + (index % 4) * (Math.PI / 2);
  const row = Math.floor(index / 4);
  const lean = row ? (row % 2 ? 1 : -1) * Math.ceil(row / 2) * REST_SPREAD : 0;
  return { x: BOAR_FIELD.x + Math.cos(corner + lean) * REST_RING, z: BOAR_FIELD.z + Math.sin(corner + lean) * REST_RING };
}

export const inBoarField = (x, z) => Math.hypot(x - BOAR_FIELD.x, z - BOAR_FIELD.z) <= BOAR_FIELD.radius;

export function behindBoard(x, z) {
  const dx = x - BOAR_FIELD.x;
  const dz = z - BOAR_FIELD.z;
  return BOARDS.some((side) => dx * side.x + dz * side.z > BOAR_FIELD.board);
}

export function boardOf(x, z) {
  const dx = x - BOAR_FIELD.x;
  const dz = z - BOAR_FIELD.z;
  const board = BOARDS.findIndex((side) => {
    const ahead = dx * side.x + dz * side.z;
    return ahead >= ANSWER_ZONE.from && ahead <= ANSWER_ZONE.to && Math.abs(side.x * dz - side.z * dx) <= ANSWER_ZONE.half;
  });
  return board < 0 ? null : board;
}

export function zoneSpot({ x, z }) {
  const board = boardOf(x, z);
  if (board === null) return null;
  const side = BOARDS[board];
  const dx = x - BOAR_FIELD.x;
  const dz = z - BOAR_FIELD.z;
  const { from, to, half } = ANSWER_ZONE;
  const reach = half - ZONE_INSET;
  return boardPoint(board, clamp(side.x * dz - side.z * dx, -reach, reach), clamp(dx * side.x + dz * side.z, from + ZONE_INSET, to - ZONE_INSET));
}

export const inBoarRing = (x, z) => Math.hypot(x - BOAR_FIELD.x, z - BOAR_FIELD.z) < BOAR_FIELD.ring;

export const canHitBoar = (round) => round?.stage === 'throw';

export function boarRingBoxes() {
  const { x, z, ring } = BOAR_FIELD;
  const count = Math.ceil((ring * 2) / RING_STRIP);
  const depth = (ring * 2) / count;
  return Array.from({ length: count }, (_, i) => {
    const middle = -ring + (i + 0.5) * depth;
    const half = Math.sqrt(ring * ring - middle * middle);
    return { minX: x - half, maxX: x + half, minZ: z + middle - depth / 2, maxZ: z + middle + depth / 2 };
  });
}

export function aroundRing(from, to) {
  const fx = from.x - BOAR_FIELD.x;
  const fz = from.z - BOAR_FIELD.z;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len2 = dx * dx + dz * dz;
  if (len2 < 0.01) return to;
  const t = -(fx * dx + fz * dz) / len2;
  if (t <= 0 || t >= 1 || Math.hypot(fx + dx * t, fz + dz * t) >= RING_KEEP) return to;
  const own = Math.atan2(fz, fx);
  const turn = Math.atan2(to.z - BOAR_FIELD.z, to.x - BOAR_FIELD.x) - own;
  const side = Math.sin(turn) < 0 ? -1 : 1;
  const step = Math.max(RING_STEP, Math.acos(Math.min(1, RING_KEEP / Math.hypot(fx, fz))));
  const angle = own + side * step;
  return { x: BOAR_FIELD.x + Math.cos(angle) * RING_KEEP, z: BOAR_FIELD.z + Math.sin(angle) * RING_KEEP };
}

const acrossBoard = (board, { x, z }) => BOARDS[board].x * (z - BOAR_FIELD.z) - BOARDS[board].z * (x - BOAR_FIELD.x);

function nearestTo(origins, at) {
  let best = 0;
  origins.forEach((origin, i) => {
    if (Math.hypot(origin.x - at.x, origin.z - at.z) < Math.hypot(origins[best].x - at.x, origins[best].z - at.z)) best = i;
  });
  return best;
}

function laneTo(origins, board, spots) {
  const middle = spots.reduce((sum, spot) => sum + acrossBoard(board, spot), 0) / spots.length;
  const end = boardPoint(board, clamp(middle, -AIM_SPREAD, AIM_SPREAD), BOAR_FIELD.board);
  const boar = nearestTo(origins, end);
  const origin = origins[boar];
  const length = Math.hypot(end.x - origin.x, end.z - origin.z);
  return { board, boar, length, from: { x: origin.x, z: origin.z }, dir: { x: (end.x - origin.x) / length, z: (end.z - origin.z) / length } };
}

export function laneSpot({ from, dir }, at) {
  const dx = at.x - from.x;
  const dz = at.z - from.z;
  return { ahead: dx * dir.x + dz * dir.z, across: dx * dir.z - dz * dir.x };
}

export function inLane(lane, at) {
  const { ahead, across } = laneSpot(lane, at);
  return ahead > 0 && ahead < lane.length && Math.abs(across) < BOAR.laneHalf;
}

export function leaveLane(lane, at) {
  const { across } = laneSpot(lane, at);
  const move = (across >= 0 ? 1 : -1) * (BOAR.laneHalf + LANE_CLEAR) - across;
  return { x: at.x + lane.dir.z * move, z: at.z - lane.dir.x * move };
}

export function counterLane(places, right, origins = [BOAR_FIELD]) {
  const crowds = BOARDS.map((_, board) => places.filter((place) => place.board === board).map((place) => place.at));
  const target = pickWeighted(crowds.map((spots, board) => ({ board, weight: board === right ? 0 : spots.length })));
  return target ? laneTo(origins, target.board, crowds[target.board]) : null;
}

export const huntStart = (day) => day * DAY_MINUTES + BOAR.start;
export const huntEnd = (day) => huntStart(day) + BOAR.minutes;
export const huntGatherAt = (day) => huntStart(day) - BOAR.gather;
export const huntWaitFrom = (day) => huntGatherAt(day) - BOAR.earlyWait;

export function huntSignOpen(now) {
  const day = dayOf(now);
  return now >= day * DAY_MINUTES + BOAR.signOpen && now < huntStart(day) + BOAR.lateJoin;
}

export const huntTime = (now) => now >= huntStart(dayOf(now)) && now < huntEnd(dayOf(now));
const usualEnd = (day) => huntStart(day) + BOAR.usualMinutes;
export const huntShareLeft = (day, now) => clamp((usualEnd(day) - now) / BOAR.usualMinutes, 0, 1);
export const huntStayMinutes = (now) => usualEnd(dayOf(now)) - Math.max(now, huntGatherAt(dayOf(now)));

export const ROUND_MINUTES = (BOAR.thinkSeconds + BOAR.throwSeconds + BOAR.windupSeconds + BOAR_FIELD.board / BOAR.speed + BOAR.shakeSeconds) / 60;

export function dodgeOdds({ energy, skill }) {
  const { base, tired, skill: gain, range } = BOAR.dodge;
  return clamp(base - (energy < ENERGY.low ? tired : 0) + (skill - 0.5) * gain, ...range);
}

export const nextStrength = (strength, won) => strength * (won ? BOAR.strength.won : BOAR.strength.lost);
export const huntIntellect = (hits) => Math.min(BOAR.intellectCap, Math.floor(hits / BOAR.intellectPer));
export const huntPurse = (won) => (won ? BOAR.purse : Math.floor(BOAR.purse * BOAR.consolation));

export function huntShares(rows, pot) {
  const total = rows.reduce((sum, row) => sum + row.hits, 0);
  return rows.map((row) => ({ ...row, prize: total > 0 ? Math.floor((pot * row.hits) / total) : 0, intellect: huntIntellect(row.hits) }));
}

const huntDeck = () => BOAR.decks.find((id) => DECKS[id]?.cards.length >= BOARDS.length) ?? null;

export function pickWord(ids, last = null) {
  const deck = huntDeck();
  if (!deck) return null;
  const knowers = new Map();
  for (const id of ids) for (const key of certify.certified(id, deck)) if (unitOf(key)) knowers.set(key, (knowers.get(key) ?? 0) + 1);
  if (knowers.size < BOAR.wordPool) for (const card of DECKS[deck].cards) if (!knowers.has(card.key)) knowers.set(card.key, 1);
  knowers.delete(last);
  return pickWeighted([...knowers].map(([key, weight]) => ({ key, weight })))?.key ?? null;
}

export function boardsFor(key, rand = Math.random) {
  const card = unitOf(key);
  const near = new Set([card.meaning, ...(card.siblingMeanings ?? [])]);
  const { cards } = DECKS[card.deck];
  const wrong = [];
  for (let i = 0; i < cards.length * 4 && wrong.length < BOARDS.length - 1; i++) {
    const other = cards[Math.floor(rand() * cards.length)];
    if (near.has(other.meaning) || other.word === card.word) continue;
    near.add(other.meaning);
    wrong.push(other.meaning);
  }
  const texts = shuffle([card.meaning, ...wrong], rand);
  return { texts, right: texts.indexOf(card.meaning) };
}

export function guessBoard(id, key, right, day) {
  const answer = absorption.respond(id, key, BOAR.answerSeconds, day);
  fluency.recall(id, key, day, answer.correct);
  const board = answer.correct ? right : (right + 1 + Math.floor(Math.random() * (BOARDS.length - 1))) % BOARDS.length;
  return { board, seconds: answer.seconds };
}

const RISK_ENERGY = 4;

export function huntWorth({ pot, heads, need, diligence, caution, share }) {
  const money = (BOAR.hope * Math.min(pot, huntPurse(true)) + (1 - BOAR.hope) * Math.min(pot, huntPurse(false))) / (heads + 1);
  const intellect = (BOAR.intellectCap / 2) * MIND.intellectValue * diligence;
  const risk = RISK_ENERGY * MIND.energyCoin * (0.5 + caution);
  return (need * money + intellect + BOAR.joy * BOAR.usualMinutes) * share - need * BOAR.fee - risk;
}
