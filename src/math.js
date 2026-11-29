export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const wave = (age, period) => (1 - Math.cos((2 * Math.PI * age) / period)) / 2;
