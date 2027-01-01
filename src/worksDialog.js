import { WORKS } from './config.js';
import { closable, el } from './dialog.js';
import { ITEMS } from './inventory.js';
import { paintIcon } from './itemArt.js';
import { townWorks } from './townWorks.js';

export function createWorksDialog({ purse, sounds = null }) {
  const dialog = document.getElementById('worksDialog');
  const list = document.getElementById('worksList');
  closable(dialog);

  function giveButton(text, id, item, count) {
    const node = el('button', 'pet-act', text);
    node.type = 'button';
    node.disabled = count <= 0;
    node.addEventListener('click', () => {
      if (townWorks.donate(purse, id, item, count) > 0) sounds?.pop();
      render();
    });
    return node;
  }

  function needRow(id, { item, left, total }) {
    const held = purse.count(item);
    const row = el('div', 'works-need');
    const icon = el('span', 'pet-food-icon');
    paintIcon(icon, ITEMS[item]);
    row.append(icon, el('span', 'works-item', `${ITEMS[item].name} ${total - left}/${total}`), giveButton('Góp 1', id, item, Math.min(1, held)), giveButton(`Góp ${Math.min(held, left)}`, id, item, Math.min(held, left)));
    return row;
  }

  function siteCard(id) {
    const card = el('section', 'works-site');
    const head = el('div', 'works-head');
    head.append(el('strong', '', WORKS.names[id]), el('span', '', `${Math.floor(townWorks.hp(id))}/${WORKS.full}${townWorks.open(id) ? '' : ' · đóng cửa'}`));
    const track = el('span', 'pet-track thin');
    const fill = el('span', townWorks.open(id) ? 'pet-meter' : 'pet-meter low');
    fill.style.transform = `scaleX(${townWorks.share(id)})`;
    track.append(fill);
    card.append(head, track, ...townWorks.needs(id).map((need) => needRow(id, need)));
    return card;
  }

  function render() {
    if (!dialog.open) return;
    const damaged = townWorks.damaged();
    if (!damaged.length) {
      dialog.close();
      return;
    }
    list.replaceChildren(...damaged.map(siteCard));
  }

  purse.onChange(render);

  return {
    open() {
      if (dialog.open || !townWorks.damaged().length) return;
      dialog.showModal();
      render();
    },
    get isOpen() {
      return dialog.open;
    },
  };
}
