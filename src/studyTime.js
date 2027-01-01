import { createStore, readSaved } from './persist.js';
import { worldKey } from './saveKeys.js';

const KEY = worldKey('studyTime');

function load() {
  const rooms = {};
  const saved = readSaved(KEY);
  if (!saved || typeof saved.rooms !== 'object' || !saved.rooms) return { rooms };
  for (const [room, people] of Object.entries(saved.rooms)) {
    if (!people || typeof people !== 'object') continue;
    const kept = Object.fromEntries(Object.entries(people).filter(([, minutes]) => Number.isFinite(minutes) && minutes > 0));
    if (Object.keys(kept).length) rooms[room] = kept;
  }
  return { rooms };
}

const state = load();
const store = createStore(KEY, () => state);
const listeners = [];

export const studyTime = {
  add(id, room, minutes) {
    if (typeof id !== 'string' || typeof room !== 'string' || !(minutes > 0)) return;
    const people = (state.rooms[room] ??= {});
    people[id] = (people[id] ?? 0) + minutes;
    store.save();
    for (const listener of listeners) listener(id, minutes);
  },
  onAdd(listener) {
    listeners.push(listener);
  },
  minutesOf(id, room) {
    return state.rooms[room]?.[id] ?? 0;
  },
};
