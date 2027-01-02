import { PET } from './config.js';
import { SKILLS, skillBook } from './petSkills.js';
import { lineOf } from './petRules.js';

const TREE = PET.tree;
const skillNode = (id, from, line = null) => ({ id, from, line, kind: 'skill' });
const perkNode = (id, from, stat, name, icon, line = null) => ({ id, from, line, kind: 'perk', stat, name, icon });

export const TREE_NODES = [
  skillNode('basic', null),
  perkNode('vigor', 'basic', 'hp', 'Thể lực', '❤️'),
  skillNode('second', 'basic'),
  perkNode('might', 'second', 'attack', 'Sức mạnh', '💪'),
  skillNode('third', 'second'),
  perkNode('tough', 'third', 'armor', 'Da dày', '🛡️'),
  skillNode('fierce', 'third', 'fierce'),
  perkNode('fury', 'fierce', 'attack', 'Sát khí', '🔥', 'fierce'),
  skillNode('warlord', 'fierce', 'fierce'),
  skillNode('overlord', 'warlord', 'fierce'),
  skillNode('spirit', 'third', 'spirit'),
  perkNode('grace', 'spirit', 'hp', 'Linh lực', '💧', 'spirit'),
  skillNode('celestial', 'spirit', 'spirit'),
  skillNode('divine', 'celestial', 'spirit'),
];
const NODE = Object.fromEntries(TREE_NODES.map((node) => [node.id, node]));

export const treeTotal = (lv) => lv - 1;
export const treeSpent = (tree = {}) => Object.values(tree).reduce((sum, count) => sum + count, 0);
export const treeLeft = ({ lv, tree }) => Math.max(0, treeTotal(lv) - treeSpent(tree));
const pointsIn = (pet, id) => pet.tree?.[id] ?? 0;

export function cleanTree(raw, lv) {
  const entries = Object.entries(raw ?? {}).filter(([id, count]) => id in NODE && Number.isInteger(count) && count > 0 && count <= TREE.most);
  const tree = Object.fromEntries(entries);
  return treeSpent(tree) <= treeTotal(lv) ? tree : {};
}

const reached = (pet, { from }) => !from || pointsIn(pet, from) >= TREE.open;
const skillOf = (pet, id) => skillBook(pet).find(({ key }) => key === id);

export function treeNode(pet, id) {
  const node = NODE[id];
  const points = pointsIn(pet, id);
  const skill = node.kind === 'skill' ? { ...SKILLS[pet.species][id], ...skillOf(pet, id) } : null;
  const otherLine = !!node.line && !!lineOf(pet.form) && !lineOf(pet.form).includes(node.line);
  const shut = otherLine || (!!skill && !skill.open) || (!!node.line && !lineOf(pet.form));
  const need = !shut && !reached(pet, node) ? node.from : null;
  return { ...node, name: skill?.name ?? node.name, icon: skill?.icon ?? node.icon, color: skill?.color, power: skill?.power, effect: skill?.effect ?? null, points, full: points >= TREE.most, shut, otherLine, unlock: skill?.need ?? '', need, ready: !shut && !need && points < TREE.most && treeLeft(pet) > 0 };
}

export const treeChoices = (pet) => TREE_NODES.map(({ id }) => treeNode(pet, id)).filter(({ ready }) => ready);

export function raiseTree(pet, id) {
  if (!(id in NODE) || !treeNode(pet, id).ready) return false;
  pet.tree = { ...pet.tree, [id]: pointsIn(pet, id) + 1 };
  return true;
}

export const perkShare = (stat, points) => TREE.perks[stat] * points;

export function treePerks(pet) {
  const perks = { hp: 0, attack: 0, armor: 0 };
  for (const { id, kind, stat } of TREE_NODES) if (kind === 'perk') perks[stat] += perkShare(stat, pointsIn(pet, id));
  return perks;
}

export function treeWeight({ kind, power }, pet) {
  const strongest = Math.max(...skillBook(pet).filter(({ open }) => open).map((skill) => skill.power));
  return kind === 'skill' ? 0.3 + 0.7 * (power / strongest) : 0.75;
}

export function washOdds(pet) {
  const spent = treeSpent(pet.tree);
  if (spent < TREE.wash.worth || treeLeft(pet) > 0) return 0;
  const weak = pointsIn(pet, 'basic') + pointsIn(pet, 'second');
  const stuck = lineOf(pet.form) && !pointsIn(pet, pet.form) ? 0.5 : 0;
  return TREE.wash.villagerOdds * Math.min(1, weak / spent + stuck);
}

export function washDrops(kind, times, rand = Math.random) {
  let count = 0;
  for (let i = 0; i < times; i++) if (rand() < TREE.wash.odds[kind]) count++;
  return count;
}
