import * as THREE from 'three';
import { LOW_POWER } from './quality.js';
import { outlineMaterial } from './toon.js';
import { cullCharacterOutlines } from './characterModels.js';

export const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio, LOW_POWER ? 2 : 1.5);
const BATTERY_PIXEL_RATIO = LOW_POWER ? MAX_PIXEL_RATIO : Math.min(MAX_PIXEL_RATIO, 1.25);
const MIN_PIXEL_RATIO = 1;
const SHADOW_REFRESH = 2;
const PACE = { window: 3000, slow: 0.8, smooth: 0.9, slowWindows: 2, smoothWindows: 3, worthIt: 1.08, giveUp: 300000 };
const OUTLINE_DISTANCE = 26;
const CHARACTER_OUTLINE_DISTANCE = OUTLINE_DISTANCE;

export function createRenderTuning({ renderer, scene, camera, sun, frameRate }) {
  let pixelRatio = MAX_PIXEL_RATIO;
  let ceiling = MAX_PIXEL_RATIO;
  const pace = { target: frameRate, frames: 0, since: 0, steady: 0, slow: 0 };
  let trial = null;
  let keepUntil = 0;
  let shadowKey = '';
  let shadowAt = 0;
  const outlines = [];
  const outlinePoint = new THREE.Vector3();
  let outlineCheck = 0;

  function adaptResolution(time, target) {
    if (target !== pace.target || !pace.since) {
      Object.assign(pace, { target, frames: 0, since: time });
      trial = null;
      return;
    }
    pace.frames += 1;
    const span = time - pace.since;
    if (span < PACE.window) return;
    const fps = (pace.frames * 1000) / span;
    Object.assign(pace, { frames: 0, since: time });
    setRatio(nextRatio(fps, target, time));
  }

  function nextRatio(fps, target, time) {
    if (trial) {
      const { ratio, fps: before } = trial;
      trial = null;
      if (fps < target * PACE.slow && fps < before * PACE.worthIt) {
        keepUntil = time + PACE.giveUp;
        return Math.min(ceiling, ratio);
      }
    }
    if (fps < target * PACE.slow) {
      pace.steady = 0;
      if (time < keepUntil || ++pace.slow < PACE.slowWindows || pixelRatio <= MIN_PIXEL_RATIO) return pixelRatio;
      pace.slow = 0;
      trial = { ratio: pixelRatio, fps };
      return Math.max(MIN_PIXEL_RATIO, pixelRatio - 0.25);
    }
    pace.slow = 0;
    if (fps < target * PACE.smooth || ++pace.steady < PACE.smoothWindows) return pixelRatio;
    pace.steady = 0;
    return Math.min(ceiling, pixelRatio + 0.25);
  }

  function setRatio(next) {
    if (next === pixelRatio) return;
    pixelRatio = next;
    renderer.setPixelRatio(pixelRatio);
  }

  function pauseResolution() {
    pace.since = 0;
  }

  function limitForBattery(unplugged) {
    ceiling = unplugged ? BATTERY_PIXEL_RATIO : MAX_PIXEL_RATIO;
    const next = LOW_POWER ? Math.min(pixelRatio, ceiling) : ceiling;
    setRatio(next);
  }

  function refreshShadows(t) {
    const p = sun.position;
    const key = `${p.x},${p.y},${p.z},${sun.intensity > 0},${sun.castShadow}`;
    if (key === shadowKey && t < shadowAt) return;
    shadowKey = key;
    shadowAt = t + SHADOW_REFRESH;
    renderer.shadowMap.needsUpdate = true;
  }

  function invalidateShadows() {
    shadowAt = 0;
  }

  function trackOutlines() {
    scene.traverse((object) => {
      if (object.isMesh && object.material === outlineMaterial()) outlines.push(object);
    });
  }

  function updateOutlines(t) {
    if (t < outlineCheck) return;
    outlineCheck = t + 0.5;
    for (const outline of outlines) {
      outline.getWorldPosition(outlinePoint);
      outline.visible = outlinePoint.distanceToSquared(camera.position) < OUTLINE_DISTANCE * OUTLINE_DISTANCE;
    }
    cullCharacterOutlines(camera, CHARACTER_OUTLINE_DISTANCE);
  }

  return { adaptResolution, pauseResolution, limitForBattery, refreshShadows, invalidateShadows, trackOutlines, updateOutlines };
}
