import { amount, placeText } from './format.js';
import { PLAYER } from './inventory.js';
import { el } from './dialog.js';
import { DECKS, READINGS, RELEARN } from './studyDecks.js';
import { hallRanking, rankedByCertificates, studyTimeText } from './hallRanking.js';

const MARGIN = 12;

export function createHallRank({ people, onPick = () => {} }) {
  const board = document.getElementById('hallRank');
  const title = document.getElementById('hallRankTitle');
  const note = document.getElementById('hallRankNote');
  const list = board.querySelector('.lantern-board-list');
  const names = new Map(people.map(({ id, name }) => [id, name]));

  function row({ id, certificates, minutes }, i, byCertificates) {
    const item = el('li', id === PLAYER ? 'lantern-board-row hall-rank-row mine' : 'lantern-board-row hall-rank-row');
    const who = el('span', 'hall-rank-who');
    const name = el('button', 'lantern-board-name', names.get(id) ?? 'người khác');
    name.type = 'button';
    name.dataset.id = id;
    who.append(name);
    if (byCertificates) who.append(el('span', 'hall-rank-time', `⏱ ${studyTimeText(minutes)}`));
    const score = byCertificates ? `🎓 ${amount(certificates)}` : `⏱ ${studyTimeText(minutes)}`;
    item.append(el('span', 'lantern-board-place', placeText(i + 1)), who, el('span', 'lantern-board-score', score));
    return item;
  }

  function place() {
    board.style.left = `${Math.max(MARGIN, (innerWidth - board.offsetWidth) / 2)}px`;
    board.style.top = `${Math.max(MARGIN, (innerHeight - board.offsetHeight) / 2)}px`;
  }

  function close() {
    board.hidden = true;
  }

  function open(room) {
    const byCertificates = rankedByCertificates(room);
    const info = DECKS[room] ?? READINGS[room] ?? RELEARN;
    title.textContent = `🏆 ${info.label}`;
    note.textContent = byCertificates ? `${amount(DECKS[room].cards.length)} thẻ` : '';
    note.hidden = !byCertificates;
    const rows = hallRanking(room, [...names.keys()], PLAYER);
    list.replaceChildren(...rows.map((entry, i) => row(entry, i, byCertificates)));
    list.scrollTop = 0;
    board.hidden = false;
    place();
  }

  board.querySelector('.picker-x').addEventListener('click', close);
  list.addEventListener('click', (event) => {
    const name = event.target.closest('.lantern-board-name');
    if (name) onPick(name.dataset.id);
  });
  document.addEventListener('pointerdown', (event) => {
    if (board.hidden || board.contains(event.target) || event.target.closest?.('dialog')) return;
    close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !board.hidden) close();
  });
  addEventListener('resize', () => {
    if (!board.hidden) place();
  });

  return { open, close };
}
