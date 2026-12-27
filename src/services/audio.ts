class AudioService {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    attack = 0.012
  ): void {
    const c = this.getCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + attack + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + attack + dur + 0.02);
  }

  /** Warm kalimba/harp pluck with subtle octave shimmer */
  private chime(freq: number, dur: number, vol: number, delay = 0): void {
    this.tone(freq, dur, 'sine', vol, delay, 0.008);
    this.tone(freq * 2, dur * 0.55, 'triangle', vol * 0.24, delay, 0.006);
  }

  select(): void {
    this.tone(240, 0.06, 'sine', 0.045, 0, 0.005);
  }

  slide(): void {
    this.tone(118, 0.13, 'triangle', 0.12, 0, 0.01);
    this.tone(72, 0.17, 'sine', 0.11, 0.025, 0.012);
    this.tone(176, 0.07, 'sine', 0.03, 0.09, 0.008);
  }

  iceSlide(): void {
    this.tone(540, 0.16, 'sine', 0.055, 0, 0.01);
    this.tone(810, 0.2, 'sine', 0.045, 0.045, 0.012);
    // Crisp crystalline stopper impact clink-thud once it hits the obstacle
    this.tone(170, 0.12, 'triangle', 0.13, 0.18, 0.006);
    this.chime(1174.66, 0.22, 0.06, 0.18);
  }

  firefly(): void {
    [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      this.chime(f, 0.34, 0.075, i * 0.055);
    });
  }

  /** Cozy little nom/bite + happy sparkle chime when Lumi eats a Starberry! */
  eatBerry(): void {
    this.tone(360, 0.06, 'triangle', 0.13, 0, 0.005);
    this.tone(520, 0.07, 'sine', 0.11, 0.055, 0.005);
    this.chime(880, 0.24, 0.085, 0.11);
    this.chime(1174.66, 0.3, 0.075, 0.17);
  }

  gateUnlock(): void {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this.chime(f, 0.42, 0.065, i * 0.05);
    });
  }

  gateLock(): void {
    this.tone(220, 0.18, 'triangle', 0.06, 0, 0.01);
    this.tone(164.81, 0.24, 'sine', 0.055, 0.07, 0.01);
  }

  burn(): void {
    this.tone(290, 0.09, 'sawtooth', 0.06, 0, 0.008);
    this.tone(175, 0.18, 'triangle', 0.09, 0.05, 0.01);
  }

  step(i: number): void {
    const scale = [392, 440, 493.88, 587.33, 659.25, 783.99, 880];
    this.chime(scale[i % scale.length], 0.22, 0.08);
  }

  win(): void {
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) =>
      this.chime(f, 0.48, 0.095, i * 0.08)
    );
  }
}

export const audioService = new AudioService();

