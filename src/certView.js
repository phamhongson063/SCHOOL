import { CERT_VIEW } from './config.js';
import { el } from './dialog.js';
import { japanese } from './ruby.js';
import { exampleLine } from './exampleLine.js';
import { createStore, readSaved } from './persist.js';
import { selfKey } from './saveKeys.js';
import { viewEntry, viewPick } from './certViewRules.js';

const KEY = selfKey('certView');
const SAVE_SECONDS = 30;
const LONG_WORD = 6;
const EXAMPLE_CLASSES = { jaClass: 'cert-view-example', viClass: 'cert-view-vi' };

function savedLeft() {
  const left = readSaved(KEY)?.left;
  return Number.isFinite(left) ? Math.min(CERT_VIEW.seconds, Math.max(0, left)) : CERT_VIEW.seconds;
}

function japaneseLine(className, text) {
  const node = el('p', className);
  node.lang = 'ja';
  node.append(japanese(text));
  return node;
}

export function createCertView({ actor, viewsLeft, onViewed }) {
  const dialog = document.getElementById('certView');
  const title = document.getElementById('certViewTitle');
  const clock = document.getElementById('certViewClock');
  const card = document.getElementById('certViewCard');
  const done = document.getElementById('certViewDone');
  let left = savedLeft();
  let savedAt = left;
  let hold = 0;
  let showing = false;
  let last = null;
  const store = createStore(KEY, () => ({ left }));

  function keep() {
    savedAt = left;
    store.save();
  }

  function keepNow() {
    savedAt = left;
    store.flush();
  }

  function paintClock() {
    const seconds = Math.ceil(hold);
    const text = seconds > 0 ? `⏳ ${seconds}` : '';
    if (clock.textContent !== text) clock.textContent = text;
    done.disabled = seconds > 0;
  }

  function show(key) {
    const entry = viewEntry(key);
    const word = japaneseLine('cert-view-word', entry.word);
    word.classList.toggle('long', entry.word.length > LONG_WORD);
    const nodes = [word];
    if (entry.reading && entry.reading !== entry.word) nodes.push(japaneseLine('cert-view-reading', entry.reading));
    if (entry.hanViet) nodes.push(el('p', 'cert-view-han', entry.hanViet));
    if (entry.meaning) nodes.push(el('p', 'cert-view-meaning', entry.meaning));
    nodes.push(...entry.lines.map((line) => exampleLine(line, EXAMPLE_CLASSES)));
    title.textContent = `🎓 ${entry.title}`;
    card.replaceChildren(...nodes);
    last = key;
    hold = CERT_VIEW.holdSeconds;
    showing = true;
    paintClock();
    dialog.showModal();
    card.scrollTop = 0;
  }

  function putAway() {
    showing = false;
    left = CERT_VIEW.quietSeconds;
    dialog.close();
    keep();
  }

  function finish() {
    if (!showing || hold > 0) return;
    showing = false;
    left = CERT_VIEW.seconds;
    if (dialog.open) dialog.close();
    keep();
    onViewed();
  }

  done.addEventListener('click', finish);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });
  dialog.addEventListener('close', () => {
    if (!showing || dialog.open) return;
    if (hold > 0) dialog.showModal();
    else finish();
  });

  addEventListener('pagehide', keepNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') keepNow();
  });

  return {
    get open() {
      return showing;
    },
    update(dt, { event, busy }) {
      if (showing) {
        if (event) return putAway();
        if (hold > 0) {
          hold = Math.max(0, hold - dt);
          paintClock();
        }
        return;
      }
      if (!(viewsLeft() > 0)) return;
      left = Math.max(left - dt, event ? CERT_VIEW.quietSeconds : 0);
      if (Math.abs(savedAt - left) >= SAVE_SECONDS) keep();
      if (left > 0 || event || busy) return;
      const key = viewPick(actor, last);
      if (key) show(key);
    },
  };
}
