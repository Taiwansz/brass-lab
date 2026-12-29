/**
 * BRASS LAB - BrassSynth v2 (Modelagem Acustica Fisica de Metais em Web Audio API)
 * Zero amostras MP3/WAV:
 * - PeriodicWave com envelopes harmonicos medidos por instrumento (zero sub-oitava artificial)
 * - Distorcao assimecrica suave ("cuivre" / steepening de onda em pressao alta)
 * - Radiacao de campana 24 dB/oct com key-tracking + banco duplo de formantes
 * - Transiente de Risset (fundamental estabiliza antes da abertura dos harmonicos superiores)
 * - Micro-desvio labial no ataque, deriva organica lenta e vibrato expresivo com atraso
 * - Reverb de sala de madeira com reflexoes iniciais estereo e absorcao progressiva de ar
 */
import { INSTRUMENTS } from "./acoustics.mjs";

const ACOUSTIC_PROFILES = {
  trompete_bb: {
    // Corpo brilhante cilindrico-conico (enfase f3..f5, sem buzz de sawtooth)
    coreHarmonics: [0, 1.0, 0.72, 0.42, 0.22, 0.11, 0.055, 0.028, 0.014, 0.006],
    brightHarmonics: [0, 0.55, 0.88, 1.0, 0.86, 0.68, 0.50, 0.36, 0.25, 0.17, 0.11, 0.072, 0.046, 0.028, 0.016],
    hpfHz: 165,
    lpfMultMin: 3.2,
    lpfMultMax: 9.5,
    bellQ: 1.15,
    formant1: { hz: 1180, q: 2.1, gain: 4.2 },
    formant2: { hz: 2550, q: 2.6, gain: 3.0 },
    chiffHz: 2100,
    chiffQ: 2.0,
    chiffPeak: 0.058,
    bloomMs: 56,
    detuneCents: 1.8,
  },
  flugel_bb: {
    // Conico profundo e aveludado (rico em f1..f3, queda sedosa acima de f6)
    coreHarmonics: [0, 1.0, 0.64, 0.30, 0.12, 0.045, 0.016, 0.006],
    brightHarmonics: [0, 0.78, 0.86, 0.66, 0.40, 0.22, 0.12, 0.062, 0.032, 0.015],
    hpfHz: 150,
    lpfMultMin: 2.0,
    lpfMultMax: 4.8,
    bellQ: 0.85,
    formant1: { hz: 520, q: 1.5, gain: 4.0 },
    formant2: { hz: 1150, q: 1.6, gain: 1.6 },
    chiffHz: 1400,
    chiffQ: 1.7,
    chiffPeak: 0.042,
    bloomMs: 68,
    detuneCents: 1.4,
  },
  tuba_bb: {
    // Grave orquestral largo e quente (potencia em f1..f4, zero aspereza eletronica)
    coreHarmonics: [0, 1.0, 0.82, 0.48, 0.24, 0.11, 0.048, 0.02, 0.008],
    brightHarmonics: [0, 0.62, 0.92, 0.84, 0.60, 0.38, 0.22, 0.12, 0.064, 0.032],
    hpfHz: 36,
    lpfMultMin: 2.1,
    lpfMultMax: 5.4,
    bellQ: 0.95,
    formant1: { hz: 170, q: 1.4, gain: 4.8 },
    formant2: { hz: 410, q: 1.7, gain: 3.0 },
    chiffHz: 480,
    chiffQ: 1.5,
    chiffPeak: 0.036,
    bloomMs: 74,
    detuneCents: 1.1,
  },
};

export function buildBrassHarmonics(instrumentKey = "trompete_bb") {
  const profile = ACOUSTIC_PROFILES[instrumentKey] || ACOUSTIC_PROFILES.trompete_bb;
  return {
    coreImag: Float32Array.from(profile.coreHarmonics),
    brightImag: Float32Array.from(profile.brightHarmonics),
  };
}

export function buildCuivreCurve(samples = 1024) {
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 2 - 1;
    // Assimetria sutil emula compressao fisica da coluna de ar nos labios/campana
    const biased = x + 0.09 * x * x;
    curve[i] = Math.tanh(biased * 1.45) / Math.tanh(1.54);
  }
  return curve;
}

export class BrassSynth {
  constructor() {
    this.ctx = null;
    this.isInitialized = false;
    this.isPlaying = false;
    this.currentInstrument = "trompete_bb";
    this.currentFreq = 233.08;
    this.currentBreath = 0.72;
    this.reverbMix = 0.28;
    this.masterVolume = 0.62;
    this.vibratoDepth = 0.18;

    this.nodes = {};
    this._waves = {};
    this._timeBuf = null;
    this._freqBuf = null;
    this._lastArticulation = "marcato";
  }

  _buildHallImpulse(ctx, durationSec = 1.9, decay = 2.8) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);

    const earlyDelaysMs = [13, 24, 39, 58, 81];
    const earlyAmps = [0.42, 0.31, 0.24, 0.17, 0.11];

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let seed = ch === 0 ? 1337 : 7919;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed / 2147483647) * 2 - 1;
      };

      // Reflexoes iniciais estereo de sala de madeira
      earlyDelaysMs.forEach((ms, i) => {
        const jitter = ch === 0 ? -1.4 : 1.7;
        const idx = Math.floor(((ms + jitter * (i % 2 === 0 ? 1 : -1)) / 1000) * rate);
        if (idx >= 0 && idx < length) {
          data[idx] += earlyAmps[i] * (i % 2 === ch ? 1.0 : 0.72);
        }
      });

      // Cauda difusa com absorcao progressiva de agudos (filtro passa-baixa variavel no tempo)
      let lpState = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const pre = i < rate * 0.022 ? i / (rate * 0.022) : 1;
        const alpha = 0.26 * (1 - t * 0.82) + 0.03; // cada vez mais escuro conforme decai
        const raw = rand();
        lpState += alpha * (raw - lpState);
        data[i] += lpState * env * pre * 0.42;
      }
    }
    return impulse;
  }

  _ensureWaves(ctx) {
    for (const key of Object.keys(ACOUSTIC_PROFILES)) {
      if (this._waves[key]) continue;
      const { coreImag, brightImag } = buildBrassHarmonics(key);
      this._waves[key] = {
        core: ctx.createPeriodicWave(new Float32Array(coreImag.length), coreImag, {
          disableNormalization: false,
        }),
        bright: ctx.createPeriodicWave(new Float32Array(brightImag.length), brightImag, {
          disableNormalization: false,
        }),
      };
    }
  }

  _computeBellCutoff(freq, breath, profile) {
    const b = Math.max(0.05, Math.min(1, breath));
    const mult = profile.lpfMultMin + Math.pow(b, 1.35) * (profile.lpfMultMax - profile.lpfMultMin);
    return Math.max(180, Math.min(9500, freq * mult));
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
    this._ensureWaves(ctx);

    const oscCore = ctx.createOscillator();
    const oscBright = ctx.createOscillator();

    const gainCore = ctx.createGain();
    const gainBright = ctx.createGain();
    gainCore.gain.value = 0.68;
    gainBright.gain.value = 0.25;

    // Estagio de drive antes da saturacao suave "cuivre"
    const driveGain = ctx.createGain();
    driveGain.gain.value = 1.0;

    const shaper = ctx.createWaveShaper();
    shaper.curve = buildCuivreCurve(1024);
    shaper.oversample = "2x";

    // Ruido filtrado de bocal (chiff curto no ataque)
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
    noiseFilter.frequency.value = 2100;
    noiseFilter.Q.value = 2.0;

    const gainNoise = ctx.createGain();
    gainNoise.gain.value = 0.0;

    // LFO de vibrato natural (5.3 Hz) com envelope atrasado
    const lfoVibrato = ctx.createOscillator();
    lfoVibrato.type = "sine";
    lfoVibrato.frequency.value = 5.3;
    const lfoVibGain = ctx.createGain();
    lfoVibGain.gain.value = 0;

    // Deriva organica lenta de embocadura (0.45 Hz, +/- 2.2 cents)
    const lfoDrift = ctx.createOscillator();
    lfoDrift.type = "sine";
    lfoDrift.frequency.value = 0.45;
    const lfoDriftGain = ctx.createGain();
    lfoDriftGain.gain.value = 2.2;

    lfoVibrato.connect(lfoVibGain);
    lfoVibGain.connect(oscCore.detune);
    lfoVibGain.connect(oscBright.detune);
    lfoDrift.connect(lfoDriftGain);
    lfoDriftGain.connect(oscCore.detune);
    lfoDriftGain.connect(oscBright.detune);

    // Radiacao acustica da campana: HPF + cascata 24 dB/oct + 2 formantes
    const bellHpf = ctx.createBiquadFilter();
    bellHpf.type = "highpass";
    bellHpf.frequency.value = 165;
    bellHpf.Q.value = 0.7;

    const bellLpf1 = ctx.createBiquadFilter();
    bellLpf1.type = "lowpass";
    bellLpf1.frequency.value = 1800;
    bellLpf1.Q.value = 1.15;

    const bellLpf2 = ctx.createBiquadFilter();
    bellLpf2.type = "lowpass";
    bellLpf2.frequency.value = 2600;
    bellLpf2.Q.value = 0.7;

    const formant1 = ctx.createBiquadFilter();
    formant1.type = "peaking";
    formant1.frequency.value = 1180;
    formant1.Q.value = 2.1;
    formant1.gain.value = 4.2;

    const formant2 = ctx.createBiquadFilter();
    formant2.type = "peaking";
    formant2.frequency.value = 2550;
    formant2.Q.value = 2.6;
    formant2.gain.value = 3.0;

    // VCA principal
    const vca = ctx.createGain();
    vca.gain.value = 0;

    // Reverb de sala de madeira (dry / wet)
    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = this._buildHallImpulse(ctx);

    const reverbLp = ctx.createBiquadFilter();
    reverbLp.type = "lowpass";
    reverbLp.frequency.value = 3800;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 16;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.16;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.masterVolume;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.78;

    // Cadeia de sinal completa
    oscCore.connect(gainCore);
    oscBright.connect(gainBright);
    gainCore.connect(driveGain);
    gainBright.connect(driveGain);

    driveGain.connect(shaper);
    shaper.connect(bellHpf);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(gainNoise);
    gainNoise.connect(bellHpf);

    bellHpf.connect(bellLpf1);
    bellLpf1.connect(bellLpf2);
    bellLpf2.connect(formant1);
    formant1.connect(formant2);
    formant2.connect(vca);

    vca.connect(dryGain);
    vca.connect(convolver);
    convolver.connect(reverbLp);
    reverbLp.connect(wetGain);

    dryGain.connect(compressor);
    wetGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    oscCore.start();
    oscBright.start();
    noiseSource.start();
    lfoVibrato.start();
    lfoDrift.start();

    this.nodes = {
      oscCore,
      oscBright,
      gainCore,
      gainBright,
      driveGain,
      noiseFilter,
      gainNoise,
      lfoVibGain,
      bellHpf,
      bellLpf1,
      bellLpf2,
      formant1,
      formant2,
      vca,
      dryGain,
      wetGain,
      masterGain,
      analyser,
    };

    this._timeBuf = new Float32Array(analyser.fftSize);
    this._freqBuf = new Float32Array(analyser.frequencyBinCount);
    this.isInitialized = true;
    this._applyVoicing(ctx.currentTime, true);
    return ctx;
  }

  _applyVoicing(now, forceWave = false) {
    if (!this.isInitialized) return;
    const inst = INSTRUMENTS[this.currentInstrument] || INSTRUMENTS.trompete_bb;
    const profile = ACOUSTIC_PROFILES[inst.key] || ACOUSTIC_PROFILES.trompete_bb;

    if (forceWave || this._appliedWaveKey !== inst.key) {
      const waveSet = this._waves[inst.key] || this._waves.trompete_bb;
      if (waveSet) {
        this.nodes.oscCore.setPeriodicWave(waveSet.core);
        this.nodes.oscBright.setPeriodicWave(waveSet.bright);
        this._appliedWaveKey = inst.key;
      }
    }

    const b = Math.max(0.05, Math.min(1, this.currentBreath));
    this.nodes.driveGain.gain.setTargetAtTime(0.65 + b * 1.0, now, 0.035);

    this.nodes.bellHpf.frequency.setTargetAtTime(profile.hpfHz, now, 0.03);
    this.nodes.bellLpf1.Q.setTargetAtTime(profile.bellQ, now, 0.03);

    const targetCutoff = this._computeBellCutoff(this.currentFreq, b, profile);
    this.nodes.bellLpf1.frequency.setTargetAtTime(targetCutoff, now, 0.04);
    this.nodes.bellLpf2.frequency.setTargetAtTime(Math.min(11000, targetCutoff * 1.45), now, 0.04);

    this.nodes.formant1.frequency.setTargetAtTime(profile.formant1.hz, now, 0.03);
    this.nodes.formant1.Q.setTargetAtTime(profile.formant1.q, now, 0.03);
    this.nodes.formant1.gain.setTargetAtTime(profile.formant1.gain, now, 0.03);

    this.nodes.formant2.frequency.setTargetAtTime(profile.formant2.hz, now, 0.03);
    this.nodes.formant2.Q.setTargetAtTime(profile.formant2.q, now, 0.03);
    this.nodes.formant2.gain.setTargetAtTime(profile.formant2.gain, now, 0.03);

    this.nodes.noiseFilter.frequency.setTargetAtTime(profile.chiffHz, now, 0.03);
    this.nodes.noiseFilter.Q.setTargetAtTime(profile.chiffQ, now, 0.03);

    this.nodes.dryGain.gain.setTargetAtTime(1 - this.reverbMix * 0.42, now, 0.04);
    this.nodes.wetGain.gain.setTargetAtTime(this.reverbMix * 1.05, now, 0.04);
    this.nodes.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.03);
  }

  setParams({ frequencyHz, breath, instrumentKey, reverbMix, masterVolume, vibratoDepth } = {}) {
    const instChanged = Boolean(instrumentKey && instrumentKey !== this.currentInstrument);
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

    // Portamento suave de ligado labial
    this.nodes.oscCore.frequency.setTargetAtTime(this.currentFreq, now, 0.018);
    this.nodes.oscBright.frequency.setTargetAtTime(this.currentFreq, now, 0.018);
    this._applyVoicing(now, instChanged);

    if (this.isPlaying) {
      const b = this.currentBreath;
      this.nodes.gainCore.gain.setTargetAtTime(0.66 - b * 0.14, now, 0.04);
      this.nodes.gainBright.gain.setTargetAtTime(0.18 + Math.pow(b, 1.3) * 0.56, now, 0.04);
      this.nodes.vca.gain.setTargetAtTime(0.32 + b * 0.42, now, 0.04);
      this.nodes.gainNoise.gain.setTargetAtTime(0.004 + b * 0.004, now, 0.04);
      this.nodes.lfoVibGain.gain.setTargetAtTime(this.vibratoDepth * 15, now, 0.12);
    }
  }

  noteOn({ articulation = "marcato" } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.isPlaying = true;
    this._lastArticulation = articulation;

    const inst = INSTRUMENTS[this.currentInstrument] || INSTRUMENTS.trompete_bb;
    const profile = ACOUSTIC_PROFILES[inst.key] || ACOUSTIC_PROFILES.trompete_bb;
    const b = this.currentBreath;

    const isLegato = articulation === "legato";
    const isStaccato = articulation === "staccato";
    const bloomSec = (isStaccato ? profile.bloomMs * 0.6 : isLegato ? profile.bloomMs * 0.85 : profile.bloomMs) / 1000;
    const attackSec = isStaccato ? 0.014 : isLegato ? 0.032 : 0.022;

    this._applyVoicing(now);

    // 1. Pitch lock labial sutil no ataque (-14c -> 0c, -7c em legato)
    const scoopCents = isLegato ? -7 : -14;
    this.nodes.oscCore.frequency.setTargetAtTime(this.currentFreq, now, 0.01);
    this.nodes.oscBright.frequency.setTargetAtTime(this.currentFreq, now, 0.01);

    this.nodes.oscCore.detune.cancelScheduledValues(now);
    this.nodes.oscCore.detune.setValueAtTime(scoopCents, now);
    this.nodes.oscCore.detune.linearRampToValueAtTime(0, now + 0.032);

    this.nodes.oscBright.detune.cancelScheduledValues(now);
    this.nodes.oscBright.detune.setValueAtTime(scoopCents + profile.detuneCents, now);
    this.nodes.oscBright.detune.linearRampToValueAtTime(profile.detuneCents, now + 0.032);

    // 2. Transiente de Risset: fundamental entra primeiro, brilho floresce depois
    const targetCutoff = this._computeBellCutoff(this.currentFreq, b, profile);
    this.nodes.bellLpf1.frequency.cancelScheduledValues(now);
    this.nodes.bellLpf1.frequency.setValueAtTime(Math.max(180, targetCutoff * 0.36), now);
    this.nodes.bellLpf1.frequency.exponentialRampToValueAtTime(targetCutoff, now + bloomSec);

    this.nodes.bellLpf2.frequency.cancelScheduledValues(now);
    this.nodes.bellLpf2.frequency.setValueAtTime(Math.max(240, targetCutoff * 0.6), now);
    this.nodes.bellLpf2.frequency.exponentialRampToValueAtTime(Math.min(11000, targetCutoff * 1.45), now + bloomSec);

    const coreTarget = 0.66 - b * 0.14;
    const brightTarget = 0.18 + Math.pow(b, 1.3) * 0.56;
    this.nodes.gainCore.gain.cancelScheduledValues(now);
    this.nodes.gainCore.gain.setValueAtTime(coreTarget * 0.85, now);
    this.nodes.gainCore.gain.linearRampToValueAtTime(coreTarget, now + attackSec);

    this.nodes.gainBright.gain.cancelScheduledValues(now);
    this.nodes.gainBright.gain.setValueAtTime(0.05, now);
    this.nodes.gainBright.gain.linearRampToValueAtTime(brightTarget, now + bloomSec);

    // 3. Chiff curto de ar no bocal (sem chiado continuo)
    const chiffAmp = (isLegato ? 0.45 : 1.0) * profile.chiffPeak * b;
    this.nodes.gainNoise.gain.cancelScheduledValues(now);
    this.nodes.gainNoise.gain.setValueAtTime(chiffAmp, now);
    this.nodes.gainNoise.gain.exponentialRampToValueAtTime(0.004, now + 0.042);

    // 4. VCA com leve overshoot natural de ataque em marcato/staccato
    const sustainGain = 0.32 + b * 0.42;
    this.nodes.vca.gain.cancelScheduledValues(now);
    this.nodes.vca.gain.setTargetAtTime(sustainGain, now, attackSec);

    // 5. Vibrato expressivo com atraso organico (notas curtas ficam puras)
    this.nodes.lfoVibGain.gain.cancelScheduledValues(now);
    this.nodes.lfoVibGain.gain.setValueAtTime(0, now);
    this.nodes.lfoVibGain.gain.linearRampToValueAtTime(0, now + 0.24);
    this.nodes.lfoVibGain.gain.linearRampToValueAtTime(this.vibratoDepth * 15, now + 0.56);
  }

  noteOff() {
    this.isPlaying = false;
    if (!this.isInitialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.nodes.vca.gain.cancelScheduledValues(now);
    this.nodes.vca.gain.setTargetAtTime(0.0, now, 0.055);
    this.nodes.gainNoise.gain.cancelScheduledValues(now);
    this.nodes.gainNoise.gain.setTargetAtTime(0.0, now, 0.025);
    this.nodes.lfoVibGain.gain.cancelScheduledValues(now);
    this.nodes.lfoVibGain.gain.setTargetAtTime(0.0, now, 0.05);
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
