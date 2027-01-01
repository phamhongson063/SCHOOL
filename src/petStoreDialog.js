import { PET } from './config.js';
import { closable, el } from './dialog.js';
import { elementChip } from './elementChip.js';
import { coins } from './format.js';
import { setRich } from './goldArt.js';
import { petStats } from './petDuel.js';
import { pets } from './petHome.js';
import { starText } from './petPanel.js';
import { lineOf } from './petRules.js';
import { byKind, petTile } from './petTile.js';

const ALL = 'all';
const KIN = { fierce: '🔥 Hầm hố', spirit: '✨ Linh thú' };
const CONFIRM_MS = 3000;

export function createPetStoreDialog({ purse, portrait, sounds = null }) {
  const dialog = document.getElementById('petStoreDialog');
  const team = document.getElementById('petStoreTeam');
  const kinds = document.getElementById('petStoreKinds');
  const grid = document.getElementById('petStoreGrid');
  const foot = document.getElementById('petStoreFoot');
  const count = document.getElementById('petStoreCount');
  closable(dialog);
  let kind = ALL;
  let chosen = null;
  let asking = false;
  let askTimer = 0;

  function choose(no) {
    chosen = no;
    asking = false;
    render();
  }

  function action(className, text, press, disabled = false) {
    const node = el('button', `ks-act ${className}`);
    node.type = 'button';
    node.disabled = disabled;
    setRich(node, text);
    node.addEventListener('click', press);
    return node;
  }

  function slot(pet) {
    if (!pet) return el('span', 'ks-slot empty', '+');
    const node = petTile(pet, portrait, pet.no === chosen, () => choose(pet.no));
    node.classList.add('ks-slot');
    node.append(el('span', 'ks-slot-name notranslate', pet.name));
    return node;
  }

  function chip(key, icon, amount) {
    const node = el('button', 'ks-kind');
    node.type = 'button';
    node.setAttribute('aria-pressed', String(kind === key));
    node.append(el('span', '', icon), el('b', '', String(amount)));
    node.addEventListener('click', () => {
      kind = key;
      choose(null);
    });
    return node;
  }

  function sellAction(pet) {
    const label = pet.starter ? (asking ? 'Thả thật?' : 'Thả') : asking ? 'Bán thật?' : `Bán ${coins(pet.price)}`;
    return action(asking ? 'danger' : 'plain', label, () => {
      clearTimeout(askTimer);
      if (!asking) {
        asking = true;
        askTimer = setTimeout(() => {
          asking = false;
          render();
        }, CONFIRM_MS);
        render();
        return;
      }
      if (pets.sell(purse, pet.no) !== null) sounds?.pop();
      choose(null);
    }, !pet.starter && !pets.salesLeft(purse.id));
  }

  function card(pet, nursed) {
    const face = el('span', 'ks-face');
    face.dataset.star = pet.stars;
    const art = portrait(pet);
    if (art) {
      const img = el('img');
      img.src = art;
      img.alt = '';
      img.draggable = false;
      face.append(img);
    }
    const { hp, attack } = petStats(pet);
    const line = lineOf(pet.form);
    const facts = el('div', 'ks-facts');
    const names = el('div', 'ks-names');
    names.append(el('b', 'notranslate', pet.name), el('span', '', `Lv ${pet.lv}`), ...[elementChip(pet.element)].filter(Boolean));
    facts.append(names, el('span', 'ks-stars', starText(pet.stars)), el('span', 'ks-stats', `❤️ ${hp}  ⚔️ ${Math.round(attack * 100)}${line ? `  ${KIN[line[0]]}` : ''}`));
    const acts = el('div', 'ks-acts');
    const move = nursed
      ? action('main', 'Cất vào tủ', () => {
        if (pets.stash(purse.id, pet.no)) sounds?.pop();
        render();
      }, !pets.canStash(purse.id, pet.no))
      : action('main', 'Đưa ra nuôi', () => {
        if (pets.deploy(purse.id, pet.no)) sounds?.pop();
        render();
      }, pets.full(purse.id));
    acts.append(move, ...(nursed ? [] : [sellAction(pet)]));
    const row = el('div', 'ks-card');
    row.append(face, facts, acts);
    return row;
  }

  function render() {
    if (!dialog.open) return;
    const mine = pets.list(purse.id);
    const stored = pets.store(purse.id).sort(byKind);
    const shown = kind === ALL ? stored : stored.filter(({ species }) => species === kind);
    const nursed = mine.find(({ no }) => no === chosen);
    const pet = nursed ?? stored.find(({ no }) => no === chosen) ?? shown[0] ?? mine[0] ?? null;
    chosen = pet?.no ?? null;
    count.textContent = `${stored.length}/${PET.store.most}`;
    team.replaceChildren(...Array.from({ length: PET.keep }, (_, i) => slot(mine[i])));
    kinds.replaceChildren(chip(ALL, '🐾', stored.length), ...Object.entries(PET.species).map(([key, { icon }]) => chip(key, icon, stored.filter(({ species }) => species === key).length)));
    grid.replaceChildren(...(shown.length ? shown.map((item) => petTile(item, portrait, item.no === chosen, () => choose(item.no))) : [el('p', 'ks-empty', 'Ngăn tủ đang trống.')]));
    foot.hidden = !pet;
    foot.replaceChildren(...(pet ? [card(pet, !!mine.find(({ no }) => no === pet.no))] : []));
  }

  purse.onChange(render);
  pets.onChange((id) => id === purse.id && render());

  return {
    repaint: render,
    open() {
      if (dialog.open) return;
      kind = ALL;
      chosen = null;
      asking = false;
      dialog.showModal();
      render();
    },
  };
}
