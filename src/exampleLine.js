import { el } from './dialog.js';
import { japanese } from './ruby.js';

export function exampleLine({ speaker, ja, vi }, { jaClass, viClass }) {
  const line = el('div', 'example-line');
  const text = el('p', jaClass);
  text.lang = 'ja';
  text.append(japanese(ja));
  if (speaker) {
    line.classList.add('spoken');
    line.append(el('b', 'example-speaker', speaker));
  }
  line.append(text);
  if (vi) line.append(el('p', viClass, vi));
  return line;
}
