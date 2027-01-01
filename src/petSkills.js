import { PET } from './config.js';
import { lineOf } from './petRules.js';

const skill = (id, name, icon, power, fx, color, extra = {}) => ({ id, name, icon, power, fx, color, qi: 0, effect: null, ...extra });

const ULTIMATE = { qi: 3 };

export const SKILLS = {
  fox: {
    basic: skill('bite', 'Cắn nhanh', '🦷', 12, 'strike', 0xfff0d0),
    second: skill('foxfire', 'Lửa hồ ly', '🔥', 19, 'bolt', 0xff7a2a, { effect: 'burn' }),
    third: skill('mirage', 'Ảo ảnh', '🌀', 15, 'mirage', 0xb9a2ff, { effect: 'dodge' }),
    fierce: skill('ninefire', 'Cửu hỏa thiêu thiên', '☄️', 46, 'nova', 0xff5a1e, { ...ULTIMATE, effect: 'burn' }),
    spirit: skill('ninetails', 'Cửu vĩ quang', '🌟', 38, 'rays', 0x8ff5e4, { ...ULTIMATE, effect: 'heal' }),
    warlord: skill('inferno', 'Hồng liên nghiệp hỏa', '🌋', 62, 'nova', 0xff3a12, { ...ULTIMATE, effect: 'burn' }),
    celestial: skill('heavenfox', 'Thiên hồ giáng thế', '🌠', 54, 'rays', 0x4fe8d4, { ...ULTIMATE, effect: 'heal' }),
    overlord: skill('dragonfire', 'Viêm long phá thiên', '🐲', 82, 'breath', 0xff2a08, { ...ULTIMATE, effect: 'burn' }),
    divine: skill('starfall', 'Tinh hà vạn trượng', '🌌', 72, 'rays', 0x6af0ff, { ...ULTIMATE, effect: 'heal' }),
  },
  corgi: {
    basic: skill('headbutt', 'Húc đầu', '💥', 12, 'strike', 0xffe0a0),
    second: skill('bark', 'Sủa vang', '📢', 15, 'waves', 0xffd060, { effect: 'weak' }),
    third: skill('whirl', 'Lốc xoáy', '🌪️', 24, 'tornado', 0xd8e8f0),
    fierce: skill('quake', 'Chấn địa', '⛰️', 44, 'quake', 0xd09a4a, { ...ULTIMATE, effect: 'stun' }),
    spirit: skill('aegis', 'Khiên thánh', '🛡️', 28, 'aegis', 0xffe680, { ...ULTIMATE, effect: 'shield' }),
    warlord: skill('worldquake', 'Địa long trấn hải', '🌍', 60, 'quake', 0xe08a24, { ...ULTIMATE, effect: 'stun' }),
    celestial: skill('sunwall', 'Nhật luân hộ thể', '☀️', 44, 'aegis', 0xffb833, { ...ULTIMATE, effect: 'shield' }),
    overlord: skill('threehowl', 'Tam khuyển diệt ngục', '🔱', 80, 'quake', 0xff7a1a, { ...ULTIMATE, effect: 'stun' }),
    divine: skill('qilin', 'Kỳ lân ngự thế', '🏵️', 60, 'aegis', 0xffd24a, { ...ULTIMATE, effect: 'shield' }),
  },
  owl: {
    basic: skill('peck', 'Mổ', '🪶', 12, 'strike', 0xfff6e0),
    second: skill('feathers', 'Phi vũ tiễn', '🏹', 19, 'darts', 0xf0c060),
    third: skill('gale', 'Cuồng phong', '💨', 18, 'tornado', 0xbfe8d8, { effect: 'stun' }),
    fierce: skill('thunderwing', 'Lôi vũ', '⚡', 46, 'thunder', 0xb07aff, { ...ULTIMATE }),
    spirit: skill('moonlight', 'Nguyệt quang', '🌙', 34, 'moon', 0xd0c8ff, { ...ULTIMATE, effect: 'heal' }),
    warlord: skill('stormking', 'Vạn lôi tề phát', '🌩️', 64, 'thunder', 0x8a4cff, { ...ULTIMATE }),
    celestial: skill('moongod', 'Nguyệt thần chúc phúc', '🌕', 50, 'moon', 0xb894ff, { ...ULTIMATE, effect: 'heal' }),
    overlord: skill('skyrend', 'Lôi bằng xé trời', '⛈️', 84, 'thunder', 0xb060ff, { ...ULTIMATE }),
    divine: skill('rebirth', 'Phượng hoàng niết bàn', '🔆', 68, 'nova', 0xffb84a, { ...ULTIMATE, effect: 'heal' }),
  },
  tiger: {
    basic: skill('swipe', 'Vả', '🐾', 13, 'strike', 0xffc890),
    second: skill('roar', 'Gầm', '🗯️', 15, 'waves', 0xff9a50, { effect: 'weak' }),
    third: skill('pounce', 'Vồ mồi', '🐅', 26, 'strike', 0xff8040),
    fierce: skill('flameclaw', 'Viêm trảo', '🔥', 48, 'claws', 0xff4a1a, { ...ULTIMATE, effect: 'burn' }),
    spirit: skill('whitebolt', 'Bạch hổ lôi', '⚡', 42, 'thunder', 0x9fe2ff, { ...ULTIMATE, effect: 'stun' }),
    warlord: skill('doomclaw', 'Diệt thế hổ trảo', '👹', 66, 'claws', 0xff2a10, { ...ULTIMATE, effect: 'burn' }),
    celestial: skill('skytiger', 'Thần hổ thiên lôi', '🌟', 58, 'thunder', 0x4fc0ff, { ...ULTIMATE, effect: 'stun' }),
    overlord: skill('abyssclaw', 'Cùng kỳ thôn nguyệt', '🦇', 86, 'claws', 0x4a8aff, { ...ULTIMATE, effect: 'burn' }),
    divine: skill('ninesword', 'Cửu kiếm quy tông', '🗡️', 78, 'darts', 0xbfeaff, { ...ULTIMATE, effect: 'stun' }),
  },
};

const SLOTS = [
  { key: 'basic', opens: () => true, need: '' },
  { key: 'second', opens: ({ level }) => level >= 1, need: '💗 1 tim' },
  { key: 'third', opens: ({ form }) => form !== 'cub', need: '🌱 Lớn lên' },
];

const RANKS = PET.skill;
export const rankOf = (pet, id) => pet.skills?.[id] ?? 0;
const FINAL_NEED = { fierce: '🔥 Hầm hố', spirit: '✨ Linh thú', warlord: '👹 Chiến thần', celestial: '🌟 Thần thú', overlord: '👑 Ma vương', divine: '🌈 Thánh thú' };
const liftOf = (pet, key, rank) => 1 + RANKS.perRank * rank + PET.tree.perPoint * (pet.tree?.[key] ?? 0);
const trainedSkill = (pet, key, open, need) => {
  const base = SKILLS[pet.species][key];
  const rank = rankOf(pet, base.id);
  const lift = liftOf(pet, key, rank);
  return { ...base, key, open, need, rank, lift, power: Math.round(base.power * lift) };
};

export function skillBook(pet) {
  const book = SLOTS.map(({ key, opens, need }) => trainedSkill(pet, key, opens(pet), need));
  const line = lineOf(pet.form);
  const last = line ?? ['fierce', 'spirit'];
  return [...book, ...last.map((key) => trainedSkill(pet, key, !!line && line.indexOf(key) <= line.indexOf(pet.form), FINAL_NEED[key]))];
}

export const skillsOf = (pet) => skillBook(pet).filter((item) => item.open);

export function skillLift(pet) {
  const open = skillsOf(pet);
  return open.reduce((sum, { lift }) => sum + lift, 0) / open.length;
}

export const wildSkills = (species) => [SKILLS[species].basic, SKILLS[species].second, ...(species === 'tiger' ? [SKILLS[species].third] : [])];
