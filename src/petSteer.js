import { PERSON_RADIUS, apart } from './petYield.js';

const ROOM = 0.08;
const LOOK = { least: 0.9, seconds: 0.6 };
const TOGETHER = 0.6;
const PROBE = 0.6;
const TRIES = 4;
const CROSSING = 0.4;

const spin = ({ x, z }, angle) => ({ x: x * Math.cos(angle) - z * Math.sin(angle), z: x * Math.sin(angle) + z * Math.cos(angle) });

function blockerOn(at, heading, span, bodies, radius) {
  let found = null;
  for (const body of bodies) {
    const dx = body.x - at.x;
    const dz = body.z - at.z;
    const along = dx * heading.x + dz * heading.z;
    const reach = radius + body.radius + ROOM;
    if (along <= 0 || along - reach > span || Math.abs(dx * heading.z - dz * heading.x) >= reach - 1e-3) continue;
    if (!found || along < found.along) found = { dx, dz, along, reach, vx: body.vx ?? 0, vz: body.vz ?? 0 };
  }
  return found;
}

function around({ dx, dz, reach }, side) {
  const gap = Math.hypot(dx, dz) || 1e-3;
  const toward = { x: dx / gap, z: dz / gap };
  return spin(toward, side * (gap <= reach ? Math.PI / 2 + Math.min(0.6, (reach - gap) * 3) : Math.asin(reach / gap) + 0.02));
}

function routeBy(side, first, at, span, bodies, radius) {
  let heading = around(first, side);
  for (let i = 0; i < TRIES; i++) {
    const next = blockerOn(at, heading, span, bodies, radius);
    if (!next) return heading;
    heading = around(next, side);
  }
  return null;
}

export function obstaclesFor(pet, owner, bodies, { altitude, leading }) {
  return bodies.filter((body) => body.owner !== pet && !apart(pet, body, altitude) && (leading || Math.hypot(body.x - owner.x, body.z - owner.z) > PERSON_RADIUS / 2));
}

export function steerPast(at, heading, { gap, speed, bodies, radius, side, free }) {
  const span = Math.min(gap, Math.max(LOOK.least, speed * LOOK.seconds));
  const still = bodies.filter((body) => (body.vx ?? 0) * heading.x + (body.vz ?? 0) * heading.z < speed * TOGETHER);
  const first = blockerOn(at, heading, span, still, radius);
  if (!first) return { heading, side: 0 };
  const drag = (way) => way.side * (first.vz * heading.x - first.vx * heading.z);
  const worth = (way) => way.heading.x * heading.x + way.heading.z * heading.z - Math.max(0, drag(way));
  const open = (way) => way && free(at.x + way.x * PROBE, at.z + way.z * PROBE);
  const ways = [1, -1].map((way) => ({ side: way, heading: routeBy(way, first, at, span, still, radius) })).filter((way) => open(way.heading));
  if (!ways.length) return null;
  return ways.find((way) => way.side === side && drag(way) < CROSSING) ?? ways.sort((a, b) => worth(b) - worth(a))[0];
}
