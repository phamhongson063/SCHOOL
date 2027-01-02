import { PET } from './config.js';
import { closable, el } from './dialog.js';
import { coins } from './format.js';
import { setRich } from './goldArt.js';
import { ITEMS, charmId, stoneId } from './inventory.js';
import { pets } from './petHome.js';

const AMOUNTS = [1, 5, 10];
const ASK_FROM = 1000;
const CONFIRM_MS = 3000;

const oddsText = (odds) => `Bắt ${odds.map((share) => Math.round(share * 100)).join('–')}%`;
const GOODS = [
  ...Object.entries(PET.charms).map(([charm, spec]) => ({ key: charm, item: charmId(charm), price: spec.price, note: oddsText(spec.odds), amounts: AMOUNTS, buy: (purse) => pets.buyCharm(purse, charm) })),
  { key: 'wash', item: stoneId('wash'), price: PET.tree.wash.price, note: 'Hoàn điểm', amounts: [1], buy: pets.buyWash },
];

export function createPetShopDialog({ purse, sounds = null }) {
  const dialog = document.getElementById('petShopDialog');
  const shelf = document.getElementById('petShop');
  const money = document.getElementById('petShopMoney');
  const till = document.getElementById('petShopTill');
  closable(dialog);
  let picked = GOODS[0];
  let amount = 1;
  let sure = false;
  let timer = 0;

  function calm() {
    clearTimeout(timer);
    sure = false;
  }

  const tiles = GOODS.map((good) => {
    const node = el('button', `kg-good ${good.key}`);
    node.type = 'button';
    const held = el('span', 'kg-held');
    const price = el('span', 'kg-price');
    setRich(price, coins(good.price));
    node.append(el('span', 'kg-art', ITEMS[good.item].icon), held, el('b', '', ITEMS[good.item].name), el('span', 'kg-note', good.note), price);
    node.addEventListener('click', () => {
      calm();
      picked = good;
      if (!good.amounts.includes(amount)) amount = good.amounts[0];
      render();
    });
    return {
      node,
      paint() {
        held.textContent = `Có ${purse.count(good.item)}`;
        node.setAttribute('aria-pressed', String(good === picked));
      },
    };
  });
  shelf.append(...tiles.map(({ node }) => node));

  function amountButton(count) {
    const node = el('button', 'kg-amount', String(count));
    node.type = 'button';
    node.setAttribute('aria-pressed', String(count === amount));
    node.addEventListener('click', () => {
      calm();
      amount = count;
      render();
    });
    return node;
  }

  function buy() {
    if (picked.price * amount >= ASK_FROM && !sure) {
      sure = true;
      timer = setTimeout(() => {
        calm();
        render();
      }, CONFIRM_MS);
      render();
      return;
    }
    calm();
    let bought = 0;
    while (bought < amount && picked.buy(purse)) bought++;
    if (bought) sounds?.pop();
    render();
  }

  function render() {
    if (!dialog.open) return;
    setRich(money, coins(purse.money));
    for (const { paint } of tiles) paint();
    const total = picked.price * amount;
    const pay = el('button', sure ? 'kp-act danger' : 'kp-act main');
    pay.type = 'button';
    pay.disabled = purse.money < total;
    setRich(pay, sure ? 'Mua thật?' : `Mua ${amount} · ${coins(total)}`);
    pay.addEventListener('click', buy);
    const choices = picked.amounts.length > 1 ? picked.amounts.map(amountButton) : [];
    till.replaceChildren(...choices, pay);
  }
  purse.onChange(render);
  dialog.addEventListener('close', calm);

  return {
    open() {
      if (dialog.open) return;
      amount = 1;
      dialog.showModal();
      render();
    },
    get isOpen() {
      return dialog.open;
    },
  };
}
