import { CERTIFY } from './config.js';
import { clockText, dateText, hoursText } from './clock.js';
import { closable } from './dialog.js';
import { DECKS, DECK_IDS } from './studyDecks.js';
import { certify } from './certify.js';
import { PLAYER } from './inventory.js';
import { EXAM_HOURS, examOpen } from './examRules.js';

const todo = (text) => ({ text, todo: true });
const rest = (text) => ({ text, todo: false });

function deckStatus(deck) {
  if (certify.finished(PLAYER, deck)) return rest('Học hết');
  if (certify.examTaken(PLAYER, deck)) return rest('✓ Xong');
  const learning = certify.batch(PLAYER, deck).filter((item) => !item.ready);
  const done = learning.filter((item) => item.count >= CERTIFY.remember).length;
  if (done < learning.length) return todo(`Học ${done}/${learning.length}`);
  if (certify.needsInternal(PLAYER, deck)) return certify.internalTriesLeft(PLAYER, deck) ? todo('Thi nội bộ') : rest('Hết lượt');
  return todo('Khảo thí');
}

function span(className, text = '') {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
}

function deckCard(deck) {
  const status = deckStatus(deck);
  const count = certify.certifiedCount(PLAYER, deck);
  const size = certify.deckSize(deck);
  const bar = span('deck-bar');
  bar.style.setProperty('--share', size ? count / size : 0);
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'sched-go';
  card.append(
    span('deck-name', DECKS[deck].label),
    span(status.todo ? 'deck-state todo' : 'deck-state', status.text),
    bar,
    span('deck-count', `${count}/${size}`),
  );
  return card;
}

export function createScheduleBoard({ context, placeOf = () => null, onTravel = () => {} }) {
  const ui = {
    pill: document.getElementById('phasePill'),
    clock: document.getElementById('phaseClock'),
    dialog: document.getElementById('scheduleDialog'),
    dayClock: document.getElementById('scheduleClock'),
    list: document.getElementById('scheduleList'),
    hint: document.getElementById('scheduleHint'),
  };

  let shownKey = '';
  function refresh(force = false) {
    const ctx = context();
    const clockLabel = clockText(ctx.minutes);
    if (!force && clockLabel === shownKey) return;
    shownKey = clockLabel;
    ui.clock.textContent = clockLabel;
    const label = `Ngày ${dateText(ctx.minutes)}, ${clockLabel}`;
    ui.pill.title = label;
    ui.pill.setAttribute('aria-label', `${label}. Mở bảng học tập`);
    if (ui.dialog.open) render();
  }

  function render() {
    const ctx = context();
    ui.dayClock.textContent = `Ngày ${dateText(ctx.minutes)}`;
    ui.list.replaceChildren(
      ...DECK_IDS.map((deck) => {
        const li = document.createElement('li');
        const row = deckCard(deck);
        goesTo(row, placeOf(deck));
        li.append(row);
        return li;
      }),
    );
    const examIsOpen = examOpen(ctx.minutes);
    ui.hint.textContent = `${examIsOpen ? 'Đến trường khảo thí ·' : 'Trường khảo thí mở'} ${hoursText(EXAM_HOURS)}`;
    goesTo(ui.hint, examIsOpen ? placeOf(null) : null);
  }

  function goesTo(node, point) {
    node.disabled = !point;
    node.onclick = point
      ? () => {
          ui.dialog.close();
          onTravel(point);
        }
      : null;
  }

  function open() {
    render();
    ui.dialog.showModal();
  }

  ui.pill.addEventListener('click', open);
  ui.pill.addEventListener('pointerup', () => ui.pill.blur());
  closable(ui.dialog);

  return { open, refresh };
}
