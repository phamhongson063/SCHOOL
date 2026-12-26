import { between } from './random.js';
import { BOAR } from './config.js';
import { traits } from './traits.js';
import { canMove } from './villagerData.js';
import { BOAR_FIELD, huntEnd, huntGatherAt, huntSignOpen, huntStayMinutes, inBoarField, restSpot } from './boarRules.js';

const TOSS = { seconds: 0.75, height: 1.1, speed: 5, sit: 0.9 };
const LINES = {
  right: ['Trúng rồi!', 'Hay quá!', 'Cho nó chừa!', 'Đúng bia rồi!', 'Bể nát luôn!'],
  lure: ['Lại đây nè!', 'Dụ được rồi!', 'Né đẹp chưa!'],
  wrong: ['Chết, nhầm bia!', 'Sai rồi...', 'Nó điên lên kìa!', 'Ủa, không phải hả?'],
  hit: ['Ui da!', 'Á á á!', 'Đau quá!'],
  target: ['Nó nhìn mình kìa!', 'Ối, nhắm mình!', 'Chạy thôi!'],
  won: ['Thắng rồi! 🎉', 'Hạ được nó rồi!', 'Cả làng giỏi quá!'],
  lost: ['Mai làm lại!', 'Nó dai quá...', 'Tiếc ghê!'],
};
const pickLine = (kind) => LINES[kind][Math.floor(Math.random() * LINES[kind].length)];

export class BoarBehavior {
  boarFit() {
    return this.purse.energy > BOAR.fitEnergy && this.purse.money >= BOAR.fee;
  }

  boarWorth(ctx, need) {
    const hunt = this.town.boarHunt;
    if (!hunt || !huntSignOpen(ctx.minutes) || hunt.joined(this.id, ctx.minutes) || !hunt.roomFor(this.id, ctx.minutes) || !this.boarFit()) return 0;
    return hunt.worth(this.id, ctx.minutes, { need, diligence: this.diligence, caution: traits.caution(this.id) });
  }

  boarOption(ctx, need) {
    if (!this.town.boarHunt) return null;
    const worth = this.boarWorth(ctx, need);
    if (!(worth > 0)) return null;
    const minutes = this.walkMinutes(BOAR_FIELD) + huntStayMinutes(ctx.minutes);
    return { kind: 'boar', minutes, rate: worth / minutes, go: () => this.joinBoar() };
  }

  joinBoar() {
    const outcome = this.town.boarHunt.register(this.id, this.town.context.minutes);
    if (outcome !== 'ok' && outcome !== 'already') return this.wait(between(0.5, 1.5));
    if (outcome === 'ok') this.say('🐗', 1.6);
    if (this.boarSeatWanted()) this.goBoar();
    else this.wait(between(0.5, 1.5));
  }

  boarAhead(ctx = this.town.context) {
    const hunt = this.town.boarHunt;
    if (!hunt || this.boarGaveUp === ctx.day || !hunt.joined(this.id, ctx.minutes) || hunt.over(ctx.minutes)) return false;
    if (ctx.minutes >= huntEnd(ctx.day) || this.purse.energy <= BOAR.quitEnergy) return false;
    return hunt.fought(this.id, ctx.minutes) || !this.needsSleep(ctx);
  }

  boarSeatWanted(ctx = this.town.context) {
    return this.boarAhead(ctx) && ctx.minutes >= huntGatherAt(ctx.day);
  }

  boarWaitWanted(ctx = this.town.context) {
    return ctx.night && this.boarAhead(ctx);
  }

  boarBusy(ctx, minutes) {
    return this.boarGaveUp !== ctx.day && !!this.town.boarHunt?.clash(this.id, ctx.minutes, minutes);
  }

  goBoar() {
    this.task = 'boar';
    this.lookAt = null;
    const spot = restSpot(Math.floor(Math.random() * 8));
    this.travel({ x: spot.x, y: 0, z: spot.z }, {
      then: () => this.stayBoar(),
      fail: () => {
        this.boarGaveUp = this.town.context.day;
        this.task = null;
        this.wait(between(2, 4));
      },
    });
  }

  seatBoar() {
    const spot = restSpot(Math.floor(Math.random() * 8));
    this.position.set(spot.x, this.town.nav.heightAt(spot.x, spot.z) ?? 0, spot.z);
    this.setVisible(true);
    this.stayBoar();
  }

  stayBoar() {
    const ctx = this.town.context;
    const hunt = this.town.boarHunt;
    if (!hunt?.joined(this.id, ctx.minutes) || hunt.over(ctx.minutes) || ctx.minutes >= huntEnd(ctx.day)) {
      this.endBoar();
      return;
    }
    this.route = null;
    this.task = 'boar';
    this.state = 'boar';
    this.velocity = 0;
    this.tossed = null;
  }

  get inBoarCrew() {
    return this.state === 'boar' && !this.tossed && this.purse.energy > BOAR.quitEnergy && inBoarField(this.position.x, this.position.z);
  }

  staysAtBoar(ctx) {
    if (this.boarSeatWanted(ctx)) return true;
    if (!this.boarWaitWanted(ctx) || this.lotoSeatWanted(ctx) || this.fireworksSeatWanted(ctx)) return false;
    return !this.replanWhileWaiting(ctx);
  }

  boarStep(dt) {
    const hunt = this.town.boarHunt;
    const ctx = this.town.context;
    this.velocity = 0;
    if (this.tossed) {
      this.flyBoar(dt);
      return;
    }
    if (!this.staysAtBoar(ctx)) {
      if (this.purse.energy <= BOAR.quitEnergy) this.boarGaveUp = ctx.day;
      this.endBoar();
      return;
    }
    hunt.attend(this.id, ctx.minutes);
    const goal = hunt.goalOf(this.id, this.position);
    const dx = goal ? goal.x - this.position.x : 0;
    const dz = goal ? goal.z - this.position.z : 0;
    const gap = Math.hypot(dx, dz);
    if (gap < 0.12) {
      this.turnTo(Math.atan2(hunt.boar.x - this.position.x, hunt.boar.z - this.position.z), 6, dt);
      return;
    }
    const speed = (goal.run ? this.runSpeed : this.walkSpeed) * (this.tired ? 0.5 : 1);
    this.turnTo(Math.atan2(dx, dz), 11, dt);
    this.moveBoar((dx / gap) * Math.min(gap, speed * dt), (dz / gap) * Math.min(gap, speed * dt));
    this.velocity = speed;
  }

  moveBoar(dx, dz) {
    const { position } = this;
    const free = (x, z) => canMove(this.town.nav, position.y, x, z);
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) {
      if ((!mx && !mz) || !free(position.x + mx, position.z + mz)) continue;
      position.x += mx;
      position.z += mz;
      return;
    }
  }

  tossBoar(dx, dz) {
    if (this.state !== 'boar') return;
    this.tossed = { left: TOSS.seconds + TOSS.sit, dx, dz };
    this.boarSay('hit', 1);
  }

  flyBoar(dt) {
    const toss = this.tossed;
    toss.left -= dt;
    const air = Math.max(0, toss.left - TOSS.sit) / TOSS.seconds;
    if (air > 0) this.moveBoar(toss.dx * TOSS.speed * air * dt, toss.dz * TOSS.speed * air * dt);
    if (toss.left <= 0) this.tossed = null;
  }

  get tossLift() {
    if (!this.tossed) return 0;
    const air = Math.max(0, this.tossed.left - TOSS.sit) / TOSS.seconds;
    return Math.sin(Math.PI * air) * TOSS.height;
  }

  boarSay(kind, chance = 0.5) {
    if (Math.random() < chance) this.say(pickLine(kind), 1.8);
  }

  endBoar() {
    this.tossed = null;
    this.lookAt = null;
    this.task = null;
    this.wait(between(1, 3));
  }
}
