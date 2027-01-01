const SIDE_ROOM = 0.06;
const PUSH = 5;
const CLOSE_ENOUGH = 0.7;

const gapTo = (body, x, z) => Math.hypot(x - body.x, z - body.z);

export const blockedBy = (bodies, x, z, radius) => bodies.find((body) => gapTo(body, x, z) < radius + body.radius) ?? null;

function slide(from, heading, body, reach, step) {
  const gap = gapTo(body, from.x, from.z) || 1e-3;
  const away = gap > 1e-3 ? { x: (from.x - body.x) / gap, z: (from.z - body.z) / gap } : { x: -heading.z, z: heading.x };
  const turn = -away.z * heading.x + away.x * heading.z >= 0 ? 1 : -1;
  const out = Math.max(0, Math.min(reach + SIDE_ROOM - gap, step.push));
  return [turn, -turn].map((way) => ({ x: from.x + away.x * out - away.z * way * step.along, z: from.z + away.z * out + away.x * way * step.along }));
}

export function stepToward(at, goal, { speed, dt, bodies, radius, free }) {
  const dx = goal.x - at.x;
  const dz = goal.z - at.z;
  const gap = Math.hypot(dx, dz);
  const along = Math.min(gap, speed * dt);
  const heading = gap > 1e-4 ? { x: dx / gap, z: dz / gap } : { x: 0, z: 1 };
  const next = { x: at.x + heading.x * along, z: at.z + heading.z * along };
  const body = blockedBy(bodies, next.x, next.z, radius);
  if (!body) return { ...next, arrived: gap <= along + 1e-6, moved: along };
  const reach = radius + body.radius;
  if (gap < CLOSE_ENOUGH && gapTo(body, goal.x, goal.z) < reach && !blockedBy(bodies, at.x, at.z, radius)) return { x: at.x, z: at.z, arrived: true, moved: 0 };
  const inPlace = free(at.x, at.z);
  const ways = slide(at, heading, body, reach, { push: PUSH * dt, along: speed * dt });
  const way = ways.find(({ x, z }) => (free(x, z) || !inPlace) && !bodies.some((other) => other !== body && gapTo(other, x, z) < radius + other.radius && gapTo(other, x, z) < gapTo(other, at.x, at.z)));
  if (!way) return { x: at.x, z: at.z, arrived: false, moved: 0 };
  return { ...way, arrived: false, moved: Math.hypot(way.x - at.x, way.z - at.z) };
}
