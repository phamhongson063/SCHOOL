import { el } from './dialog.js';

const LOW_SECONDS = 3;
const RING = 2 * Math.PI * 15;
const STATUS = { windup: 'Nó sắp lao!', charge: 'Né!' };
const OUTCOMES = { right: 'Trúng bia!', wrong: 'Sai bia, heo nổi điên!', hit: 'Bị húc!', miss: 'Trượt!' };

export function createBoarPanel() {
  const panel = document.getElementById('boarPanel');
  const word = document.getElementById('boarWord');
  const reading = document.getElementById('boarReading');
  const status = document.getElementById('boarStatus');
  const health = document.getElementById('boarHealth');
  const timer = document.getElementById('boarTimer');
  const ring = document.getElementById('boarRing');
  const choices = document.getElementById('boarChoices');
  ring.style.strokeDasharray = `${RING}`;
  let shown = null;
  let state = '';
  let chips = [];

  function write(round) {
    shown = round.id;
    state = '';
    word.textContent = round.word;
    chips = round.texts.map((text, i) => {
      const chip = el('span', 'boar-choice');
      chip.dataset.board = String(i + 1);
      chip.append(el('b', '', String(i + 1)), el('span', '', text));
      return chip;
    });
    choices.replaceChildren(...chips);
  }

  return {
    show(on) {
      if (panel.hidden !== on) return;
      panel.hidden = !on;
      if (!on) shown = null;
    },
    render({ round, hp, maxHp, rage }, standing) {
      health.style.transform = `scaleX(${maxHp > 0 ? Math.max(0, hp / maxHp) : 1})`;
      panel.classList.toggle('angry', rage > 0);
      choices.hidden = !round;
      if (!round) {
        word.textContent = '🐗';
        shown = null;
        return;
      }
      if (round.id !== shown) write(round);
      const done = round.stage === 'stun';
      const next = `${round.stage}:${standing}`;
      if (next !== state) {
        state = next;
        reading.textContent = done && round.reading !== round.word ? round.reading : '';
        status.textContent = done ? OUTCOMES[round.outcome] : STATUS[round.stage] ?? '';
        chips.forEach((chip, i) => {
          chip.classList.toggle('on', i === standing);
          chip.classList.toggle('right', done && i === round.right);
          chip.classList.toggle('wrong', done && round.outcome === 'wrong' && i === round.board);
        });
      }
      const thinking = round.stage === 'think';
      ring.style.strokeDashoffset = `${RING * (1 - (thinking ? round.left / round.limit : 0))}`;
      timer.classList.toggle('low', thinking && round.left <= LOW_SECONDS);
    },
  };
}
