import { RITE } from './petAltar.js';
import { ALTAR } from './petHousePlan.js';

const WALK = { speed: 1.7, near: 0.14, patience: 9 };

export function createPetRite({ company, altar }) {
  let rite = null;
  let now = 0;

  const finish = () => {
    company.station(rite.id, null);
    rite = null;
  };

  return {
    get owner() {
      return rite?.id ?? null;
    },
    start(id, { color, evolve }) {
      const body = company.bodyOf(id);
      if (rite || !body) return false;
      const { at, stand } = altar.spot;
      rite = { id, color, evolve, from: now, lit: null, done: false };
      company.station(id, { x: at.x, z: at.z, speed: WALK.speed, face: stand, rise: [...ALTAR.tiers].reverse(), ground: true });
      return true;
    },
    update(t) {
      now = t;
      if (!rite) return;
      const body = company.bodyOf(rite.id);
      if (!body) {
        if (!rite.done) rite.evolve();
        finish();
        return;
      }
      const { at } = altar.spot;
      if (rite.lit === null) {
        if (Math.hypot(body.x - at.x, body.z - at.z) > WALK.near && t - rite.from < WALK.patience) return;
        rite.lit = t;
        altar.flare(rite.color);
        return;
      }
      if (!rite.done && t - rite.lit >= RITE.charge) {
        rite.done = true;
        if (!rite.evolve()) {
          finish();
          return;
        }
      }
      if (t - rite.lit >= RITE.end) finish();
    },
  };
}
