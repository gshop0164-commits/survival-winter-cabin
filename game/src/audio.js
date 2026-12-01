// Original sounds, synthesized live with WebAudio — no audio files, no network.
// Every effect is a few oscillators or a burst of filtered noise, kept quiet and short.

let ctx = null;
let master = null;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

/** Call from the first user gesture so the browser unlocks sound. */
export function unlockAudio() {
  ensureContext();
}

function tone(freqStart, freqEnd, duration, type, volume, delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function noiseBurst(duration, volume, filterFreq, delay = 0) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(t0);
}

/** Play one named effect. Unknown names are ignored. */
export function playSound(name) {
  if (!ensureContext()) return;
  switch (name) {
    case 'chop':
      noiseBurst(0.09, 0.9, 900);
      tone(140, 70, 0.1, 'triangle', 0.5);
      break;
    case 'chopDone':
      noiseBurst(0.16, 0.9, 700);
      tone(180, 60, 0.22, 'triangle', 0.6);
      tone(520, 780, 0.12, 'sine', 0.25, 0.08);
      break;
    case 'pickup':
      tone(620, 940, 0.12, 'sine', 0.4);
      break;
    case 'catch':
      tone(500, 900, 0.1, 'square', 0.2);
      tone(900, 1300, 0.12, 'sine', 0.3, 0.08);
      break;
    case 'eat':
      noiseBurst(0.07, 0.5, 1200);
      noiseBurst(0.07, 0.5, 1000, 0.12);
      break;
    case 'build':
      tone(220, 110, 0.16, 'triangle', 0.6);
      noiseBurst(0.1, 0.6, 600, 0.05);
      break;
    case 'fire':
      noiseBurst(0.3, 0.4, 2400);
      tone(300, 520, 0.2, 'sine', 0.2, 0.05);
      break;
    case 'howl':
      tone(620, 880, 0.7, 'sine', 0.28);
      tone(880, 420, 0.9, 'sine', 0.22, 0.6);
      break;
    case 'bite':
      noiseBurst(0.12, 1.0, 500);
      tone(220, 90, 0.18, 'sawtooth', 0.4);
      break;
    case 'trap':
      tone(900, 300, 0.08, 'square', 0.3);
      noiseBurst(0.08, 0.7, 1500, 0.05);
      break;
    case 'dawn':
      tone(392, 392, 0.18, 'sine', 0.3);
      tone(523, 523, 0.18, 'sine', 0.3, 0.16);
      tone(659, 659, 0.3, 'sine', 0.3, 0.32);
      break;
    case 'blizzard':
      noiseBurst(0.9, 0.35, 500);
      break;
    case 'gameover':
      tone(392, 392, 0.3, 'triangle', 0.4);
      tone(311, 311, 0.3, 'triangle', 0.4, 0.3);
      tone(233, 220, 0.7, 'triangle', 0.4, 0.6);
      break;
    case 'win':
      tone(523, 523, 0.2, 'sine', 0.35);
      tone(659, 659, 0.2, 'sine', 0.35, 0.18);
      tone(784, 784, 0.2, 'sine', 0.35, 0.36);
      tone(1047, 1047, 0.45, 'sine', 0.35, 0.54);
      break;
    default:
      break;
  }
}
