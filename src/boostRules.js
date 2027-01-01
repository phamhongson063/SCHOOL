import { BOOST, CERTIFY, SELF_STUDY } from './config.js';
import { EXAM_SPAN, INTERNAL_SPAN } from './examRules.js';

export const BOOST_SEED = 'boostSeed';

export const findsBoost = (rand = Math.random) => rand() < BOOST.share;

const SIT_MINUTES = (CERTIFY.sitSeconds + SELF_STUDY.cooldown) / 60;
const sitsFor = (cards) => Math.ceil(cards / CERTIFY.sitWords);

export const blockMinutes = (cards) => (cards * CERTIFY.viewSeconds + Math.max(0, sitsFor(cards) - 1) * CERTIFY.seatRest) / 60 + INTERNAL_SPAN + EXAM_SPAN;

export const boostMinutes = (cards) => BOOST.slack * (sitsFor(cards) * SIT_MINUTES + INTERNAL_SPAN + EXAM_SPAN);

export const boostOdds = ({ diligence, energy, fresh }) => BOOST.most * diligence * energy * fresh;
