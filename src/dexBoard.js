import { el } from './dialog.js';
import { japanese } from './ruby.js';
import { amount } from './format.js';
import { certify } from './certify.js';
import { PLAYER } from './inventory.js';
import { dexBook, dexDecks, dexEntry, dexNumber, dexWord } from './dexRules.js';

const OTHER_PANELS = [
  ['bagPanel', 'bagClose'],
  ['mailPanel', 'mailClose'],
  ['questPanel', 'questClose'],
  ['eventPanel', 'eventClose'],
];
const OTHER_BUTTONS = ['bagBtn', 'mailBtn', 'questBtn', 'eventBtn'];
const STATE_TEXT = { owned: '🎓 Đã có chứng chỉ', lost: '🍂 Đã quên', learning: '📖 Đang học' };

const byId = (id) => document.getElementById(id);

function jaSpan(className, text) {
  const node = el('span', className, text);
  node.lang = 'ja';
  return node;
}

export function createDex() {
  const button = byId('dexBtn');
  const panel = byId('dexPanel');
  const veil = byId('dexVeil');
  const close = byId('dexClose');
  const total = byId('dexTotal');
  const deckBar = byId('dexDecks');
  const list = byId('dexList');
  const detail = byId('dexDetail');
  const opened = new Map();
  let deck = null;
  let book = null;
  let picked = null;

  const isOpen = () => !panel.hidden;

  function openSections() {
    if (!opened.has(deck)) {
      const first = book.states.findIndex((state) => state !== 'owned');
      const section = book.sections.find((item) => item.cards.includes(first)) ?? book.sections[0];
      opened.set(deck, new Set(section ? [section.id] : []));
    }
    return opened.get(deck);
  }

  function centerDeck(behavior) {
    const chip = deckBar.querySelector('[aria-selected="true"]');
    if (chip) deckBar.scrollTo({ left: chip.offsetLeft - (deckBar.clientWidth - chip.offsetWidth) / 2, behavior });
  }

  function pickDeck(next) {
    if (next === deck) return;
    deck = next;
    picked = null;
    list.scrollTop = 0;
    render();
    centerDeck('smooth');
  }

  function renderDecks() {
    const items = dexDecks(PLAYER);
    if (!items.some((item) => item.deck === deck)) deck = (items.find((item) => item.owned > 0) ?? items[0]).deck;
    const owned = items.reduce((sum, item) => sum + item.owned, 0);
    const size = items.reduce((sum, item) => sum + item.total, 0);
    total.textContent = ` · 🎓 ${amount(owned)}/${amount(size)}`;
    const shift = deckBar.scrollLeft;
    deckBar.replaceChildren(
      ...items.map((item) => {
        const chip = el('button', 'dex-deck');
        chip.type = 'button';
        chip.setAttribute('role', 'tab');
        chip.setAttribute('aria-selected', String(item.deck === deck));
        chip.append(jaSpan('dex-deck-title', item.title), el('span', 'dex-deck-count', `${amount(item.owned)}/${amount(item.total)}`));
        chip.addEventListener('click', () => pickDeck(item.deck));
        return chip;
      }),
    );
    deckBar.scrollLeft = shift;
  }

  function cell(index) {
    const state = book.states[index];
    const node = el('button', `dex-cell ${state}`);
    node.type = 'button';
    node.disabled = state === 'unseen';
    node.classList.toggle('picked', index === picked);
    node.append(el('span', 'dex-no', dexNumber(deck, index)), jaSpan('dex-word', state === 'unseen' ? '？' : dexWord(deck, index)));
    node.addEventListener('click', () => {
      picked = picked === index ? null : index;
      render();
    });
    return node;
  }

  function section(item) {
    const shown = openSections().has(item.id);
    const box = el('div', 'dex-section');
    box.classList.toggle('full', item.owned === item.cards.length);
    const head = el('button', 'dex-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', String(shown));
    const bar = el('span', 'dex-bar');
    const fill = el('span', 'dex-fill');
    fill.style.width = `${(item.owned / item.cards.length) * 100}%`;
    bar.append(fill);
    head.append(jaSpan('dex-label', item.label), el('span', 'dex-count', `${item.owned}/${item.cards.length}`), bar);
    head.addEventListener('click', () => {
      const set = openSections();
      if (set.has(item.id)) set.delete(item.id);
      else set.add(item.id);
      render();
    });
    box.append(head);
    if (shown) {
      const grid = el('div', 'dex-grid');
      grid.append(...item.cards.map(cell));
      box.append(grid);
    }
    return box;
  }

  function renderDetail() {
    if (picked === null || !book.states[picked] || book.states[picked] === 'unseen') {
      picked = null;
      detail.hidden = true;
      detail.replaceChildren();
      return;
    }
    const entry = dexEntry(deck, picked);
    const state = book.states[picked];
    const head = el('div', 'dex-detail-head');
    const shut = el('button', 'dex-detail-x', '×');
    shut.type = 'button';
    shut.setAttribute('aria-label', 'Đóng thẻ');
    shut.addEventListener('click', () => {
      picked = null;
      render();
    });
    head.append(el('span', 'dex-detail-no', entry.number), el('span', `dex-state ${state}`, STATE_TEXT[state]), shut);
    const title = el('div', 'dex-detail-title');
    title.append(jaSpan('dex-detail-word', entry.word));
    if (entry.reading) title.append(jaSpan('dex-detail-reading', entry.reading));
    const nodes = [head, title];
    if (entry.hanViet) nodes.push(el('p', 'dex-detail-han', entry.hanViet));
    if (entry.meaning) nodes.push(el('p', 'dex-detail-meaning', entry.meaning));
    if (entry.example) {
      const ja = el('p', 'dex-detail-ja');
      ja.lang = 'ja';
      ja.append(japanese(entry.example));
      nodes.push(ja);
      if (entry.vi) nodes.push(el('p', 'dex-detail-vi', entry.vi));
    }
    detail.replaceChildren(...nodes);
    detail.hidden = false;
  }

  function render() {
    renderDecks();
    book = dexBook(PLAYER, deck);
    const scroll = list.scrollTop;
    list.replaceChildren(...book.sections.map(section));
    list.scrollTop = scroll;
    renderDetail();
  }

  function setOpen(open) {
    if (open) {
      for (const [id, closeId] of OTHER_PANELS) {
        if (!byId(id).hidden) byId(closeId).click();
      }
      picked = null;
      render();
    }
    panel.hidden = !open;
    veil.hidden = !open;
    document.body.classList.toggle('dex-open', open);
    button.classList.toggle('active', open);
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      centerDeck('instant');
      close.focus({ preventScroll: true });
    }
  }

  button.addEventListener('click', () => setOpen(panel.hidden));
  button.addEventListener('pointerup', () => button.blur());
  close.addEventListener('click', () => setOpen(false));
  veil.addEventListener('click', () => setOpen(false));
  for (const id of OTHER_BUTTONS) {
    byId(id).addEventListener('click', () => {
      if (isOpen()) setOpen(false);
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) setOpen(false);
  });
  certify.onChange((actor) => {
    if (actor === PLAYER && isOpen()) render();
  });
}
