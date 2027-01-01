import { BLESSING, MIND, TRAINING } from './config.js';
import { between } from './random.js';
import { economy } from './economy.js';
import { certify } from './certify.js';
import { examOpen } from './examRules.js';
import { NPC } from './npcIds.js';

export const TRAINING_SPAN = TRAINING.minutes + 2;

const trainedListeners = [];

export const onTrained = (listener) => trainedListeners.push(listener);

export function trained(actor, minutes) {
  if (!(minutes > 0)) return;
  for (const listener of trainedListeners) listener(actor, Math.min(TRAINING.minutes, minutes));
}

const intellectForRatio = (ratio) => TRAINING.intellectTiers.find(([least]) => ratio >= least)?.[1] ?? 0;

export const trainingIntellect = ({ correct, total }, satFull) => (satFull && total >= TRAINING.minAnswers ? intellectForRatio(correct / total) : 0);

export const trainingThink = () => Math.max(BLESSING.answerLock, between(...TRAINING.villagerAnswer));

export const trainingTriesLeft = (actor) => Math.max(0, TRAINING.dailyTries - certify.trainingsToday(actor));

const examinerAt = (minutes) => (examOpen(minutes) ? NPC.teacher : NPC.nightTeacher);

export function payTraining(purse, actor, minutes, payer = actor) {
  if (!trainingTriesLeft(actor) || !purse.spend(TRAINING.fee)) return false;
  economy.tuition(examinerAt(minutes), TRAINING.fee, payer);
  certify.noteTraining(actor);
  return true;
}

export function trainingGain({ odds, diligence, need, short = 0, room = 1 }) {
  const gained = intellectForRatio(odds);
  const urgent = Math.min(gained, Math.max(0, short));
  const crowd = 1 - MIND.crowdCut * (1 - room);
  return ((urgent * TRAINING.shortValue + (gained - urgent) * MIND.intellectValue) * diligence - TRAINING.fee * need) * crowd;
}

export function trainingAnswers(answer, seconds = TRAINING.minutes * 60) {
  let left = seconds - BLESSING.firstQuiz;
  let correct = 0;
  let total = 0;
  while (left > 0) {
    left -= trainingThink();
    if (left < 0) break;
    total += 1;
    if (answer()) correct += 1;
    left -= TRAINING.gap;
  }
  return { correct, total };
}
