/**
 * BRASS LAB - Pure Web Audio API Physical Brass Synthesizer
 * Zero MP3/WAV samples: lip-reed harmonic excitation, dynamic bell radiation filter,
 * subtle breath chiff, vibrato LFO, and procedurally generated hall impulse reverb.
 */
import { INSTRUMENTS } from "./acoustics.mjs";

export class BrassSynth {
  constructor() {
    this.ctx = null;
    this.isInitialized = false;
    this.isPlaying = false;
    this.currentInstrument = "tuba_bb";
    this.currentFreq = 58.27;
    this.currentBreath = 0.72;
    this.reverbMix = 0.28;
    this.masterVolume = 0.55;
    this.vibratoDepth = 0.0;

    this.nodes = {};
    this._timeBuf = null;
    this._freqBuf = null;
  }

  _buildHallImpulse(ctx, durationSec = 1.65, decay = 2.6) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let seed = ch === 0 ? 1337 : 7919;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed / 2147483647) * 2 - 1;
      };
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        // Slight early-reflection shaping for warm wooden chapel/hall acoustics
        const pre = i < rate * 0.018 ? 0.35 + 0.65 * (i / (rate * 0.018)) : 1;
        data[i] = rand() * env * pre * 0.55;
      }
    }
    return impulse;
  }

  ensureContext() {
    if (this.isInitialized && this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Lip-reed harmonic oscillators
    const oscSaw = ctx.createOscillator();
    const oscTri = ctx.createOscillator();
    const oscSub = ctx.createOscillator();
    oscSaw.type = "sawtooth";
    oscTri.type = "triangle";
    oscSub.type = "sine";

    const gainSaw = ctx.createGain();
    const gainTri = ctx.createGain();
    const gainSub = ctx.createGain();
    gainSaw.gain.value = 0.55;
    gainTri.gain.value = 0.35;
    gainSub.gain.value = 0.22;

    // Subtle breath air-noise chiff
    const noiseLen = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      noiseData[i] = Math.random() * 2 - 1;
    }
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 950;
    noiseFilter.Q.value = 1.4;

    const gainNoise = ctx.createGain();
    gainNoise.gain.value = 0.0;

    // Natural vibrato LFO
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 5.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0;
    lfo.connect(lfoGain);
    lfoGain.connect(oscSaw.detune);
    lfoGain.connect(oscTri.detune);
    lfoGain.connect(oscSub.detune);

    // Conical bell radiation filters
    const bellFilter = ctx.createBiquadFilter();
    bellFilter.type = "lowpass";
    bellFilter.frequency.value = 600;
    bellFilter.Q.value = 2.0;

    const formantFilter = ctx.createBiquadFilter();
    formantFilter.type = "peaking";
    formantFilter.frequency.value = 250;
    formantFilter.Q.value = 1.6;
    formantFilter.gain.value = 5.5;

    // Main VCA envelope
    const vca = ctx.createGain();
    vca.gain.value = 0;

    // Dry / Wet hall reverb bus
    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    dryGain.gain.value = 1 - this.reverbMix * 0.5;
    wetGain.gain.value = this.reverbMix;

    const convolver = ctx.createConvolver();
    convolver.buffer = this._buildHallImpulse(ctx);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.14;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.masterVolume;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.78;

    // Wire signal graph
    oscSaw.connect(gainSaw);
    oscTri.connect(gainTri);
    oscSub.connect(gainSub);
    gainSaw.connect(bellFilter);
    gainTri.connect(bellFilter);
    gainSub.connect(bellFilter);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(gainNoise);
    gainNoise.connect(bellFilter);

    bellFilter.connect(formantFilter);
    formantFilter.connect(vca);

    vca.connect(dryGain);
    vca.connect(convolver);
    convolver.connect(wetGain);

    dryGain.connect(compressor);
    wetGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    oscSaw.start();
    oscTri.start();
    oscSub.start();
    noiseSource.start();
    lfo.start();

    this.nodes = {
      oscSaw,
      oscTri,
      oscSub,
      gainSaw,
      gainTri,
      gainSub,
      noiseFilter,
      gainNoise,
      lfoGain,
      bellFilter,
      formantFilter,
      vca,
      dryGain,
      wetGain,
      masterGain,
      analyser,
    };

    this._timeBuf = new Float32Array(analyser.fftSize);
    this._freqBuf = new Float32Array(analyser.frequencyBinCount);
    this.isInitialized = true;
    this._applyVoicing(ctx.currentTime);
    return ctx;
  }

  _applyVoicing(now) {
    if (!this.isInitialized) return;
    const inst = INSTRUMENTS[this.currentInstrument] || INSTRUMENTS.tuba_bb;
    const isTuba = inst.key === "tuba_bb";

    // Conical dark mellow timbre balance
    this.nodes.gainSaw.gain.setTargetAtTime(isTuba ? 0.56 : 0.44, now, 0.03);
    this.nodes.gainTri.gain.setTargetAtTime(isTuba ? 0.34 : 0.46, now, 0.03);
    this.nodes.gainSub.gain.setTargetAtTime(isTuba ? 0.28 : 0.14, now, 0.03);

    this.nodes.formantFilter.frequency.setTargetAtTime(inst.formantHz, now, 0.03);
    this.nodes.formantFilter.gain.setTargetAtTime(isTuba ? 6.0 : 4.2, now, 0.03);
    this.nodes.noiseFilter.frequency.setTargetAtTime(isTuba ? 520 : 1250, now, 0.03);

    const b = Math.max(0.05, Math.min(1, this.currentBreath));
    const cutoffMin = isTuba ? 190 : 480;
    const cutoff = cutoffMin + Math.pow(b, 1.5) * (inst.brightnessMax - cutoffMin);
    this.nodes.bellFilter.frequency.setTargetAtTime(cutoff, now, 0.035);

    this.nodes.dryGain.gain.setTargetAtTime(1 - this.reverbMix * 0.45, now, 0.04);
    this.nodes.wetGain.gain.setTargetAtTime(this.reverbMix, now, 0.04);
    this.nodes.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.03);
    this.nodes.lfoGain.gain.setTargetAtTime(this.vibratoDepth * 14, now, 0.05);
  }

  setParams({ frequencyHz, breath, instrumentKey, reverbMix, masterVolume, vibratoDepth } = {}) {
    if (instrumentKey) this.currentInstrument = instrumentKey;
    if (typeof breath === "number") this.currentBreath = Math.max(0.05, Math.min(1, breath));
    if (typeof reverbMix === "number") this.reverbMix = Math.max(0, Math.min(1, reverbMix));
    if (typeof masterVolume === "number") this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    if (typeof vibratoDepth === "number") this.vibratoDepth = Math.max(0, Math.min(1, vibratoDepth));
    if (typeof frequencyHz === "number" && Number.isFinite(frequencyHz) && frequencyHz > 18) {
      this.currentFreq = frequencyHz;
    }

    if (!this.isInitialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Smooth brass lip-slur portamento (18 ms time constant)
    this.nodes.oscSaw.frequency.setTargetAtTime(this.currentFreq, now, 0.018);
    this.nodes.oscTri.frequency.setTargetAtTime(this.currentFreq, now, 0.018);
    this.nodes.oscSub.frequency.setTargetAtTime(this.currentFreq * 0.5, now, 0.02);
    this._applyVoicing(now);

    if (this.isPlaying) {
      this.nodes.vca.gain.setTargetAtTime(0.28 + this.currentBreath * 0.42, now, 0.04);
      this.nodes.gainNoise.gain.setTargetAtTime(0.012 + this.currentBreath * 0.018, now, 0.04);
    }
  }

  noteOn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.isPlaying = true;

    this.nodes.oscSaw.frequency.setTargetAtTime(this.currentFreq, now, 0.012);
    this.nodes.oscTri.frequency.setTargetAtTime(this.currentFreq, now, 0.012);
    this.nodes.oscSub.frequency.setTargetAtTime(this.currentFreq * 0.5, now, 0.015);
    this._applyVoicing(now);

    // Subtle brassy attack flare (embouchure burst)
    const inst = INSTRUMENTS[this.currentInstrument] || INSTRUMENTS.tuba_bb;
    const peakCutoff = inst.brightnessMax * (0.8 + this.currentBreath * 0.35);
    this.nodes.bellFilter.frequency.cancelScheduledValues(now);
    this.nodes.bellFilter.frequency.setValueAtTime(peakCutoff * 0.45, now);
    this.nodes.bellFilter.frequency.linearRampToValueAtTime(peakCutoff, now + 0.045);
    this.nodes.bellFilter.frequency.exponentialRampToValueAtTime(
      Math.max(220, peakCutoff * (0.45 + this.currentBreath * 0.42)),
      now + 0.24
    );

    this.nodes.gainNoise.gain.cancelScheduledValues(now);
    this.nodes.gainNoise.gain.setValueAtTime(0.075 * this.currentBreath, now);
    this.nodes.gainNoise.gain.exponentialRampToValueAtTime(0.012, now + 0.09);

    this.nodes.vca.gain.cancelScheduledValues(now);
    this.nodes.vca.gain.setTargetAtTime(0.28 + this.currentBreath * 0.42, now, 0.025);
  }

  noteOff() {
    this.isPlaying = false;
    if (!this.isInitialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.nodes.vca.gain.cancelScheduledValues(now);
    this.nodes.vca.gain.setTargetAtTime(0.0, now, 0.055);
    this.nodes.gainNoise.gain.setTargetAtTime(0.0, now, 0.03);
  }

  getSampleRate() {
    return this.ctx ? this.ctx.sampleRate : 48000;
  }

  getTimeDomainData() {
    if (!this.isInitialized || !this.nodes.analyser) return null;
    this.nodes.analyser.getFloatTimeDomainData(this._timeBuf);
    return this._timeBuf;
  }

  getFrequencyData() {
    if (!this.isInitialized || !this.nodes.analyser) return null;
    this.nodes.analyser.getFloatFrequencyData(this._freqBuf);
    return this._freqBuf;
  }

  getAudioState() {
    if (!this.ctx) return "idle";
    return this.ctx.state;
  }
}
