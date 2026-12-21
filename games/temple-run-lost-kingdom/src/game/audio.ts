import { GameSettings, KingdomId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: GameSettings = {
    masterVolume: 0.8,
    sfxVolume: 0.85,
    musicVolume: 0.6,
    graphicsQuality: 'high',
    touchControlsVisible: true,
    cameraShake: true,
    cinematicsEnabled: true,
  };
  private muted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentKingdom: KingdomId = KingdomId.JUNGLE;
  private chaseIntensity = 0; // 0..1
  private coinStreak = 0;
  private lastCoinTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    this.applyVolumes();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyVolumes();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const master = this.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.42, now, 0.08);
  }

  public setMusicContext(kingdom: KingdomId, chaseIntensity: number) {
    this.currentKingdom = kingdom;
    this.chaseIntensity = Math.max(0, Math.min(1, chaseIntensity));
  }

  public startMusic() {
    this.ensureContext();
    if (this.musicTimer !== null) return;
    this.musicStep = 0;
    const tickMusic = () => {
      this.playMusicBeat();
      const baseMs = 355 - this.chaseIntensity * 110;
      this.musicTimer = window.setTimeout(tickMusic, baseMs);
    };
    tickMusic();
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat() {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || this.muted || this.settings.musicVolume <= 0.01) return;
    const now = ctx.currentTime;

    const scales: Record<KingdomId, number[]> = {
      [KingdomId.JUNGLE]: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66], // D minor pentatonic
      [KingdomId.FORBIDDEN_TEMPLE]: [130.81, 146.83, 174.61, 196.0, 220.0, 261.63], // C mysterious Dorian
      [KingdomId.DESERT]: [146.83, 155.56, 185.0, 220.0, 233.08, 293.66], // Hijaz desert mode
      [KingdomId.LAVA]: [110.0, 116.54, 146.83, 164.81, 174.61, 220.0], // Phrygian heavy
      [KingdomId.SKY]: [196.0, 246.94, 293.66, 329.63, 392.0, 440.0], // Lydian bright
      [KingdomId.UNDERWATER]: [130.81, 155.56, 196.0, 233.08, 261.63, 311.13], // Deep aquatic
      [KingdomId.FROZEN]: [164.81, 196.0, 220.0, 246.94, 293.66, 329.63], // Crystalline Dorian
    };

    const scale = scales[this.currentKingdom] || scales[KingdomId.JUNGLE];
    const step = this.musicStep++;

    // Adventure percussion pulse
    const isTemple = this.currentKingdom === KingdomId.FORBIDDEN_TEMPLE;
    if (step % 2 === 0 || (this.chaseIntensity > 0.45 && step % 4 === 3)) {
      const drum = ctx.createOscillator();
      const gain = ctx.createGain();
      drum.type = 'sine';
      const pitch = step % 4 === 0 ? (isTemple ? 84 : 92) : isTemple ? 116 : 128;
      drum.frequency.setValueAtTime(pitch, now);
      drum.frequency.exponentialRampToValueAtTime(36, now + 0.16);
      gain.gain.setValueAtTime(0.26 + this.chaseIntensity * 0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      drum.connect(gain);
      gain.connect(this.musicGain);
      drum.start(now);
      drum.stop(now + 0.19);
    }

    // Subtle shaker for temple & desert groove
    if (
      (isTemple || this.currentKingdom === KingdomId.DESERT || this.chaseIntensity > 0.55) &&
      this.noiseBuffer
    ) {
      const sh = ctx.createBufferSource();
      sh.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 4200;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(step % 2 === 1 ? 0.045 : 0.025, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      sh.connect(hp);
      hp.connect(sg);
      sg.connect(this.musicGain);
      sh.start(now, Math.random() * 0.4, 0.05);
    }

    // Subtle stage-specific environmental ambience (wind, waterfall mist, sand, embers)
    if (this.noiseBuffer && step % 4 === 0) {
      const amb = ctx.createBufferSource();
      amb.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      if (isTemple || this.currentKingdom === KingdomId.UNDERWATER) {
        f.type = 'lowpass';
        f.frequency.value = isTemple ? 900 : 450;
      } else if (this.currentKingdom === KingdomId.DESERT || this.currentKingdom === KingdomId.FROZEN) {
        f.type = 'bandpass';
        f.frequency.value = this.currentKingdom === KingdomId.DESERT ? 650 : 1200;
        f.Q.value = 1.4;
      } else if (this.currentKingdom === KingdomId.LAVA) {
        f.type = 'lowpass';
        f.frequency.value = 280;
      } else {
        f.type = 'bandpass';
        f.frequency.value = 1400;
        f.Q.value = 2.0;
      }
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      amb.connect(f);
      f.connect(g);
      g.connect(this.musicGain);
      amb.start(now, Math.random() * 0.3, 1.05);
    }

    // Melodic motif
    if (step % 2 === 0 || step % 7 === 0) {
      const note = scale[(step * 3 + (step % 5)) % scale.length];
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type =
        this.currentKingdom === KingdomId.LAVA
          ? 'sawtooth'
          : this.currentKingdom === KingdomId.SKY || isTemple
          ? 'triangle'
          : 'sine';
      osc.frequency.setValueAtTime(
        note * (this.currentKingdom === KingdomId.SKY ? 1.5 : isTemple ? 1.25 : 1),
        now
      );
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750 + this.chaseIntensity * 900, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isTemple ? 0.12 : 0.14, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isTemple ? 0.42 : 0.34));
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.44);
    }
  }

  public playFootstep(surface: 'stone' | 'sand' | 'obsidian' | 'cloud' | 'water' | 'snow') {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (surface === 'water') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950 + Math.random() * 400, now);
      filter.Q.value = 1.8;
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (surface === 'sand' || surface === 'snow') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(surface === 'snow' ? 1800 : 1200, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    } else {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(surface === 'cloud' ? 500 : 750, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5, 0.12);
  }

  // Distinct slightly heavier human boot footsteps behind player, scaled by proximity
  public playPursuerFootstep(proximityIntensity: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    if (proximityIntensity < 0.08) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.18, 0.04 + proximityIntensity * 0.14);

    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(98, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.07);
    tg.gain.setValueAtTime(vol, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.09);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now, Math.random() * 0.4, 0.06);
  }

  public playJump(isDouble = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = isDouble ? 340 : 210;
    const endFreq = isDouble ? 680 : 440;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playLand() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0, 0.1);
  }

  public playSlide() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, 0, 0.32);
  }

  public playRoll() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0.1, 0.26);
  }

  public playTurn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playCoin() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    if (now - this.lastCoinTime < 0.7) {
      this.coinStreak = Math.min(10, this.coinStreak + 1);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = now;

    const baseFreq = 880 * Math.pow(1.05, this.coinStreak);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.setValueAtTime(baseFreq * 1.35, now + 0.045);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playGem() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = [784, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playPowerUp() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.35);
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.35);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playHit(shielded = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = shielded ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(shielded ? 480 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(shielded ? 160 : 38, now + 0.28);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = shielded ? 2200 : 600;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.25, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    src.start(now, 0, 0.25);
  }

  // Human-appropriate pursuer alert: crisp guard whistle / urgent chase call + sprint steps
  public playPursuerAlert() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    // Two-tone guard signal whistle
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.linearRampToValueAtTime(880, now + 0.08);
    osc.frequency.setValueAtTime(760, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.32);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);

    // Quick double thud mimicking accelerating human stride
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.14;
      const thud = ctx.createOscillator();
      const tg = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(115, t);
      thud.frequency.exponentialRampToValueAtTime(48, t + 0.08);
      tg.gain.setValueAtTime(0.16, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      thud.connect(tg);
      tg.connect(this.sfxGain);
      thud.start(t);
      thud.stop(t + 0.1);
    }
  }

  public playGuardianRoar() {
    // Redirected to human-appropriate pursuer alert so no monster roar remains
    this.playPursuerAlert();
  }

  public playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playFailureSound() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = [293.66, 261.63, 220.0, 174.61];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.13;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }
}

export const soundEngine = new SoundEngine();
