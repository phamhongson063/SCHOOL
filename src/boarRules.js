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
export const BOAR_FIELD = { x: 112, z: -36, radius: 15.75, board: 13.5, width: 6 };
export const BOAR_ENTRANCE = { corner: 1, x: 100.6 };
export const BOAR_DESK = { x: 97.6, z: -21, reach: 2 };
export const BOARDS = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];

const POSTS = [
  [0, 9],
  [2, 10.2],
  [-2, 10.2],
  [0, 6.9],
  [3.3, 11.4],
  [-3.3, 11.4],
  [1, 11.7],
  [-1, 11.7],
  [2.7, 8.7],
  [-2.7, 8.7],
];
const REST_RING = 12.3;
const REST_SPREAD = 0.24;
const CORE = 2.4;
const DETOUR = 3.8;
const FRONT = { from: 2, cos: Math.cos((28 * Math.PI) / 180) };
const CENTER_PATH = 5;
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
  const gap = Math.hypot(dx, dz);
  if (gap < FRONT.from || gap > BOAR_FIELD.radius || behindBoard(x, z)) return null;
  const board = BOARDS.findIndex((side) => (dx * side.x + dz * side.z) / gap >= FRONT.cos);
  return board < 0 ? null : board;
}

export function aroundBoar(from, to, boar = BOAR_FIELD) {
  const { x: cx, z: cz } = boar;
  if (Math.hypot(cx - BOAR_FIELD.x, cz - BOAR_FIELD.z) > CENTER_PATH) return to;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len2 = dx * dx + dz * dz;
  if (len2 < 0.01) return to;
  const t = clamp(((cx - from.x) * dx + (cz - from.z) * dz) / len2, 0, 1);
  if (t <= 0 || t >= 1) return to;
  let ox = from.x + dx * t - cx;
  let oz = from.z + dz * t - cz;
  let gap = Math.hypot(ox, oz);
  if (gap >= CORE) return to;
  if (gap < 0.05) {
    const len = Math.sqrt(len2);
    ox = -dz / len;
    oz = dx / len;
    gap = 1;
  }
  return { x: cx + (ox / gap) * DETOUR, z: cz + (oz / gap) * DETOUR };
}

const acrossBoard = (board, { x, z }) => BOARDS[board].x * (z - BOAR_FIELD.z) - BOARDS[board].z * (x - BOAR_FIELD.x);

function laneTo(origin, board, spots) {
  const middle = spots.reduce((sum, spot) => sum + acrossBoard(board, spot), 0) / spots.length;
  const end = boardPoint(board, clamp(middle, -AIM_SPREAD, AIM_SPREAD), BOAR_FIELD.board);
  const length = Math.hypot(end.x - origin.x, end.z - origin.z);
  return { board, length, from: { x: origin.x, z: origin.z }, dir: { x: (end.x - origin.x) / length, z: (end.z - origin.z) / length } };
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

export function counterLane(places, right, origin = BOAR_FIELD) {
  const crowds = BOARDS.map((_, board) => places.filter((place) => place.board === board).map((place) => place.at));
  const target = pickWeighted(crowds.map((spots, board) => ({ board, weight: board === right ? 0 : spots.length })));
  return target ? laneTo(origin, target.board, crowds[target.board]) : null;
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
export const huntShareLeft = (day, now) => clamp((huntEnd(day) - now) / BOAR.minutes, 0, 1);
export const huntStayMinutes = (now) => huntEnd(dayOf(now)) - Math.max(now, huntGatherAt(dayOf(now)));

export const ROUND_MINUTES = (BOAR.thinkSeconds + BOAR.throwSeconds + BOAR.windupSeconds + BOAR_FIELD.board / BOAR.speed + BOAR.shakeSeconds) / 60;

export function dodgeOdds({ energy, skill }) {
  const { base, tired, skill: gain, range } = BOAR.dodge;
  return clamp(base - (energy < ENERGY.low ? tired : 0) + (skill - 0.5) * gain, ...range);
}

export const nextMight = (might, won) => clamp(might * (won ? BOAR.might.up : BOAR.might.down), ...BOAR.might.range);
export const headHp = (might) => BOAR.hpPerHead * might;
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

const RISK_HITS = 1;

export function huntWorth({ pot, heads, need, diligence, caution, share }) {
  const money = (BOAR.hope * Math.min(pot, huntPurse(true)) + (1 - BOAR.hope) * Math.min(pot, huntPurse(false))) / (heads + 1);
  const intellect = (BOAR.intellectCap / 2) * MIND.intellectValue * diligence;
  const risk = BOAR.hitEnergy * RISK_HITS * MIND.energyCoin * (0.5 + caution);
  return (need * money + intellect + BOAR.joy * BOAR.minutes) * share - need * BOAR.fee - risk;
}
