import { FIREWORKS, ODDS_MINUTES } from './config.js';
import { createStore, readSaved } from './persist.js';
import { gameMinutesOf } from './clock.js';
import { worldKey } from './saveKeys.js';
import { certify } from './certify.js';
import { unitOf } from './studyDecks.js';
import {
  SHOW_SECONDS,
  fireworksIntellect,
  fireworksOdds,
  fireworksPace,
  fireworksWorth,
  glyphsOf,
  knownKeys,
  npcWord,
  placeOrder,
  runTally,
  showKeys,
  skyTiles,
  wordLimit,
  wordPoints,
} from './fireworksRules.js';
import { fireworksLeft, fireworksSlots, fireworksWindow, showEnd, showStart, validSlot } from './fireworksSchedule.js';

const KEY = worldKey('fireworks');
const PHASES = ['open', 'live', 'done'];
const PRESENCE = gameMinutesOf(FIREWORKS.presenceSeconds);

const ids = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []);
const freshPlay = () => ({ index: 0, filled: [], since: null, missed: false, score: 0, words: 0, lastAt: null, glyphs: 0, spent: 0 });
const blankShow = (day, start) => ({ day, start, phase: 'open', entrants: [], joinedAt: {}, here: {}, keys: {}, runs: {}, cursor: {}, play: {}, pot: 0, places: [] });
const isCursor = (raw) => raw && Number.isInteger(raw.index) && raw.index >= 0 && Number.isFinite(raw.end) && (raw.ok === 0 || raw.ok === 1);

function cleanPlay(raw) {
  const play = freshPlay();
  if (!raw || typeof raw !== 'object') return play;
  for (const name of ['index', 'score', 'words', 'glyphs']) if (Number.isInteger(raw[name]) && raw[name] >= 0) play[name] = raw[name];
  for (const name of ['since', 'lastAt', 'spent']) if (Number.isFinite(raw[name])) play[name] = raw[name];
  play.filled = ids(raw.filled);
  play.missed = raw.missed === true;
  return play;
}

function cleanPlaces(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((place) => typeof place?.id === 'string')
    .map((place) => ({ id: place.id, score: Number.isFinite(place.score) ? place.score : 0, words: Number.isFinite(place.words) ? place.words : 0, prize: Number.isFinite(place.prize) ? place.prize : 0, intellect: Number.isFinite(place.intellect) ? place.intellect : 0 }));
}

function movedShow(raw) {
  const slot = fireworksSlots(raw.day)[0];
  if (!slot || raw.phase === 'done') return null;
  return { ...blankShow(raw.day, slot.start), entrants: ids(raw.entrants), pot: Number.isFinite(raw.pot) ? raw.pot : 0 };
}

function cleanShow(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.day) || !PHASES.includes(raw.phase)) return null;
  if (!validSlot(raw.start)) return movedShow(raw);
  const entrants = ids(raw.entrants);
  const shared = Array.isArray(raw.keys) ? ids(raw.keys).filter((key) => unitOf(key)) : null;
  const keys = {};
  for (const id of entrants) {
    const list = shared ?? ids(raw.keys?.[id]).filter((key) => unitOf(key));
    if (list.length) keys[id] = list;
  }
  if (raw.phase === 'live' && entrants.some((id) => !keys[id])) return null;
  const runs = {};
  for (const id of entrants) {
    const run = raw.runs?.[id];
    if (Array.isArray(run)) runs[id] = run.filter((entry) => Array.isArray(entry) && Number.isFinite(entry[0]) && Number.isInteger(entry[1]));
  }
  const play = {};
  for (const [id, value] of Object.entries(raw.play ?? {})) if (entrants.includes(id)) play[id] = cleanPlay(value);
  const joinedAt = Object.fromEntries(entrants.filter((id) => Number.isFinite(raw.joinedAt?.[id])).map((id) => [id, raw.joinedAt[id]]));
  const here = Object.fromEntries(entrants.filter((id) => Number.isFinite(raw.here?.[id])).map((id) => [id, raw.here[id]]));
  const cursor = Object.fromEntries(entrants.filter((id) => isCursor(raw.cursor?.[id])).map((id) => [id, { ...raw.cursor[id] }]));
  return { day: raw.day, start: raw.start, phase: raw.phase, entrants, joinedAt, here, keys, runs, cursor, play, pot: Number.isFinite(raw.pot) ? raw.pot : 0, places: cleanPlaces(raw.places) };
}

function cleanLast(raw) {
  if (!raw || !Number.isInteger(raw.day)) return null;
  return { day: raw.day, start: Number.isFinite(raw.start) ? raw.start : null, places: cleanPlaces(raw.places), entrants: ids(raw.entrants) };
}

function load() {
  try {
    const saved = readSaved(KEY);
    if (saved && typeof saved === 'object') {
      const totals = saved.totals && typeof saved.totals === 'object' ? Object.fromEntries(Object.entries(saved.totals).filter(([, total]) => Number.isFinite(total) && total > 0)) : {};
      const champions = Array.isArray(saved.champions) ? saved.champions.filter((item) => Number.isInteger(item?.day) && typeof item?.id === 'string').slice(0, FIREWORKS.champions) : [];
      return { show: cleanShow(saved.show), totals, champions, last: cleanLast(saved.last) };
    }
  } catch {}
  return { show: null, totals: {}, champions: [], last: null };
}

export function createFireworks({ charge, sponsor, pay, refund, award, prize, human }) {
  const state = load();
  const store = createStore(KEY, () => state);
  const finished = [];
  const oddsCache = new Map();

  const startOf = (show) => showStart(show.day, show.start);
  const endOf = (show) => showEnd(show.day, show.start);
  const showAt = (now) => {
    const window = fireworksWindow(now);
    return window && state.show?.day === window.day && state.show.start === window.slot ? state.show : null;
  };
  const secondsOf = (show, now) => Math.max(0, Math.min(SHOW_SECONDS, (now - startOf(show)) * 60));
  const keyAt = (show, id, index) => show.keys[id][index % show.keys[id].length];

  function tallyOf(show, id, seconds) {
    if (show.phase === 'open') return { score: 0, words: 0, lastAt: null };
    const play = show.play[id];
    if (play) return { score: play.score, words: play.words, lastAt: play.lastAt };
    return runTally(show.runs[id] ?? [], show.keys[id] ?? [], seconds);
  }

  function startWord(show, id, index, from) {
    const word = npcWord(id, keyAt(show, id, index), show.day);
    show.cursor[id] = { index, end: from + word.seconds, ok: word.correct ? 1 : 0 };
  }

  const hereUntil = (show, id) => secondsOf(show, show.here[id] ?? -Infinity);
  const nextIndex = (show, id) => (show.runs[id]?.at(-1)?.[1] ?? -1) + 1;
  const tenths = (seconds) => Math.round(seconds * 10) / 10;

  function enter(show, id, from) {
    show.keys[id] = showKeys(show.day, id);
    if (human(id)) {
      show.play[id] = freshPlay();
      return;
    }
    show.runs[id] = [];
    if (hereUntil(show, id) > from) startWord(show, id, 0, from);
  }

  function stepNpcs(show, seconds) {
    let changed = false;
    for (const [id, cursor] of Object.entries(show.cursor)) {
      const stop = Math.min(seconds, hereUntil(show, id));
      let at = cursor;
      while (at && at.end <= stop && at.end <= SHOW_SECONDS) {
        show.runs[id] ??= [];
        show.runs[id].push([tenths(at.end), at.index, at.ok]);
        startWord(show, id, at.index + 1, at.end);
        at = show.cursor[id];
        changed = true;
      }
      if (at && seconds > stop) {
        show.runs[id] ??= [];
        show.runs[id].push([tenths(Math.max(stop, show.runs[id].at(-1)?.[0] ?? 0)), at.index, 0]);
        delete show.cursor[id];
        changed = true;
      }
    }
    return changed;
  }

  function begin(show) {
    if (!show.entrants.length) {
      show.phase = 'done';
      return;
    }
    if (!(show.pot > 0)) show.pot = sponsor();
    for (const id of show.entrants) enter(show, id, show.joinedAt[id] ?? 0);
    show.phase = 'live';
  }

  function finish(show) {
    const rows = placeOrder(show.entrants.map((id) => ({ id, ...tallyOf(show, id, SHOW_SECONDS) })));
    let paid = 0;
    show.places = rows.map((row, rank) => {
      const share = row.score > 0 ? FIREWORKS.prizes[rank] ?? 0 : 0;
      const money = Math.floor(show.pot * share);
      if (money > 0) pay(row.id, money);
      paid += money;
      const intellect = fireworksIntellect(row.words);
      if (intellect > 0) award(row.id, intellect);
      return { id: row.id, score: row.score, words: row.words, prize: money, intellect };
    });
    refund(show.pot - paid);
    for (const place of show.places) if (place.score > 0) state.totals[place.id] = (state.totals[place.id] ?? 0) + place.score;
    const champion = show.places[0];
    if (champion && champion.score > 0) {
      state.champions = [{ day: show.day, id: champion.id }, ...state.champions].slice(0, FIREWORKS.champions);
    }
    show.phase = 'done';
    state.last = { day: show.day, start: show.start, places: show.places.map((place) => ({ ...place })), entrants: [...show.entrants] };
    for (const listener of finished) listener(state.last);
  }

  function advance(now) {
    const show = state.show;
    if (!show) return false;
    let changed = false;
    if (show.phase === 'open' && now >= startOf(show)) {
      begin(show);
      changed = true;
    }
    if (show.phase === 'live' && stepNpcs(show, secondsOf(show, now))) changed = true;
    if (show.phase === 'live' && now >= endOf(show)) {
      finish(show);
      changed = true;
    }
    return changed;
  }

  function liveShow(who, now) {
    const show = showAt(now);
    if (show?.phase !== 'live' || now >= endOf(show) || !show.play[who]) return null;
    return show;
  }

  function nextWord(play, seconds) {
    play.index += 1;
    play.filled = [];
    play.since = seconds;
    play.missed = false;
  }

  let tilesFor = { id: null, tiles: null };
  function tilesOf(key, salt) {
    const id = `${key}:${salt}`;
    if (tilesFor.id !== id) tilesFor = { id, tiles: skyTiles(key, salt) };
    return tilesFor.tiles;
  }

  function current(who, now) {
    const show = liveShow(who, now);
    if (!show) return null;
    const play = show.play[who];
    const seconds = secondsOf(show, now);
    if (play.since === null) play.since = seconds;
    let key = keyAt(show, who, play.index);
    if (seconds - play.since > wordLimit(key)) {
      certify.markWeak(who, key, false);
      nextWord(play, seconds);
      key = keyAt(show, who, play.index);
      store.save();
    }
    const limit = wordLimit(key);
    return {
      key,
      index: play.index,
      answer: glyphsOf(key),
      filled: [...play.filled],
      left: Math.max(0, limit - (seconds - play.since)),
      limit,
      score: play.score,
      words: play.words,
      tiles: tilesOf(key, `${show.day}:${play.index}`),
    };
  }

  function oddsOf(id, keys, now) {
    const stamp = Math.floor(now / ODDS_MINUTES);
    const cached = oddsCache.get(id);
    if (cached?.stamp === stamp && cached.size === keys.length) return cached.odds;
    const odds = fireworksOdds(id, keys);
    oddsCache.set(id, { stamp, size: keys.length, odds });
    return odds;
  }

  return {
    tick(now) {
      if (advance(now)) store.save();
    },
    register(who, now) {
      advance(now);
      const window = fireworksWindow(now);
      if (!window) return 'closed';
      if (showAt(now)?.entrants.includes(who)) return 'already';
      if (!charge(who, FIREWORKS.fee)) return 'poor';
      if (!showAt(now)) state.show = blankShow(window.day, window.slot);
      const show = state.show;
      show.entrants.push(who);
      show.joinedAt[who] = secondsOf(show, now);
      if (show.phase === 'live') enter(show, who, secondsOf(show, now));
      else advance(now);
      oddsCache.clear();
      store.save();
      return 'ok';
    },
    attend(who, now, until = now + PRESENCE) {
      advance(now);
      const show = showAt(now);
      if (!show?.entrants.includes(who) || show.phase === 'done' || human(who)) return;
      const fresh = !Number.isFinite(show.here[who]);
      show.here[who] = Math.max(show.here[who] ?? -Infinity, until);
      const seconds = secondsOf(show, now);
      const started = show.phase === 'live' && !show.cursor[who] && seconds < SHOW_SECONDS && hereUntil(show, who) > seconds;
      if (started) startWord(show, who, nextIndex(show, who), seconds);
      if (fresh || started) store.save();
    },
    leave(who, now) {
      const show = showAt(now);
      if (!show?.entrants.includes(who) || !Number.isFinite(show.here[who])) return;
      advance(now);
      show.here[who] = Math.min(show.here[who], now);
      if (show.phase === 'live' && stepNpcs(show, secondsOf(show, now))) store.save();
    },
    clash(who, now, span) {
      const show = showAt(now);
      if (!show?.entrants.includes(who) || show.phase === 'done') return false;
      return now + span > fireworksWindow(now).gather;
    },
    joined: (who, now) => !!showAt(now)?.entrants.includes(who),
    entrants: (now) => [...(showAt(now)?.entrants ?? [])],
    pot(now) {
      const show = showAt(now);
      return show && show.phase !== 'open' ? show.pot : prize();
    },
    worth(id, now, need, diligence) {
      const rivals = (showAt(now)?.entrants ?? []).filter((other) => other !== id);
      const keys = knownKeys(id);
      if (!keys.length) return -FIREWORKS.fee * need;
      const full = oddsOf(id, keys, now);
      const left = fireworksLeft(now) / FIREWORKS.minutes;
      const mine = { score: full.score * left, words: full.words * left };
      return fireworksWorth({ mine, rivals: rivals.map((other) => oddsOf(other, knownKeys(other), now).score), pot: prize(), need, diligence });
    },
    live(now) {
      const show = showAt(now);
      return show?.phase === 'live' && now < endOf(show);
    },
    playing: (who, now) => !!liveShow(who, now),
    intellectLeft(who, now) {
      const show = showAt(now);
      if (show?.phase === 'done') return 0;
      return FIREWORKS.intellectCap - (show ? fireworksIntellect(tallyOf(show, who, secondsOf(show, now)).words) : 0);
    },
    standings(now) {
      const show = showAt(now);
      if (!show) return [];
      if (show.phase === 'done') return show.places.map(({ id, score }) => ({ id, score }));
      const seconds = secondsOf(show, now);
      return placeOrder(show.entrants.map((id) => ({ id, ...tallyOf(show, id, seconds) }))).map(({ id, score }) => ({ id, score }));
    },
    current,
    shoot(who, char, now) {
      const word = current(who, now);
      if (!word) return null;
      const show = liveShow(who, now);
      const play = show.play[who];
      if (char !== word.answer[play.filled.length]) {
        play.missed = true;
        store.save();
        return 'wrong';
      }
      play.filled.push(char);
      if (play.filled.length < word.answer.length) {
        store.save();
        return 'hit';
      }
      const seconds = secondsOf(show, now);
      certify.markWeak(who, word.key, !play.missed);
      play.score += wordPoints(word.key);
      play.words += 1;
      play.glyphs += word.answer.length;
      play.spent += seconds - play.since;
      play.lastAt = seconds;
      nextWord(play, seconds);
      store.save();
      return 'done';
    },
    burstsBetween(from, to, now) {
      const show = showAt(now);
      if (show?.phase !== 'live') return [];
      const a = secondsOf(show, from);
      const b = secondsOf(show, to);
      const out = [];
      for (const [id, run] of Object.entries(show.runs)) {
        for (const [at, index, ok = 1] of run) if (ok && at > a && at <= b) out.push({ id, key: keyAt(show, id, index) });
      }
      return out;
    },
    result(now) {
      const show = showAt(now);
      return show?.phase === 'done' ? show.places.map((place) => ({ ...place })) : null;
    },
    lastResult: () => (state.last ? { ...state.last, places: state.last.places.map((place) => ({ ...place })), entrants: [...state.last.entrants] } : null),
    pace(who) {
      const play = state.show?.play[who];
      return play ? fireworksPace(play) : null;
    },
    totalOf: (id) => state.totals[id] ?? 0,
    get lastDay() {
      return state.last?.day ?? null;
    },
    get champions() {
      return state.champions;
    },
    onFinish(listener) {
      finished.push(listener);
    },
  };
}
