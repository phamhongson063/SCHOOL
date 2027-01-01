import { el } from './dialog.js';
import { edgeOf, elementOf } from './petAffinity.js';

export function elementChip(element, rival = null) {
  const kind = elementOf(element);
  if (!kind) return null;
  const node = el('span', `element-chip ${element}`, kind.glyph);
  const edge = edgeOf(rival, element);
  const note = edge > 1 ? ' · bị khắc' : edge < 1 ? ' · khắc lại' : '';
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', `Hệ ${kind.name}${note}`);
  node.title = `Hệ ${kind.name}`;
  if (edge !== 1) node.append(el('i', edge > 1 ? 'up' : 'down', edge > 1 ? '▲' : '▼'));
  return node;
}
