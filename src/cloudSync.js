import { autoSyncEnabled, cloudConnected, setAutoSync, syncNow } from './cloud.js';
import { wait } from './wait.js';

const SPIN_MS = 800;

export function createCloudSync() {
  const toggle = document.getElementById('autoSyncBtn');
  const button = document.getElementById('cloudSyncBtn');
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

  document.getElementById('saveFailBtn').addEventListener('click', () => failed.close());

  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    const [ok] = await Promise.all([syncNow(), wait(SPIN_MS)]);
    button.disabled = false;
    button.removeAttribute('aria-busy');
    if (ok || !cloudConnected()) return;
    if (!failed.open) failed.showModal();
  });
  button.addEventListener('pointerup', () => button.blur());
}
