import { MIND, WORKS } from './config.js';
import { clamp } from './math.js';
import { pickWeighted } from './lifeRules.js';
import { between, hashText, makeRandom } from './random.js';
import { townWorks } from './townWorks.js';

const TASK = 'donate';
const HAND_SECONDS = 2.5;

export class DonateBehavior {
  giftChoice() {
    const options = townWorks.damaged().flatMap((id) => townWorks.needs(id).flatMap(({ item, left, price }) => {
      const spare = Math.min(left, Math.ceil(this.purse.count(item) * WORKS.giftShare), WORKS.giftMost);
      return spare > 0 ? [{ id, item, count: spare, weight: 1 / price }] : [];
    }));
    return pickWeighted(options);
  }

  feelsGenerous(now) {
    const hour = Math.floor(now / 60);
    if (this.donatedHour === hour || !townWorks.damaged().length) return false;
    const odds = WORKS.goodwill * clamp(this.wealth() / MIND.comfortMoney, 0, 1) * (1 - this.thrift * 0.6);
    return makeRandom(hashText(`donate:${hour}:${this.id}`))() < odds;
  }

  donate(now) {
    this.donatedHour = Math.floor(now / 60);
    const gift = this.giftChoice();
    return gift ? townWorks.donate(this.purse, gift.id, gift.item, gift.count) : 0;
  }

  wantsDonate(ctx) {
    return !!this.town.hallDesk && this.feelsGenerous(ctx.minutes) && !!this.giftChoice();
  }

  goDonate() {
    const { at, spots } = this.town.hallDesk;
    this.donatedHour = Math.floor(this.town.context.minutes / 60);
    this.task = TASK;
    const leave = () => {
      this.lookAt = null;
      this.task = null;
      this.wait(between(0.6, 1.8));
    };
    this.travel(spots[Math.floor(Math.random() * spots.length)], {
      then: () => {
        this.lookAt = at;
        this.wait(HAND_SECONDS, () => {
          if (this.donate(this.town.context.minutes) > 0) this.say('🔨', 1.8);
          leave();
        });
      },
      fail: leave,
    });
  }
}
