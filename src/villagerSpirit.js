import { SPIRIT } from './config.js';
import { certify } from './certify.js';
import { between, hashText, makeRandom } from './random.js';
import { spiritGarden } from './spiritGarden.js';
import { spaceOf } from './spaces.js';
import { GATE, PLOTS, plotStand } from './spiritPlaces.js';
import { SPIRIT_SEED, canPayCare, careCost, careOdds, careWorth, isRipe, prizeWorth, wantsCare } from './spiritRules.js';
import { traits } from './traits.js';

const BORED_KEY = 'spirit:care';
const CARE_MINUTES = SPIRIT.careSeconds / 60;
const TASK_ICON = { plant: '🌱', care: '✨', harvest: '🌟' };

export class SpiritBehavior {
  crossGate(point, options) {
    const inside = spaceOf(this.position);
    const ahead = spaceOf(point);
    const door = inside ? inside.exitStand : ahead.gate.stand;
    const exit = inside ? inside.gate.exit : ahead.arrival;
    this.travel(door, {
      ...options,
      then: () => {
        this.hopTo(exit);
        this.travel(point, options);
      },
    });
  }

  leaveCave(then) {
    this.lookAt = null;
    this.task = null;
    this.travel(spaceOf(this.position).gate.exit, { then });
  }

  hopTo(spot) {
    this.position.set(spot.x, spot.y ?? this.town.nav.heightAt(spot.x, spot.z) ?? 0, spot.z);
    this.facing = spot.facing;
    this.velocity = 0;
    this.pop = 0.25;
    this.catchFrom = null;
  }

  sparesCare() {
    const { intellect, diamond } = SPIRIT.care;
    const purse = this.purse;
    return purse.intellect - intellect >= this.intellectWanted() && purse.diamonds - diamond >= certify.relearnDiamondsDue(this.id);
  }

  spiritTask(day) {
    const tree = spiritGarden.treeOf(this.id);
    if (!tree) return this.purse.count(SPIRIT_SEED) > 0 ? 'plant' : null;
    if (isRipe(tree)) return 'harvest';
    return wantsCare(tree, day) && canPayCare(this.purse) && this.sparesCare() ? 'care' : null;
  }

  spiritPlan(day, now, need) {
    const task = this.spiritTask(day);
    if (!task) return null;
    const { diligence } = this;
    if (task === 'harvest') return { task, gain: prizeWorth({ need, diligence }) };
    const cost = careCost(diligence);
    const worth = careWorth(spiritGarden.treeOf(this.id), { need, diligence });
    const mood = makeRandom(hashText(`spirit:${day}:${this.id}`))();
    if (worth <= cost || mood >= careOdds({ worth, cost, fresh: traits.fresh(this.id, BORED_KEY, now) })) return null;
    return { task, gain: worth - cost };
  }

  spiritOption(ctx, need) {
    const plan = this.spiritPlan(ctx.day, ctx.minutes, need);
    if (!plan) return null;
    const minutes = this.walkMinutes(GATE.stand) + CARE_MINUTES;
    return { kind: 'spirit', questless: true, minutes, rate: plan.gain / minutes, go: () => this.goSpirit(plan.task) };
  }

  tendSpirit(task, day, now, plot = spiritGarden.treeOf(this.id)?.plot ?? spiritGarden.freePlot()) {
    const planted = task === 'plant' && spiritGarden.plant(this.purse, plot);
    const cared = task !== 'harvest' && this.spiritTask(day) === 'care' && spiritGarden.care(this.purse, day);
    if (cared) traits.tire(this.id, BORED_KEY, now);
    if (spiritGarden.harvest(this.purse)) return 'harvest';
    return planted ? 'plant' : cared ? 'care' : null;
  }

  goSpirit(task) {
    const plot = spiritGarden.treeOf(this.id)?.plot ?? spiritGarden.freePlot();
    if (plot === null) {
      this.leisure();
      return;
    }
    const spot = PLOTS[plot];
    this.task = 'spirit';
    this.travel(plotStand(plot), {
      then: () => {
        this.lookAt = spot;
        this.wait(SPIRIT.careSeconds, () => this.finishSpirit(task, plot));
      },
      fail: () => {
        this.task = null;
        this.wait(between(2, 4));
      },
    });
  }

  finishSpirit(task, plot) {
    const ctx = this.town.context;
    const done = this.tendSpirit(task, ctx.day, ctx.minutes, plot);
    if (done) this.say(TASK_ICON[done], 1.8);
    this.lookAt = null;
    this.task = null;
    this.wait(between(1, 2.5));
  }
}
