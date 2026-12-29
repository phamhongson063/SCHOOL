import { FISHING, PHRASE_QUIZ } from './config.js';
import { japanese, spokenOf } from './ruby.js';
import { DECKS, DECK_IDS, unitOf, plainText as plain, readingText, readSeconds, MARKS } from './studyDecks.js';
import { playVoice, stopVoice, voiceReady } from './voiceClips.js';
import { shuffle } from './random.js';
import { LETTERS } from './format.js';
import { bindFontButtons } from './fontScale.js';

const RECENT = 40;
const AUTO_CLOSE_MS = 3000;
const QUICK_CLOSE_MS = 3000;
const CLOSE_ANIMATION_MS = 600;
const PAIR_COUNT = 4;
const PAIR_WIDTH = 12;
const WIDE_CHAR = /[　-鿿豈-﫿＀-￯]/;

const ALL_KEYS = Object.values(DECKS).flatMap((deck) => deck.cards.map((card) => card.key));
const CLOZE_ANSWERS = DECK_IDS.filter((id) => DECKS[id].quiz === 'phrase')
  .flatMap((id) => DECKS[id].cards)
  .filter((card) => card.cloze)
  .map((card) => card.cloze.answer);
const DECK_MEANINGS = Object.fromEntries(Object.entries(DECKS).map(([id, deck]) => [id, [...new Set(deck.cards.map((card) => card.meaning))]]));
const KANJI_KINDS = ['pick', 'read', 'meaning'];
const WORD_MIN_PX = 30;
const LONG_WORD = 5;
const PARTICLES = new Set('をにがでのへと');
const SOLID_CHAR = /[㐀-鿿々〆ァ-ヺー]/;

function wordChunks(word) {
  const chunks = [];
  let from = 0;
  for (let i = 1; i < word.length - 1; i++) {
    if (!PARTICLES.has(word[i]) || !SOLID_CHAR.test(word[i - 1])) continue;
    chunks.push(word.slice(from, i + 1));
    from = i + 1;
  }
  chunks.push(word.slice(from));
  return chunks.map((chunk) => {
    const span = document.createElement('span');
    span.className = 'kanji-chunk';
    span.textContent = chunk;
    return span;
  });
}

function fitWord(node) {
  node.style.fontSize = '';
  node.classList.add('measure');
  const room = node.clientWidth;
  const need = node.scrollWidth;
  if (room > 0 && need > room) {
    const size = parseFloat(getComputedStyle(node).fontSize);
    node.style.fontSize = `${Math.max(WORD_MIN_PX, Math.floor((size * room) / need))}px`;
  }
  node.classList.remove('measure');
}

function fitOptions(node) {
  if (!node.classList.contains('pairs')) return;
  node.classList.add('measure');
  const spills = [...node.children].some((button) => button.scrollWidth > button.clientWidth);
  node.classList.remove('measure');
  if (spills) node.classList.remove('pairs');
}

const textWidth = (text) => [...plain(text)].reduce((sum, char) => sum + (WIDE_CHAR.test(char) ? 2 : 1), 0);
const fitsPairs = (values) => values.length === PAIR_COUNT && values.every((value) => textWidth(value) <= PAIR_WIDTH);

function view(prefix, textId) {
  const node = (id) => document.getElementById(`${prefix}${id}`);
  return {
    prefix,
    dialog: node('Dialog'),
    text: node(textId),
    level: node('Level'),
    options: node('Options'),
    bar: node('Bar'),
    result: node('Result'),
    close: node('Close'),
    min: node('Min'),
    ok: node('Ok'),
    clock: node('Clock'),
    voice: node('Voice'),
    smaller: node('Smaller'),
    bigger: node('Bigger'),
  };
}

function spokenLine(line, text) {
  const spoken = spokenOf(text);
  line.classList.toggle('spoken', spoken !== null);
  return spoken ?? text;
}

export function clozeLines(lines, cloze) {
  const blanks = [];
  let blanked = false;
  const nodes = lines.map(([speaker, said]) => {
    const line = document.createElement('p');
    line.className = 'phrase-line';
    const text = spokenLine(line, said);
    if (speaker) {
      const who = document.createElement('b');
      who.textContent = speaker;
      line.append(who);
    }
    const words = document.createElement('span');
    let from = 0;
    for (const match of text.matchAll(MARKS)) {
      words.append(japanese(text.slice(from, match.index)));
      if (cloze.all || !blanked) {
        const blank = document.createElement('span');
        blank.className = 'phrase-blank';
        words.append(blank);
        blanks.push(blank);
        blanked = true;
      } else words.append(japanese(match[1]));
      from = match.index + match[0].length;
    }
    words.append(japanese(text.slice(from)));
    line.append(words);
    return line;
  });
  return { nodes, blanks };
}

function orderLine({ head, parts, tail, star }) {
  const line = document.createElement('p');
  line.className = 'phrase-line';
  const words = document.createElement('span');
  const blanks = parts.map((part, i) => {
    const blank = document.createElement('span');
    blank.className = i === star ? 'phrase-blank star' : 'phrase-blank';
    blank.lang = 'ja';
    blank.dataset.fill = part;
    return blank;
  });
  words.append(japanese(head), ...blanks, japanese(tail));
  line.append(words);
  return { nodes: [line], blanks };
}

function pickLine(said, shown) {
  const line = document.createElement('p');
  line.className = 'phrase-line';
  const text = spokenLine(line, said);
  const words = document.createElement('span');
  const blanks = [];
  let from = 0;
  for (const match of text.matchAll(MARKS)) {
    words.append(japanese(text.slice(from, match.index)));
    const blank = document.createElement('span');
    blank.className = 'phrase-blank';
    blank.lang = 'ja';
    blank.textContent = shown(match[1]);
    blank.dataset.fill = match[1];
    words.append(blank);
    blanks.push(blank);
    from = match.index + match[0].length;
  }
  words.append(japanese(text.slice(from)));
  line.append(words);
  return { nodes: [line], blanks };
}

function kanjiPick(entry) {
  const example = entry.examples[Math.floor(Math.random() * entry.examples.length)];
  return { kind: 'pick', answer: entry.word, wrong: shuffle([...entry.kanjiChoices]), text: example.lines[0][1] };
}

function meaningQuestion(entry, avoid, count) {
  const wrong = shuffle(DECK_MEANINGS[entry.deck].filter((meaning) => meaning !== entry.meaning && !avoid.includes(meaning))).slice(0, count);
  return { kind: 'meaning', answer: entry.meaning, wrong };
}

function kanjiQuestion(entry) {
  const kind = KANJI_KINDS[Math.floor(Math.random() * KANJI_KINDS.length)];
  if (kind === 'meaning') {
    const sameWord = DECKS[entry.deck].cards.filter((card) => card.word === entry.word).map((card) => card.meaning);
    return meaningQuestion(entry, sameWord, entry.writeChoices.length);
  }
  const text = entry.examples[0].lines[0][1];
  if (kind === 'pick') return { kind, answer: entry.word, wrong: shuffle([...entry.writeChoices]), text };
  return { kind, answer: entry.reading, wrong: shuffle([...entry.distractors]), text };
}

function sentenceQuestion(kind, sentence, count) {
  return { kind, bare: true, answer: sentence.cloze.answer, wrong: shuffle([...sentence.wrong]).slice(0, count), lines: sentence.lines, cloze: sentence.cloze };
}

function orderQuestion({ order }) {
  return { kind: 'order', bare: true, answer: order.parts[order.star], wrong: order.parts.filter((_, i) => i !== order.star), order };
}

function practiceQuestion(item, count) {
  return item.order ? orderQuestion(item) : sentenceQuestion('cloze', item, count);
}

function grammarQuestion(entry, kind, choices, { listen = false, practice = [] } = {}) {
  const count = (choices || PHRASE_QUIZ.choices) - 1;
  const variants = ['card', ...(listen && entry.listen ? ['listen'] : []), ...(practice.length ? ['practice'] : [])];
  const variant = variants[Math.floor(Math.random() * variants.length)];
  if (variant === 'listen') return { ...sentenceQuestion('listen', entry.listen, count), audio: entry.audio };
  if (variant === 'practice') return practiceQuestion(practice[Math.floor(Math.random() * practice.length)], count);
  const lines = entry.examples[0].lines;
  if (kind === 'meaning' || (kind !== 'reading' && Math.random() < 0.5)) return { ...meaningQuestion(entry, entry.siblingMeanings, count), kind: 'sense', text: lines[0][1] };
  return sentenceQuestion('cloze', { lines, cloze: entry.cloze, wrong: entry.wrong }, count);
}

function wordResult({ word, reading, meaning }) {
  return reading ? `${plain(word)}（${reading}）: ${meaning}` : `${plain(word)}: ${meaning}`;
}

const inVietnamese = (kind) => kind === 'meaning' || kind === 'sense';
const inSentence = (kind) => kind === 'cloze' || kind === 'listen' || kind === 'order';

function question(entry, kind, choices, extra) {
  const style = DECKS[entry.deck].quiz;
  if (style === 'kanji') return kanjiQuestion(entry);
  if (style === 'grammar') return grammarQuestion(entry, kind, choices, extra);
  if (style === 'vocab') {
    const practice = extra?.practice ?? [];
    if (kind !== 'meaning' && practice.length && Math.random() < 0.5) {
      const item = practice[Math.floor(Math.random() * practice.length)];
      return { ...practiceQuestion(item, (choices || PHRASE_QUIZ.choices) - 1), translation: item.vi ?? item.lines[0][2], subject: unitOf(item.testedKey) };
    }
    if (kind !== 'meaning' && entry.kanjiChoices.length && entry.examples.length) return kanjiPick(entry);
    if (kind === 'meaning' || !entry.distractors.length) return meaningQuestion(entry, entry.siblingMeanings, choices ? choices - 1 : 3);
    const others = shuffle([...entry.distractors]);
    return { kind: 'reading', answer: entry.reading, wrong: others.slice(0, choices ? choices - 1 : others.length) };
  }
  const count = (choices || PHRASE_QUIZ.choices) - 1;
  const answer = entry.cloze.answer;
  const seen = new Set([plain(answer)]);
  const forms = shuffle([...CLOZE_ANSWERS]).filter((form) => !seen.has(plain(form)) && seen.add(plain(form)));
  const ending = plain(answer).at(-1);
  const wrong = [...forms.filter((form) => plain(form).at(-1) === ending), ...forms.filter((form) => plain(form).at(-1) !== ending)].slice(0, count);
  return { kind: 'cloze', answer, wrong, lines: entry.examples[0].lines, cloze: entry.cloze };
}

function quizSeconds(kind, phrase) {
  if (!phrase) return FISHING.quizSeconds;
  return inSentence(kind) || kind === 'pick' || kind === 'read' || kind === 'sense' ? PHRASE_QUIZ.clozeSeconds : PHRASE_QUIZ.meaningSeconds;
}

export function createKanjiQuiz({ practiceOpen = () => false } = {}) {
  const views = { kanji: view('kanji', 'Word'), phrase: view('phrase', 'Text') };
  const recent = [];
  let pending = null;
  let closing = null;

  function hide(current) {
    current.dialog.classList.remove('closing');
    if (current.dialog.open) current.dialog.close();
  }

  function endClosing() {
    if (!closing) return;
    const { timer, done, view: shown } = closing;
    clearTimeout(timer);
    closing = null;
    hide(shown);
    done();
  }

  function pick(keys) {
    const fresh = keys.filter((key) => !recent.includes(key));
    const pool = fresh.length ? fresh : keys;
    const key = pool[Math.floor(Math.random() * pool.length)];
    recent.push(key);
    while (recent.length > Math.min(RECENT, keys.length - 1)) recent.shift();
    return unitOf(key);
  }

  function settle(correct, chosen) {
    if (!pending || pending.answered) return;
    const current = pending;
    const ui = current.view;
    current.answered = true;
    current.correct = correct;
    current.timeLeft = Math.max(0, 1 - (performance.now() - current.started) / current.total);
    clearInterval(current.tick);
    for (const button of ui.options.children) {
      button.disabled = true;
      if (button.dataset.value === current.answer) button.classList.add('right');
      else if (button.dataset.value === chosen) button.classList.add('wrong');
    }
    ui.result.className = `${ui.prefix}-result ${correct ? 'right' : 'wrong'}`;
    ui.result.textContent = current.translation ?? wordResult(current.entry);
    for (const blank of current.blanks) {
      const mark = document.createElement('mark');
      mark.append(japanese(blank.dataset.fill ?? current.answer));
      blank.replaceChildren(mark);
      blank.classList.add('filled');
    }
    clearTimeout(current.unlock);
    current.onAnswer?.(correct, chosen);
    if (!current.brief) ui.close.hidden = false;
    if (current.holdFor && !correct) {
      current.held = true;
      ui.dialog.classList.add('held');
      ui.ok.hidden = false;
      ui.ok.focus({ preventScroll: true });
      current.closeAt = setTimeout(() => {
        current.expired = true;
        finish();
      }, current.holdFor() * 1000);
      return;
    }
    if (current.onFold && ui.min) ui.min.disabled = true;
    const delay = current.closeAfter ?? (current.quick ? QUICK_CLOSE_MS : correct ? AUTO_CLOSE_MS : null);
    if (delay !== null) current.closeAt = setTimeout(finish, delay);
  }

  function playClip(ui, clip) {
    ui.voice.classList.add('playing');
    const done = () => ui.voice.classList.remove('playing');
    playVoice(clip, done).then((started) => started || done());
  }

  function showVoice(ui, clip) {
    if (!ui.voice) return;
    ui.voice.classList.remove('playing');
    ui.voice.hidden = !clip;
    if (clip) playClip(ui, clip);
  }

  function finish() {
    const current = pending;
    if (!current?.answered) return;
    clearTimeout(current.closeAt);
    if (current.audio) stopVoice();
    pending = null;
    const ui = current.view;
    const outcome = { correct: current.correct, entry: current.entry, minimized: !!current.minimized, timeLeft: current.timeLeft, expired: current.expired };
    if (!ui.dialog.open || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hide(ui);
      current.resolve(outcome);
      return;
    }
    ui.dialog.classList.add('closing');
    closing = {
      view: ui,
      timer: setTimeout(endClosing, CLOSE_ANIMATION_MS),
      done: () => current.resolve(outcome),
    };
  }

  function drop(extra) {
    if (!pending) return;
    const current = pending;
    clearInterval(current.tick);
    clearTimeout(current.closeAt);
    clearTimeout(current.unlock);
    if (current.audio) stopVoice();
    pending = null;
    hide(current.view);
    current.resolve({ correct: false, entry: current.entry, cancelled: true, ...extra });
  }

  function reveal(ui) {
    if (!ui.dialog.open) ui.dialog.showModal();
    if (ui === views.kanji) fitWord(ui.text);
    fitOptions(ui.options);
    ui.dialog.focus({ preventScroll: true });
  }

  function fold(current) {
    current.folded = true;
    if (current.audio) stopVoice();
    hide(current.view);
    current.onFold();
  }

  function minimize() {
    const current = pending;
    if (!current) return;
    if (current.onFold) {
      fold(current);
      return;
    }
    current.minimized = true;
    if (current.answered) finish();
    else drop({ minimized: true });
  }

  for (const ui of Object.values(views)) {
    ui.voice?.addEventListener('click', () => {
      if (ui.voice.classList.contains('playing')) stopVoice();
      else if (pending?.view === ui && pending.audio) playClip(ui, pending.audio);
    });
    ui.close.addEventListener('click', finish);
    ui.min?.addEventListener('click', minimize);
    ui.ok.addEventListener('click', finish);
    ui.dialog.addEventListener('close', () => {
      if (pending?.view === ui && pending.held && !pending.folded) finish();
    });
    bindFontButtons(ui.smaller, ui.bigger, () => {
      if (!ui.dialog.open) return;
      if (ui === views.kanji) fitWord(ui.text);
      fitOptions(ui.options);
    });
    ui.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (pending?.answered) finish();
      else if (pending) settle(false, null);
    });
  }

  function showPrompt(ui, entry, asked) {
    if (ui === views.kanji) {
      ui.text.classList.toggle('long', [...entry.word].length >= LONG_WORD);
      ui.text.replaceChildren(...wordChunks(entry.word));
      return [];
    }
    if (asked.kind === 'pick' || asked.kind === 'read' || asked.kind === 'sense') {
      const sentence = pickLine(asked.text, asked.kind === 'pick' ? readingText : plain);
      ui.text.className = 'phrase-text dialogue';
      ui.text.replaceChildren(...sentence.nodes);
      return sentence.blanks;
    }
    if (asked.kind === 'order') {
      const line = orderLine(asked.order);
      ui.text.className = 'phrase-text dialogue';
      ui.text.replaceChildren(...line.nodes);
      return line.blanks;
    }
    if (!inSentence(asked.kind)) {
      ui.text.className = 'phrase-text single';
      ui.text.replaceChildren(japanese(entry.word));
      return [];
    }
    const cloze = clozeLines(asked.lines, asked.cloze);
    ui.text.className = 'phrase-text dialogue';
    ui.text.replaceChildren(...cloze.nodes);
    return cloze.blanks;
  }

  function optionButton(ui, asked, value, letter) {
    const button = document.createElement('button');
    button.type = 'button';
    button.lang = inVietnamese(asked.kind) ? 'vi' : 'ja';
    button.dataset.value = value;
    if (letter) {
      const tag = document.createElement('span');
      tag.className = `${ui.prefix}-letter`;
      tag.textContent = ui === views.kanji ? `${letter}. ` : letter;
      button.append(tag);
    }
    const label = document.createElement('span');
    const shown = asked.bare ? plain(value) : value;
    label.append(inSentence(asked.kind) ? japanese(shown) : shown);
    button.append(label);
    button.addEventListener('click', () => settle(value === pending?.answer, value));
    return button;
  }

  return {
    get open() {
      return (!!pending && !pending.folded) || !!closing;
    },
    async ask({ keys = ALL_KEYS, key = null, fish = null, quick = false, kind = null, choices = 0, closeAfter = null, onAnswer = null, brief = false, exam = false, cardOnly = false, seconds = null, level = null, note = null, clock = null, lock = 0, minimizable = false, onFold = null, holdFor = null } = {}) {
      endClosing();
      const entry = key ? unitOf(key) : keys.length ? pick(keys) : null;
      if (!entry) return { correct: false, entry: null, empty: true };
      const asked = question(entry, kind, choices, cardOnly ? {} : { listen: exam && voiceReady(), practice: (entry.practice ?? []).filter(practiceOpen) });
      const phrase = asked.kind !== 'meaning' && (DECKS[entry.deck].quiz !== 'vocab' || asked.kind === 'pick' || inSentence(asked.kind));
      const ui = phrase ? views.phrase : views.kanji;
      const lettered = phrase || choices > 0;
      return new Promise((resolve) => {
        pending = { view: ui, entry: asked.subject === undefined ? entry : asked.subject, answer: asked.answer, translation: asked.translation ?? null, audio: asked.audio ?? null, resolve, quick: quick || !!fish, closeAfter, holdFor, onFold, folded: false, held: false, expired: false, onAnswer, brief, answered: false, correct: false, tick: null, closeAt: null, blanks: [] };
        ui.close.hidden = true;
        ui.ok.hidden = true;
        if (ui.min) {
          ui.min.hidden = !minimizable && !onFold;
          ui.min.disabled = false;
        }
        ui.dialog.classList.toggle('brief', brief);
        ui.dialog.classList.toggle('exam', exam);
        ui.dialog.classList.toggle('holds', !!holdFor);
        ui.dialog.classList.remove('held');
        pending.blanks = showPrompt(ui, entry, asked);
        ui.level.textContent = [level, note].filter(Boolean).join(' · ');
        ui.clock.textContent = clock ?? '';
        ui.clock.hidden = !clock;
        ui.result.textContent = '';
        ui.result.className = `${ui.prefix}-result`;
        ui.options.classList.toggle('lettered', lettered);
        ui.options.classList.toggle('meanings', inVietnamese(asked.kind));
        const values = shuffle([asked.answer, ...asked.wrong]);
        ui.options.classList.toggle('pairs', !inSentence(asked.kind) && fitsPairs(values));
        ui.options.replaceChildren(...values.map((value, i) => optionButton(ui, asked, value, lettered ? LETTERS[i] : null)));
        if (lock > 0) {
          const current = pending;
          const buttons = [...ui.options.children];
          for (const button of buttons) button.disabled = true;
          current.unlock = setTimeout(() => {
            if (pending !== current || current.answered) return;
            for (const button of buttons) button.disabled = false;
          }, lock * 1000);
        }
        const started = performance.now();
        const total = ((asked.kind === 'order' ? PHRASE_QUIZ.orderSeconds : seconds ?? quizSeconds(asked.kind, phrase)) + readSeconds(asked.lines)) * 1000;
        Object.assign(pending, { started, total });
        ui.bar.style.transform = 'scaleX(1)';
        pending.tick = setInterval(() => {
          const left = Math.max(0, 1 - (performance.now() - started) / total);
          ui.bar.style.transform = `scaleX(${left})`;
          if (left <= 0) settle(false, null);
        }, 100);
        reveal(ui);
        showVoice(ui, pending.audio);
      });
    },
    unfold() {
      if (!pending?.folded) return;
      pending.folded = false;
      reveal(pending.view);
    },
    cancel() {
      drop();
    },
  };
}
