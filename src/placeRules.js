export const EATERY_WAIT_COST = 8;

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function centroid(points) {
  if (!points.length) return null;
  const sum = points.reduce((acc, point) => ({ x: acc.x + point.x, z: acc.z + point.z }), { x: 0, z: 0 });
  return { x: sum.x / points.length, z: sum.z / points.length };
}

export function nearestPoint(points, anchor) {
  let best = null;
  let bestGap = Infinity;
  for (const point of points) {
    const d = gap(point, anchor);
    if (d < bestGap) {
      best = point;
      bestGap = d;
    }
  }
  return best;
}

export function homeExit(exits, workAnchor, fallback = 0) {
  if (!workAnchor) return exits[fallback] ?? exits[0];
  return nearestPoint(exits, workAnchor);
}

export function pickEatery(eateries, from) {
  let best = null;
  let bestCost = Infinity;
  for (const eatery of eateries) {
    const cost = gap(eatery.at, from) + eatery.waiting * EATERY_WAIT_COST;
    if (cost < bestCost) {
      best = eatery;
      bestCost = cost;
    }
  }
  return best;
}
