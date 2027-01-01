import * as THREE from 'three';
import { MOVE } from './config.js';
import { between } from './random.js';
import { pick } from './villagerData.js';

const TASK = 'panic';
const INTERRUPTIBLE = new Set([null, undefined, 'leisure', 'farm', 'peddle', 'patrol', 'roam', 'home', 'rest', 'donate', 'shop', 'fishshop', 'chief', 'petCenter', 'petTrain', 'firefly']);
const RANGE = 27;
const SAFE = { near: 28, far: 37 };
const CORDON = { near: 18, far: 21 };
const TURNS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6];
const RUN = MOVE.run * 1.2;
const LEAVE_CHANCE = 0.08;
const TALK_CHANCE = 0.4;
const CALM_SECONDS = 25;
const CRIES = ['😱', 'Chạy mau!', 'Cứu với!', 'Boss tới kìa!', 'Trời ơi!'];
const WATCH = ['😨', 'Cố lên!', 'Ghê quá...', 'Đánh nó đi!', '🙏'];
const ORDERS = ['Bà con lùi lại!', 'Tránh xa ra!', 'Nguy hiểm, đừng tới gần!'];
const RELIEF = ['Phù, hú hồn!', '😮‍💨', 'Hết rồi hả?'];

export class PanicBehavior {
  get holdsLine() {
    return false;
  }

  heedAlarm() {
    const alarm = this.town.raidAlarm;
    if (!alarm || !this.present || this.now < (this.calmUntil ?? 0)) return;
    if (this.state !== 'walking' && this.state !== 'idle') return;
    if (!INTERRUPTIBLE.has(this.task)) return;
    if (Math.hypot(this.position.x - alarm.x, this.position.z - alarm.z) > RANGE) return;
    this.runFrom(alarm);
  }

  shelterFrom(alarm) {
    const { near, far } = this.holdsLine ? CORDON : SAFE;
    const away = Math.atan2(this.position.z - alarm.z, this.position.x - alarm.x);
    for (const turn of TURNS) {
      const angle = away + turn + between(-0.2, 0.2);
      const reach = between(near, far);
      const spot = this.town.walkable({ x: alarm.x + Math.cos(angle) * reach, z: alarm.z + Math.sin(angle) * reach });
      if (Math.hypot(spot.x - alarm.x, spot.z - alarm.z) > near - 4 && this.town.nav.heightAt(spot.x, spot.z) !== null) return spot;
    }
    return null;
  }

  runFrom(alarm) {
    const spot = this.shelterFrom(alarm);
    if (!spot) return;
    this.cancel();
    this.task = TASK;
    this.lookAt = null;
    this.say(pick(this.holdsLine ? ORDERS : CRIES), 1.8);
    const settle = () => this.watchFrom(alarm);
    this.travel(new THREE.Vector3(spot.x, 0, spot.z), { speed: RUN, then: settle, fail: settle });
  }

  watchFrom(alarm) {
    const over = this.town.raidAlarm !== alarm;
    if (over || (!this.holdsLine && Math.random() < LEAVE_CHANCE)) {
      if (over) this.say(pick(RELIEF), 1.8);
      this.calmUntil = this.now + CALM_SECONDS;
      this.task = null;
      this.lookAt = null;
      this.wait(between(0.5, 2));
      return;
    }
    this.lookAt = alarm;
    if (Math.random() < TALK_CHANCE) this.say(pick(this.holdsLine ? ORDERS : WATCH), 2);
    this.wait(between(2.5, 5), () => this.watchFrom(alarm));
  }
}
