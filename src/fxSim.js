import { SPRITES } from './fxAtlas.js';

const TAU = Math.PI * 2;
export const MODES = { face: 0, axis: 1, flat: 2 };
const WHITE = 0xffffff;
const SMOKE = 0x5a544e;
const DUST = 0xc9b08a;
const LEAVES = [0x6fa048, 0x9cba5a, 0xc8a044];
const ROCKS = [0x6e6a64, 0x8c857a, 0x57504a];

const mix = (from, to, k) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k, floor: from.floor === undefined || to.floor === undefined ? undefined : from.floor + (to.floor - from.floor) * k });
const offset = (at, x, y, z) => ({ x: at.x + x, y: at.y + y, z: at.z + z });
const wild = (amount) => (Math.random() - 0.5) * 2 * amount;
const between = (low, high) => low + Math.random() * (high - low);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

export class FxSim {
  constructor({ limit = 1400, flash = null, shake = null, scar = null } = {}) {
    this.limit = limit;
    this.flash = flash;
    this.shake = shake;
    this.scar = scar;
    this.particles = [];
    this.timers = [];
    this.clock = 0;
    this.spread = 1;
  }

  scaled(size) {
    if (size === 1) return this;
    const view = Object.create(this);
    view.spread = Math.sqrt(size);
    view.emit = (at, { size: base = 0.3, long = 1, orbit = null, axis = null, ...rest }) => this.emit(at, {
      ...rest,
      axis,
      size: base * size,
      long: Array.isArray(axis) ? long / size : long,
      orbit: orbit && { ...orbit, reach: orbit.reach * size, widen: orbit.widen * size },
    });
    return view;
  }

  get busy() {
    return this.particles.length > 0 || this.timers.length > 0;
  }

  later(delay, run) {
    this.timers.push({ at: this.clock + delay, run });
  }

  every(from, span, count, run) {
    for (let i = 0; i < count; i++) this.later(from + (i / count) * span, () => run(i / count, i));
  }

  emit(at, { sprite = 'glow', v = [0, 0, 0], life = 0.6, size = 0.3, grow = 1, long = 1, color = WHITE, fade = null, alpha = 1, glow = 1, turn = 0, spin = 0, gravity = 0, drag = 0, axis = null, flat = false, rise = 0.12, orbit = null }) {
    if (this.particles.length >= this.limit) this.particles.splice(0, 24);
    const particle = { x: at.x, y: at.y, z: at.z, vx: v[0], vy: v[1], vz: v[2], age: 0, life, size, grow, long, sprite: SPRITES[sprite], color: rgb(color), fade: rgb(fade ?? color), alpha, glow, turn, spin, gravity, drag, mode: flat ? MODES.flat : axis ? MODES.axis : MODES.face, axis: axis === true ? null : axis, rise, orbit };
    this.particles.push(particle);
    return particle;
  }

  update(dt) {
    this.clock += dt;
    const due = this.timers.filter((timer) => timer.at <= this.clock);
    if (due.length) {
      this.timers = this.timers.filter((timer) => timer.at > this.clock);
      for (const { run } of due) run();
    }
    let kept = 0;
    for (const p of this.particles) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const keep = Math.exp(-p.drag * dt);
      p.vx *= keep;
      p.vz *= keep;
      p.vy = p.vy * keep + p.gravity * dt;
      if (p.orbit) {
        const o = p.orbit;
        o.angle += o.speed * dt;
        o.reach += o.widen * dt;
        p.x = o.x + Math.cos(o.angle) * o.reach;
        p.z = o.z + Math.sin(o.angle) * o.reach;
        o.x += p.vx * dt;
        o.z += p.vz * dt;
      } else {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
      }
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      this.particles[kept++] = p;
    }
    this.particles.length = kept;
  }

  clear() {
    this.particles.length = 0;
    this.timers.length = 0;
  }

  fire(at, color, count, { power = 2.2, size = 0.5, life = 0.7, hot = 0xfff0b0 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = this.spread * power * between(0.3, 1);
      this.emit(offset(at, wild(0.15), wild(0.15), wild(0.15)), { sprite: 'flame', v: [Math.cos(angle) * speed, between(0.5, 2.4), Math.sin(angle) * speed], life: life * between(0.6, 1.2), size: size * between(0.6, 1.2), grow: 0.35, long: 1.5, color: Math.random() < 0.4 ? hot : color, fade: color, turn: wild(0.4), drag: 2.4, glow: 0.9 });
    }
  }

  smoke(at, count, { color = SMOKE, size = 0.7, life = 1.2, power = 0.9, lift = 1, alpha = 0.55 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = this.spread * power * between(0.3, 1);
      this.emit(offset(at, wild(0.2), wild(0.1), wild(0.2)), { sprite: 'smoke', v: [Math.cos(angle) * speed, lift * between(0.3, 1), Math.sin(angle) * speed], life: life * between(0.7, 1.3), size: size * between(0.7, 1.3), grow: 2.1, color, alpha, glow: 0, turn: Math.random() * TAU, spin: wild(1.2), drag: 1.6 });
    }
  }

  sparks(at, color, count, { power = 5, life = 0.45, size = 0.5, gravity = -7, up = 0.6 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = this.spread * power * between(0.35, 1);
      this.emit(at, { sprite: 'streak', v: [Math.cos(angle) * speed, speed * (Math.random() * 1.3 - 0.35 + up * 0.3), Math.sin(angle) * speed], life: life * between(0.6, 1.3), size: size * between(0.6, 1.1), grow: 0.4, long: 1, color: Math.random() < 0.35 ? WHITE : color, axis: true, gravity, drag: 1.4 });
    }
  }

  rubble(at, count, { power = 3.4, size = 0.26, life = 0.95, colors = ROCKS } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = this.spread * power * between(0.2, 0.8);
      this.emit(offset(at, wild(0.3), 0, wild(0.3)), { sprite: 'rock', v: [Math.cos(angle) * speed, this.spread * power * between(0.8, 1.9), Math.sin(angle) * speed], life: life * between(0.7, 1.2), size: size * between(0.5, 1.5), color: pick(colors), glow: 0, turn: Math.random() * TAU, spin: wild(9), gravity: -11, rise: 0.02 });
    }
  }

  shock(at, color, { size = 3, life = 0.55, alpha = 0.95, glow = 0.8 } = {}) {
    this.emit(at, { sprite: 'ring', flat: true, size: size * 0.2, grow: 5, life, color, alpha, glow, spin: 1.5, rise: 0.02 });
  }

  burst(at, color, { size = 1.6, life = 0.35 } = {}) {
    this.emit(at, { size: size * 0.6, grow: 1.9, life, color, rise: 0.02 });
    this.emit(at, { sprite: 'star', size: size * 1.25, grow: 0.5, life: life * 0.8, color: WHITE, turn: wild(0.7), rise: 0.02 });
    this.flash?.(at, color, 1);
  }

  circle(at, color, { size = 1.9, life = 1.2 } = {}) {
    this.emit(offset(at, 0, 0.04, 0), { sprite: 'rune', flat: true, size, life, color, spin: 1.3, grow: 1.05 });
    this.emit(offset(at, 0, 0.03, 0), { flat: true, size: size * 1.5, life, color, alpha: 0.4 });
  }

  wind(at, color, { count = 26, reach = 1.2, height = 2.2, span = 0.8, speed = 7, leaves = true } = {}) {
    this.every(0, span, count, () => {
      const orbit = { x: at.x, z: at.z, angle: Math.random() * TAU, reach: reach * between(0.5, 1), speed: speed * between(0.7, 1.2), widen: between(0.1, 0.9) };
      const leafy = leaves && Math.random() < 0.3;
      this.emit(offset(at, 0, between(0, height * 0.5), 0), leafy ? { sprite: 'leaf', orbit, v: [0, between(0.6, 1.9), 0], life: between(0.7, 1.2), size: 0.16, color: pick(LEAVES), glow: 0, turn: Math.random() * TAU, spin: wild(12) } : { sprite: 'streak', orbit, v: [0, between(0.3, 1.2), 0], life: between(0.35, 0.65), size: between(0.5, 0.95), color, alpha: 0.5, glow: 0.5, axis: 'orbit' });
    });
  }

  lightning(at, color, { height = 8, width = 0.5, forks = 3 } = {}) {
    const strike = (from, to, steps, loose, wide) => {
      let last = from;
      for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        const spot = mix(from, to, k);
        const jag = Math.sin(Math.PI * Math.min(1, k * 1.05)) * loose;
        const next = i === steps ? to : offset(spot, wild(jag), wild(jag * 0.4), wild(jag));
        const axis = [next.x - last.x, next.y - last.y, next.z - last.z];
        const long = Math.hypot(...axis);
        const middle = mix(last, next, 0.5);
        for (const [tint, scale] of [[color, 1], [WHITE, 0.45]]) this.emit(middle, { sprite: 'bolt', axis, size: wide * scale, long: (long * 1.12) / (wide * scale), life: 0.3, color: tint, rise: 0.02 });
        if (loose > 0.5 && i > 2 && Math.random() < forks / steps) strike(next, offset(next, wild(1.8), -between(0.9, 2), wild(1.8)), 4, 0.25, wide * 0.5);
        last = next;
      }
    };
    strike(offset(at, wild(1.2), height, wild(1.2)), at, 11, 0.75, width);
    this.later(0.09, () => strike(offset(at, wild(1.2), height, wild(1.2)), at, 11, 0.6, width * 0.7));
    this.burst(at, color, { size: 2.2, life: 0.3 });
    this.shock(offset(at, 0, 0.02, 0), color, { size: 2.8 });
    this.sparks(at, color, 18, { power: 6.5 });
    this.smoke(at, 4, { alpha: 0.4 });
    this.flash?.(at, color, 2.2);
    this.shake?.(0.5);
  }

  twister(at, color, { span = 1.6, height = 4.2, reach = 1.5, drift = [0, 0], dense = 1 } = {}) {
    this.every(0, span, Math.round(46 * dense), (k, i) => {
      const level = (i % 9) / 8;
      this.emit(offset(at, drift[0] * k, 0.1 + level * height, drift[1] * k), { sprite: 'swirl', flat: true, v: [drift[0] / span + wild(0.3), 0.2, drift[1] / span + wild(0.3)], size: 0.7 + level ** 1.3 * reach * 2.3, life: 0.42, color, alpha: 0.75, glow: 0.35, turn: Math.random() * TAU, spin: 15 });
    });
    this.every(0, span, Math.round(190 * dense), (k) => {
      const level = Math.random();
      const base = offset(at, drift[0] * k, level * height, drift[1] * k);
      const orbit = { x: base.x, z: base.z, angle: Math.random() * TAU, reach: 0.16 + level ** 1.35 * reach, speed: between(8, 12) * (1.25 - level * 0.5), widen: 0.15 };
      const v = [drift[0] / span, between(0.4, 1.3), drift[1] / span];
      if (Math.random() < 0.5) this.emit(base, { sprite: 'smoke', orbit, v, life: between(0.45, 0.8), size: 0.4 + level * 0.95, grow: 1.35, color, alpha: 0.42, glow: 0.15, turn: Math.random() * TAU, spin: 4 });
      else this.emit(base, { sprite: 'streak', orbit, v, life: between(0.3, 0.55), size: 0.5 + level * 0.9, color: Math.random() < 0.3 ? WHITE : color, alpha: 0.75, glow: 0.55, axis: 'orbit' });
      if (Math.random() < 0.18) this.emit(base, { sprite: Math.random() < 0.6 ? 'leaf' : 'rock', orbit: { ...orbit, reach: orbit.reach + 0.3 }, v, life: 0.9, size: 0.15, color: pick(Math.random() < 0.6 ? LEAVES : ROCKS), glow: 0, turn: Math.random() * TAU, spin: 11 });
    });
    this.every(0, span, 16, (k) => this.smoke(offset(at, drift[0] * k, -0.1, drift[1] * k), 1, { color: DUST, size: 0.8, power: 1.8, lift: 0.3, alpha: 0.45 }));
  }

  missile(from, to, span, { arc = 0.5, sprite = 'flame', color, hot = WHITE, size = 0.5, sway = 0, tail = 2 }) {
    const steps = Math.max(6, Math.round(span * 60));
    let last = from;
    this.every(0, span, steps, (k) => {
      const at = mix(from, to, k);
      at.y += Math.sin(Math.PI * k) * arc;
      at.x += Math.sin(k * 11) * sway;
      at.z += Math.cos(k * 11) * sway;
      const axis = [at.x - last.x || 1e-3, at.y - last.y, at.z - last.z];
      this.emit(at, { size: size * 1.5, life: 0.09, color: hot });
      for (let i = 0; i < tail; i++) this.emit(offset(at, wild(size * 0.25), wild(size * 0.25), wild(size * 0.25)), { sprite, v: [wild(0.5), between(0, 0.8), wild(0.5)], life: between(0.22, 0.45), size: size * between(0.6, 1.1), grow: 0.3, long: 1.3, color: i ? color : hot, fade: color, turn: Math.random() * TAU, ...(sprite === 'streak' ? { axis } : {}) });
      last = at;
    });
  }

  slash(at, color, { size = 1.5, turn = 0, life = 0.26 } = {}) {
    this.emit(at, { sprite: 'slash', size, grow: 1.35, life, color, turn, spin: -3.2, rise: 0.05 });
    this.emit(at, { sprite: 'slash', size: size * 0.94, grow: 1.35, life: life * 0.8, color: WHITE, turn, spin: -3.2, rise: 0.05 });
  }
}

const ground = (at) => ({ x: at.x, y: at.floor === undefined ? at.y - 0.42 : at.floor + 0.06, z: at.z });

export const STYLES = {
  strike(fx, from, to, color) {
    fx.emit(from, { size: 1.1, life: 0.3, color, alpha: 0.7 });
    [0, 0.09].forEach((delay, i) => fx.later(0.24 + delay, () => {
      fx.slash(to, color, { size: 1.9, turn: i ? 2.4 : 0.5, life: 0.3 });
      fx.sparks(to, color, 12, { power: 5.5 });
    }));
    fx.later(0.28, () => {
      fx.burst(to, color, { size: 1.9, life: 0.3 });
      fx.shock(ground(to), color, { size: 2.4 });
      fx.smoke(ground(to), 4, { color: DUST, size: 0.6, lift: 0.4 });
      fx.shake?.(0.2);
    });
    return { impact: 0.28, rest: 0.45 };
  },
  claws(fx, from, to, color) {
    fx.circle(ground(from), color);
    fx.wind(ground(from), color, { span: 0.5 });
    [0, 1, 2].forEach((i) => fx.later(0.5 + i * 0.15, () => {
      for (const k of [-0.34, 0, 0.34]) fx.slash(offset(to, k * 0.5, k, k * 0.5), color, { size: 2.5, turn: [0.7, 2.5, -0.2][i], life: 0.34 });
      fx.fire(to, color, 14, { power: 4 });
      fx.sparks(to, 0xffc060, 12);
      fx.shake?.(0.35);
    }));
    fx.later(0.98, () => {
      fx.burst(to, color, { size: 3.4, life: 0.45 });
      fx.fire(to, color, 42, { power: 4.6, size: 0.8, life: 1 });
      fx.shock(ground(to), color, { size: 5 });
      fx.smoke(to, 9, { size: 1, lift: 1.8 });
      fx.emit(ground(to), { sprite: 'crack', flat: true, size: 2.4, life: 1.8, color: 0xff6a20, glow: 0.8, rise: 0.02 });
      fx.shake?.(0.8);
    });
    return { impact: 1, rest: 0.9 };
  },
  bolt(fx, from, to, color) {
    fx.fire(from, color, 8, { power: 0.8 });
    fx.missile(from, to, 0.42, { color, hot: 0xfff0b0, size: 0.62, tail: 3 });
    for (const sway of [0.28, -0.28]) fx.missile(from, to, 0.42, { color, hot: 0xffd070, size: 0.3, sway, tail: 1 });
    fx.later(0.42, () => {
      fx.burst(to, color, { size: 2 });
      fx.fire(to, color, 26, { power: 3.2, size: 0.62 });
      fx.sparks(to, 0xffc060, 14);
      fx.shock(ground(to), color, { size: 2.6 });
      fx.smoke(to, 5, { lift: 1.5 });
    });
    return { impact: 0.44, rest: 0.6 };
  },
  darts(fx, from, to, color) {
    for (let i = 0; i < 14; i++) {
      const start = offset(from, wild(0.9), between(0.3, 1.4), wild(0.9));
      fx.emit(start, { sprite: 'feather', life: 0.3 + i * 0.025, size: 0.34, color, glow: 0.2, turn: wild(3), spin: 7 });
      fx.later(0.24 + i * 0.03, () => {
        const end = offset(to, wild(0.35), wild(0.3), wild(0.35));
        const v = [(end.x - start.x) / 0.2, (end.y - start.y) / 0.2, (end.z - start.z) / 0.2];
        fx.emit(start, { sprite: 'feather', v, life: 0.21, size: 0.4, long: 1.6, color, glow: 0.25, axis: true });
        fx.emit(start, { sprite: 'streak', v, life: 0.21, size: 1.2, color: WHITE, alpha: 0.6, axis: true });
        fx.later(0.2, () => {
          fx.sparks(end, color, 4, { power: 3 });
          if (i % 3 === 0) fx.slash(end, color, { size: 0.9, turn: Math.random() * TAU });
        });
      });
    }
    fx.wind(ground(from), color, { count: 18, span: 0.4 });
    return { impact: 0.56, rest: 0.6 };
  },
  mirage(fx, from, to, color) {
    fx.circle(ground(from), color, { life: 0.9 });
    for (let i = 0; i < 5; i++) fx.later(i * 0.05, () => {
      const at = offset(from, Math.cos(i * 1.26) * 1, 0.1, Math.sin(i * 1.26) * 1);
      fx.emit(at, { sprite: 'swirl', size: 1, life: 0.55, color, spin: 7, alpha: 0.9 });
      fx.smoke(at, 2, { color, size: 0.6, alpha: 0.5 });
    });
    [0.36, 0.45, 0.54].forEach((delay, i) => fx.later(delay, () => {
      fx.slash(to, color, { size: 1.9, turn: i * 2.1 });
      fx.sparks(to, color, 9);
    }));
    fx.later(0.56, () => fx.burst(to, color, { size: 1.8 }));
    return { impact: 0.56, rest: 0.55 };
  },
  waves(fx, from, to, color) {
    for (let i = 0; i < 5; i++) fx.later(i * 0.09, () => {
      const at = mix(from, to, 0.1 + i * 0.22);
      fx.emit(at, { sprite: 'ring', size: 0.5 + i * 0.3, grow: 1.8, life: 0.42, color, alpha: 0.9, glow: 0.7 });
      fx.emit(ground(at), { sprite: 'ring', flat: true, size: 0.7 + i * 0.25, grow: 1.7, life: 0.5, color, alpha: 0.5 });
      fx.smoke(ground(at), 3, { color: DUST, size: 0.6, power: 1.6, lift: 0.4 });
    });
    fx.later(0.44, () => {
      fx.burst(to, color, { size: 1.9 });
      fx.sparks(to, color, 12);
      fx.shake?.(0.3);
    });
    return { impact: 0.46, rest: 0.55 };
  },
  tornado(fx, from, to, color) {
    fx.wind(ground(from), color, { count: 20, span: 0.35 });
    fx.later(0.12, () => fx.twister(ground(to), color, { span: 1.15, height: 3.8 }));
    fx.later(0.75, () => {
      for (let i = 0; i < 4; i++) fx.slash(offset(to, wild(0.3), wild(0.4), wild(0.3)), color, { size: 1.5, turn: i * 1.5 });
      fx.sparks(to, color, 12);
      fx.shake?.(0.3);
    });
    return { impact: 0.78, rest: 0.8 };
  },
  quake(fx, from, to, color) {
    const [start, end] = [ground(from), ground(to)];
    fx.shock(start, color, { size: 3.4 });
    fx.rubble(start, 10);
    fx.shake?.(0.5);
    for (let i = 1; i <= 7; i++) fx.later(i * 0.075, () => {
      const at = mix(start, end, i / 7);
      fx.emit(at, { sprite: 'crack', flat: true, size: 0.9 + i * 0.1, life: 1.7, color: 0xffa040, turn: i * 1.3, glow: 0.7, rise: 0.02 });
      for (const k of [-1, 0, 1]) fx.emit(offset(at, k * 0.3, 0.25, k * 0.2), { sprite: 'shard', v: [k * 0.3, 2.2, 0], life: 0.7, size: 0.5 + i * 0.05, grow: 1.1, long: 1.9, color: pick(ROCKS), glow: 0, turn: k * 0.35, gravity: -3.5, drag: 2, rise: 0.05 });
      fx.rubble(at, 5, { power: 3 });
      fx.smoke(at, 2, { color: DUST, size: 0.8, lift: 1.3 });
    });
    fx.later(0.58, () => {
      fx.burst(to, color, { size: 2.6 });
      fx.scar?.(end, 1.05);
      fx.rubble(end, 26, { power: 5, size: 0.36 });
      fx.smoke(end, 12, { color: DUST, size: 1.3, lift: 2, power: 2.2 });
      fx.shock(end, 0xffd890, { size: 5.5 });
      fx.shake?.(1);
    });
    return { impact: 0.6, rest: 0.95 };
  },
  nova(fx, from, to, color) {
    fx.circle(ground(from), color, { size: 2.5, life: 1.7 });
    fx.wind(ground(from), 0xffb060, { count: 50, span: 1.2, reach: 1.7, height: 3 });
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TAU;
      const at = offset(from, Math.cos(angle) * 1.35, 1.5 + Math.sin(angle * 2) * 0.25, Math.sin(angle) * 1.35);
      fx.every(i * 0.05, 0.8, 12, () => {
        fx.emit(at, { sprite: 'flame', v: [0, 0.9, 0], life: 0.34, size: 0.5, grow: 0.4, long: 1.5, color, fade: color, turn: wild(0.3) });
        fx.emit(at, { size: 0.55, life: 0.12, color: 0xfff0b0 });
      });
      fx.later(0.84 + i * 0.06, () => fx.missile(at, offset(to, wild(0.5), wild(0.4), wild(0.5)), 0.28, { color, hot: 0xffe090, size: 0.55, arc: 0.9 }));
      fx.later(1.12 + i * 0.06, () => {
        fx.fire(to, color, 9, { power: 3.6, size: 0.7 });
        fx.sparks(to, 0xffc060, 5);
        fx.shake?.(0.25);
      });
    }
    fx.later(1.66, () => {
      fx.burst(to, color, { size: 5, life: 0.55 });
      fx.fire(to, color, 70, { power: 6, size: 1.1, life: 1.2 });
      fx.smoke(to, 14, { size: 1.5, lift: 2.6, power: 2 });
      fx.shock(ground(to), 0xffb040, { size: 7 });
      fx.shock(ground(to), color, { size: 4.4, life: 0.8 });
      fx.sparks(to, 0xffd080, 40, { power: 9, life: 0.7 });
      fx.emit(ground(to), { sprite: 'crack', flat: true, size: 3.2, life: 2.4, color: 0xff6a20, rise: 0.02 });
      fx.shake?.(1.2);
    });
    return { impact: 1.66, rest: 1.1 };
  },
  rays(fx, from, to, color) {
    fx.circle(ground(from), color, { size: 2.3, life: 1.3 });
    const side = { x: -(to.z - from.z), z: to.x - from.x };
    const length = Math.hypot(side.x, side.z) || 1;
    for (let i = 0; i < 9; i++) {
      const angle = ((i - 4) / 4) * 1.3;
      const at = offset(from, (side.x / length) * Math.sin(angle) * 1.9, 0.4 + Math.cos(angle) * 1.6, (side.z / length) * Math.sin(angle) * 1.9);
      fx.every(i * 0.04, 0.55, 8, () => fx.emit(at, { sprite: 'star', size: 0.75, life: 0.18, color: WHITE, turn: wild(1) }));
      fx.every(i * 0.04, 0.55, 8, () => fx.emit(at, { size: 0.9, life: 0.22, color }));
      fx.later(0.62 + i * 0.02, () => {
        const axis = [to.x - at.x, to.y - at.y, to.z - at.z];
        const long = Math.hypot(...axis);
        for (const [tint, wide] of [[color, 0.42], [WHITE, 0.17]]) fx.emit(mix(at, to, 0.5), { sprite: 'bolt', axis, size: wide, long: long / wide, life: 0.42, color: tint, rise: 0.15 });
      });
    }
    fx.later(0.78, () => {
      fx.burst(to, color, { size: 3.6, life: 0.5 });
      fx.every(0, 0.5, 30, () => fx.emit(offset(to, wild(0.7), -0.4, wild(0.7)), { sprite: 'streak', v: [0, between(4, 8), 0], life: 0.5, size: 1.3, color: Math.random() < 0.4 ? WHITE : color, axis: true }));
      fx.shock(ground(to), color, { size: 5 });
      fx.sparks(to, color, 26, { power: 6, gravity: -1 });
      fx.shake?.(0.6);
    });
    return { impact: 0.8, rest: 1 };
  },
  aegis(fx, from, to, color) {
    fx.circle(ground(from), color, { size: 2.1, life: 1.5 });
    fx.every(0, 0.7, 26, (k) => {
      const angle = k * TAU * 3;
      fx.emit(offset(from, Math.cos(angle) * 1.1, k * 1.5 - 0.3, Math.sin(angle) * 1.1), { sprite: 'shard', life: 0.9, size: 0.34, color, glow: 0.8, spin: 1.5, turn: angle });
    });
    fx.later(0.4, () => {
      fx.emit(from, { sprite: 'ring', size: 1.6, grow: 1.1, life: 0.9, color });
      fx.emit(from, { size: 2.2, life: 0.8, color, alpha: 0.45 });
    });
    fx.later(0.6, () => {
      fx.every(0, 0.3, 24, () => fx.emit(offset(to, wild(0.6), 3, wild(0.6)), { sprite: 'streak', v: [0, -12, 0], life: 0.28, size: 1.6, color, axis: true }));
      fx.later(0.16, () => {
        fx.burst(to, color, { size: 2.8 });
        fx.shock(ground(to), color, { size: 4 });
        fx.sparks(to, color, 20);
        fx.shake?.(0.5);
      });
    });
    return { impact: 0.78, rest: 0.9 };
  },
  thunder(fx, from, to, color) {
    fx.circle(ground(from), color, { life: 1.1 });
    fx.every(0, 0.8, 22, () => fx.emit(offset(to, wild(2), 4.6 + wild(0.4), wild(2)), { sprite: 'smoke', size: 1.5, grow: 1.3, life: 0.95, color: 0x3a3848, alpha: 0.75, glow: 0, turn: Math.random() * TAU, spin: 0.6 }));
    fx.wind(ground(to), color, { span: 0.9, count: 30, reach: 1.6 });
    [0.5, 0.68, 0.86, 1].forEach((delay, i) => fx.later(delay, () => fx.lightning(i === 3 ? ground(to) : offset(ground(to), wild(1.1), 0, wild(1.1)), i === 3 ? 0xffffff : color, { height: 4.8, width: i === 3 ? 0.8 : 0.5 })));
    fx.later(1.02, () => fx.emit(ground(to), { sprite: 'crack', flat: true, size: 2.4, life: 1.9, color, rise: 0.02 }));
    return { impact: 1.02, rest: 0.9 };
  },
  moon(fx, from, to, color) {
    const above = offset(to, 0, 3.6, 0);
    fx.circle(ground(to), color, { size: 2.6, life: 1.7 });
    fx.every(0, 1.3, 26, () => fx.emit(above, { size: 2.1, life: 0.16, color: 0xfff6d8 }));
    fx.every(0, 1.3, 14, () => fx.emit(above, { sprite: 'ring', size: 1.7, grow: 1.5, life: 0.6, color, alpha: 0.4 }));
    fx.every(0.1, 1.1, 30, () => fx.emit(offset(to, wild(1.7), 3.4, wild(1.7)), { sprite: 'feather', v: [wild(0.4), -1.9, wild(0.4)], life: 1.2, size: 0.22, color, glow: 0.7, turn: Math.random() * TAU, spin: wild(4) }));
    fx.every(0.65, 0.55, 46, () => fx.emit(offset(to, wild(0.75), 3.2, wild(0.75)), { sprite: 'streak', v: [0, -13, 0], life: 0.28, size: 2, color: Math.random() < 0.4 ? WHITE : color, axis: true }));
    fx.later(0.96, () => {
      fx.burst(to, color, { size: 3.6, life: 0.55 });
      fx.shock(ground(to), color, { size: 5.5, life: 0.8 });
      fx.sparks(to, color, 26, { power: 5, gravity: 1 });
      fx.shake?.(0.6);
    });
    return { impact: 0.98, rest: 1 };
  },
  breath(fx, from, to, color) {
    fx.every(0, 1.1, 75, (k) => {
      const aim = offset(to, Math.sin(k * 9) * 1.3, 0, Math.cos(k * 7) * 1.3);
      const v = [(aim.x - from.x) / 0.42, (aim.y - from.y) / 0.42, (aim.z - from.z) / 0.42];
      fx.emit(from, { sprite: 'flame', v: [v[0] + wild(1), v[1] + wild(1), v[2] + wild(1)], life: 0.46, size: 0.5, grow: 3.4, color: 0xe8ffff, fade: color, turn: Math.random() * TAU, spin: wild(5) });
      fx.emit(from, { sprite: 'streak', v, life: 0.42, size: 2, color, axis: true, alpha: 0.8 });
      if (k > 0.3 && Math.random() < 0.5) {
        fx.fire(aim, color, 3, { power: 3, size: 0.9, hot: 0xe8ffff });
        fx.smoke(aim, 1, { size: 1.2, lift: 2 });
      }
    });
    fx.every(0.4, 0.8, 5, () => {
      fx.shock(ground(to), color, { size: 5 });
      fx.sparks(to, color, 10, { power: 7 });
      fx.shake?.(0.4);
    });
    fx.later(0.7, () => fx.scar?.(ground(to), 1.35));
    return { impact: 0.5, rest: 1 };
  },
  storm(fx, from, to, color) {
    fx.lightning(ground(to), color, { height: 12, width: 0.95, forks: 6 });
    fx.scar?.(ground(to), 1.1);
    for (let i = 1; i < 5; i++) fx.later(i * 0.17, () => fx.lightning(offset(ground(to), wild(5), 0, wild(2.4)), i % 2 ? WHITE : color, { height: 12, width: 0.6 }));
    return { impact: 0.08, rest: 1 };
  },
  twist(fx, from, to, color) {
    const start = ground(from);
    const end = ground(to);
    fx.twister(start, color, { span: 1.5, height: 7, reach: 2.5, drift: [end.x - start.x, end.z - start.z], dense: 1.8 });
    fx.later(1, () => {
      fx.scar?.(end, 1);
      fx.rubble(end, 14, { power: 5 });
      fx.shake?.(0.6);
    });
    return { impact: 1.05, rest: 0.8 };
  },
  slam(fx, from, to, color) {
    const spot = ground(from);
    fx.shake?.(1.4);
    fx.burst(spot, color, { size: 3.4 });
    for (const [size, delay] of [[6, 0], [10, 0.1], [15, 0.22]]) fx.later(delay, () => fx.shock(spot, 0xffdca0, { size, life: 0.75 }));
    fx.scar?.(spot, 2.1);
    fx.later(0.46, () => fx.scar?.(ground(to), 1.05));
    fx.rubble(spot, 44, { power: 6.5, size: 0.42, life: 1.3 });
    fx.smoke(spot, 20, { color: DUST, size: 1.7, power: 4.5, lift: 1.6 });
    for (let i = 1; i <= 8; i++) fx.later(i * 0.055, () => {
      const at = mix(spot, ground(to), i / 8);
      for (const k of [-1, 0, 1]) fx.emit(offset(at, k * 0.45, 0.4, k * 0.35), { sprite: 'shard', v: [k * 0.4, 3, 0], life: 0.85, size: 0.85, long: 2, color: pick(ROCKS), glow: 0, turn: k * 0.3, gravity: -4, drag: 2, rise: 0.05 });
      fx.rubble(at, 5, { power: 4 });
      fx.smoke(at, 2, { color: DUST, size: 1, lift: 1.6 });
    });
    return { impact: 0.46, rest: 1 };
  },
  roar(fx, from, to, color) {
    for (let i = 0; i < 7; i++) fx.later(i * 0.08, () => {
      fx.emit(mix(from, to, i * 0.15), { sprite: 'ring', size: 1 + i * 0.55, grow: 1.9, life: 0.55, color, alpha: 0.85 });
      fx.smoke(ground(mix(from, to, i * 0.15)), 4, { color: DUST, size: 1.1, power: 3, lift: 0.7 });
      fx.shake?.(0.5);
    });
    fx.wind(ground(from), 0xf0e0c0, { count: 70, reach: 4, height: 4, span: 1, speed: 5 });
    return { impact: 0.5, rest: 0.9 };
  },
  rockfall(fx, from, to, color) {
    for (let i = 0; i < 9; i++) {
      const end = i ? offset(ground(to), wild(4.5), 0, wild(2.4)) : ground(to);
      fx.emit(offset(end, 0, 0.04, 0), { flat: true, sprite: 'ring', size: 1.1, grow: 0.5, life: 0.6 + i * 0.07, color: 0xff5030, alpha: 0.7 });
      fx.later(0.12 + i * 0.07, () => {
        fx.emit(offset(end, 0, 9, 0), { sprite: 'rock', v: [0, -19, 0], life: 0.47, size: between(0.7, 1.2), color: pick(ROCKS), glow: 0, spin: wild(9), rise: 0.01 });
        fx.later(0.46, () => {
          fx.scar?.(end, i ? 0.7 : 1.05);
          fx.rubble(end, 10, { power: 4.4, size: 0.32 });
          fx.smoke(end, 5, { color: DUST, size: 1.1, power: 2, lift: 1.2 });
          fx.shock(end, 0xffd8a0, { size: 2.8 });
          fx.shake?.(0.4);
        });
      });
    }
    return { impact: 0.6, rest: 1.1 };
  },
};
