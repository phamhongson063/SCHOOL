import { ARENA, BOAR, FIREWORKS, LANTERN, LOTO, TRAINING } from './config.js';
import { DAY_MINUTES, dayOf } from './clock.js';
import { arenaStarts } from './arenaSchedule.js';
import { certify } from './certify.js';
import { blessingSlots, economy } from './economy.js';
import { EXAM_HOURS } from './examRules.js';
import { lotoEnd, lotoStart } from './lotoRules.js';
import { showEnd, showStart, slotStarts } from './fireworksSchedule.js';
import { huntEnd, huntStart } from './boarRules.js';
import { TRAINING_SPAN, trainingTriesLeft } from './training.js';

const ORDER = ['live', 'anytime', 'soon', 'spent'];
const TRAINING_BEST = Math.max(...TRAINING.intellectTiers.map(([, gain]) => gain));

const spent = (kind) => ({ kind, left: 0, state: 'spent', at: null });
const anytime = (kind, left) => (left > 0 ? { kind, left, state: 'anytime', at: null } : spent(kind));

function timed(kind, left, slots, now) {
  const next = slots.find((slot) => slot.to > now);
  if (!next || !(left > 0)) return spent(kind);
  return { kind, left, state: next.from <= now ? 'live' : 'soon', at: next.from };
}

function arenaRow(id, now, base, arena) {
  const slots = arenaStarts(dayOf(now))
    .map((start) => ({ from: base + start, to: Infinity, wins: arena.winsLeft(id, base + start, now) }))
    .filter((slot) => slot.wins > 0);
  const wins = slots.reduce((sum, slot) => sum + slot.wins, 0);
  return timed('arena', Math.min(economy.arenaIntellectLeft(id), wins * ARENA.intellectPerWin), slots, now);
}

function lanternRow(id, now, base, lanterns) {
  if (!lanterns.knowsAny(id)) return spent('lantern');
  const slot = { from: base + LANTERN.start, to: base + LANTERN.end };
  return timed('lantern', now < slot.from ? LANTERN.reward.maxIntellect : lanterns.intellectLeft(id), [slot], now);
}

function lotoRow(id, now, loto) {
  const day = dayOf(now);
  const slot = { from: lotoStart(day), to: lotoEnd(day) };
  const waiting = loto.joined(id, now) && !loto.placeOf(id, now) && !loto.result(now);
  return timed('loto', now < slot.from || waiting ? LOTO.intellect : 0, [slot], now);
}

function fireworksRow(id, now, fireworks) {
  const day = dayOf(now);
  const slots = slotStarts(day)
    .map((slot) => ({ from: showStart(day, slot), to: showEnd(day, slot) }))
    .filter((slot) => slot.to > now);
  const left = slots.reduce((sum, slot) => sum + (now < slot.from ? FIREWORKS.intellectCap : fireworks.intellectLeft(id, now)), 0);
  return timed('fireworks', left, slots, now);
}

function boarRow(now, boarHunt) {
  const day = dayOf(now);
  return timed('boar', boarHunt.over(now) ? 0 : BOAR.intellectCap, [{ from: huntStart(day), to: huntEnd(day) }], now);
}

function trainingRow(id, now, base, until) {
  const open = base + EXAM_HOURS.open;
  const close = base + EXAM_HOURS.close;
  const room = Math.max(0, Math.ceil((close - Math.max(now, open, until ?? now)) / TRAINING_SPAN));
  const running = until === null ? 0 : 1;
  const left = (Math.min(trainingTriesLeft(id), room) + running) * TRAINING_BEST;
  return now < open ? timed('training', left, [{ from: open, to: close }], now) : anytime('training', left);
}

export function intellectToday(id, now, { arena, lanterns, loto, fireworks, boarHunt, trainingUntil = null }) {
  const studied = certify.poolSize(id) > 0;
  const base = dayOf(now) * DAY_MINUTES;
  const blessing = blessingSlots().map(({ start, end }) => ({ from: base + start, to: base + end }));
  const rows = [
    timed('blessing', economy.blessingIntellectLeft(id), blessing, now),
    arenaRow(id, now, base, arena),
    lanternRow(id, now, base, lanterns),
    lotoRow(id, now, loto),
    fireworksRow(id, now, fireworks),
    boarRow(now, boarHunt),
    studied ? trainingRow(id, now, base, trainingUntil) : spent('training'),
    anytime('harvest', studied ? economy.harvestIntellectLeft(id) : 0),
    anytime('certView', certify.certifiedTotal(id) > 0 ? economy.dropsLeft('certView', id) : 0),
    anytime('fish', studied ? economy.dropsLeft('fish', id) : 0),
    anytime('hunt', studied ? economy.dropsLeft('hunt', id) : 0),
  ];
  rows.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || (a.at ?? 0) - (b.at ?? 0));
  return { total: rows.reduce((sum, row) => sum + row.left, 0), rows };
}
