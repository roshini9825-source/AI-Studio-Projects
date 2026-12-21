import type { PieceStyle, PieceType } from '../types/chess';

const WEIGHT_FACTOR: Record<PieceType, number> = {
  p: 0.72,
  n: 0.92,
  b: 0.94,
  r: 1.04,
  q: 1.15,
  k: 1.24,
};

class ChessAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playWoodTap(ctx: AudioContext, time: number, pitchHz: number, gainPeak: number, dur = 0.09): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz * 1.45, time);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.52, time + dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainPeak, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + dur + 0.01);

    // Brief filtered click transient
    const bufLen = Math.floor(ctx.sampleRate * 0.018);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(pitchHz * 4.2, time);
    filter.Q.setValueAtTime(2.2, time);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainPeak * 0.65, time);
    nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(time);
  }

  private playCoinChink(ctx: AudioContext, time: number, baseHz: number, gainPeak: number, dur = 0.26): void {
    const partials = [1, 1.71, 2.58];
    partials.forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz * mult, time);
      osc.frequency.exponentialRampToValueAtTime(baseHz * mult * 0.992, time + dur);
      const amp = gainPeak / (idx + 1.15);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(amp, time + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur / (idx * 0.55 + 1));
      osc.connect(gain).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    });
  }

  playSelect(style: PieceStyle): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playWoodTap(ctx, now, 320, 0.06, 0.045);
    if (style === 'coins') {
      this.playCoinChink(ctx, now, 2850, 0.022, 0.12);
    }
  }

  playMove(piece: PieceType, style: PieceStyle): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const w = WEIGHT_FACTOR[piece];
    const base = 215 / w;
    this.playWoodTap(ctx, now, base, 0.16 * Math.min(1.15, w), 0.1);
    // Subtle weighted settle micro-tap
    this.playWoodTap(ctx, now + 0.048, base * 1.18, 0.045, 0.055);
    if (style === 'coins') {
      this.playCoinChink(ctx, now, 2300 / Math.sqrt(w), 0.048, 0.24);
      this.playCoinChink(ctx, now + 0.052, 2650 / Math.sqrt(w), 0.022, 0.14);
    }
  }

  playCapture(piece: PieceType, style: PieceStyle): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const w = WEIGHT_FACTOR[piece];
    this.playWoodTap(ctx, now, 175 / w, 0.24, 0.13);
    this.playWoodTap(ctx, now + 0.032, 310, 0.14, 0.07);
    this.playWoodTap(ctx, now + 0.28, 240, 0.065, 0.06);
    if (style === 'coins') {
      this.playCoinChink(ctx, now, 2050, 0.075, 0.34);
      this.playCoinChink(ctx, now + 0.04, 3120, 0.05, 0.26);
      this.playCoinChink(ctx, now + 0.29, 2480, 0.028, 0.18);
    }
  }

  playCastle(style: PieceStyle): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playWoodTap(ctx, now, 170, 0.16, 0.09);
    this.playWoodTap(ctx, now + 0.11, 205, 0.15, 0.09);
    if (style === 'coins') {
      this.playCoinChink(ctx, now, 2100, 0.042, 0.2);
      this.playCoinChink(ctx, now + 0.11, 2420, 0.042, 0.2);
    }
  }

  playCheck(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.07 / (i + 1), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68);
    });
  }

  playPromotion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playCoinToss(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playCoinChink(ctx, now, 3150, 0.08, 0.48);
    this.playCoinChink(ctx, now + 0.14, 3420, 0.035, 0.25);
    this.playWoodTap(ctx, now + 0.92, 230, 0.12, 0.08);
    this.playCoinChink(ctx, now + 0.92, 2750, 0.055, 0.28);
  }

  playGameOver(isVictory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = isVictory ? [293.66, 369.99, 440, 587.33] : [293.66, 349.23, 440, 523.25];
    chord.forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  }

  playMatchFound(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this.playCoinChink(ctx, now + i * 0.085, freq * 2, 0.045, 0.35);
    });
  }
}

export const chessAudio = new ChessAudioEngine();
