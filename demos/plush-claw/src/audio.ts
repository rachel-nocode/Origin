/** Web Audio — mechanical whirr, soft thumps, ticket printer chirps. No samples. */

export class MachineAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = true;
  unlocked = false;

  private whirrOsc: OscillatorNode | null = null;
  private whirrGain: GainNode | null = null;

  ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  unlock() {
    if (this.unlocked) return;
    const ctx = this.ensure();
    if (ctx.state === "suspended") void ctx.resume();
    this.unlocked = true;
    if (!this.muted && this.master) this.master.gain.setTargetAtTime(0.55, ctx.currentTime, 0.05);
  }

  setMuted(m: boolean) {
    this.muted = m;
    const ctx = this.ctx;
    if (ctx && this.master) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.08);
    }
  }

  private env(duration: number, peak: number, decay = 0.35): GainNode {
    const ctx = this.ensure();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration * decay);
    g.connect(this.master!);
    return g;
  }

  coinClink() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ensure();
    const g = this.env(0.35, 0.25);
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(2400, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.2);
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + 0.25);
  }

  clawWhirr(on: boolean) {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ensure();
    if (on) {
      if (this.whirrOsc) return;
      this.whirrGain = ctx.createGain();
      this.whirrGain.gain.value = 0.04;
      this.whirrGain.connect(this.master!);
      this.whirrOsc = ctx.createOscillator();
      this.whirrOsc.type = "sawtooth";
      this.whirrOsc.frequency.value = 62;
      const filt = ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.value = 180;
      this.whirrOsc.connect(filt);
      filt.connect(this.whirrGain);
      this.whirrOsc.start();
    } else {
      this.whirrOsc?.stop();
      this.whirrOsc = null;
      this.whirrGain = null;
    }
  }

  softThump(intensity = 1) {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ensure();
    const g = this.env(0.5, 0.18 * intensity);
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(110, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(48, ctx.currentTime + 0.18);
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + 0.35);
    // noise burst
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const ng = ctx.createGain();
    ng.gain.value = 0.06 * intensity;
    const lp = ctx.createBiquadFilter();
    lp.frequency.value = 400;
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.master!);
    src.start();
  }

  prongClick() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ensure();
    const g = this.env(0.15, 0.12);
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = 520;
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + 0.12);
  }

  ticketPrint() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ensure();
    for (let i = 0; i < 6; i++) {
      const t = ctx.currentTime + i * 0.09;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      g.connect(this.master!);
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = 1800 - i * 80;
      o.connect(g);
      o.start(t);
      o.stop(t + 0.1);
    }
  }

  winChime() {
    if (!this.unlocked || this.muted) return;
    const ctx = this.ensure();
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.12;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      g.connect(this.master!);
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(g);
      o.start(t);
      o.stop(t + 0.55);
    });
  }
}