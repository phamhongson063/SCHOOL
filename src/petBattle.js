import { PET } from './config.js';
import { ITEMS, charmId, stoneId } from './inventory.js';
import { PetDuel } from './petDuel.js';
import { pets } from './petHome.js';
import { catchesAt } from './petRules.js';
import { petWilds } from './petWilds.js';
import { trainDeck } from './raidQuiz.js';
import { Skirmish } from './petSkirmish.js';

const MOVES = { strike: 'lunge', mirage: 'lunge', claws: 'rush' };
const GRAND = 0.58;
const FX_SIZE = { grand: 1.15, plain: 1.5 };
const GRAND_FX = new Set(['nova', 'rays', 'quake', 'aegis', 'thunder', 'moon', 'claws']);
const HURT_COLOR = 0xff5a48;
const PACE = { run: 1, brace: 0.3, still: 0 };
const BRACE_LEAD = 0.35;
const DUST_EVERY = 0.14;
const STATUS_TEXT = { burn: 'bị bỏng', weak: 'yếu đi', stun: 'choáng váng', dodge: 'ẩn mình', shield: 'được che chắn' };
const STAGE = { near: 2.7, settle: 1.1, after: 0.9, end: 1.1 };
const TOO_FAR = 16;

const unit = (from, to) => {
  const size = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  return { x: (to.x - from.x) / size, z: (to.z - from.z) / size };
};

export function createPetBattle({ self, purse, company, wilds, fx, hud, portrait, sounds, player, say, onWin, allowed, clearAt }) {
  let session = null;
  let clock = 0;
  let dustAt = 0;
  const waits = [];

  const pause = (seconds) => new Promise((resolve) => waits.push({ until: clock + seconds, resolve }));

  function settleWaits(all = false) {
    for (let i = waits.length - 1; i >= 0; i--) {
      if (!all && waits[i].until > clock) continue;
      const [{ resolve }] = waits.splice(i, 1);
      resolve();
    }
  }

  const bodyOf = (side) => (side === 'me' ? company.bodyOf(self) : wilds.bodyOf(session.wild));
  const middle = (side) => {
    const body = bodyOf(side) ?? session.spots[side];
    return { x: body.x, y: body.y + body.height * 0.5, z: body.z, floor: body.floor };
  };
  const act = (side, kind, toward, reach) => (side === 'me' ? company.act(self, kind, toward, reach) : wilds.act(session.wild, kind, toward, reach));
  const nameOf = (side) => session.names[side];
  const rivalOf = (side) => (side === 'me' ? 'foe' : 'me');
  const facingOf = (side) => unit(middle(side), middle(rivalOf(side)));

  function showHealth(on) {
    const { duel, wild } = session;
    company.setHealth(self, on ? duel.me : null);
    wilds.setHealth(wild, on ? duel.foe : null);
  }

  function pop(side, text, tone) {
    if (tone !== 'skill') hud.pop(side, text, tone);
    if (side === 'me') company.popHealth(self, text, tone);
    else wilds.popHealth(session.wild, text, tone);
  }

  function report(events, blow = 1) {
    for (const event of events) {
      const { side } = event;
      const facing = facingOf(side);
      if (event.type === 'damage') {
        pop(side, `-${event.amount}`, 'hit');
        act(side, 'hurt', facing, blow);
        fx.struck(middle(side), HURT_COLOR, blow > 1 ? 1.4 : 1);
        sounds?.pop();
      } else if (event.type === 'miss' || event.type === 'dodge') {
        pop(side, 'Hụt!');
        act(side, 'dodge', facing);
      } else if (event.type === 'burn') {
        pop(side, `-${event.amount}`, 'hit');
        fx.burn(middle(side));
      } else if (event.type === 'heal') {
        pop(side, `+${event.amount}`, 'heal');
        fx.heal(middle(side));
      } else if (event.type === 'status') hud.say(`${nameOf(side)} ${STATUS_TEXT[event.status]}!`);
      else if (event.type === 'stunned') hud.say(`${nameOf(side)} choáng váng, không ra chiêu được!`);
    }
    hud.show(session.duel);
    showHealth(true);
  }

  async function perform(side, skill, options) {
    const { duel, skirmish } = session;
    const foe = duel.other(side);
    hud.say(`${nameOf(side)}: ${skill.icon} ${skill.name}!`);
    const [from, to] = [middle(side), middle(foe)];
    const gap = Math.hypot(from.x - to.x, from.z - to.z);
    const { impact, rest } = fx.play(skill.fx, () => session && middle(side), () => session && middle(foe), skill.color, GRAND_FX.has(skill.fx) ? FX_SIZE.grand : FX_SIZE.plain);
    pop(side, `${skill.icon} ${skill.name}`, 'skill');
    const grand = impact > GRAND;
    skirmish.pace(side, PACE.still);
    skirmish.pace(foe, impact > BRACE_LEAD * 1.5 ? PACE.run : PACE.brace);
    act(side, MOVES[skill.fx] ?? (grand ? 'leap' : 'cast'), unit(from, to), Math.max(0.3, gap - bodyOf(side).radius - bodyOf(foe).radius));
    await pause(Math.max(0, impact - BRACE_LEAD));
    if (!session) return;
    skirmish.pace(foe, PACE.brace);
    await pause(Math.min(impact, BRACE_LEAD));
    if (!session) return;
    skirmish.pace(foe, PACE.still);
    report(duel.use(side, skill, options), grand ? 2.4 : 1);
    await pause(rest * 0.6);
    if (!session) return;
    skirmish.pace(side, PACE.run);
    skirmish.pace(foe, PACE.run);
    await pause(rest * 0.4 + STAGE.after);
  }

  async function open(side) {
    const { events, stunned } = session.duel.beginTurn(side);
    if (events.length) {
      report(events);
      await pause(0.8);
    }
    return stunned;
  }

  async function chooseCharm() {
    const { duel } = session;
    let picked = null;
    let done = false;
    hud.say(`${nameOf('foe')} yếu rồi, ném bùa đi!`);
    hud.offer(duel, (charm) => {
      picked = charm;
      done = true;
    });
    const until = clock + PET.battle.charmSeconds;
    while (session && !done && clock < until) {
      hud.tick((until - clock) / PET.battle.charmSeconds);
      await pause(0.05);
    }
    hud.closeOffer();
    return picked;
  }

  async function throwCharm(charm) {
    const { duel, wild } = session;
    if (!purse.take(charmId(charm), 1)) return false;
    hud.say(`${ITEMS[charmId(charm)].name}!`);
    const from = { x: player().x, y: player().y + 1.2, z: player().z };
    session.skirmish.pace('foe', PACE.still);
    session.skirmish.pace('me', PACE.still);
    await pause(fx.throwCharm(charm, from, () => session && middle('foe')).impact);
    if (!session) return false;
    if (duel.tryCatch(charm)) {
      fx.caught(middle('foe'));
      sounds?.correct();
      if (petWilds.keyOf(wild.slot) === wild.key) petWilds.take(wild.slot);
      pets.capture(purse, wild.species);
      return true;
    }
    fx.broke(middle('foe'));
    sounds?.wrong();
    hud.say('Trượt rồi!');
    session.skirmish.pace('foe', PACE.run);
    session.skirmish.pace('me', PACE.run);
    await pause(0.7);
    return false;
  }

  async function fight() {
    const { duel } = session;
    const charmed = () => pets.charms(purse).length > 0;
    for (;;) {
      const stunned = await open('me');
      if (!session) return null;
      if (duel.me.hp <= 0) return 'faint';
      if (!stunned) {
        const charm = duel.catchable && charmed() ? await chooseCharm() : null;
        if (!session) return null;
        if (charm) {
          const right = await hud.ask(trainDeck(self, 'easy'), (correct) => (correct ? sounds?.correct() : sounds?.wrong()));
          if (!session) return null;
          if (!right) return 'fled';
          if (await throwCharm(charm)) return 'caught';
        } else {
          const sparing = charmed();
          await perform('me', duel.pickSkill('me', sparing), { spare: sparing });
        }
        if (!session) return null;
        if (duel.foe.hp <= 0) return 'beaten';
      }
      const dazed = await open('foe');
      if (!session) return null;
      if (duel.foe.hp <= 0) return 'beaten';
      if (!dazed) await perform('foe', duel.pickSkill('foe'));
      if (!session) return null;
      if (duel.me.hp <= 0) return 'faint';
    }
  }

  function finish() {
    if (!session) return;
    const { wild, duel } = session;
    if (duel.me.hp > 0) pets.hurt(self, duel.share('me'));
    showHealth(false);
    session = null;
    company.station(self, null);
    wilds.calm(wild);
    hud.close();
    settleWaits(true);
  }

  async function conclude(outcome) {
    const { wild, names } = session;
    const lower = PET.species[wild.species].name.toLowerCase();
    if (outcome === 'faint') {
      session.skirmish.pace('me', PACE.still);
      session.skirmish.pace('foe', PACE.still);
      company.act(self, 'faint');
      pets.tire(self);
      hud.say(`${names.me} kiệt sức!`);
      await pause(1.6);
      if (!session) return;
      finish();
      wilds.scare(wild, player());
      say(`${names.me} cần nghỉ ${PET.battle.restMinutes} phút.`, 2.6);
      return;
    }
    if (outcome === 'fled') {
      hud.say(`Sai rồi, ${lower} chạy mất!`);
      wilds.scare(wild, player());
      await pause(STAGE.end);
      if (session) finish();
      return;
    }
    const prize = pets.win(purse, wild.species);
    if (outcome === 'beaten') {
      hud.say(`${names.foe} bỏ chạy!`);
      wilds.scare(wild, player());
    } else wilds.vanish(wild);
    await pause(STAGE.end);
    if (session) finish();
    const stones = Object.entries(prize.stones).map(([stone, count]) => `+${count} ${ITEMS[stoneId(stone)].icon}`).join(' ');
    say(`${outcome === 'caught' ? `Bắt được ${lower}! ` : ''}${stones}${prize.gain > 0 ? ` · +${prize.gain} exp` : ''}`, 3);
    onWin?.(outcome);
  }

  async function run(wild) {
    const pet = pets.view(self);
    const from = player();
    const out = unit(wild, from);
    const mine = company.bodyOf(self);
    const theirs = wilds.bodyOf(wild);
    const gap = STAGE.near + mine.radius + theirs.radius;
    const skirmish = new Skirmish({ x: wild.x + out.x * gap, z: wild.z + out.z * gap }, wild, clearAt);
    const post = skirmish.post('me');
    session = {
      wild,
      skirmish,
      duel: new PetDuel({ pet, species: wild.species }),
      names: { me: pet.name, foe: `${PET.species[wild.species].name} hoang` },
      spots: { me: { x: post.x, y: mine.y, z: post.z, height: mine.height, radius: mine.radius }, foe: { ...theirs } },
    };
    company.station(self, post);
    wilds.engage(wild, post, skirmish.post('foe'));
    hud.open({ me: { name: `${pet.name} · Lv ${pet.lv}`, face: portrait(pet) }, foe: { name: session.names.foe, face: portrait({ species: wild.species, coat: 'ember' }) } }, finish);
    hud.show(session.duel);
    showHealth(true);
    await pause(STAGE.settle);
    const outcome = session && (await fight());
    if (session && outcome) await conclude(outcome);
  }

  return {
    get active() {
      return session !== null;
    },
    blocker() {
      const pet = pets.view(self);
      if (!pet) return 'Phải dắt theo một thú cưng mới bắt được.';
      if (!catchesAt(pet)) return `${pet.name} Lv ${pet.lv} rồi, chỉ bé Lv ${PET.wild.levels.join('–')} mới đi bắt được.`;
      if (pet.restLeft > 0) return `${pet.name} đang mệt, nghỉ thêm ${Math.ceil(pet.restLeft)} phút nữa.`;
      if (!company.bodyOf(self)) return 'Thú cưng chưa tới kịp.';
      return null;
    },
    start(wild) {
      if (session) return;
      run(wild).catch((error) => {
        console.error('Pet battle failed', error);
        finish();
      });
    },
    update(dt) {
      clock += dt;
      fx.update(dt);
      if (session) hud.update(dt);
      session?.skirmish.update(dt);
      if (session && clock >= dustAt) {
        dustAt = clock + DUST_EVERY;
        for (const side of ['me', 'foe']) {
          const body = bodyOf(side);
          if (body?.speed > 2 && body.y - body.floor < 0.2) fx.dust(body);
        }
      }
      if (session) {
        const { x, z } = player();
        if (!allowed() || !company.bodyOf(self) || Math.hypot(x - session.wild.x, z - session.wild.z) > TOO_FAR) finish();
      }
      settleWaits();
    },
  };
}
