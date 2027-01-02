import * as THREE from 'three';
import { between } from './random.js';
import { ENERGY, VILLAGER } from './config.js';
import { stranded } from './spaces.js';
import { patrolXs } from './patrol.js';
import { INN_STAND } from './inn.js';
import { ServiceQueue } from './queue.js';
import { createRestGlow } from './regen.js';
import { createFireflyLamp } from './fireflies.js';
import { AVOID_PROBE, AVOID_RANGE, BED_GAP, BED_REACH, BED_SCATTER, BLOCKED, FAR_MAX_DT, FAR_STEP, FIELD_EDGES, GUARDS, HANGOUTS, NO_REST_RADIUS, PASS_SPACING, PATHS_PER_FRAME, PEDDLER, PLAYER_AVOID_RANGE, SPACING, STOP_SPACING, STREET, STREET_MID, TEACHER, VISIBLE_DISTANCE, YARD, canMove, pick, villagerProfiles } from './villagerData.js';
import { clamp } from './math.js';
import { Villager } from './villager.js';
import { Guard, Peddler, Teacher } from './staff.js';
import { SQUEEZE, squeezePast } from './squeeze.js';
import { PLAYER } from './inventory.js';
import { economy } from './economy.js';
import { absorption } from './absorption.js';
import { traits } from './traits.js';
import { inBoarField } from './boarRules.js';
import { viewsBetween } from './certViewRules.js';
import { dayOf } from './clock.js';
import { townWorks } from './townWorks.js';
import { heldTonight, leaveRoom, lodgeNightOf } from './lodging.js';
import { centroid, homeExit, pickEatery } from './placeRules.js';

const MOVING_SPEED = 0.1;
const bodyBox = new THREE.Box3();
const placeOf = (point, facing) => [point.x, point.z, facing].map((value) => Math.round(value * 100) / 100);

export class Town {
  constructor({ root, nav, seats, trainingSeats, studySeats, internalSeats, seatWait = null, school, examDesk, farm, ledger, market, estate, places, lodges = [], river, bank = null, bankDesk = null, atms = [], classrooms = [], dust = null, stepSound = null }) {
    this.root = root;
    this.nav = nav;
    this.seats = seats;
    this.trainingSeats = trainingSeats;
    this.studySeats = studySeats;
    this.internalSeats = internalSeats;
    this.seatWait = seatWait;
    this.school = school;
    this.examDesk = examDesk;
    this.farm = farm;
    this.ledger = ledger;
    this.market = market;
    this.estate = estate;
    this.places = places;
    this.lodgeSpots = [{ id: 'inn', stand: INN_STAND }, ...places.lodges, ...lodges];
    this.river = river;
    this.queues = {
      shop: new ServiceQueue(places.shop.line, places.shop.look),
      chief: new ServiceQueue(places.chief.line, places.chief.look),
      fish: new ServiceQueue(places.fish.line, places.fish.look),
      boat: new ServiceQueue(places.boat.line, places.boat.look),
      exam: new ServiceQueue(examDesk.line, examDesk.look, examDesk.step, {
        turns: true,
        capped: true,
        serveIf: (member) => seats.anyFree(member),
        stayIf: (member) => !!member.examDeckWanted(this.context),
      }),
    };
    this.eateries = (places.eateries ?? [places.eatery]).map((place) => {
      const key = place === places.eatery ? 'eatery' : `eatery:${place.id}`;
      this.queues[key] = new ServiceQueue(place.line, place.look);
      return { id: place.id, at: place, queue: this.queues[key] };
    });
    this.bank = bank;
    if (bank && bankDesk) this.queues.bank = new ServiceQueue(bankDesk.line, bankDesk.look);
    this.atms = bank ? atms : [];
    for (const atm of this.atms) this.queues[`atm:${atm.id}`] = new ServiceQueue(atm.line, atm.look);
    this.classTeachers = {};
    for (const { deck, teacher } of classrooms) {
      this.queues[`teacher:${deck}`] = new ServiceQueue(teacher.line, teacher.at);
      this.classTeachers[deck] = teacher;
    }
    for (const queue of Object.values(this.queues)) queue.snap = (point) => this.walkable(point);
    river.setSnap((point) => this.walkable(point));
    this.dust = dust;
    this.stepSound = stepSound;
    this.context = null;
    this.floorAt = null;
    this.restGlow = createRestGlow();
    this.view = null;
    this.posing = true;
    this.members = villagerProfiles().map((profile) => new Villager(profile, this));
    this.teacher = new Teacher(TEACHER, this);
    this.streetStops = [
      ...places.doors.values(),
      ...[places.shop, places.chief, places.eatery].map((place) => place.line[place.line.length - 1]),
    ]
      .map((point) => point.x)
      .sort((a, b) => a - b)
      .filter((x, i, xs) => i === 0 || x - xs[i - 1] >= STOP_SPACING)
      .map((x) => this.walkable({ x, z: STREET_MID }));
    this.patrolXs = patrolXs();
    this.patrolStops = this.patrolXs.map((x) => this.walkable({ x, z: STREET_MID }));
    this.vendor = new Peddler(PEDDLER, this);
    this.guards = GUARDS.map((profile) => new Guard(profile, this));
    this.shiftWorkers = [this.vendor, ...this.guards];
    this.all = [...this.members, this.teacher, ...this.shiftWorkers];
    this.budget = PATHS_PER_FRAME;
    this.frustum = new THREE.Frustum();
    this.viewProjection = new THREE.Matrix4();
    this.probe = new THREE.Sphere(new THREE.Vector3(), 1.4);
    this.lastNight = null;
    this.lamps = new Map();
    this.reviewAt = 0;
    this.started = false;
    this.resuming = false;
    this.clockAt = 0;
  }

  playerBlocks(queue, spot) {
    const player = this.player;
    if (!player || player.posture !== 'free' || queue.members.includes(player)) return false;
    return Math.hypot(player.position.x - spot.x, player.position.z - spot.z) < BLOCKED.radius;
  }

  walkable(point) {
    if (this.nav.heightAt(point.x, point.z) !== null) return point;
    const cell = this.nav.nearest(point.x, point.z, 3);
    if (cell < 0) return point;
    const center = this.nav.center(cell);
    return { x: center.x, z: center.z };
  }

  clearBerth(inside, ashore, open) {
    if (!open) for (const member of this.members) if (member.task === 'boat') member.missBoat();
    let index = 1;
    for (const member of this.all) {
      if (!inside(member.position.x, member.position.z)) continue;
      const spot = this.walkable(ashore(index++));
      member.position.set(spot.x, this.nav.heightAt(spot.x, spot.z) ?? 0, spot.z);
      if (member.state === 'walking') member.unstick();
    }
  }

  veil(keep) {
    this.veiled = new Set(this.all.filter((member) => member.id !== keep).map((member) => member.id));
    for (const member of this.all) member.applyLod();
  }

  unveil() {
    if (!this.veiled) return;
    this.veiled = null;
    for (const member of this.all) member.applyLod();
  }

  noteLives() {
    const day = this.context?.day;
    if (!Number.isInteger(day)) return;
    for (const member of this.all) {
      const villager = member.kind === 'villager';
      if (member.purse.energy < ENERGY.low) {
        absorption.note(member.id, 'tired', day);
        if (villager) traits.note(member.id, 'tired', day);
      }
      if (member.debt() > 0) {
        absorption.note(member.id, 'debt', day);
        if (villager) traits.note(member.id, 'debt', day);
      }
      if (villager) member.noteFortune(day);
    }
  }

  viewCertificates(from, to, asleep = (member) => member.state === 'inn') {
    for (const at of viewsBetween(from, to)) for (const member of this.all) if (!asleep(member)) member.viewCertificate(dayOf(at));
  }

  nameOf(id) {
    return this.all.find((member) => member.id === id)?.name ?? 'người khác';
  }

  villagerAt(object) {
    return this.all.find((member) => member.owns(object)) ?? null;
  }

  get clickables() {
    const list = [];
    for (const member of this.all) {
      if (member.walker.group.visible) list.push(member.walker.group);
      if (member.seated?.group.visible) list.push(member.seated.group);
    }
    return list;
  }

  path(from, to) {
    if (this.budget <= 0) return undefined;
    this.budget -= 1;
    return this.nav.findPath(from, to);
  }

  openEateries() {
    const open = this.eateries.filter(({ id }) => id !== 'main' || townWorks.open('eatery'));
    return open.length ? open : this.eateries;
  }

  eateryFor(member) {
    const options = this.openEateries().map((eatery) => ({ ...eatery, waiting: eatery.queue.members.filter((other) => other !== member).length }));
    return pickEatery(options, member.position).queue;
  }

  homeOf(member) {
    const house = this.estate.houseOf(member.id);
    if (house) return this.places.homes.get(house.id);
    return homeExit(this.places.exits, centroid(this.farm.leasedBeds(member.id)), member.profile.exit ?? 0);
  }

  displaced(member, seat) {
    if (!(member instanceof Villager) || member.targetSeat !== seat || member.state !== 'walking') return;
    if (member.task === 'reading') member.goReading(seat.deck);
    else if (seat.study) member.goSelfStudy();
    else if (member.task === 'training') member.goTraining();
    else member.registerExam();
  }

  strollPoint() {
    const [x0, z0, x1, z1] = pick(Math.random() < 0.5 ? YARD : STREET);
    return new THREE.Vector3(between(x0, x1), 0, between(z0, z1));
  }

  fieldEdgePoint() {
    const [x0, z0, x1, z1] = pick(FIELD_EDGES);
    return new THREE.Vector3(between(x0, x1), 0, between(z0, z1));
  }

  bedTaken(x, z, member) {
    for (const other of this.members) {
      if (other === member) continue;
      const spot = other.bed ?? (other.lyingDown ? other.position : null);
      if (spot && Math.hypot(spot.x - x, spot.z - z) < BED_GAP) return true;
    }
    return false;
  }

  bedPoint(near, member = null) {
    const options = [...HANGOUTS, ...FIELD_EDGES.map(([x0, z0, x1, z1]) => ({ x: between(x0, x1), z: between(z0, z1) }))];
    options.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
    const claim = (x, z) => {
      const point = new THREE.Vector3(x, 0, z);
      if (member) member.bed = point;
      return point;
    };
    for (const option of options) {
      for (let tries = 0; tries < 10; tries++) {
        const reach = BED_SCATTER + (BED_REACH - BED_SCATTER) * (tries / 9);
        const x = option.x + between(-reach, reach);
        const z = option.z + between(-reach, reach);
        if (this.nav.bodyClear(x, z) && !this.restBlocked({ x, z }) && !this.bedTaken(x, z, member)) return claim(x, z);
      }
    }
    return claim(options[0].x + between(-BED_SCATTER, BED_SCATTER), options[0].z + between(-BED_SCATTER, BED_SCATTER));
  }

  restBlocked(point) {
    return Object.values(this.queues).some((queue) => queue.distanceTo(point, queue.busyLength()) <= NO_REST_RADIUS);
  }

  companion(member, radius) {
    let best = null;
    let bestD = radius;
    for (const other of this.members) {
      if (other === member || !other.present || other.inSchool) continue;
      if (other.task !== 'leisure' && other.task !== 'farm') continue;
      const d = other.position.distanceTo(member.position);
      if (d < bestD) {
        bestD = d;
        best = other;
      }
    }
    return best;
  }

  fieldPoint() {
    const index = Math.floor(Math.random() * 200);
    const spot = this.farm.spot(index);
    return spot ? this.farm.standFor(index, { x: spot.x - 2, z: spot.z }) : { x: 0.5, z: 40 };
  }

  nearestRoaming(member, radius) {
    let best = null;
    let bestD = radius;
    for (const other of this.members) {
      if (other === member || !other.visible) continue;
      const d = other.position.distanceTo(member.position);
      if (d < bestD) {
        bestD = d;
        best = other;
      }
    }
    return best;
  }

  steerAround(position, facing, remaining, self, { range = AVOID_RANGE, gain = 0.9, includePlayer = true, blocked = null, own = self?.id } = {}) {
    const fx = Math.sin(facing);
    const fz = Math.cos(facing);
    let turn = 0;
    const consider = (pos, bulk = 0) => {
      const dx = pos.x - position.x;
      const dz = pos.z - position.z;
      const d = Math.max(0.01, Math.hypot(dx, dz) - bulk);
      if (Math.hypot(dx, dz) < 1e-3 || d > range || d > remaining) return;
      const ahead = (dx * fx + dz * fz) / (d + bulk);
      if (ahead < 0.35) return;
      const side = dx * fz - dz * fx;
      const strength = (1 - d / range) * ahead;
      turn += (side >= 0 ? -1 : 1) * strength * gain;
    };
    for (const other of this.all) {
      if (other !== self && other.visible) consider(other.position);
    }
    for (const point of this.beast?.spine() ?? []) consider(point);
    for (const pet of this.bulkyPets?.() ?? []) if (pet.of !== own && Math.abs(pet.y - position.y) < 1.6) consider(pet, pet.radius);
    if (includePlayer && this.player && this.player.posture === 'free') consider(this.player.position);
    turn = clamp(turn, -1.1, 1.1);
    if (blocked && turn && blocked(facing + turn) && !blocked(facing - turn)) return -turn;
    return turn;
  }

  avoidance(member, remaining) {
    if (remaining < 0.6) return 0;
    return this.steerAround(member.position, member.facing, remaining, member);
  }

  playerAvoidance(position, dirX, dirZ, remaining) {
    if (remaining < 0.5) return 0;
    const blocked = (heading) => {
      const probe = { x: position.x + Math.sin(heading) * AVOID_PROBE, y: position.y, z: position.z + Math.cos(heading) * AVOID_PROBE };
      return this.player.collides(probe);
    };
    return this.steerAround(position, Math.atan2(dirX, dirZ), remaining, null, { range: PLAYER_AVOID_RANGE, gain: 1.2, includePlayer: false, blocked, own: PLAYER });
  }

  restingBlockers() {
    const boxes = [];
    for (const member of this.all) {
      if (!member.visible || !(member.restBlend > 0)) continue;
      const p = member.position;
      boxes.push({ minX: p.x - SPACING, minZ: p.z - SPACING, maxX: p.x + SPACING, maxZ: p.z + SPACING });
      if (!member.near) continue;
      bodyBox.setFromObject(member.walker.group);
      boxes.push({ minX: bodyBox.min.x, minZ: bodyBox.min.z, maxX: bodyBox.max.x, maxZ: bodyBox.max.z });
    }
    return boxes;
  }

  separate(player, dt) {
    const bodies = this.all.filter((member) => member.visible);
    const playerFree = player && player.posture === 'free';
    this.sidestepBeast(playerFree ? [...bodies, player] : bodies);
    const count = bodies.length + (playerFree ? 1 : 0);
    const bodyOf = (i) => (i < bodies.length ? bodies[i] : player);
    const playerMoving = playerFree && (!!player.path || Math.hypot(player.velocity.x, player.velocity.z) > 0.25);
    const moving = (body) => (body === player ? playerMoving : body.state === 'walking');
    for (let i = 0; i < count; i++) {
      const body = bodyOf(i);
      if (body.squeezeLeft > 0) body.squeezeLeft = Math.max(0, body.squeezeLeft - dt);
    }
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const a = bodyOf(i).position;
        const b = bodyOf(j).position;
        if (Math.abs(a.y - b.y) > 1.2) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d >= PASS_SPACING) continue;
        const nx = d < 1e-3 ? 1 : dx / d;
        const nz = d < 1e-3 ? 0 : dz / d;
        if (this.squeezes(bodyOf(i), bodyOf(j), moving, nx, nz)) {
          const push = (SQUEEZE.spacing - d) / 2;
          if (push <= 0) continue;
          this.nudge(bodyOf(i), -nx * push, -nz * push);
          this.nudge(bodyOf(j), nx * push, nz * push);
          continue;
        }
        if (j >= bodies.length) {
          const villager = bodies[i];
          const villagerWalking = villager.state === 'walking';
          const full = (playerMoving && villagerWalking ? PASS_SPACING : SPACING) - d;
          if (full <= 0) continue;
          if (playerMoving || !villagerWalking) this.nudge(player, nx * full, nz * full);
          else this.nudge(villager, -nx * full, -nz * full);
          continue;
        }
        const first = bodies[i];
        const second = bodies[j];
        const firstStill = first.state !== 'walking';
        const secondStill = second.state !== 'walking';
        const full = (firstStill || secondStill ? SPACING : PASS_SPACING) - d;
        if (full <= 0) continue;
        if (firstStill && !secondStill) {
          this.nudge(second, nx * full, nz * full);
          continue;
        }
        if (secondStill && !firstStill) {
          this.nudge(first, -nx * full, -nz * full);
          continue;
        }
        const push = full / 2;
        this.nudge(first, -nx * push, -nz * push);
        this.nudge(second, nx * push, nz * push);
      }
    }
  }

  sidestepBeast(bodies) {
    if (!this.beast) return;
    for (const body of bodies) {
      if (Math.abs(body.position.y - this.beast.level) > 1.2) continue;
      const push = this.beast.shove(body.position);
      if (push) this.nudge(body, push.x, push.z);
    }
  }

  squeezes(first, second, moving, nx, nz) {
    if (first.roaming === false || second.roaming === false || (!moving(first) && !moving(second))) return false;
    const narrow = (first.squeezeLeft > 0 && second.squeezeLeft > 0) || this.narrow(first, nx, nz) || this.narrow(second, nx, nz);
    if (!narrow) return false;
    squeezePast(first, second.position);
    squeezePast(second, first.position);
    return true;
  }

  narrow(body, nx, nz) {
    const p = body.position;
    const free = this.freeFor(body);
    let room = 0;
    for (const side of [1, -1]) {
      let reach = 0;
      while (reach < SQUEEZE.probe) {
        const next = reach + SQUEEZE.step;
        if (!free(p.x - nz * side * next, p.z + nx * side * next)) break;
        reach = next;
      }
      room += reach;
    }
    return room < SQUEEZE.room;
  }

  freeFor(body) {
    const p = body.position;
    return body instanceof Villager ? (x, z) => canMove(this.nav, p.y, x, z) : (x, z) => !body.collides({ x, y: p.y, z });
  }

  nudge(body, dx, dz) {
    const p = body.position;
    const free = this.freeFor(body);
    for (const [mx, mz] of [
      [dx, dz],
      [dx, 0],
      [0, dz],
    ]) {
      if ((!mx && !mz) || !free(p.x + mx, p.z + mz)) continue;
      p.x += mx;
      p.z += mz;
      return;
    }
  }

  snapshot(t, minutes) {
    const seats = this.studySeats.list;
    const rests = [];
    seats.forEach((seat, index) => {
      for (const [who, until] of seat.rested ?? []) {
        const id = who === 'player' ? PLAYER : who?.id;
        if (id && until > t) rests.push([index, id, Math.round(until - t)]);
      }
    });
    const members = this.members.map((member) => {
      const entry = { id: member.id };
      const job = member.lanternJob(minutes);
      if (job) entry.lantern = job;
      const bed = member.outdoorBed();
      if (member.state === 'inn' && member.lodge) entry.inn = { room: member.lodge.id, night: member.lodgeNight ? lodgeNightOf(minutes) : null };
      else if (bed) entry.inn = { room: null, night: lodgeNightOf(minutes), at: placeOf(bed, member.facing) };
      else if (member.heldRoom) entry.inn = { room: member.heldRoom.room, night: member.heldRoom.night };
      const paid = member.paidRoom();
      if (paid) entry.paidRoom = paid;
      if (member.studyRestAt > t) entry.studyRest = Math.round(member.studyRestAt - t);
      if (member.state === 'seated' && member.task === 'selfstudy' && member.seatRef?.study) {
        entry.study = { seat: seats.indexOf(member.seatRef), left: Math.round(member.studyUntil - t), words: member.sitWords ?? 0, mark: Math.round(t - member.studyMark), ...(Number.isFinite(member.browseUntil) && { browse: Math.round(member.browseUntil - t) }) };
      } else if (member.present && member.roaming) {
        entry.at = placeOf(member.position, member.facing);
        const blessed = this.blessing?.standing(member.id, minutes);
        if (blessed) entry.blessing = member.task === 'blessing' && Number.isFinite(member.blessingUntil) ? { ...blessed, until: Math.round(member.blessingUntil * 100) / 100 } : blessed;
      }
      return entry;
    });
    return { minutes, members, rests, guards: this.guards.map((guard) => guard.patrolPlace()) };
  }

  resumable(ctx) {
    const saved = this.saved;
    this.saved = null;
    const gap = ctx.minutes - saved?.minutes;
    if (!(gap >= 0 && gap <= VILLAGER.resumeMinutes) || !Array.isArray(saved.members)) return { members: new Map(), rests: [], gap: 0 };
    const members = new Map(saved.members.filter((entry) => entry && typeof entry.id === 'string').map((entry) => [entry.id, entry]));
    return { members, rests: Array.isArray(saved.rests) ? saved.rests : [], gap };
  }

  restoreRests(rests, t) {
    for (const [index, id, left] of rests) {
      const seat = this.studySeats.list[index];
      const who = id === PLAYER ? 'player' : this.members.find((member) => member.id === id);
      if (seat && who && left > 0) this.studySeats.rest(seat, who, t + left);
    }
  }

  resumeMember(member, entry, ctx, t, gap) {
    if (!entry) return false;
    const passed = gap * 60;
    if (entry.studyRest > passed) member.studyRestAt = t + entry.studyRest - passed;
    const study = entry.study;
    if (study && study.left > passed && !(ctx.night && member.needsSleep(ctx))) {
      const seat = this.studySeats.list[study.seat];
      if (seat && member.resumeStudy(seat, { ...study, left: study.left - passed, browse: study.browse - passed }, t)) return true;
    }
    const [x, z, facing] = Array.isArray(entry.at) ? entry.at : [];
    if (![x, z].every(Number.isFinite)) return false;
    if (ctx.night && member.wantsSleep(ctx)) return false;
    const height = this.nav.heightAt(x, z);
    if (height === null || stranded(x, height)) return false;
    member.position.set(x, height, z);
    if (Number.isFinite(facing)) member.facing = facing;
    member.setVisible(true);
    if (this.blessing?.resume(member.id, entry.blessing, ctx.minutes) && this.blessing.onPlaza(member.position)) {
      member.task = 'blessing';
      member.stayBlessed(0, entry.blessing.until);
      return true;
    }
    if (this.loto?.joined(member.id, ctx.minutes) && this.lotoCourt?.inside(member.position)) {
      member.stayLoto();
      return true;
    }
    if (this.fireworks?.joined(member.id, ctx.minutes) && this.fireworksField?.inside(member.position)) {
      member.stayFireworks();
      return true;
    }
    if ((member.boarSeatWanted(ctx) || member.boarWaitWanted(ctx)) && inBoarField(member.position.x, member.position.z)) {
      member.stayBoar();
      return true;
    }
    member.wait(between(0.2, 1.5));
    return true;
  }

  savedPatrols() {
    const list = Array.isArray(this.saved?.guards) ? this.saved.guards : [];
    return new Map(list.filter((entry) => typeof entry?.id === 'string').map((entry) => [entry.id, entry]));
  }

  savedJobs() {
    const entries = (Array.isArray(this.saved?.members) ? this.saved.members : []).filter((entry) => typeof entry?.id === 'string');
    const lantern = (job) => job && Number.isInteger(job.id) && Number.isFinite(job.at);
    const inn = (stay) => stay && (typeof stay.room === 'string' ? stay.night === null || Number.isInteger(stay.night) : stay.room === null && Number.isInteger(stay.night));
    return {
      lanterns: new Map(entries.filter((entry) => lantern(entry.lantern)).map((entry) => [entry.id, entry.lantern])),
      inns: new Map(entries.filter((entry) => inn(entry.inn)).map((entry) => [entry.id, entry.inn])),
      paidRooms: new Map(entries.filter((entry) => this.lodgeSpot(entry.paidRoom?.room) && Number.isInteger(entry.paidRoom.night)).map((entry) => [entry.id, entry.paidRoom])),
    };
  }

  lodgeSpot(id) {
    return this.lodgeSpots.find((item) => item.id === id) ?? null;
  }

  nightLodge(stay, ctx) {
    return this.lodgeSpot(stay?.room) && heldTonight(stay, ctx) ? stay : null;
  }

  resumeInn(member, stay, ctx) {
    if (!stay) return false;
    const night = stay.night !== null;
    if (night ? !ctx.night || lodgeNightOf(ctx.minutes) !== stay.night : ctx.night) return false;
    const spot = stay.room === null ? null : this.lodgeSpots.find((item) => item.id === stay.room);
    if (spot === undefined || this.estate.houseOf(member.id)) return false;
    return member.resumeRoom(spot, night, stay.at);
  }

  suspend() {
    const minutes = this.context?.minutes;
    if (!this.started || !Number.isFinite(minutes)) return;
    this.saved = this.snapshot(this.clockAt, minutes);
    for (const member of this.members) if (member.state !== 'arena') member.suspend();
    for (const guard of this.guards) guard.vanish();
    this.started = false;
    this.resuming = true;
  }

  resumeLanterns(jobs, ctx) {
    for (const member of this.members) {
      this.lanterns?.release(member.id);
      const job = jobs.get(member.id);
      if (job && member.present && member.state !== 'seated') member.resumeLantern(job, ctx.minutes);
    }
  }

  restore(ctx, t = 0) {
    const jobs = this.savedJobs();
    const patrols = this.savedPatrols();
    const saved = this.resumable(ctx);
    const resuming = this.resuming;
    this.resuming = false;
    this.restoreRests(saved.rests, t);
    this.context = ctx;
    this.started = true;
    this.lastNight = ctx.night;
    if (!resuming) {
      if (this.teacher.onDuty(ctx)) this.teacher.beginTeaching();
      else if (ctx.night) this.teacher.settleNight();
      else this.teacher.vanish();
      for (const worker of this.shiftWorkers) worker.vanish();
    }
    for (const guard of this.guards) {
      const entry = patrols.get(guard.id);
      if (entry) guard.resumePatrol(entry);
    }
    for (const member of this.members) {
      if (member.state === 'arena') continue;
      leaveRoom(member);
      const paid = jobs.paidRooms.get(member.id);
      if (heldTonight(paid, ctx)) member.holdRoom(paid);
    }
    for (const member of this.members) {
      if (member.state === 'arena') continue;
      if (this.resumeMember(member, saved.members.get(member.id), ctx, t, saved.gap)) {
        member.holdRoom(this.nightLodge(jobs.inns.get(member.id), ctx));
        continue;
      }
      if (member.lotoSeatWanted(ctx)) {
        member.seatLoto();
        continue;
      }
      if (member.fireworksSeatWanted(ctx) || member.fireworksWaitWanted(ctx)) {
        member.seatFireworks();
        continue;
      }
      if (member.boarSeatWanted(ctx) || member.boarWaitWanted(ctx)) {
        member.seatBoar();
        continue;
      }
      if (this.resumeInn(member, jobs.inns.get(member.id), ctx)) continue;
      if (member.wantsSleep(ctx)) {
        member.settleNight();
        continue;
      }
      const spot = this.fieldPoint();
      const height = this.nav.heightAt(spot.x, spot.z);
      if (height === null) {
        member.vanish();
        member.wakeAt = t + between(0.5, 6);
        continue;
      }
      member.position.set(spot.x, height, spot.z);
      member.setVisible(true);
      member.wait(between(0.2, 3));
    }
    this.resumeLanterns(jobs.lanterns, ctx);
  }

  review(ctx) {
    const teacher = this.teacher;
    if (teacher.state === 'teaching' && !teacher.onDuty(ctx)) teacher.stopTeaching();
    else if (teacher.state === 'away' && teacher.onDuty(ctx) && teacher.wakeAt === null) teacher.wakeAt = teacher.now + between(0.5, 3);
    for (const worker of this.shiftWorkers) {
      if (worker.state === 'away' && worker.onDuty(ctx) && worker.wakeAt === null) worker.wakeAt = worker.now + 0.5 + (worker.lag ?? between(0, 2.5));
    }
    for (const member of this.members) member.stirAtNight(ctx);
    if (this.raidAlarm) for (const member of this.all) member.heedAlarm();
  }

  anyMoving() {
    return this.all.some((member) => member.near && member.velocity > MOVING_SPEED);
  }

  updateLod(camera) {
    this.frustum.setFromProjectionMatrix(this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const member of this.all) {
      const d = camera.position.distanceTo(member.position);
      this.probe.center.set(member.position.x, member.position.y + 0.9, member.position.z);
      const near = d < VISIBLE_DISTANCE && (d <= 10 || this.frustum.intersectsSphere(this.probe)) && (!this.view || this.view.sees(member.position, this.probe));
      if (near === member.near) continue;
      member.near = near;
      member.applyLod();
    }
  }

  update(t, dt, ctx, player, camera, posing = true) {
    this.posing = posing;
    this.budget = PATHS_PER_FRAME;
    this.player = player;
    this.context = ctx;
    this.clockAt = t;
    if (!this.started) this.restore(ctx, t);
    if (ctx.night !== this.lastNight) {
      this.lastNight = ctx.night;
      if (ctx.night) {
        for (const member of this.all) {
          if (member.state === 'inn') member.lodgeNight = true;
          if (member.state === 'away' || member.state === 'inn' || member.state === 'arena' || member.keepsNight || member.training) continue;
          if (member === this.teacher && (member.state === 'teaching' || member.onDuty(ctx))) {
            if (!member.onDuty(ctx)) member.stopTeaching();
            continue;
          }
          if (member !== this.teacher && !member.wantsSleep(ctx)) continue;
          if (member.state === 'seated') member.rise(() => member.goHome(), between(0.2, 2));
          else if (member.state !== 'rising' && member.state !== 'leaving' && member.state !== 'sitting' && member.state !== 'resting') member.goHome();
        }
      } else {
        for (const member of this.members) {
          member.dropRoom();
          if (member.state === 'away') member.wakeAt = t + between(0.5, 40);
        }
      }
    }
    if (t >= this.reviewAt) {
      this.reviewAt = t + 1;
      this.review(ctx);
    }
    for (const member of this.all) member.tickEnergy(ctx);
    this.catchFireflies(ctx);
    this.updateLod(camera);
    for (const member of this.all) {
      if (!member.near) {
        member.skipDt += dt;
        if (member.skipDt < FAR_STEP) continue;
        member.update(t, Math.min(member.skipDt, FAR_MAX_DT));
        member.skipDt = 0;
        continue;
      }
      member.skipDt = 0;
      member.update(t, dt);
    }
    this.separate(player, dt);
    this.restGlow.update(t);
    this.updateLamps(t, ctx);
  }

  boarCrew() {
    return this.members.filter((member) => member.inBoarCrew).map((member) => ({ id: member.id, at: member.position }));
  }

  boarBodies() {
    return this.all.filter((member) => member.visible && inBoarField(member.position.x, member.position.z)).map((member) => member.position);
  }

  boarEvent(event) {
    const memberOf = (id) => this.members.find((member) => member.id === id && member.state === 'boar');
    const fighters = () => this.members.filter((member) => member.state === 'boar');
    if (event.type === 'throw') memberOf(event.id)?.hurlBoar();
    else if (event.type === 'reveal') {
      for (const id of event.right) memberOf(id)?.boarSay('right', 0.3);
      for (const id of event.wrong) memberOf(id)?.boarSay('wrong', 0.4);
    } else if (event.type === 'windup') for (const id of event.threatened) memberOf(id)?.boarSay('target', 0.6);
    else if (event.type === 'hit') memberOf(event.id)?.tossBoar(event.dx, event.dz);
    else if (event.type === 'daze') {
      for (const member of fighters()) {
        member.reactBoar('daze');
        member.boarSay('daze', 0.35);
      }
    } else if (event.type === 'finish') {
      for (const member of fighters()) {
        member.reactBoar(event.won ? 'won' : 'lost');
        member.boarSay(event.won ? 'won' : 'lost', 0.7);
      }
    }
  }

  catchFireflies(ctx) {
    const field = this.fireflies;
    for (const member of this.members) {
      const from = member.catchFrom;
      member.catchFrom = { x: member.position.x, z: member.position.z };
      if (!field || !ctx.night || !from || !member.present || !member.roaming) continue;
      const caught = field.catchAlong(from, member.position);
      if (!caught) continue;
      member.purse.add('firefly', caught);
      member.say(`✨ ${member.purse.count('firefly')}`, 1.2);
    }
  }

  updateLamps(t, ctx) {
    for (const member of this.members) {
      let lamp = this.lamps.get(member);
      const seat = member.near && member.lampOn(ctx) ? member.seatRef : null;
      if (!seat && !lamp) continue;
      if (!lamp) this.lamps.set(member, (lamp = { view: createFireflyLamp(this.root), seat: null }));
      if (lamp.seat !== seat) {
        lamp.seat = seat;
        lamp.view.show(seat);
      }
      if (seat) lamp.view.update(t);
    }
  }
}
