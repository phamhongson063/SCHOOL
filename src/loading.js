const root = document.getElementById('loader');
const track = root?.querySelector('.loader-track');
const fill = root?.querySelector('.loader-fill');
const stage = root?.querySelector('.loader-stage');
const label = root?.querySelector('.loader-label');
const HOLD_FULL = 450;
const REMOVE_AFTER = 2600;

let progress = 0;
let entered = !root;
let gameStarted = false;
let timing = true;
const marks = [['Tải trang', 0]];

export const MODE_KEY = 'langsch.mode';
export const MODES = ['game', 'practice'];

export function relaunch(mode) {
  try {
    sessionStorage.setItem(MODE_KEY, mode);
  } catch {}
  location.reload();
}

export const hasEntered = () => entered;
export const hasGameStarted = () => gameStarted;

export function markLoad(name) {
  if (!timing || marks.at(-1)[0] === name) return;
  marks.push([name, performance.now()]);
}

export function startGame() {
  gameStarted = true;
  markLoad('Khởi tạo cảnh');
}

function reportLoad() {
  if (!timing) return;
  timing = false;
  const end = performance.now();
  const rows = marks.map(([name, at], i) => ({ bước: name, ms: Math.round((marks[i + 1]?.[1] ?? end) - at) }));
  console.info(`Loading ${Math.round(end)} ms`);
  console.table(rows);
}

const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

function shownProgress() {
  const matrix = getComputedStyle(fill).transform;
  if (!matrix || matrix === 'none' || !track.clientWidth) return progress;
  return 1 + new DOMMatrixReadOnly(matrix).m41 / track.clientWidth;
}

function setProgress(value) {
  if (root.classList.contains('booting')) {
    progress = Math.max(progress, shownProgress());
    root.style.setProperty('--p', progress);
    root.classList.remove('booting');
    void fill.offsetWidth;
  }
  progress = Math.min(1, Math.max(progress, value));
  root.style.setProperty('--p', progress);
  root.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}

function setLabel(text) {
  if (!text || label.textContent === text) return;
  label.textContent = text;
  stage.classList.remove('enter');
  void stage.offsetWidth;
  stage.classList.add('enter');
}

export function loadingStep(value, text) {
  markLoad(text ?? `${Math.round(value * 100)}%`);
  if (!root) return Promise.resolve();
  setProgress(value);
  setLabel(text);
  return nextPaint();
}

function leave() {
  entered = true;
  const remove = () => root.remove();
  root.addEventListener('transitionend', (event) => {
    if (event.target === root && event.propertyName === 'opacity') remove();
  });
  root.classList.add('done');
  setTimeout(remove, REMOVE_AFTER);
}

export function loadingDone() {
  if (!root) return;
  reportLoad();
  setProgress(1);
  setTimeout(leave, HOLD_FULL);
}
