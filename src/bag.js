import { paintIcon } from './itemArt.js';
import { ITEMS } from './inventory.js';
import { ENERGY, MONEY, PRODUCE_MEAL, SNACKS } from './config.js';
import { dayOf, gameNow } from './clock.js';
import { amount } from './format.js';
import { GOLD_HTML } from './goldArt.js';

const TAB_KEY = 'langsch.bagTab';
const COLUMNS = 5;
const MIN_SLOTS = 20;
const TICKET_TAB = 'ticket';
const TICKET_REFRESH_MS = 3000;
const TABS = [
  { key: 'seed', icon: '🌱', label: 'Hạt giống', kinds: ['seed'], empty: 'Chưa có hạt giống. Ra tiệm buôn mua nhé!' },
  { key: 'produce', icon: '🥬', label: 'Nông sản', kinds: ['produce'], empty: 'Chưa thu hoạch được gì.' },
  { key: 'fish', icon: '🐟', label: 'Cá & thú rừng', kinds: ['fish', 'game'], empty: 'Chưa câu hay bắt được con nào.' },
  { key: 'food', icon: '🍱', label: 'Đồ ăn', kinds: ['snack', 'energy'], empty: 'Chưa có đồ ăn mang theo.' },
  { key: 'tools', icon: '🎣', label: 'Đồ nghề', kinds: ['gear', 'fertilizer'], empty: 'Chưa có đồ nghề.' },
  { key: TICKET_TAB, icon: '🎫', label: 'Vé', kinds: [], empty: 'Chưa có vé nào.' },
];

function loadTab(tabs) {
  try {
    const saved = localStorage.getItem(TAB_KEY);
    if (tabs.some((tab) => tab.key === saved)) return saved;
  } catch {}
  return tabs[0].key;
}

function slotNode(id, item, label, selected) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'bag-slot filled';
  node.dataset.id = id;
  node.setAttribute('aria-label', label);
  node.setAttribute('aria-pressed', String(selected));
  const icon = document.createElement('span');
  icon.className = 'bag-slot-icon';
  icon.setAttribute('aria-hidden', 'true');
  paintIcon(icon, item);
  node.append(icon);
  return node;
}

function filledSlot(id, value, selected) {
  const node = slotNode(id, ITEMS[id], `${ITEMS[id].name}: ${value}`, selected);
  const count = document.createElement('span');
  count.className = 'bag-slot-count';
  count.setAttribute('aria-hidden', 'true');
  count.textContent = value > 999 ? '999+' : String(value);
  node.append(count);
  return node;
}

function emptySlot() {
  const node = document.createElement('span');
  node.className = 'bag-slot';
  node.setAttribute('aria-hidden', 'true');
  return node;
}

export function createBag(purse, { tickets = null } = {}) {
  const button = document.getElementById('bagBtn');
  const panel = document.getElementById('bagPanel');
  const veil = document.getElementById('bagVeil');
  const close = document.getElementById('bagClose');
  const tabBar = panel.querySelector('.bag-tabs');
  const slots = document.getElementById('bagSlots');
  const category = document.getElementById('bagCategory');
  const info = document.getElementById('bagInfo');
  const wallet = document.getElementById('walletAmount');
  const walletPill = document.getElementById('wallet');
  document.getElementById('walletGold').innerHTML = GOLD_HTML;
  const shownTabs = tickets ? TABS : TABS.filter((tab) => tab.key !== TICKET_TAB);
  let current = loadTab(shownTabs);
  let held = [];
  let selected = null;
  let hovered = null;
  let energyQty = 1;

  const entriesOf = (tab) => (tab.key === TICKET_TAB ? held : tab.kinds.flatMap((kind) => purse.entries(kind)));
  const ticketOf = (id) => held.find((ticket) => ticket.id === id) ?? null;
  const owned = (id) => !!ticketOf(id) || purse.count(id) > 0;
  const currentTab = () => TABS.find((item) => item.key === current);

  const tabs = shownTabs.map((tab) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'bag-tab';
    node.setAttribute('role', 'tab');
    node.id = `bagTab-${tab.key}`;
    node.setAttribute('aria-controls', 'bagSlots');
    node.setAttribute('aria-label', tab.label);
    node.title = tab.label;
    node.textContent = tab.icon;
    node.addEventListener('click', () => {
      if (current === tab.key) return;
      current = tab.key;
      selected = null;
      energyQty = 1;
      hovered = null;
      try {
        localStorage.setItem(TAB_KEY, current);
      } catch {}
      render();
    });
    tabBar.append(node);
    return { tab, node };
  });

  function renderInfo() {
    const id = hovered ?? selected;
    const ticket = ticketOf(id);
    if (ticket) {
      info.classList.remove('muted');
      info.replaceChildren(ticket.name, ...ticket.lines.map(ticketLine));
      return;
    }
    const value = id ? purse.count(id) : 0;
    info.classList.toggle('muted', !id);
    if (id && value > 0) {
      if (id === 'energy') {
        info.textContent = `${ITEMS[id].icon} × ${value} ${ITEMS[id].unit}`;
        if (id === selected) info.append(...energyControls());
        return;
      }
      const casts = purse.castsLeft(id);
      if (casts !== Infinity) {
        info.textContent = `${ITEMS[id].name} · còn ${casts} lần câu`;
        return;
      }
      const meal = mealOf(id);
      info.textContent = [`${ITEMS[id].name} × ${value}`, ...(meal?.notes ?? [])].join(' · ');
      if (meal && id === selected) info.append(eatButton(meal));
      return;
    }
    info.textContent = entriesOf(currentTab()).length ? '' : currentTab().empty;
  }

  function ticketLine(text) {
    const node = document.createElement('span');
    node.className = 'bag-ticket-line';
    node.textContent = text;
    return node;
  }

  function mealOf(id) {
    const snack = SNACKS[ITEMS[id].snack];
    if (snack) {
      return {
        notes: [`+${snack.energy}${ITEMS.energy.icon}`],
        ready: () => !purse.full,
        eat: () => purse.take(id, 1) && purse.addEnergy(snack.energy),
      };
    }
    const energy = PRODUCE_MEAL.energy[id];
    if (!energy) return null;
    const today = dayOf(gameNow());
    return {
      notes: [`+${energy}${ITEMS.energy.icon}`, `hôm nay ${purse.produceEaten(today)}/${PRODUCE_MEAL.perDay}`],
      ready: () => !purse.full && purse.produceRoom(dayOf(gameNow())) >= energy,
      eat: () => purse.eatProduce(id, dayOf(gameNow())),
    };
  }

  function eatButton({ ready, eat }) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'bag-eat';
    node.textContent = 'Ăn';
    node.disabled = !ready();
    node.addEventListener('click', () => {
      if (ready()) eat();
    });
    return node;
  }

  const energyRoom = () => Math.max(1, Math.min(purse.count('energy'), Math.floor(ENERGY.max - purse.energy)));

  function stepButton(label, text, step) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'bag-step';
    node.textContent = text;
    node.setAttribute('aria-label', label);
    node.disabled = step < 0 ? energyQty <= 1 : energyQty >= energyRoom();
    node.addEventListener('click', () => {
      energyQty = Math.max(1, Math.min(energyRoom(), energyQty + step));
      renderInfo();
    });
    return node;
  }

  function energyControls() {
    energyQty = Math.min(energyQty, energyRoom());
    const stepper = document.createElement('span');
    stepper.className = 'bag-qty';
    const qty = document.createElement('b');
    qty.textContent = String(energyQty);
    stepper.append(stepButton('Bớt', '−', -1), qty, stepButton('Thêm', '+', 1));
    const eat = document.createElement('button');
    eat.type = 'button';
    eat.className = 'bag-eat';
    eat.textContent = 'Ăn';
    eat.disabled = purse.full;
    eat.addEventListener('click', () => {
      selected = null;
      purse.eatEnergy(energyQty);
      render();
    });
    return [stepper, eat];
  }

  function renderWallet() {
    wallet.textContent = amount(purse.money);
    walletPill.title = `Tiền: ${amount(purse.money)} ${MONEY.name}`;
  }

  function render() {
    held = tickets?.() ?? [];
    const tab = currentTab();
    category.textContent = ` · ${tab.label}`;
    for (const { tab: item, node } of tabs) {
      const active = item.key === current;
      node.setAttribute('aria-selected', String(active));
      node.tabIndex = active ? 0 : -1;
      node.classList.toggle('empty', entriesOf(item).length === 0);
      if (active) slots.setAttribute('aria-labelledby', node.id);
    }
    const entries = entriesOf(tab);
    if (selected && !owned(selected)) selected = null;
    if (hovered && !owned(hovered)) hovered = null;
    const total = Math.max(MIN_SLOTS, Math.ceil(entries.length / COLUMNS) * COLUMNS);
    const nodes =
      tab.key === TICKET_TAB
        ? entries.map((ticket) => slotNode(ticket.id, ticket, ticket.name, ticket.id === selected))
        : entries.map(([id, value]) => filledSlot(id, value, id === selected));
    while (nodes.length < total) nodes.push(emptySlot());
    slots.replaceChildren(...nodes);
    renderInfo();
  }

  slots.addEventListener('click', (event) => {
    const node = event.target.closest('.bag-slot.filled');
    if (!node) return;
    selected = selected === node.dataset.id ? null : node.dataset.id;
    energyQty = 1;
    for (const slot of slots.querySelectorAll('.bag-slot.filled')) slot.setAttribute('aria-pressed', String(slot.dataset.id === selected));
    renderInfo();
  });
  slots.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    const id = event.target.closest('.bag-slot.filled')?.dataset.id ?? null;
    if (id === hovered) return;
    hovered = id;
    renderInfo();
  });
  slots.addEventListener('pointerleave', () => {
    if (!hovered) return;
    hovered = null;
    renderInfo();
  });

  function setOpen(open) {
    if (open) render();
    else hovered = null;
    panel.hidden = !open;
    veil.hidden = !open;
    document.body.classList.toggle('bag-open', open);
    button.classList.toggle('active', open);
    button.setAttribute('aria-expanded', String(open));
    if (open) close.focus({ preventScroll: true });
  }

  button.addEventListener('click', () => setOpen(panel.hidden));
  button.addEventListener('pointerup', () => button.blur());
  close.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) setOpen(false);
  });
  if (tickets) {
    setInterval(() => {
      if (!panel.hidden && JSON.stringify(tickets()) !== JSON.stringify(held)) render();
    }, TICKET_REFRESH_MS);
  }
  renderWallet();
  purse.onChange((detail) => {
    renderWallet();
    if (!panel.hidden) render();
    if (detail.money) {
      walletPill.classList.remove('bump');
      void walletPill.offsetWidth;
      walletPill.classList.add('bump');
    }
    if (!(detail.amount > 0)) return;
    button.classList.remove('bump');
    void button.offsetWidth;
    button.classList.add('bump');
  });
}
