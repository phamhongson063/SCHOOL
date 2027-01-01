import { hashText, makeRandom } from './random.js';

const MOST = 9;
const FEWEST = 7;
const TURN_MINUTES = 4;
const WISHES = { day: { play: 0.58, nap: 0.24, eat: 0.18 }, night: { play: 0.15, nap: 0.75, eat: 0.1 } };
const RESIDENTS = [
  { key: 'house:1', species: 'fox', coat: 'honey', form: 'cub' },
  { key: 'house:2', species: 'corgi', coat: 'ember', form: 'cub' },
  { key: 'house:3', species: 'owl', coat: 'snow', form: 'cub' },
  { key: 'house:4', species: 'fox', coat: 'snow', form: 'grown' },
  { key: 'house:5', species: 'corgi', coat: 'ash', form: 'cub' },
  { key: 'house:6', species: 'owl', coat: 'ember', form: 'cub' },
  { key: 'house:7', species: 'corgi', coat: 'honey', form: 'grown' },
];

export function lodgersOf(owners, petsOf) {
  const boarders = owners
    .flatMap((owner) => petsOf(owner).filter((pet) => !pet.lead || pet.inCare || pet.restLeft > 0).map((pet) => ({ key: `${owner}:${pet.no}`, owner, name: pet.name, species: pet.species, coat: pet.coat, form: pet.form, hungry: pet.hungry, weary: pet.restLeft > 0 || pet.health < 0.5, tended: pet.inCare && !pet.careWait, pod: pet.pod, health: pet.health, no: pet.no, waiting: pet.inCare && pet.careWait > 0 })))
    .sort((a, b) => b.tended - a.tended || b.waiting - a.waiting)
    .slice(0, MOST);
  return [...boarders, ...RESIDENTS.slice(0, Math.max(0, FEWEST - boarders.length))];
}

function wishes(pet, minutes, night) {
  if (pet.weary) return ['nap', 'eat', 'play'];
  if (pet.hungry) return ['eat', 'nap', 'play'];
  const shift = hashText(pet.key) % TURN_MINUTES;
  const roll = makeRandom(hashText(`lodger:${pet.key}:${Math.floor((minutes + shift) / TURN_MINUTES)}`));
  return Object.entries(WISHES[night ? 'night' : 'day'])
    .map(([zone, weight]) => ({ zone, rank: roll() ** (1 / weight) }))
    .sort((a, b) => b.rank - a.rank)
    .map(({ zone }) => zone);
}

export function settleLodgers(lodgers, spots, { minutes, night, held = new Map() }) {
  const taken = new Set();
  const chosen = new Map();
  const resting = lodgers.filter((pet) => !pet.tended);
  const wanted = resting.map((pet) => ({ pet, zones: wishes(pet, minutes, night) }));
  const claim = (pet, id) => {
    taken.add(id);
    chosen.set(pet.key, id);
  };
  for (const pet of lodgers) if (pet.tended) claim(pet, `heal:${pet.pod}`);
  for (const { pet, zones } of wanted) {
    const id = held.get(pet.key);
    if (id?.startsWith(`${zones[0]}:`) && !taken.has(id)) claim(pet, id);
  }
  for (const { pet, zones } of wanted) {
    if (chosen.has(pet.key)) continue;
    for (const zone of zones) {
      const free = spots[zone].map((_, i) => `${zone}:${i}`).filter((id) => !taken.has(id));
      if (!free.length) continue;
      claim(pet, free[hashText(`${pet.key}:${zone}`) % free.length]);
      break;
    }
  }
  return chosen;
}
