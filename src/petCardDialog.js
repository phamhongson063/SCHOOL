import { closable, el } from './dialog.js';
import { petCards } from './petCards.js';
import { pets } from './petHome.js';
import { japanese } from './ruby.js';
import { unitOf } from './studyDecks.js';

export function createPetCardDialog({ purse, onStudy, sounds = null }) {
  const dialog = document.getElementById('petCardDialog');
  const list = document.getElementById('petCardList');
  const open = document.getElementById('petCardOpen');
  closable(dialog);
  let feeding = null;

  function button(text, run, className = 'pet-act') {
    const node = el('button', className, text);
    node.type = 'button';
    node.addEventListener('click', run);
    return node;
  }

  function skillRow(key) {
    const row = el('div', 'card-skills');
    row.append(
      ...pets.skills(purse.id).map(({ id, icon, name, rank, full }) => {
        const node = button(full ? `${icon} ${name} · tối đa` : `${icon} ${name} · ${rank} → ${rank + 1}`, () => {
          if (!petCards.feed(purse.id, key, id)) return;
          feeding = null;
          sounds?.correct();
          render();
        });
        node.disabled = full;
        return node;
      }),
    );
    return row;
  }

  function cardRow({ key, learned }) {
    const { word, reading, hanViet, meaning } = unitOf(key);
    const row = el('section', learned ? 'study-gift learned' : 'study-gift');
    const text = el('div', 'gift-text');
    const head = el('strong', 'gift-word');
    head.lang = 'ja';
    head.append(japanese(word));
    const sound = el('span', 'gift-reading', reading);
    sound.lang = 'ja';
    text.append(head, sound, ...(hanViet ? [el('span', 'gift-han', hanViet)] : []), el('span', 'gift-meaning', meaning));
    const act = learned
      ? button('🐾 Cho ăn', () => {
          feeding = feeding === key ? null : key;
          render();
        })
      : button('📖 Học', () => {
          dialog.close();
          onStudy();
        });
    act.disabled = learned && !pets.view(purse.id);
    row.append(text, act);
    if (learned && feeding === key) row.append(skillRow(key));
    return row;
  }

  function render() {
    if (!dialog.open) return;
    const sealed = petCards.sealed(purse);
    open.textContent = `🎴 Mở thẻ × ${sealed}`;
    open.hidden = !sealed;
    open.disabled = !petCards.canOpen(purse);
    const cards = petCards.list(purse.id);
    list.replaceChildren(...(cards.length ? cards.map(cardRow) : [el('p', 'gift-empty', sealed ? '' : 'Chưa có thẻ nào.')]));
  }

  open.addEventListener('click', () => {
    if (petCards.open(purse)) sounds?.pop();
    render();
  });
  purse.onChange(render);
  petCards.onChange((id) => id === purse.id && render());
  pets.onChange((id) => id === purse.id && render());

  return {
    open() {
      if (dialog.open) return;
      feeding = null;
      dialog.showModal();
      render();
    },
  };
}
