import test from "node:test";
import assert from "node:assert/strict";
import {
  BrassSynth,
  buildBrassHarmonics,
  buildCuivreCurve,
} from "../src/synth.mjs";

test("buildBrassHarmonics generates valid non-NaN harmonic profiles for all 3 instruments", () => {
  for (const key of ["trompete_bb", "flugel_bb", "tuba_bb"]) {
    const { coreImag, brightImag } = buildBrassHarmonics(key);
    assert.ok(coreImag instanceof Float32Array && coreImag.length >= 8);
    assert.ok(brightImag instanceof Float32Array && brightImag.length >= 8);
    // DC harmonic slot must be 0
    assert.equal(coreImag[0], 0);
    assert.equal(brightImag[0], 0);
    for (const v of coreImag) assert.ok(Number.isFinite(v) && v >= 0);
    for (const v of brightImag) assert.ok(Number.isFinite(v) && v >= 0);
  }

  // Trumpet bright profile extends further than mellow Flugelhorn
  const trumpet = buildBrassHarmonics("trompete_bb");
  const flugel = buildBrassHarmonics("flugel_bb");
  assert.ok(trumpet.brightImag.length > flugel.brightImag.length);
});

test("buildCuivreCurve generates smooth bounded asymmetric saturation curve", () => {
  const curve = buildCuivreCurve(1024);
  assert.equal(curve.length, 1024);
  for (const v of curve) {
    assert.ok(Number.isFinite(v) && v >= -1.05 && v <= 1.05);
  }
  assert.ok(curve[curve.length - 1] > 0.85);
  assert.ok(curve[0] < -0.75);
});

test("BrassSynth lifecycle runs cleanly with a mock AudioContext across all 3 instruments", () => {
  function makeParam() {
    return {
      value: 0,
      setValueAtTime() {},
      setTargetAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      cancelScheduledValues() {},
    };
  }
  function makeNode() {
    return {
      connect() {},
      start() {},
      setPeriodicWave() {},
      gain: makeParam(),
      frequency: makeParam(),
      detune: makeParam(),
      Q: makeParam(),
      threshold: makeParam(),
      knee: makeParam(),
      ratio: makeParam(),
      attack: makeParam(),
      release: makeParam(),
    };
  }

  const prevWin = globalThis.window;
  globalThis.window = {
    AudioContext: class MockAudioContext {
      constructor() {
        this.sampleRate = 48000;
        this.currentTime = 0;
        this.state = "running";
        this.destination = {};
      }
      resume() { return Promise.resolve(); }
      createOscillator() { return makeNode(); }
      createGain() { return makeNode(); }
      createBiquadFilter() { return makeNode(); }
      createWaveShaper() { return makeNode(); }
      createConvolver() { return makeNode(); }
      createDynamicsCompressor() { return makeNode(); }
      createPeriodicWave() { return {}; }
      createBuffer(ch, len) {
        const channels = Array.from({ length: ch }, () => new Float32Array(len));
        return { getChannelData: (i) => channels[i] };
      }
      createBufferSource() { return makeNode(); }
      createAnalyser() {
        const n = makeNode();
        n.fftSize = 2048;
        n.frequencyBinCount = 1024;
        n.getFloatTimeDomainData = () => {};
        n.getFloatFrequencyData = () => {};
        return n;
      }
    },
  };

  try {
    const synth = new BrassSynth();
    assert.equal(synth.getAudioState(), "idle");
    synth.ensureContext();
    assert.equal(synth.getAudioState(), "running");

    for (const key of ["trompete_bb", "flugel_bb", "tuba_bb"]) {
      synth.setParams({ instrumentKey: key, frequencyHz: key === "tuba_bb" ? 58.27 : 233.08, breath: 0.78 });
      synth.noteOn({ articulation: "marcato" });
      assert.equal(synth.isPlaying, true);
      synth.noteOff();
      assert.equal(synth.isPlaying, false);
    }
  } finally {
    globalThis.window = prevWin;
  }
});
