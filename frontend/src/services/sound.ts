import type { WorldMode } from '../types/curriculum';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCorrect(world: WorldMode, streak: number): void {
    const boost = Math.min(streak * 25, 220);
    if (world === 'terminal') {
      this.tone(520 + boost, 0.08, 'square', 0.045, 0);
      this.tone(780 + boost, 0.12, 'triangle', 0.06, 0.07);
    } else if (world === 'sapper') {
      this.tone(440 + boost, 0.07, 'sawtooth', 0.04, 0);
      this.tone(880 + boost, 0.11, 'sine', 0.065, 0.06);
    } else if (world === 'treasure') {
      this.tone(660 + boost, 0.08, 'sine', 0.065, 0);
      this.tone(990 + boost, 0.14, 'triangle', 0.07, 0.06);
    } else if (world === 'tower') {
      this.tone(494 + boost, 0.08, 'triangle', 0.06, 0);
      this.tone(740 + boost, 0.14, 'sine', 0.07, 0.07);
    } else if (world === 'bureau') {
      this.tone(330 + boost * 0.5, 0.09, 'triangle', 0.07, 0);
      this.tone(495 + boost * 0.5, 0.14, 'sine', 0.07, 0.08);
    } else {
      this.tone(587 + boost, 0.1, 'sine', 0.06, 0);
      this.tone(880 + boost, 0.16, 'sine', 0.05, 0.07);
    }
  }

  public playWrong(world: WorldMode): void {
    if (world === 'sapper') {
      this.tone(170, 0.18, 'sawtooth', 0.07, 0);
      this.tone(130, 0.24, 'sawtooth', 0.07, 0.12);
    } else {
      this.tone(210, 0.14, 'triangle', 0.06, 0);
      this.tone(160, 0.18, 'sine', 0.06, 0.1);
    }
  }

  public playWireSnip(): void {
    this.tone(1100, 0.04, 'square', 0.04, 0);
    this.tone(720, 0.09, 'sine', 0.06, 0.04);
  }

  public playCoinPickup(combo = 1): void {
    const f = 760 + Math.min(combo * 55, 350);
    this.tone(f, 0.06, 'sine', 0.06, 0);
    this.tone(f * 1.33, 0.1, 'triangle', 0.06, 0.045);
  }

  public playTowerLand(perfect: boolean): void {
    if (perfect) {
      this.tone(523, 0.07, 'sine', 0.06, 0);
      this.tone(659, 0.07, 'sine', 0.06, 0.06);
      this.tone(784, 0.14, 'triangle', 0.07, 0.12);
    } else {
      this.tone(320, 0.08, 'triangle', 0.06, 0);
      this.tone(420, 0.09, 'sine', 0.05, 0.05);
    }
  }

  public playClick(): void {
    this.tone(640, 0.035, 'triangle', 0.035, 0);
  }

  public playBossStart(): void {
    this.tone(220, 0.12, 'sawtooth', 0.05, 0);
    this.tone(277, 0.12, 'sawtooth', 0.05, 0.11);
    this.tone(330, 0.2, 'triangle', 0.06, 0.22);
  }
}

export const soundEngine = new SoundEngine();
