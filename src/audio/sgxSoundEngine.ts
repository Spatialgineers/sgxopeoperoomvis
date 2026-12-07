// ============================================================================
// SGX PROCEDURAL WEB AUDIO SYNTHESIZER (Zero External Audio Dependencies)
// Synthesizes Ope Ope no Mi spatial acoustics: Room expansion sub-drop,
// Kikoku katana slash, Shambles teleport snap, Mes heart pulse, Gamma Knife
// ============================================================================

class SgxSoundEngine {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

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

  public playRoomActivate(isKroom = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sub-bass spherical expansion drop
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = isKroom ? 'sawtooth' : 'sine';
    subOsc.frequency.setValueAtTime(isKroom ? 140 : 110, now);
    subOsc.frequency.exponentialRampToValueAtTime(38, now + 0.65);

    subGain.gain.setValueAtTime(0.01, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.08);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.78);

    // 2. High spatial resonant ring (Ope Ope signature chime)
    const ringOsc = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ringOsc.type = 'triangle';
    ringOsc.frequency.setValueAtTime(isKroom ? 520 : 440, now);
    ringOsc.frequency.exponentialRampToValueAtTime(isKroom ? 1480 : 1180, now + 0.35);

    ringGain.gain.setValueAtTime(0.01, now);
    ringGain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    ringOsc.connect(ringGain);
    ringGain.connect(ctx.destination);
    ringOsc.start(now);
    ringOsc.stop(now + 0.58);
  }

  public playRoomCollapse(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.38);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playTargetLock(locked = true): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(locked ? 680 : 520, now);
    osc.frequency.setValueAtTime(locked ? 1040 : 360, now + 0.055);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playAmputate(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Katana metallic flash + filtered white noise slash
    const bufferSize = ctx.sampleRate * 0.25;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.07));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(750, now + 0.22);
    filter.Q.value = 3.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // High metallic ring
    const bladeOsc = ctx.createOscillator();
    const bladeGain = ctx.createGain();
    bladeOsc.type = 'sine';
    bladeOsc.frequency.setValueAtTime(1920, now);
    bladeOsc.frequency.exponentialRampToValueAtTime(840, now + 0.28);

    bladeGain.gain.setValueAtTime(0.14, now);
    bladeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    bladeOsc.connect(bladeGain);
    bladeGain.connect(ctx.destination);
    bladeOsc.start(now);
    bladeOsc.stop(now + 0.32);
  }

  public playExoticSlash(combo = 1, isKroom = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitchBoost = 1 + Math.min(combo - 1, 10) * 0.065;

    // 1. Sharp Nodachi air-shearing swoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.055));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3400 * pitchBoost, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.2);
    filter.Q.value = 4.2;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.34, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Dimensional spatial cleave chime (anime sakuga ring)
    const steelOsc = ctx.createOscillator();
    const steelGain = ctx.createGain();
    steelOsc.type = isKroom ? 'sawtooth' : 'triangle';
    steelOsc.frequency.setValueAtTime((isKroom ? 1480 : 1850) * pitchBoost, now);
    steelOsc.frequency.exponentialRampToValueAtTime(640 * pitchBoost, now + 0.28);

    steelGain.gain.setValueAtTime(0.16, now);
    steelGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    steelOsc.connect(steelGain);
    steelGain.connect(ctx.destination);
    steelOsc.start(now);
    steelOsc.stop(now + 0.31);

    // 3. Sub-bass impact drop on cleave
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(isKroom ? 150 : 115, now);
    subOsc.frequency.exponentialRampToValueAtTime(36, now + 0.26);

    subGain.gain.setValueAtTime(0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.29);
  }

  public playShambles(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Instant spatial vacuum snap
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(1600, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.2);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playMes(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Dual heartbeat thump + crystalline extraction
    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 95 : 130, now + offset);
      osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.12);

      gain.gain.setValueAtTime(0.28, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });

    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(880, now + 0.15);
    chime.frequency.exponentialRampToValueAtTime(1320, now + 0.45);
    chimeGain.gain.setValueAtTime(0.12, now + 0.15);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    chime.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    chime.start(now + 0.15);
    chime.stop(now + 0.48);
  }

  public playTakt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.45);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public playGammaKnife(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // High-voltage energy surge + FM modulation
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const masterGain = ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(620, now);
    carrier.frequency.exponentialRampToValueAtTime(140, now + 0.55);

    mod.type = 'square';
    mod.frequency.setValueAtTime(55, now);
    modGain.gain.setValueAtTime(320, now);

    masterGain.gain.setValueAtTime(0.24, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(masterGain);
    masterGain.connect(ctx.destination);

    mod.start(now);
    carrier.start(now);
    mod.stop(now + 0.6);
    carrier.stop(now + 0.6);
  }

  public playScan(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.linearRampToValueAtTime(1480, now + 0.18);
    osc.frequency.linearRampToValueAtTime(740, now + 0.36);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playMissionComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);

      gain.gain.setValueAtTime(0.14, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.3);
    });
  }
}

export const sgxAudio = new SgxSoundEngine();
