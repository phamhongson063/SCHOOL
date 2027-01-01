import * as THREE from 'three';
import { itemImage } from './itemArt.js';
import { goldNodes } from './goldArt.js';
import { wave } from './math.js';

const FAR = 40;
const OCCLUSION_EVERY = 0.25;
const TAIL = 9;
const MOOD_DROP = 0.3;
const MOOD_GAP = 4;
const BADGE_STEP = 34;
const NAME_GAP = 3;
const HEALTH_ROOM = { small: 9, large: 15 };
const POP_SPREAD = 26;
const HEALTH_LOW = [[0.3, 'low'], [0.6, 'mid']];
const BOB = { period: 1.6, height: 4 };
const BLINK = { period: 1, low: 0.55 };
const TRIP = '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14.5" fill="#fffaf0" stroke="#5f9e3a" stroke-width="2.2"/><text x="16" y="21.5" text-anchor="middle" font-size="16">📍</text></svg>';
const goldBadge = (emoji) =>
  `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14.5" fill="#fff6d8" stroke="#c9962f" stroke-width="2.2"/><text x="16" y="21.5" text-anchor="middle" font-size="16">${emoji}</text></svg>`;
const STUDY = goldBadge('📖');
const PEN = goldBadge('✍️');
const LANTERN = goldBadge('🏮');
const LOTO = goldBadge('🎯');

const BOWL = '<path d="M7 16H25Q24 23.5 16 24Q8 23.5 7 16Z" fill="#b8402e" stroke="#2b1c12" stroke-width="1.5" stroke-linejoin="round"/><path d="M13 24h6v1.6h-6z" fill="#7a2416"/>';
const MOODS = {
  hungry:
    '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14.5" fill="#fffaf0" stroke="#e0a21e" stroke-width="2.2"/><path d="M9.5 6.5 19 14.8M12.5 5.5 20.5 14" stroke="#8a5a2b" stroke-width="1.6" stroke-linecap="round"/><path d="M8.5 16Q10 11 16 11Q22 11 23.5 16Z" fill="#ffffff" stroke="#2b1c12" stroke-width="1.1"/>' +
    BOWL +
    '</svg>',
  exhausted:
    '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14.5" fill="#fff1ee" stroke="#b3261a" stroke-width="2.2"/><path d="M16 10.5a2.2 2.2 0 1 1 2.2-2.2 3.6 3.6 0 1 1-3.6-3.6" fill="none" stroke="#b3261a" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="16" cy="16.2" rx="8.4" ry="1.6" fill="#4a1a10"/>' +
    BOWL +
    '</svg>',
};

const NAME_COLORS = ['#ffe066', '#7ee8a8', '#7cc8ff', '#ff9ccf', '#ffb36b', '#c9a6ff', '#6fe3e0', '#c6f06b', '#ff8f8f', '#f4efe6'];

export function nameColor(id) {
  let hash = 0;
  for (const char of String(id)) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return NAME_COLORS[hash % NAME_COLORS.length];
}

const active = new Set();
const head = new THREE.Vector3();
const screen = new THREE.Vector3();
const low = new THREE.Vector3();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let layer = null;
let blocked = () => false;
let dims = null;
let still = false;

function speechLayer() {
  if (layer) return layer;
  layer = document.createElement('div');
  layer.className = 'speech-layer notranslate';
  layer.setAttribute('translate', 'no');
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  return layer;
}

function content(text) {
  return text.split(/\[\[(\w+)\]\]/).flatMap((part, i) => {
    if (i % 2 === 0) return part ? goldNodes(part) : [];
    const image = itemImage(part);
    if (!image) return [];
    const icon = document.createElement('img');
    icon.src = image.src;
    icon.alt = '';
    icon.draggable = false;
    return [icon];
  });
}

function inScene(object) {
  for (let node = object; node; node = node.parent) {
    if (!node.visible) return false;
    if (node.isScene) return true;
  }
  return false;
}

const placed = new WeakMap();

function setHidden(el, hidden) {
  if (el.hidden !== hidden) el.hidden = hidden;
}

function setOpacity(el, value) {
  const text = value >= 1 ? '' : value.toFixed(2);
  if (el.style.opacity !== text) el.style.opacity = text;
}

function moveTo(el, x, y, depth) {
  let at = placed.get(el);
  if (!at) placed.set(el, (at = { x: NaN, y: NaN, depth: NaN }));
  if (at.x !== x || at.y !== y) {
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    at.x = x;
    at.y = y;
  }
  if (at.depth !== depth) {
    el.style.zIndex = String(depth);
    at.depth = depth;
  }
}

export function setBubbleOcclusion(test) {
  blocked = test;
}

const onScreen = [];
const fartherFirst = (a, b) => b.distance - a.distance;

export function updateBubbles(camera, now) {
  dims ??= [...document.querySelectorAll('.study-dim')];
  still = reducedMotion.matches || dims.some((dim) => dim.classList.contains('on'));
  onScreen.length = 0;
  for (const bubble of active) if (bubble.prepare(camera, now)) onScreen.push(bubble);
  for (const bubble of onScreen) bubble.measure();
  onScreen.sort(fartherFirst);
  onScreen.forEach((bubble, rank) => bubble.place(now, rank + 1));
}

const SIX = 'M6.8 0.6C6 0.2 5.1 0 4.2 0 1.6 0 0 2.8 0 7.5 0 11.8 1.6 14 4 14 6.4 14 8 12.2 8 9.6 8 7.1 6.4 5.4 4.1 5.4 2.2 5.4 0.7 6.6 0.1 8.3';
export const DIGITS = [
  'M4 0C1.2 0 0 3 0 7s1.2 7 4 7 4-3 4-7-1.2-7-4-7Z',
  'M1.5 3.2 5 0V14',
  'M0.5 3.5C1 1 2.5 0 4 0c2.2 0 3.5 1.5 3.5 3.5 0 2-1.5 3.5-3.5 5.5L0.5 14H8',
  'M0.8 1.5C1.8 0.5 2.8 0 4 0c2 0 3.5 1.2 3.5 3.3S6 6.6 3.6 6.6C6.2 6.6 8 8 8 10.2 8 12.6 6.2 14 4 14 2.5 14 1.2 13.4 0.3 12.3',
  'M6 14V0L0 9.5H8',
  'M7.5 0H1.5L0.8 6.3C1.7 5.6 2.8 5.3 3.9 5.3 6.3 5.3 8 7 8 9.6 8 12.3 6.2 14 3.8 14 2.3 14 1 13.4 0.2 12.4',
  SIX,
  'M0 0H8L3 14',
  'M4 6.4C2 6.4 0.7 5.2 0.7 3.3 0.7 1.4 2.1 0 4 0s3.3 1.4 3.3 3.3c0 1.9-1.3 3.1-3.3 3.1Zm0 0C1.7 6.4 0 7.9 0 10.1 0 12.4 1.7 14 4 14s4-1.6 4-3.9c0-2.2-1.7-3.7-4-3.7Z',
  SIX,
];
const DIGIT_W = 8;
const DIGIT_H = 14;
const DIGIT_GAP = 3;

function digitPaths(number) {
  const digits = String(number).split('').map(Number);
  const scale = digits.length > 1 ? 0.78 : 1;
  const width = digits.length * DIGIT_W + (digits.length - 1) * DIGIT_GAP;
  const left = 16 - (width * scale) / 2;
  const top = 16 - (DIGIT_H * scale) / 2;
  return digits
    .map((digit, i) => {
      const flip = digit === 9 ? ` rotate(180 ${DIGIT_W / 2} ${DIGIT_H / 2})` : '';
      return `<path transform="translate(${left} ${top}) scale(${scale}) translate(${i * (DIGIT_W + DIGIT_GAP)} 0)${flip}" d="${DIGITS[digit]}"/>`;
    })
    .join('');
}

function seatBadge(turn) {
  return `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14.5" fill="#fff6d8" stroke="#c9962f" stroke-width="2.2"/><g fill="none" stroke="#6b4a12" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${digitPaths(turn)}</g></svg>`;
}

function makeBadge(html = '', kind = '') {
  const el = document.createElement('div');
  el.className = kind ? `mood ${kind}` : 'mood';
  el.innerHTML = html;
  return { el, on: false, since: 0, blink: kind === 'study' };
}

export function createBubble() {
  const anchor = new THREE.Object3D();
  const element = document.createElement('div');
  element.className = 'speech';
  const moodBadge = makeBadge();
  const turnBadge = makeBadge();
  const tripBadge = makeBadge(TRIP);
  const studyBadge = makeBadge(STUDY, 'study');
  const penBadge = makeBadge(PEN);
  const lanternBadge = makeBadge(LANTERN);
  const lotoBadge = makeBadge(LOTO);
  const badges = [moodBadge, turnBadge, tripBadge, studyBadge, penBadge, lanternBadge, lotoBadge];
  const anyBadge = () => badges.some((badge) => badge.on);
  const nameTag = document.createElement('div');
  nameTag.className = 'name-tag';
  let health = null;
  let healthKey = '';
  let name = '';
  let nameHeight = 0;
  let flagTag = null;
  let flagShown = true;
  const needed = () => shown || anyBadge() || !!name || !!health;
  let mood = null;
  let turn = null;
  let trip = false;
  let studying = false;
  let signing = false;
  let bubbleHeight = 0;
  let until = 0;
  let shown = false;
  let checkAt = 0;
  let hiddenBehind = false;
  let concealed = false;

  const spot = { x: 0, y: 0, lowX: 0, top: 0, named: false };

  const record = {
    distance: 0,
    prepare(camera, now) {
      if (!inScene(anchor)) {
        if (concealed) return false;
        setHidden(element, true);
        setHidden(nameTag, true);
        if (health) setHidden(health.el, true);
        for (const badge of badges) setHidden(badge.el, true);
        concealed = true;
        return false;
      }
      concealed = false;
      anchor.updateWorldMatrix(true, false);
      anchor.getWorldPosition(head);
      const distance = head.distanceTo(camera.position);
      let visible = distance < FAR;
      if (visible) {
        screen.copy(head).project(camera);
        visible = screen.z > -1 && screen.z < 1 && Math.abs(screen.x) < 1.2 && Math.abs(screen.y) < 1.2;
      }
      if (visible && now >= checkAt) {
        checkAt = now + OCCLUSION_EVERY;
        hiddenBehind = blocked(camera.position, head);
      }
      visible &&= !hiddenBehind;
      const named = visible && !!name;
      setHidden(element, !visible || !shown);
      setHidden(nameTag, !named);
      if (health) setHidden(health.el, !visible);
      for (const badge of badges) {
        const lit = visible && badge.on;
        if (lit && badge.el.hidden) badge.since = now;
        setHidden(badge.el, !lit);
      }
      if (!visible) return false;
      record.distance = distance;
      spot.named = named;
      spot.x = Math.round(((screen.x + 1) / 2) * window.innerWidth);
      spot.y = Math.round(((1 - screen.y) / 2) * window.innerHeight - TAIL);
      low.set(head.x, head.y - MOOD_DROP, head.z).project(camera);
      spot.lowX = Math.round(((low.x + 1) / 2) * window.innerWidth);
      spot.top = Math.round(((1 - low.y) / 2) * window.innerHeight);
      return true;
    },
    measure() {
      if (spot.named) nameHeight ||= nameTag.offsetHeight;
      if (shown) bubbleHeight ||= element.offsetHeight;
    },
    place(now, depth) {
      const { x, lowX, named } = spot;
      let top = spot.top;
      if (health) {
        moveTo(health.el, lowX, top, depth);
        top -= health.room;
      }
      if (named) {
        moveTo(nameTag, lowX, top, depth);
        top -= nameHeight + NAME_GAP;
      }
      let y = spot.y;
      if (named || health) y = Math.min(y, top - TAIL);
      if (shown) moveTo(element, x, y, depth);
      let litCount = 0;
      for (const badge of badges) if (badge.on) litCount++;
      if (!litCount) return;
      const badgeX = shown ? x : lowX;
      const badgeY = shown ? y - bubbleHeight - MOOD_GAP : top;
      let slot = 0;
      for (const badge of badges) {
        if (!badge.on) continue;
        const age = now - badge.since;
        const bob = still ? 0 : Math.round(wave(age, BOB.period) * BOB.height * 100) / 100;
        moveTo(badge.el, badgeX + (slot - (litCount - 1) / 2) * BADGE_STEP, badgeY - bob, depth);
        if (badge.blink) setOpacity(badge.el, still ? 1 : BLINK.low + (1 - BLINK.low) * wave(age, BLINK.period));
        slot++;
      }
    },
  };

  function hide() {
    shown = false;
    element.remove();
    if (!needed()) active.delete(record);
  }

  function toggle(badge, on) {
    badge.on = on;
    if (!on) {
      badge.el.remove();
      if (!needed()) active.delete(record);
      return;
    }
    badge.el.hidden = true;
    if (!badge.el.isConnected) speechLayer().append(badge.el);
    checkAt = 0;
    active.add(record);
  }

  function setMood(next) {
    if (next === mood) return;
    mood = next;
    if (mood) moodBadge.el.innerHTML = MOODS[mood];
    toggle(moodBadge, !!mood);
  }

  function setTurn(next) {
    if (next === turn) return;
    turn = next;
    if (turn !== null) turnBadge.el.innerHTML = seatBadge(turn);
    toggle(turnBadge, turn !== null);
  }

  function setName(next, color = null, flag = '') {
    name = next ?? '';
    nameTag.textContent = name;
    flagTag = name && flag ? Object.assign(document.createElement('span'), { className: 'name-flag', textContent: flag }) : null;
    if (flagTag && flagShown) nameTag.append(flagTag);
    nameTag.classList.toggle('person', !!flag);
    nameTag.style.color = color ?? '';
    nameHeight = 0;
    if (!name) {
      nameTag.remove();
      if (!needed()) active.delete(record);
      return;
    }
    nameTag.hidden = true;
    if (!nameTag.isConnected) speechLayer().append(nameTag);
    checkAt = 0;
    active.add(record);
  }

  function setFlag(on) {
    if (on === flagShown) return;
    flagShown = on;
    if (!flagTag) return;
    if (on) nameTag.append(flagTag);
    else flagTag.remove();
    nameHeight = 0;
  }

  function setHealth(next) {
    if (!next) {
      if (!health) return;
      health.el.remove();
      health = null;
      healthKey = '';
      if (!needed()) active.delete(record);
      return;
    }
    if (!health) {
      const el = document.createElement('div');
      el.className = next.large ? 'health-bar large' : 'health-bar';
      el.hidden = true;
      const track = document.createElement('span');
      track.className = 'health-track';
      const fill = document.createElement('span');
      fill.className = 'health-fill';
      const lag = document.createElement('span');
      lag.className = 'health-lag';
      track.append(lag, fill);
      el.append(track);
      health = { el, fill, lag, room: next.large ? HEALTH_ROOM.large : HEALTH_ROOM.small };
      speechLayer().append(el);
      checkAt = 0;
      active.add(record);
    }
    const share = Math.max(0, Math.min(1, next.hp / next.max));
    const key = share.toFixed(3);
    if (key === healthKey) return;
    healthKey = key;
    health.fill.style.transform = `scaleX(${share})`;
    health.lag.style.transform = `scaleX(${share})`;
    health.fill.className = `health-fill ${HEALTH_LOW.find(([most]) => share <= most)?.[1] ?? ''}`;
  }

  function popHealth(text, tone = '') {
    if (!health) return;
    const pop = document.createElement('span');
    pop.className = `health-pop ${tone}`;
    pop.textContent = text;
    if (tone !== 'skill') pop.style.setProperty('--slide', `${Math.round((Math.random() - 0.5) * 2 * POP_SPREAD)}px`);
    if (tone.startsWith('hit')) {
      health.el.classList.remove('struck');
      void health.el.offsetWidth;
      health.el.classList.add('struck');
    }
    pop.addEventListener('animationend', () => pop.remove());
    health.el.append(pop);
  }

  function setTrip(next) {
    if (next === trip) return;
    trip = next;
    toggle(tripBadge, trip);
  }

  function setStudy(next) {
    if (next === studying) return;
    studying = next;
    toggle(studyBadge, studying);
  }

  function setLantern(next) {
    if (next === lanternBadge.on) return;
    toggle(lanternBadge, next);
  }

  function setLoto(next) {
    if (next === lotoBadge.on) return;
    toggle(lotoBadge, next);
  }

  function setPen(next) {
    if (next === signing) return;
    signing = next;
    toggle(penBadge, signing);
  }

  return {
    sprite: anchor,
    get visible() {
      return shown;
    },
    show(text, duration, now, { plain = false } = {}) {
      element.className = plain ? 'speech plain' : 'speech';
      element.replaceChildren(...content(text));
      element.hidden = true;
      bubbleHeight = 0;
      if (!element.isConnected) speechLayer().append(element);
      shown = true;
      until = now + duration;
      checkAt = 0;
      hiddenBehind = false;
      active.add(record);
    },
    hide,
    setMood,
    setTurn,
    setTrip,
    setStudy,
    setPen,
    setLantern,
    setLoto,
    setName,
    setFlag,
    setHealth,
    popHealth,
    update(now) {
      if (shown && now > until) hide();
    },
  };
}
