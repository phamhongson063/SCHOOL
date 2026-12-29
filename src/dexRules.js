import { DECKS, DECK_IDS, plainText } from './studyDecks.js';
import { certify } from './certify.js';

export const DEX_SECTION_SIZE = 40;
export const DEX_STATES = ['owned', 'lost', 'learning', 'unseen'];

const sectionCache = new Map();
const unmark = (text) => plainText(text).replace(/[[\]]/g, '');

function groupsOf(deck) {
  const groups = [];
  DECKS[deck].cards.forEach((card, index) => {
    const group = card.group ?? card.key;
    const last = groups.at(-1);
    if (last && last.group === group) last.cards.push(index);
    else groups.push({ group, title: card.groupTitle ?? '', cards: [index] });
  });
  return groups;
}

function labelOf(groups) {
  const [first] = groups;
  if (groups.length === 1) return first.title ? `${first.group} · ${first.title}` : String(first.group);
  return `${first.group} – ${groups.at(-1).group}`;
}

export function dexSections(deck) {
  if (sectionCache.has(deck)) return sectionCache.get(deck);
  const packed = [];
  for (const group of groupsOf(deck)) {
    const last = packed.at(-1);
    if (last && last.cards.length + group.cards.length <= DEX_SECTION_SIZE) {
      last.groups.push(group);
      last.cards.push(...group.cards);
    } else packed.push({ groups: [group], cards: [...group.cards] });
  }
  const sections = packed.map((section, id) => ({ id, label: labelOf(section.groups), cards: section.cards }));
  sectionCache.set(deck, sections);
  return sections;
}

export function dexStates(id, deck) {
  const { certified, lost, batch } = certify.cardStatus(id, deck);
  const learning = new Set(batch);
  return DECKS[deck].cards.map((card) => {
    if (certified[card.key] !== undefined) return 'owned';
    if (lost[card.key] !== undefined) return 'lost';
    return learning.has(card.key) ? 'learning' : 'unseen';
  });
}

const ownedIn = (states, cards) => cards.reduce((sum, index) => sum + (states[index] === 'owned' ? 1 : 0), 0);

export function dexDecks(id) {
  return DECK_IDS.map((deck) => {
    const states = dexStates(id, deck);
    return { deck, title: DECKS[deck].title, owned: states.filter((state) => state === 'owned').length, total: states.length };
  });
}

export function dexBook(id, deck) {
  const states = dexStates(id, deck);
  return {
    states,
    sections: dexSections(deck).map((section) => ({ ...section, owned: ownedIn(states, section.cards) })),
  };
}

export function dexNumber(deck, index) {
  return `#${String(index + 1).padStart(String(DECKS[deck].cards.length).length, '0')}`;
}

export function dexWord(deck, index) {
  return unmark(DECKS[deck].cards[index].word);
}

export function dexEntry(deck, index) {
  const card = DECKS[deck].cards[index];
  const lines = (card.examples?.[0]?.lines ?? []).map(([speaker, ja, vi]) => ({ speaker, ja, vi: vi ?? '' }));
  return {
    number: dexNumber(deck, index),
    word: unmark(card.word),
    reading: card.reading ?? '',
    hanViet: card.hanViet ?? card.kanji?.hanViet ?? '',
    meaning: card.meaning ?? '',
    lines,
  };
}
