import { hushMusic, onAudio } from './audio.js';

const Recorder = globalThis.MediaRecorder ?? null;
const MIC = { audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } };
const FRAME_SECONDS = 0.03;
const STEADY_FRAMES = 5;
const MIN_LEVEL = 0.01;
const VOICED_SHARE = 0.1;
const TRIM_PAD = 0.2;
const MAX_CLASHES = 2;
const MIC_REFUSED = new Set(['NotAllowedError', 'NotFoundError']);
const UNRELATED_FAILURES = new Set(['network', 'not-allowed', 'service-not-allowed', 'language-not-supported']);

let ctx = null;
let refused = false;
let clashes = 0;

onAudio((context) => (ctx = context));

export const canRecord = () => Boolean(ctx && Recorder && navigator.mediaDevices?.getUserMedia) && !refused && clashes < MAX_CLASHES;

function frameLevels(samples, size) {
  const levels = [];
  for (let start = 0; start < samples.length; start += size) {
    const frame = samples.subarray(start, start + size);
    let power = 0;
    for (const sample of frame) power += sample * sample;
    levels.push(Math.sqrt(power / frame.length));
  }
  return levels;
}

function voicedClip(buffer) {
  const size = Math.round(buffer.sampleRate * FRAME_SECONDS);
  const levels = frameLevels(buffer.getChannelData(0), size);
  const steady = [...levels].sort((a, b) => b - a)[STEADY_FRAMES - 1] ?? 0;
  if (steady < MIN_LEVEL) return null;
  const voiced = (level) => level >= steady * VOICED_SHARE;
  const start = (levels.findIndex(voiced) * size) / buffer.sampleRate;
  const end = ((levels.findLastIndex(voiced) + 1) * size) / buffer.sampleRate;
  const from = Math.max(0, start - TRIM_PAD);
  return { buffer, from, length: end + TRIM_PAD - from };
}

function stopRecorder(recorder) {
  if (recorder.state === 'inactive') return Promise.resolve();
  return new Promise((resolve) => {
    recorder.onstop = resolve;
    recorder.stop();
  });
}

function noteOutcome(heard, recorded, failure) {
  if (heard && recorded) clashes = 0;
  else if (heard !== recorded && !UNRELATED_FAILURES.has(failure)) clashes += 1;
}

export function createTake() {
  const chunks = [];
  let stream = null;
  let recorder = null;
  let opened = false;
  let closed = false;
  let hushing = false;
  let stopped = null;

  function hush(on) {
    if (hushing === on) return;
    hushing = on;
    hushMusic(on);
  }

  function release() {
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
  }

  function stop() {
    if (closed) return;
    closed = true;
    hush(false);
    if (recorder) stopped = stopRecorder(recorder).then(release, release);
  }

  async function readClip() {
    await stopped;
    const bytes = await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer();
    return voicedClip(await ctx.decodeAudioData(bytes));
  }

  return {
    stop,
    async open() {
      if (opened || closed || !canRecord()) return;
      opened = true;
      hush(true);
      try {
        stream = await navigator.mediaDevices.getUserMedia(MIC);
        if (closed) {
          release();
          return;
        }
        recorder = new Recorder(stream);
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.start();
      } catch (error) {
        if (MIC_REFUSED.has(error.name)) refused = true;
        recorder = null;
        hush(false);
        release();
      }
    },
    async finish({ heard, failure }) {
      stop();
      const starved = failure === 'audio-capture';
      if (opened && starved) clashes += 1;
      if (!recorder) return null;
      let clip = null;
      try {
        clip = await readClip();
      } catch {}
      if (!starved) noteOutcome(heard, Boolean(clip), failure);
      return clip;
    },
  };
}
