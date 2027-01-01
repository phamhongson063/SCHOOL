import { el } from './dialog.js';

export function createPetCallBar({ portrait, onCall, onOpen }) {
  const bar = document.getElementById('petCall');
  const views = new Map();

  function createView(pet, resting) {
    const node = el('button', resting ? 'pet-chip resting' : 'pet-chip');
    node.type = 'button';
    const art = portrait(pet);
    if (art) {
      const img = el('img');
      img.src = art;
      img.alt = '';
      img.draggable = false;
      node.append(img);
    }
    node.addEventListener('click', () => (resting ? onOpen : onCall)(pet));
    return node;
  }

  return {
    show(resting, reserves) {
      const wanted = [...reserves.map((pet) => [pet, false]), ...resting.map((pet) => [pet, true])].map(([pet, rests]) => ({ pet, rests, key: `${pet.no}:${pet.form}:${rests}` }));
      const keys = wanted.map(({ key }) => key);
      for (const key of views.keys()) if (!keys.includes(key)) views.delete(key);
      for (const { pet, rests, key } of wanted) {
        if (!views.has(key)) views.set(key, createView(pet, rests));
        const node = views.get(key);
        if (rests) node.style.setProperty('--share', pet.restShare.toFixed(3));
        node.setAttribute('aria-label', rests ? `${pet.name} đang hồi sức ${Math.round(pet.restShare * 100)}%` : `Gọi ${pet.name}`);
      }
      bar.hidden = !wanted.length;
      const nodes = keys.map((key) => views.get(key));
      if (nodes.length !== bar.children.length || nodes.some((node, i) => node !== bar.children[i])) bar.replaceChildren(...nodes);
    },
  };
}
