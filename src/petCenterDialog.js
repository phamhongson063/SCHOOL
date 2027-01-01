import { PET } from './config.js';
import { closable, el } from './dialog.js';
import { coins } from './format.js';
import { setRich } from './goldArt.js';
import { ITEMS, charmId, wildPetId } from './inventory.js';
import { heartRow, starText } from './petPanel.js';
import { pets } from './petHome.js';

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
  const guestBox = document.getElementById('petGuest');
  const list = document.getElementById('petList');
  const count = document.getElementById('petCount');
  const starters = document.getElementById('petStarters');
  const shop = document.getElementById('petShop');
  closable(dialog);
  let fresh = null;
  let asking = null;
  let askTimer = 0;
  let busy = false;

  function sellButton(pet) {
    const sure = asking === pet.no;
    return button(sure ? 'pet-act danger' : 'pet-act', sure ? (pet.starter ? 'Thả thật?' : 'Bán thật?') : pet.starter ? 'Thả' : `Bán ${coins(pet.price)}`, () => {
      clearTimeout(askTimer);
      if (!sure) {
        asking = pet.no;
        askTimer = setTimeout(() => {
          asking = null;
          render();
        }, CONFIRM_MS);
        render();
        return;
      }
      asking = null;
      if (pets.sell(purse, pet.no) !== null) sounds?.pop();
      render();
    }, !pet.starter && !pets.salesLeft(purse.id));
  }

  function boardButton(pet) {
    if (pet.boarding) return el('span', 'pet-growing', `🌱 ${pet.boardGrown}/${PET.board.exp}`);
    return button('pet-act', `Gửi nuôi ${coins(PET.board.fee)}`, () => {
      if (pets.board(purse, pet.no)) sounds?.pop();
      render();
    }, !pet.canBoard || purse.money < PET.board.fee);
  }

  function nameInput(pet) {
    const node = el('input', 'pet-name notranslate');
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
    return node;
  }

  function card(pet, actions, named) {
    const node = el('li', pet.no === fresh ? 'pet-slot fresh' : 'pet-slot');
    node.classList.toggle('lead', pet.lead === true);
    const face = el('img', 'pet-face small');
    face.alt = '';
    face.draggable = false;
    const art = portrait(pet);
    if (art) face.src = art;
    const facts = el('div', 'pet-facts');
    const hearts = heartRow();
    hearts.show(pet.hearts);
    const row = el('div', 'pet-acts');
    row.append(...actions);
    facts.append(named ? nameInput(pet) : el('span', 'pet-name', pet.name), el('span', 'pet-stars', `${starText(pet.stars)}  Lv ${pet.lv}`), hearts.row, row);
    node.append(face, facts);
    return node;
  }

  function arrivalRow(species) {
    const item = ITEMS[wildPetId(species)];
    const row = el('div', 'pet-arrival');
    const ready = !busy && !pets.guest(purse.id) && purse.money >= PET.fee;
    row.append(el('span', 'pet-arrival-icon', item.icon), el('span', 'pet-arrival-name', `${item.name} × ${purse.count(wildPetId(species))}`), button('pet-act', `Giám định ${coins(PET.fee)}`, () => appraise(species), !ready));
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

  function charmRow([charm, { icon, name, price }]) {
    const row = el('div', 'pet-arrival');
    row.append(
      el('span', 'pet-arrival-icon', icon),
      el('span', 'pet-arrival-name', `${name} × ${purse.count(charmId(charm))}`),
      button('pet-act', `Mua ${coins(price)}`, () => {
        if (pets.buyCharm(purse, charm)) sounds?.pop();
        render();
      }, purse.money < price),
    );
    return row;
  }

  function appraise(species) {
    if (busy) return;
    busy = true;
    dialog.classList.add('appraising');
    render();
    setTimeout(() => {
      busy = false;
      dialog.classList.remove('appraising');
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
    const guest = pets.guest(purse.id);
    count.textContent = `${mine.length}/${PET.keep}`;
    starters.replaceChildren(...(pets.wantsStarter(purse) ? PET.starters.map(starterCard) : []));
    shop.replaceChildren(...Object.entries(PET.charms).map(charmRow));
    arrivals.replaceChildren(...Object.keys(PET.species).filter((species) => purse.count(wildPetId(species)) > 0).map(arrivalRow));
    guestBox.replaceChildren(...(guest ? [card(guest, [button('pet-act', 'Giữ lại', () => {
      if (pets.keepGuest(purse.id)) sounds?.pop();
      render();
    }, pets.full(purse.id)), sellButton(guest)], false)] : []));
    list.replaceChildren(
      ...mine.map((pet) =>
        card(
          pet,
          [
            button('pet-act', pet.lead ? 'Gửi lại' : 'Dắt theo', () => {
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
