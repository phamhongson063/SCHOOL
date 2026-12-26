import { ARENA } from './config.js';
import { capacityOf, nextStart, signOpensAt } from './arena.js';
import { amount, coins } from './format.js';
import { clockText } from './clock.js';
import { PLAYER } from './inventory.js';

function entrantsRow(event) {
  if (event?.phase !== 'open') return [];
  return [{ id: 'entrants', name: `Đã ghi danh ${event.entrants.length}/${capacityOf(event)}`, icon: '👥', info: true }];
}

export function arenaMenu(arena) {
  if (arena.event?.phase === 'running') return null;
  return [
    { id: 'join', name: ARENA.fee > 0 ? `Ghi danh · ${coins(ARENA.fee)}` : 'Ghi danh', icon: '⚔️', art: 'scroll' },
    { id: 'prize', name: `Quỹ thưởng ${coins(arena.prize)}`, icon: '🏆', info: true },
    ...entrantsRow(arena.event),
  ];
}

function refusal(arena, reason, now) {
  const event = arena.event;
  if (reason === 'joined') return `Ngươi đã ghi danh. Khai mạc ${clockText(event.at)} · ${event.entrants.length}/${capacityOf(event)}`;
  if (reason === 'full') return `Lôi đài đã đủ ${capacityOf(event)} người.`;
  if (reason === 'money') return `Ngươi không đủ ${coins(ARENA.fee)} lệ phí.`;
  if (event?.phase === 'running') return 'Lôi đài đang tranh tài.';
  const start = nextStart(now);
  return `Ghi danh từ ${clockText(signOpensAt(start, event))} đến ${clockText(start)}.`;
}

export function arenaLines(event, nameOf) {
  const lines = [];
  const place = event.places.find((item) => item.id === PLAYER);
  const gifts = [place?.money > 0 ? coins(place.money) : '', place?.intellect > 0 ? `+${place.intellect} 💡 trí lực` : ''].filter(Boolean).join(' · ');
  const prize = gifts ? `, nhận ${gifts}` : '';
  if (place) lines.push(`Lôi đài ${clockText(event.at)}: ngươi đạt hạng ${place.rank}/${event.places.length} · thắng ${place.wins} trận · ⚔️ ${amount(place.damage)}${prize}.`);
  const champion = event.places.find((item) => item.rank === 1);
  if (champion && champion.id !== PLAYER) lines.push(`🏆 Vô địch: ${nameOf(champion.id)}.`);
  return lines;
}

export function createArenaDesk({ arena, minutes, greet = null }) {
  function join() {
    const reason = arena.blocked(PLAYER);
    if (!reason && arena.register(PLAYER)) greet?.('Ghi danh xong, nhớ có mặt đúng giờ!');
    else greet?.(refusal(arena, reason, minutes()), 3);
  }

  return {
    act(choice) {
      if (choice === 'join') join();
      else if (arena.event?.phase === 'running') greet?.(refusal(arena, 'closed', minutes()));
    },
  };
}
