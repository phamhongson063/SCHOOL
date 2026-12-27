import { ENERGY } from './config.js';

export function createVitals(purse) {
  const root = document.getElementById('vitals');
  const bar = document.getElementById('energyBar');
  let shown = null;
  let lent = null;

  function render() {
    const level = lent ?? purse.energy;
    const energy = Math.floor(level);
    if (energy !== shown) {
      shown = energy;
      const ratio = Math.max(0, Math.min(1, level / ENERGY.max));
      bar.style.width = `${ratio * 100}%`;
      root.classList.toggle('low', energy < ENERGY.low);
    }
    root.setAttribute('aria-label', `Năng lượng ${energy}/${ENERGY.max}`);
  }

  render();
  purse.onChange((detail) => {
    if ('energy' in detail) render();
  });
  return {
    render,
    lend(level) {
      if (level === lent) return;
      lent = level;
      render();
    },
  };
}
