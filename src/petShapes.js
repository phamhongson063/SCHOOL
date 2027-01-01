const TAU = Math.PI * 2;

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const size = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};

const channels = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

export function mixStops(stops, k) {
  const at = Math.min(0.9999, Math.max(0, k)) * (stops.length - 1);
  const i = Math.floor(at);
  const from = channels(stops[i]);
  const to = channels(stops[Math.min(stops.length - 1, i + 1)]);
  return from.map((value, c) => value + (to[c] - value) * (at - i));
}

export class PartList {
  constructor() {
    this.parts = [];
  }

  grid(bone, glow, rings, wrap = true) {
    const part = { bone, glow, position: [], normal: [], color: [] };
    const push = ({ at, normal, tint }) => {
      part.position.push(...at);
      part.normal.push(...normal);
      part.color.push(...tint);
    };
    for (let i = 0; i < rings.length - 1; i++) {
      const count = rings[i].length;
      for (let k = 0; k < (wrap ? count : count - 1); k++) {
        const a = rings[i][k];
        const b = rings[i][(k + 1) % count];
        const c = rings[i + 1][(k + 1) % count];
        const d = rings[i + 1][k];
        for (const vertex of [a, b, c, a, c, d]) push(vertex);
      }
    }
    this.parts.push(part);
  }

  tuft(bone, { root, dir, bend = [0, 0, 0], face = [0, 1, 0], length, width, flat = 0.45, stops, glow = false, sides = 6, rings = 6, sink = 0.12, slim = 0.8 }) {
    const along = unit(dir);
    const start = add(root, along, -sink * length);
    const point = (t) => add(add(start, along, length * (1 + sink) * t), bend, length * t * t);
    const list = [];
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const tangent = unit(add(point(Math.min(1, t + 0.02)), point(Math.max(0, t - 0.02)), -1));
      const side = unit(cross(tangent, face));
      const out = unit(cross(side, tangent));
      const wide = width * (1 - t) ** slim * (0.62 + 1.25 * t);
      const tint = mixStops(stops, t);
      list.push(
        Array.from({ length: sides }, (_, k) => {
          const angle = (k / sides) * TAU;
          const x = Math.cos(angle);
          const y = Math.sin(angle);
          return { at: add(add(point(t), side, x * wide), out, y * wide * flat), normal: unit(add(add(scale(side, x * flat), out, y), tangent, 0.25 * t)), tint };
        }).reverse(),
      );
    }
    this.grid(bone, glow, list);
  }

  tube(bone, { points, width, stops, glow = false, segments = 20, sides = 7 }) {
    const at = (t) => {
      const f = Math.min(points.length - 1.0001, Math.max(0, t * (points.length - 1)));
      const i = Math.floor(f);
      const u = f - i;
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[Math.min(points.length - 1, Math.max(0, i + k))]);
      return b.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3));
    };
    let side = null;
    const list = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const tangent = unit(add(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01)), -1));
      const guide = side ?? (Math.abs(tangent[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
      side = unit(add(guide, tangent, -dot(guide, tangent)));
      const up = cross(tangent, side);
      const wide = width(t);
      const tint = mixStops(stops, t);
      const middle = at(t);
      list.push(
        Array.from({ length: sides }, (_, k) => {
          const angle = (k / sides) * TAU;
          const normal = add(scale(side, Math.cos(angle)), up, Math.sin(angle));
          return { at: add(middle, normal, wide), normal, tint };
        }),
      );
    }
    this.grid(bone, glow, list);
  }

  lens(bone, { at, normal, along = [0, 1, 0], size, stretch = 1, depth = 0.35, color, glow = true }) {
    const out = unit(normal);
    const side = unit(cross(along, out));
    const up = unit(cross(out, side));
    const tint = mixStops([color, color], 0);
    const list = [];
    for (let i = 0; i <= 4; i++) {
      const polar = (i / 4) * Math.PI * 0.5;
      list.push(
        Array.from({ length: 12 }, (_, k) => {
          const angle = (k / 12) * TAU;
          const flat = Math.cos(polar);
          const local = add(add(scale(side, Math.cos(angle) * flat), up, Math.sin(angle) * flat * stretch), out, Math.sin(polar) * depth);
          return { at: add(at, local, size), normal: unit(add(out, local, 0.4)), tint };
        }),
      );
    }
    this.grid(bone, glow, list);
  }

  rock(bone, { at, size, turn, stops, rand }) {
    const rows = 4;
    const sides = 7;
    const bumps = Array.from({ length: rows + 1 }, () => Array.from({ length: sides }, () => 0.78 + rand() * 0.34));
    const ring = (i) =>
      Array.from({ length: sides }, (_, k) => {
        const polar = (i / rows) * Math.PI;
        const angle = (k / sides) * TAU + turn;
        const reach = size * 0.62 * (i === 0 || i === rows ? 1 : bumps[i][k]);
        return [at[0] + Math.sin(polar) * Math.cos(angle) * reach, at[1] + Math.cos(polar) * reach * 0.82, at[2] + Math.sin(polar) * Math.sin(angle) * reach];
      });
    const part = { bone, glow: false, position: [], normal: [], color: [] };
    for (let i = 0; i < rows; i++) {
      const [upper, lower] = [ring(i), ring(i + 1)];
      for (let k = 0; k < sides; k++) {
        const next = (k + 1) % sides;
        for (const face of [[upper[k], upper[next], lower[next]], [upper[k], lower[next], lower[k]]]) {
          const middle = scale(add(add(face[0], face[1]), face[2]), 1 / 3);
          let normal = unit(cross(add(face[1], face[0], -1), add(face[2], face[0], -1)));
          const outward = dot(normal, add(middle, at, -1)) >= 0;
          if (!outward) normal = scale(normal, -1);
          const tint = mixStops(stops, 0.45 + normal[1] * 0.45);
          for (const corner of outward ? face : [face[0], face[2], face[1]]) {
            part.position.push(...corner);
            part.normal.push(...normal);
            part.color.push(...tint);
          }
        }
      }
    }
    this.parts.push(part);
  }

  ribbon(bone, { points, width, stops, glow = true, center, twist = 1, segments = 44 }) {
    const at = (t) => {
      const f = Math.min(points.length - 1.0001, Math.max(0, t * (points.length - 1)));
      const i = Math.floor(f);
      const u = f - i;
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[Math.min(points.length - 1, Math.max(0, i + k))]);
      return b.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3));
    };
    for (const face of [1, -1]) {
      const list = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const tangent = unit(add(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01)), -1));
        const out = unit(add(at(t), center, -1));
        const across = unit(cross(tangent, out));
        const roll = Math.sin(t * TAU * 2 + 0.6) * twist;
        const side = unit(add(scale(across, Math.cos(roll)), cross(across, tangent), Math.sin(roll)));
        const normal = scale(unit(cross(tangent, side)), face);
        const wide = width * Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.94 + 0.03))) * 2.2);
        const tint = mixStops(stops, Math.abs(t - 0.5) * 2);
        const pair = [-1, 1].map((k) => ({ at: add(at(t), side, k * wide), normal, tint }));
        list.push(face > 0 ? pair : pair.reverse());
      }
      this.grid(bone, glow, list, false);
    }
  }
}

export function rayOut(triangles, origin, dir) {
  let far = 0;
  let normal = dir;
  for (const [a, b, c] of triangles) {
    const edge1 = add(b, a, -1);
    const edge2 = add(c, a, -1);
    const p = cross(dir, edge2);
    const det = dot(edge1, p);
    if (Math.abs(det) < 1e-9) continue;
    const s = add(origin, a, -1);
    const u = dot(s, p) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(s, edge1);
    const v = dot(dir, q) / det;
    if (v < 0 || u + v > 1) continue;
    const t = dot(edge2, q) / det;
    if (t <= far) continue;
    far = t;
    normal = unit(cross(edge1, edge2));
  }
  return { at: add(origin, dir, far), normal: dot(normal, dir) < 0 ? scale(normal, -1) : normal, far };
}
