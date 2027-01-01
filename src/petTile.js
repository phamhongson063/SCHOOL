import { PET } from './config.js';
import { el } from './dialog.js';

const SPECIES = Object.keys(PET.species);
const COATS = Object.keys(PET.coats);

export const byKind = (a, b) => SPECIES.indexOf(a.species) - SPECIES.indexOf(b.species) || b.stars - a.stars || a.no - b.no;
export const bySpare = (a, b) => a.lv - b.lv || a.bond - b.bond || COATS.indexOf(a.coat) - COATS.indexOf(b.coat) || a.no - b.no;

export function petTile(pet, portrait, on, press) {
  const node = el('button', 'pet-tile');
  node.type = 'button';
  node.setAttribute('aria-pressed', String(on));
  node.setAttribute('aria-label', `${pet.name} ${pet.stars} sao`);
  const art = portrait(pet);
  const face = el('span', 'pet-tile-face');
  if (art) {
    const img = el('img');
    img.src = art;
    img.alt = '';
    img.draggable = false;
    face.append(img);
  }
  node.dataset.star = pet.stars;
  node.append(face, el('span', 'pet-tile-stars', '★'.repeat(pet.stars)));
  if (pet.lv > 1) node.append(el('span', 'pet-tile-lv', `Lv ${pet.lv}`));
  node.addEventListener('click', press);
  return node;
}
