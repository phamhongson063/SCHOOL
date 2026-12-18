import { closable } from './dialog.js';
import { musicEnabled, setMusicEnabled } from './audio.js';
import { darkEnabled, setDarkEnabled } from './darkSky.js';
import { gameKeys } from './saveKeys.js';
import { account, cloudEnabled, listBackups, signOut } from './cloud.js';
import { RELEASE, VERSION } from './version.js';
import { coins } from './format.js';

export function wipeGame() {
  try {
    for (const key of gameKeys()) localStorage.removeItem(key);
  } catch {}
}

const CODE_FILE = /\.(js|css|html)$/;

function codeFiles() {
  const urls = new Set([location.href.split('#')[0]]);
  for (const entry of performance.getEntriesByType('resource')) {
    const url = new URL(entry.name);
    if (url.origin === location.origin && CODE_FILE.test(url.pathname)) urls.add(entry.name);
  }
  return [...urls];
}

const WORKER_WAIT = 5000;

async function nextWorker() {
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => null);
  if (!registration) return;
  await registration.update().catch(() => {});
  const worker = registration.installing ?? registration.waiting;
  if (!worker) return;
  await new Promise((resolve) => {
    const settled = () => worker.state === 'activated' || worker.state === 'redundant';
    if (settled()) return resolve();
    worker.addEventListener('statechange', () => settled() && resolve());
    setTimeout(resolve, WORKER_WAIT);
  });
}

export async function refreshFiles() {
  await Promise.allSettled(codeFiles().map((url) => fetch(url, { cache: 'reload' }).then((response) => response.arrayBuffer())));
  await nextWorker();
}

const BACKUP_LABELS = {
  daily: 'Hằng ngày',
  reset: 'Trước khi chơi lại',
  tamper: 'Trước khi xoá dữ liệu lỗi',
  replaced: 'Trước khi tải từ máy khác',
  restore: 'Trước khi khôi phục',
};

const RESTORE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" /><path d="M3.5 3.5v5h5" /><path d="M12 7.5V12l3 2" /></svg>';

const pad = (n) => String(n).padStart(2, '0');

function whenText(at) {
  const date = new Date(at);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function createBackups(onRestore) {
  const list = document.getElementById('backupList');
  const empty = document.getElementById('backupEmpty');
  let busy = false;
  let painting = 0;

  function button(text, kind, onClick) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = kind;
    node.textContent = text;
    node.addEventListener('click', onClick);
    return node;
  }

  function restoreIcon(onClick) {
    const node = button('', 'backup-restore', onClick);
    node.title = 'Khôi phục';
    node.setAttribute('aria-label', 'Khôi phục');
    node.innerHTML = RESTORE_ICON;
    return node;
  }

  function row(entry) {
    const item = document.createElement('li');
    item.className = 'backup-row';
    const info = document.createElement('div');
    info.className = 'backup-info';
    const top = document.createElement('div');
    top.className = 'backup-top';
    const when = document.createElement('span');
    when.className = 'backup-when';
    when.textContent = whenText(entry.at);
    const stats = document.createElement('span');
    stats.className = 'backup-stats';
    stats.textContent = `${coins(entry.money ?? 0)} · 🎓 ${entry.certs ?? 0}`;
    top.append(when, stats);
    const meta = document.createElement('span');
    meta.className = 'backup-meta';
    meta.textContent = BACKUP_LABELS[entry.reason];
    info.append(top, meta);
    const actions = document.createElement('div');
    actions.className = 'backup-actions';
    const ask = () => actions.replaceChildren(button('Huỷ', 'sched-ghost', idle), button('Khôi phục', 'sched-primary', restore));
    const idle = () => actions.replaceChildren(restoreIcon(ask));
    function restore() {
      if (busy) return;
      busy = true;
      for (const node of list.querySelectorAll('button')) node.disabled = true;
      Promise.resolve(onRestore(entry.id)).catch(() => {});
    }
    idle();
    item.append(info, actions);
    return item;
  }

  return function paint() {
    if (busy) return;
    const ticket = ++painting;
    list.replaceChildren();
    empty.hidden = true;
    listBackups()
      .catch(() => [])
      .then((entries) => {
        if (ticket !== painting) return;
        list.replaceChildren(...entries.map(row));
        empty.hidden = entries.length > 0;
      });
  };
}

export function createSettings({ onRestoreBackup = () => {} } = {}) {
  const button = document.getElementById('settingsBtn');
  const dialog = document.getElementById('settingsDialog');
  const music = document.getElementById('musicBtn');
  const dark = document.getElementById('darkBtn');
  const accountGroup = document.getElementById('accountGroup');
  const accountInfo = document.getElementById('accountInfo');
  const accountName = accountInfo.querySelector('.account-name');
  const accountEmail = accountInfo.querySelector('.account-email');
  const signOutBtn = document.getElementById('signOutBtn');
  const refresh = document.getElementById('refreshBtn');
  const refreshLabel = refresh.querySelector('.refresh-label');
  document.getElementById('versionNote').textContent = `Phiên bản ${RELEASE} · ${VERSION}`;

  accountGroup.hidden = !cloudEnabled;
  const paintAccount = () => {
    const user = account();
    accountName.textContent = user?.name ?? '';
    accountEmail.textContent = user?.email ?? '';
  };
  signOutBtn.addEventListener('click', () => {
    signOutBtn.disabled = true;
    signOut()
      .catch(() => {})
      .finally(() => location.reload());
  });

  const paintMusic = () => music.setAttribute('aria-checked', String(musicEnabled()));
  paintMusic();
  music.addEventListener('click', () => {
    setMusicEnabled(!musicEnabled());
    paintMusic();
  });

  const paintDark = () => dark.setAttribute('aria-checked', String(darkEnabled()));
  paintDark();
  dark.addEventListener('click', () => {
    setDarkEnabled(!darkEnabled());
    paintDark();
  });

  const paintBackups = createBackups(onRestoreBackup);
  const tabs = [...dialog.querySelectorAll('[data-tab]')];
  const panels = [...dialog.querySelectorAll('[data-panel]')];
  document.getElementById('settingsTabs').hidden = !cloudEnabled;
  function showTab(tab) {
    for (const node of tabs) node.setAttribute('aria-selected', String(node.dataset.tab === tab));
    for (const panel of panels) panel.hidden = panel.dataset.panel !== tab;
    if (tab === 'restore') paintBackups();
  }
  for (const node of tabs) node.addEventListener('click', () => showTab(node.dataset.tab));

  button.addEventListener('click', () => {
    paintAccount();
    showTab('main');
    dialog.showModal();
  });
  button.addEventListener('pointerup', () => button.blur());
  refresh.addEventListener('click', () => {
    refresh.disabled = true;
    refreshLabel.textContent = 'Đang tải bản mới...';
    refreshFiles().finally(() => location.reload());
  });
  closable(dialog);
}
