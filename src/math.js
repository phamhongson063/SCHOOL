export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const wave = (age, period) => (1 - Math.cos((2 * Math.PI * age) / period)) / 2;

export function smoothstep(from, to, value) {
  const k = clamp((value - from) / (to - from), 0, 1);
  return k * k * (3 - 2 * k);
}
