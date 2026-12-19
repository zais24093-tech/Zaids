import { SurfaceType, VehicleSpec, WeatherMode } from './types';

// Realistic Multi-Layer Procedural Web Audio API Synthesizer:
// - Rich layered engine acoustics per class (V8 rumble, Sport turbo whine, Diesel, Heavy V-12 Tank roar, Abrams gas turbine!)
// - Metallic tank track clank/rattle modulated by movement speed
// - Massive multi-stage tank cannon blast (sub-bass concussion + crack + breech recoil clank + rolling canyon echo!)
// - Explosion fireball boom + debris crackle + reload breech lock SFX
// - Surface tire noise (mud/gravel/snow/asphalt) & weather ambience
// - Azerbaijani Rast/Bayatı-Şiraz modal soundtrack (tar / balaban / nağara)
export class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoFeedback: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private trackRattleTimer = 0;
  private muted = false;
  private initialized = false;
  private musicTimer = 0;
  private musicStep = 0;

  private readonly mughamScale = [
    261.63, 293.66, 321.5, 349.23, 392.0, 440.0, 482.5, 523.25,
  ];
  private readonly tarPattern = [0, 2, 4, 3, 2, 0, 4, 5, 4, 2, 1, 0, 2, 3, 4, 7];

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.40;
      this.masterGain.connect(this.ctx.destination);

      // Tunnel / Valley Rolling Echo Bus
      this.echoDelay = this.ctx.createDelay(0.9);
      this.echoDelay.delayTime.value = 0.28;
      this.echoFeedback = this.ctx.createGain();
      this.echoFeedback.gain.value = 0.14;
      const echoWet = this.ctx.createGain();
      echoWet.gain.value = 0.36;
      const echoLP = this.ctx.createBiquadFilter();
      echoLP.type = 'lowpass';
      echoLP.frequency.value = 1600;
      this.echoDelay.connect(echoLP);
      echoLP.connect(this.echoFeedback);
      this.echoFeedback.connect(this.echoDelay);
      echoLP.connect(echoWet);
      echoWet.connect(this.masterGain);

      // Shared White Noise Buffer (for explosions, gunfire, rain, gravel, tracks)
      const bufferSize = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Multi-Layer Engine Synth (Primary Growl + Harmonic + Sub-Bass Cylinder Pulse + Turbo/Turbine Whine)
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.value = 1.8;
      this.engineFilter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.08;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc2.type = 'square';
      this.engineSubOsc.type = 'triangle';
      this.engineOsc1.frequency.value = 54;
      this.engineOsc2.frequency.value = 81;
      this.engineSubOsc.frequency.value = 27;

      const osc2Mix = this.ctx.createGain();
      osc2Mix.gain.value = 0.32;
      const subMix = this.ctx.createGain();
      subMix.gain.value = 0.65;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(osc2Mix);
      osc2Mix.connect(this.engineFilter);
      this.engineSubOsc.connect(subMix);
      subMix.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineGain.connect(this.echoDelay);

      // Turbocharger / Gas-Turbine High-Pitched Whine Layer
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 650;
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0.0;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.engineSubOsc.start();
      this.turboOsc.start();

      // Surface / Weather Filtered Noise
      this.noiseSource = this.ctx.createBufferSource();
      this.noiseSource.buffer = this.noiseBuffer;
      this.noiseSource.loop = true;
      this.noiseFilter = this.ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.Q.value = 0.9;
      this.noiseFilter.frequency.value = 600;
      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0.02;

      this.noiseSource.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      this.noiseSource.start();

      this.initialized = true;
    } catch {
      // Headless or blocked audio context safely ignored
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.40, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(
    dt: number,
    spec: VehicleSpec,
    rpm: number,
    speedKmh: number,
    throttle: number,
    surface: SurfaceType,
    weather: WeatherMode,
    inTunnel: boolean,
    isPlaying: boolean,
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.engineOsc1 ||
      !this.engineOsc2 ||
      !this.engineSubOsc ||
      !this.turboOsc ||
      !this.turboGain ||
      !this.engineGain ||
      !this.engineFilter ||
      !this.echoFeedback ||
      !this.noiseGain ||
      !this.noiseFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!isPlaying) {
      this.engineGain.gain.setTargetAtTime(0.012, now, 0.12);
      this.turboGain.gain.setTargetAtTime(0.0, now, 0.1);
      this.noiseGain.gain.setTargetAtTime(0.008, now, 0.12);
      return;
    }

    const basePitch =
      spec.engineTone === 'tank'
        ? 30
        : spec.engineTone === 'turbine'
          ? 78
          : spec.engineTone === 'btr'
            ? 34
            : spec.engineTone === 'truck'
              ? 38
              : spec.engineTone === 'diesel'
                ? 44
                : spec.engineTone === 'v8'
                  ? 52
                  : spec.engineTone === 'flat6'
                    ? 72
                    : spec.engineTone === 'sport'
                      ? 66
                      : 58;

    const rpmNorm = Math.max(0, Math.min(1, (rpm - 800) / 7000));
    const range =
      spec.engineTone === 'sport' || spec.engineTone === 'flat6'
        ? 175
        : spec.engineTone === 'tank'
          ? 58
          : spec.engineTone === 'turbine'
            ? 145
            : 95;
    const freq = basePitch + rpmNorm * range;

    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.035);
    this.engineOsc2.frequency.setTargetAtTime(
      freq * (spec.engineTone === 'v8' ? 1.505 : spec.engineTone === 'tank' ? 1.25 : 2.01),
      now,
      0.035,
    );
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.04);

    // Rich turbo whistle for sports cars, tuned SUVs, and jet whine for M1A2 Abrams!
    if (spec.engineTone === 'turbine') {
      this.turboOsc.frequency.setTargetAtTime(950 + rpmNorm * 1400 + throttle * 450, now, 0.05);
      this.turboGain.gain.setTargetAtTime(0.03 + throttle * 0.045 + rpmNorm * 0.03, now, 0.06);
    } else if (spec.engineTone === 'sport' || spec.engineTone === 'v8' || spec.engineTone === 'tank') {
      this.turboOsc.frequency.setTargetAtTime(1100 + rpmNorm * 1650, now, 0.05);
      this.turboGain.gain.setTargetAtTime(throttle * rpmNorm * 0.024, now, 0.06);
    } else {
      this.turboGain.gain.setTargetAtTime(0, now, 0.08);
    }

    const filterCut =
      spec.engineTone === 'tank'
        ? 190 + rpmNorm * 580 + throttle * 320
        : 240 + rpmNorm * 1250 + throttle * 520;
    this.engineFilter.frequency.setTargetAtTime(filterCut, now, 0.045);
    const engineVol = spec.isTracked ? 0.08 + throttle * 0.13 + rpmNorm * 0.06 : 0.05 + throttle * 0.11 + rpmNorm * 0.06;
    this.engineGain.gain.setTargetAtTime(engineVol, now, 0.045);

    // Metallic steel tank track link clank/rattle while rolling
    if (spec.isTracked && speedKmh > 3 && !this.muted) {
      this.trackRattleTimer += dt;
      const interval = Math.max(0.045, 0.18 - Math.min(0.135, speedKmh / 420));
      if (this.trackRattleTimer >= interval) {
        this.trackRattleTimer = 0;
        this.playTrackClank(Math.min(1, speedKmh / 48));
      }
    }

    // Real tunnel / gorge reverb echo
    this.echoFeedback.gain.setTargetAtTime(
      inTunnel ? 0.56 : weather === 'fog' ? 0.24 : 0.12,
      now,
      0.18,
    );

    // Surface + weather noise
    const speedNorm = Math.min(1, speedKmh / 140);
    const rainAmp = weather === 'rain' ? 0.07 : weather === 'wind' || weather === 'dust' ? 0.048 : 0.01;
    const surfAmp =
      surface === 'mud' ? 0.09 : surface === 'gravel' ? 0.068 : surface === 'snow' ? 0.045 : 0.025;
    this.noiseFilter.frequency.setTargetAtTime(
      weather === 'rain' ? 1450 : surface === 'mud' ? 360 : surface === 'gravel' ? 980 : 620,
      now,
      0.08,
    );
    this.noiseGain.gain.setTargetAtTime(rainAmp + surfAmp * speedNorm, now, 0.08);

    // Subtle Azerbaijani tar / balaban / nağara dynamic soundtrack
    if (!this.muted) {
      this.musicTimer += dt;
      const tempo = speedKmh > 110 || spec.vehicleClass === 'tank' ? 0.36 : 0.5;
      if (this.musicTimer >= tempo) {
        this.musicTimer = 0;
        this.playFolkBeat(this.musicStep, speedKmh > 100 || spec.vehicleClass === 'tank');
        this.musicStep = (this.musicStep + 1) % 16;
      }
    }
  }

  private playTrackClank(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 1850 + Math.random() * 650;
    filt.Q.value = 4.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.012 + intensity * 0.026, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, 0.04);
  }

  public playCannonFire(caliberMm: number, inTunnel: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const heavy = caliberMm >= 100;

    // 1. Massive Sub-Bass Concussion Thump
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(heavy ? 105 : 145, now);
    boom.frequency.exponentialRampToValueAtTime(heavy ? 22 : 42, now + (heavy ? 0.55 : 0.2));
    bg.gain.setValueAtTime(heavy ? 0.55 : 0.28, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.72 : 0.24));
    boom.connect(bg);
    bg.connect(this.masterGain);
    if (this.echoDelay) bg.connect(this.echoDelay);
    boom.start(now);
    boom.stop(now + (heavy ? 0.75 : 0.26));

    // 2. Sharp Supersonic Muzzle Crack & Expanding Gas Roar
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const cf = this.ctx.createBiquadFilter();
    cf.type = 'lowpass';
    cf.frequency.setValueAtTime(heavy ? 4800 : 3800, now);
    cf.frequency.exponentialRampToValueAtTime(220, now + (heavy ? 0.9 : 0.26));
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(heavy ? 0.65 : 0.3, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 1.15 : 0.28));
    crack.connect(cf);
    cf.connect(cg);
    cg.connect(this.masterGain);
    if (this.echoDelay && (heavy || inTunnel)) cg.connect(this.echoDelay);
    crack.start(now);
    crack.stop(now + (heavy ? 1.2 : 0.3));

    // 3. Metallic Breech Recoil Clank (delayed 90ms)
    if (heavy) {
      const clank = this.ctx.createOscillator();
      const clg = this.ctx.createGain();
      clank.type = 'triangle';
      clank.frequency.setValueAtTime(520, now + 0.09);
      clank.frequency.exponentialRampToValueAtTime(160, now + 0.19);
      clg.gain.setValueAtTime(0.0001, now);
      clg.gain.setValueAtTime(0.11, now + 0.09);
      clg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      clank.connect(clg);
      clg.connect(this.masterGain);
      clank.start(now + 0.08);
      clank.stop(now + 0.24);
    }
  }

  public playExplosion(distanceScale = 1): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.15, Math.min(1, distanceScale));

    const low = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    low.type = 'sawtooth';
    low.frequency.setValueAtTime(75, now);
    low.frequency.exponentialRampToValueAtTime(18, now + 0.65);
    const lFilt = this.ctx.createBiquadFilter();
    lFilt.type = 'lowpass';
    lFilt.frequency.value = 180;
    lg.gain.setValueAtTime(0.45 * vol, now);
    lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    low.connect(lFilt);
    lFilt.connect(lg);
    lg.connect(this.masterGain);
    if (this.echoDelay) lg.connect(this.echoDelay);
    low.start(now);
    low.stop(now + 0.9);

    const blast = this.ctx.createBufferSource();
    blast.buffer = this.noiseBuffer;
    const bf = this.ctx.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.setValueAtTime(920, now);
    bf.frequency.exponentialRampToValueAtTime(160, now + 1.0);
    bf.Q.value = 0.6;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.55 * vol, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    blast.connect(bf);
    bf.connect(bg);
    bg.connect(this.masterGain);
    if (this.echoDelay) bg.connect(this.echoDelay);
    blast.start(now);
    blast.stop(now + 1.3);
  }

  public playReloadComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.setValueAtTime(420, now + 0.055);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  private playFolkBeat(step: number, energetic: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (step % 2 === 0 || energetic) {
      const idx = this.tarPattern[step % this.tarPattern.length];
      const f = this.mughamScale[idx] * (step >= 8 ? 0.5 : 1.0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.036, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    if (step % 4 === 0 || step % 8 === 6) {
      const drum = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drum.type = 'sine';
      const high = step % 8 === 6;
      drum.frequency.setValueAtTime(high ? 190 : 95, now);
      drum.frequency.exponentialRampToValueAtTime(high ? 120 : 48, now + 0.09);
      dg.gain.setValueAtTime(0.0001, now);
      dg.gain.linearRampToValueAtTime(high ? 0.035 : 0.068, now + 0.008);
      dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      drum.connect(dg);
      dg.connect(this.masterGain);
      drum.start(now);
      drum.stop(now + 0.16);
    }

    if (step % 8 === 0) {
      const pad = this.ctx.createOscillator();
      const pf = this.ctx.createBiquadFilter();
      const pg = this.ctx.createGain();
      pad.type = 'sawtooth';
      pad.frequency.setValueAtTime(step === 0 ? 130.81 : 174.61, now);
      pf.type = 'lowpass';
      pf.frequency.value = 520;
      pg.gain.setValueAtTime(0.0001, now);
      pg.gain.linearRampToValueAtTime(0.018, now + 0.35);
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      pad.connect(pf);
      pf.connect(pg);
      pg.connect(this.masterGain);
      pad.start(now);
      pad.stop(now + 2.3);
    }
  }

  public playRadioBeep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.setValueAtTime(1480, now + 0.06);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playImpact(intensity: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.24);
    g.gain.setValueAtTime(Math.min(0.32, 0.09 + intensity * 0.22), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const f of [320, 405]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public dispose(): void {
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineSubOsc?.stop();
      this.turboOsc?.stop();
      this.noiseSource?.stop();
      this.ctx?.close();
    } catch {
      // safe cleanup
    }
    this.initialized = false;
  }
}
