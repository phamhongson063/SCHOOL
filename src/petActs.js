const SPANS = { lunge: 0.62, rush: 1.3, cast: 0.9, leap: 1.25, hurt: 0.6, dodge: 0.5, faint: 2.4 };
const TAU = Math.PI * 2;
const STILL = { dx: 0, dz: 0, lift: 0, hop: 0, sleep: 0, lean: 0, spin: 0, roll: 0 };
const ease = (k) => k * k * (3 - 2 * k);
const ramp = (k, from, to) => ease(Math.min(1, Math.max(0, (k - from) / (to - from))));

export const startAct = (kind, now, toward = { x: 0, z: 0 }, reach = 1) => ({ kind, from: now, until: now + SPANS[kind], toward, reach });

export function actAt(act, now) {
  if (!act || now >= act.until) return STILL;
  const k = (now - act.from) / (act.until - act.from);
  const arc = Math.sin(Math.PI * k);
  const { toward, reach } = act;
  const shove = (amount) => ({ dx: toward.x * amount, dz: toward.z * amount });
  if (act.kind === 'lunge') {
    const dash = k < 0.18 ? -0.18 * Math.sin((k / 0.18) * Math.PI * 0.5) : k < 0.5 ? -0.18 + 1.18 * ((k - 0.18) / 0.32) ** 2 : 1 - ((k - 0.5) / 0.5) ** 0.7;
    return { ...STILL, ...shove(dash * reach), lift: Math.sin(Math.PI * Math.min(1, k * 1.5)) * 0.32, lean: 0.3 };
  }
  if (act.kind === 'rush') {
    const near = ramp(k, 0.1, 0.34) * (1 - ramp(k, 0.82, 1)) - 0.2 * ramp(k, 0, 0.1) * (1 - ramp(k, 0.1, 0.2));
    const beat = Math.abs(Math.sin(k * 14)) * ramp(k, 0.3, 0.4) * (1 - ramp(k, 0.78, 0.9));
    const weave = Math.sin(k * 21) * 0.45 * near;
    return { ...STILL, dx: toward.x * near * reach + toward.z * weave, dz: toward.z * near * reach - toward.x * weave, lift: beat * 0.55, lean: 0.25 * near, spin: TAU * ramp(k, 0.55, 0.78), roll: Math.sin(k * 21) * 0.3 * near };
  }
  if (act.kind === 'leap') return { ...STILL, lift: arc ** 0.7 * 1.15, hop: arc, spin: TAU * ramp(k, 0.15, 0.7), lean: -0.2 * arc };
  if (act.kind === 'hurt') return { ...STILL, ...shove(-0.4 * reach * arc + Math.sin(k * 42) * 0.05 * (1 - k)), lift: arc * 0.28 * (reach - 1), lean: -0.3 - 0.25 * (reach - 1) * arc, roll: reach > 1.5 ? TAU * ramp(k, 0.05, 0.75) : 0 };
  if (act.kind === 'dodge') {
    const side = arc * 0.9 * reach;
    return { ...STILL, dx: toward.z * side, dz: -toward.x * side, lift: arc * 0.42, roll: -0.5 * arc };
  }
  if (act.kind === 'faint') return { ...STILL, sleep: Math.min(1, k * 4) };
  return { ...STILL, lift: arc * 0.3, hop: arc, lean: -0.12 * arc };
}
