import { getSettings } from '../settings';

// Stone-on-wood sounds made with Web Audio. No audio files.

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let master: GainNode | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
  } catch {
    return null;
  }
  master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(ctx.destination);
  const len = Math.floor(ctx.sampleRate * 0.5);
  noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

// Browsers start audio only after a user gesture.
export function unlockAudio() {
  const a = audio();
  if (a && a.state === 'suspended') void a.resume();
}

function knock(a: AudioContext, at: number, weight: number) {
  const out = master!;
  const pitch = 1 + (Math.random() - 0.5) * 0.12;

  // The click of stone meeting wood.
  const src = a.createBufferSource();
  src.buffer = noise;
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1500 * pitch;
  bp.Q.value = 1.1;
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(0.55 * weight, at + 0.002);
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.05 + 0.03 * weight);
  src.connect(bp).connect(g).connect(out);
  src.start(at, Math.random() * 0.3, 0.12);

  // The hollow body of the table.
  const body = a.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210 * pitch, at);
  body.frequency.exponentialRampToValueAtTime(120 * pitch, at + 0.09);
  const bg = a.createGain();
  bg.gain.setValueAtTime(0, at);
  bg.gain.linearRampToValueAtTime(0.4 * weight, at + 0.004);
  bg.gain.exponentialRampToValueAtTime(0.001, at + 0.13 + 0.05 * weight);
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  body.connect(lp).connect(bg).connect(out);
  body.start(at);
  body.stop(at + 0.3);
}

export type SoundName = 'move' | 'capture' | 'check' | 'end' | 'select';

export function play(name: SoundName) {
  if (!getSettings().sound) return;
  const a = audio();
  if (!a || a.state !== 'running') return;
  const t = a.currentTime + 0.005;
  switch (name) {
    case 'select':
      knock(a, t, 0.25);
      break;
    case 'move':
      knock(a, t, 0.8);
      break;
    case 'capture':
      knock(a, t, 1.3);
      knock(a, t + 0.045, 0.6);
      break;
    case 'check':
      knock(a, t, 0.9);
      knock(a, t + 0.11, 0.9);
      break;
    case 'end': {
      // A low, slow tone.
      const o = a.createOscillator();
      o.type = 'sine';
      o.frequency.value = 98;
      const g = a.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      o.connect(g).connect(master!);
      o.start(t);
      o.stop(t + 1.7);
      knock(a, t, 1.1);
      break;
    }
  }
}
