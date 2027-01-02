import { PET } from './config.js';
import { closable, el } from './dialog.js';
import { elementChip } from './elementChip.js';
import { ITEMS, stoneId } from './inventory.js';
import { pets } from './petHome.js';
import { FORM_NEEDS, LINES, expNeeded, heartLevel, isFinal, lineOf, raiseCost } from './petRules.js';
import { coins } from './format.js';
import { meter, plain } from './petMeters.js';
import { heartRow, starText } from './petPanel.js';
import { petStats } from './petDuel.js';
import { starOdds, topStar } from './petStars.js';
import { bySpare, petTile } from './petTile.js';
import { TREE_NODES, perkShare, treeNode, treeSpent } from './petTree.js';

const { exp: EXP } = PET;
const TABS = [
  { key: 'evolve', icon: '✨', name: 'Tiến hóa' },
  { key: 'miles', icon: '🏅', name: 'Các cấp' },
  { key: 'tree', icon: '🌳', name: 'Kỹ năng' },
  { key: 'star', icon: '⭐', name: 'Nâng sao' },
  { key: 'bond', icon: '💗', name: 'Độ thân' },
];
const EVOLVE_LEVELS = new Set(Object.values(FORM_NEEDS).map(({ lv }) => lv));
const FORM_NAME = { cub: 'Nhỏ', grown: 'Lớn', fierce: 'Hầm hố', spirit: 'Linh thú', warlord: 'Chiến thần', celestial: 'Thần thú', overlord: 'Ma vương', divine: 'Thánh thú' };
const KIN = { fierce: '🔥 Hầm hố', spirit: '✨ Linh thú' };
const PERK_TEXT = { hp: 'Máu', attack: 'Sức đánh', armor: 'Giảm đòn' };
const EFFECT_TEXT = { burn: '🔥 Bỏng', weak: '💢 Suy yếu', stun: '💫 Choáng', dodge: '🌀 Né đòn', shield: '🛡️ Che chắn', heal: '💚 Hồi máu' };
const HOLD = { wait: 400, every: 110 };
const percent = (share) => `${plain(share * 100)}%`;

export function createPetComputer({ purse, portrait, sounds = null, altar, busy = () => false }) {
  const dialog = document.getElementById('petComputerDialog');
  const team = document.getElementById('petComputerTeam');
  const tabs = document.getElementById('petComputerTabs');
  const screen = document.getElementById('petComputerScreen');
  const foot = document.getElementById('petComputerFoot');
  closable(dialog);
  let tab = TABS[0].key;
  let chosen = null;
  let tipped = null;
  let picked = TREE_NODES[0].id;
  let sure = false;
  let starred = null;
  let mates = null;

  const card = el('div', 'pt-card');
  const cardIcon = el('span', 'pt-card-icon');
  const cardFacts = el('div', 'pt-facts');
  const cardTrack = el('div', 'pt-track');
  const raise = el('button', 'pt-raise');
  raise.type = 'button';
  card.append(cardIcon, cardFacts, raise, cardTrack);
  let holdTimer = 0;
  let held = false;

  function raisePicked() {
    const pet = shownPet(pets.list(purse.id));
    if (!dialog.open || !pet || !pets.raiseNode(purse.id, pet.no, picked)) return false;
    sounds?.pop();
    refresh();
    return true;
  }

  function repeatRaise() {
    held = true;
    if (raisePicked()) holdTimer = setTimeout(repeatRaise, HOLD.every);
  }

  const stopHold = () => clearTimeout(holdTimer);
  raise.addEventListener('pointerdown', (event) => {
    stopHold();
    held = false;
    if (event.button === 0) holdTimer = setTimeout(repeatRaise, HOLD.wait);
  });
  raise.addEventListener('click', () => {
    if (!held) raisePicked();
    held = false;
  });
  raise.addEventListener('contextmenu', (event) => event.preventDefault());
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, stopHold);
  dialog.addEventListener('close', stopHold);

  const shownPet = (mine) => mine.find(({ no }) => no === chosen) ?? mine.find(({ lead }) => lead) ?? mine[0];

  screen.addEventListener('click', (event) => {
    if (tipped && !event.target.closest('.pc-node')) showTip(null);
  });

  const tabNodes = TABS.map(({ key, icon, name }) => {
    const node = el('button', 'pc-tab');
    node.type = 'button';
    node.setAttribute('role', 'tab');
    node.append(el('span', '', icon), el('span', '', name));
    node.addEventListener('click', () => {
      tab = key;
      tipped = null;
      sure = false;
      starred = null;
      mates = null;
      render();
    });
    return { key, node };
  });
  tabs.append(...tabNodes.map(({ node }) => node));

  function picture(pet, className) {
    const frame = el('span', className);
    const art = portrait(pet);
    if (art) {
      const img = el('img');
      img.src = art;
      img.alt = '';
      img.draggable = false;
      frame.append(img);
    }
    return frame;
  }

  function teamCard(pet, current) {
    const node = el('button', 'pc-pet');
    node.type = 'button';
    node.setAttribute('aria-pressed', String(pet.no === current.no));
    const facts = el('span', 'pc-pet-facts');
    const maxed = pet.lv >= EXP.most;
    const need = expNeeded(maxed ? EXP.most - 1 : pet.lv);
    const line = lineOf(pet.form);
    const kin = el('span', 'pc-kin');
    kin.append(pet.element ? elementChip(pet.element) : el('span', 'pc-pet-mark', '🌱'));
    if (line) kin.append(el('span', 'pc-pet-mark', KIN[line[0]].split(' ')[0]), FORM_NAME[line[0]]);
    else if (pet.element) kin.append(el('span', 'pc-pet-slim', FORM_NAME[pet.form]));
    else kin.append('Chưa thức tỉnh');
    const level = el('span', 'pc-pet-level');
    level.append(el('span', '', `Lv ${pet.lv}`));
    if (!maxed) level.append(el('span', 'pc-pet-mark', ' · '), el('span', '', `${plain(pet.exp)}/${need}`), el('span', 'pc-pet-mark', ' exp'));
    else level.append(el('span', 'pc-pet-slim pc-max', 'MAX'), el('span', 'pc-pet-slim', `${need}/${need}`));
    const bar = meter(pet.expShare, 'thin');
    if (maxed) bar.classList.add('pc-pet-slim', 'pc-bar-max');
    facts.append(el('b', '', pet.name), level, bar);
    facts.append(el('span', 'pc-stars', starText(pet.stars)), kin);
    node.append(picture(pet, 'pc-pet-face'), facts);
    node.addEventListener('click', () => {
      chosen = pet.no;
      tipped = null;
      sure = false;
      starred = null;
      mates = null;
      render();
    });
    return node;
  }

  function needs(pet, form, passed) {
    const list = el('span', 'pc-needs');
    const chip = (text, done) => list.append(el('span', passed || done ? 'pc-need done' : 'pc-need', text));
    const { bond, lv } = FORM_NEEDS[form];
    const hearts = heartLevel(bond);
    chip(`💗 ${Math.min(hearts, Math.floor(pet.hearts))}/${hearts}`, pet.hearts >= hearts);
    chip(`Lv ${Math.min(lv, pet.lv)}/${lv}`, pet.lv >= lv);
    for (const [stone, count] of Object.entries(PET.evolveCost[form])) {
      const { icon } = ITEMS[stoneId(stone)];
      const held = purse.count(stoneId(stone));
      chip(passed ? `${icon} ${count}` : `${icon} ${Math.min(held, count)}/${count}`, held >= count);
    }
    return list;
  }

  function formNode(pet, form, passed) {
    const reached = passed.includes(form);
    const node = el('button', `pc-node${form === pet.form ? ' now' : reached ? ' past' : ''}`);
    node.type = 'button';
    node.append(picture({ ...pet, form }, 'pc-node-face'), el('b', '', FORM_NAME[form]));
    if (!FORM_NEEDS[form]) return node;
    const tip = el('span', 'pc-tip');
    tip.setAttribute('role', 'tooltip');
    tip.append(needs(pet, form, reached));
    node.append(tip);
    node.setAttribute('aria-expanded', 'false');
    node.addEventListener('click', () => showTip(tipped === form ? null : form));
    node.dataset.form = form;
    return node;
  }

  function showTip(form) {
    tipped = form;
    for (const node of screen.querySelectorAll('.pc-node[data-form]')) {
      const open = node.dataset.form === form;
      node.setAttribute('aria-expanded', String(open));
      const tip = node.querySelector('.pc-tip');
      tip.classList.toggle('show', open);
      if (!open) continue;
      tip.style.setProperty('--shift', '0px');
      const box = tip.getBoundingClientRect();
      const frame = screen.getBoundingClientRect();
      const over = Math.max(0, frame.left + 8 - box.left) - Math.max(0, box.right - frame.right + 8);
      tip.style.setProperty('--shift', `${Math.round(over)}px`);
      screen.scrollTop += Math.max(0, tip.getBoundingClientRect().bottom + 12 - frame.bottom);
    }
  }

  const link = (lit) => el('span', lit ? 'pc-link lit' : 'pc-link');

  function evolvePage(pet) {
    const line = lineOf(pet.form);
    const order = ['cub', 'grown', ...(line ?? [])];
    const passed = order.slice(0, order.indexOf(pet.form) + 1);
    const tree = el('div', 'pc-tree');
    const root = el('div', 'pc-root');
    root.append(formNode(pet, 'cub', passed), link(passed.includes('grown')), formNode(pet, 'grown', passed));
    const fork = el('div', 'pc-fork');
    const limbs = el('div', 'pc-limbs');
    for (const [branch, forms] of Object.entries(LINES)) {
      const taken = line === forms;
      fork.append(el('span', `pc-arm ${branch}${taken ? ' lit' : ''}`));
      const limb = el('div', `pc-limb ${branch}`);
      const row = el('div', 'pc-limb-row');
      forms.forEach((form, i) => row.append(...(i ? [link(passed.includes(form))] : []), formNode(pet, form, passed)));
      limb.append(row);
      limbs.append(limb);
    }
    fork.classList.toggle('lit', !!line);
    tree.append(root, fork, limbs);
    return [tree];
  }

  function wideButton(text, disabled, press) {
    const node = el('button', 'evolve-button', text);
    node.type = 'button';
    node.disabled = disabled;
    node.addEventListener('click', press);
    return node;
  }

  const joinButton = (pet) =>
    wideButton('Dắt theo', busy() || pet.inCare, () => {
      if (busy() || !pets.lead(purse.id, pet.no)) return;
      sounds?.pop();
      refresh();
    });

  function evolveButton() {
    const ready = !!pets.evolveNeeds(purse)?.ready;
    return wideButton(ready && !altar.near() ? '📍 Tới đài tiến hóa' : '✨ Tiến hóa', !ready || busy(), () => {
      dialog.close();
      if (altar.near()) altar.evolve();
      else altar.go();
    });
  }

  function raiseButton(pet) {
    const { need, have, ready } = pets.raiseNeeds(purse, pet.no);
    return wideButton(`⬆️ Lên Lv ${pet.lv + 1} · ${ITEMS[stoneId('evolve')].icon} ${Math.min(have, need)}/${need}`, !ready, () => {
      if (pets.raise(purse, pet.no)) sounds?.correct();
      refresh();
    });
  }

  function milestones(pet) {
    const grid = el('div', 'pc-miles');
    if (pet.lv >= EXP.most) return el('p', 'pc-done', 'Bé đã lên hết các cấp.');
    for (let lv = pet.lv + 1; lv <= EXP.most; lv++) {
      const state = lv === pet.lv + 1 ? ' next' : '';
      const node = el('span', `pc-mile${state}`);
      node.append(el('b', '', `Lv ${lv}`), el('span', '', `${expNeeded(lv - 1)} exp · ${ITEMS[stoneId('evolve')].icon} ${raiseCost(lv - 1)}`));
      if (EVOLVE_LEVELS.has(lv)) node.append(el('span', 'pc-mile-note', '✨ Tiến hóa'));
      grid.append(node);
    }
    return grid;
  }

  function treeButton(pet, { id, kind, icon, points, full, shut, need, ready }) {
    const node = el('button', `pt-node ${kind}${points ? ' lit' : ''}${full ? ' full' : ''}${shut ? ' shut' : need ? ' wait' : ''}${ready ? ' ready' : ''}`);
    node.type = 'button';
    node.setAttribute('aria-pressed', String(picked === id));
    node.append(el('span', 'pt-icon', icon), el('span', 'pt-count', `${points}/${PET.tree.most}`));
    node.addEventListener('click', () => {
      picked = id;
      refresh();
    });
    return node;
  }

  function treeColumn(pet, id) {
    const column = el('div', 'pt-column');
    column.append(treeButton(pet, treeNode(pet, id)));
    const perk = TREE_NODES.find(({ from, kind }) => from === id && kind === 'perk');
    if (!perk) return column;
    const node = treeNode(pet, perk.id);
    column.append(el('span', node.need || node.shut ? 'pt-hang' : 'pt-hang lit'), treeButton(pet, node));
    return column;
  }

  const gateText = ({ otherLine, shut, unlock, line, need }, pet) => {
    if (otherLine) return `🔒 Chỉ nhánh ${KIN[line]}`;
    if (shut) return `🔒 ${unlock || KIN[line]}`;
    return need ? `🔒 ${treeNode(pet, need).name} ${PET.tree.open} điểm` : '';
  };

  function nodeCard(pet) {
    const node = treeNode(pet, picked);
    const gain = (points) => `+${percent(node.kind === 'skill' ? PET.tree.perPoint * points : perkShare(node.stat, points))}`;
    const traits = el('span', 'pt-traits');
    traits.append(el('span', '', node.kind === 'skill' ? `Uy lực ${node.power}` : PERK_TEXT[node.stat]));
    if (node.effect) traits.append(el('span', 'pt-effect', EFFECT_TEXT[node.effect]));
    cardIcon.textContent = node.icon;
    cardFacts.replaceChildren(el('b', '', node.name), traits);
    const pips = el('span', 'pt-pips');
    pips.append(...Array.from({ length: PET.tree.most }, (_, i) => el('i', i < node.points ? 'on' : '')));
    const gate = gateText(node, pet);
    const note = el('span', gate ? 'pt-note gate' : 'pt-note', gate || gain(node.points));
    if (!gate && !node.full) note.append(' → ', el('b', '', gain(node.points + 1)));
    cardTrack.replaceChildren(pips, note);
    raise.disabled = !node.ready;
    raise.replaceChildren(el('b', '', node.full ? 'Tối đa' : '+1'), el('span', '', `còn ${pet.treeLeft}`));
    return card;
  }

  function washButton(pet) {
    const { price } = PET.tree.wash;
    const held = purse.count(stoneId('wash'));
    const { icon } = ITEMS[stoneId('wash')];
    const node = el('button', sure ? 'pt-wash sure' : 'pt-wash', held ? (sure ? 'Tẩy thật?' : `${icon} ×${held} Tẩy điểm`) : `${icon} Mua ${coins(price)}`);
    node.type = 'button';
    node.disabled = held ? !treeSpent(pet.tree) : purse.money < price;
    node.addEventListener('click', () => {
      if (!held) {
        if (pets.buyWash(purse)) sounds?.pop();
      } else if (sure) {
        if (pets.wash(purse, pet.no)) sounds?.pop();
        sure = false;
      } else sure = true;
      refresh();
    });
    return node;
  }

  function treePage(pet) {
    const line = lineOf(pet.form);
    const has = (id) => (pet.tree[id] ?? 0) >= PET.tree.open;
    const head = el('div', 'pt-head');
    const left = el('span', 'pt-left');
    left.append('Điểm kỹ năng ', el('b', '', String(pet.treeLeft)));
    head.append(left, washButton(pet));
    const tree = el('div', 'pc-tree pt-tree');
    const root = el('div', 'pc-root');
    root.append(treeColumn(pet, 'basic'), link(has('basic')), treeColumn(pet, 'second'), link(has('second')), treeColumn(pet, 'third'));
    const fork = el('div', 'pc-fork');
    const limbs = el('div', 'pc-limbs');
    for (const [branch, forms] of Object.entries(LINES)) {
      const taken = line === forms;
      fork.append(el('span', `pc-arm ${branch}${taken && has('third') ? ' lit' : ''}`));
      const row = el('div', 'pc-limb-row');
      forms.forEach((form, i) => row.append(...(i ? [link(has(forms[i - 1]))] : []), treeColumn(pet, form)));
      const limb = el('div', `pc-limb ${branch}${line && !taken ? ' barred' : ''}`);
      limb.append(row);
      limbs.append(limb);
    }
    fork.classList.toggle('lit', !!line && has('third'));
    tree.append(root, fork, limbs);
    return [head, tree];
  }

  function bondPage(pet) {
    const head = el('div', 'pc-level');
    const text = el('div', 'pc-level-row');
    const hearts = heartRow();
    hearts.show(pet.hearts);
    const next = PET.levels[pet.level + 1];
    text.append(hearts.row, el('span', '', next ? `${plain(pet.bond)}/${next}` : 'Thân nhất rồi'));
    head.append(text, meter(next ? (pet.bond - PET.levels[pet.level]) / (next - PET.levels[pet.level]) : 1, 'rose'));
    const list = el('div', 'pc-sources');
    const ways = [
      ['🍖', 'Cho ăn', `+${plain(PET.feedBond * 10)} cho mỗi 10% no`],
      ['🤚', 'Vuốt ve', `+${PET.strokeBond} mỗi lần · ${PET.strokes} lần một ngày`],
      ['📖', 'Học cùng bé', `+${plain(PET.studyBond * 10)} mỗi 10 phút · tối đa ${PET.studyBondCap} một ngày`],
      ['😿', 'Để bé đói lả', 'Độ thân giảm dần'],
    ];
    for (const [icon, name, gain] of ways) {
      const row = el('div', 'pc-source');
      const facts = el('span', 'pc-source-facts');
      facts.append(el('b', '', name), el('span', 'pc-dim', gain));
      row.append(el('span', 'pc-source-icon', icon), facts);
      list.append(row);
    }
    return [head, list];
  }

  function material(icon, name, { have, need }) {
    const node = el('div', have >= need ? 'ps-item done' : 'ps-item');
    node.append(el('span', 'ps-icon', icon), el('span', 'ps-name', name), el('b', '', `${Math.min(have, need)}/${need}`));
    return node;
  }

  function starMight(pet) {
    const { hp, attack, accuracy } = petStats(pet);
    const row = el('div', 'ps-might');
    for (const [icon, value, name] of [['❤️', hp, 'Máu'], ['⚔️', Math.round(attack * 100), 'Sức đánh'], ['🎯', `${Math.round(accuracy * 100)}%`, 'Chính xác']]) {
      const tile = el('div', 'ps-power');
      tile.append(el('span', 'ps-icon', icon), el('b', '', String(value)), el('span', 'ps-name', name));
      row.append(tile);
    }
    return row;
  }

  function starPage(pet) {
    const stage = el('div', 'ps-stage');
    const verdict = starred?.no === pet.no ? starred : null;
    const halo = el('div', `ps-halo${verdict ? (verdict.won ? ' won' : ' lost') : ''}`);
    halo.append(picture(pet, 'ps-face'));
    if (verdict) halo.append(el('strong', 'ps-verdict', verdict.won ? `Lên ${pet.stars} sao!` : 'Thất bại'));
    stage.append(halo);
    const needs = pets.starNeeds(purse, pet.no);
    if (!needs) {
      stage.classList.add('peak');
      stage.append(el('span', 'ps-stars', starText(pet.stars)));
      return [stage, starMight(pet)];
    }
    const after = { ...pet, stars: pet.stars + 1 };
    const [now, then] = [petStats(pet), petStats(after)];
    const climb = el('div', 'ps-climb');
    climb.append(el('span', 'ps-stars', starText(pet.stars)), el('span', 'ps-arrow', '›'), el('span', 'ps-stars next', starText(after.stars)));
    const gains = el('div', 'ps-gains');
    gains.append(el('span', '', `❤️ ${now.hp} → ${then.hp}`), el('span', '', `⚔️ ${Math.round(now.attack * 100)} → ${Math.round(then.attack * 100)}`));
    stage.append(climb, gains);
    const pool = pets.matesFor(purse.id, pet.no).sort(bySpare);
    const chosen = chosenMates(pet);
    const items = el('div', 'ps-items');
    items.append(...Array.from({ length: needs.mates.need }, (_, i) => mateSlot(pool.find(({ no }) => no === chosen[i]), pet)), ...needs.stones.map(({ stone, ...amount }) => material(ITEMS[stoneId(stone)].icon, ITEMS[stoneId(stone)].name, amount)));
    const title = el('p', 'ps-pool-title', `${PET.species[pet.species].name} ${pet.stars}★ trong kho · ${pool.length}`);
    const tiles = el('div', 'pet-tiles');
    tiles.append(...pool.map((mate) => petTile(mate, portrait, chosen.includes(mate.no), () => {
      mates = chosen.includes(mate.no) ? chosen.filter((no) => no !== mate.no) : [...chosen, mate.no].slice(-needs.mates.need);
      refresh();
    })));
    return [stage, items, title, tiles];
  }

  function chosenMates(pet) {
    const pool = pets.matesFor(purse.id, pet.no).sort(bySpare).map(({ no }) => no);
    return mates ? mates.filter((no) => pool.includes(no)) : pool.slice(0, PET.starUp.pets);
  }

  function mateSlot(mate, pet) {
    const node = el('div', mate ? 'ps-item mate done' : 'ps-item mate');
    if (mate) node.append(picture(mate, 'ps-mate'));
    else node.append(el('span', 'ps-icon', PET.species[pet.species].icon));
    node.append(el('b', '', `${pet.stars}★`));
    return node;
  }

  function starButton(pet) {
    return wideButton(`⭐ Nâng sao · ${percent(starOdds(pet))}`, !pets.starNeeds(purse, pet.no)?.ready || chosenMates(pet).length < PET.starUp.pets, () => {
      const won = pets.raiseStar(purse, pet.no, chosenMates(pet));
      if (won === null) return;
      starred = { no: pet.no, won };
      mates = null;
      if (won) sounds?.correct();
      else sounds?.wrong();
      refresh();
    });
  }

  const PAGES = { evolve: evolvePage, miles: (pet) => [milestones(pet)], tree: treePage, star: starPage, bond: bondPage };
  const FEET = { evolve: (pet) => (isFinal(pet.form) ? [] : [pet.lead ? evolveButton() : joinButton(pet)]), miles: (pet) => (pet.lv >= EXP.most ? [] : [raiseButton(pet)]), tree: (pet) => [nodeCard(pet)], star: (pet) => (topStar(pet) ? [] : [starButton(pet)]) };

  function render() {
    const mine = pets.list(purse.id);
    const pet = shownPet(mine);
    for (const { key, node } of tabNodes) node.setAttribute('aria-selected', String(key === tab));
    team.replaceChildren(...mine.map((item) => teamCard(item, pet)));
    screen.replaceChildren(...PAGES[tab](pet));
    const extras = FEET[tab]?.(pet) ?? [];
    foot.hidden = !extras.length;
    if (extras.length !== foot.childElementCount || extras.some((node, i) => foot.children[i] !== node)) foot.replaceChildren(...extras);
    screen.scrollTop = 0;
  }

  function refresh() {
    if (!dialog.open) return;
    const { scrollTop } = screen;
    render();
    screen.scrollTop = scrollTop;
    if (tipped) showTip(tipped);
  }

  return {
    repaint: refresh,
    open(page = TABS[0].key) {
      if (dialog.open || !pets.list(purse.id).length) return false;
      tab = page;
      chosen = null;
      tipped = null;
      sure = false;
      starred = null;
      mates = null;
      render();
      dialog.showModal();
      return true;
    },
  };
}
