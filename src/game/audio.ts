import type { ChaosEventKind } from './types';

const BASS_PATTERN = [73.42, 73.42, 87.31, 73.42, 98.0, 98.0, 110.0, 87.31]; // D2, F2, G2, A2
const ARP_PATTERN = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 587.33, 440.0]; // D minor 7 orbital arp
const OVERDRIVE_ARP = [329.63, 440.0, 587.33, 659.25, 587.33, 440.0, 783.99, 659.25];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicEnabled = true;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;

  private lastClangAt = 0;
  private lastAlarmAt = 0;
  private hissGain: GainNode | null = null;
  private hissSource: AudioBufferSourceNode | null = null;

  // Adaptive music sequencer state
  private musicActive = false;
  private musicIntensity = 0; // 0..1
  private musicOverdrive = false;
  private musicUrgent = false;
  private musicStep = 0;
  private nextNoteTime = 0;
  private musicTimer: number | null = null;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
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
      this.masterGain.gain.value = this.muted ? 0 : 0.44;
      this.masterGain.connect(this.ctx.destination);

      // Tap master output for in-browser video clip recording
      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        this.streamDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.streamDest);
      }

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.28 : 0;
      this.musicGain.connect(this.masterGain);

      // Build reusable white noise buffer for steam hiss, sparks, tape rip, hi-hats, coffee splash
      const length = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.startMusicScheduler();
    } catch {
      this.ctx = null;
    }
  }

  public getAudioStream(): MediaStream | null {
    return this.streamDest ? this.streamDest.stream : null;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.44, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.28 : 0, this.ctx.currentTime, 0.06);
    }
  }

  public toggleMusic(): boolean {
    this.setMusicEnabled(!this.musicEnabled);
    return this.musicEnabled;
  }

  public setMusicState(active: boolean, intensity: number, overdrive: boolean, urgent: boolean): void {
    this.musicActive = active;
    this.musicIntensity = Math.max(0, Math.min(1, intensity));
    this.musicOverdrive = overdrive;
    this.musicUrgent = urgent;

    if (active && this.ctx && this.nextNoteTime < this.ctx.currentTime) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
  }

  private startMusicScheduler(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.musicActive || !this.musicEnabled || this.muted) {
        return;
      }
      if (this.ctx.state !== 'running') return;

      const lookAhead = 0.14;
      if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
        this.nextNoteTime = this.ctx.currentTime + 0.04;
      }

      while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
        this.scheduleMusicStep(this.musicStep, this.nextNoteTime);
        const bpm =
          108 +
          this.musicIntensity * 22 +
          (this.musicOverdrive ? 12 : 0) +
          (this.musicUrgent ? 10 : 0);
        const eighthSec = 60 / bpm / 2;
        this.nextNoteTime += eighthSec;
        this.musicStep = (this.musicStep + 1) % 16;
      }
    }, 45);
  }

  private scheduleMusicStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;

    // 1. Punchy synth kick on beats (0, 4, 8, 12; extra push on 14 when urgent)
    if (step % 4 === 0 || (this.musicUrgent && step === 14)) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
      g.gain.setValueAtTime(0.36, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.14);
    }

    // 2. Crisp retro hi-hat on off-beats (and 16th groove feel when intense)
    if (this.noiseBuffer && (step % 2 === 1 || this.musicIntensity > 0.55 || this.musicOverdrive)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6800;
      const g = this.ctx.createGain();
      const amp = step % 2 === 1 ? 0.11 : 0.05;
      g.gain.setValueAtTime(amp, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.musicGain);
      src.start(time);
      src.stop(time + 0.055);
    }

    // 3. Driving analog sawtooth bassline
    if (step % 2 === 0 || this.musicIntensity > 0.45) {
      const bassFreq = BASS_PATTERN[Math.floor(step / 2) % BASS_PATTERN.length] * (this.musicOverdrive ? 1.122 : 1);
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340 + this.musicIntensity * 420 + (this.musicOverdrive ? 300 : 0), time);
      filter.frequency.exponentialRampToValueAtTime(190, time + 0.14);
      g.gain.setValueAtTime(0.24, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.17);
    }

    // 4. Orbital arpeggio layer as combo / urgency / overdrive builds
    if (this.musicIntensity > 0.22 || this.musicOverdrive || this.musicUrgent) {
      const notes = this.musicOverdrive ? OVERDRIVE_ARP : ARP_PATTERN;
      const arpFreq = notes[step % notes.length] * (this.musicUrgent && step >= 8 ? 1.25 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.musicOverdrive ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(arpFreq, time);
      const vol = 0.07 + this.musicIntensity * 0.09 + (this.musicOverdrive ? 0.05 : 0);
      g.gain.setValueAtTime(vol, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.14);
    }
  }

  public setSteamIntensity(amount: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const clamped = Math.max(0, Math.min(1, amount));
    if (clamped > 0.02 && !this.hissSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 1.4;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start();

      this.hissSource = src;
      this.hissGain = gain;
    }

    if (this.hissGain) {
      this.hissGain.gain.setTargetAtTime(clamped * 0.14, this.ctx.currentTime, 0.08);
    }
  }

  public playGrab(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.065);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playDrop(speed = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastClangAt < 0.075) return;
    this.lastClangAt = now;
    const vol = Math.min(0.32, 0.07 + speed * 0.06);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc1.type = 'square';
    osc2.type = 'triangle';
    const base = 240 + Math.random() * 140;
    osc1.frequency.setValueAtTime(base, now);
    osc1.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.12);
    osc2.frequency.setValueAtTime(base * 1.48, now);
    osc2.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;

    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.16);
    osc2.stop(now + 0.16);
  }

  public playTapeApply(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(950, now + 0.16);
    filter.Q.value = 2.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.18);
  }

  public playSwitchClunk(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playValveTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320 + Math.random() * 60, now);
    osc.frequency.exponentialRampToValueAtTime(170, now + 0.04);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playRepairSuccess(combo: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const boost = Math.min(8, combo - 1);
    const root = 392 * Math.pow(2, boost / 12);
    const notes = [root, root * 1.25, root * 1.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playFaultAlarm(urgent = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastAlarmAt < (urgent ? 0.5 : 0.9)) return;
    this.lastAlarmAt = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = urgent ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(urgent ? 720 : 540, now);
    osc.frequency.setValueAtTime(urgent ? 490 : 410, now + 0.09);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;

    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playSpark(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3200;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.095);
  }

  public playRobotSpeak(mood: 'calm' | 'panic' | 'hype' | 'sarcastic'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const contours: Record<typeof mood, number[]> = {
      calm: [520, 610, 560],
      sarcastic: [640, 480, 540, 410],
      hype: [580, 740, 880, 1020],
      panic: [840, 680, 920, 620],
    };
    const freqs = contours[mood];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = mood === 'panic' ? 'sawtooth' : 'sine';
      const t = now + idx * 0.058;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * (mood === 'sarcastic' ? 0.88 : 1.08), t + 0.048);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  public playCoffeeSplash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Wet liquid burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    lp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.27);

    // Bubble plop
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
    og.gain.setValueAtTime(0.18, now + 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now + 0.02);
    osc.stop(now + 0.14);
  }

  public playWipeVisor(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(1260, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.18);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playChaosAlert(kind: ChaosEventKind): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'zero-g') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.42);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    } else if (kind === 'blackout') {
      // Classic turbine power-down drop
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.65);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + 0.65);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.72);
    } else if (kind === 'reverse-g') {
      // Anti-gravity upward resonant flip
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(160, now);
      osc1.frequency.exponentialRampToValueAtTime(760, now + 0.36);
      osc2.frequency.setValueAtTime(240, now);
      osc2.frequency.exponentialRampToValueAtTime(1140, now + 0.36);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc1.connect(g);
      osc2.connect(g);
      g.connect(this.masterGain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.44);
      osc2.stop(now + 0.44);
    } else if (kind === 'meteor') {
      [0, 0.18].forEach((offset) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(210, now + offset);
        osc.frequency.exponentialRampToValueAtTime(115, now + offset + 0.14);
        g.gain.setValueAtTime(0.22, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.17);
      });
    } else {
      // Overdrive power-up arpeggio
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        const t = now + i * 0.06;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }
  }

  public playCountdownTick(finalThree: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(finalThree ? 980 : 660, now);
    g.gain.setValueAtTime(finalThree ? 0.16 : 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playWrenchBonk(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [520, 795, 1180].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.26);
      g.gain.setValueAtTime(0.22 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  public playHoverTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, now);
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playMeteorImpact(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.26);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playShiftEnd(victory: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = victory ? [392, 493.88, 587.33, 783.99] : [261.63, 233.08, 196, 146.83];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = victory ? 'triangle' : 'sawtooth';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.hissSource) {
      try {
        this.hissSource.stop();
      } catch {
        // ignore already stopped
      }
      this.hissSource.disconnect();
      this.hissSource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
