import { DECKS, READINGS, RELEARN } from './studyDecks.js';

export const STUDY_HALLS = [
  { deck: 'n2', name: 'Từ vựng N2', x: 112, front: -2, turn: Math.PI, sign: ['Từ Vựng N2'], plain: ['N2'] },
  { deck: 'sugu1', name: 'Lớp Sugu 1', x: 46, front: -2, turn: Math.PI, sign: ['すぐに使える①'], plain: ['すぐに使える①'] },
  { deck: 'kanjiN2', name: 'Kanji N2', x: 134, front: -2, turn: Math.PI, sign: ['漢字 N2'], plain: ['漢字', 'N2'] },
  { deck: 'kanjiN3', name: 'Kanji N3', x: 68, front: -2, turn: Math.PI, sign: ['漢字 N3'], plain: ['漢字', 'N3'] },
  { deck: 'grammarN2', name: 'Ngữ pháp N2', x: 156, front: -2, turn: Math.PI, sign: ['文法 N2'], plain: ['文法', 'N2'], garden: true },
  { deck: 'dokkaiN2', name: 'Đọc hiểu N2', x: 178, front: -2, turn: Math.PI, sign: ['読解'], plain: ['読解'] },
  { deck: RELEARN.id, name: 'Phòng học lại', x: -45, front: -2, turn: Math.PI, sign: ['復習'], plain: ['復習'] },
  { deck: 'gourmet', name: 'Ẩm thực & văn hóa', x: 30, front: -2, turn: Math.PI, sign: ['日本の味と旅'], plain: ['日本の', '味と旅'] },
  { deck: 'goiN3', name: 'Từ vựng N3', x: 90, front: -2, turn: Math.PI, sign: ['語彙 N3'], plain: ['語彙', 'N3'] },
].filter((hall) => DECKS[hall.deck] || READINGS[hall.deck] || hall.deck === RELEARN.id);

export const HALL_SIDES = [-1, 1];
export const DESK_ROWS = [3, 6.2];
export const STUDY_SEATS_PER_HALL = HALL_SIDES.length * DESK_ROWS.length;
