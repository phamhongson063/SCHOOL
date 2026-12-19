export const QUEUE_STEP = 1.3;
export const QUEUE_GAP = 0.6;
export const WAIT_STEP = 2.6;
export const JOIN_RADIUS = 2.5;

function lineLength(line) {
  let length = 0;
  for (let i = 0; i < line.length - 1; i++) length += Math.hypot(line[i + 1].x - line[i].x, line[i + 1].z - line[i].z);
  return length;
}

export class ServiceQueue {
  constructor(line, look, step = QUEUE_STEP, { serveIf = null, stayIf = null, turns = false, capped = false } = {}) {
    this.line = line;
    this.look = look;
    this.step = step;
    this.serveIf = serveIf;
    this.stayIf = stayIf;
    this.turns = turns;
    this.capacity = capped ? Math.max(1, Math.floor((lineLength(line) - QUEUE_GAP) / step) + 1) : Infinity;
    this.members = [];
    this.snap = null;
  }

  canServe(member) {
    return !this.serveIf || this.serveIf(member);
  }

  canStay(member) {
    return !this.stayIf || this.stayIf(member);
  }

  turnOf(member) {
    return this.turns ? this.members.indexOf(member) + 1 : 0;
  }

  hasRoom(member = null) {
    return this.members.includes(member) || this.members.length < this.capacity;
  }

  join(member) {
    if (!this.members.includes(member)) this.members.push(member);
    return this.members.indexOf(member);
  }

  leave(member) {
    const index = this.members.indexOf(member);
    if (index >= 0) this.members.splice(index, 1);
  }

  indexOf(member) {
    return this.members.indexOf(member);
  }

  tail() {
    return this.slot(this.members.length);
  }

  reached(position) {
    const tail = this.tail();
    return Math.hypot(tail.x - position.x, tail.z - position.z) <= JOIN_RADIUS;
  }

  distanceTo(point, span = Infinity) {
    let best = Infinity;
    let left = span;
    for (let i = 0; i < this.line.length - 1 && left > 0; i++) {
      const a = this.line[i];
      const b = this.line[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length2 = dx * dx + dz * dz;
      const length = Math.sqrt(length2);
      const end = length > 1e-6 ? Math.min(1, left / length) : 0;
      const t = length2 > 1e-9 ? Math.min(end, Math.max(0, ((point.x - a.x) * dx + (point.z - a.z) * dz) / length2)) : 0;
      best = Math.min(best, Math.hypot(point.x - (a.x + dx * t), point.z - (a.z + dz * t)));
      left -= length;
    }
    return best;
  }

  busyLength() {
    return QUEUE_GAP + (this.members.length + 1) * this.step;
  }

  slot(index) {
    const point = this.along(index);
    return this.snap ? this.snap(point) : point;
  }

  along(index) {
    let left = QUEUE_GAP + Math.max(0, index) * this.step;
    const line = this.line;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= length || i === line.length - 2) {
        const t = length > 1e-6 ? left / length : 0;
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      }
      left -= length;
    }
    return { x: line[0].x, z: line[0].z };
  }

  facingAt(index) {
    const from = this.slot(index);
    const to = index <= 0 ? this.look : this.slot(index - 1);
    return Math.atan2(to.x - from.x, to.z - from.z);
  }
}
