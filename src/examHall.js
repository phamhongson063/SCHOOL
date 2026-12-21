import { CERTIFY, TRAINING } from './config.js';
import { DECKS, DECK_IDS, RELEARN, unitOf, plainText, sentenceDeck } from './studyDecks.js';
import { certify } from './certify.js';
import { closable } from './dialog.js';
import { coins } from './format.js';
import { setRich } from './goldArt.js';
import { economy } from './economy.js';
import { hoursText, dayOf, DAY_MINUTES } from './clock.js';
import { EXAM_HOURS, EXAM_SPAN, examOpen } from './examRules.js';
import { traits } from './traits.js';
import { PLAYER } from './inventory.js';
import { NPC } from './npcIds.js';
import { RECORD_DAYS } from './mailbox.js';
import { TRAINING_SPAN, payTraining, trainingTriesLeft } from './training.js';

const CLASH_REASONS = { soon: 'Sắp tới giờ lôi đài, không kịp thi.', running: 'Lôi đài đang diễn ra, thi sau nhé.' };

export function unitLabel(key) {
  const card = unitOf(key);
  if (!card) return key;
  const word = plainText(card.word).replace(/[[\]]/g, '');
  if (!sentenceDeck(card.deck)) return word;
  return `${word} (ví dụ ${key.split(':')[2]})`;
}

export const qualifyTag = (deck) => `qualify:${deck}`;

export const passedInternalReason = (deck) => `Bạn đã đậu thi nội bộ lớp ${(DECKS[deck] ?? RELEARN).label}, đủ điều kiện dự khảo thí hôm nay.`;

export function retakeReason(deck) {
  const { label, unit } = DECKS[deck];
  return `Bạn rớt khảo thí lớp ${label} nhưng không có ${unit} mới nào cần học lại, được thi lại ngay hôm nay với lệ phí ${coins(certify.fee(deck, CERTIFY.retakeFee))} + ${CERTIFY.examIntellect} 💡 trí lực.`;
}

export function qualifyMail(deck, reason, minutes) {
  return {
    icon: '📝',
    lines: [`${reason} Hãy tới Trường khảo thí (${hoursText(EXAM_HOURS)}) gặp quan coi thi để đăng ký.`],
    place: 'Trường khảo thí',
    keep: true,
    expires: (dayOf(minutes) + 1) * DAY_MINUTES,
    tag: qualifyTag(deck),
  };
}

function examLines(info, result) {
  const pct = Math.round(result.score * 100);
  const lines = [`Kết quả khảo thí ${info.label}: ${result.right}/${result.total} câu đúng (${pct}%) — ${result.passed ? 'ĐẬU' : 'RỚT'}.`];
  const list = (keys) => keys.map(unitLabel).join(', ');
  if (result.certified.length) lines.push(`🎓 Cấp chứng chỉ ${result.certified.length} ${info.unit}: ${list(result.certified)}.`);
  if (result.failed.length) lines.push(`⛔ Dừng thi vì sai ${info.unit} bắt buộc. Cần học lại: ${list(result.failed)}.`);
  if (result.carried.length) lines.push(`↻ Giữ tư cách khảo thí: ${list(result.carried)}.`);
  if (result.revoked.length) lines.push(`⚠ Bị thu hồi chứng chỉ: ${list(result.revoked)}.`);
  return lines;
}

export function createExamHall({ purse, exams, mailbox, minutes, say, onRegister, onTrain, onRetakeReady, arenaClash = () => null }) {
  const dialog = document.getElementById('examDialog');
  const note = document.getElementById('examNote');
  const list = document.getElementById('examList');
  closable(dialog);

  function relearnBlocker(now) {
    if (!examOpen(now)) return `Trường khảo thí chỉ mở cửa ${hoursText(EXAM_HOURS)}.`;
    const clash = arenaClash(now, EXAM_SPAN);
    if (clash) return CLASH_REASONS[clash];
    if (!certify.relearnQualified(PLAYER)) return 'Bạn chưa đủ điều kiện: cần đậu thi nội bộ ở phòng học lại trước.';
    if (purse.intellect < CERTIFY.examIntellect) return `Bạn không đủ điều kiện: cần ${CERTIFY.examIntellect} 💡 trí lực (đang có ${purse.intellect}).`;
    return feeShort(RELEARN.id);
  }

  function blocker(deck, now) {
    if (deck === RELEARN.id) return relearnBlocker(now);
    if (!examOpen(now)) return `Trường khảo thí chỉ mở cửa ${hoursText(EXAM_HOURS)}.`;
    const clash = arenaClash(now, EXAM_SPAN);
    if (clash) return CLASH_REASONS[clash];
    if (certify.examTaken(PLAYER, deck)) return 'Hôm nay bạn đã khảo thí lớp này rồi.';
    if (certify.finished(PLAYER, deck)) return 'Bạn đã học hết bộ này.';
    if (!certify.qualified(PLAYER, deck)) return 'Bạn chưa đủ điều kiện: cần đậu thi nội bộ ở phòng học trước.';
    if (purse.intellect < CERTIFY.examIntellect) return `Bạn không đủ điều kiện: cần ${CERTIFY.examIntellect} 💡 trí lực (đang có ${purse.intellect}).`;
    return feeShort(deck);
  }

  function trainingBlocker(now) {
    if (!examOpen(now)) return `Trường khảo thí chỉ mở cửa ${hoursText(EXAM_HOURS)}.`;
    const clash = arenaClash(now, TRAINING_SPAN);
    if (clash) return CLASH_REASONS[clash];
    if (!certify.poolSize(PLAYER)) return 'Bạn chưa có từ nào để rèn luyện.';
    if (!trainingTriesLeft(PLAYER)) return `Hôm nay bạn đã rèn luyện đủ ${TRAINING.dailyTries} lần.`;
    return purse.money < TRAINING.fee ? `Bạn không đủ tiền lệ phí ${coins(TRAINING.fee)}.` : null;
  }

  function trainingRow(now) {
    const row = document.createElement('div');
    row.className = 'exam-row';
    const name = document.createElement('strong');
    name.textContent = 'Tổng rèn luyện';
    const info = document.createElement('span');
    info.className = 'exam-info';
    const reason = trainingBlocker(now);
    setRich(info, reason ?? `${TRAINING.minutes} phút · Lệ phí ${coins(TRAINING.fee)} · Còn ${trainingTriesLeft(PLAYER)}/${TRAINING.dailyTries} lượt`);
    info.classList.toggle('short', !!reason && purse.money < TRAINING.fee);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sched-primary';
    button.textContent = 'Rèn luyện';
    button.disabled = !!reason || exams.running;
    button.addEventListener('click', () => {
      if (trainingBlocker(minutes()) || exams.running) {
        render();
        return;
      }
      dialog.close();
      onTrain?.();
    });
    row.append(name, info, button);
    return row;
  }

  const examFee = (deck) => (deck === RELEARN.id ? certify.relearnExamFee(PLAYER) : certify.examFee(PLAYER, deck));

  function relearnRow(now) {
    const row = document.createElement('div');
    row.className = 'exam-row';
    const name = document.createElement('strong');
    name.textContent = RELEARN.label;
    const info = document.createElement('span');
    info.className = 'exam-info';
    const reason = relearnBlocker(now);
    setRich(info, reason ?? `${certify.relearnReady(PLAYER).length} ${RELEARN.unit} học lại`);
    info.classList.toggle('short', !!reason && reason === feeShort(RELEARN.id));
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sched-primary';
    button.textContent = 'Đăng ký thi';
    button.disabled = !!reason || exams.running;
    button.addEventListener('click', () => register(RELEARN.id));
    row.append(name, info, button);
    return row;
  }

  function feeShort(deck) {
    const fee = examFee(deck);
    return purse.money < fee ? `Bạn không đủ tiền lệ phí ${coins(fee)}.` : null;
  }

  function render() {
    const now = minutes();
    setRich(note, `Lệ phí: ${coins(CERTIFY.examFee)}, thi lại ${coins(CERTIFY.retakeFee)} + ${CERTIFY.examIntellect} 💡 trí lực. Bạn đang có ${purse.intellect} 💡.`);
    list.replaceChildren(
      ...DECK_IDS.map((deck) => {
        const row = document.createElement('div');
        row.className = 'exam-row';
        const name = document.createElement('strong');
        name.textContent = DECKS[deck].label;
        const info = document.createElement('span');
        info.className = 'exam-info';
        const reason = blocker(deck, now);
        const fee = certify.examFee(PLAYER, deck);
        const usual = certify.retaking(PLAYER, deck) ? CERTIFY.retakeFee : CERTIFY.examFee;
        const feeNote = fee === usual ? '' : ` · Lệ phí ${coins(fee)}`;
        setRich(info, reason ?? `${certify.batch(PLAYER, deck).length} ${DECKS[deck].unit} mới · 🎓 ${certify.certifiedCount(PLAYER, deck)}/${certify.deckSize(deck)}${feeNote}`);
        info.classList.toggle('short', !!reason && reason === feeShort(deck));
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sched-primary';
        button.textContent = 'Đăng ký thi';
        button.disabled = !!reason || exams.running;
        button.addEventListener('click', () => register(deck));
        row.append(name, info, button);
        return row;
      }),
      ...(certify.relearnCount(PLAYER) ? [relearnRow(now)] : []),
      ...(onTrain ? [trainingRow(now)] : []),
    );
  }

  function register(deck) {
    if (blocker(deck, minutes()) || exams.running) {
      render();
      return;
    }
    dialog.close();
    onRegister?.(deck);
  }

  async function sit(deck) {
    if (exams.running) return;
    const reason = blocker(deck, minutes());
    if (reason) {
      say?.(reason);
      return;
    }
    const fee = examFee(deck);
    if (!purse.payIntellect(CERTIFY.examIntellect)) return;
    if (!purse.spend(fee)) {
      purse.refundIntellect(CERTIFY.examIntellect);
      return;
    }
    economy.tuition(NPC.teacher, fee);
    mailbox.removeTag(qualifyTag(deck));
    if (deck === RELEARN.id) {
      await sitRelearn();
      return;
    }
    const results = await exams.run({
      title: `Khảo thí ${DECKS[deck].title}`,
      deck,
      keys: certify.examQuestions(PLAYER, deck),
      icon: '🎓',
      minSeconds: CERTIFY.examMinutes * 60,
      more: (last) => certify.examExtra(PLAYER, deck, last),
      stops: (result) => certify.examStops(PLAYER, deck, result),
      cardOnly: true,
      quickCut: true,
    });
    const result = certify.gradeExam(PLAYER, deck, results);
    traits.note(PLAYER, result.passed ? 'pass' : 'fail', dayOf(minutes()));
    mailbox.notify({ icon: result.passed ? '🎓' : '📄', lines: examLines(DECKS[deck], result), tab: 'cert', keep: true, days: RECORD_DAYS });
    if (!result.passed && !certify.examTaken(PLAYER, deck) && certify.qualified(PLAYER, deck)) onRetakeReady?.(deck);
    say?.(result.passed ? '🎓 Đậu khảo thí! Xem kết quả trong hộp thư nhé.' : '📄 Đã có kết quả khảo thí, xem hộp thư nhé.');
  }

  async function sitRelearn() {
    const results = await exams.run({
      title: `Khảo thí ${RELEARN.label.toLowerCase()}`,
      deck: null,
      keys: certify.relearnExamQuestions(PLAYER),
      icon: '🎓',
      minSeconds: CERTIFY.examMinutes * 60,
      more: (last) => certify.relearnExamExtra(PLAYER, last),
      stops: (result) => certify.relearnExamStops(PLAYER, result),
      cardOnly: true,
      quickCut: true,
    });
    const result = certify.gradeRelearnExam(PLAYER, results);
    traits.note(PLAYER, result.passed ? 'pass' : 'fail', dayOf(minutes()));
    mailbox.notify({ icon: result.passed ? '🎓' : '📄', lines: examLines(RELEARN, result), tab: 'cert', keep: true, days: RECORD_DAYS });
    say?.(result.passed ? '🎓 Đậu khảo thí! Xem kết quả trong hộp thư nhé.' : '📄 Đã có kết quả khảo thí, xem hộp thư nhé.');
  }

  return {
    get isOpen() {
      return dialog.open;
    },
    open() {
      render();
      dialog.showModal();
    },
    sit,
    startTraining() {
      const reason = trainingBlocker(minutes());
      if (reason) {
        say?.(reason);
        return false;
      }
      return payTraining(purse, PLAYER, null);
    },
  };
}
