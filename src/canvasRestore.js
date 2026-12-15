const kept = new Set();
const entries = new WeakMap();
const NAP_AFTER = 20;

function fit(canvas, width, height) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

function redraw(entry) {
  const canvas = entry.texture.image;
  fit(canvas, entry.width, entry.height);
  const ctx = canvas.getContext('2d');
  if (!ctx || ctx.isContextLost?.()) return;
  if (ctx.reset) ctx.reset();
  else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  entry.paint(ctx);
  entry.texture.needsUpdate = true;
}

function shrink(entry) {
  fit(entry.texture.image, 1, 1);
}

export function keepCanvas(texture, paint, { release = false } = {}) {
  const canvas = texture.image;
  const entry = { texture, paint, width: canvas.width, height: canvas.height, asleep: false };
  kept.add(entry);
  entries.set(texture, entry);
  canvas.addEventListener?.('contextrestored', () => {
    if (!entry.asleep) redraw(entry);
  });
  texture.addEventListener('dispose', () => {
    if (!entry.asleep) kept.delete(entry);
  });
  if (release) texture.onUpdate = () => shrink(entry);
  return texture;
}

export function repaintCanvas(texture) {
  const entry = entries.get(texture);
  if (entry && !entry.asleep) redraw(entry);
}

function sleepCanvas(entry) {
  if (entry.asleep) return;
  entry.asleep = true;
  entry.texture.dispose();
  shrink(entry);
}

function wakeCanvas(entry) {
  if (!entry.asleep) return;
  entry.texture.dispose();
  entry.asleep = false;
  redraw(entry);
}

function releasedTexturesIn(group) {
  const found = new Set();
  group.traverse((object) => {
    for (const material of [object.material].flat()) {
      for (const value of Object.values(material ?? {})) {
        const entry = value?.isTexture && entries.get(value);
        if (entry && entry.texture.onUpdate) found.add(entry);
      }
    }
  });
  return [...found];
}

export function napWhenHidden(group) {
  const sleepers = releasedTexturesIn(group);
  let hiddenFor = 0;
  let awake = false;
  for (const entry of sleepers) sleepCanvas(entry);
  return (shown, dt) => {
    if (shown) {
      hiddenFor = 0;
      if (awake) return;
      awake = true;
      for (const entry of sleepers) wakeCanvas(entry);
      return;
    }
    if (!awake) return;
    hiddenFor += dt;
    if (hiddenFor < NAP_AFTER) return;
    awake = false;
    for (const entry of sleepers) sleepCanvas(entry);
  };
}

export function redrawCanvases() {
  for (const entry of kept) {
    if (!entry.asleep) redraw(entry);
  }
}
