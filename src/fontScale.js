const KEY = 'langsch.studyFont';
const STEPS = [0.85, 1, 1.15, 1.3, 1.45, 1.6];
const NORMAL = STEPS.indexOf(1);
const listeners = new Set();

function load() {
  try {
    const step = STEPS.indexOf(Number(localStorage.getItem(KEY)));
    return step < 0 ? NORMAL : step;
  } catch {
    return NORMAL;
  }
}

let step = load();

function apply() {
  document.documentElement.style.setProperty('--font-scale', String(STEPS[step]));
}

apply();

export const fontScale = {
  get smallest() {
    return step === 0;
  },
  get largest() {
    return step === STEPS.length - 1;
  },
  change(delta) {
    const next = Math.min(STEPS.length - 1, Math.max(0, step + delta));
    if (next === step) return;
    step = next;
    apply();
    try {
      localStorage.setItem(KEY, String(STEPS[step]));
    } catch {}
    for (const listener of listeners) listener();
  },
  onChange(listener) {
    listeners.add(listener);
    listener();
  },
};

export function bindFontButtons(smaller, bigger, refit = () => {}) {
  smaller.addEventListener('click', () => fontScale.change(-1));
  bigger.addEventListener('click', () => fontScale.change(1));
  fontScale.onChange(() => {
    smaller.disabled = fontScale.smallest;
    bigger.disabled = fontScale.largest;
    refit();
  });
}
