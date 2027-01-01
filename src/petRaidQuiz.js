import { PET } from './config.js';
import { buildQuestion } from './arenaQuestion.js';
import { el } from './dialog.js';
import { japanese } from './ruby.js';
import { raidKey } from './raidQuiz.js';

const RULES = PET.raid.quiz;
const LONG_WORD = 8;
const LONG_OPTION = 14;
const POWERS = ['fire', 'water', 'bolt', 'leaf'];

export function createPetRaidQuiz({ actor, onAnswer }) {
  const root = document.getElementById('petRaidQuiz');
  const word = document.getElementById('petRaidQuizWord');
  const options = document.getElementById('petRaidQuizOptions');
  let question = null;
  let last = null;
  let picked = null;
  let left = 0;
  let chips = [];

  function ask() {
    let key = raidKey(actor);
    for (let i = 0; i < 4 && key === last; i++) key = raidKey(actor);
    last = key;
    question = buildQuestion(key, Math.random() < RULES.hardOdds ? 'hard' : 'easy');
    picked = null;
    left = RULES.seconds;
    const shift = Math.floor(Math.random() * POWERS.length);
    word.lang = 'ja';
    word.classList.toggle('long', question.word.length > LONG_WORD);
    word.replaceChildren(japanese(question.word));
    if (question.hint) word.append(el('small', '', question.hint));
    chips = question.options.map((option, i) => {
      const chip = el('button', `raid-orb spot-${i} ${POWERS[(i + shift) % POWERS.length]}`);
      chip.append(el('span', option.length > LONG_OPTION ? 'raid-orb-text long' : 'raid-orb-text', option));
      chip.type = 'button';
      if (question.kind !== 'meaning') chip.lang = 'ja';
      chip.addEventListener('click', () => settle(option));
      return chip;
    });
    options.replaceChildren(...chips);
  }

  function settle(option) {
    if (!question || picked !== null) return;
    picked = option ?? '';
    left = RULES.reveal;
    const correct = option === question.answer;
    chips.forEach((chip, i) => {
      chip.disabled = true;
      chip.classList.toggle('right', question.options[i] === question.answer);
      chip.classList.toggle('wrong', question.options[i] === option && !correct);
      chip.classList.toggle('cast', question.options[i] === option && correct);
      chip.classList.toggle('faded', question.options[i] !== option && question.options[i] !== question.answer);
    });
    onAnswer(correct, option !== undefined);
  }

  return {
    update(dt, active) {
      if (root.hidden === active) root.hidden = !active;
      if (!active) {
        question = null;
        return;
      }
      if (!question) ask();
      left -= dt;
      if (left > 0) return;
      if (picked === null) settle();
      else ask();
    },
  };
}
