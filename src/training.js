import { BLESSING, MIND, TRAINING } from './config.js';
import { between } from './random.js';
import { economy } from './economy.js';
import { certify } from './certify.js';
import { NPC } from './npcIds.js';

export const TRAINING_SPAN = TRAINING.minutes + 2;
const ASK_SECONDS = TRAINING.gap + Math.max(BLESSING.answerLock, (TRAINING.villagerAnswer[0] + TRAINING.villagerAnswer[1]) / 2);

export const trainingIntellect = (correct) => Math.min(TRAINING.maxIntellect, Math.floor(correct / TRAINING.intellectPer));

export const trainingEarned = (correct) => trainingIntellect(correct) - trainingIntellect(correct - 1);

export const trainingThink = () => Math.max(BLESSING.answerLock, between(...TRAINING.villagerAnswer));

export const trainingTriesLeft = (actor) => Math.max(0, TRAINING.dailyTries - certify.trainingsToday(actor));

export function payTraining(purse, actor, payer = actor) {
  if (!trainingTriesLeft(actor) || !purse.spend(TRAINING.fee)) return false;
  economy.tuition(NPC.teacher, TRAINING.fee, payer);
  certify.noteTraining(actor);
  return true;
}

export function trainingGain({ odds, diligence, need, short = 0, room = 1 }) {
  const asks = (TRAINING.minutes * 60) / ASK_SECONDS;
  const gained = Math.min(TRAINING.maxIntellect, (odds * asks) / TRAINING.intellectPer);
  const urgent = Math.min(gained, Math.max(0, short));
  const crowd = 1 - MIND.crowdCut * (1 - room);
  return ((urgent * TRAINING.shortValue + (gained - urgent) * MIND.intellectValue) * diligence - TRAINING.fee * need) * crowd;
}

export function trainingAnswers(answer, seconds = TRAINING.minutes * 60) {
  let left = seconds - BLESSING.firstQuiz;
  let correct = 0;
  while (left > 0) {
    left -= trainingThink();
    if (left < 0) break;
    if (answer()) correct += 1;
    left -= TRAINING.gap;
  }
  return correct;
}
