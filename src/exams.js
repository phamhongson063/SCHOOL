import { CERTIFY } from './config.js';
import { DECKS, deckOf } from './studyDecks.js';
import { examQuickCut } from './examRules.js';
import { practiceHold } from './drillRules.js';

const ANSWER_PAUSE_MS = 1200;

export function createExams({ quiz, sounds = null }) {
  let active = null;

  async function run({ deck, keys, minSeconds = 0, more = null, stops = null, cardOnly = false, quickCut = false, holdWrong = false, onFold = null }) {
    const session = {};
    active = session;
    const results = [];
    let endAt = performance.now() + minSeconds * 1000;
    try {
      for (let i = 0; ; i++) {
        const left = Math.ceil((endAt - performance.now()) / 1000);
        const key = i < keys.length ? keys[i] : left > 0 ? more?.(results.at(-1)?.key ?? null) : null;
        if (!key) break;
        const id = deck ?? deckOf(key);
        const count = i < keys.length ? `Câu ${i + 1}/${keys.length}` : `Câu ${i + 1}`;
        const clock = left > 0 ? `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
        const { correct, timeLeft = 0, expired = false } = await quiz.ask({
          key,
          seconds: CERTIFY.seconds[id],
          level: count,
          clock,
          brief: true,
          exam: true,
          cardOnly,
          closeAfter: ANSWER_PAUSE_MS,
          holdFor: holdWrong ? () => practiceHold((endAt - performance.now()) / 1000) : null,
          onFold,
          kind: Math.random() < 0.5 ? 'reading' : 'meaning',
          choices: DECKS[id].choices,
          onAnswer: (right) => (right ? sounds?.correct() : sounds?.wrong()),
        });
        if (active !== session) return null;
        const result = { key, correct: !!correct };
        if (quickCut) endAt -= examQuickCut(result.correct, timeLeft) * 1000;
        results.push(result);
        if (expired || stops?.(result)) break;
      }
    } finally {
      if (active === session) active = null;
    }
    return results;
  }

  return {
    get running() {
      return active !== null;
    },
    run,
    unfold() {
      if (active) quiz.unfold();
    },
    cancel() {
      if (!active) return;
      active = null;
      quiz.cancel();
    },
  };
}
