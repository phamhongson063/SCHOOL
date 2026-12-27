import { BOAR } from './config.js';
import { clockText } from './clock.js';
import { coins } from './format.js';

const SELLER_LINES = ['Tối nay vua heo xuống núi đó!', 'Mua vé đi, đông người mới thắng!', 'Nhớ né khi nó lao tới nha!'];

export const boarTicketMenu = (prize) => [
  { id: 'join', name: `Mua vé · ${coins(BOAR.fee)}`, icon: '🐗' },
  { id: 'prize', name: `Quỹ thưởng ${coins(prize)}`, icon: '🏆', info: true },
];

export const boarClosedMenu = () => [{ id: 'hours', name: `Bán vé ${clockText(BOAR.signOpen)}–${clockText(BOAR.start + BOAR.minutes)}`, icon: '🐗', info: true }];

const REPLIES = {
  ok: () => `Vé đây! Hẹn bạn ${clockText(BOAR.start)} ngoài bãi nhé.`,
  already: () => `Bạn có vé rồi, ${clockText(BOAR.start)} heo xuống núi nhé!`,
  poor: () => `Vé giá ${coins(BOAR.fee)} đó.`,
  closed: () => 'Hết giờ bán vé rồi.',
};

const HURRY = 'Heo xuống rồi, ra bãi mau!';

export const boarTicketReply = (outcome, live) => (live && (outcome === 'ok' || outcome === 'already') ? HURRY : REPLIES[outcome]?.() ?? null);

export const boarSellerLine = (roll) => SELLER_LINES[Math.floor(roll * SELLER_LINES.length) % SELLER_LINES.length];
