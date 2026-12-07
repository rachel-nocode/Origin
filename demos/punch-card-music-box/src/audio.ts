import { rowToHz } from "./notes";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let dry: GainNode | null = null;
let wet: GainNode | null = null;
let unlocked = false;

function makeImpulse(audioCtx: AudioContext, duration = 1.8, decay = 2.8): AudioBuffer {
  const rate = audioCtx.sampleRate;
  const len = Math.floor(rate * duration);
  const buf = audioCtx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * 0.35;
    }
  }
  return buf;
}

export async function unlockAudio(): Promise<AudioContext> {
  if (ctx && unlocked) return ctx;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.85;

  reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx);

  dry = ctx.createGain();
  wet = ctx.createGain();
  dry.gain.value = 0.72;
  wet.gain.value = 0.28;

  dry.connect(master);
  wet.connect(master);
  master.connect(ctx.destination);
  reverb.connect(wet);

  unlocked = true;
  if (ctx.state === "suspended") await ctx.resume();
  return ctx;
}

export function playPluck(row: number, velocity = 1): void {
  if (!ctx || !dry || !reverb) return;
  const t0 = ctx.currentTime;
  const base = rowToHz(row);
  const partials = [
    { ratio: 1, gain: 1 },
    { ratio: 2.76, gain: 0.42 },
    { ratio: 5.4, gain: 0.18 },
    { ratio: 8.2, gain: 0.08 },
  ];

  for (const p of partials) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    const detune = (Math.random() - 0.5) * 14;
    osc.frequency.setValueAtTime(base * p.ratio * (1 + detune / 1200), t0);

    const g = ctx.createGain();
    const peak = 0.12 * p.gain * velocity;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);

    osc.connect(g);
    g.connect(dry);
    g.connect(reverb);
    osc.start(t0);
    osc.stop(t0 + 2.5);
  }
}

export function playPunchClick(): void {
  if (!ctx || !dry) return;
  const t0 = ctx.currentTime;
  const noise = ctx.createBufferSource();
  const len = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  noise.buffer = buf;

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800;
  bp.Q.value = 1.2;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.15, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.04);

  noise.connect(bp);
  bp.connect(g);
  g.connect(dry);
  noise.start(t0);
  noise.stop(t0 + 0.05);
}

export function playPatchRustle(): void {
  if (!ctx || !dry) return;
  const t0 = ctx.currentTime;
  const noise = ctx.createBufferSource();
  const len = Math.floor(ctx.sampleRate * 0.05);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * 0.4 * (1 - i / len);
  }
  noise.buffer = buf;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.06, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
  noise.connect(g);
  g.connect(dry);
  noise.start(t0);
  noise.stop(t0 + 0.07);
}