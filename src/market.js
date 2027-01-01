import { townWorks } from './townWorks.js';
import { CROPS } from './cropData.js';
import { ITEMS, seedId } from './inventory.js';
import { CROP_ECONOMY, SHOP, VILLAGER, FISHING, FISH_SHOP, MART, RODS } from './config.js';
import { holesWanted, netFunds, priciestSeed, seedGoal, seedRefill, studyReserve } from './holdings.js';
import { isOpenAt, hoursText } from './clock.js';
import { coins } from './format.js';
import { iconTag } from './itemArt.js';
import { priceOf, trade } from './trade.js';
import { afterTax, cropProfitPerDay } from './profitRules.js';
import { betterRods, rodAppeal, rodOf } from './fishRules.js';
import { pickWeighted } from './lifeRules.js';
import { boatTrade } from './boatTrade.js';
import { larderOf } from './produceRules.js';
import { traits } from './traits.js';

const SHOP_KINDS = ['produce', 'game'];
const FISH_KINDS = ['fish'];
const CHEAPEST_ROD = Object.keys(RODS).sort((a, b) => RODS[a].price - RODS[b].price)[0];

export const martOpen = (minutes) => isOpenAt(MART, minutes);
export const martHours = () => hoursText(MART);

function forSale(villager, kinds) {
  const { purse } = villager;
  const bound = villager.boatBound();
  const kept = larderOf(purse.entries('produce'), (item) => villager.produceQuote(item));
  return kinds
    .flatMap((kind) => purse.entries(kind))
    .map(([item, count]) => [item, bound && boatTrade.leftOf(item) > 0 ? 0 : count - (kept[item] ?? 0)])
    .filter(([, count]) => count > 0);
}

const unitsOf = (goods) => goods.reduce((sum, [, count]) => sum + count, 0);

const stockValue = (villager) => forSale(villager, SHOP_KINDS).reduce((sum, [item, count]) => sum + priceOf(item) * count, 0);

const worthSelling = (goods, least) => unitsOf(goods) >= least && goods.some(([item]) => trade.buying(item));

const profitNow = (crop) => cropProfitPerDay(crop, trade.quoteFor(crop));

const sowable = (crop, budget) => CROP_ECONOMY[crop].seed <= budget && profitNow(crop) > 0 && trade.available(seedId(crop));

const gainfulSeeds = (purse) => purse.entries('seed').reduce((sum, [item, count]) => sum + (profitNow(ITEMS[item].crop) > 0 ? count : 0), 0);

export const shopOpen = (minutes) => isOpenAt(SHOP, minutes) && townWorks.open('shop');
export const shopHours = () => hoursText(SHOP);

export const fishShopOpen = (minutes) => isOpenAt(FISH_SHOP, minutes) && townWorks.open('fish');
export const fishShopHours = () => hoursText(FISH_SHOP);

function seedsWanted(villager) {
  const purse = villager.purse;
  const plots = villager.town.farm.plots(villager.id);
  return seedRefill(gainfulSeeds(purse), seedGoal({ want: holesWanted(villager.farmFunds()), owned: plots.owned, open: plots.open }));
}

export const seedCash = (villager) => seedsWanted(villager) * priciestSeed();

const reserveOf = (villager) => studyReserve(!!villager.seated);

function wantsBait(villager) {
  const purse = villager.purse;
  return !!rodOf(purse) && purse.count('bait') < FISHING.villagerBaitBelow && purse.money - reserveOf(villager) >= FISHING.baitPack * FISHING.villagerBaitPacks && trade.available('bait', FISHING.villagerBaitPacks);
}

const replacesLastRod = (villager, rod) => rod === CHEAPEST_ROD && !rodOf(villager.purse);

function rodAffordable(villager, rod) {
  const savings = villager.town.bank?.savingsOf(villager.id) ?? 0;
  if (replacesLastRod(villager, rod)) return villager.purse.money + savings >= RODS[rod].price;
  const funds = netFunds({ money: villager.purse.money, savings, debt: villager.debt() }) - reserveOf(villager);
  return funds >= RODS[rod].price * FISHING.villagerRodCushion;
}

const wishedRod = (villager) => (villager.rodWish && rodAffordable(villager, villager.rodWish) ? villager.rodWish : null);

const rodCash = (villager) => {
  const rod = wishedRod(villager);
  if (!rod) return 0;
  return RODS[rod].price + (replacesLastRod(villager, rod) ? 0 : reserveOf(villager));
};

function rodReady(villager) {
  const rod = wishedRod(villager);
  return !!rod && villager.purse.money >= rodCash(villager) && trade.available(rod);
}

function rodChoice(villager) {
  const purse = villager.purse;
  const current = rodOf(purse);
  const skill = traits.skill(villager.id, 'fish');
  const rate = afterTax(trade.payRate('fish'));
  const offers = betterRods(current)
    .filter((rod) => rodAffordable(villager, rod) && trade.available(rod))
    .map((rod) => ({ rod, weight: rodAppeal({ skill, rod, current, rate }) * villager.tasteFor('fish') }));
  return pickWeighted([{ rod: null, weight: 1 + villager.thrift }, ...offers])?.rod ?? null;
}

function replaceLostRod(villager) {
  const day = villager.town.context.day;
  if (rodOf(villager.purse) || villager.rodThought === day) return;
  villager.rodThought = day;
  villager.rodWish = wishedRod(villager) ?? rodChoice(villager);
}

export function createMarket() {
  function sell(purse, item, count) {
    return trade.sell(purse, item, Math.min(purse.count(item), count)).earned;
  }

  function sellAll(villager, kinds) {
    return forSale(villager, kinds).reduce((earned, [item, count]) => earned + sell(villager.purse, item, count), 0);
  }

  function buy(purse, item, count) {
    return trade.buy(purse, item, count);
  }

  function seedPlan(villager, budget) {
    const want = seedsWanted(villager);
    if (!want || budget <= 0) return null;
    const options = Object.keys(CROPS)
      .filter((crop) => sowable(crop, budget))
      .map((crop) => ({ crop, weight: profitNow(crop) }));
    const crop = pickWeighted(options)?.crop;
    if (!crop) return null;
    const count = Math.min(want, Math.floor(budget / CROP_ECONOMY[crop].seed), trade.stockOf(seedId(crop)));
    return count > 0 ? { item: seedId(crop), count } : null;
  }

  return {
    rodCash,
    sell,
    sellAll,
    buy,
    wantsTrade(villager) {
      const purse = villager.purse;
      if (worthSelling(forSale(villager, ['produce']), VILLAGER.sellWhen) || worthSelling(forSale(villager, ['game']), 1)) return true;
      if (!seedsWanted(villager)) return false;
      const budget = purse.money + stockValue(villager) - reserveOf(villager);
      return Object.keys(CROPS).some((crop) => sowable(crop, budget));
    },
    trade(villager) {
      const purse = villager.purse;
      const lines = [];
      const earned = sellAll(villager, SHOP_KINDS);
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
    boatGain({ purse, id }) {
      return boatTrade.wanted().reduce((sum, item) => sum + afterTax(Math.min(purse.count(item), boatTrade.leftOf(item)) * (boatTrade.quoteFor(item, id) - trade.quoteFor(item, id))), 0);
    },
    boatTrade({ purse }) {
      const earned = boatTrade.wanted().reduce((sum, item) => sum + boatTrade.sell(purse, item, purse.count(item)).earned, 0);
      return [earned ? `Bán cho thuyền được ${coins(earned)}` : 'Thuyền mua đủ mất rồi!'];
    },
    wantsFish(villager) {
      replaceLostRod(villager);
      return worthSelling(forSale(villager, FISH_KINDS), FISHING.villagerSellAt) || wantsBait(villager) || rodReady(villager);
    },
    fishTrade(villager) {
      const purse = villager.purse;
      const lines = [];
      const earned = sellAll(villager, FISH_KINDS);
      if (earned) lines.push(`Bán cá được ${coins(earned)}`);
      if (wantsBait(villager) && buy(purse, 'bait', FISHING.villagerBaitPacks)) lines.push(`Mua ${FISHING.villagerBaitPacks} gói 🪱`);
      villager.rodWish = wishedRod(villager) ?? rodChoice(villager);
      const rod = villager.rodWish;
      if (rodReady(villager) && buy(purse, rod, 1)) {
        villager.rodWish = null;
        lines.push(`Mua ${iconTag(ITEMS[rod])} ${ITEMS[rod].name.toLowerCase()}`);
      }
      if (!lines.length) lines.push('Chào chú hàng cá!');
      return lines;
    },
  };
}
