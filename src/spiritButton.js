const NEED_ICON = { ripe: '🧺', care: '✨' };

export function createSpiritButton({ onVisit }) {
  const button = document.getElementById('spiritBtn');
  const badge = document.getElementById('spiritNeed');
  button.addEventListener('click', onVisit);
  button.addEventListener('pointerup', () => button.blur());
  return {
    el: button,
    get calling() {
      return !button.hidden && !badge.hidden;
    },
    show(visible, need = null) {
      button.hidden = !visible;
      badge.hidden = !need;
      badge.textContent = need ? NEED_ICON[need] : '';
    },
  };
}
