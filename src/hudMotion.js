import { wave } from './math.js';

export function createHudMotion(items) {
  const states = items.map((item) => ({ ...item, since: null, shown: {} }));

  function rest(state) {
    for (const name of Object.keys(state.waves)) state.el.style.removeProperty(name);
    state.shown = {};
    state.since = null;
  }

  return {
    update(now) {
      for (const state of states) {
        if (!state.active()) {
          if (state.since !== null) rest(state);
          continue;
        }
        state.since ??= now;
        const age = now - state.since;
        for (const [name, period] of Object.entries(state.waves)) {
          const value = wave(age, period).toFixed(3);
          if (state.shown[name] === value) continue;
          state.shown[name] = value;
          state.el.style.setProperty(name, value);
        }
      }
    },
  };
}
