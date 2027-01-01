import { PET } from './config.js';

const skill = (id, name, icon, power, fx, color, extra = {}) => ({ id, name, icon, power, fx, color, qi: 0, effect: null, ...extra });

const ULTIMATE = { qi: 3 };

export const SKILLS = {
  fox: {
    basic: skill('bite', 'Cắn nhanh', '🦷', 12, 'strike', 0xfff0d0),
    second: skill('foxfire', 'Lửa hồ ly', '🔥', 19, 'bolt', 0xff7a2a, { effect: 'burn' }),
    third: skill('mirage', 'Ảo ảnh', '🌀', 15, 'mirage', 0xb9a2ff, { effect: 'dodge' }),
    fierce: skill('ninefire', 'Cửu hỏa thiêu thiên', '☄️', 46, 'nova', 0xff5a1e, { ...ULTIMATE, effect: 'burn' }),
    spirit: skill('ninetails', 'Cửu vĩ quang', '🌟', 38, 'rays', 0x8ff5e4, { ...ULTIMATE, effect: 'heal' }),
  },
  corgi: {
    basic: skill('headbutt', 'Húc đầu', '💥', 12, 'strike', 0xffe0a0),
    second: skill('bark', 'Sủa vang', '📢', 15, 'waves', 0xffd060, { effect: 'weak' }),
    third: skill('whirl', 'Lốc xoáy', '🌪️', 24, 'tornado', 0xd8e8f0),
    fierce: skill('quake', 'Chấn địa', '⛰️', 44, 'quake', 0xd09a4a, { ...ULTIMATE, effect: 'stun' }),
    spirit: skill('aegis', 'Khiên thánh', '🛡️', 28, 'aegis', 0xffe680, { ...ULTIMATE, effect: 'shield' }),
  },
  owl: {
    basic: skill('peck', 'Mổ', '🪶', 12, 'strike', 0xfff6e0),
    second: skill('feathers', 'Phi vũ tiễn', '🏹', 19, 'darts', 0xf0c060),
    third: skill('gale', 'Cuồng phong', '💨', 18, 'tornado', 0xbfe8d8, { effect: 'stun' }),
    fierce: skill('thunderwing', 'Lôi vũ', '⚡', 46, 'thunder', 0xb07aff, { ...ULTIMATE }),
    spirit: skill('moonlight', 'Nguyệt quang', '🌙', 34, 'moon', 0xd0c8ff, { ...ULTIMATE, effect: 'heal' }),
  },
  tiger: {
    basic: skill('swipe', 'Vả', '🐾', 13, 'strike', 0xffc890),
    second: skill('roar', 'Gầm', '🗯️', 15, 'waves', 0xff9a50, { effect: 'weak' }),
    third: skill('pounce', 'Vồ mồi', '🐅', 26, 'strike', 0xff8040),
    fierce: skill('flameclaw', 'Viêm trảo', '🔥', 48, 'claws', 0xff4a1a, { ...ULTIMATE, effect: 'burn' }),
    spirit: skill('whitebolt', 'Bạch hổ lôi', '⚡', 42, 'thunder', 0x9fe2ff, { ...ULTIMATE, effect: 'stun' }),
  },
};

const SLOTS = [
  { key: 'basic', opens: () => true, need: '' },
  { key: 'second', opens: ({ level }) => level >= 1, need: '💗 1 tim' },
  { key: 'third', opens: ({ form }) => form !== 'cub', need: '🌱 Lớn lên' },
];
const isFinal = (form) => form === 'fierce' || form === 'spirit';

const RANKS = PET.skill;
export const rankOf = (pet, id) => pet.skills?.[id] ?? 0;
const FINAL_NEED = { fierce: '🔥 Hầm hố', spirit: '✨ Linh khí' };
const trainedSkill = (pet, base, open, need) => {
  const rank = rankOf(pet, base.id);
  return { ...base, open, need, rank, power: Math.round(base.power * (1 + RANKS.perRank * rank)) };
};

export function skillBook(pet) {
  const book = SLOTS.map(({ key, opens, need }) => trainedSkill(pet, SKILLS[pet.species][key], opens(pet), need));
  const last = isFinal(pet.form) ? [pet.form] : ['fierce', 'spirit'];
  return [...book, ...last.map((key) => trainedSkill(pet, SKILLS[pet.species][key], key === pet.form, FINAL_NEED[key]))];
}

export const skillsOf = (pet) => skillBook(pet).filter((item) => item.open);

export function skillLift(pet) {
  const open = skillsOf(pet);
  return 1 + (RANKS.perRank * open.reduce((sum, { rank }) => sum + rank, 0)) / open.length;
}

export const wildSkills = (species) => [SKILLS[species].basic, SKILLS[species].second, ...(species === 'tiger' ? [SKILLS[species].third] : [])];
