import { GameSettings } from './types';

export class RacingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  // Continuous engine & nitro nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private turboGain: GainNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private unlocked = false;

  private sfxVolume = 0.75;
  private musicVolume = 0.45;
  private muted = false;
  private engineActive = false;

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      this.masterGain = ctx.createGain();
      this.sfxGain = ctx.createGain();
      this.musicGain = ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      // Shared white noise buffer (1.5s)
      const len = Math.floor(ctx.sampleRate * 1.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      // Engine synth (dual detuned sawtooth + triangle -> resonant lowpass)
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 2.4;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 62;

      this.engineOsc2 = ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 124.5;

      const osc2Mix = ctx.createGain();
      osc2Mix.gain.value = 0.55;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(osc2Mix);
      osc2Mix.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      // Subtle turbo whine
      this.turboOsc = ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 600;
      this.turboGain = ctx.createGain();
      this.turboGain.gain.value = 0;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.sfxGain);

      // Nitro jet roar (looping filtered noise)
      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = buf;
      nitroSrc.loop = true;
      this.nitroFilter = ctx.createBiquadFilter();
      this.nitroFilter.type = 'bandpass';
      this.nitroFilter.frequency.value = 680;
      this.nitroFilter.Q.value = 0.9;
      this.nitroGain = ctx.createGain();
      this.nitroGain.gain.value = 0;
      nitroSrc.connect(this.nitroFilter);
      this.nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.sfxGain);

      // Tire screech loop
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = buf;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1480;
      screechFilter.Q.value = 7.5;
      this.screechGain = ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.sfxGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.turboOsc.start();
      nitroSrc.start();
      screechSrc.start();

      this.unlocked = true;
      this.applyVolumes();
      if (this.musicPlaying) this.startMusicLoop();
    } catch {
      // Ignore audio initialization failures on restricted devices.
    }
  }

  applySettings(settings: GameSettings): void {
    this.sfxVolume = settings.sfxVolume;
    this.musicVolume = settings.musicVolume;
    this.muted = settings.muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.42, now, 0.05);
  }

  setEngineActive(active: boolean): void {
    this.engineActive = active;
    if (!active && this.ctx && this.engineGain && this.turboGain && this.nitroGain && this.screechGain) {
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.turboGain.gain.setTargetAtTime(0, now, 0.06);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  updateEngine(
    rpmRatio: number,
    throttle: number,
    nitroActive: boolean,
    screechAmount: number,
  ): void {
    if (!this.unlocked || !this.ctx || !this.engineActive) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const r = Math.max(0, Math.min(1.25, rpmRatio));
    const baseFreq = 54 + r * 148 + (nitroActive ? 28 : 0);

    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.03);
    this.engineFilter?.frequency.setTargetAtTime(
      260 + r * 1150 + throttle * 520 + (nitroActive ? 750 : 0),
      now,
      0.04,
    );
    this.engineGain?.gain.setTargetAtTime(
      0.085 + throttle * 0.065 + (nitroActive ? 0.04 : 0),
      now,
      0.04,
    );

    this.turboOsc?.frequency.setTargetAtTime(750 + r * 1650 + (nitroActive ? 900 : 0), now, 0.05);
    this.turboGain?.gain.setTargetAtTime(
      throttle * r * 0.022 + (nitroActive ? 0.036 : 0),
      now,
      0.05,
    );

    this.nitroGain?.gain.setTargetAtTime(nitroActive ? 0.16 : 0, now, 0.05);
    this.nitroFilter?.frequency.setTargetAtTime(nitroActive ? 880 + r * 420 : 420, now, 0.06);

    this.screechGain?.gain.setTargetAtTime(
      Math.max(0, Math.min(1, screechAmount)) * 0.055,
      now,
      0.03,
    );
  }

  playNitroIgnite(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(300, now);
    filt.frequency.exponentialRampToValueAtTime(2100, now + 0.22);
    filt.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.36);
  }

  playCollision(intensity = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const amp = Math.max(0.25, Math.min(1, intensity));

    // Low impact punch
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.22);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.42 * amp, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);

    // Metallic crunch burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(920, now);
    filt.frequency.exponentialRampToValueAtTime(260, now + 0.24);
    filt.Q.value = 0.85;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.36 * amp, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.3);
  }

  playCoin(combo = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const shift = Math.min(10, combo) * 45;
    this.tone(880 + shift, 'sine', 0.08, 0.14, now);
    this.tone(1320 + shift * 1.25, 'triangle', 0.14, 0.13, now + 0.055);
  }

  playNearMiss(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(520, 'sine', 0.09, 0.11, now);
    this.tone(780, 'sine', 0.12, 0.11, now + 0.05);
  }

  playCountdown(go: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (go) {
      this.tone(880, 'square', 0.28, 0.14, now);
      this.tone(1174.66, 'triangle', 0.32, 0.16, now + 0.02);
    } else {
      this.tone(440, 'square', 0.16, 0.11, now);
    }
  }

  playFinish(won: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((f, i) => {
      this.tone(f, 'triangle', 0.28, 0.16, now + i * 0.09);
      this.tone(f * 1.5, 'sine', 0.22, 0.07, now + i * 0.09 + 0.02);
    });
  }

  playClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(620, 'triangle', 0.045, 0.08, now);
  }

  playUpgrade(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(440, 'triangle', 0.08, 0.12, now);
    this.tone(660, 'triangle', 0.09, 0.12, now + 0.06);
    this.tone(990, 'sine', 0.15, 0.12, now + 0.12);
  }

  private tone(
    freq: number,
    type: OscillatorType,
    dur: number,
    gainVal: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainVal, startTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  setMusicPlaying(playing: boolean): void {
    this.musicPlaying = playing;
    if (playing && this.unlocked) {
      this.startMusicLoop();
    } else if (!playing && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // 132 BPM 16th-note driving arcade racing pulse (~113.6ms per step)
    const bassRoots = [55.0, 55.0, 43.65, 49.0]; // A1, A1, F1, G1 (each 16 steps)
    const arpPattern = [
      440, 0, 523.25, 0, 659.25, 523.25, 440, 392,
      440, 0, 523.25, 659.25, 783.99, 0, 659.25, 523.25,
    ];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime + 0.01;
      const step = this.musicStep % 16;
      const bar = Math.floor(this.musicStep / 16) % bassRoots.length;
      const root = bassRoots[bar];
      this.musicStep++;

      // Punchy 4-on-the-floor kick
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(40, now + 0.11);
        const kg = this.ctx.createGain();
        kg.gain.setValueAtTime(0.45, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kg);
        kg.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.14);
      }

      // Snappy snare on beats 2 & 4
      if ((step === 4 || step === 12) && this.noiseBuffer) {
        const sn = this.ctx.createBufferSource();
        sn.buffer = this.noiseBuffer;
        const sf = this.ctx.createBiquadFilter();
        sf.type = 'highpass';
        sf.frequency.value = 1100;
        const sg = this.ctx.createGain();
        sg.gain.setValueAtTime(0.18, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        sn.connect(sf);
        sf.connect(sg);
        sg.connect(this.musicGain);
        sn.start(now);
        sn.stop(now + 0.11);
      }

      // Crisp offbeat hi-hat
      if (step % 2 === 1 && this.noiseBuffer) {
        const hh = this.ctx.createBufferSource();
        hh.buffer = this.noiseBuffer;
        const hf = this.ctx.createBiquadFilter();
        hf.type = 'highpass';
        hf.frequency.value = 6200;
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(0.075, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        hh.connect(hf);
        hf.connect(hg);
        hg.connect(this.musicGain);
        hh.start(now);
        hh.stop(now + 0.045);
      }

      // Driving pulsing octave bassline (8th notes)
      if (step % 2 === 0) {
        const bass = this.ctx.createOscillator();
        bass.type = 'sawtooth';
        const oct = step % 4 === 2 ? 2 : 1;
        bass.frequency.setValueAtTime(root * oct, now);
        const bf = this.ctx.createBiquadFilter();
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(520, now);
        bf.frequency.exponentialRampToValueAtTime(160, now + 0.16);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.24, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        bass.connect(bf);
        bf.connect(bg);
        bg.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 0.18);
      }

      // Bright energetic synth lead arp
      const note = arpPattern[step];
      if (note > 0 && this.engineActive) {
        const transpose = bar === 2 ? 0.7937 : bar === 3 ? 0.8909 : 1; // F / G shift
        const lead = this.ctx.createOscillator();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(note * transpose, now);
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.11, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        lead.connect(lg);
        lg.connect(this.musicGain);
        lead.start(now);
        lead.stop(now + 0.15);
      }
    }, 113.6);
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
