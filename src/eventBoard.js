import { BLESSING, LANTERN } from './config.js';
import { clockText, dayOf, DAY_MINUTES } from './clock.js';
import { arenaStarts } from './arenaSchedule.js';
import { arenaWindow } from './arena.js';
import { blessingSlots } from './economy.js';
import { el } from './dialog.js';
import { lotoEnd, lotoStart } from './lotoRules.js';
import { showEnd, showStart, slotStarts } from './fireworksSchedule.js';
import { huntEnd, huntStart } from './boarRules.js';

const REFRESH_MS = 3000;
const TABS = [
  { id: 'schedule', icon: '📅', label: 'Lịch hôm nay' },
  { id: 'intellect', icon: '💡', label: 'Trí lực' },
];
const SOURCES = {
  blessing: ['✨', 'Chúc phúc'],
  arena: ['🏆', 'Lôi đài'],
  lantern: ['🏮', 'Đèn trời'],
  loto: ['🎴', 'Lô tô chữ'],
  fireworks: ['🎆', 'Pháo hoa'],
  boar: ['🐗', 'Vua Heo Rừng'],
  training: ['🏫', 'Tổng rèn luyện'],
  harvest: ['🌾', 'Việc đồng'],
  certView: ['🎓', 'Xem chứng chỉ'],
  fish: ['🎣', 'Câu cá'],
  hunt: ['🏹', 'Săn bắt'],
};
const OTHER_PANELS = [
  ['bagPanel', 'bagClose'],
  ['mailPanel', 'mailClose'],
  ['questPanel', 'questClose'],
];

function eventCard(icon, name, note, slots, nearest) {
  const card = el('div', 'event-card');
  card.classList.toggle('next', slots.includes(nearest));
  const head = el('div', 'event-head');
  head.append(el('span', 'event-icon', icon), el('span', 'event-name', name), el('span', 'event-note', note));
  const times = el('div', 'event-times');
  times.append(
    ...slots.map((slot) => {
      const time = el('span', 'event-time', slot.text);
      time.classList.toggle('next', slot === nearest);
      return time;
    }),
  );
  card.append(head, times);
  return card;
}

function intellectRow({ icon, name, state, left, at = null }) {
  const row = el('div', `intellect-row ${state}`);
  const time = state === 'live' ? 'Bây giờ' : at === null ? '' : clockText(at);
  row.append(el('span', 'event-icon', icon), el('span', 'intellect-name', name), el('span', 'intellect-time', time), el('span', 'intellect-left', left));
  return row;
}

const span = (from, to) => ({ from, to, text: `${clockText(from)}–${clockText(to)}` });

function nearestSlot(slots, now) {
  let best = null;
  for (const slot of slots) {
    if (!slot.over && slot.to > now && (!best || slot.from < best.from)) best = slot;
  }
  return best;
}

export function createEventBoard({ now, arenaOver, lotoOver, boarOver, intellect }) {
  const button = document.getElementById('eventBtn');
  const panel = document.getElementById('eventPanel');
  const veil = document.getElementById('eventVeil');
  const close = document.getElementById('eventClose');
  const tabBar = panel.querySelector('.bag-tabs');
  const rows = document.getElementById('eventList');
  const category = document.getElementById('eventCategory');
  let tab = TABS[0];

  const tabNodes = TABS.map((item) => {
    const node = el('button', 'bag-tab', item.icon);
    node.type = 'button';
    node.id = `eventTab-${item.id}`;
    node.setAttribute('role', 'tab');
    node.setAttribute('aria-controls', 'eventList');
    node.setAttribute('aria-label', item.label);
    node.title = item.label;
    node.addEventListener('click', () => {
      tab = item;
      rows.scrollTop = 0;
      render();
    });
    tabBar.append(node);
    return node;
  });

  const isOpen = () => !panel.hidden;

  function scheduleNodes() {
    const time = now();
    const day = dayOf(time);
    const base = day * DAY_MINUTES;
    const blessing = blessingSlots(day).map(({ start, end }) => span(base + start, base + end));
    const arena = arenaStarts(day).map((start) => arenaWindow({ at: base + start })).map(({ from, to }) => ({ ...span(from, to), over: arenaOver(from) }));
    const loto = [{ from: lotoStart(day), to: lotoEnd(day), text: clockText(lotoStart(day)), over: lotoOver(time) }];
    const lantern = [span(base + LANTERN.start, base + LANTERN.end)];
    const fireworks = slotStarts(day).map((slot) => span(showStart(day, slot), showEnd(day, slot)));
    const boar = [{ ...span(huntStart(day), huntEnd(day)), over: boarOver(time) }];
    const nearest = nearestSlot([...blessing, ...arena, ...loto, ...lantern, ...fireworks, ...boar], time);
    return [
      eventCard('✨', 'Chúc phúc', `${blessing.length}/${BLESSING.windows.length} buổi`, blessing, nearest),
      eventCard('🏆', 'Lôi đài', `${arena.length} trận`, arena, nearest),
      eventCard('🎴', 'Lô tô chữ', '', loto, nearest),
      eventCard('🏮', 'Đèn trời', '', lantern, nearest),
      eventCard('🎆', 'Pháo hoa', '', fireworks, nearest),
      eventCard('🐗', 'Vua Heo Rừng', '', boar, nearest),
    ];
  }

  function intellectNodes() {
    const { total, rows: sources } = intellect();
    const sum = el('p', 'intellect-total', 'Còn ');
    sum.append(el('b', '', `💡 ${total}`), ' hôm nay');
    return [
      sum,
      ...sources.map(({ kind, state, left, at }) => intellectRow({ icon: SOURCES[kind][0], name: SOURCES[kind][1], state, left: `còn ${left}`, at })),
      intellectRow({ icon: '📖', name: 'Tự học', state: 'endless', left: '∞' }),
    ];
  }

  function render() {
    TABS.forEach((item, i) => tabNodes[i].setAttribute('aria-selected', String(item === tab)));
    rows.setAttribute('aria-labelledby', `eventTab-${tab.id}`);
    category.textContent = ` · ${tab.label}`;
    const scroll = rows.scrollTop;
    rows.replaceChildren(...(tab.id === 'intellect' ? intellectNodes() : scheduleNodes()));
    rows.scrollTop = scroll;
  }

  function setOpen(open) {
    if (open) {
      for (const [id, closeId] of OTHER_PANELS) {
        if (!document.getElementById(id).hidden) document.getElementById(closeId).click();
      }
      rows.scrollTop = 0;
      render();
    }
    panel.hidden = !open;
    veil.hidden = !open;
    document.body.classList.toggle('event-open', open);
    button.classList.toggle('active', open);
    button.setAttribute('aria-expanded', String(open));
    if (open) close.focus({ preventScroll: true });
  }

  button.addEventListener('click', () => setOpen(panel.hidden));
  button.addEventListener('pointerup', () => button.blur());
  close.addEventListener('click', () => setOpen(false));
  veil.addEventListener('click', () => setOpen(false));
  for (const id of ['bagBtn', 'mailBtn', 'questBtn']) {
    document.getElementById(id).addEventListener('click', () => {
      if (isOpen()) setOpen(false);
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) setOpen(false);
  });
  setInterval(() => {
    if (isOpen()) render();
  }, REFRESH_MS);
}
