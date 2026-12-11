import { DECKS } from './studyDecks.js';
import { certify } from './certify.js';
import { studyTime } from './studyTime.js';

export const rankedByCertificates = (room) => Boolean(DECKS[room]);

export function hallRanking(room, ids, keep = null) {
  const byCertificates = rankedByCertificates(room);
  return ids
    .map((id) => ({
      id,
      certificates: byCertificates ? Object.keys(certify.cardStatus(id, room).certified).length : 0,
      minutes: studyTime.minutesOf(id, room),
    }))
    .filter((row) => row.id === keep || (byCertificates ? row.certificates > 0 : row.minutes > 0))
    .sort((a, b) => b.certificates - a.certificates || b.minutes - a.minutes);
}

export function studyTimeText(minutes) {
  const total = Math.floor(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} phút`;
  return rest ? `${hours} giờ ${rest} phút` : `${hours} giờ`;
}
