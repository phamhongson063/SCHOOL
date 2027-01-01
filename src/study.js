import { DECKS, DECK_IDS, READINGS, RELEARN, MARKS, deckOf, plainText, unitOf } from './studyDecks.js';
import { blankChoices, openPassages, pickPassage, readingFee } from './reading.js';
import { certify } from './certify.js';
import { studyTime } from './studyTime.js';
import { japanese, spokenOf } from './ruby.js';
import { CERTIFY, SPEAK } from './config.js';
import { diamondDrill, diamondsFor, drillIntellect, sitStartAt } from './drillRules.js';
import { coins, notEnough } from './format.js';
import { economy } from './economy.js';
import { PLAYER } from './inventory.js';
import { BOOST_SEED } from './boostRules.js';
import { paintIcon } from './itemArt.js';
import { INTERNAL_SPAN, PRACTICE_SPAN } from './examRules.js';
import { unitLabel } from './examHall.js';
import { classTeacherOf } from './npcIds.js';
import { dayOf, gameNow } from './clock.js';
import { joinPieces, rewardSpeech, scoreSpeech, scoreWordlessSpeech, speechKeys, speechLines, speechSegments } from './speaking.js';
import { playTake, playVoice, stopVoice } from './voiceClips.js';
import { canRecord, createTake } from './voiceRecorder.js';
import { shuffle } from './random.js';
import { el } from './dialog.js';
import { LETTERS } from './format.js';
import { bindFontButtons } from './fontScale.js';

const ARENA_CLASH = { soon: 'Sắp tới giờ lôi đài rồi, con không kịp thi đâu.', running: 'Lôi đài đang diễn ra, con thi sau nhé.' };

const FURIGANA_KEY = 'langsch.studyFurigana';
const MODES = { learn: { name: 'Học hôm nay' }, today: { name: 'Xem lại hôm nay' }, review: { name: 'Ôn chứng chỉ' }, speak: { name: 'Luyện nói' }, practice: { name: 'Luyện thi' }, read: { name: 'Luyện đọc' } };
const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';
const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition ?? null;
const SPEAK_PAUSE = 900;
const EXTRA_CONFIRM_MS = 500;
const SPEAK_WRONG_VOLUME = 0.3;
const SPEAK_CORRECT_VOLUME = 0.1;
const SPEAK_SILENCE = 3000;
const SPEAK_START_WAIT = 6000;
const SPEAK_STOP_WAIT = 4000;
const MIC_BLOCKED = new Set(['not-allowed', 'service-not-allowed']);
const MIC_FATAL = new Set([...MIC_BLOCKED, 'audio-capture', 'network', 'language-not-supported']);

function loadFurigana() {
  try {
    return localStorage.getItem(FURIGANA_KEY) !== 'off';
  } catch {
    return true;
  }
}

function speakerLine(speaker, words, className = 'study-line') {
  const line = el('span', className);
  if (speaker) line.append(el('b', 'study-speaker', speaker));
  line.append(words);
  return line;
}

const SIT_TAIL_SECONDS = 10;

const translationLine = (speaker, text) => el('span', 'study-line', speaker ? `${speaker}: ${text}` : text);

export function createStudy({ purse, music = null, sounds = null, exams, onQualified = null, onSitOver = null, onPaid = null, onLearn = null, onSitMinute = null, onRead = null, onDrillIntellect = null, onDrillDiamond = null, arenaClash = () => null }) {
  const panel = document.getElementById('study');
  const reopen = document.getElementById('studyOpen');
  const start = document.getElementById('studyStart');
  const status = document.getElementById('studyStatus');
  const learnName = document.getElementById('studyLearnName');
  const learnInfo = document.getElementById('studyLearnInfo');
  const reviewInfo = document.getElementById('studyReviewInfo');
  const notice = document.getElementById('studyNotice');
  const learnPick = start.querySelector('[data-mode="learn"]');
  const extraPick = start.querySelector('[data-mode="extra"]');
  const extraName = document.getElementById('studyExtraName');
  const extraInfo = document.getElementById('studyExtraInfo');
  const reviewPick = start.querySelector('[data-mode="review"]');
  const speakPick = start.querySelector('[data-mode="speak"]');
  const practicePick = start.querySelector('[data-mode="practice"]');
  const practiceInfo = document.getElementById('studyPracticeInfo');
  const readPick = start.querySelector('[data-mode="read"]');
  const readInfo = document.getElementById('studyReadInfo');
  const deckPicks = [learnPick, reviewPick, practicePick];
  const passageBox = document.getElementById('studyPassage');
  const passageText = document.getElementById('passageText');
  const passageVi = document.getElementById('passageVi');
  const passageOptions = document.getElementById('passageOptions');
  const passageResult = document.getElementById('passageResult');
  const passageNext = document.getElementById('passageNext');
  const speakInfo = document.getElementById('studySpeakInfo');
  const speakArea = document.getElementById('studySpeak');
  const scoreText = document.getElementById('studyScore');
  const mic = document.getElementById('studyMic');
  for (const pick of [learnPick, reviewPick]) paintIcon(pick.querySelector('span'), { art: 'scroll' });
  paintIcon(extraPick.querySelector('span'), { art: BOOST_SEED });
  const body = document.getElementById('studyBody');
  const modeChip = document.getElementById('studyMode');
  const word = document.getElementById('studyWord');
  const reading = document.getElementById('studyReading');
  const hanViet = document.getElementById('studyHanViet');
  const meaning = document.getElementById('studyMeaning');
  const note = document.getElementById('studyNote');
  const title = panel.querySelector('.study-title');
  const nav = body.querySelector('.study-nav');
  const prev = document.getElementById('studyPrev');
  const next = document.getElementById('studyNext');
  const remembered = document.getElementById('studyRemembered');
  const example = document.getElementById('studyExample');
  const voice = document.getElementById('studyVoice');
  const pins = body.querySelector('.study-pins');
  const head = body.querySelector('.study-head');
  new ResizeObserver(() => {
    if (head.offsetHeight > 0) pins.style.setProperty('--pin-y', `${head.offsetHeight / 2}px`);
  }).observe(head);
  const smaller = document.getElementById('studySmaller');
  const bigger = document.getElementById('studyBigger');
  const furiganaBtn = document.getElementById('studyFurigana');
  const translateBtn = document.getElementById('studyTranslate');
  const dim = document.getElementById('studyDim');
  const timer = document.getElementById('studyTimer');
  const timerFill = timer.firstElementChild;
  let deckId = DECK_IDS[0];
  let deck = DECKS[deckId];
  let room = null;
  let passage = null;
  let marks = [];
  let choices = [];
  let mode = null;
  let current = null;
  let order = [];
  let pos = 0;
  let shown = 0;
  let speakShown = 0;
  let seated = false;
  let studying = false;
  let dimmed = false;
  let paid = new Set();
  let weakDrilled = false;
  let practicing = false;
  let sitSeconds = 0;
  let paidAt = null;
  let drill = null;
  let diamondSeconds = 0;
  let sitDiamonds = 0;
  let heldDiamonds = 0;
  let sitWords = 0;
  let extraAsked = false;
  let extraAskedAt = 0;
  let speakRun = 0;
  let speakLines = [];
  let speakLine = 0;
  let speakMarks = [];
  let speakTakes = [];
  let replaying = null;
  let afterReplay = null;
  let micState = 'idle';
  let micCount = 0;
  let micAllowed = false;
  let listening = null;

  showFurigana(loadFurigana());
  showTranslation(false);
  bindFontButtons(smaller, bigger, fitWord);

  function showChip(name) {
    modeChip.setAttribute('aria-label', MODES[name].name);
    modeChip.hidden = false;
  }

  function showNotice(text) {
    notice.textContent = text ?? '';
    notice.hidden = !text;
  }

  const relearning = () => deckId === RELEARN.id;
  const sitFull = () => sitWords >= certify.sitWords(deckId);
  const learnLeftNow = () => (relearning() ? certify.relearnLeft(PLAYER) : certify.learnLeft(PLAYER, deckId));
  const relearnDone = () => [...certify.relearnLearned(PLAYER), ...certify.relearnReady(PLAYER)];

  function relearnStatus() {
    const left = certify.relearnLeft(PLAYER).length;
    if (!certify.relearnCount(PLAYER)) {
      const waiting = certify.relearnWaiting(PLAYER);
      if (waiting) return `Đã quên ${waiting}/${CERTIFY.relearnGroup} ${RELEARN.unit}. Đủ ${CERTIFY.relearnGroup} ${RELEARN.unit} mới được học lại.`;
      return 'Bạn không có chứng chỉ nào bị quên.';
    }
    const due = certify.relearnDiamondsDue(PLAYER);
    if (left && due) return `Còn ${left} ${RELEARN.unit} cần học lại. Mở nhóm cần ${due} 💎.`;
    if (left) return `Còn ${left} ${RELEARN.unit} cần học lại.`;
    if (certify.relearnLearned(PLAYER).length) {
      if (!certify.relearnTriesLeft(PLAYER)) return `Hôm nay bạn đã thi nội bộ đủ ${CERTIFY.relearnTries} lần. Mai quay lại thi tiếp nhé.`;
      return 'Đã học xong. Hãy gặp cô giáo cuối phòng để thi nội bộ.';
    }
    return 'Bạn đã đủ điều kiện khảo thí. Hãy tới Trường khảo thí đăng ký nhé.';
  }

  function paintRelearnStart() {
    status.hidden = false;
    status.textContent = relearnStatus();
    for (const pick of [reviewPick, practicePick, speakPick, readPick]) pick.hidden = true;
    learnPick.hidden = false;
    const total = certify.relearnCount(PLAYER);
    const left = certify.relearnLeft(PLAYER).length;
    const learnedAll = left === 0 && relearnDone().length > 0;
    learnName.textContent = learnedAll ? MODES.today.name : RELEARN.label;
    learnInfo.textContent = total ? `${total - left}/${total}` : '—';
    learnPick.disabled = left === 0 && !learnedAll;
  }

  function statusText() {
    const left = certify.learnLeft(PLAYER, deckId).length;
    if (certify.finished(PLAYER, deckId)) return 'Bạn đã học hết bộ này.';
    if (certify.examTaken(PLAYER, deckId)) return 'Hôm nay bạn đã khảo thí lớp này. Mai quay lại học tiếp nhé.';
    if (left) return `Hôm nay còn ${left} ${deck.unit} cần học.`;
    if (certify.needsInternal(PLAYER, deckId)) {
      if (!certify.internalTriesLeft(PLAYER, deckId)) return `Hôm nay bạn đã thi nội bộ đủ ${CERTIFY.internalTries} lần. Mai quay lại thi tiếp nhé.`;
      return 'Đã học xong. Hãy gặp cô giáo cuối lớp để thi nội bộ.';
    }
    return 'Bạn đã đủ điều kiện khảo thí. Hãy tới Trường khảo thí đăng ký nhé.';
  }

  function paintReadStart() {
    const total = READINGS[room].passages.length;
    const open = openPassages(PLAYER, room).length;
    status.textContent = '';
    status.hidden = true;
    for (const pick of [...deckPicks, speakPick]) pick.hidden = true;
    readPick.hidden = false;
    readInfo.textContent = `📖 ${open}/${total}`;
    readPick.disabled = open === 0;
  }

  function paintExtra() {
    const cost = room || relearning() ? 0 : certify.extraCost(PLAYER, deckId);
    const seeds = purse.count(BOOST_SEED);
    extraPick.hidden = !cost || !seeds;
    extraPick.disabled = seeds < cost;
    extraAsked &&= !extraPick.hidden && !extraPick.disabled;
    extraName.textContent = extraAsked ? `Dùng ${cost} hạt?` : 'Học thêm';
    extraInfo.textContent = `${seeds}/${cost}`;
  }

  function openExtra() {
    if (!extraAsked) {
      extraAsked = true;
      extraAskedAt = performance.now();
      paintExtra();
      return;
    }
    if (performance.now() - extraAskedAt < EXTRA_CONFIRM_MS) return;
    extraAsked = false;
    certify.openExtra(PLAYER, deckId, purse);
    paintStart();
  }

  function paintStart() {
    paintExtra();
    if (room) {
      paintReadStart();
      return;
    }
    if (relearning()) {
      paintRelearnStart();
      return;
    }
    status.hidden = false;
    readPick.hidden = true;
    for (const pick of deckPicks) pick.hidden = false;
    const batch = certify.batch(PLAYER, deckId);
    const learning = batch.filter((item) => !item.ready);
    const done = learning.filter((item) => item.count >= CERTIFY.remember).length;
    const certified = certify.certifiedCount(PLAYER, deckId);
    const examTaken = certify.examTaken(PLAYER, deckId);
    const learnedAll = learning.length > 0 && !examTaken && (sitFull() || !certify.learnLeft(PLAYER, deckId).length);
    status.textContent = statusText();
    learnName.textContent = MODES[learnedAll ? 'today' : 'learn'].name;
    learnInfo.textContent = learning.length ? `${done}/${learning.length}` : '—';
    const total = certify.deckSize(deckId);
    reviewInfo.textContent = `🎓 ${certified}/${total}`;
    learnPick.disabled = learning.length === 0 || examTaken;
    reviewPick.disabled = certified === 0;
    speakPick.hidden = !Recognition;
    speakInfo.textContent = `🎓 ${certified}/${total}`;
    speakPick.disabled = certified === 0;
    practiceInfo.textContent = `${CERTIFY.practiceMinutes} phút`;
    practicePick.disabled = !certify.canPractice(PLAYER, deckId);
  }

  function pay(name) {
    if (paid.has(name)) return true;
    const fee = name === 'read' ? certify.fee(deckId, readingFee()) : certify.studyFee(deckId, name);
    const gems = name === 'learn' && relearning() ? certify.relearnDiamondsDue(PLAYER) : 0;
    if (purse.diamonds < gems) {
      showNotice(`Không đủ kim cương xanh! Cần ${gems} 💎.`);
      return false;
    }
    if (!purse.spend(fee)) {
      showNotice(notEnough(fee));
      return false;
    }
    if (gems) certify.payRelearnGroup(PLAYER, purse);
    economy.tuition(classTeacherOf(deckId), fee);
    if (!paid.size) paidAt = sitSeconds;
    paid.add(name);
    onPaid?.(name, deckId);
    showNotice(null);
    return true;
  }

  const sitUsed = () => sitSeconds - sitStartAt(paidAt);

  function endSit(result = null) {
    if (!seated) return;
    seated = false;
    onSitOver?.(result);
  }

  function startDrill(name) {
    endDrill();
    drill = { deck: deckId, name, from: sitSeconds };
  }

  function showDiamonds() {
    if (!heldDiamonds) return;
    onDrillDiamond?.(heldDiamonds);
    heldDiamonds = 0;
  }

  function endDrill() {
    showDiamonds();
    if (!drill) return;
    const gained = drillIntellect(drill.deck, drill.name, sitSeconds - drill.from);
    drill = null;
    if (gained > 0) onDrillIntellect?.(gained);
  }

  function stopMode() {
    endDrill();
    stopSpeak();
    stopVoice();
    body.classList.remove('reading');
    passageBox.hidden = true;
    passage = null;
    mode = null;
    current = null;
    timer.hidden = true;
    music?.stop();
  }

  function showStart() {
    stopMode();
    extraAsked = false;
    setStudying(false);
    start.hidden = false;
    body.hidden = true;
    modeChip.hidden = true;
    paintStart();
  }

  function fitWord() {
    word.style.fontSize = '';
    const room = word.clientWidth;
    const need = word.scrollWidth;
    if (room > 0 && need > room) {
      word.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(word).fontSize) * room) / need)}px`;
    }
  }

  function exampleNodes({ title: situation, lines }, follow) {
    const ja = el('p', 'study-example-ja');
    ja.lang = 'ja';
    const vi = el('p', 'study-example-vi');
    const [only] = lines;
    if (lines.length === 1 && !only[0]) {
      const spoken = spokenOf(only[1]);
      ja.classList.toggle('spoken', spoken !== null);
      ja.append(japanese(markFollow(spoken ?? only[1], follow)));
      vi.textContent = only[2];
      return [ja, vi];
    }
    ja.append(
      ...(situation ? [el('span', 'study-situation', situation)] : []),
      ...lines.map(([speaker, text]) => {
        const words = el('span', 'study-words');
        words.append(japanese(text));
        return speakerLine(speaker, words);
      }),
    );
    vi.append(...lines.filter((line) => line[2]).map(([speaker, , text]) => translationLine(speaker, text)));
    return [ja, vi];
  }

  function showExamples(examples, follow = []) {
    example.replaceChildren(...examples.flatMap((item) => exampleNodes(item, follow)));
  }

  function kanjiLines({ char, hanViet: name, parts, on, kun }) {
    const head = el('span', 'study-kanji-head', `${char} ${name}`);
    if (parts) head.append(el('span', 'study-kanji-parts', parts));
    const reads = el('span', 'study-kanji-reads');
    reads.lang = 'ja';
    for (const [tag, text] of [['音', on], ['訓', kun]]) {
      if (!text) continue;
      const group = el('span', 'study-kanji-read');
      group.append(el('span', 'study-kanji-tag', tag), text);
      reads.append(group);
    }
    return [head, reads];
  }

  function japaneseSpan(className, text) {
    const span = el('span', className);
    span.lang = 'ja';
    span.append(japanese(text));
    return span;
  }

  const NUANCE = /［([^］]+)］/g;

  function grammarGloss(gloss) {
    const line = el('span', 'study-grammar-gloss');
    line.append(japaneseSpan('study-grammar-text', gloss.replace(NUANCE, '').trim()));
    const nuances = [...gloss.matchAll(NUANCE)].flatMap((match) => match[1].split(/[・／]/));
    if (nuances.length) {
      const tags = el('span', 'study-grammar-tags');
      tags.append(...nuances.map((nuance) => japaneseSpan('study-grammar-tag', nuance)));
      line.append(tags);
    }
    return line;
  }

  function grammarForm(form) {
    const line = el('span', 'study-grammar-form');
    const [before, after] = form.split(/\s*＋\s*/);
    if (after === undefined) {
      line.append(japaneseSpan('study-grammar-text', form));
      return line;
    }
    const [, ending, remark] = after.match(/^(.*?)(?:（([^）]{3,})）)?$/);
    line.append(
      ...before.split('／').map((part) => japaneseSpan('study-grammar-pill', part)),
      el('span', 'study-grammar-plus', '＋'),
      japaneseSpan('study-grammar-ending', ending),
    );
    if (remark) {
      const note = el('span', 'study-grammar-remark');
      note.append(japanese(remark));
      line.append(note);
    }
    return line;
  }

  const JAPANESE_RUN = /([\u3040-\u30ff\u3400-\u9fff々〜～]+)/;

  function grammarExplain(explain) {
    const text = el('span', 'study-grammar-explain');
    text.append(
      ...explain.split(JAPANESE_RUN).map((part, i) => (i % 2 ? japaneseSpan('study-grammar-ja', part) : document.createTextNode(part))),
    );
    return text;
  }

  function grammarSection(label, content) {
    const section = el('span', 'study-grammar-section');
    section.append(el('span', 'study-grammar-label', label), content);
    return section;
  }

  function grammarLines({ gloss, form, explain }) {
    const box = el('span', 'study-grammar-box');
    if (form) box.append(grammarSection('Cách nối', grammarForm(form)));
    if (explain) box.append(grammarSection('Lưu ý', grammarExplain(explain)));
    return [gloss && grammarGloss(gloss), box.childElementCount && box].filter(Boolean);
  }

  function markFollow(text, follow) {
    let marked = text;
    for (const tail of follow) {
      const at = marked.lastIndexOf(tail);
      const before = marked.slice(0, at);
      if (at < 0 || before.split('[').length !== before.split(']').length || before.split('⟪').length !== before.split('⟫').length || before.split('{').length !== before.split('}').length) continue;
      marked = `${before}⟪${tail}⟫${marked.slice(at + tail.length)}`;
    }
    return marked;
  }

  function fill(key) {
    current = key;
    const card = unitOf(key);
    word.replaceChildren(japanese(card.word));
    fitWord();
    reading.textContent = card.reading;
    hanViet.textContent = card.hanViet;
    hanViet.classList.remove('show');
    word.classList.toggle('has-hint', Boolean(card.hanViet));
    meaning.textContent = card.meaning;
    note.classList.toggle('grammar', Boolean(card.grammar));
    if (card.kanji) note.replaceChildren(...kanjiLines(card.kanji));
    else if (card.grammar) note.replaceChildren(...grammarLines(card.grammar));
    else note.textContent = card.note;
    showExamples(card.examples, card.grammar?.follow);
    stopVoice();
    voice.hidden = !card.audio;
  }

  function showFurigana(on) {
    panel.classList.toggle('no-furigana', !on);
    furiganaBtn.setAttribute('aria-pressed', String(on));
    const label = on ? 'Ẩn furigana' : 'Hiện furigana';
    furiganaBtn.title = label;
    furiganaBtn.setAttribute('aria-label', label);
  }

  function showTranslation(on) {
    panel.classList.toggle('show-vi', on);
    translateBtn.setAttribute('aria-pressed', String(on));
    const label = on ? 'Ẩn bản dịch tiếng Việt' : 'Hiện bản dịch tiếng Việt';
    translateBtn.title = label;
    translateBtn.setAttribute('aria-label', label);
  }

  function setCovered(covered) {
    body.classList.toggle('covered', covered);
    meaning.textContent = covered ? '?' : unitOf(current).meaning;
    remembered.hidden = covered;
  }

  const waitLeft = () => Math.max(0, certify.viewSeconds(deckId) - shown);

  function paintLearnCount() {
    timerFill.style.transform = `scaleX(${Math.min(1, shown / certify.viewSeconds(deckId))})`;
    remembered.disabled = waitLeft() > 0;
  }

  function paintSpeakTime() {
    timerFill.style.transform = `scaleX(${Math.min(1, speakShown / SPEAK.dialogSeconds)})`;
    next.disabled = speakShown < SPEAK.dialogSeconds;
  }

  function restartTimer(paint = paintLearnCount) {
    timer.hidden = false;
    paint();
  }

  function paintLearnOrder() {
    if (relearning()) {
      const left = certify.relearnLeft(PLAYER);
      modeChip.textContent = `${left.indexOf(current) + 1}/${left.length}`;
      return;
    }
    const learning = certify.batch(PLAYER, deckId).filter((item) => !item.ready);
    modeChip.textContent = `${learning.findIndex((item) => item.key === current) + 1}/${learning.length}`;
  }

  function nextLearn() {
    const left = learnLeftNow();
    if (!left.length) {
      showStart();
      return;
    }
    const at = left.indexOf(current);
    const key = at >= 0 && left.length > 1 ? left[(at + 1) % left.length] : at >= 0 ? current : left[0];
    shown = 0;
    fill(key);
    showTranslation(false);
    setCovered(true);
    restartTimer();
    paintLearnOrder();
  }

  const learnedToday = () =>
    certify
      .batch(PLAYER, deckId)
      .filter((item) => !item.ready && item.count >= CERTIFY.remember)
      .map((item) => item.key);

  function beginLearn() {
    if (relearning()) {
      if (!certify.relearnLeft(PLAYER).length) {
        browse(relearnDone(), 'today');
        return;
      }
    } else if (certify.examTaken(PLAYER, deckId)) return;
    else if (sitFull() || !certify.learnLeft(PLAYER, deckId).length) {
      browse(learnedToday(), 'today');
      return;
    }
    if (!pay('learn')) return;
    startDrill('learn');
    mode = 'learn';
    music?.start();
    setStudying(true);
    showChip('learn');
    current = null;
    nav.hidden = true;
    start.hidden = true;
    body.hidden = false;
    nextLearn();
  }

  function renderReview() {
    fill(order[pos]);
    modeChip.textContent = `${pos + 1}/${order.length}`;
  }

  async function beginReview() {
    if (exams.running || !pay('review')) return;
    startDrill('review');
    if (!weakDrilled) {
      weakDrilled = true;
      const keys = certify.reviewQuestions(PLAYER, deckId);
      if (keys.length) certify.gradeReview(PLAYER, deckId, await exams.run({ deck: deckId, keys }));
      if (!seated) return;
    }
    browse(shuffle(certify.certified(PLAYER, deckId)), 'review');
  }

  const practiceScore = ({ right, total, score }) => `Luyện thi: ${right}/${total} (${Math.round(score * 100)}%).`;

  function practiceText(graded) {
    const line = practiceScore(graded);
    return graded.wrong.length ? `${line} Sai: ${graded.wrong.map(unitLabel).join(', ')}.` : line;
  }

  async function beginPractice() {
    if (exams.running || !certify.canPractice(PLAYER, deckId)) return;
    const clash = arenaClash(PRACTICE_SPAN);
    if (clash) {
      showNotice(ARENA_CLASH[clash]);
      return;
    }
    if (!pay('practice')) return;
    const id = deckId;
    practicing = true;
    startDrill('practice');
    music?.start();
    let results = [];
    try {
      results = await exams.run({
        deck: id,
        keys: certify.practiceQuestions(PLAYER, id),
        minSeconds: CERTIFY.practiceMinutes * 60,
        more: (last) => certify.practiceExtra(PLAYER, id, last),
        cardOnly: true,
        holdWrong: true,
        onFold: () => setVisible(false),
      });
    } finally {
      practicing = false;
      endDrill();
      if (!mode) music?.stop();
    }
    if (!results) return;
    const graded = certify.gradePractice(results);
    if (sitUsed() >= certify.sitSeconds(id) - SIT_TAIL_SECONDS) endSit(practiceScore(graded));
    if (!seated || deckId !== id) return;
    showNotice(practiceText(graded));
    setVisible(true);
  }

  const readingOn = () => mode === 'read' && !!passage && marks.includes(null);

  function blankNode(blank, i) {
    const node = el('span', 'passage-blank');
    node.append(el('span', 'passage-no', CIRCLED[i] ?? `(${i + 1})`));
    const mark = marks[i];
    if (mark === null) {
      node.classList.toggle('now', i === marks.indexOf(null));
      return node;
    }
    node.classList.add(mark ? 'right' : 'wrong');
    node.append(japanese(blank.answer));
    return node;
  }

  function paintPassage() {
    const nodes = [];
    let from = 0;
    let i = 0;
    for (const match of passage.text.matchAll(MARKS)) {
      nodes.push(japanese(passage.text.slice(from, match.index)), blankNode(passage.blanks[i], i));
      from = match.index + match[0].length;
      i += 1;
    }
    nodes.push(japanese(passage.text.slice(from)));
    passageText.replaceChildren(...nodes);
    passageVi.textContent = passage.vi;
    const at = marks.indexOf(null);
    const total = passage.blanks.length;
    modeChip.textContent = `${at < 0 ? total : at + 1}/${total}`;
    passageOptions.replaceChildren(
      ...(at < 0
        ? []
        : choices.map((value, k) => {
            const button = el('button');
            button.type = 'button';
            button.lang = 'ja';
            button.append(el('span', 'kanji-letter', `${LETTERS[k]}. `), plainText(value));
            button.addEventListener('click', () => answerBlank(value));
            return button;
          })),
    );
    passageResult.hidden = at >= 0;
    passageNext.hidden = at >= 0;
    if (at < 0) passageResult.textContent = `Đúng ${marks.filter(Boolean).length}/${total}`;
  }

  function askBlank() {
    const at = marks.indexOf(null);
    choices = at < 0 ? [] : blankChoices(passage.blanks[at]);
    paintPassage();
  }

  function answerBlank(value) {
    const at = marks.indexOf(null);
    if (!readingOn() || at < 0) return;
    const correct = value === passage.blanks[at].answer;
    marks[at] = correct;
    if (correct) sounds?.correct();
    else sounds?.wrong();
    if (!marks.includes(null)) onRead?.(deckId);
    askBlank();
  }

  function nextPassage() {
    if (sitUsed() >= CERTIFY.sitSeconds) {
      endSit();
      return;
    }
    const picked = pickPassage(PLAYER, deckId, passage?.id ?? null);
    if (!picked) {
      showStart();
      return;
    }
    passage = picked;
    marks = passage.blanks.map(() => null);
    showTranslation(false);
    passageBox.closest('.study-scroll').scrollTop = 0;
    askBlank();
  }

  function beginRead() {
    if (!room || exams.running || !openPassages(PLAYER, deckId).length || !pay('read')) return;
    startDrill('read');
    mode = 'read';
    music?.start();
    setStudying(true);
    showChip('read');
    nav.hidden = true;
    start.hidden = true;
    body.hidden = false;
    body.classList.remove('covered');
    body.classList.add('reading');
    remembered.hidden = true;
    voice.hidden = true;
    passageBox.hidden = false;
    passage = null;
    nextPassage();
  }

  function browse(keys, chip) {
    if (!keys.length) return;
    mode = 'review';
    timer.hidden = true;
    music?.start();
    showTranslation(false);
    setStudying(true);
    showChip(chip);
    nav.hidden = false;
    prev.hidden = false;
    next.disabled = false;
    start.hidden = true;
    body.hidden = false;
    body.classList.remove('covered');
    remembered.hidden = true;
    remembered.disabled = false;
    order = keys;
    pos = 0;
    renderReview();
  }

  function go(step) {
    pos = (pos + step + order.length) % order.length;
    showTranslation(false);
    renderReview();
  }

  function answer() {
    if (mode !== 'learn' || !current || waitLeft() > 0) return;
    if (relearning()) certify.relearnRemember(PLAYER, current);
    else {
      certify.remember(PLAYER, deckId, current);
      onLearn?.(deckId);
    }
    sitWords += 1;
    if (sitFull()) {
      browse(learnedToday(), 'today');
      return;
    }
    nextLearn();
  }

  function later(run, ms) {
    const token = speakRun;
    setTimeout(() => {
      if (token === speakRun && mode === 'speak') run();
    }, ms);
  }

  function setMic(state, count = 0) {
    micState = state;
    micCount = count;
    paintMic();
  }

  function paintMic() {
    const recording = micState === 'listening';
    mic.disabled = micState === 'busy' || micState === 'wait' || replaying !== null;
    mic.classList.toggle('listening', recording);
    mic.textContent = micState === 'wait' ? String(micCount) : '🎤';
    for (const button of example.querySelectorAll('.speak-replay')) button.disabled = recording;
  }

  function dropSpeak() {
    speakRun += 1;
    const recognition = listening;
    listening = null;
    recognition?.abort();
    speakTakes = [];
    replaying = null;
    afterReplay = null;
  }

  function stopSpeak() {
    dropSpeak();
    speakArea.hidden = true;
    scoreText.textContent = '';
    micState = 'idle';
  }

  function segmentNode(segment, missed) {
    let node = document.createTextNode(segment.text);
    if (segment.reading) {
      const ruby = document.createElement('ruby');
      const rt = document.createElement('rt');
      rt.textContent = segment.reading;
      ruby.append(node, rt);
      node = ruby;
    }
    if (missed !== undefined && segment.sounds.length) {
      const span = el('span', missed ? 'speak-miss' : 'speak-ok');
      span.append(node);
      node = span;
    }
    if (segment.mark) {
      const mark = document.createElement('mark');
      mark.append(node);
      node = mark;
    }
    return node;
  }

  function replayButton(at) {
    const playing = replaying === at;
    const button = el('button', 'speak-replay', playing ? '■' : '▶\uFE0E');
    button.type = 'button';
    button.setAttribute('aria-label', playing ? 'Dừng' : 'Nghe lại');
    button.classList.toggle('playing', playing);
    button.classList.toggle('empty', !speakTakes[at]);
    button.disabled = micState === 'listening';
    button.addEventListener('click', () => toggleReplay(at));
    return button;
  }

  async function toggleReplay(at) {
    if (replaying === at) {
      stopVoice();
      endReplay(speakRun, at);
      return;
    }
    const take = speakTakes[at];
    if (!take || micState === 'listening') return;
    const token = speakRun;
    const done = () => endReplay(token, at);
    replaying = at;
    paintMic();
    renderSpeech();
    if (!(await playTake(take, done))) done();
  }

  function endReplay(token, at) {
    if (token !== speakRun || replaying !== at) return;
    const run = afterReplay;
    replaying = null;
    afterReplay = null;
    paintMic();
    renderSpeech();
    run?.();
  }

  function advance(run) {
    later(() => {
      if (replaying === null) run();
      else afterReplay = run;
    }, SPEAK_PAUSE);
  }

  async function keepTake(take, graded, outcome) {
    const takes = speakTakes;
    const at = speakLine;
    if (graded) takes[at] = null;
    const clip = await take.finish(outcome);
    if (!graded || !clip || takes !== speakTakes) return;
    takes[at] = clip;
    renderSpeech();
  }

  function renderSpeech() {
    const ja = el('p', 'study-example-ja');
    ja.lang = 'ja';
    const vi = el('p', 'study-example-vi');
    const situation = unitOf(current).examples[0].title;
    if (situation) ja.append(el('span', 'study-situation', situation));
    speakLines.forEach((item, i) => {
      const words = el('span', 'study-words');
      const misses = speakMarks[i];
      words.append(...speechSegments(item.text).map((segment, at) => segmentNode(segment, misses ? misses.has(at) : undefined)));
      const row = speakerLine(item.speaker, words, 'study-line speak-line');
      row.classList.toggle('now', i === speakLine);
      if (speakTakes[i] || canRecord()) row.append(replayButton(i));
      ja.append(row);
    });
    vi.append(...speakLines.filter((item) => item.vi).map((item) => translationLine(item.speaker, item.vi)));
    example.replaceChildren(ja, vi);
  }

  function playLine() {
    renderSpeech();
    if (speakLine >= speakLines.length) {
      finishDialog();
      return;
    }
    setMic('ready');
  }

  function replayDialog() {
    speakLine = 0;
    speakMarks = speakLines.map(() => null);
    scoreText.textContent = '';
    playLine();
  }

  function openDialog() {
    fill(order[pos]);
    modeChip.textContent = `${pos + 1}/${order.length}`;
    speakLines = speechLines(current);
    speakShown = 0;
    restartTimer(paintSpeakTime);
    replayDialog();
  }

  function nextDialog() {
    if (mode !== 'speak' || speakShown < SPEAK.dialogSeconds) return;
    dropSpeak();
    pos += 1;
    if (pos >= order.length) {
      endSit();
      return;
    }
    openDialog();
  }

  function finishDialog() {
    rewardSpeech(PLAYER, deckId, current, dayOf(gameNow()));
    advance(replayDialog);
  }

  function cooldown(left) {
    if (left <= 0) {
      setMic('ready');
      return;
    }
    setMic('wait', left);
    later(() => cooldown(left - 1), 1000);
  }

  function judge(heards) {
    grade(scoreSpeech(speakLines[speakLine].text, heards));
  }

  function grade(result) {
    speakMarks[speakLine] = result.misses;
    scoreText.textContent = `${Math.round(result.score * 100)}%`;
    renderSpeech();
    if (!result.passed) {
      sounds?.wrong(SPEAK_WRONG_VOLUME);
      cooldown(SPEAK.retry);
      return;
    }
    sounds?.correct(SPEAK_CORRECT_VOLUME);
    setMic('busy');
    speakLine += 1;
    if (speakLine < speakLines.length) advance(playLine);
    else later(playLine, SPEAK_PAUSE);
  }

  function listen() {
    if (mode !== 'speak') return;
    if (micState === 'listening') {
      listening?.stop();
      return;
    }
    if (micState !== 'ready') return;
    const token = speakRun;
    const line = speakLines[speakLine].text;
    const wordless = scoreWordlessSpeech(line);
    let said = [];
    let heards = null;
    let failure = null;
    let quiet = null;
    let done = false;
    let micOpened = false;
    let spoke = false;
    let recognition = null;
    const take = createTake();
    const session = {
      stop() {
        done = true;
        clearTimeout(quiet);
        take.stop();
        quiet = setTimeout(() => {
          recognition?.abort();
          settle();
        }, SPEAK_STOP_WAIT);
        recognition?.stop();
      },
      abort() {
        done = true;
        clearTimeout(quiet);
        take.stop();
        recognition?.abort();
      },
    };
    const live = () => token === speakRun && mode === 'speak' && listening === session;
    const wait = (ms) => {
      clearTimeout(quiet);
      quiet = setTimeout(() => session.stop(), ms);
    };
    const settle = () => {
      clearTimeout(quiet);
      if (!live()) return;
      listening = null;
      keepTake(take, Boolean(heards || (spoke && wordless)), { heard: Boolean(heards || spoke), failure });
      if (heards) {
        judge(heards);
        return;
      }
      if (spoke && wordless) {
        grade(wordless);
        return;
      }
      if (!micOpened || MIC_BLOCKED.has(failure)) scoreText.textContent = '🎤✗';
      setMic('ready');
    };
    const open = () => {
      recognition = new Recognition();
      recognition.lang = 'ja-JP';
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;
      recognition.continuous = true;
      recognition.onaudiostart = () => {
        micOpened = true;
        micAllowed = true;
        take.open();
      };
      recognition.onspeechstart = () => {
        spoke = true;
      };
      recognition.onspeechend = () => {
        if (wordless && !heards) wait(SPEAK_SILENCE);
      };
      recognition.onresult = (event) => {
        const pieces = [...event.results].map((result) => [...result].map((alternative) => alternative.transcript));
        heards = joinPieces([...said, ...pieces]);
        const result = scoreSpeech(line, heards);
        if (result.passed && result.ended) session.stop();
        else wait(SPEAK_SILENCE);
      };
      recognition.onerror = (event) => {
        failure = event.error;
      };
      recognition.onend = () => {
        if (done || MIC_FATAL.has(failure) || !live()) {
          settle();
          return;
        }
        said = heards ?? said;
        try {
          open();
        } catch {
          settle();
        }
      };
      recognition.start();
    };
    listening = session;
    scoreText.textContent = '';
    setMic('listening');
    wait(SPEAK_START_WAIT);
    if (micAllowed) take.open();
    try {
      open();
    } catch {
      settle();
    }
  }

  function beginSpeak() {
    if (exams.running || !Recognition) return;
    const keys = speechKeys(PLAYER, deckId, dayOf(gameNow()));
    if (!keys.length || !pay('speak')) return;
    startDrill('speak');
    mode = 'speak';
    timer.hidden = true;
    music?.stop();
    showTranslation(false);
    setStudying(true);
    showChip('speak');
    nav.hidden = false;
    prev.hidden = true;
    start.hidden = true;
    body.hidden = false;
    body.classList.remove('covered');
    remembered.hidden = true;
    speakArea.hidden = false;
    order = keys;
    pos = 0;
    openDialog();
  }

  function relearnRefusal() {
    if (!certify.relearnCount(PLAYER)) {
      const waiting = certify.relearnWaiting(PLAYER);
      if (waiting) return `Con mới quên ${waiting} ${RELEARN.unit}, đủ ${CERTIFY.relearnGroup} ${RELEARN.unit} hẵng học lại nhé.`;
      return 'Con không có chứng chỉ nào bị quên cả.';
    }
    if (!certify.relearnLearned(PLAYER).length) {
      if (certify.relearnQualified(PLAYER)) return 'Con đủ điều kiện khảo thí rồi.';
      return 'Con học lại ít nhất một từ rồi hẵng đến thi nhé.';
    }
    if (!certify.relearnTriesLeft(PLAYER)) return `Hôm nay con thi nội bộ đủ ${CERTIFY.relearnTries} lần rồi, mai quay lại nhé.`;
    return null;
  }

  function internalRefusal(id) {
    if (id === RELEARN.id) return relearnRefusal();
    const unit = DECKS[id].unit;
    if (certify.finished(PLAYER, id)) return 'Con học hết bộ này rồi, giỏi lắm!';
    if (certify.examTaken(PLAYER, id)) return 'Hôm nay con khảo thí rồi, mai quay lại nhé.';
    if (!certify.needsInternal(PLAYER, id)) return 'Con đủ điều kiện khảo thí hôm nay rồi.';
    const left = certify.learnLeft(PLAYER, id).length;
    if (left) return `Con học nốt ${left} ${unit} hôm nay rồi hẵng đến thi nhé.`;
    if (!certify.internalTriesLeft(PLAYER, id)) return `Hôm nay con thi nội bộ đủ ${CERTIFY.internalTries} lần rồi, mai quay lại nhé.`;
    return null;
  }

  function internalBlocker(id) {
    const refusal = internalRefusal(id);
    if (refusal) return refusal;
    const clash = arenaClash(INTERNAL_SPAN);
    if (clash) return ARENA_CLASH[clash];
    const fee = certify.fee(id, CERTIFY.internalFee);
    if (purse.money < fee) return `Lệ phí thi là ${coins(fee)}, con chưa đủ tiền.`;
    return null;
  }

  async function takeInternal(id) {
    if (exams.running) return null;
    const blocker = internalBlocker(id);
    if (blocker) return blocker;
    const fee = certify.fee(id, CERTIFY.internalFee);
    if (!purse.spend(fee)) return `Lệ phí thi là ${coins(fee)}, con chưa đủ tiền.`;
    economy.tuition(classTeacherOf(id), fee);
    if (id === RELEARN.id) return relearnInternal();
    const results = await exams.run({
      deck: id,
      keys: certify.beginInternal(PLAYER, id) ?? [],
      minSeconds: CERTIFY.internalMinutes * 60,
      more: (last) => certify.internalExtra(PLAYER, id, last),
      stops: (result) => certify.internalStops(PLAYER, id, result),
      cardOnly: true,
    });
    const graded = certify.gradeInternal(PLAYER, id, results);
    const right = results.filter((result) => result.correct).length;
    if (deckId === id && !start.hidden) paintStart();
    if (graded.passed) {
      onQualified?.(id);
      return `Đậu rồi (${right}/${results.length})! Con đủ điều kiện khảo thí hôm nay.`;
    }
    const parts = [`Chưa đậu (${right}/${results.length}).`];
    if (graded.failed.length) parts.push(`${graded.failed.length} ${DECKS[id].unit} mới cần học lại.`);
    if (graded.revoked.length) parts.push(`${graded.revoked.length} ${DECKS[id].unit} bị thu hồi chứng chỉ.`);
    return parts.join(' ');
  }

  async function relearnInternal() {
    const results = await exams.run({
      deck: null,
      keys: certify.beginRelearnInternal(PLAYER) ?? [],
      minSeconds: CERTIFY.internalMinutes * 60,
      more: (last) => certify.relearnInternalExtra(PLAYER, last),
      stops: (result) => !result.correct,
      cardOnly: true,
    });
    const graded = certify.gradeRelearnInternal(PLAYER, results);
    const right = results.filter((result) => result.correct).length;
    if (relearning() && !start.hidden) paintStart();
    if (graded.passed) {
      if (certify.relearnQualified(PLAYER)) onQualified?.(RELEARN.id);
      return `Đậu rồi (${right}/${results.length})! Con đủ điều kiện khảo thí.`;
    }
    const parts = [`Chưa đậu (${right}/${results.length}).`];
    if (graded.failed.length) parts.push(`${graded.failed.length} ${RELEARN.unit} cần học lại.`);
    if (graded.revoked.length) parts.push(`${graded.revoked.length} ${RELEARN.unit} bị thu hồi chứng chỉ.`);
    return parts.join(' ');
  }

  function setVisible(visible) {
    panel.classList.toggle('show', visible);
    panel.setAttribute('aria-hidden', String(!visible));
    reopen.hidden = visible || !seated;
    refreshFocus();
  }

  function reopenPanel() {
    setVisible(true);
    if (practicing) exams.unfold();
  }

  function focused() {
    return studying && panel.classList.contains('show');
  }

  function refreshFocus() {
    const on = panel.classList.contains('show');
    if (!on) dimmed = false;
    dim.classList.toggle('on', on);
    panel.classList.toggle('focus', on);
  }

  function setStudying(on) {
    studying = on;
    refreshFocus();
  }

  function useDeck(id) {
    deckId = id;
    deck = DECKS[id] ?? READINGS[id] ?? RELEARN;
    room = READINGS[id] ? id : null;
    title.textContent = deck.title;
    panel.setAttribute('aria-label', deck.label);
    reopen.textContent = `📜 ${deck.label}`;
  }

  setInterval(() => {
    if (!seated || document.visibilityState !== 'visible') return;
    sitSeconds += 1;
    if (drill && diamondDrill(drill.deck, drill.name) && diamondSeconds < certify.sitSeconds(drill.deck)) {
      diamondSeconds += 1;
      const earned = diamondsFor(diamondSeconds) - sitDiamonds;
      if (earned > 0) {
        sitDiamonds += earned;
        heldDiamonds += purse.earnRoomDiamonds(drill.deck, earned, dayOf(gameNow()));
      }
    }
    if (!exams.running && mode !== 'speak') showDiamonds();
    if (paid.size && sitUsed() % 60 === 0) {
      studyTime.add(PLAYER, deckId, 1);
      if (!room && !relearning()) onSitMinute?.(deckId);
    }
    if (sitUsed() >= certify.sitSeconds(deckId) && !practicing && mode !== 'read') endSit();
  }, 1000);

  setInterval(() => {
    if (mode !== 'speak' || !panel.classList.contains('show') || document.visibilityState !== 'visible') return;
    if (speakShown >= SPEAK.dialogSeconds) return;
    speakShown += 1;
    paintSpeakTime();
  }, 1000);

  setInterval(() => {
    if (mode !== 'learn' || !current || !panel.classList.contains('show') || document.visibilityState !== 'visible') return;
    if (waitLeft() <= 0) return;
    shown += 1;
    if (waitLeft() <= 0) certify.viewed(PLAYER, deckOf(current) ?? deckId, current);
    paintLearnCount();
  }, 1000);

  certify.onChange((actor) => {
    if (actor === PLAYER && !start.hidden && panel.classList.contains('show')) paintStart();
  });

  addEventListener('resize', fitWord);
  dim.addEventListener('transitionend', (event) => {
    if (event.propertyName === 'opacity') dimmed = dim.classList.contains('on');
  });
  useDeck(DECK_IDS[0]);
  learnPick.addEventListener('click', beginLearn);
  extraPick.addEventListener('click', openExtra);
  reviewPick.addEventListener('click', beginReview);
  speakPick.addEventListener('click', beginSpeak);
  practicePick.addEventListener('click', beginPractice);
  readPick.addEventListener('click', beginRead);
  passageNext.addEventListener('click', nextPassage);
  mic.addEventListener('click', listen);
  modeChip.addEventListener('click', showStart);
  body.addEventListener('click', (event) => {
    if (body.classList.contains('covered')) {
      if (!event.target.closest('button')) setCovered(false);
      return;
    }
    const onWord = Boolean(event.target.closest('.study-word')) && Boolean(hanViet.textContent);
    hanViet.classList.toggle('show', onWord && !hanViet.classList.contains('show'));
  });
  voice.addEventListener('click', (event) => {
    event.stopPropagation();
    if (voice.classList.contains('playing')) {
      stopVoice();
      return;
    }
    const clip = unitOf(current)?.audio;
    if (!clip) return;
    voice.classList.add('playing');
    const done = () => voice.classList.remove('playing');
    playVoice(clip, done).then((started) => started || done());
  });

  furiganaBtn.addEventListener('click', () => {
    const on = panel.classList.contains('no-furigana');
    showFurigana(on);
    try {
      localStorage.setItem(FURIGANA_KEY, on ? 'on' : 'off');
    } catch {}
  });
  translateBtn.addEventListener('click', () => showTranslation(!panel.classList.contains('show-vi')));
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => (mode === 'speak' ? nextDialog() : go(1)));
  remembered.addEventListener('click', answer);
  document.getElementById('studyClose').addEventListener('click', () => setVisible(false));
  reopen.addEventListener('click', reopenPanel);

  return {
    get visible() {
      return panel.classList.contains('show');
    },
    get focused() {
      return focused();
    },
    get dimmed() {
      return dimmed;
    },
    internalBlocker,
    takeInternal,
    open(id = DECK_IDS[0]) {
      useDeck(id);
      seated = true;
      paid = new Set();
      weakDrilled = false;
      sitSeconds = 0;
      paidAt = null;
      diamondSeconds = 0;
      sitDiamonds = 0;
      sitWords = 0;
      showNotice(null);
      showStart();
      setVisible(true);
    },
    show() {
      if (seated) reopenPanel();
    },
    close() {
      seated = false;
      if (practicing) exams.cancel();
      stopMode();
      setStudying(false);
      setVisible(false);
    },
  };
}
