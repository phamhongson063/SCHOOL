import { CERTIFY } from './config.js';
import { RELEARN } from './studyDecks.js';
import { certify } from './certify.js';

export const DAY_STAGE = {
  learn: 'learn',
  internal: 'internal',
  exam: 'exam',
  passed: 'passed',
  spent: 'spent',
  finished: 'finished',
  empty: 'empty',
  idle: 'idle',
};

function deckStage(actor, deck) {
  if (certify.finished(actor, deck)) return DAY_STAGE.finished;
  if (certify.examTaken(actor, deck)) return certify.passedToday(actor, deck) ? DAY_STAGE.passed : DAY_STAGE.spent;
  if (certify.learnLeft(actor, deck).length) return DAY_STAGE.learn;
  if (certify.qualified(actor, deck)) return DAY_STAGE.exam;
  if (!certify.needsInternal(actor, deck)) return DAY_STAGE.idle;
  return certify.internalTriesLeft(actor, deck) ? DAY_STAGE.internal : DAY_STAGE.spent;
}

function relearnOpenExam(actor) {
  if (certify.relearnInternalReady(actor)) return DAY_STAGE.internal;
  return certify.relearnQualified(actor) ? DAY_STAGE.exam : null;
}

function relearnStage(actor) {
  if (!certify.relearnCount(actor)) return certify.relearnPassedToday(actor) ? DAY_STAGE.passed : DAY_STAGE.empty;
  if (certify.relearnLeft(actor).length) return DAY_STAGE.learn;
  return relearnOpenExam(actor) ?? DAY_STAGE.spent;
}

const EXAM_STAGES = new Set([DAY_STAGE.internal, DAY_STAGE.exam]);

export function studyDay(actor, deck) {
  if (deck === RELEARN.id) {
    const total = certify.relearnCount(actor);
    return { stage: relearnStage(actor), openExam: relearnOpenExam(actor), learned: total - certify.relearnLeft(actor).length, total };
  }
  const learning = certify.batch(actor, deck).filter((item) => !item.ready);
  const stage = deckStage(actor, deck);
  return { stage, openExam: EXAM_STAGES.has(stage) ? stage : null, learned: learning.filter((item) => item.count >= CERTIFY.remember).length, total: learning.length };
}
