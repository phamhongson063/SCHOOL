import { dayOf } from './clock.js';
import { inBoarField, huntGatherAt, huntStart, huntTime } from './boarRules.js';
import { fireworksWindow } from './fireworksSchedule.js';

const boarGathering = (now) => now >= huntGatherAt(dayOf(now)) && now < huntStart(dayOf(now));
const fireworksGathering = (now) => now >= (fireworksWindow(now)?.gather ?? Infinity);

export function createPetVenues({ onIsland, atFireworks, fireworksDone, boarDone }) {
  return (position, now) =>
    onIsland(position) ||
    (fireworksGathering(now) && !fireworksDone(now) && atFireworks(position)) ||
    ((boarGathering(now) || huntTime(now)) && !boarDone(now) && inBoarField(position.x, position.z));
}
