import { PET } from './config.js';
import { closable, el } from './dialog.js';
import { pets } from './petHome.js';
import { meter, plain } from './petMeters.js';
import { expNeeded } from './petRules.js';

const { exp: EXP } = PET;
const { events: EVENTS } = EXP;
const SOURCES = [
  { key: 'cave', icon: '⚔️', name: 'Luyện thú', gain: 'Bằng cấp của quái' },
  { key: 'study', icon: '📖', name: 'Học', gain: `+${plain(EXP.perMinute)} mỗi phút` },
  { key: 'exam', icon: '🎓', name: 'Thi', gain: `Kiểm tra +${EXP.internal} · Khảo thí +${EXP.exam}` },
  { key: 'wild', icon: '🦊', name: 'Bắt thú hoang', gain: `+${EXP.win} mỗi trận` },
  { key: 'boss', icon: '🐉', name: 'Thắng boss', gain: `+${EXP.caps.boss} mỗi đêm` },
  { key: 'board', icon: '🏠', name: 'Gửi nuôi', gain: `+${PET.board.exp} mỗi ngày` },
  { key: 'arena', icon: '🏟️', name: 'Lôi đài', gain: `+${EVENTS.join} · +${1 / EVENTS.per.arena} mỗi trận thắng · vô địch +${EVENTS.champion}` },
  { key: 'blessing', icon: '🙏', name: 'Chúc phúc', gain: `+${EVENTS.join} · +1 mỗi ${EVENTS.per.blessing} điểm` },
  { key: 'fireworks', icon: '🎆', name: 'Pháo hoa', gain: `+${EVENTS.join} · +1 mỗi ${EVENTS.per.fireworks} từ` },
  { key: 'lantern', icon: '🏮', name: 'Đèn lồng', gain: `+${EVENTS.join} · +1 mỗi ${EVENTS.per.lantern} đèn` },
  { key: 'boar', icon: '🐗', name: 'Săn heo rừng', gain: `+${EVENTS.join} · +1 mỗi ${EVENTS.per.boar} lần trúng` },
];

export function createPetExpDialog({ purse, portrait, onEmpty, onPet }) {
  const dialog = document.getElementById('petExpDialog');
  const screen = document.getElementById('petExpScreen');
  closable(dialog);

  function head(pet) {
    const row = el('div', 'px-head');
    const face = el('button', 'pc-pet-face px-face');
    face.type = 'button';
    face.setAttribute('aria-label', pet.name);
    face.addEventListener('click', () => {
      dialog.close();
      onPet(pet.no);
    });
    const art = portrait(pet);
    if (art) {
      const img = el('img');
      img.src = art;
      img.alt = '';
      img.draggable = false;
      face.append(img);
    }
    const facts = el('span', 'px-facts');
    const names = el('span', 'px-names');
    names.append(el('b', 'notranslate', pet.name), el('span', '', `Lv ${pet.lv}`));
    facts.append(names);
    if (pet.lv < EXP.most) facts.append(meter(pet.expShare), el('span', 'pc-dim', `${plain(pet.exp)}/${expNeeded(pet.lv)} exp`));
    row.append(face, facts);
    return row;
  }

  function render() {
    const pet = pets.view(purse.id) ?? pets.list(purse.id)[0];
    if (!pet) return;
    const today = pets.expToday(purse.id, pet.no);
    const list = el('div', 'pc-sources');
    for (const { key, icon, name, gain } of SOURCES) {
      const used = today.by[key] ?? 0;
      const row = el('div', 'pc-source');
      const facts = el('span', 'pc-source-facts');
      facts.append(el('b', '', name), el('span', 'pc-dim', gain));
      const day = el('span', 'pc-source-day');
      day.append(el('span', '', `${plain(used)}/${EXP.caps[key]}`), meter(used / EXP.caps[key], 'thin'));
      row.append(el('span', 'pc-source-icon', icon), facts, day);
      list.append(row);
    }
    const total = el('div', 'pc-total');
    total.append(el('span', '', 'Hôm nay'), meter(today.total / EXP.perDay), el('b', '', `${plain(today.total)}/${EXP.perDay}`));
    screen.replaceChildren(head(pet), total, list);
  }

  document.getElementById('petExpBtn').addEventListener('click', () => {
    if (dialog.open) return;
    if (!pets.list(purse.id).length) {
      onEmpty();
      return;
    }
    render();
    dialog.showModal();
  });

  return {
    repaint() {
      if (!dialog.open) return;
      const { scrollTop } = screen;
      render();
      screen.scrollTop = scrollTop;
    },
  };
}
