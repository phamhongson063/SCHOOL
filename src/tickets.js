import { LANTERN, ROUTINE } from './config.js';
import { DAY_MINUTES, dayOf } from './clock.js';
import { lotoEnd, lotoStart } from './lotoRules.js';
import { fireworksWindow } from './fireworksSchedule.js';
import { huntEnd, huntStart } from './boarRules.js';
import { heldTonight } from './lodging.js';
import { isNight } from './stamina.js';

function lotoTicket(id, now, loto) {
  const day = dayOf(now);
  if (!loto.joined(id, now) || loto.result(now) || now >= lotoEnd(day)) return null;
  return { kind: 'loto', from: lotoStart(day), to: null };
}

function lanternTicket(id, now, lanterns) {
  const base = dayOf(now) * DAY_MINUTES;
  if (!lanterns.signed(id, now) || now >= base + LANTERN.end) return null;
  return { kind: 'lantern', from: base + LANTERN.start, to: base + LANTERN.end };
}

function fireworksTicket(id, now, fireworks) {
  const window = fireworksWindow(now);
  if (!window || !fireworks.joined(id, now) || fireworks.result(now)) return null;
  return { kind: 'fireworks', from: window.start, to: window.end };
}

function boarTicket(id, now, boarHunt) {
  const day = dayOf(now);
  if (!boarHunt.joined(id, now) || boarHunt.over(now) || now >= huntEnd(day)) return null;
  return { kind: 'boar', from: huntStart(day), to: huntEnd(day) };
}

function arenaTicket(id, arena) {
  const { event } = arena;
  if (!event || event.phase === 'done' || !event.entrants.includes(id)) return null;
  return { kind: 'arena', from: event.at, to: null };
}

function roomTicket(held, now) {
  if (!heldTonight(held, { night: isNight(now), minutes: now })) return null;
  return { kind: 'room', room: held.room, from: null, to: (held.night + 1) * DAY_MINUTES + ROUTINE.wake };
}

export function ticketsOf(id, now, { arena, lanterns, loto, fireworks, boarHunt, held = null }) {
  return [arenaTicket(id, arena), lanternTicket(id, now, lanterns), lotoTicket(id, now, loto), fireworksTicket(id, now, fireworks), boarTicket(id, now, boarHunt), roomTicket(held, now)]
    .filter(Boolean)
    .sort((a, b) => (a.from ?? a.to) - (b.from ?? b.to));
}
