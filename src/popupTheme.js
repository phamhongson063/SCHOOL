const ROOTS = 'dialog.paper, .study-card';
const SAGE = 'theme-sage';

const isOpen = (root) => (root.matches('dialog') ? root.open : root.classList.contains('show'));

export function createPopupThemes() {
  for (const root of document.querySelectorAll(ROOTS)) {
    let open = isOpen(root);
    new MutationObserver(() => {
      const now = isOpen(root);
      if (now && !open) root.classList.toggle(SAGE, Math.random() < 0.5);
      open = now;
    }).observe(root, { attributes: true, attributeFilter: root.matches('dialog') ? ['open'] : ['class'] });
  }
}
