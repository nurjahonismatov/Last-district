import type { WeaponDef } from '../../shared/types.ts';

export type ImpactSurface = 'metal' | 'sand' | 'concrete' | 'energy' | 'body';

class DistrictAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientStarted = false;
  public masterVolume = 0.7;
  public sfxVolume = 0.8;
  public musicVolume = 0.35;
  public muted = false;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
        this.masterGain.connect(this.ctx.destination);
        this.createNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambientStarted && this.ctx && this.masterGain) {
        this.startAmbientBed();
      }
    } catch {
      // Audio unavailable
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public applySettings(master: number, sfx: number, music: number, muted: boolean): void {
    this.masterVolume = master;
    this.sfxVolume = sfx;
    this.musicVolume = music;
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : master, this.ctx.currentTime, 0.05);
    }
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(music * 0.06, this.ctx.currentTime, 0.08);
    }
  }

  private startAmbientBed(): void {
    if (!this.ctx || !this.masterGain) return;
    this.ambientStarted = true;
    try {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      this.ambientGain = this.ctx.createGain();

      oscA.type = 'triangle';
      oscA.frequency.value = 52;
      oscB.type = 'sine';
      oscB.frequency.value = 78;

      filter.type = 'lowpass';
      filter.frequency.value = 180;

      this.ambientGain.gain.value = this.musicVolume * 0.032;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(this.ambientGain);
      this.ambientGain.connect(this.masterGain);
      oscA.start();
      oscB.start();
    } catch {
      // ignore
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    pan = 0,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(36, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, freqEnd), now + duration);
    gain.gain.setValueAtTime(Math.max(0.001, volume * this.sfxVolume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      panner.connect(this.masterGain);
    } else {
      gain.connect(this.masterGain);
    }
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number,
    q = 1.0,
    pan = 0,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(60, freqStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(50, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, volume * this.sfxVolume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner);
      panner.connect(this.masterGain);
    } else {
      gain.connect(this.masterGain);
    }
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playShoot(soundType: WeaponDef['soundType'], volScale = 1, pan = 0): void {
    this.unlock();
    const v = Math.max(0.05, Math.min(1, volScale));
    switch (soundType) {
      case 'heavy':
        this.playNoiseBurst(0.18, 'lowpass', 1400, 180, 0.24 * v, 0.8, pan);
        this.playTone(190, 48, 0.2, 'sawtooth', 0.2 * v, pan);
        this.playTone(115, 38, 0.22, 'triangle', 0.14 * v, pan);
        break;
      case 'rapid':
        this.playNoiseBurst(0.065, 'bandpass', 2400, 750, 0.14 * v, 1.1, pan);
        this.playTone(640, 210, 0.06, 'triangle', 0.11 * v, pan);
        break;
      case 'frost':
        this.playNoiseBurst(0.12, 'highpass', 2800, 1100, 0.09 * v, 1.5, pan);
        this.playTone(1180, 380, 0.14, 'sine', 0.13 * v, pan);
        break;
      case 'electric':
        this.playNoiseBurst(0.08, 'bandpass', 3200, 900, 0.12 * v, 1.8, pan);
        this.playTone(940, 195, 0.09, 'sawtooth', 0.11 * v, pan);
        break;
      case 'orb':
        this.playNoiseBurst(0.16, 'lowpass', 900, 260, 0.14 * v, 1.2, pan);
        this.playTone(340, 95, 0.24, 'sine', 0.2 * v, pan);
        break;
      case 'shadow':
        this.playNoiseBurst(0.09, 'bandpass', 1650, 520, 0.12 * v, 1.2, pan);
        this.playTone(460, 120, 0.09, 'triangle', 0.11 * v, pan);
        break;
      case 'plasma':
        this.playNoiseBurst(0.13, 'lowpass', 2000, 380, 0.16 * v, 0.9, pan);
        this.playTone(410, 88, 0.15, 'sawtooth', 0.14 * v, pan);
        break;
      default:
        this.playNoiseBurst(0.095, 'bandpass', 2100, 520, 0.15 * v, 0.9, pan);
        this.playTone(540, 145, 0.095, 'sawtooth', 0.12 * v, pan);
        break;
    }
  }

  public playFootstep(surface: ImpactSurface = 'concrete', sprinting = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const base = sprinting ? 0.085 : 0.048;
    const jitter = 0.88 + Math.random() * 0.24;
    if (surface === 'metal') {
      this.playNoiseBurst(0.055, 'bandpass', 1600 * jitter, 650, base * 0.9, 2.2);
      this.playTone(220 * jitter, 120, 0.045, 'triangle', base * 0.5);
    } else if (surface === 'sand') {
      this.playNoiseBurst(0.085, 'bandpass', 950 * jitter, 380, base * 0.85, 0.7);
    } else {
      this.playNoiseBurst(0.055, 'lowpass', 620 * jitter, 180, base, 0.9);
      this.playTone(95 * jitter, 52, 0.045, 'sine', base * 0.55);
    }
  }

  public playLand(intensity = 0.7, surface: ImpactSurface = 'concrete'): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const v = Math.max(0.25, Math.min(1.1, intensity));
    if (surface === 'metal') {
      this.playTone(185, 62, 0.14, 'triangle', 0.11 * v);
      this.playNoiseBurst(0.1, 'bandpass', 1300, 420, 0.09 * v, 1.8);
    } else {
      this.playTone(110, 42, 0.12, 'sine', 0.13 * v);
      this.playNoiseBurst(0.11, 'lowpass', 580, 140, 0.1 * v, 0.8);
    }
  }

  public playSurfaceImpact(surface: ImpactSurface, volScale = 1, pan = 0): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const v = Math.max(0.08, Math.min(1, volScale));
    if (surface === 'metal') {
      const f = 1900 + Math.random() * 900;
      this.playTone(f, f * 0.55, 0.07, 'sine', 0.065 * v, pan);
      this.playNoiseBurst(0.045, 'highpass', 2400, 1400, 0.05 * v, 1.8, pan);
    } else if (surface === 'sand') {
      this.playNoiseBurst(0.09, 'bandpass', 720, 260, 0.065 * v, 0.8, pan);
    } else if (surface === 'concrete') {
      this.playNoiseBurst(0.06, 'bandpass', 1450, 450, 0.055 * v, 1.1, pan);
    }
  }

  public playHit(elim = false): void {
    this.unlock();
    if (elim) {
      this.playTone(523, 784, 0.1, 'triangle', 0.2);
      setTimeout(() => this.playTone(784, 1046, 0.16, 'sine', 0.18), 55);
    } else {
      this.playTone(920, 1340, 0.045, 'triangle', 0.12);
    }
  }

  public playReload(): void {
    this.unlock();
    // Crisp 3-part mechanical reload: release -> seat -> rack
    this.playNoiseBurst(0.05, 'bandpass', 2200, 1200, 0.09, 2.0);
    this.playTone(290, 180, 0.08, 'triangle', 0.09);
    setTimeout(() => {
      this.playNoiseBurst(0.055, 'bandpass', 1800, 900, 0.1, 1.8);
      this.playTone(320, 520, 0.08, 'triangle', 0.1);
    }, 340);
    setTimeout(() => {
      this.playNoiseBurst(0.07, 'highpass', 2600, 1400, 0.08, 2.4);
      this.playTone(580, 820, 0.06, 'sine', 0.08);
    }, 680);
  }

  public playAbility(): void {
    this.unlock();
    this.playTone(320, 880, 0.22, 'sine', 0.18);
    this.playTone(210, 440, 0.25, 'triangle', 0.1);
  }

  public playJump(): void {
    this.unlock();
    this.playNoiseBurst(0.07, 'bandpass', 480, 220, 0.06, 1.0);
    this.playTone(135, 255, 0.09, 'sine', 0.085);
  }

  public playDamage(): void {
    this.unlock();
    this.playNoiseBurst(0.09, 'lowpass', 700, 180, 0.12, 0.9);
    this.playTone(165, 65, 0.13, 'sawtooth', 0.14);
  }

  public playUiClick(): void {
    this.unlock();
    this.playTone(540, 680, 0.04, 'sine', 0.07);
  }

  public playKnifeSlash(): void {
    this.unlock();
    this.playNoiseBurst(0.11, 'bandpass', 2800, 620, 0.12, 1.4);
    this.playTone(980, 190, 0.14, 'sawtooth', 0.11);
  }

  public playWeaponSwap(): void {
    this.unlock();
    this.playNoiseBurst(0.045, 'bandpass', 1600, 800, 0.07, 1.8);
    this.playTone(340, 560, 0.06, 'triangle', 0.09);
    setTimeout(() => this.playTone(620, 780, 0.05, 'sine', 0.06), 40);
  }

  public playScopeToggle(scoped: boolean): void {
    this.unlock();
    if (scoped) this.playTone(640, 920, 0.065, 'sine', 0.08);
    else this.playTone(760, 480, 0.06, 'sine', 0.065);
  }

  public playVictory(): void {
    this.unlock();
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.24, 'triangle', 0.18), idx * 110);
    });
  }

  public playDefeat(): void {
    this.unlock();
    [340, 280, 220].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 0.94, 0.26, 'sawtooth', 0.1), idx * 130);
    });
  }
}

export const soundFx = new DistrictAudio();
