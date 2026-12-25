import { ARENA } from './config.js';
import { shuffle } from './random.js';

const seatsOf = (people) => people + (people % 2);

export const roundCount = (people) => Math.max(0, Math.min(ARENA.matches, seatsOf(people) - 1));

const pairKey = (a, b) => [a, b].map(String).sort().join('|');

function pairUp(order, met, repeats) {
  if (!order.length) return [];
  const [first, ...rest] = order;
  for (const rival of rest) {
    const again = met.has(pairKey(first, rival)) ? 1 : 0;
    if (again > repeats) continue;
    const others = pairUp(rest.filter((id) => id !== rival), met, repeats - again);
    if (others) return [[first, rival], ...others];
  }
  return null;
}

export function pairRound({ entrants, rounds }) {
  const wins = new Map(entrants.map((id) => [id, 0]));
  const leads = new Map(entrants.map((id) => [id, 0]));
  const met = new Set();
  for (const { a, b, winner } of rounds.flat()) {
    met.add(pairKey(a, b));
    if (!a || !b) continue;
    leads.set(a, leads.get(a) + 1);
    if (winner) wins.set(winner, wins.get(winner) + 1);
  }
  const order = shuffle([...entrants]).sort((a, b) => wins.get(b) - wins.get(a));
  if (order.length % 2) order.push(null);
  let pairs = null;
  for (let repeats = 0; !pairs; repeats++) pairs = pairUp(order, met, repeats);
  return pairs.map(([a, b]) => (b !== null && leads.get(b) < leads.get(a) ? [b, a] : [a, b]));
}
