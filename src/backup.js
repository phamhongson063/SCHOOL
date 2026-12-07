import { BACKUP } from './config.js';
import { dayOf, gameNow } from './clock.js';
import { selfKey } from './saveKeys.js';
import { SEAL_KEY, WORLD_SEAL_KEY } from './seal.js';

export const BACKUP_REASONS = ['daily', 'reset', 'tamper', 'replaced', 'restore'];

const SEALS = new Set([SEAL_KEY, WORLD_SEAL_KEY]);
const LEDGER_KEY = selfKey('ledger');
const CERTIFY_KEY = selfKey('certify');

function parse(text) {
  try {
    const value = JSON.parse(text ?? 'null');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

export const hasProgress = (text) => Object.keys(parse(text) ?? {}).some((key) => !SEALS.has(key));

export const isSealKey = (key) => SEALS.has(key);

function certsOf(decks) {
  if (!decks) return 0;
  return Object.values(decks).reduce((sum, deck) => sum + (deck?.certified && typeof deck.certified === 'object' ? Object.keys(deck.certified).length : 0), 0);
}

export function summarizeSave(selfText) {
  const data = parse(selfText) ?? {};
  const money = parse(data[LEDGER_KEY])?.money;
  return { money: Number.isFinite(money) ? money : 0, certs: certsOf(parse(data[CERTIFY_KEY])) };
}

export function backupEntry(reason, selfText, at = Date.now()) {
  const day = dayOf(gameNow(at));
  const id = reason === 'daily' ? `daily-${day}` : `${reason}-${at.toString(36)}`;
  return { id, day, reason, at, ...summarizeSave(selfText) };
}

export const hasDailyBackup = (entries, day = dayOf(gameNow())) => entries.some((entry) => entry.id === `daily-${day}`);

export function cleanEntries(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((entry) => entry && typeof entry.id === 'string' && Number.isInteger(entry.day) && Number.isFinite(entry.at) && BACKUP_REASONS.includes(entry.reason));
}

export function pruneBackups(entries, today = dayOf(gameNow())) {
  const sorted = [...entries].sort((a, b) => b.at - a.at);
  const keep = sorted.filter((entry) => entry.day > today - BACKUP.days).slice(0, BACKUP.maxEntries);
  const kept = new Set(keep);
  return { keep, drop: sorted.filter((entry) => !kept.has(entry)) };
}
