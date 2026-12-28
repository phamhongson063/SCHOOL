import { CROP_ECONOMY, ECONOMY, ENERGY, MEAL_ENERGY_PRICE, SHOP, growDays } from './config.js';
import { RIPE } from './bedStatus.js';
import { CROPS } from './cropData.js';
import { cropWorth } from './farmTrip.js';

const WATERINGS = RIPE - 1;
const CROP_ENERGY = ENERGY.costs.plant + WATERINGS * ENERGY.costs.water + ENERGY.costs.harvest;
const SUPPLIES = { fertilize: SHOP.fertilizer };

export const afterTax = (value) => value * (1 - ECONOMY.incomeTax);

export const energyCost = (energy) => energy * MEAL_ENERGY_PRICE;

export const workProfit = ({ gross, supplies = 0, energy = 0 }) => afterTax(gross) - supplies - energyCost(energy);

export function averageYield(crop) {
  const list = CROPS[crop].varieties;
  return list.reduce((sum, variety) => sum + variety.fruits, 0) / list.length;
}

const AVERAGE_HARVEST = Object.keys(CROPS).reduce((sum, crop) => sum + averageYield(crop) * CROP_ECONOMY[crop].price, 0) / Object.keys(CROPS).length;

export const sowProfit = (crop, price) => workProfit({ gross: averageYield(crop) * price, energy: CROP_ENERGY });

export const cropProfit = (crop, price) => sowProfit(crop, price) - CROP_ECONOMY[crop].seed;

export const cropProfitPerDay = (crop, price) => cropProfit(crop, price) / growDays(crop);

export const tendProfit = (action, plant) => workProfit({ gross: cropWorth(action, plant), supplies: SUPPLIES[action], energy: ENERGY.costs[action] });

export const clearProfit = (share, rate) => workProfit({ gross: AVERAGE_HARVEST * share * rate, energy: ENERGY.costs.clear });

export function leaseProfit({ holes, offer, priceOf }) {
  const rentPerDay = offer.perHole / offer.days;
  return holes * Math.max(...Object.keys(CROPS).map((crop) => cropProfit(crop, priceOf(crop)) - rentPerDay * growDays(crop)));
}
