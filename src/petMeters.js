import { el } from './dialog.js';

export const plain = (value) => String(Math.round(value * 10) / 10).replace('.', ',');

export function meter(share, tone = '') {
  const track = el('span', `pc-bar ${tone}`);
  const fill = el('span');
  fill.style.width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  track.append(fill);
  return track;
}
