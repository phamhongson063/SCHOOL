import { el } from './dialog.js';
import { canHitBoar } from './boarRules.js';

const LOW_SECONDS = 3;
const RING = 2 * Math.PI * 15;
const TIMED = new Set(['think', 'throw']);
const DANGER = new Set(['windup', 'charge']);

const readyToThrow = ({ stage, mine }) => canHitBoar({ stage }) && !!mine && mine.board !== null && !mine.count;

function statusOf(round, threatened) {
  if (canHitBoar(round)) {
    if (!round.mine || round.mine.board === null) return 'Chưa chọn bia!';
    return round.mine.count ? '🪨'.repeat(round.mine.count) : 'Bấm đáp án!';
  }
  if (DANGER.has(round.stage)) return round.struck ? 'Bị húc!' : threatened ? 'Né!' : '';
  if (round.stage !== 'stun') return '';
  if (round.struck) return 'Bị húc!';
  return round.outcome === 'daze' ? 'Heo choáng!' : '';
}

export function createBoarPanel({ onPick }) {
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
      const chip = el('button', 'boar-choice');
      chip.type = 'button';
      chip.disabled = true;
      chip.addEventListener('click', () => onPick(i));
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
    render({ round, hp, maxHp }, standing, threatened) {
      health.style.transform = `scaleX(${maxHp > 0 ? Math.max(0, hp / maxHp) : 1})`;
      panel.classList.toggle('angry', maxHp > 0 && hp / maxHp < 0.5);
      choices.hidden = !round;
      if (!round) {
        word.textContent = '🐗';
        shown = null;
        return;
      }
      if (round.id !== shown) write(round);
      const known = round.stage !== 'think';
      const chosen = known ? round.mine?.board ?? null : standing;
      const words = statusOf(round, threatened);
      const next = `${round.stage}:${chosen}:${words}`;
      if (next !== state) {
        state = next;
        reading.textContent = known && round.reading !== round.word ? round.reading : '';
        status.textContent = words;
        const ready = readyToThrow(round);
        panel.classList.toggle('open', canHitBoar(round));
        chips.forEach((chip, i) => {
          chip.disabled = !(ready && i === chosen);
          chip.classList.toggle('ready', ready && i === chosen);
          chip.classList.toggle('on', i === chosen);
          chip.classList.toggle('right', known && i === round.right);
          chip.classList.toggle('wrong', known && i === chosen && i !== round.right);
        });
      }
      const timed = TIMED.has(round.stage);
      ring.style.strokeDashoffset = `${RING * (1 - (timed ? round.left / round.limit : 0))}`;
      timer.classList.toggle('low', timed && round.left <= LOW_SECONDS);
    },
  };
}
