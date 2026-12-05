const EXPAND = 780;
const COLLAPSE = 690;
const SPEED = 80;
const GLOW = 22;
const REDUCED_HOLD = 6000;
const FRAME_MS = 1000 / 30;
const WAKE_LEAD = 4;

function cubicBezier(x1, y1, x2, y2) {
  const curve = (a1, a2, t) => ((1 - 3 * a2 + 3 * a1) * t + (3 * a2 - 6 * a1)) * t * t + 3 * a1 * t;
  return (x) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (curve(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return curve(y1, y2, (lo + hi) / 2);
  };
}

const smooth = cubicBezier(0.45, 0, 0.55, 1);

export function createBroadcast() {
  const root = document.getElementById('broadcast');
  const frame = root.querySelector('.broadcast-frame');
  const track = root.querySelector('.broadcast-track');
  const text = root.querySelector('.broadcast-text');
  const topLayer = typeof root.showPopover === 'function';
  const queue = [];
  let current = null;
  let wakeTimer = 0;
  let frameRequest = 0;
  let shownClip = '';
  let shownOpacity = '';

  function raise() {
    if (!topLayer || !current) return;
    if (root.matches(':popover-open')) root.hidePopover();
    root.showPopover();
  }

  new MutationObserver(raise).observe(document.body, { subtree: true, attributeFilter: ['open'] });

  const clip = (edge) => `inset(-${GLOW}px ${edge}px -${GLOW}px ${edge}px round 999px)`;

  function setClip(edge) {
    const value = clip(edge);
    if (value === shownClip) return;
    shownClip = value;
    frame.style.clipPath = value;
  }

  function setOpacity(value) {
    if (value === shownOpacity) return;
    shownOpacity = value;
    text.style.opacity = value;
  }

  function paint(item, elapsed) {
    const { lane, span, shutEdge, pass, scroll } = item;
    let edge = -GLOW;
    if (elapsed < EXPAND) edge = shutEdge + (-GLOW - shutEdge) * smooth(elapsed / EXPAND);
    else if (elapsed > EXPAND + scroll) edge = -GLOW + (shutEdge + GLOW) * smooth(Math.min(1, (elapsed - EXPAND - scroll) / COLLAPSE));
    setClip(edge);
    const rolling = elapsed >= EXPAND && elapsed < EXPAND + scroll;
    setOpacity(rolling ? '1' : '0');
    if (rolling) text.style.transform = `translateX(${lane - (lane + span) * (((elapsed - EXPAND) % pass) / pass)}px)`;
  }

  function wake() {
    wakeTimer = setTimeout(() => {
      wakeTimer = 0;
      frameRequest = requestAnimationFrame(step);
    }, FRAME_MS - WAKE_LEAD);
  }

  function step(now) {
    frameRequest = 0;
    const item = current;
    if (!item?.start) return;
    const elapsed = now - item.start;
    if (elapsed >= item.total) {
      finish();
      return;
    }
    paint(item, elapsed);
    wake();
  }

  function stopTicker() {
    clearTimeout(wakeTimer);
    cancelAnimationFrame(frameRequest);
    wakeTimer = 0;
    frameRequest = 0;
  }

  function play(item) {
    const lane = track.clientWidth;
    const span = text.scrollWidth;
    const pass = ((lane + span) / SPEED) * 1000;
    const scroll = pass * item.loops;
    Object.assign(item, { lane, span, shutEdge: frame.offsetWidth / 2, pass, scroll, total: EXPAND + scroll + COLLAPSE, start: performance.now() });
    paint(item, 0);
    wake();
  }

  function begin(item) {
    text.textContent = item.message;
    root.hidden = false;
    current = item;
    raise();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setClip(-GLOW);
      setOpacity('1');
      text.style.transform = `translateX(${Math.max(0, (track.clientWidth - text.scrollWidth) / 2)}px)`;
      setTimeout(finish, REDUCED_HOLD);
      return;
    }
    play(item);
  }

  function finish() {
    stopTicker();
    current = null;
    setClip(frame.offsetWidth / 2);
    setOpacity('0');
    if (topLayer && root.matches(':popover-open')) root.hidePopover();
    root.hidden = true;
    if (queue.length) begin(queue.shift());
  }

  return {
    show(message, { loops = 2 } = {}) {
      const item = { message, loops };
      if (current) queue.push(item);
      else begin(item);
    },
  };
}
