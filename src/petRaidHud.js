import { el } from './dialog.js';

export function createPetRaidHud({ onJoin, onSwap, portrait }) {
  const join = document.getElementById('petRaidJoin');
  const bench = document.getElementById('petRaidBench');
  join.addEventListener('click', onJoin);
  let shown = '';

  function face(pet) {
    const node = el('button', 'bench-pick');
    node.type = 'button';
    const art = portrait(pet);
    if (art) {
      const img = el('img');
      img.src = art;
      img.alt = '';
      img.draggable = false;
      node.append(img);
    }
    node.append(el('span', '', `${pet.name} · Lv ${pet.lv}`));
    node.addEventListener('click', () => onSwap(pet.no));
    return node;
  }

  return {
    show(joinable, reserves) {
      const ready = joinable && !reserves.length;
      if (join.hidden === ready) join.hidden = !ready;
      const key = reserves.map(({ no, name, lv, form }) => `${no}:${name}:${lv}:${form}`).join('|');
      if (key === shown) return;
      shown = key;
      bench.hidden = !reserves.length;
      bench.replaceChildren(...reserves.map(face));
    },
  };
}
