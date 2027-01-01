import { PET } from './config.js';
import { closable, el } from './dialog.js';
import { ITEMS } from './inventory.js';
import { paintIcon } from './itemArt.js';
import { petCards } from './petCards.js';
import { pets } from './petHome.js';
import { eats, expNeeded, foodHeal } from './petRules.js';
import { petStats } from './petDuel.js';
import { skillBook } from './petSkills.js';

const HEARTS = PET.levels.length - 1;

export function heartRow() {
  const row = el('div', 'pet-hearts');
  row.setAttribute('role', 'img');
  const fills = Array.from({ length: HEARTS }, () => el('span', 'pet-heart', '♥'));
  row.append(...fills);
  return {
    row,
    show(hearts) {
      fills.forEach((heart, i) => heart.style.setProperty('--fill', `${Math.round(Math.min(1, Math.max(0, hearts - i)) * 100)}%`));
      row.setAttribute('aria-label', `Độ thân ${Math.floor(hearts)}/${HEARTS}`);
    },
  };
}

export const starText = (stars) => '★'.repeat(stars) + '☆'.repeat(PET.stars.length - stars);

const TABS = [
  { key: 'care', icon: '🍖', name: 'Chăm sóc' },
  { key: 'skills', icon: '⚔️', name: 'Chiêu' },
];
const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

export function createPetPanel({ purse, portrait, onCards, busy = () => false, sounds = null }) {
  const dialog = document.getElementById('petDialog');
  const part = (name) => document.getElementById(name);
  const title = part('petTitle');
  const team = part('petTeam');
  const hero = part('petHero');
  const face = part('petFace');
  const stars = part('petStars');
  const level = part('petLevel');
  const rest = part('petRest');
  const stats = part('petStats');
  const exp = part('petExp');
  const expText = part('petExpText');
  const meter = part('petMeter');
  const meal = part('petMealText');
  const tabs = part('petTabs');
  const body = part('petBody');
  const cards = part('petCards');
  const hearts = heartRow();
  part('petHearts').replaceWith(hearts.row);
  closable(dialog);
  let tab = TABS[0].key;
  let chosen = null;
  let shown = '';
  let focus = null;
  const current = () => (focus === null ? null : pets.one(purse.id, focus)) ?? pets.view(purse.id);
  const away = (pet) => pet.lead === false;

  const tabNodes = TABS.map(({ key, icon, name }) => {
    const node = el('button', 'pet-tab');
    node.type = 'button';
    node.setAttribute('role', 'tab');
    node.append(el('span', '', icon), el('span', '', name));
    node.addEventListener('click', () => {
      tab = key;
      render();
    });
    return { key, node };
  });
  tabs.append(...tabNodes.map(({ node }) => node));

  function teamFace(pet) {
    const node = el('button', pet.restLeft > 0 ? 'team-pick tired' : 'team-pick');
    node.type = 'button';
    node.setAttribute('aria-pressed', String(pet.no === current().no));
    node.setAttribute('aria-label', pet.name);
    node.disabled = !pet.lead && (busy() || pet.inCare);
    const art = portrait(pet);
    if (art) {
      const img = el('img');
      img.src = art;
      img.alt = '';
      img.draggable = false;
      node.append(img);
    }
    if (pet.restLeft > 0) node.append(el('span', '', '💤'));
    node.addEventListener('click', () => {
      if (pet.lead && focus !== null) {
        focus = null;
        render();
        return;
      }
      if (pet.lead || busy() || !pets.lead(purse.id, pet.no)) return;
      focus = null;
      sounds?.pop();
      render();
    });
    return node;
  }

  function pips(rank) {
    const row = el('span', 'skill-pips');
    for (let i = 0; i < PET.skill.most; i++) row.append(el('i', i < rank ? 'on' : ''));
    return row;
  }

  function skillIcon(skill, picked) {
    const node = el('button', `skill-pick${skill.open ? '' : ' locked'}${skill.qi ? ' ultimate' : ''}`);
    node.type = 'button';
    node.style.setProperty('--skill', hex(skill.color));
    node.setAttribute('aria-pressed', String(picked));
    node.setAttribute('aria-label', skill.name);
    node.append(el('span', 'skill-icon', skill.icon), el('span', 'skill-tag', skill.open ? String(skill.power) : '🔒'));
    node.addEventListener('click', () => {
      chosen = skill.id;
      render();
    });
    return node;
  }

  function skillPage(pet) {
    const book = skillBook(pet);
    const skill = book.find(({ id }) => id === chosen) ?? book[0];
    const row = el('div', 'skill-row');
    row.append(...book.map((item) => skillIcon(item, item === skill)));
    const card = el('div', 'skill-card');
    card.style.setProperty('--skill', hex(skill.color));
    const facts = el('div', 'skill-facts');
    facts.append(el('strong', '', skill.name), skill.open ? pips(skill.rank) : el('span', 'skill-need', `🔒 ${skill.need}`));
    card.append(el('span', 'skill-icon', skill.icon), facts, el('b', 'skill-power', `⚔️ ${skill.power}`));
    return [row, card];
  }

  function foodTile(item, pet) {
    const node = el('button', 'food-tile');
    node.type = 'button';
    node.disabled = !pet.takesFood || (!away(pet) && busy());
    node.setAttribute('aria-label', `${ITEMS[item].name} × ${purse.count(item)}`);
    const icon = el('span', 'food-icon');
    paintIcon(icon, ITEMS[item]);
    node.append(el('span', 'food-count', `×${purse.count(item)}`), icon, el('span', 'food-gain', pet.takesFood && 1 - pet.health >= PET.health.least ? `❤️ +${Math.round(foodHeal(item) * 100)}%` : `+${PET.foods[item]}`));
    node.addEventListener('click', () => {
      if (pets.feed(purse, item, undefined, away(pet) ? pet.no : null) > 0) sounds?.pop();
      render();
    });
    return node;
  }

  function carePage(pet) {
    const stroke = el('button', 'stroke-button');
    stroke.type = 'button';
    stroke.disabled = pet.strokesLeft <= 0;
    stroke.append(el('span', '', '🤚'), el('span', '', 'Vuốt ve'), el('span', 'stroke-left', '♥'.repeat(pet.strokesLeft) + '♡'.repeat(PET.strokes - pet.strokesLeft)));
    stroke.addEventListener('click', () => {
      if (pets.stroke(purse.id, undefined, away(pet) ? pet.no : null)) sounds?.pop();
      render();
    });
    const stock = Object.keys(PET.foods).filter((item) => eats(item) && purse.count(item) > 0);
    const grid = el('div', 'food-grid');
    grid.append(...stock.map((item) => foodTile(item, pet)));
    return [stroke, stock.length ? grid : el('p', 'pet-empty', 'Hết đồ ăn cho thú.')];
  }

  const PAGES = { skills: skillPage, care: carePage };

  function render() {
    if (!dialog.open) return;
    const pet = current();
    if (!pet) {
      dialog.close();
      return;
    }
    const gifts = petCards.sealed(purse) + petCards.list(purse.id).length;
    const mates = pets.list(purse.id);
    const key = JSON.stringify([tab, chosen, gifts, busy(), mates.map(({ no, lead, form, restLeft }) => [no, lead, form, restLeft > 0]), { ...pet, restLeft: Math.ceil(pet.restLeft), health: Math.round(pet.health * 100), careWait: 0, boardGrown: 0, fullness: Math.round(pet.fullness), hearts: pet.hearts.toFixed(2), bond: 0 }, Object.keys(PET.foods).map((item) => purse.count(item))]);
    if (key === shown) return;
    shown = key;
    const { hp, attack, accuracy } = petStats(pet);
    hero.className = `pet-hero ${pet.species} ${pet.form}`;
    title.textContent = pet.name;
    team.replaceChildren(...(mates.length > 1 ? mates.map(teamFace) : []));
    level.textContent = `Lv ${pet.lv}`;
    stars.textContent = starText(pet.stars);
    rest.hidden = !(pet.restLeft > 0 || pet.inCare);
    rest.textContent = `${pet.inCare ? '💊' : '💤'} ${Math.ceil(pet.restLeft)} phút`;
    const art = portrait(pet);
    face.hidden = !art;
    if (art) face.src = art;
    hearts.show(pet.hearts);
    stats.replaceChildren(...[['❤️', pet.health < 0.995 ? `${Math.max(pet.restLeft > 0 ? 0 : 1, Math.floor(hp * pet.health))}/${hp}` : hp], ['⚔️', Math.round(attack * 100)], ['🎯', `${Math.round(accuracy * 100)}%`]].map(([icon, value]) => {
      const node = el('span', 'pet-stat');
      node.append(el('span', '', icon), el('b', '', String(value)));
      return node;
    }));
    const full = pet.lv >= PET.exp.most;
    exp.style.transform = `scaleX(${pet.expShare})`;
    expText.textContent = full ? 'Tối đa' : `${Math.floor(pet.expShare * expNeeded(pet.lv))}/${expNeeded(pet.lv)}`;
    meter.style.transform = `scaleX(${pet.fullness / PET.full})`;
    meter.classList.toggle('low', pet.hungry);
    meter.parentElement.setAttribute('aria-valuenow', String(Math.round(pet.fullness)));
    meal.textContent = `${Math.round(pet.fullness)}%`;
    cards.hidden = !gifts;
    cards.textContent = `🎴 ${gifts}`;
    for (const { key: name, node } of tabNodes) node.setAttribute('aria-selected', String(name === tab));
    body.className = `pet-page ${tab}`;
    body.replaceChildren(...PAGES[tab](pet));
  }

  cards.addEventListener('click', () => {
    dialog.close();
    onCards();
  });
  petCards.onChange((id) => {
    if (id === purse.id) render();
  });
  purse.onChange(render);
  pets.onChange((id) => {
    if (id === purse.id) render();
  });

  return {
    open(page = null, no = null) {
      if (dialog.open) return false;
      focus = no;
      if (!current()) return false;
      if (page) tab = page;
      shown = '';
      dialog.showModal();
      render();
      return true;
    },
    refresh: render,
    repaint() {
      shown = '';
      render();
    },
  };
}
