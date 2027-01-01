import { PET } from './config.js';
import { el } from './dialog.js';
import { ITEMS, charmId } from './inventory.js';
import { createOrbQuiz } from './orbQuiz.js';
import { catchOdds } from './petDuel.js';

const STATUS_ICON = { burn: '🔥', weak: '💢', stun: '💫', dodge: '🌀', shield: '🛡️' };
const POP_MS = 1000;

export function createPetBattleHud({ purse }) {
  const root = document.getElementById('petBattle');
  const line = document.getElementById('petBattleLine');
  const offer = document.getElementById('petBattleOffer');
  const charms = document.getElementById('petBattleCharms');
  const timer = document.getElementById('petBattleTimer');
  const leave = document.getElementById('petBattleLeave');
  const orbs = createOrbQuiz(document.getElementById('petCatchQuiz'));
  let onPick = null;
  let onLeave = null;

  const cards = Object.fromEntries(
    ['me', 'foe'].map((side) => {
      const card = root.querySelector(`.pet-fighter.${side}`);
      const part = (name) => card.querySelector(`.pet-fighter-${name}`);
      return [side, { card, face: part('face'), name: part('name'), fill: part('fill'), hp: part('hp'), marks: part('marks'), qi: part('qi'), pop: part('pop') }];
    }),
  );

  function replay(node, name) {
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  }

  leave.addEventListener('click', () => onLeave?.());

  return {
    open({ me, foe }, leaveNow) {
      onLeave = leaveNow;
      for (const [side, { name, face }] of Object.entries({ me, foe })) {
        cards[side].name.textContent = name;
        cards[side].face.hidden = !face;
        if (face) cards[side].face.src = face;
        cards[side].pop.textContent = '';
      }
      line.textContent = '';
      offer.hidden = true;
      root.hidden = false;
    },
    close() {
      root.hidden = true;
      orbs.cancel();
      onPick = null;
      onLeave = null;
    },
    show(duel) {
      for (const side of ['me', 'foe']) {
        const { hp, max, qi } = duel[side];
        const share = hp / max;
        const view = cards[side];
        view.fill.style.transform = `scaleX(${share})`;
        view.fill.classList.toggle('mid', share <= 0.6 && share > PET.battle.catchBelow);
        view.fill.classList.toggle('low', share <= PET.battle.catchBelow);
        view.hp.textContent = `${hp}/${max}`;
        view.marks.textContent = Object.entries(STATUS_ICON).filter(([status]) => duel[side][status] > 0).map(([, icon]) => icon).join('');
        if (view.qi) view.qi.textContent = '●'.repeat(qi) + '○'.repeat(PET.battle.qiMax - qi);
      }
    },
    say(text) {
      line.textContent = text;
      replay(line, 'fresh');
    },
    pop(side, text, tone = '') {
      const { pop, card } = cards[side];
      pop.textContent = text;
      pop.className = `pet-fighter-pop ${tone}`;
      replay(pop, 'show');
      if (tone === 'hit') replay(card, 'shaken');
      setTimeout(() => pop.textContent === text && pop.classList.remove('show'), POP_MS);
    },
    offer(duel, pick) {
      onPick = pick;
      charms.replaceChildren(
        ...Object.keys(PET.charms)
          .filter((charm) => purse.count(charmId(charm)) > 0)
          .map((charm) => {
            const { icon, name } = ITEMS[charmId(charm)];
            const node = el('button', 'pet-charm');
            node.type = 'button';
            node.append(el('span', 'pet-charm-icon', icon), el('span', 'pet-charm-name', `${name} × ${purse.count(charmId(charm))}`), el('b', 'pet-charm-odds', `${Math.round(catchOdds(charm, duel.share('foe'), duel.species) * 100)}%`));
            node.addEventListener('click', () => onPick?.(charm));
            return node;
          }),
      );
      offer.hidden = false;
    },
    ask: orbs.ask,
    update: orbs.update,
    tick(share) {
      timer.style.transform = `scaleX(${share})`;
    },
    closeOffer() {
      offer.hidden = true;
      onPick = null;
    },
  };
}
