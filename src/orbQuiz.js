import { PET } from './config.js';
import { buildQuestion } from './arenaQuestion.js';
import { el } from './dialog.js';
import { trainKey } from './raidQuiz.js';
import { japanese } from './ruby.js';

const RULES = PET.train;
const POWERS = ['fire', 'water', 'bolt', 'leaf'];
const LONG_WORD = 8;
const LONG_OPTION = 14;
const REPEATS = 4;

export function createOrbQuiz(root, { onShow = () => {}, onSettle = () => {} } = {}) {
  const word = root.querySelector('.raid-ask-word');
  const options = root.querySelector('.train-options');
  const timer = root.querySelector('.train-timer span');
  let asking = null;
  let parked = null;
  let last = null;

  function show(on) {
    root.hidden = !on;
    onShow(on);
  }

  function finish(answer) {
    const { resolve } = asking;
    asking = null;
    show(false);
    resolve(answer);
  }

  function settle(option) {
    if (!asking || asking.picked !== null) return;
    asking.picked = option ?? '';
    asking.left = RULES.reveal;
    onSettle();
    const { question, chips } = asking;
    asking.correct = option === question.answer;
    chips.forEach((chip, i) => {
      const choice = question.options[i];
      chip.disabled = true;
      chip.classList.toggle('right', choice === question.answer);
      chip.classList.toggle('wrong', choice === option && !asking.correct);
      chip.classList.toggle('cast', choice === option && asking.correct);
      chip.classList.toggle('faded', choice !== option && choice !== question.answer);
    });
    asking.onPick?.(asking.correct);
  }

  function orb(option, i, shift, kind) {
    const node = el('button', `raid-orb spot-${i} ${POWERS[(i + shift) % POWERS.length]}`);
    node.type = 'button';
    node.append(el('span', option.length > LONG_OPTION ? 'raid-orb-text long' : 'raid-orb-text', option));
    node.addEventListener('click', () => settle(option));
    if (kind !== 'meaning') node.lang = 'ja';
    return node;
  }

  function compose(deck) {
    let key = trainKey(deck);
    for (let i = 0; i < REPEATS && key === last; i++) key = trainKey(deck);
    last = key;
    const question = buildQuestion(key, Math.random() < RULES.hardOdds ? 'hard' : 'easy');
    const shift = Math.floor(Math.random() * POWERS.length);
    word.lang = 'ja';
    word.classList.toggle('long', question.word.length > LONG_WORD);
    word.replaceChildren(japanese(question.word));
    if (question.hint) word.append(el('small', '', question.hint));
    const chips = question.options.map((option, i) => orb(option, i, shift, question.kind));
    options.replaceChildren(...chips);
    return { question, chips, left: RULES.seconds, picked: null, correct: false };
  }

  return {
    ask(deck, onPick = null) {
      const held = parked ?? compose(deck);
      parked = null;
      show(true);
      return new Promise((resolve) => {
        asking = { ...held, onPick, resolve };
      });
    },
    park() {
      if (!asking || asking.picked !== null) return;
      parked = asking;
      finish(null);
    },
    fresh() {
      parked = null;
    },
    cancel() {
      parked = null;
      if (asking) finish(null);
    },
    update(dt) {
      if (!asking) return;
      asking.left -= dt;
      if (asking.picked === null) timer.style.transform = `scaleX(${Math.max(0, asking.left / RULES.seconds)})`;
      if (asking.left > 0) return;
      if (asking.picked === null) settle();
      else finish(asking.correct);
    },
  };
}
