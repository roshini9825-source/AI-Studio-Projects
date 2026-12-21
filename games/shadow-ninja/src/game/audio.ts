import type { BiomeId } from './types';

// Hirajoshi and Yo Japanese pentatonic scales in Hz
const SCALES: Record<'calm' | 'mystic' | 'tense' | 'boss', number[]> = {
  // D Yo pentatonic: D, E, G, A, B
  calm: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
  // D Hirajoshi: D, E, F, A, Bb
  mystic: [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 698.46],
  // C In-sen: C, Db, F, G, Bb
  tense: [261.63, 277.18, 349.23, 392.0, 466.16, 523.25, 554.37, 698.46],
  // Low intense D In-sen
  boss: [146.83, 155.56, 196.0, 220.0, 261.63, 293.66, 311.13, 392.0, 440.0],
};

const MELODIES: Record<'calm' | 'mystic' | 'tense' | 'boss', number[]> = {
  calm: [0, -1, 2, 3, 5, -1, 4, 2, 3, -1, 1, 0, -1, 2, 1, -1],
  mystic: [0, 2, -1, 3, 4, -1, 3, 2, 0, -1, 5, 3, 2, 1, 0, -1],
  tense: [0, -1, 1, 3, 2, -1, 4, 3, 1, 0, -1, 5, 4, 3, 1, -1],
  boss: [0, 0, 3, 1, 4, 3, 5, 4, 0, 2, 3, 6, 5, 3, 1, 0],
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private windNode: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private mood: 'calm' | 'mystic' | 'tense' | 'boss' = 'calm';
  private isPlayingMusic = false;
  private isRainActive = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.2 : 0;
      this.musicGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.34 : 0;
      this.sfxGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.musicEnabled ? 0.14 : 0;
      this.ambientGain.connect(this.ctx.destination);

      this.createNoiseBuffer();
      this.startAmbience();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.musicEnabled && !this.isPlayingMusic) {
      this.startMusicLoop();
    }
  }

  public setSettings(music: boolean, sfx: boolean): void {
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    const now = this.ctx?.currentTime ?? 0;
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(music ? 0.2 : 0, now, 0.08);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(music ? 0.14 : 0, now, 0.08);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(sfx ? 0.34 : 0, now, 0.05);
    }
    if (music && this.ctx && !this.isPlayingMusic) {
      this.startMusicLoop();
    }
  }

  public setBiome(biome: BiomeId, bossActive = false): void {
    if (bossActive) {
      this.mood = 'boss';
    } else if (biome === 'bamboo_forest' || biome === 'japanese_village') {
      this.mood = 'calm';
    } else if (biome === 'underground_cave' || biome === 'ninja_temple') {
      this.mood = 'mystic';
    } else {
      this.mood = 'tense';
    }

    const rain = biome === 'dark_mountain' || biome === 'samurai_castle';
    this.isRainActive = rain;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(rain ? 0.38 : 0.0, this.ctx.currentTime, 0.4);
    }
    if (this.windFilter && this.ctx) {
      const freq = biome === 'dark_mountain' ? 520 : biome === 'underground_cave' ? 220 : 340;
      this.windFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.5);
    }

    if (this.isPlayingMusic) {
      this.restartMusicInterval();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    this.noiseBuffer = buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;

    // Soft atmospheric wind
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.6;
    const wGain = this.ctx.createGain();
    wGain.gain.value = 0.28;
    wind.connect(filter);
    filter.connect(wGain);
    wGain.connect(this.ambientGain);
    wind.start();
    this.windNode = wind;
    this.windFilter = filter;

    // Rain layer (faded in for stormy levels)
    const rain = this.ctx.createBufferSource();
    rain.buffer = this.noiseBuffer;
    rain.loop = true;
    const rFilter = this.ctx.createBiquadFilter();
    rFilter.type = 'highpass';
    rFilter.frequency.value = 1600;
    const rGain = this.ctx.createGain();
    rGain.gain.value = this.isRainActive ? 0.38 : 0;
    rain.connect(rFilter);
    rFilter.connect(rGain);
    rGain.connect(this.ambientGain);
    rain.start();
    this.rainNode = rain;
    this.rainGain = rGain;
  }

  private getStepMs(): number {
    switch (this.mood) {
      case 'boss':
        return 210;
      case 'tense':
        return 300;
      case 'mystic':
        return 390;
      default:
        return 420;
    }
  }

  private startMusicLoop(): void {
    this.isPlayingMusic = true;
    this.restartMusicInterval();
  }

  private restartMusicInterval(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
    }
    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') return;
      this.playMusicStep();
    }, this.getStepMs());
  }

  private playMusicStep(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const scale = SCALES[this.mood];
    const pattern = MELODIES[this.mood];
    const idx = this.stepIndex % pattern.length;
    const noteIndex = pattern[idx];

    // Plucked koto tone
    if (noteIndex >= 0 && noteIndex < scale.length) {
      const freq = scale[noteIndex];
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq * 2, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.mood === 'boss' ? 1900 : 1400, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.55);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.mood === 'boss' ? 0.24 : 0.19, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.2;

      osc.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.76);
      osc2.stop(now + 0.76);
    }

    // Deep drone / shakuhachi pad every 8 steps
    if (idx === 0 || idx === 8) {
      const root = scale[0] * (this.mood === 'boss' ? 0.5 : 0.25);
      const pad = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      pad.type = 'sine';
      pad.frequency.setValueAtTime(root, now);
      pGain.gain.setValueAtTime(0.001, now);
      pGain.gain.linearRampToValueAtTime(0.18, now + 0.6);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
      pad.connect(pGain);
      pGain.connect(this.musicGain);
      pad.start(now);
      pad.stop(now + 2.9);
    }

    // Taiko drum pulse
    const taikoBeat =
      this.mood === 'boss'
        ? idx % 2 === 0
        : this.mood === 'tense'
        ? idx % 4 === 0
        : idx % 8 === 0;
    if (taikoBeat) {
      this.playTaiko(idx % 4 === 0 ? 92 : 118, idx % 8 === 0 ? 0.34 : 0.2);
    }

    this.stepIndex++;
  }

  private playTaiko(pitch: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.24);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  private playNoise(duration: number, freq: number, q: number, volume: number, type: BiquadFilterType = 'bandpass', freqEnd?: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    if (freqEnd) {
      filter.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playTone(
    freq: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playSword(combo: number): void {
    const base = combo === 3 ? 620 : combo === 2 ? 920 : 780;
    this.playNoise(0.14, base * 1.9, 1.4, combo === 3 ? 0.55 : 0.42, 'bandpass', base * 0.45);
    this.playTone(base, base * 0.35, 0.1, 'triangle', 0.16);
  }

  public playHit(crit = false): void {
    this.playNoise(0.11, crit ? 2200 : 1400, 1.1, crit ? 0.65 : 0.45, 'bandpass', 300);
    this.playTone(crit ? 220 : 160, 48, 0.14, 'sawtooth', crit ? 0.34 : 0.24);
    if (crit) {
      this.playTone(1180, 760, 0.16, 'triangle', 0.2);
    }
  }

  public playDeflect(): void {
    this.playTone(1760, 1320, 0.18, 'triangle', 0.3);
    this.playTone(2640, 2200, 0.14, 'sine', 0.2);
  }

  public playThrow(kunai = false): void {
    this.playNoise(0.09, kunai ? 2800 : 2100, 2.2, 0.34, 'bandpass', 900);
    this.playTone(kunai ? 1050 : 820, 420, 0.08, 'sine', 0.14);
  }

  public playSmoke(): void {
    this.playNoise(0.45, 720, 0.7, 0.52, 'lowpass', 180);
    this.playTone(180, 65, 0.22, 'sine', 0.2);
  }

  public playDash(): void {
    this.playNoise(0.16, 1500, 1.0, 0.46, 'bandpass', 380);
  }

  public playSpecial(): void {
    this.playNoise(0.42, 2400, 1.2, 0.65, 'bandpass', 260);
    this.playTone(220, 880, 0.22, 'sawtooth', 0.22);
    this.playTone(587.33, 293.66, 0.38, 'triangle', 0.26, 0.08);
    this.playTone(110, 42, 0.4, 'sine', 0.4);
  }

  public playJump(isDouble = false): void {
    this.playTone(isDouble ? 340 : 240, isDouble ? 680 : 480, 0.13, 'sine', 0.22);
    this.playNoise(0.08, isDouble ? 1600 : 1000, 1.6, 0.18, 'bandpass');
  }

  public playLand(): void {
    this.playTone(120, 52, 0.08, 'sine', 0.18);
    this.playNoise(0.06, 420, 1.0, 0.14, 'lowpass');
  }

  public playSlide(): void {
    this.playNoise(0.22, 680, 0.9, 0.28, 'bandpass', 240);
  }

  public playCoin(): void {
    this.playTone(880, 1318.5, 0.12, 'sine', 0.22);
    this.playTone(1318.5, 1760, 0.14, 'sine', 0.14, 0.045);
  }

  public playDiamond(): void {
    this.playTone(587.33, 587.33, 0.16, 'triangle', 0.22, 0);
    this.playTone(880, 880, 0.18, 'triangle', 0.22, 0.06);
    this.playTone(1174.66, 1174.66, 0.28, 'sine', 0.24, 0.12);
  }

  public playHeal(): void {
    this.playTone(440, 659.25, 0.18, 'sine', 0.2);
    this.playTone(659.25, 880, 0.24, 'sine', 0.18, 0.08);
  }

  public playSecret(): void {
    const notes = [293.66, 392, 440, 587.33, 783.99];
    notes.forEach((n, i) => this.playTone(n, n, 0.28, 'triangle', 0.22, i * 0.07));
  }

  public playCheckpoint(): void {
    this.playTone(392, 392, 0.9, 'sine', 0.28);
    this.playTone(587.33, 587.33, 0.7, 'triangle', 0.18, 0.08);
  }

  public playEnemyAttack(): void {
    this.playNoise(0.14, 900, 1.3, 0.28, 'bandpass', 300);
    this.playTone(260, 130, 0.12, 'sawtooth', 0.14);
  }

  public playEnemyDeath(isBoss = false): void {
    if (isBoss) {
      this.playNoise(0.7, 900, 0.8, 0.65, 'lowpass', 90);
      this.playTone(180, 38, 0.75, 'sawtooth', 0.36);
      this.playSecret();
    } else {
      this.playNoise(0.18, 820, 1.0, 0.3, 'bandpass', 200);
      this.playTone(210, 72, 0.2, 'triangle', 0.22);
    }
  }

  public playPlayerHurt(): void {
    this.playNoise(0.18, 1100, 0.9, 0.48, 'bandpass', 220);
    this.playTone(190, 68, 0.22, 'sawtooth', 0.3);
  }

  public playPlayerDeath(): void {
    this.playTone(293.66, 220, 0.26, 'triangle', 0.28, 0);
    this.playTone(220, 146.83, 0.32, 'triangle', 0.26, 0.18);
    this.playTone(146.83, 82, 0.55, 'sawtooth', 0.22, 0.38);
  }

  public playBossSlam(): void {
    this.playNoise(0.35, 520, 0.7, 0.58, 'lowpass', 80);
    this.playTone(115, 36, 0.42, 'sine', 0.48);
  }

  public playSplash(): void {
    this.playNoise(0.32, 1200, 0.8, 0.42, 'bandpass', 340);
  }

  public playLevelComplete(): void {
    const notes = [293.66, 392.0, 440.0, 587.33, 659.25, 880.0];
    notes.forEach((n, i) => this.playTone(n, n, 0.35, 'triangle', 0.24, i * 0.085));
  }

  public destroy(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    try {
      this.windNode?.stop();
      this.rainNode?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already-closed audio context.
    }
    this.ctx = null;
  }
}
