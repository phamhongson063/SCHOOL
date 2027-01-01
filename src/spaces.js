import { WORLD } from './config.js';
import { ARRIVAL, GATE, PORTAL, inCave } from './spiritPlaces.js';
import { ZONES, zoneAt } from './trainPlaces.js';

const SPIRIT = { id: 'spirit', gate: GATE, arrival: ARRIVAL, exitStand: PORTAL.stand };
const TRAINING = ZONES.map((zone) => ({ id: `train:${zone.no}`, gate: zone.gate, arrival: zone.arrival, exitStand: zone.exit.stand }));

export function spaceOf(point) {
  if (inCave(point)) return SPIRIT;
  const zone = zoneAt(point);
  return zone ? TRAINING[zone.no] : null;
}

const SPACE_LIFT = 5;
export const stranded = (x, height) => (x < WORLD.x0 || x > WORLD.x1) && height < SPACE_LIFT;

export const surfacePoint = (position) => spaceOf(position)?.gate.stand ?? position;
