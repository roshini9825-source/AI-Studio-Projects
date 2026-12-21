class CandyAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.14,
    startOffset = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playInvalidTap() {
    this.playTone(170, 0.09, 'sine', 0.06, 0, 130);
  }

  playBurst(clusterSize: number) {
    const scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const idx = Math.min(scale.length - 1, Math.max(0, clusterSize - 2));
    const base = scale[idx];
    this.playTone(base, 0.14, 'triangle', 0.13, 0, base * 1.18);
    if (clusterSize >= 4) {
      this.playTone(base * 1.25, 0.16, 'sine', 0.09, 0.035, base * 1.45);
    }
    if (clusterSize >= 6) {
      this.playTone(base * 1.5, 0.22, 'triangle', 0.1, 0.07);
    }
  }

  playForgeBuster() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, 0.18, 'sine', 0.09, i * 0.045);
    });
  }

  playRocket() {
    this.playTone(620, 0.22, 'sawtooth', 0.06, 0, 180);
    this.playTone(900, 0.18, 'triangle', 0.09, 0.02, 260);
  }

  playBomb() {
    this.playTone(145, 0.28, 'sine', 0.22, 0, 42);
    this.playTone(210, 0.16, 'triangle', 0.12, 0.01, 58);
  }

  playStar() {
    const notes = [659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((n, i) => {
      this.playTone(n, 0.24, 'sine', 0.08, i * 0.04);
    });
  }

  playCrateCrack() {
    this.playTone(240, 0.08, 'square', 0.05, 0, 110);
  }

  playUnlock() {
    this.playTone(587.33, 0.09, 'triangle', 0.1, 0, 880);
    this.playTone(987.77, 0.12, 'sine', 0.08, 0.04);
  }

  playJamSpread() {
    this.playTone(190, 0.14, 'sine', 0.09, 0, 120);
    this.playTone(145, 0.12, 'triangle', 0.06, 0.05, 95);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.playTone(n, 0.34, 'triangle', 0.12, i * 0.075);
    });
  }

  playGameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.playTone(n, 0.26, 'sine', 0.1, i * 0.09);
    });
  }
}

export const candyAudio = new CandyAudio();
