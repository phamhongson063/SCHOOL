import { RANKING, LANTERN, FIREWORKS } from './config.js';
import { clockText, dayOf, minuteOfDay, DAY_MINUTES } from './clock.js';
import { amount, coins, placeText } from './format.js';
import { PLAYER } from './inventory.js';
import { closable, el } from './dialog.js';
import { setRich } from './goldArt.js';
import { writeGameItem } from './seal.js';
import { worldKey } from './saveKeys.js';
import { certify } from './certify.js';
import { netWorth, intellectEarned, diamondsEarned } from './profileRules.js';
import { readSaved } from './persist.js';
import { dayStart } from './dayStart.js';

const KEY = worldKey('ranking');
const CHECK_MS = 5000;
const LIVE_TABS = new Set(['certs', 'diamond']);

function load() {
  const saved = readSaved(KEY);
  if (saved && Number.isFinite(saved.slot) && Number.isFinite(saved.at) && Array.isArray(saved.rows)) return saved;
  return null;
}

function latestCheckpoint(minutes) {
  const day = dayOf(minutes);
  const passed = RANKING.hours.filter((hour) => hour <= minuteOfDay(minutes)).length;
  const slot = day * RANKING.hours.length + passed - 1;
  const at = passed > 0 ? day * DAY_MINUTES + RANKING.hours[passed - 1] : (day - 1) * DAY_MINUTES + RANKING.hours.at(-1);
  return { slot, at };
}

function eventCheckpoint(minutes, end) {
  const day = dayOf(minutes - end);
  return { day, at: day * DAY_MINUTES + end };
}

const lanternCheckpoint = (minutes) => eventCheckpoint(minutes, LANTERN.end);
const fireworksCheckpoint = (minutes) => eventCheckpoint(minutes, Math.max(...FIREWORKS.slots.map((slot) => slot.start)) + FIREWORKS.minutes);

function richSpan(className, text) {
  const node = el('span', className);
  setRich(node, text);
  return node;
}

export function createRanking({ ledger, bank, estate, arena, lanterns, fireworks, boarHunt, people, learners, now, onPick = () => {} }) {
  const dialog = document.getElementById('rankDialog');
  const list = document.getElementById('rankList');
  const stamp = document.getElementById('rankStamp');
  const names = new Map(people.map(({ id, name }) => [id, name]));
  const tabBar = dialog.querySelector('.rank-tabs');
  const tabs = [...tabBar.querySelectorAll('[data-tab]')];
  let board = load();
  let tab = 'worth';

  const damageOf = (id) => arena.totalDamage(id);
  const learnerIds = people.map(({ id }) => id).filter((id) => learners.has(id));
  const worthOf = (id) => netWorth(id, { ledger, bank, estate });
  const intellectOf = (id) => intellectEarned(id, ledger);
  const diamondOf = (id) => diamondsEarned(id, ledger);
  const everyoneIds = people.map(({ id }) => id);

  function standings(score, previous, ids = everyoneIds) {
    const before = new Map((previous ?? []).map((row) => [row.id, row.score]));
    const rows = ids.map((id) => ({ id, score: score(id) })).sort((a, b) => b.score - a.score);
    rows.forEach((row, i) => {
      row.rank = i + 1;
      row.prev = before.get(row.id) ?? null;
    });
    return rows;
  }

  const certsOf = (id) => certify.certifiedTotal(id);
  const lanternsOf = (id) => lanterns.totalOf(id);
  const fireworksOf = (id) => fireworks.totalOf(id);
  const boarOf = (id) => boarHunt.totalOf(id);

  function dayBase(kind, base, latest, ids, score, day) {
    const marked = dayStart.rows(day, kind);
    if (marked) return { day, rows: marked };
    if (base?.day === day) return base;
    const rows = latest ?? ids.map((id) => ({ id, score: score(id) }));
    return { day, rows: rows.map(({ id, score }) => ({ id, score })) };
  }

  const certsBaseFor = (day) => dayBase('certs', board?.certsBase, board?.certs, learnerIds, certsOf, day);
  const worthBaseFor = (day) => dayBase('worth', board?.worthBase, board?.rows, everyoneIds, worthOf, day);
  const intellectBaseFor = (day) => dayBase('intellect', board?.intellectBase, board?.intellect, learnerIds, intellectOf, day);
  const diamondBaseFor = (day) => dayBase('diamond', board?.diamondBase, board?.diamond, learnerIds, diamondOf, day);
  const arenaBaseFor = (day) => dayBase('arena', board?.arenaBase, board?.arenaVersion === arena.version ? board.arena : null, learnerIds, damageOf, day);
  const lanternBaseFor = (day) => dayBase('lantern', board?.lanternBase, board?.lantern, learnerIds, lanternsOf, day);
  const fireworksBaseFor = (day) => dayBase('fireworks', board?.fireworksBase, board?.fireworksTotal, learnerIds, fireworksOf, day);
  const boarBaseFor = (day) => dayBase('boar', board?.boarBase, board?.boar, learnerIds, boarOf, day);

  const learnersOnly = (rows) => !!rows?.every(({ id }) => learners.has(id));
  const arenaFresh = (previous) => previous?.arenaSettled === arena.settledAt && previous.arenaVersion === arena.version && learnersOnly(previous.arena);
  const lanternSettled = (rows) => lanterns.active(now()) || rows.every(({ id, score }) => lanternsOf(id) === score);
  const lanternFresh = (previous) => previous?.lanternDay === lanternCheckpoint(now()).day && learnersOnly(previous.lantern) && lanternSettled(previous.lantern);

  function sinceDayStart(rows, base) {
    const before = new Map(base.rows.map((row) => [row.id, row.score]));
    return rows.map((row) => {
      const start = before.get(row.id);
      return { ...row, prev: start <= row.score ? start : null };
    });
  }

  function lanternBoard(previous, day) {
    const lanternBase = lanternBaseFor(day);
    if (lanternFresh(previous)) return { lantern: sinceDayStart(previous.lantern, lanternBase), lanternBase, lanternDay: previous.lanternDay, lanternAt: previous.lanternAt };
    const checkpoint = lanternCheckpoint(now());
    return { lantern: sinceDayStart(standings(lanternsOf, null, learnerIds), lanternBase), lanternBase, lanternDay: checkpoint.day, lanternAt: checkpoint.at };
  }

  const fireworksFresh = (previous) => previous?.fireworksDay === fireworksCheckpoint(now()).day && previous.fireworksSettled === fireworks.lastDay && learnersOnly(previous.fireworksTotal);

  function fireworksBoard(previous, day) {
    const fireworksBase = fireworksBaseFor(day);
    if (fireworksFresh(previous)) return { fireworksTotal: sinceDayStart(previous.fireworksTotal, fireworksBase), fireworksBase, fireworksDay: previous.fireworksDay, fireworksAt: previous.fireworksAt, fireworksSettled: previous.fireworksSettled };
    const checkpoint = fireworksCheckpoint(now());
    return { fireworksTotal: sinceDayStart(standings(fireworksOf, null, learnerIds), fireworksBase), fireworksBase, fireworksDay: checkpoint.day, fireworksAt: checkpoint.at, fireworksSettled: fireworks.lastDay };
  }

  function arenaBoard(previous, day) {
    const arenaBase = arenaBaseFor(day);
    const rows = arenaFresh(previous) ? previous.arena : standings(damageOf, null, learnerIds);
    return { arena: sinceDayStart(rows, arenaBase), arenaBase, arenaVersion: arena.version, arenaSettled: arena.settledAt };
  }

  const boarFresh = (previous) => previous?.boarSettled === boarHunt.settledAt && learnersOnly(previous.boar);

  function boarBoard(previous, day) {
    const boarBase = boarBaseFor(day);
    const rows = boarFresh(previous) ? previous.boar : standings(boarOf, null, learnerIds);
    return { boar: sinceDayStart(rows, boarBase), boarBase, boarSettled: boarHunt.settledAt };
  }

  const eventBoards = (day) => ({ ...arenaBoard(board, day), ...lanternBoard(board, day), ...fireworksBoard(board, day), ...boarBoard(board, day) });

  function snapshot({ slot, at }) {
    const certsBase = certsBaseFor(dayOf(at));
    const worthBase = worthBaseFor(dayOf(at));
    const intellectBase = intellectBaseFor(dayOf(at));
    const diamondBase = diamondBaseFor(dayOf(at));
    board = { ...eventBoards(dayOf(at)), slot, at, dayMark: dayStart.day, rows: standings(worthOf, worthBase.rows), worthBase, intellect: standings(intellectOf, intellectBase.rows, learnerIds), intellectAt: now(), intellectBase, diamond: standings(diamondOf, diamondBase.rows, learnerIds), diamondBase, certs: standings(certsOf, certsBase.rows, learnerIds), certsBase };
    save();
  }

  function save() {
    try {
      writeGameItem(KEY, JSON.stringify(board));
    } catch {}
  }

  const outdated = (rows, score) => rows.some((row) => score(row.id) !== row.score);
  const liveChanged = () => outdated(board.certs, certsOf) || outdated(board.diamond, diamondOf);

  function refresh() {
    board = { ...board, ...eventBoards(dayOf(board.at)), certs: standings(certsOf, board.certsBase.rows, learnerIds), diamond: standings(diamondOf, board.diamondBase.rows, learnerIds) };
    save();
  }

  function refreshIntellect() {
    board = { ...board, intellect: standings(intellectOf, board.intellectBase.rows, learnerIds), intellectAt: now() };
    save();
  }

  const scoreCell = {
    worth: (worth) => richSpan(worth < 0 ? 'rank-worth debt' : 'rank-worth', coins(worth)),
    certs: (count) => el('span', 'rank-worth', `🎓 ${amount(count)}`),
    intellect: (count) => el('span', 'rank-worth', `💡 ${amount(count)}`),
    diamond: (count) => el('span', 'rank-worth', `💎 ${amount(count)}`),
    arena: (count) => el('span', 'rank-worth', `⚔️ ${amount(count)}`),
    lantern: (count) => el('span', 'rank-worth', `🏮 ${amount(count)}`),
    fireworks: (count) => el('span', 'rank-worth', `🎆 ${amount(count)}`),
    boar: (count) => el('span', 'rank-worth', `🐗 ${amount(count)}`),
  };

  function nameButton(id) {
    const node = el('button', 'rank-name', `${names.get(id) ?? 'người khác'}${id === arena.champions[0]?.id ? ' ⚔️' : ''}`);
    node.type = 'button';
    node.dataset.id = id;
    return node;
  }

  function row({ id, score, rank, prev }) {
    const item = el('li', id === PLAYER ? 'rank-row mine' : 'rank-row');
    const change = Number.isFinite(prev) ? score - prev : 0;
    item.append(
      el('span', 'rank-place', placeText(rank)),
      nameButton(id),
      scoreCell[tab](score),
      el('span', change > 0 ? 'rank-trend up' : change < 0 ? 'rank-trend down' : 'rank-trend', change > 0 ? `+${amount(change)}` : change < 0 ? `-${amount(-change)}` : ''),
    );
    return item;
  }

  function centerTab(behavior) {
    const node = tabs.find((item) => item.dataset.tab === tab);
    tabBar.scrollTo({ left: node.offsetLeft - (tabBar.clientWidth - node.offsetWidth) / 2, behavior });
  }

  function render() {
    for (const node of tabs) node.setAttribute('aria-selected', String(node.dataset.tab === tab));
    const pick = { certs: board.certs, intellect: board.intellect, diamond: board.diamond, arena: board.arena.filter((entry) => entry.score > 0), lantern: board.lantern.filter((entry) => entry.score > 0), fireworks: board.fireworksTotal.filter((entry) => entry.score > 0), boar: board.boar.filter((entry) => entry.score > 0) };
    const rows = (pick[tab] ?? board.rows).filter((entry) => names.has(entry.id));
    list.replaceChildren(...(rows.length ? rows.map(row) : [el('li', 'rank-empty', 'Chưa có nhà vô địch.')]));
    const times = { intellect: board.intellectAt ?? board.at, arena: board.arenaSettled, lantern: board.lanternAt, fireworks: board.fireworksAt, boar: board.boarSettled };
    const at = LIVE_TABS.has(tab) ? now() : tab in times ? times[tab] : board.at;
    stamp.textContent = Number.isFinite(at) ? `Cập nhật lúc ${clockText(at)}` : '';
  }

  function showTab() {
    if (tab === 'intellect') refreshIntellect();
    render();
  }

  function update() {
    const checkpoint = latestCheckpoint(now());
    const learnerBoardsFresh = learnersOnly(board?.certs) && learnersOnly(board?.intellect) && learnersOnly(board?.diamond);
    if (board?.slot !== checkpoint.slot || (board.dayMark ?? null) !== dayStart.day || !learnerBoardsFresh) snapshot(checkpoint);
    else if (!arenaFresh(board) || !lanternFresh(board) || !fireworksFresh(board) || !boarFresh(board) || liveChanged()) refresh();
    else return;
    if (dialog.open) render();
  }

  update();
  setInterval(update, CHECK_MS);
  const button = document.getElementById('rankBtn');
  button.addEventListener('click', () => {
    update();
    showTab();
    dialog.showModal();
    centerTab('auto');
  });
  button.addEventListener('pointerup', () => button.blur());
  for (const node of tabs) {
    node.addEventListener('click', () => {
      tab = node.dataset.tab;
      showTab();
      centerTab('smooth');
    });
  }
  list.addEventListener('click', (event) => {
    const name = event.target.closest('.rank-name');
    if (name) onPick(name.dataset.id);
  });
  closable(dialog);
}
