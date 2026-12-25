import { CROPS } from './cropData.js';
import { ITEMS, seedId } from './inventory.js';
import { CROP_ECONOMY, SHOP, VILLAGER, FISHING, FISH_SHOP, MART, growDays } from './config.js';
import { cheapestSeed, holesWanted, priciestSeed, seedGoal, seedRefill, studyReserve } from './holdings.js';
import { isOpenAt, hoursText } from './clock.js';
import { coins } from './format.js';
import { iconTag } from './itemArt.js';
import { priceOf, trade } from './trade.js';

const SHOP_KINDS = ['produce', 'game'];
const FISH_KINDS = ['fish'];

export const martOpen = (minutes) => isOpenAt(MART, minutes);
export const martHours = () => hoursText(MART);

function stockValue(purse) {
  let value = 0;
  for (const kind of SHOP_KINDS) for (const [item, count] of purse.entries(kind)) value += priceOf(item) * count;
  return value;
}

export function averageYield(crop) {
  const list = CROPS[crop].varieties;
  return list.reduce((sum, variety) => sum + variety.fruits, 0) / list.length;
}

export function profitPerDay(crop) {
  const economy = CROP_ECONOMY[crop];
  return (averageYield(crop) * economy.price - economy.seed) / growDays(crop);
}

export const shopOpen = (minutes) => isOpenAt(SHOP, minutes);
export const shopHours = () => hoursText(SHOP);

export const fishShopOpen = (minutes) => isOpenAt(FISH_SHOP, minutes);
export const fishShopHours = () => hoursText(FISH_SHOP);

function seedsWanted(villager) {
  const purse = villager.purse;
  const plots = villager.town.farm.plots(villager.id);
  return seedRefill(purse.total('seed'), seedGoal({ want: holesWanted(villager.farmFunds()), owned: plots.owned, open: plots.open }));
}

export const seedCash = (villager) => seedsWanted(villager) * priciestSeed();

const reserveOf = (villager) => studyReserve(!!villager.seated);

function wantsBait(villager) {
  const purse = villager.purse;
  return purse.count('rod') > 0 && purse.count('bait') < FISHING.villagerBaitBelow && purse.money - reserveOf(villager) >= FISHING.baitPack * FISHING.villagerBaitPacks && trade.available('bait', FISHING.villagerBaitPacks);
}

export function createMarket() {
  function sell(purse, item, count) {
    return trade.sell(purse, item, Math.min(purse.count(item), count)).earned;
  }

  function sellAll(purse, kinds) {
    let earned = 0;
    for (const kind of kinds) {
      for (const [item, amount] of purse.entries(kind)) earned += sell(purse, item, amount);
    }
    return earned;
  }

  function buy(purse, item, count) {
    return trade.buy(purse, item, count);
  }

  function seedPlan(villager, budget) {
    const want = seedsWanted(villager);
    if (!want || budget <= 0) return null;
    const options = Object.keys(CROPS)
      .filter((crop) => CROP_ECONOMY[crop].seed <= budget && trade.available(seedId(crop)))
      .sort((a, b) => profitPerDay(b) - profitPerDay(a));
    if (!options.length) return null;
    const crop = options[Math.floor(Math.random() * Math.min(3, options.length))];
    const count = Math.min(want, Math.floor(budget / CROP_ECONOMY[crop].seed), trade.stockOf(seedId(crop)));
    return count > 0 ? { item: seedId(crop), count } : null;
  }

  return {
    sell,
    sellAll,
    buy,
    wantsTrade(villager) {
      const purse = villager.purse;
      if (purse.total('produce') >= VILLAGER.sellWhen && purse.entries('produce').some(([item]) => trade.buying(item))) return true;
      if (purse.entries('game').some(([item]) => trade.buying(item))) return true;
      if (!seedsWanted(villager)) return false;
      return purse.money + stockValue(purse) - reserveOf(villager) >= cheapestSeed() && Object.keys(CROPS).some((crop) => trade.available(seedId(crop)));
    },
    trade(villager) {
      const purse = villager.purse;
      const lines = [];
      const earned = sellAll(purse, SHOP_KINDS);
      if (earned) lines.push(`Bán được ${coins(earned)}`);
      const reserve = reserveOf(villager);
      const plan = seedPlan(villager, purse.money - reserve);
      if (plan && buy(purse, plan.item, plan.count)) lines.push(`Mua ${plan.count} gói ${iconTag(ITEMS[plan.item])}`);
      if (purse.count('fertilizer') === 0 && purse.money - reserve >= SHOP.fertilizer * 8 && Math.random() < 0.4) {
        if (buy(purse, 'fertilizer', 2)) lines.push('Mua 2 bao 🧪');
      }
      if (!lines.length) lines.push('Chào bà chủ!');
      return lines;
    },
    wantsFish(villager) {
      const purse = villager.purse;
      return (purse.total('fish') >= FISHING.villagerSellAt && purse.entries('fish').some(([item]) => trade.buying(item))) || wantsBait(villager);
    },
    fishTrade(villager) {
      const purse = villager.purse;
      const lines = [];
      const earned = sellAll(purse, FISH_KINDS);
      if (earned) lines.push(`Bán cá được ${coins(earned)}`);
      if (wantsBait(villager) && buy(purse, 'bait', FISHING.villagerBaitPacks)) lines.push(`Mua ${FISHING.villagerBaitPacks} gói 🪱`);
      if (!lines.length) lines.push('Chào chú hàng cá!');
      return lines;
    },
  };
}
