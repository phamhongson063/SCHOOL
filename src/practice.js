import { Ledger, PLAYER } from './inventory.js';
import { economy } from './economy.js';
import { certify } from './certify.js';
import { traits } from './traits.js';
import { quests } from './quests.js';
import { createArena } from './arena.js';
import { createStudy } from './study.js';
import { lastStudy } from './lastStudy.js';
import { createExams } from './exams.js';
import { createExamHall, passedInternalReason, qualifyMail, qualifyTag, retakeReason } from './examHall.js';
import { createInternalDialog } from './internalDialog.js';
import { createKanjiQuiz } from './kanjiQuiz.js';
import { createUiSounds } from './uiSound.js';
import { StudyMusic } from './studyMusic.js';
import { createMailbox } from './mailbox.js';
import { createBag } from './bag.js';
import { createVitals } from './vitals.js';
import { createDex } from './dexBoard.js';
import { createCloudSync } from './cloudSync.js';
import { loadItemImages } from './itemArt.js';
import { leaveRoom } from './lodging.js';
import { createRoomSeats } from './roomSeats.js';
import { STUDY_HALLS, STUDY_SEATS_PER_HALL } from './studyHallList.js';
import { DECKS, READINGS } from './studyDecks.js';
import { EXAM_HOURS, examOpen } from './examRules.js';
import { CERTIFY, ENERGY } from './config.js';
import { clockText, dateText, dayOf, gameNow, hoursText } from './clock.js';
import { el } from './dialog.js';
import { loadingDone, loadingStep, relaunch, startGame } from './loading.js';

const NOTE_SECONDS = 6;
const ENERGY_TICK_MS = 2000;
const CLOCK_TICK_MS = 5000;

startGame();
document.body.classList.add('practice');
const page = document.getElementById('practice');
const rooms = document.getElementById('practiceRooms');
const note = document.getElementById('practiceNote');
const stats = document.getElementById('practiceStats');
const clockLabel = document.getElementById('practiceClock');
const gameButton = document.getElementById('practiceGame');
const studyPanel = document.getElementById('study');
const sleepVeil = document.getElementById('sleepVeil');
const sleepEnergy = document.getElementById('sleepEnergy');

const itemImages = loadItemImages();
const ledger = new Ledger();
const purse = ledger.purse(PLAYER);
economy.attach({ ledger });
const arena = createArena({ ledger });
const uiSounds = createUiSounds();
const studyMusic = new StudyMusic({ study: ['assets/music/study'] });
const seats = createRoomSeats(
  STUDY_HALLS.map((hall) => hall.deck),
  STUDY_SEATS_PER_HALL,
);
let seat = null;
let examSeated = false;
let noteTimer = 0;

const now = () => performance.now() / 1000;
const minutes = () => gameNow();
const busy = () => examSeated || exams.running;

function say(text) {
  clearTimeout(noteTimer);
  note.textContent = text ?? '';
  note.hidden = !text;
  if (text) noteTimer = setTimeout(() => (note.hidden = true), NOTE_SECONDS * 1000);
}

createBag(purse);
createVitals(purse);
createDex();
createCloudSync();
const mailbox = createMailbox({
  onTravel: () => {},
  onClaim({ money = 0, intellect = 0 }) {
    if (money > 0) economy.reward(purse, money);
    if (intellect > 0) purse.addIntellect(intellect);
    uiSounds.correct();
  },
});

function sendQualifyMail(deck, reason) {
  mailbox.removeTag(qualifyTag(deck));
  mailbox.notify(qualifyMail(deck, reason, minutes()));
}

const kanjiQuiz = createKanjiQuiz({ practiceOpen: (item) => certify.groupsCertified(PLAYER, item.deck, item.groups) });
const exams = createExams({ quiz: kanjiQuiz, sounds: uiSounds });
const internalDialog = createInternalDialog();
const examHall = createExamHall({
  purse,
  exams,
  mailbox,
  minutes,
  say,
  onRegister: (deck) => sitExam(() => examHall.sit(deck)),
  onTrain: null,
  onRetakeReady: (deck) => sendQualifyMail(deck, retakeReason(deck)),
  arenaClash,
});

function arenaClash(at, span) {
  arena.leave(PLAYER, at);
  return arena.clash(PLAYER, at, span);
}

const playerQuest = (kind, deck = null) => quests.note(PLAYER, kind, dayOf(minutes()), 1, deck);

const study = createStudy({
  purse,
  music: studyMusic,
  sounds: uiSounds,
  exams,
  arenaClash: (span) => arenaClash(minutes(), span),
  onPaid(mode, deck) {
    traits.practice(PLAYER, 'study', minutes());
    traits.note(PLAYER, 'study', dayOf(minutes()));
    if (mode === 'review') playerQuest('review', deck);
  },
  onQualified: (deck) => sendQualifyMail(deck, passedInternalReason(deck)),
  onLearn: (deck) => playerQuest('learn', deck),
  onSitMinute: (deck) => playerQuest('sit', deck),
  onRead: (room) => playerQuest('read', room),
  onDrillIntellect(amount) {
    purse.addIntellect(amount);
    uiSounds.correct();
  },
  onDrillDiamond: () => uiSounds.correct(),
  onSitOver(result) {
    if (!seat) return;
    seats.turnOver(seat, PLAYER, now());
    seat = null;
    study.close();
    say(result ?? `Hết lượt ngồi. Sang ghế khác hoặc đợi ${Math.round(CERTIFY.seatRest / 60)} phút.`);
    render();
  },
});

function leaveSeat() {
  if (!seat) return;
  seats.leave(seat, PLAYER);
  seat = null;
  study.close();
}

function standUp() {
  leaveSeat();
  render();
}

function sitStudy(deck) {
  if (busy() || purse.sleeping) return;
  if (seat?.deck === deck) {
    study.show();
    return;
  }
  leaveSeat();
  const taken = seats.take(deck, PLAYER, now());
  if (!taken) {
    say(`Ghế này phải đợi ${Math.ceil(seats.waitLeft(deck, PLAYER, now()) / 60)} phút nữa.`);
    render();
    return;
  }
  seat = taken;
  say(null);
  study.open(deck);
  render();
}

async function sitExam(run) {
  if (busy()) return;
  leaveSeat();
  examSeated = true;
  render();
  try {
    await run();
  } finally {
    examSeated = false;
    render();
  }
}

function askInternal(deck) {
  if (busy() || purse.sleeping) return;
  const blocker = study.internalBlocker(deck);
  if (blocker) {
    say(blocker);
    return;
  }
  internalDialog.ask(deck, {
    onAccept: () =>
      sitExam(async () => {
        const line = await study.takeInternal(deck);
        if (line) say(line);
      }),
    onCancel: () => {},
  });
}

function openExamHall() {
  if (busy() || purse.sleeping) return;
  if (!examOpen(minutes())) {
    say(`Trường khảo thí mở cửa ${hoursText(EXAM_HOURS)}, bạn quay lại sau nhé!`);
    return;
  }
  examHall.open();
}

function button(text, look, onClick, { blocked = busy(), label = text } = {}) {
  const node = el('button', look, text);
  node.type = 'button';
  node.setAttribute('aria-label', label);
  node.disabled = blocked || purse.sleeping;
  node.addEventListener('click', onClick);
  return node;
}

function progressBar(ratio) {
  const bar = el('span', 'practice-bar');
  const fill = el('span', 'practice-fill');
  fill.style.width = `${ratio * 100}%`;
  bar.append(fill);
  return bar;
}

function row({ name, info = '', ratio = null, actions, className = '' }) {
  const node = el('div', `exam-row practice-row ${className}`);
  const box = el('span', 'practice-actions');
  box.append(...actions);
  node.append(el('strong', '', name), el('span', 'exam-info', info));
  if (ratio !== null) node.append(progressBar(ratio));
  node.append(box);
  return node;
}

const hallRatio = (deck) => (DECKS[deck] ? certify.certifiedCount(PLAYER, deck) / certify.deckSize(deck) : null);

function hallInfo(deck) {
  if (seat?.deck === deck) return 'Đang ngồi học';
  const wait = seats.waitLeft(deck, PLAYER, now());
  if (wait > 0) return `Đợi ${Math.ceil(wait / 60)} phút`;
  if (!DECKS[deck]) return '';
  return `🎓 ${certify.certifiedCount(PLAYER, deck)}/${certify.deckSize(deck)} · ${Math.floor(hallRatio(deck) * 100)}%`;
}

function featuredDeck() {
  const deck = seat?.deck ?? lastStudy.deck;
  return STUDY_HALLS.some((hall) => hall.deck === deck) ? deck : STUDY_HALLS[0].deck;
}

function hallRow({ deck, name }) {
  const here = seat?.deck === deck;
  const featured = featuredDeck() === deck;
  const actions = here
    ? [...(study.visible ? [] : [button('Tiếp tục', 'sched-primary', () => study.show(), { blocked: examSeated })]), button('Rời ghế', 'sched-ghost', standUp, { blocked: examSeated })]
    : [button('Học', featured ? 'sched-primary' : 'practice-soft', () => sitStudy(deck), { label: `Học ${name}` })];
  if (!READINGS[deck]) actions.push(button('Thi', 'sched-ghost', () => askInternal(deck), { label: `Thi nội bộ ${name}` }));
  return row({ name, info: hallInfo(deck), ratio: hallRatio(deck), actions, className: here ? 'featured here' : featured ? 'featured' : '' });
}

function examHallRow() {
  const register = button('Đăng ký thi', 'practice-soft practice-wide', openExamHall);
  return row({ name: 'Trường khảo thí', info: hoursText(EXAM_HOURS), actions: [register] });
}

function render() {
  rooms.replaceChildren(...STUDY_HALLS.map(hallRow), examHallRow());
  gameButton.disabled = busy();
}

function paintStats() {
  stats.textContent = `💡 ${purse.intellect} · 💎 ${purse.diamonds}`;
}

function paintClock() {
  const at = minutes();
  clockLabel.textContent = `${dateText(at)} · ${clockText(at)}`;
}

function paintSleep() {
  sleepVeil.classList.toggle('on', purse.sleeping);
  sleepEnergy.textContent = `⚡ ${Math.floor(purse.energy)}/${ENERGY.max}`;
}

function tickEnergy() {
  if (document.hidden || purse.sleeping) return;
  const activity = seat ? 'study' : busy() ? 'seated' : 'idle';
  purse.liveEnergy(minutes(), activity, 'idle', 'idle');
}

document.getElementById('wakeBtn').addEventListener('click', () => {
  leaveRoom(PLAYER);
  purse.setSleeping(false);
  paintSleep();
  render();
});

gameButton.addEventListener('click', () => {
  if (busy()) return;
  leaveSeat();
  relaunch('game');
});

new MutationObserver(render).observe(studyPanel, { attributes: true, attributeFilter: ['aria-hidden'] });
purse.onChange(paintStats);
certify.onChange((actor) => {
  if (actor === PLAYER && !studyPanel.classList.contains('show')) render();
});

await itemImages.catch(() => {});
await loadingStep(1, 'Mở phòng học');
page.hidden = false;
paintStats();
paintClock();
paintSleep();
render();
tickEnergy();
setInterval(tickEnergy, ENERGY_TICK_MS);
setInterval(paintClock, CLOCK_TICK_MS);
loadingDone();
