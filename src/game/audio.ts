type MusicTrack = 'none' | 'village' | 'battle';

class SynthAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicMuted = false;
  private lastCoinTime = 0;
  private coinPitchStep = 0;
  private noiseBuffer: AudioBuffer | null = null;

  // Looping chiptune music sequencer state
  private musicTrack: MusicTrack = 'none';
  private musicTimer: number | null = null;
  private musicStep = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopMusicLoop();
    } else if (!this.musicMuted && this.musicTrack !== 'none') {
      this.startMusicLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (muted) {
      this.stopMusicLoop();
    } else if (!this.muted && this.musicTrack !== 'none') {
      this.startMusicLoop();
    }
  }

  public setMusicTrack(track: MusicTrack): void {
    if (this.musicTrack === track) return;
    this.musicTrack = track;
    this.musicStep = 0;
    this.stopMusicLoop();
    if (track !== 'none' && !this.muted && !this.musicMuted) {
      this.startMusicLoop();
    }
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicLoop(): void {
    this.stopMusicLoop();
    if (this.musicTrack === 'none' || this.muted || this.musicMuted) return;

    const isVillage = this.musicTrack === 'village';
    const intervalMs = isVillage ? 275 : 210; // ~109 BPM village / ~142 BPM battle 8th-notes

    // Warm pastoral C-major / A-minor village harp melody
    const villageLead = [523, 0, 659, 784, 659, 0, 587, 523, 440, 0, 523, 659, 587, 0, 493, 0];
    const villageBass = [261, 0, 261, 0, 220, 0, 220, 0, 174, 0, 174, 0, 196, 0, 196, 0];

    // Adventurous D-minor battle / dungeon chiptune melody
    const battleLead = [587, 659, 698, 0, 587, 880, 784, 698, 659, 0, 587, 523, 587, 0, 440, 0];
    const battleBass = [146, 0, 146, 220, 174, 0, 174, 220, 130, 0, 130, 196, 146, 0, 110, 0];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || this.musicMuted || this.musicTrack === 'none') return;
      const ctx = this.ready();
      if (!ctx) return;

      const idx = this.musicStep % 16;
      const lead = isVillage ? villageLead[idx] : battleLead[idx];
      const bass = isVillage ? villageBass[idx] : battleBass[idx];

      if (lead > 0) {
        this.tone(lead, lead, isVillage ? 0.24 : 0.16, isVillage ? 'triangle' : 'square', isVillage ? 0.018 : 0.014);
      }
      if (bass > 0) {
        this.tone(bass, bass, isVillage ? 0.26 : 0.18, 'triangle', isVillage ? 0.02 : 0.022);
      }
      this.musicStep += 1;
    }, intervalMs);
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (!this.musicMuted && this.musicTrack !== 'none' && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private jitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private noise(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  public playSwing(kind: 'sword' | 'dagger' | 'bolt'): void {
    if (kind === 'sword') {
      this.noise(0.11, this.jitter(680), 0.08);
      this.tone(this.jitter(220), 95, 0.09, 'triangle', 0.05);
    } else if (kind === 'dagger') {
      this.noise(0.07, this.jitter(1450), 0.06);
      this.tone(this.jitter(520), 210, 0.06, 'sine', 0.04);
    } else {
      this.tone(this.jitter(640), 280, 0.12, 'triangle', 0.06);
    }
  }

  public playHit(crit = false): void {
    if (crit) {
      this.tone(this.jitter(320), 110, 0.11, 'square', 0.06);
      this.tone(this.jitter(880), 1320, 0.12, 'triangle', 0.07, 0.02);
      this.noise(0.1, 1600, 0.09);
    } else {
      this.tone(this.jitter(185), 75, 0.08, 'triangle', 0.065);
      this.noise(0.06, 900, 0.05);
    }
  }

  public playEnemyKo(isBoss = false): void {
    if (isBoss) {
      this.tone(240, 52, 0.5, 'sawtooth', 0.12);
      this.noise(0.45, 520, 0.14);
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => this.tone(n, n * 1.02, 0.28, 'triangle', 0.075, 0.12 + idx * 0.09));
    } else {
      this.tone(this.jitter(340), 110, 0.13, 'square', 0.045);
      this.noise(0.1, 700, 0.05);
    }
  }

  public playPlayerHurt(): void {
    this.tone(180, 68, 0.16, 'sawtooth', 0.085);
    this.noise(0.1, 450, 0.07);
  }

  public playSkill(slot: 0 | 1 | 2): void {
    if (slot === 0) {
      this.tone(360, 740, 0.18, 'triangle', 0.07);
      this.noise(0.16, 1100, 0.07);
    } else if (slot === 1) {
      this.tone(520, 220, 0.22, 'sine', 0.075);
      this.noise(0.18, 1600, 0.065, 0.02);
    } else {
      this.tone(190, 580, 0.12, 'sawtooth', 0.06);
      this.tone(620, 120, 0.32, 'triangle', 0.09, 0.07);
      this.noise(0.24, 650, 0.11, 0.06);
    }
  }

  public playTelegraph(): void {
    this.tone(520, 680, 0.09, 'sine', 0.032);
  }

  public playPickup(kind: 'gold' | 'ore' | 'potion' | 'gear'): void {
    if (kind === 'gold') {
      const now = performance.now();
      if (now - this.lastCoinTime < 650) {
        this.coinPitchStep = Math.min(5, this.coinPitchStep + 1);
      } else {
        this.coinPitchStep = 0;
      }
      this.lastCoinTime = now;
      const scale = [660, 740, 880, 988, 1108, 1320];
      const freq = scale[this.coinPitchStep];
      this.tone(freq, freq * 1.18, 0.11, 'sine', 0.055);
    } else if (kind === 'gear') {
      [587, 784, 1046].forEach((n, i) => this.tone(n, n * 1.03, 0.16, 'triangle', 0.068, i * 0.055));
    } else if (kind === 'ore') {
      this.tone(523, 784, 0.14, 'triangle', 0.06);
    } else {
      this.tone(440, 660, 0.12, 'sine', 0.06);
      this.tone(660, 880, 0.14, 'triangle', 0.05, 0.05);
    }
  }

  public playPortal(): void {
    [330, 440, 587, 880].forEach((n, i) => this.tone(n, n * 1.12, 0.22, 'sine', 0.058, i * 0.06));
  }

  public playHeal(): void {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, i) => this.tone(n, n, 0.16, 'sine', 0.055, i * 0.05));
  }

  public playUpgrade(): void {
    this.tone(523, 523, 0.09, 'triangle', 0.065);
    this.tone(659, 659, 0.1, 'triangle', 0.07, 0.07);
    this.tone(784, 1046, 0.22, 'triangle', 0.08, 0.14);
  }

  public playLevelUp(): void {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => this.tone(n, n * 1.01, 0.22, 'triangle', 0.075, i * 0.065));
  }

  public playUiClick(): void {
    this.tone(620, 480, 0.05, 'triangle', 0.035);
  }

  public playDefeat(): void {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, i) => this.tone(n, n * 0.96, 0.24, 'triangle', 0.07, i * 0.12));
  }
}

export const audio = new SynthAudio();
