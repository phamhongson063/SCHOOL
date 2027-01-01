import * as THREE from 'three';
import { PET } from './config.js';
import { BOSS_ACTS, BOSS_MOVES } from './bossMoves.js';
import { createBossModel } from './bossModel.js';
import { createBubble } from './bubble.js';
import { createBlobShadow } from './groundfx.js';
import { pooledLight } from './lightPool.js';
import { bossElement, elementOf } from './petAffinity.js';
import { pets } from './petHome.js';
import { skillsOf } from './petSkills.js';
import { LOW_POWER } from './quality.js';
import { MobPack } from './mobPack.js';
import { createMobSwarm } from './mobSwarm.js';
import { MOB_HEIGHT } from './mobShapes.js';
import { RaidPack } from './raidPack.js';
import { createRaidStorm } from './raidStorm.js';
import { between } from './random.js';

const BUILD_RANGE = 130;
const SHOW_RANGE = 90;
const FX_RANGE = 45;
const HUD_RANGE = 40;
const LEAVE_RANGE = 34;
const SIDE_GROUPS = [{ x: 9, z: -8.5 }, { x: 9, z: 8.5 }, { x: 14.5, z: -9.5 }, { x: 14.5, z: 9.5 }, { x: 2.5, z: -9 }, { x: 2.5, z: 9 }];
const BACK_GROUPS = [{ x: 25.5, z: -2.4 }, { x: 25.5, z: 2.4 }, { x: 29.5, z: 0 }, { x: 33, z: -2.4 }, { x: 33, z: 2.4 }, { x: 37, z: 0 }];
const HUDDLE = [[0, 0], [1.25, 0.75], [1.15, -0.85]];
const SITE = { reach: 30, step: 2, drift: 6, x0: -5, x1: 17, half: 3.5, rough: 0.6 };
const HURT_SECONDS = 0.45;
const END_SECONDS = 4.6;
const SHRINK_FROM = 0.6;
const VISIBLE_STRIKES = 5;
const FAINT_SECONDS = 2.4;
const BOSS_ACT_AT = 0.2;
const DASH_SECONDS = 0.45;
const DUST_EVERY = 0.12;
const LAMPS = [{ x: 1, y: 8, color: 0xffc890, intensity: 20 }, { x: 9, y: 7, color: 0xbfd8ff, intensity: 7 }];
const FX_SIZE = { plain: 2.3, grand: 1.6, boss: 1.15 };
const GRAND_FX = new Set(['nova', 'rays', 'quake', 'aegis', 'thunder', 'moon', 'claws']);
const HURT_COLOR = 0xff4a3a;
const LIGHT_SHARE = 0.35;
const MOBS_SHOWN = LOW_POWER ? 3 : PET.raid.mobs.most;
const MOB_RADIUS = 0.45;
const BITE_SECONDS = 0.28;
const MOB_COLOR = { dragon: 0x7fe8d8, bear: 0xd8a060 };
const LABEL_ABOVE = { dragon: 1.7, bear: 0.7 };
const BOSS_FX = {
  breath: { style: 'breath', color: 0x5fd8ff, from: 'mouth' },
  storm: { style: 'storm', color: 0x9fd8ff, from: 'mouth' },
  twist: { style: 'twist', color: 0xa8d8e8, from: 'floor' },
  dive: { style: 'claws', color: 0x6fd0ff, from: 'mouth', quick: true },
  charge: { style: 'slam', color: 0xffb050, from: 'paws' },
  slam: { style: 'slam', color: 0xffb050, from: 'paws' },
  roar: { style: 'roar', color: 0xffc070, from: 'mouth' },
  rockfall: { style: 'rockfall', color: 0xd09a4a, from: 'paws' },
};
const CLOSE_MOVES = { strike: 'lunge', mirage: 'lunge', claws: 'rush' };
const GRAND = 0.58;
const CHEER_COLOR = 0xffd24a;
const LABEL_COLOR = '#ffd9c2';

export function raidSite({ x, z }, heightAt) {
  let best = { x, z, y: heightAt(x, z) ?? 0, score: -Infinity };
  for (let dx = -SITE.reach; dx <= SITE.reach; dx += SITE.step) {
    for (let dz = -SITE.drift; dz <= SITE.drift; dz += SITE.step / 2) {
      const y = heightAt(x + dx, z + dz);
      if (y === null) continue;
      let score = -Math.hypot(dx, dz) * 0.2;
      for (let i = SITE.x0; i <= SITE.x1; i++) {
        for (let j = -SITE.half; j <= SITE.half; j++) {
          const floor = heightAt(x + dx + i, z + dz + j);
          if (floor !== null && Math.abs(floor - y) < SITE.rough) score += 1;
        }
      }
      if (score > best.score) best = { x: x + dx, z: z + dz, y, score };
    }
  }
  return { x: best.x, y: best.y, z: best.z };
}

const seatsOf = (site, groups) => groups.map((group) => HUDDLE.map(([dx, dz]) => ({ x: site.x + group.x + dx, z: site.z + group.z + dz })));

export function raidSeats(site, heightAt) {
  const level = ({ x, z }) => {
    const floor = heightAt(x, z);
    return floor !== null && Math.abs(floor - site.y) < SITE.rough;
  };
  return { side: seatsOf(site, SIDE_GROUPS).filter((seats) => seats.every(level)).flat(), back: seatsOf(site, BACK_GROUPS).flat().filter(level) };
}

export function createPetRaidStage({ scene, raid, company, fx, player, self, nudge, people, floorAt, siteOf, sounds = null }) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const target = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  root.add(target);
  const shadow = createBlobShadow(scene, 2.2);
  shadow.setVisible(false);
  const lamps = LAMPS.map(({ color }) => {
    const lamp = pooledLight(color, 0, 20, 2);
    scene.add(lamp);
    return lamp;
  });
  const storm = createRaidStorm({ scene, fx });
  const label = createBubble();
  root.add(label.sprite);
  const bars = new Map();
  const mobLabels = new Map();
  const fallen = new Map();
  const queue = [];
  let site = null;
  let boss = null;
  let moves = null;
  let pack = null;
  let mobs = null;
  let swarm = null;
  let shown = null;
  let clock = 0;
  let dustAt = 0;
  let title = '';
  let titleShown = '';
  let hurtAt = -Infinity;
  let ending = null;
  let health = { hp: 1, max: 1 };

  const later = (delay, run) => queue.push({ at: clock + delay, run });
  const clearAt = (x, z) => {
    const floor = floorAt(x, z);
    return floor !== null && Math.abs(floor - site.y) < SITE.rough;
  };
  const playerGap = () => (site ? Math.hypot(player().x - site.x, player().z - site.z) : Infinity);

  function hero(id) {
    const body = company.bodyOf(id);
    return body && { x: body.x, y: body.y + body.height / 2, z: body.z, floor: body.floor };
  }

  const threat = () => ({ x: moves.body.x, z: moves.body.z, radius: shown === 'bear' ? boss.radius : 0.9, charging: shown === 'bear' });
  const chest = () => ({ x: moves.body.x, y: shown === 'dragon' ? moves.body.y : site.y + boss.height * 0.5, z: moves.body.z, floor: site.y });
  const toward = (from, to) => {
    const size = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    return { x: (to.x - from.x) / size, z: (to.z - from.z) / size };
  };

  function muzzle(kind) {
    if (kind === 'mouth') return { ...boss.mouth, floor: site.y };
    if (kind === 'floor') return { x: moves.body.x, y: site.y + 0.45, z: moves.body.z, floor: site.y };
    return { x: moves.body.x + Math.sin(moves.facing) * 2.1, y: site.y + 0.45, z: moves.body.z + Math.cos(moves.facing) * 2.1, floor: site.y };
  }

  function callMobs(list) {
    for (const mob of list) {
      if (mobs.mobs.size >= MOBS_SHOWN) return;
      const spot = mobs.spawn(mob, moves.body, clock);
      const at = { x: spot.x, y: site.y + 0.45, z: spot.z, floor: site.y };
      fx.sim.circle({ ...at, y: site.y + 0.06 }, MOB_COLOR[shown], { size: 1.5, life: 0.8 });
      fx.sim.smoke(at, 5, { color: MOB_COLOR[shown], size: 0.8, alpha: 0.5 });
      const tag = createBubble();
      tag.setHealth(mob);
      root.add(tag.sprite);
      mobLabels.set(mob.no, tag);
    }
  }

  function dropMob(no) {
    const tag = mobLabels.get(no);
    if (!tag) return;
    tag.setHealth(null);
    root.remove(tag.sprite);
    mobLabels.delete(no);
  }

  function mobAim(no) {
    const spot = mobs?.spotOf(no);
    return spot && { x: spot.x, y: site.y + MOB_HEIGHT * 0.5, z: spot.z, floor: site.y };
  }

  function woundMob(no, target, amount, cheered, from) {
    const at = mobAim(no);
    if (!at) return;
    const tag = mobLabels.get(no);
    if (no === target.no) tag?.setHealth(target);
    tag?.popHealth(`-${amount}`, cheered ? 'crit' : 'deal');
    fx.struck(at, cheered ? CHEER_COLOR : 0xfff0d0, 1.3);
    mobs.hit(no, no === target.no ? target.hp : Infinity, from, clock);
    if (no === target.no && target.hp <= 0) fx.sim.smoke(at, 9, { color: MOB_COLOR[shown], size: 0.9, power: 2 });
  }

  function showMobs(distance) {
    const poses = mobs.poses(clock, floorAt);
    swarm.show(poses, distance < FX_RANGE);
    const alive = new Set();
    for (const { no, x, y, z } of poses) {
      if (mobs.spotOf(no)) alive.add(no);
      mobLabels.get(no)?.sprite.position.set(x, y + MOB_HEIGHT + 0.3, z);
    }
    for (const no of [...mobLabels.keys()]) if (!alive.has(no)) dropMob(no);
  }

  function build(live) {
    if (shown === live.boss) return;
    clear();
    site = siteOf(live.place);
    boss = createBossModel(live.boss);
    moves = new BOSS_MOVES[live.boss](site);
    pack = new RaidPack(site, clearAt);
    mobs = new MobPack(site, clearAt);
    swarm = createMobSwarm(live.boss, MOBS_SHOWN);
    root.add(boss.group, swarm.group);
    shown = live.boss;
    callMobs(raid.mobs);
    health = { ...raid.boss };
    const { icon, name } = PET.raid.bosses[shown];
    title = `${icon} ${elementOf(bossElement(shown)).glyph} ${name}`;
    titleShown = '';
    label.setHealth({ ...health, large: true });
    lamps.forEach((lamp, i) => lamp.position.set(site.x + LAMPS[i].x, site.y + LAMPS[i].y, site.z));
  }

  function clear() {
    if (!boss) return;
    root.remove(boss.group, swarm.group);
    boss.dispose();
    swarm.dispose();
    for (const no of [...mobLabels.keys()]) dropMob(no);
    swarm = null;
    mobs = null;
    label.setHealth(null);
    label.setName('');
    boss = null;
    moves = null;
    shown = null;
    ending = null;
    queue.length = 0;
    for (const id of [...bars.keys()]) dismiss(id);
    pack = null;
  }

  function dismiss(id) {
    bars.delete(id);
    fallen.delete(id);
    pack?.drop(id);
    company.setHealth(id, null);
    company.station(id, null);
  }

  function seatTeam(live) {
    const team = new Set(live && pack && !ending ? raid.fighters() : []);
    for (const id of team) {
      if (!bars.has(id)) {
        const { hp, max } = raid.fighter(id);
        bars.set(id, { hp, max });
      }
      company.station(id, pack.post(id, moves.body));
      company.setHealth(id, bars.get(id));
    }
    for (const id of [...bars.keys()]) {
      if (team.has(id)) continue;
      if (fallen.has(id) && clock <= fallen.get(id)) company.setHealth(id, bars.get(id));
      else dismiss(id);
    }
  }

  function wound(amount, hp, max, cheered) {
    if (!boss) return;
    hurtAt = clock;
    health = { hp: health.max === max ? Math.min(health.hp, hp) : hp, max };
    label.setHealth({ ...health, large: true });
    label.popHealth(`-${amount}`, cheered ? 'crit' : 'deal');
    fx.struck(chest(), cheered ? CHEER_COLOR : 0xfff0d0, cheered ? 2.6 : 1.8);
  }

  function showAttack({ id, amount, hp, max, cheered = false, mob = null }, light = false) {
    const body = boss && company.bodyOf(id);
    const pet = body && pets.view(id);
    if (!pet || fallen.has(id)) return;
    const options = skillsOf(pet);
    const skill = light ? options[0] : cheered ? options.at(-1) : options[Math.floor(Math.random() * options.length)];
    const close = CLOSE_MOVES[skill.fx];
    const prey = mob && (mobs.spotOf(mob.no) ? mob.no : mobs.nearest(body));
    const aimed = () => (prey === null ? null : mobAim(prey)) ?? (boss && chest());
    if (close) pack.dash(id, prey === null ? threat() : { ...aimed(), radius: MOB_RADIUS }, clock);
    else pack.hold(id, body, clock + 0.7);
    later(close ? DASH_SECONDS : 0.05, () => {
      const from = boss && hero(id);
      if (!from) return;
      const aim = aimed();
      if (cheered) {
        fx.sim.circle({ x: from.x, y: from.floor + 0.06, z: from.z }, CHEER_COLOR, { size: 2.2 });
        fx.sim.burst(from, CHEER_COLOR, { size: 1.8 });
        fx.sim.sparks(from, CHEER_COLOR, 18, { power: 4, gravity: 2 });
      }
      const { impact } = fx.play(skill.fx, () => hero(id), aimed, skill.color, (GRAND_FX.has(skill.fx) ? FX_SIZE.grand : FX_SIZE.plain) * (cheered ? 1.25 : 1));
      if (id === self || skill.qi) company.popHealth(id, `${skill.icon} ${skill.name}`, 'skill');
      company.act(id, close ?? (impact > GRAND ? 'leap' : 'cast'), toward(from, aim), 0.9);
      later(impact, () => {
        if (prey !== null) {
          if (amount > 0) woundMob(prey, mob, amount, cheered, from);
          else mobLabels.get(prey)?.popHealth('Hụt!');
        } else if (amount > 0) wound(amount, hp, max, cheered);
        else label.popHealth('Hụt!');
      });
    });
  }

  function suffer({ id, amount, hp, type }) {
    const from = hero(id);
    const bar = bars.get(id);
    if (!from || !bar || !moves) return;
    bar.hp = Math.min(bar.hp, hp);
    company.setHealth(id, bar);
    company.popHealth(id, `-${amount}`, id === self ? 'hit mine' : 'hit');
    fx.struck(from, HURT_COLOR, type === 'bite' ? 0.9 : 1.7);
    company.act(id, 'hurt', toward(from, moves.body), type === 'bite' ? 1 : 2.4);
    if (type !== 'bite') pack.hold(id, from, clock + 0.6);
  }

  function bite(event) {
    const target = hero(event.id);
    if (!target || ending) return;
    mobs.lunge(mobs.spotOf(event.no) ? event.no : mobs.nearest(target), target, clock);
    later(BITE_SECONDS, () => boss && suffer(event));
  }

  function catchUp(events, first) {
    if (first) {
      health = { hp: first.hp + first.amount, max: first.max };
      label.setHealth({ ...health, large: true });
    }
    for (const [id, bar] of bars) {
      const blows = events.filter((event) => (event.type === 'strike' || event.type === 'bite') && event.id === id);
      const left = blows.length ? blows[0].hp + blows[0].amount : raid.fighter(id)?.hp;
      if (Number.isFinite(left)) bar.hp = left;
    }
  }

  function bossAttack(strikes) {
    if (!boss || ending) return;
    const team = [...bars.keys()].filter((id) => !fallen.has(id) && company.bodyOf(id));
    const first = strikes[0]?.id ?? team[Math.floor(Math.random() * team.length)];
    const body = first && hero(first);
    if (!body) return;
    const choices = BOSS_ACTS[shown][strikes.length > 1 ? 'many' : 'one'];
    const kind = choices[Math.floor(Math.random() * choices.length)];
    moves.act(kind, body, (aimed = true) => {
      if (!boss) return;
      const { style, color, from, quick } = BOSS_FX[aimed ? kind : 'storm'];
      const land = () => {
        strikes.forEach(suffer);
        const hit = new Set(strikes.map(({ id }) => id));
        for (const id of team) if (!hit.has(id) && hero(id)) {
          company.act(id, 'dodge', toward(hero(id), moves.body), 1.2);
          if (id === self) company.popHealth(id, 'Né!');
        }
      };
      if (quick) {
        const at = hero(first) ?? body;
        fx.sim.slash(at, color, { size: 3, turn: between(-0.5, 0.5), life: 0.35 });
        fx.sim.burst(at, color, { size: 2.6 });
        fx.sim.sparks(at, color, 26, { power: 7 });
        fx.sim.shock({ ...at, y: site.y + 0.06 }, color, { size: 5 });
        fx.sim.scar?.({ ...at, y: site.y }, 1.6);
        fx.sim.rubble({ ...at, y: site.y + 0.1 }, 18, { power: 5.5, size: 0.36 });
        fx.sim.shake?.(0.8);
        land();
        return;
      }
      const { impact } = fx.play(style, () => boss && muzzle(from), () => hero(first) ?? body, color, FX_SIZE.boss);
      later(impact, () => moves && land());
    });
  }

  function keepClear() {
    if (shown !== 'bear') return;
    for (const person of people()) {
      const dx = person.position.x - moves.body.x;
      const dz = person.position.z - moves.body.z;
      const gap = Math.hypot(dx, dz);
      if (gap >= boss.radius || gap < 1e-3) continue;
      const push = Math.min(0.25, boss.radius - gap);
      nudge(person, (dx / gap) * push, (dz / gap) * push);
    }
  }

  function kickDust() {
    if (clock < dustAt) return;
    dustAt = clock + DUST_EVERY;
    for (const id of bars.keys()) {
      const body = company.bodyOf(id);
      if (body?.speed > 3 && body.y - body.floor < 0.2) fx.dust(body);
    }
    if (shown === 'bear' && moves.speed > 3) fx.sim.smoke({ x: moves.body.x, y: site.y + 0.2, z: moves.body.z }, 2, { color: 0xc9b08a, size: 1, power: 1.6, lift: 0.8 });
  }

  function runQueue() {
    const due = queue.filter((item) => item.at <= clock);
    if (!due.length) return;
    const rest = queue.filter((item) => item.at > clock);
    queue.length = 0;
    queue.push(...rest);
    for (const { run } of due) run();
  }

  function tellTime(left) {
    const seconds = Math.max(0, Math.ceil(left * 60));
    const text = `${title}  ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (text === titleShown) return;
    titleShown = text;
    label.setName(text, LABEL_COLOR);
  }

  function stand() {
    const end = ending ? Math.min(1, (clock - ending.from) / END_SECONDS) : 0;
    const shrink = ending?.won ? 1 - Math.max(0, end - SHRINK_FROM) / (1 - SHRINK_FROM) : 1;
    const size = Math.max(0.01, shrink);
    const hurt = Math.max(0, 1 - (clock - hurtAt) / HURT_SECONDS);
    boss.flash(hurt ** 2);
    if (shown === 'dragon') {
      const { head } = moves;
      boss.pose({ t: clock, spine: moves.spine, look: moves.look, gape: moves.gape, hurt });
      boss.group.position.set(head.x * (1 - size), head.y * (1 - size), head.z * (1 - size));
      target.position.set(head.x, head.y, head.z);
      target.scale.setScalar(2.2);
    } else {
      const { body, facing } = moves;
      boss.pose({ t: clock, attack: moves.attack, hurt, fall: moves.fall, stride: moves.stride, speed: moves.speed });
      boss.group.position.set(body.x, body.y, body.z);
      boss.group.rotation.y = facing;
      target.position.set(body.x, site.y + boss.height * 0.5, body.z);
      target.scale.setScalar(boss.radius);
    }
    boss.group.scale.setScalar(size);
    label.sprite.position.set(target.position.x, (shown === 'dragon' ? moves.head.y : site.y + boss.height) + LABEL_ABOVE[shown], target.position.z);
    label.update(clock);
    if (ending) label.setHealth(ending.won ? { hp: 0, max: 1, large: true } : null);
  }

  return {
    get share() {
      return health.hp / health.max;
    },
    get focus() {
      return boss && !ending ? moves.body : null;
    },
    get site() {
      return site;
    },
    get clickables() {
      return boss && root.visible && !ending ? [target] : [];
    },
    owns: (object) => object === target,
    near: () => playerGap() < HUD_RANGE,
    moving: () => !!boss && root.visible,
    renew(id) {
      bars.delete(id);
      fallen.delete(id);
    },
    receive(events) {
      if (!boss) return;
      const span = PET.raid.roundSeconds;
      const attacks = events.filter((event) => event.type === 'attack');
      const mine = attacks.filter((event) => event.id === self);
      catchUp(events, attacks.find((event) => !event.mob));
      callMobs(events.filter((event) => event.type === 'spawn').flatMap((event) => event.mobs));
      for (const event of events.filter((item) => item.type === 'bite')) later(between(span * 0.3, span * 0.85), () => bite(event));
      const picked = attacks.filter((event) => event.id !== self).sort(() => Math.random() - 0.5).slice(0, VISIBLE_STRIKES);
      for (const event of [...mine, ...picked]) {
        const second = event.mob ? 0 : Math.round(event.amount * LIGHT_SHARE);
        later(between(0.1, span * 0.45), () => showAttack({ ...event, amount: event.amount - second, hp: event.hp + second }));
        if (second > 0) later(between(span * 0.55, span * 0.85), () => showAttack({ ...event, amount: second, cheered: false }, true));
      }
      later(span * BOSS_ACT_AT, () => bossAttack(events.filter((event) => event.type === 'strike')));
      for (const { id } of events.filter((event) => event.type === 'faint')) {
        const downAt = span * BOSS_ACT_AT + 3.2;
        fallen.set(id, clock + downAt + FAINT_SECONDS);
        later(downAt, () => company.act(id, 'faint'));
      }
      const over = events.find((event) => event.type === 'over');
      if (!over) return;
      ending = { from: clock, won: over.won };
      queue.length = 0;
      moves.end(over.won);
      if (over.won) mobs.collapse(clock);
      else mobs.scatter(clock);
      if (!over.won) return;
      [0, 0.5, 1.1, 1.8].forEach((delay) => later(delay, () => boss && fx.caught(chest())));
      if (this.near()) sounds?.correct();
    },
    update(dt, t, camera, { live, night, now }) {
      clock = t;
      const ahead = live && !ending ? siteOf(live.place) : null;
      if (ahead && Math.hypot(player().x - ahead.x, player().z - ahead.z) < BUILD_RANGE) build(live);
      if (!live && !ending && boss) clear();
      if (ending && clock - ending.from > END_SECONDS) clear();
      seatTeam(live);
      if (live && boss && raid.fighting(self) && playerGap() > LEAVE_RANGE) raid.leave(self);
      runQueue();
      const distance = site ? Math.hypot(camera.position.x - site.x, camera.position.y - site.y, camera.position.z - site.z) : Infinity;
      root.visible = !!boss && distance < SHOW_RANGE;
      shadow.setVisible(root.visible);
      storm.update(dt, { active: !!boss && !ending, boss: shown, center: site, near: distance < FX_RANGE, floorAt });
      const glow = root.visible ? Math.max(0.15, night) : 0;
      lamps.forEach((lamp, i) => (lamp.intensity = glow * LAMPS[i].intensity));
      if (!boss) return;
      const nearest = [...bars.keys()].map(hero).find(Boolean);
      if (shown === 'bear') moves.watch = nearest ?? null;
      moves.update(dt);
      mobs.update(dt, clock, (mob) => {
        let best = null;
        for (const id of bars.keys()) {
          const body = fallen.has(id) ? null : company.bodyOf(id);
          const gap = body ? Math.hypot(body.x - mob.x, body.z - mob.z) : Infinity;
          if (gap < (best?.gap ?? Infinity)) best = { x: body.x, z: body.z, gap };
        }
        return best;
      });
      pack.update(clock, threat(), (id) => (fallen.has(id) ? null : company.bodyOf(id)));
      if (!root.visible) return;
      stand();
      if (live) tellTime(live.end - now);
      boss.showOutline(distance);
      showMobs(distance);
      shadow.place(moves.body.x, site.y + 0.02, moves.body.z, shown === 'dragon' ? Math.min(0.34, (moves.body.y - site.y) * 0.05) : 0);
      if (ending || distance >= FX_RANGE) return;
      keepClear();
      kickDust();
    },
    closeTo: (distance) => playerGap() < distance,
  };
}
