import { PET } from './config.js';
import { closable, el } from './dialog.js';
import { elementChip } from './elementChip.js';
import { coins } from './format.js';
import { setRich } from './goldArt.js';
import { ITEMS, wildPetId } from './inventory.js';
import { heartRow, starText } from './petPanel.js';
import { pets } from './petHome.js';
import { wildPrice } from './petRules.js';

const REVEAL_MS = 900;
const CONFIRM_MS = 3000;

function button(className, text, onClick, disabled = false) {
  const node = el('button', className);
  node.type = 'button';
  node.disabled = disabled;
  setRich(node, text);
  node.addEventListener('click', onClick);
  return node;
}

export function createPetCenterDialog({ purse, portrait, sounds = null, onReveal = null }) {
  const dialog = document.getElementById('petCenterDialog');
  const arrivals = document.getElementById('petArrivals');
  const freshBox = document.getElementById('petFresh');
  const list = document.getElementById('petList');
  const count = document.getElementById('petCount');
  const starters = document.getElementById('petStarters');
  closable(dialog);
  let fresh = null;
  let asking = null;
  let askTimer = 0;
  let busy = false;
  let opening = null;
  let picked = null;

  function askButton(key, text, question, run, disabled = false) {
    const sure = asking === key;
    return button(sure ? 'kp-act danger' : 'kp-act sell', sure ? question : text, () => {
      clearTimeout(askTimer);
      if (!sure) {
        asking = key;
        askTimer = setTimeout(() => {
          asking = null;
          render();
        }, CONFIRM_MS);
        render();
        return;
      }
      asking = null;
      if (run() !== null) sounds?.pop();
      render();
    }, disabled);
  }

  function sellButton(pet) {
    const sell = () => pets.sell(purse, pet.no);
    return pet.starter ? askButton(pet.no, 'Thả', 'Thả thật?', sell) : askButton(pet.no, `Bán ${coins(pet.price)}`, 'Bán thật?', sell, !pets.salesLeft(purse.id));
  }

  function boardButton(pet) {
    if (pet.boarding) return el('span', 'kp-growing', `🌱 ${pet.boardGrown}/${PET.board.exp}`);
    return button('kp-act', `Gửi nuôi ${coins(PET.board.fee)}`, () => {
      if (pets.board(purse, pet.no)) sounds?.pop();
      render();
    }, !pet.canBoard || purse.money < PET.board.fee);
  }

  function nameInput(pet) {
    const field = el('label', 'kp-name');
    const node = el('input', 'notranslate');
    node.type = 'text';
    node.value = pet.name;
    node.maxLength = PET.nameLength;
    node.autocomplete = 'off';
    node.spellcheck = false;
    node.setAttribute('aria-label', 'Tên');
    node.addEventListener('change', () => {
      pets.rename(purse.id, pet.no, node.value);
      node.value = pets.list(purse.id).find((item) => item.no === pet.no)?.name ?? pet.name;
    });
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) node.blur();
    });
    field.append(node, el('span', '', '✏️'));
    return field;
  }

  function card(pet, actions, named) {
    const node = el('li', `kp-card${pet.lead ? ' lead' : ''}${pet.no === fresh ? ' fresh' : ''}`);
    const frame = el('span', 'kp-face');
    const art = portrait(pet);
    if (art) {
      const img = el('img');
      img.src = art;
      img.alt = '';
      img.draggable = false;
      frame.append(img);
    }
    const look = el('div', 'kp-look');
    look.append(frame, el('span', 'kp-level', `Lv ${pet.lv}`));
    if (pet.element) look.append(elementChip(pet.element));
    const facts = el('div', 'kp-facts');
    const hearts = heartRow();
    hearts.show(pet.hearts);
    facts.append(named ? nameInput(pet) : el('b', 'kp-name', pet.name), el('span', 'kp-stars', starText(pet.stars)), hearts.row);
    const row = el('div', 'kp-acts');
    row.append(...actions);
    node.append(look, facts, row);
    return node;
  }

  function arrivalTile(species) {
    const name = el('b', '', PET.species[species].name);
    name.append(el('span', '', ` ×${purse.count(wildPetId(species))}`));
    const node = el('button', species === opening ? 'kp-wild opening' : 'kp-wild');
    node.type = 'button';
    node.disabled = busy;
    node.setAttribute('aria-pressed', String(species === picked));
    node.append(el('span', 'kp-wild-icon', ITEMS[wildPetId(species)].icon), name);
    node.addEventListener('click', () => {
      picked = species;
      asking = null;
      render();
    });
    return node;
  }

  function arrivalActs() {
    const row = el('div', 'kp-acts');
    const ready = !busy && pets.hasRoom(purse.id) && purse.money >= PET.fee;
    row.append(
      button('kp-act main', `Giám định ${coins(PET.fee)}`, () => appraise(picked), !ready),
      askButton(`wild:${picked}`, `Bán ${coins(wildPrice(picked))}`, 'Bán thật?', () => pets.sellWild(purse, picked), busy || !pets.salesLeft(purse.id)),
    );
    return row;
  }

  function starterCard(species) {
    const node = el('button', 'pet-starter');
    node.type = 'button';
    const face = el('img', 'pet-face small');
    face.alt = '';
    face.draggable = false;
    const art = portrait({ species, coat: 'ember' });
    if (art) face.src = art;
    node.append(face, el('span', 'pet-name', PET.species[species].name));
    node.addEventListener('click', () => {
      const pet = pets.claimStarter(purse, species);
      fresh = pet?.no ?? null;
      if (pet) sounds?.correct();
      render();
    });
    return node;
  }

  function appraise(species) {
    if (busy) return;
    busy = true;
    opening = species;
    render();
    setTimeout(() => {
      busy = false;
      opening = null;
      const pet = pets.appraise(purse, undefined, species);
      fresh = pet?.no ?? null;
      if (pet) {
        sounds?.correct();
        onReveal?.(pet);
      }
      render();
    }, REVEAL_MS);
  }

  function render() {
    if (!dialog.open || (dialog.contains(document.activeElement) && document.activeElement.matches('input'))) return;
    const mine = pets.list(purse.id);
    count.textContent = `${mine.length}/${PET.keep}`;
    starters.replaceChildren(...(pets.wantsStarter(purse) ? PET.starters.map(starterCard) : []));
    const waiting = Object.keys(PET.species).filter((species) => purse.count(wildPetId(species)) > 0);
    if (!waiting.includes(picked)) picked = waiting[0] ?? null;
    arrivals.replaceChildren(...(picked ? [el('h3', '', 'Chưa giám định'), ...waiting.map(arrivalTile), arrivalActs()] : []));
    const arrived = pets.store(purse.id).find(({ no }) => no === fresh);
    freshBox.replaceChildren(...(arrived ? [card(arrived, [el('span', 'kp-growing', '🗄️ Đã vào tủ thú')], false)] : []));
    list.replaceChildren(
      ...mine.map((pet) =>
        card(
          pet,
          [
            button(pet.lead ? 'kp-act' : 'kp-act main', pet.lead ? 'Gửi lại' : 'Dắt theo', () => {
              pets.lead(purse.id, pet.lead ? null : pet.no);
              sounds?.pop();
              render();
            }),
            ...(pet.lead ? [] : [boardButton(pet)]),
            sellButton(pet),
          ],
          true,
        ),
      ),
    );
  }

  purse.onChange(render);
  pets.onChange((id) => {
    if (id === purse.id) render();
  });

  return {
    open() {
      if (dialog.open) return;
      fresh = null;
      asking = null;
      dialog.showModal();
      render();
    },
    get isOpen() {
      return dialog.open;
    },
  };
}
