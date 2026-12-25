import { LODGE_ROOMS } from './config.js';
import { clockText, countdownText } from './clock.js';
import { FIREWORKS_NAME, SAND_CASTLE_NAME } from './sandFest.js';
import { BOAR_NAME, BOAR_PLACE } from './boarRules.js';

const EVENTS = {
  arena: { icon: '⚔️', name: 'Thẻ lôi đài', place: 'Lôi đài · Xóm Bàn Cờ' },
  lantern: { icon: '🏮', name: 'Vé hội đèn trời', place: 'Khắp làng' },
  loto: { icon: '🎴', name: 'Vé lô tô chữ', place: 'Sân lô tô' },
  fireworks: { icon: '🎆', name: `Vé ${FIREWORKS_NAME.toLowerCase()}`, place: SAND_CASTLE_NAME },
  boar: { icon: '🐗', name: `Vé ${BOAR_NAME}`, place: BOAR_PLACE },
};

export function ticketText(ticket, now) {
  if (ticket.kind === 'room') {
    return { id: 'ticket:room', icon: '🔑', name: `Chìa khoá ${LODGE_ROOMS[ticket.room].name}`, lines: [`Giữ phòng đến ${clockText(ticket.to)}`] };
  }
  const { icon, name, place } = EVENTS[ticket.kind];
  const hours = ticket.to === null ? clockText(ticket.from) : `${clockText(ticket.from)}–${clockText(ticket.to)}`;
  return { id: `ticket:${ticket.kind}`, icon, name, lines: [`${hours} · ${place}`, now < ticket.from ? `Còn ${countdownText(ticket.from - now)}` : 'Đang diễn ra'] };
}
