import { autoSyncEnabled, cloudConnected, setAutoSync, syncNow } from './cloud.js';

export function createCloudSync() {
  const toggle = document.getElementById('autoSyncBtn');
  const button = document.getElementById('cloudSyncBtn');
  const done = document.getElementById('syncDoneDialog');
  const failed = document.getElementById('saveFailDialog');
  const connected = cloudConnected();
  toggle.hidden = !connected;
  if (!connected) return;

  const paint = () => {
    const auto = autoSyncEnabled();
    toggle.setAttribute('aria-checked', String(auto));
    button.hidden = auto;
  };
  paint();

  toggle.addEventListener('click', () => {
    setAutoSync(!autoSyncEnabled()).catch(() => {});
    paint();
  });

  document.getElementById('syncDoneBtn').addEventListener('click', () => done.close());
  document.getElementById('saveFailBtn').addEventListener('click', () => failed.close());

  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    const ok = await syncNow();
    button.disabled = false;
    if (!cloudConnected()) return;
    const dialog = ok ? done : failed;
    if (!dialog.open) dialog.showModal();
  });
  button.addEventListener('pointerup', () => button.blur());
}
