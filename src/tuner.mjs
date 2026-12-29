/**
 * BRASS LAB - Motor de Afinacao e Captura de Microfone ao Vivo
 * Captura audio bruto do instrumento (sem AGC ou cancelamento de eco) e aplica YIN.
 */
import { detectPitchYIN, suggestFingering } from "./acoustics.mjs";

export class MicTuner {
  constructor() {
    this.ctx = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.timeBuf = null;
    this.freqBuf = null;
    this.running = false;
    this.rafId = null;
  }

  async start({ instrumentKey = "trompete_bb", onReading, onError } = {}) {
    if (this.running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (onError) onError("API de microfone indisponível neste navegador.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      // 4096 amostras garantem resolucao limpa desde o Mi1 da tuba (~41 Hz) ate o superagudo do trompete
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.65;

      source.connect(analyser);

      this.stream = stream;
      this.ctx = ctx;
      this.source = source;
      this.analyser = analyser;
      this.timeBuf = new Float32Array(analyser.fftSize);
      this.freqBuf = new Float32Array(analyser.frequencyBinCount);
      this.instrumentKey = instrumentKey;
      this.running = true;

      const loop = () => {
        if (!this.running) return;
        this.analyser.getFloatTimeDomainData(this.timeBuf);
        this.analyser.getFloatFrequencyData(this.freqBuf);

        const reading = detectPitchYIN(this.timeBuf, this.ctx.sampleRate, {
          minFreq: 38,
          maxFreq: 1500,
          threshold: 0.14,
          minRms: 0.008,
        });

        if (onReading) {
          if (reading) {
            const suggested = suggestFingering(reading.nearestMidi, this.instrumentKey);
            onReading({
              ...reading,
              suggestedFingering: suggested.primary,
              alternatives: suggested.alternatives,
              freqData: this.freqBuf,
              sampleRate: this.ctx.sampleRate,
            });
          } else {
            onReading(null);
          }
        }

        this.rafId = requestAnimationFrame(loop);
      };

      this.rafId = requestAnimationFrame(loop);
    } catch (err) {
      const msg =
        err && err.name === "NotAllowedError"
          ? "Permissão de microfone negada. Autorize a entrada de áudio para afinar seu instrumento."
          : `Falha ao inicializar o microfone: ${err?.message || "erro desconhecido"}`;
      if (onError) onError(msg);
      this.stop();
    }
  }

  setInstrument(instrumentKey) {
    this.instrumentKey = instrumentKey;
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {}
      this.source = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
  }
}
