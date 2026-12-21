import { cloudEnabled, connect, signedIn, signIn, signOut } from './cloud.js';
import { RELEASE, VERSION } from './version.js';
import { migrateSaves } from './saveMigrate.js';
import { MODE_KEY, MODES, hasGameStarted, markLoad } from './loading.js';
import { createPopupThemes } from './popupTheme.js';

const worker = navigator.serviceWorker;
const hadWorker = Boolean(worker?.controller);
worker?.register('sw.js').catch(() => {});
worker?.addEventListener('controllerchange', () => {
  if (hadWorker && !hasGameStarted()) location.reload();
});
createPopupThemes();
markLoad('Đăng nhập');

const LOCK = 'langsch.game';
performance.setResourceTimingBufferSize?.(1000);
const loader = document.getElementById('loader');
const label = loader?.querySelector('.loader-label');
const idleLabel = label?.textContent;
const login = loader?.querySelector('.loader-login');
const versionNote = loader?.querySelector('.loader-version');
if (versionNote) versionNote.textContent = `Phiên bản ${RELEASE} · ${VERSION}`;
const waiting = new AbortController();
let releaseLock = () => {};

const holdWhileOpen = () => new Promise((resolve) => (releaseLock = resolve));

function askSignIn(message) {
  loader.classList.add('login');
  label.textContent = message ?? '';
  return new Promise((resolve) => {
    login.onclick = () => {
      login.disabled = true;
      signIn()
        .then(resolve, () => {})
        .finally(() => (login.disabled = false));
    };
  }).finally(() => {
    login.onclick = null;
    loader.classList.remove('login');
    label.textContent = idleLabel;
  });
}

async function enter() {
  if (!cloudEnabled || !loader) return;
  let message;
  for (;;) {
    try {
      if (await signedIn()) return await connect();
    } catch (error) {
      if (error?.code === 'too-large') message = 'Dữ liệu lưu vượt giới hạn';
      else if (error?.code !== 'permission-denied') message = 'Không kết nối được';
      else {
        await signOut().catch(() => {});
        message = 'Tài khoản không được phép';
      }
    }
    await askSignIn(message);
    message = undefined;
  }
}

function chooseMode() {
  let asked = null;
  try {
    asked = sessionStorage.getItem(MODE_KEY);
    sessionStorage.removeItem(MODE_KEY);
  } catch {}
  if (!loader || MODES.includes(asked)) return Promise.resolve(asked ?? 'game');
  markLoad('Chọn chế độ');
  loader.classList.add('choose');
  const buttons = [...loader.querySelectorAll('.loader-mode')];
  return new Promise((resolve) => {
    for (const button of buttons) button.onclick = () => resolve(button.dataset.mode);
  }).finally(() => {
    for (const button of buttons) button.onclick = null;
    loader.classList.remove('choose');
  });
}

function launch() {
  enter()
    .then(migrateSaves)
    .then(chooseMode)
    .then((mode) => {
      if (mode === 'practice') {
        markLoad('Tải chế độ luyện');
        return import('./practice.js');
      }
      import('./characterModels.js')
        .then((models) => models.loadCharacterModels())
        .catch(() => {});
      markLoad('Tải mã game');
      return import('./main.js');
    });
}

function startGame() {
  if (loader?.classList.contains('blocked')) {
    loader.classList.remove('blocked');
    label.textContent = idleLabel;
  }
  launch();
  return holdWhileOpen();
}

function showBlocked() {
  if (!loader) return;
  loader.classList.add('blocked');
  label.textContent = 'Game đang mở ở một tab khác';
}

addEventListener('pagehide', (event) => {
  if (!event.persisted) return;
  waiting.abort();
  releaseLock();
});

addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});

if (!navigator.locks) launch();
else {
  navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
    if (lock) return startGame();
    showBlocked();
    navigator.locks.request(LOCK, { signal: waiting.signal }, startGame).catch(() => {});
  });
}
