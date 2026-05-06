// Web Audio API generators — no external assets. AudioContext is created
// lazily on the first call to ensure we honour the browser autoplay rules
// (must be triggered from a user gesture). Both cues are extremely short
// and quiet by design: the spec is "felt, not heard."

let ctx = null;
let muted = true;

function getContext() {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

export function setAudioMuted(value) {
  muted = Boolean(value);
}

export function isAudioMuted() {
  return muted;
}

// A tiny pitched click — 70ms triangle at ~880Hz with a fast decay.
// Played once per node arrival. The pitch nudges up slightly with depth
// so the build sounds like an arpeggio rather than a metronome.
export function playTick(depth = 0) {
  if (muted) return;
  const c = getContext();
  if (!c) return;

  // Resume in case the browser auto-suspended an inactive context.
  if (c.state === "suspended") c.resume().catch(() => {});

  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();

  const baseFreq = 880;
  // Capped depth so deep trees don't shriek.
  const offset = Math.min(depth, 6) * 60;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(baseFreq + offset, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}

// Filtered white-noise burst with a downward sweep — reads as a soft
// completion whoosh. Played once when the build sequence finishes.
export function playWhoosh() {
  if (muted) return;
  const c = getContext();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});

  const now = c.currentTime;
  const duration = 0.45;

  // Generate ~0.5s of white noise.
  const sampleRate = c.sampleRate;
  const buf = c.createBuffer(1, sampleRate * duration, sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }

  const src = c.createBufferSource();
  src.buffer = buf;

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2400, now);
  filter.frequency.exponentialRampToValueAtTime(420, now + duration);

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.04, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start(now);
  src.stop(now + duration);
}
