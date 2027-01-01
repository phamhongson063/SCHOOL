import { ISLAND, fighterSpot, stageOf } from './arenaIsland.js';
import { onStage } from './arenaReplay.js';
import { SIDES } from './arena.js';
import { PLAYER } from './inventory.js';
import { pets } from './petHome.js';
import { hasPetModel } from './petModel.js';
import { skillsOf } from './petSkills.js';
import { hashText } from './random.js';

const OWNER = { aside: 1.75, back: 1.5 };
const PET = { aside: 1.15, ahead: 0.1 };
const PERSON = { height: 1.5 };
const FX_SIZE = { plain: 1.5, grand: 1.15 };
const GRAND_FX = new Set(['nova', 'rays', 'quake', 'thunder', 'moon', 'claws']);
const CLOSE_MOVES = { strike: 'lunge', mirage: 'lunge', claws: 'rush' };
const GRAND_IMPACT = 0.58;
const HURT_COLOR = 0xff4a3a;
const IDLE = { owner: ['beckon', 'fist', 'clap'], alone: ['fist', 'jog', 'hop'], seconds: 3.2 };
const MOODS = {
  owner: { strike: ['cheer', 1.7], hurt: ['scare', 1.1] },
  alone: { strike: ['throw', 0.6], hurt: ['slump', 0.9] },
};

const ready = (id) => {
  const pet = pets.view(id);
  return !!pet && !(pet.restLeft > 0) && !pet.inCare && hasPetModel(pet.species);
};

export function createArenaPets({ company, fx }) {
  const casts = new WeakMap();
  const fighters = new Map();
  const moods = new Map();
  const queue = [];
  let clock = 0;

  function castOf(match) {
    if (!casts.has(match)) casts.set(match, Object.fromEntries(SIDES.map((side) => [side, ready(match[side])])));
    return casts.get(match);
  }

  function backOf(stage, match) {
    if (match.a === PLAYER) return -1;
    if (match.b === PLAYER) return 1;
    return stage.z < ISLAND.z ? -1 : 1;
  }

  function spotOf(size, index, match, side, { aside, along }) {
    const stage = stageOf(size, index);
    const x = stage.x + (side === 'a' ? -1 : 1) * aside;
    const z = stage.z + backOf(stage, match) * along;
    return { x, y: stage.y, z, facing: Math.atan2(stage.x - x, stage.z - z) };
  }

  function standOf(size, index, match, side) {
    return castOf(match)[side] ? spotOf(size, index, match, side, { aside: OWNER.aside, along: OWNER.back }) : fighterSpot(size, index, side);
  }

  const petSpot = (size, index, match, side) => spotOf(size, index, match, side, { aside: PET.aside, along: -PET.ahead });
  const bodyOf = (id) => (fighters.get(id)?.pet ? company().bodyOf(id) : null);

  function middleOf(id) {
    const body = bodyOf(id);
    if (body) return { x: body.x, y: body.y + body.height * 0.5, z: body.z, floor: body.floor };
    const { stand } = fighters.get(id);
    return { x: stand.x, y: stand.y + PERSON.height * 0.6, z: stand.z, floor: stand.y };
  }

  function feel(id, kind) {
    const fighter = fighters.get(id);
    if (!fighter) return;
    const [pose, seconds] = MOODS[fighter.pet ? 'owner' : 'alone'][kind];
    moods.set(id, { pose, until: clock + seconds });
  }

  function toward(from, to) {
    const gap = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    return { x: (to.x - from.x) / gap, z: (to.z - from.z) / gap, gap };
  }

  function sync(event, now) {
    const standing = new Set();
    const round = event?.phase === 'running' ? event.rounds[event.round] ?? [] : [];
    round.forEach((match, index) => {
      if (!onStage(match, now)) return;
      for (const side of SIDES) {
        const id = match[side];
        const pet = castOf(match)[side];
        standing.add(id);
        if (fighters.get(id)?.match !== match) {
          fighters.set(id, { match, pet, stand: standOf(round.length, index, match, side) });
          if (pet) company().enterFrom(id, petSpot(round.length, index, match, side));
        }
        if (!pet) continue;
        const spot = petSpot(round.length, index, match, side);
        company().station(id, { ...spot, face: stageOf(round.length, index), rise: [[Infinity, spot.y]] });
      }
    });
    for (const [id, { pet }] of fighters) {
      if (standing.has(id)) continue;
      fighters.delete(id);
      moods.delete(id);
      if (pet) company().station(id, null);
    }
  }

  return {
    standOf,
    frontOf(id) {
      const body = bodyOf(id);
      return body && { x: body.x, y: body.floor, z: body.z };
    },
    skillOf(id, seed, heavy) {
      const pet = fighters.get(id)?.pet ? pets.view(id) : null;
      if (!pet) return null;
      const skills = skillsOf(pet).filter((skill) => skill.fx !== 'aegis');
      if (heavy) return skills.reduce((best, skill) => (skill.power > best.power ? skill : best));
      return skills[hashText(seed) % skills.length];
    },
    strike(id, rival, skill, heavy) {
      feel(id, 'strike');
      if (!bodyOf(id) || !fighters.has(rival)) return null;
      const from = middleOf(id);
      const to = middleOf(rival);
      const way = toward(from, to);
      const { impact } = fx().play(skill.fx, () => (fighters.has(id) ? middleOf(id) : from), () => (fighters.has(rival) ? middleOf(rival) : to), skill.color, (GRAND_FX.has(skill.fx) ? FX_SIZE.grand : FX_SIZE.plain) * (heavy ? 1.2 : 1));
      company().act(id, CLOSE_MOVES[skill.fx] ?? (impact > GRAND_IMPACT ? 'leap' : 'cast'), way, Math.max(0.4, way.gap - 0.9));
      return impact;
    },
    suffer(id, rival, delay, heavy) {
      queue.push({
        at: clock + delay,
        run() {
          if (!fighters.has(id)) return;
          feel(id, 'hurt');
          if (!bodyOf(id)) return;
          const from = middleOf(id);
          fx().struck(from, HURT_COLOR, heavy ? 1.5 : 1);
          if (fighters.has(rival)) company().act(id, 'hurt', toward(from, middleOf(rival)), heavy ? 2 : 1);
        },
      });
    },
    poseOf(id) {
      const fighter = fighters.get(id);
      if (!fighter) return null;
      const mood = moods.get(id);
      if (mood && clock < mood.until) return mood.pose;
      const poses = IDLE[fighter.pet ? 'owner' : 'alone'];
      return poses[(Math.floor(clock / IDLE.seconds) + hashText(id)) % poses.length];
    },
    update(event, now, t) {
      clock = t;
      sync(event, now);
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].at <= clock) queue.splice(i, 1)[0].run();
    },
  };
}
