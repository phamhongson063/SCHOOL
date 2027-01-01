const PUSH_SPEED = 4.6;
const MOVING = 0.2;
const AHEAD = 0.35;
const SAME_FLOOR = 1;
const STEP_HEIGHT = 0.6;

export const PERSON_RADIUS = 0.3;
export const petRadius = (height) => 0.06 + height * 0.36;

function wayOut(pet, body, gap) {
  const away = gap > 1e-3 ? { x: (pet.x - body.x) / gap, z: (pet.z - body.z) / gap } : { x: 1, z: 0 };
  const speed = Math.hypot(body.vx ?? 0, body.vz ?? 0);
  if (speed < MOVING) return [away];
  const ahead = { x: body.vx / speed, z: body.vz / speed };
  if (away.x * ahead.x + away.z * ahead.z < AHEAD) return [away];
  const side = { x: ahead.z, z: -ahead.x };
  const sign = away.x * side.x + away.z * side.z >= 0 ? 1 : -1;
  return [
    { x: side.x * sign, z: side.z * sign },
    { x: -side.x * sign, z: -side.z * sign },
    away,
  ];
}

export function yieldAside(pet, bodies, { radius, floorAt, dt, altitude = 0 }) {
  let moved = 0;
  for (const body of bodies) {
    if (body.owner === pet || Math.abs(body.y - pet.y - altitude) > SAME_FLOOR) continue;
    const gap = Math.hypot(pet.x - body.x, pet.z - body.z);
    const overlap = radius + body.radius - gap;
    if (overlap <= 0) continue;
    const step = Math.min(overlap, PUSH_SPEED * dt);
    for (const way of wayOut(pet, body, gap)) {
      const x = pet.x + way.x * step;
      const z = pet.z + way.z * step;
      const floor = floorAt(x, z);
      if (floor === null || Math.abs(floor - pet.y) > STEP_HEIGHT) continue;
      pet.x = x;
      pet.z = z;
      moved += step;
      break;
    }
  }
  return moved;
}
