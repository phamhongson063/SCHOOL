import { between } from './random.js';
import { BOAR } from './config.js';
import { traits } from './traits.js';
import { calledToPlaces, chatCenter, dareSpot, eagerness, inspectSpot, pickPastime, strollSpot, wayAround } from './boarPastimes.js';
import { canMove } from './villagerData.js';
import { huntEnd, huntGatherAt, huntSignOpen, huntStayMinutes, huntWaitFrom, inBoarField, restSpot } from './boarRules.js';

const TOSS = { seconds: 0.75, height: 1.1, speed: 5, sit: 0.9 };
const LINES = {
  right: ['Đúng bia rồi!', 'Ném đi bà con!', 'Cho nó chừa!', 'Trúng nè!'],
  wrong: ['Chết, nhầm bia!', 'Sai rồi...', 'Ủa, không phải hả?', 'Đá văng ra hết!'],
  daze: ['Nó choáng rồi kìa!', 'Hay quá!', 'Cả làng đúng hết!'],
  hit: ['Ui da!', 'Á á á!', 'Đau quá!'],
  target: ['Nó nhìn mình kìa!', 'Ối, nó lao tới!', 'Chạy thôi!'],
  won: ['Thắng rồi! 🎉', 'Hạ được nó rồi!', 'Cả làng giỏi quá!'],
  lost: ['Mai làm lại!', 'Nó dai quá...', 'Tiếc ghê!'],
  warm: ['Khởi động nào!', 'Một, hai, một, hai!', 'Tay chân dẻo rồi nha!'],
  dare: ['Ê heo, lại đây!', 'Hôm nay mày thua chắc!', 'Nhìn gì mà nhìn!', 'Tao không sợ đâu!'],
  cheer: ['Cố lên cả làng!', 'Quyết thắng!', 'Hạ nó đi bà con!', 'Hú hú!'],
  inspect: ['Bia này chắc ghê.', 'Mình đứng đây được nè.', 'Chỗ này dễ né.'],
  greet: ['Tới rồi hả!', 'Vô đây chơi nè!', 'Đánh chung nha!'],
  gossip: [
    'Con này bự dữ ta!',
    'Hôm bữa nó húc tui bay luôn!',
    'Nhớ né qua bên hông nha.',
    'Nanh nó dài thấy ghê!',
    'Ôn từ kỹ chưa đó?',
    'Thắng rồi đi ăn nha!',
    'Nó đang nhìn mình kìa...',
    'Run quá trời ơi!',
    'Đông vui ghê ha!',
    'Lựa đá to to nha!',
    'Coi chừng cái bia số 4 đó.',
    'Heo gì mà chạy lẹ dữ!',
  ],
};
const ACT = {
  watch: [1.5, 3.5],
  inspect: [2.5, 4.5],
  warm: [3.5, 6],
  dare: [2.5, 4],
  cheer: [2.5, 4.5],
  greet: [1.8, 2.6],
};
const WARM_UPS = ['stretch', 'jog', 'hop'];
const REACTIONS = {
  daze: { poses: ['cheer', 'clap', 'hop'], seconds: [1.8, 2.8] },
  wrong: { poses: ['slump', 'scare'], seconds: [1.4, 2.2] },
  won: { poses: ['cheer', 'cheer', 'clap', 'hop'], seconds: [4.5, 7], linger: true },
  lost: { poses: ['slump'], seconds: [2.5, 4], linger: true },
};
const CHAT = { size: 4, radius: 0.72, seconds: [10, 20], pause: [2.1, 3.4], laugh: 0.35 };
const GREET = { range: 3, rest: [50, 110] };
const WALK_LIMIT = 14;
const THROW_SECONDS = 0.45;
const CHEER_SPREAD = { range: 4.5, chance: 0.5 };
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];
const pickLine = (kind) => oneOf(LINES[kind]);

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
    const desk = this.town.boarDesk;
    if (!this.town.boarHunt || !desk) return null;
    const worth = this.boarWorth(ctx, need);
    if (!(worth > 0)) return null;
    const minutes = this.walkMinutes(desk.at) + huntStayMinutes(ctx.minutes);
    return { kind: 'boar', minutes, rate: worth / minutes, go: () => this.goBoarDesk() };
  }

  goBoarDesk() {
    const desk = this.town.boarDesk;
    this.task = 'boarDesk';
    this.lookAt = null;
    this.travel(desk.spotFor(this.id, this.position, this.walkSpeed), {
      then: () => this.buyBoarTicket(),
      fail: () => {
        desk.leaveSpot(this.id);
        this.task = null;
        this.wait(between(2, 4));
      },
    });
  }

  buyBoarTicket() {
    const desk = this.town.boarDesk;
    this.lookAt = desk.at;
    if (this.town.boarHunt.register(this.id, this.town.context.minutes) === 'ok') {
      this.say('🐗', 1.6);
      desk.say('Vé đây!');
    }
    this.wait(between(1.5, 2.5), () => {
      desk.leaveSpot(this.id);
      this.think();
    });
  }

  boarAhead(ctx = this.town.context) {
    const hunt = this.town.boarHunt;
    if (!hunt || this.boarGaveUp === ctx.day || !hunt.joined(this.id, ctx.minutes) || hunt.over(ctx.minutes)) return false;
    if (ctx.minutes >= huntEnd(ctx.day)) return false;
    return hunt.fought(this.id, ctx.minutes) || (this.purse.energy > BOAR.quitEnergy && !this.needsSleep(ctx));
  }

  boarSeatWanted(ctx = this.town.context) {
    return this.boarDue(ctx) && !this.raidCalled(ctx);
  }

  boarDue(ctx) {
    return this.boarAhead(ctx) && ctx.minutes >= huntGatherAt(ctx.day);
  }

  boarWaitWanted(ctx = this.town.context) {
    return ctx.night && this.boarAhead(ctx) && ctx.minutes >= huntWaitFrom(ctx.day);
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
    this.boarAct = null;
    this.boarReaction = null;
  }

  get inBoarCrew() {
    return this.state === 'boar' && !this.tossed && inBoarField(this.position.x, this.position.z);
  }

  boarStamina(ctx) {
    return this.state === 'boar' ? this.town.boarHunt?.staminaOf(this.id, ctx.minutes) ?? null : null;
  }

  staysAtBoar(ctx) {
    if (this.raidCalled(ctx)) return false;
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
    if (this.boarReaction) this.boarReaction.left -= dt;
    if (this.boarReaction?.left <= 0) this.boarReaction = null;
    if (!this.staysAtBoar(ctx)) {
      if (this.boarReaction?.linger) {
        this.faceBoar(dt);
        return;
      }
      if (this.purse.energy <= BOAR.quitEnergy) this.boarGaveUp = ctx.day;
      this.endBoar();
      return;
    }
    hunt.attend(this.id, ctx.minutes);
    const live = hunt.live(ctx.minutes);
    const called = calledToPlaces(ctx.minutes);
    if (this.near && !live && !called) {
      this.passBoarTime(ctx, dt);
      return;
    }
    this.boarAct = null;
    const goal = hunt.goalOf(this.id, this.position);
    if (live || !goal ? this.walkBoar(goal, dt) : this.headTo(goal, dt, called)) this.faceBoar(dt);
  }

  walkBoar(goal, dt) {
    const dx = goal ? goal.x - this.position.x : 0;
    const dz = goal ? goal.z - this.position.z : 0;
    const gap = Math.hypot(dx, dz);
    if (gap < 0.12) return true;
    const speed = goal.run && !this.tired ? this.runSpeed : this.walkSpeed * (this.tired ? 0.5 : 1);
    this.turnTo(Math.atan2(dx, dz), 11, dt);
    this.moveBoar((dx / gap) * Math.min(gap, speed * dt), (dz / gap) * Math.min(gap, speed * dt));
    this.velocity = speed;
    return false;
  }

  headTo(spot, dt, run = false) {
    this.walkBoar({ ...wayAround(this.position, spot), run }, dt);
    const arrived = Math.hypot(spot.x - this.position.x, spot.z - this.position.z) < 0.12;
    if (arrived) this.velocity = 0;
    return arrived;
  }

  facePoint({ x, z }, dt) {
    this.turnTo(Math.atan2(x - this.position.x, z - this.position.z), 6, dt);
  }

  faceBoar(dt) {
    this.facePoint(this.town.boarHunt.nearestBoar(this.position), dt);
  }

  boarMates() {
    return this.town.members.filter((member) => member !== this && member.state === 'boar' && !member.tossed);
  }

  passBoarTime(ctx, dt) {
    this.greetPlayer();
    this.boarAct ??= this.nextBoarAct(ctx);
    const act = this.boarAct;
    if (act.chat) {
      this.chatStep(act, dt);
      return;
    }
    if (!act.arrived) {
      act.walk = (act.walk ?? WALK_LIMIT) - dt;
      const arrived = !act.to || this.headTo(act.to, dt);
      if (!arrived && act.walk > 0) return;
      this.velocity = 0;
      act.arrived = true;
      if (act.line) this.boarSay(act.line, 0.65);
      if (act.kind === 'cheer') this.spreadCheer();
    }
    this.facePoint(act.face ?? this.town.boarHunt.nearestBoar(this.position), dt);
    act.left -= dt;
    if (act.left <= 0) this.boarAct = null;
  }

  nextBoarAct(ctx) {
    const mates = this.boarMates();
    const open = mates.filter((mate) => (mate.boarAct?.chat ? mate.boarAct.chat.crew.size < CHAT.size : mate.boarAct?.kind === 'watch'));
    const kind = pickPastime({ soon: eagerness(ctx.minutes), tired: this.tired, company: open.length > 0, weary: this.boarWeary });
    if (kind === 'chat') return this.joinChat(oneOf(open));
    if (kind === 'stroll') {
      const friend = mates.length && Math.random() < 0.6 ? oneOf(mates).position : null;
      return { kind, to: strollSpot(this.position, friend), pose: 'gaze', left: between(0.5, 1.5) };
    }
    const act = { kind, line: LINES[kind] ? kind : null, left: between(...ACT[kind]) };
    if (kind === 'inspect') return { ...act, ...inspectSpot(this.position), pose: 'ponder' };
    if (kind === 'dare') return { ...act, to: dareSpot(this.position), pose: 'fist' };
    if (kind === 'warm') return { ...act, pose: oneOf(WARM_UPS) };
    if (kind === 'cheer') return { ...act, pose: oneOf(['cheer', 'clap']) };
    return { ...act, pose: 'gaze', face: mates.length && Math.random() < 0.4 ? oneOf(mates).position : null };
  }

  spreadCheer() {
    for (const mate of this.boarMates()) {
      if (mate.boarAct?.kind !== 'watch' || mate.position.distanceTo(this.position) > CHEER_SPREAD.range || Math.random() > CHEER_SPREAD.chance) continue;
      mate.boarAct = { kind: 'join', arrived: true, pose: oneOf(['cheer', 'clap', 'hop']), left: between(...ACT.cheer) };
    }
  }

  greetPlayer() {
    const player = this.town.player?.position;
    if (!player || this.now < this.boarGreetAt || this.boarAct?.chat || Math.hypot(player.x - this.position.x, player.z - this.position.z) > GREET.range) return;
    this.boarGreetAt = this.now + between(...GREET.rest);
    this.boarAct = { kind: 'greet', line: 'greet', face: player, pose: 'wave', left: between(...ACT.greet) };
  }

  joinChat(mate) {
    const chat = mate.boarAct.chat ?? { crew: new Map(), at: chatCenter(this.position, mate.position), left: between(...CHAT.seconds), nextAt: 0, speaker: null };
    if (!chat.crew.size) mate.boarAct = mate.chatSeat(chat);
    return this.chatSeat(chat);
  }

  chatSeat(chat) {
    const taken = [...chat.crew.values()];
    const own = Math.atan2(this.position.z - chat.at.z, this.position.x - chat.at.x);
    const base = taken[0] ?? own;
    const free = [0, Math.PI, Math.PI / 2, -Math.PI / 2].map((turn) => base + turn).filter((angle) => taken.every((other) => Math.cos(angle - other) < 0.7));
    const angle = free.sort((a, b) => Math.cos(b - own) - Math.cos(a - own))[0] ?? own;
    chat.crew.set(this, angle);
    return { kind: 'chat', chat, to: { x: chat.at.x + Math.cos(angle) * CHAT.radius, z: chat.at.z + Math.sin(angle) * CHAT.radius } };
  }

  chatStep(act, dt) {
    const { chat } = act;
    for (const mate of chat.crew.keys()) if (mate.state !== 'boar' || mate.tossed || mate.boarAct?.chat !== chat) chat.crew.delete(mate);
    const crew = [...chat.crew.keys()];
    if (crew[0] === this) chat.left -= dt;
    if (crew.length < 2 || chat.left <= 0) {
      this.boarAct = null;
      return;
    }
    act.walk = (act.walk ?? WALK_LIMIT) - dt;
    act.arrived ||= this.headTo(act.to, dt);
    if (!act.arrived) {
      if (act.walk <= 0) this.boarAct = null;
      return;
    }
    act.pose ??= 'gaze';
    const here = crew.filter((mate) => mate.boarAct.arrived);
    if (crew[0] === this && here.length > 1 && this.now >= chat.nextAt) this.passTheWord(chat, here);
    this.facePoint(chat.speaker && chat.speaker !== this && chat.crew.has(chat.speaker) ? chat.speaker.position : chat.at, dt);
  }

  passTheWord(chat, here) {
    const speaker = oneOf(here.filter((mate) => mate !== chat.speaker));
    let line = pickLine('gossip');
    while (line === chat.line) line = pickLine('gossip');
    chat.speaker = speaker;
    chat.line = line;
    chat.nextAt = this.now + between(...CHAT.pause);
    speaker.say(line, 2);
    for (const mate of here) mate.boarAct.pose = mate === speaker ? 'talk' : Math.random() < CHAT.laugh ? 'laugh' : 'nod';
  }

  hurlBoar() {
    this.boarReaction = { pose: 'throw', left: THROW_SECONDS };
  }

  reactBoar(kind) {
    if (this.tossed) return;
    const { poses, seconds, linger = false } = REACTIONS[kind];
    this.boarReaction = { pose: oneOf(poses), left: between(...seconds), linger };
  }

  get boarPose() {
    if (this.state !== 'boar' || this.tossed || this.velocity > 0) return null;
    if (this.boarReaction) return this.boarReaction.pose;
    if (this.boarAct) return this.boarAct.arrived ? this.boarAct.pose : null;
    const mood = this.town.boarHunt?.moodOf(this.id);
    if (!mood) return 'gaze';
    if (mood.stage === 'windup' || mood.stage === 'charge') return mood.frozen ? 'scare' : this.boarStance(mood.round);
    if (mood.stage !== 'think') return 'gaze';
    return this.town.boarHunt.goalOf(this.id, this.position) ? this.boarStance(mood.round) : 'ponder';
  }

  boarStance(round) {
    if (this.boarStanceOf?.round !== round) this.boarStanceOf = { round, pose: oneOf(['beckon', 'hop', 'fist', 'jog']) };
    return this.boarStanceOf.pose;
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
    this.boarReaction = null;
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
    this.boarAct = null;
    this.boarReaction = null;
    this.lookAt = null;
    this.task = null;
    this.wait(between(1, 3));
  }
}
