import { PET } from './config.js';
import { buildQuestion } from './arenaQuestion.js';
import { el } from './dialog.js';
import { trainKey } from './raidQuiz.js';
import { japanese } from './ruby.js';

const RULES = PET.train;
const STATUS_ICON = { burn: '🔥', weak: '💢', stun: '💫', dodge: '🌀', shield: '🛡️' };
const INTENT = { strike: '⚔️', trick: '✨', heavy: '💥' };
const INTENT_TEXT = { strike: 'Sắp đánh', trick: 'Sắp giở trò', heavy: 'Đang tụ lực!' };
const POWERS = ['fire', 'water', 'bolt', 'leaf'];
const LONG_WORD = 8;
const LONG_OPTION = 14;
const BURST_MS = 1250;
const SHARDS = 9;

const MODE_CORE = { easy: '128, 236, 150', normal: '255, 196, 96', hard: '255, 108, 92' };
const RESULT = { win: 'WIN', lose: 'LOSE' };
const CONFETTI = { count: 46, hues: [48, 12, 190, 285, 130] };

export function createTrainHud({ portrait }) {
  const root = document.getElementById('trainBattle');
  const part = (selector) => root.querySelector(selector);
  const line = part('.train-line');
  const foot = part('.train-foot');
  const menu = part('.train-menu');
  const quiz = part('.train-quiz');
  const word = part('.raid-ask-word');
  const options = part('.train-options');
  const back = part('.train-back');
  const timer = part('.train-timer span');
  const bursts = part('.train-bursts');
  const verdict = part('.train-result');
  const veil = document.getElementById('trainVeil');
  const foeBox = part('.train-foes');
  const mine = cardOf(part('.train-card.me'));
  let foes = [];
  let asking = null;
  let parked = null;
  let last = null;
  let onAim = null;

  function cardOf(card) {
    const piece = (name) => card.querySelector(`.train-${name}`);
    return { card, face: piece('face'), name: piece('name'), fill: piece('fill'), lag: piece('lag'), hp: piece('hp'), marks: piece('marks'), qi: piece('qi'), intent: piece('intent') };
  }

  function foeCard(who) {
    const card = el('button', 'train-card foe');
    card.type = 'button';
    const track = el('span', 'train-track');
    track.append(el('span', 'train-lag'), el('span', 'train-fill'));
    const row = el('span', 'train-row');
    row.append(el('span', 'train-intent'), el('span', 'train-marks'), el('span', 'train-hp'));
    card.append(el('span', 'train-name'), track, row);
    card.addEventListener('click', () => onAim?.(who));
    return cardOf(card);
  }

  const replay = (node, name) => {
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  };

  const glow = (color) => [16, 8, 0].map((shift) => 90 + Math.round(((color >> shift) & 255) * 0.647)).join(', ');

  function button(className, parts, onClick, disabled = false) {
    const node = el('button', className);
    node.type = 'button';
    node.disabled = disabled;
    node.append(...parts);
    node.addEventListener('click', onClick);
    return node;
  }

  function facts(name, note = '', tone = '') {
    const node = el('span', 'train-facts');
    node.append(el('span', 'train-label', name));
    if (note) node.append(el('span', `train-cost ${tone}`, note));
    return node;
  }

  function gauge(view, { hp, max }) {
    const share = hp / max;
    for (const bar of [view.fill, view.lag]) bar.style.transform = `scaleX(${share})`;
    view.fill.classList.toggle('mid', share <= 0.6 && share > 0.3);
    view.fill.classList.toggle('low', share <= 0.3);
    view.hp.textContent = `${hp}/${max}`;
  }

  const marksOf = (side) => Object.entries(STATUS_ICON).filter(([status]) => side[status] > 0).map(([, icon]) => icon).join('');

  function settle(option) {
    if (!asking || asking.picked !== null) return;
    asking.picked = option ?? '';
    back.disabled = true;
    asking.left = RULES.reveal;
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

  function finish(answer) {
    const { resolve } = asking;
    asking = null;
    onAim = null;
    quiz.hidden = true;
    foot.hidden = false;
    resolve(answer);
  }

  back.addEventListener('click', () => {
    if (!asking || asking.picked !== null) return;
    parked = asking;
    finish(null);
  });

  return {
    open(names) {
      foes = names.map((name, who) => {
        const view = foeCard(who);
        view.name.textContent = name;
        return view;
      });
      foeBox.replaceChildren(...foes.map(({ card }) => card));
      foeBox.classList.toggle('pair', foes.length > 1);
      root.hidden = false;
      menu.replaceChildren();
      bursts.replaceChildren();
      verdict.replaceChildren();
      verdict.className = 'train-result';
      quiz.hidden = true;
      foot.hidden = false;
      line.textContent = '';
    },
    close() {
      root.hidden = true;
      asking = null;
      parked = null;
      onAim = null;
    },
    wipe() {
      replay(veil, 'sweep');
    },
    me(pet) {
      mine.name.textContent = `${pet.name} · Lv ${pet.lv}`;
      const art = portrait(pet);
      mine.face.hidden = !art;
      if (art) mine.face.src = art;
    },
    show(duel) {
      gauge(mine, duel.me);
      mine.marks.textContent = marksOf(duel.me);
      [...mine.qi.children].forEach((pip, i) => pip.classList.toggle('on', i < duel.me.qi));
      duel.foes.forEach((foe, who) => {
        gauge(foes[who], foe);
        foes[who].marks.textContent = marksOf(foe);
        foes[who].card.classList.toggle('down', !(foe.hp > 0));
        foes[who].card.classList.toggle('aimed', foes.length > 1 && duel.target === who);
      });
    },
    intend(duel) {
      foes.forEach(({ intent }, who) => {
        const plan = duel && duel.foes[who].hp > 0 ? duel.foes[who].intent : null;
        intent.textContent = plan ? `${INTENT[plan]} ${INTENT_TEXT[plan]}` : '';
        intent.classList.toggle('danger', plan === 'heavy');
      });
    },
    say(text) {
      line.textContent = text;
      replay(line, 'fresh');
    },
    burst({ x, y }, text, tone, strong = false) {
      const node = el('div', `train-burst ${tone}${strong ? ' strong' : ''}`);
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      if (tone === 'hit') {
        node.append(el('i', 'train-star'));
        for (let i = 0; i < SHARDS; i++) {
          const shard = el('i', 'train-shard');
          shard.style.setProperty('--turn', `${Math.round((i / SHARDS) * 360 + Math.random() * 30)}deg`);
          shard.style.setProperty('--reach', `${Math.round((strong ? 84 : 56) * (0.7 + Math.random() * 0.6))}px`);
          node.append(shard);
        }
      }
      const figure = el('b', 'train-figure');
      [...text].forEach((letter, i) => {
        const digit = el('span', '', letter);
        digit.style.animationDelay = `${i * 45}ms`;
        figure.append(digit);
      });
      node.append(figure);
      bursts.append(node);
      setTimeout(() => node.remove(), tone === 'exp' ? BURST_MS * 1.6 : BURST_MS);
    },
    jolt(side, who) {
      replay(side === 'me' ? mine.card : foes[who].card, 'shaken');
      if (side === 'me') replay(root, 'hurt');
    },
    idle() {
      menu.replaceChildren();
      onAim = null;
    },
    choose({ skills, qi, mates, aim }, pick) {
      onAim = aim;
      const acts = skills.map((skill) => {
        const orb = button('train-act', [el('span', 'train-icon', skill.icon), facts(skill.name, '●'.repeat(skill.qi))], () => pick({ type: 'skill', skill }), qi < skill.qi);
        orb.style.setProperty('--core', glow(skill.color));
        return orb;
      });
      menu.replaceChildren(
        ...acts,
        button('train-act guard', [el('span', 'train-icon', '🛡️'), facts('Thủ', '+●', 'gain')], () => pick({ type: 'guard' })),
        ...(mates.length ? [button('train-act small', [el('span', 'train-icon', '🔄'), el('span', 'train-label', 'Đổi')], () => this.bench(mates, pick, () => this.choose({ skills, qi, mates, aim }, pick)))] : []),
        button('train-act small', [el('span', 'train-icon', '🏃'), el('span', 'train-label', 'Chạy')], () => pick({ type: 'flee' })),
      );
    },
    bench(mates, pick, back = null) {
      menu.replaceChildren(
        ...mates.map((pet) => {
          const art = el('img');
          art.alt = '';
          art.draggable = false;
          const face = portrait(pet);
          if (face) art.src = face;
          return button('train-act mate', [art, facts(pet.name, `${Math.round(pet.health * 100)}%`, 'life')], () => pick({ type: 'swap', no: pet.no }));
        }),
        ...(back ? [button('train-act small', [el('span', 'train-icon', '↩️'), el('span', 'train-label', 'Quay lại')], back)] : []),
      );
    },
    modes(modes, pick) {
      const row = el('div', 'train-modes');
      row.append(
        ...modes.map((mode) => {
          const boost = Math.round((mode.power - 1) * 100);
          const gem = el('span', 'mode-gem');
          gem.append(el('span', '', mode.icon));
          const card = button('mode-card', [gem, el('span', 'mode-name', mode.name), el('span', 'mode-foe', boost ? `Quái ${boost > 0 ? '+' : '−'}${Math.abs(boost)}%` : 'Quái thường')], () => pick({ type: 'mode', mode }));
          card.style.setProperty('--core', MODE_CORE[mode.id]);
          return card;
        }),
      );
      menu.replaceChildren(row, button('train-act small', [el('span', 'train-icon', '🏃'), el('span', 'train-label', 'Chạy')], () => pick({ type: 'flee' })));
    },
    result(outcome) {
      const title = el('strong', 'train-result-word');
      [...RESULT[outcome]].forEach((letter, i) => {
        const glyph = el('span', '', letter);
        glyph.dataset.letter = letter;
        glyph.style.setProperty('--i', i);
        title.append(glyph);
      });
      const pieces = outcome === 'win' ? Array.from({ length: CONFETTI.count }, (_, i) => {
        const piece = el('i', 'train-confetti');
        const angle = Math.random() * Math.PI * 2;
        const reach = 130 + Math.random() * 260;
        piece.style.setProperty('--x', `${Math.round(Math.cos(angle) * reach)}px`);
        piece.style.setProperty('--y', `${Math.round(Math.sin(angle) * reach * 0.6 - 90)}px`);
        piece.style.setProperty('--spin', `${Math.round(Math.random() * 900 - 450)}deg`);
        piece.style.setProperty('--hue', CONFETTI.hues[i % CONFETTI.hues.length]);
        return piece;
      }) : [];
      verdict.className = `train-result ${outcome}`;
      verdict.replaceChildren(...(outcome === 'win' ? [el('i', 'train-rays')] : []), ...pieces, title);
    },
    fresh() {
      parked = null;
    },
    ask(deck, { move = null, aim = null, onPick = null } = {}) {
      onAim = aim;
      back.disabled = false;
      back.replaceChildren(el('span', 'train-icon', move?.icon ?? '🛡️'), facts(move?.name ?? 'Thủ', '↩️ Đổi chiêu'));
      back.style.setProperty('--core', move ? glow(move.color) : '150, 214, 255');
      foot.hidden = true;
      quiz.hidden = false;
      if (parked) {
        asking = { ...parked, onPick };
        parked = null;
        return new Promise((resolve) => (asking.resolve = resolve));
      }
      let key = trainKey(deck);
      for (let i = 0; i < 4 && key === last; i++) key = trainKey(deck);
      last = key;
      const question = buildQuestion(key, Math.random() < RULES.hardOdds ? 'hard' : 'easy');
      const shift = Math.floor(Math.random() * POWERS.length);
      word.lang = 'ja';
      word.classList.toggle('long', question.word.length > LONG_WORD);
      word.replaceChildren(japanese(question.word));
      if (question.hint) word.append(el('small', '', question.hint));
      const chips = question.options.map((option, i) => {
        const chip = button(`raid-orb spot-${i} ${POWERS[(i + shift) % POWERS.length]}`, [el('span', option.length > LONG_OPTION ? 'raid-orb-text long' : 'raid-orb-text', option)], () => settle(option));
        if (question.kind !== 'meaning') chip.lang = 'ja';
        return chip;
      });
      options.replaceChildren(...chips);
      return new Promise((resolve) => {
        asking = { question, chips, left: RULES.seconds, picked: null, correct: false, resolve, onPick };
      });
    },
    update(dt) {
      if (!asking) return;
      asking.left -= dt;
      if (asking.picked === null) timer.style.transform = `scaleX(${Math.max(0, asking.left / RULES.seconds)})`;
      if (asking.left > 0) return;
      if (asking.picked === null) {
        settle();
        return;
      }
      finish(asking.correct);
    },
  };
}
