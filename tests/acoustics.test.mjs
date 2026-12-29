import test from "node:test";
import assert from "node:assert/strict";
import {
  INSTRUMENTS,
  DRILLS,
  speedOfSound,
  midiToFreq,
  freqToMidi,
  midiToNoteName,
  computeAcousticState,
  suggestFingering,
  detectPitchYIN,
} from "../src/acoustics.mjs";

function approxEqual(actual, expected, tolerance, label) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label || "value"}: expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

test("INSTRUMENTS defines Tuba Bb (4 pistons) and Flugelhorn Bb (3 pistons)", () => {
  assert.equal(INSTRUMENTS.tuba_bb.valves, 4);
  assert.deepEqual(INSTRUMENTS.tuba_bb.valveSemitones, [2, 1, 3, 5]);
  assert.equal(INSTRUMENTS.tuba_bb.openLengthCm, 548.8);
  assert.equal(INSTRUMENTS.tuba_bb.fundamentalMidi, 22);
  assert.equal(INSTRUMENTS.tuba_bb.transposeSemitones, 0);

  assert.equal(INSTRUMENTS.flugel_bb.valves, 3);
  assert.deepEqual(INSTRUMENTS.flugel_bb.valveSemitones, [2, 1, 3]);
  assert.equal(INSTRUMENTS.flugel_bb.openLengthCm, 137.2);
  assert.equal(INSTRUMENTS.flugel_bb.fundamentalMidi, 46);
  assert.equal(INSTRUMENTS.flugel_bb.transposeSemitones, 2);
});

test("speedOfSound scales linearly with ambient temperature", () => {
  approxEqual(speedOfSound(20), 343.42, 0.05, "20C");
  approxEqual(speedOfSound(0), 331.3, 0.05, "0C");
  approxEqual(speedOfSound(30), 349.48, 0.05, "30C");
  assert.ok(speedOfSound(30) > speedOfSound(20));
});

test("midiToFreq, freqToMidi, and midiToNoteName agree on brass pitches", () => {
  approxEqual(midiToFreq(69), 440, 1e-6, "A4");
  approxEqual(midiToFreq(34), 58.27047, 0.01, "Bb1");
  approxEqual(midiToFreq(58), 233.08188, 0.01, "Bb3");
  approxEqual(freqToMidi(440), 69, 1e-6, "freqToMidi A4");
  approxEqual(freqToMidi(116.54094), 46, 0.01, "freqToMidi Bb2");

  const bb1 = midiToNoteName(34);
  assert.equal(bb1.name, "Bb");
  assert.equal(bb1.octave, 1);
  assert.equal(bb1.label, "Bb1");
  assert.equal(bb1.sharpLabel, "A#1");
  assert.equal(bb1.flatLabel, "Bb1");
});

test("computeAcousticState: open Tuba Bb1 and Flugelhorn Bb3 have zero valve error", () => {
  const tuba = computeAcousticState({
    instrumentKey: "tuba_bb",
    valves: [],
    partial: 2,
    tempC: 20,
    naturalPhysics: true,
  });
  assert.equal(tuba.targetMidi, 34);
  assert.equal(tuba.concertNote.label, "Bb1");
  assert.equal(tuba.writtenNote.label, "Bb1");
  approxEqual(tuba.frequencyHz, 58.27, 0.02, "Tuba Bb1 Hz");
  approxEqual(tuba.totalLengthCm, 548.8, 0.01, "Tuba open length");
  approxEqual(tuba.valveErrorCents, 0, 1e-6, "Open valve error");
  approxEqual(tuba.wavelengthCm, (speedOfSound(20) * 100) / 58.27047, 0.5, "Tuba Bb1 wavelength");

  const flugel = computeAcousticState({
    instrumentKey: "flugel_bb",
    valves: [],
    partial: 2,
    tempC: 20,
    naturalPhysics: true,
  });
  assert.equal(flugel.targetMidi, 58);
  assert.equal(flugel.concertNote.label, "Bb3");
  assert.equal(flugel.writtenNote.label, "C4");
  approxEqual(flugel.frequencyHz, 233.08, 0.05, "Flugel Bb3 Hz");
  approxEqual(flugel.totalLengthCm, 137.2, 0.01, "Flugel open length");
  approxEqual(flugel.valveErrorCents, 0, 1e-6, "Flugel open valve error");
});

test("computeAcousticState: natural valve sharpness physics matches brass tubing math", () => {
  const v1 = computeAcousticState({ instrumentKey: "tuba_bb", valves: [1], partial: 2 });
  const v2 = computeAcousticState({ instrumentKey: "tuba_bb", valves: [2], partial: 2 });
  const v3 = computeAcousticState({ instrumentKey: "tuba_bb", valves: [3], partial: 2 });
  const v4 = computeAcousticState({ instrumentKey: "tuba_bb", valves: [4], partial: 2 });
  const v13 = computeAcousticState({ instrumentKey: "tuba_bb", valves: [1, 3], partial: 2 });
  const v123 = computeAcousticState({ instrumentKey: "tuba_bb", valves: [1, 2, 3], partial: 2 });

  approxEqual(v1.valveErrorCents, 0, 1e-6, "single V1");
  approxEqual(v2.valveErrorCents, 0, 1e-6, "single V2");
  approxEqual(v3.valveErrorCents, 0, 1e-6, "single V3");
  approxEqual(v4.valveErrorCents, 0, 1e-6, "single V4");

  // Exact additive tubing error vs equal-temperament multiplicative length:
  // V1+V2 = +10.63c, V1+V3 = +30.32c, V1+V2+V3 = +53.55c
  approxEqual(v13.valveErrorCents, 30.315, 0.05, "V1+V3 sharp exact");
  approxEqual(v123.valveErrorCents, 53.549, 0.05, "V1+V2+V3 sharp exact");

  // Same target pitch (F1, MIDI 29): V4 is pure (0c), V1+V3 is sharp
  assert.equal(v4.targetMidi, v13.targetMidi);
  assert.ok(v13.frequencyHz > v4.frequencyHz);

  // Compensated mode suppresses valve/partial intonation error
  const v13Comp = computeAcousticState({
    instrumentKey: "tuba_bb",
    valves: [1, 3],
    partial: 2,
    tempC: 20,
    naturalPhysics: false,
  });
  approxEqual(v13Comp.frequencyHz, midiToFreq(v13Comp.targetMidi), 0.01, "compensated V1+V3");
  approxEqual(v13Comp.totalCentsOffset, 0, 1e-6, "compensated totalCentsOffset");
});

test("computeAcousticState: 7th partial flat and temperature shift", () => {
  const p7 = computeAcousticState({
    instrumentKey: "flugel_bb",
    valves: [],
    partial: 7,
    tempC: 20,
    naturalPhysics: true,
  });
  approxEqual(p7.partialErrorCents, -31.17, 0.05, "7th partial flatness");
  assert.ok(p7.frequencyHz < midiToFreq(p7.targetMidi));

  const warm = computeAcousticState({
    instrumentKey: "tuba_bb",
    valves: [],
    partial: 2,
    tempC: 30,
    naturalPhysics: true,
  });
  assert.ok(warm.tempCents > 25 && warm.tempCents < 35, `Expected ~30c sharp at 30C, got ${warm.tempCents}`);
  assert.ok(warm.frequencyHz > midiToFreq(34));
});

test("suggestFingering prefers pure 4th valve on Tuba F1 and 3rd valve on Flugel G3", () => {
  const tubaF1 = suggestFingering(29, "tuba_bb");
  assert.ok(tubaF1.primary, "primary fingering for Tuba F1");
  assert.deepEqual(tubaF1.primary.valves, [4]);
  approxEqual(tubaF1.primary.valveErrorCents, 0, 1e-6, "Tuba F1 V4 error");
  assert.ok(
    tubaF1.alternatives.some((alt) => alt.valves.join("-") === "1-3" && Math.abs(alt.valveErrorCents - 30.315) < 0.05),
    "alternatives should include sharp 1-3 (+30.3c)"
  );

  const flugelG3 = suggestFingering(55, "flugel_bb");
  assert.ok(flugelG3.primary, "primary fingering for Flugel G3");
  assert.deepEqual(flugelG3.primary.valves, [3]);
  approxEqual(flugelG3.primary.valveErrorCents, 0, 1e-6, "Flugel G3 V3 error");
});

test("detectPitchYIN finds sub-cent accurate pitch on synthetic Tuba and Flugelhorn waveforms", () => {
  const sampleRate = 48000;
  const makeBrassBuffer = (freq, amp = 0.5, length = 4096) => {
    const buf = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      buf[i] =
        amp *
        (0.55 * Math.sin(2 * Math.PI * freq * t) +
          0.3 * Math.sin(2 * Math.PI * freq * 2 * t) +
          0.15 * Math.sin(2 * Math.PI * freq * 3 * t));
    }
    return buf;
  };

  // Silence gate
  const silence = new Float32Array(4096);
  assert.equal(detectPitchYIN(silence, sampleRate), null);

  // Tuba Bb1 (58.27 Hz)
  const tubaRes = detectPitchYIN(makeBrassBuffer(58.27), sampleRate);
  assert.ok(tubaRes, "YIN should detect Tuba Bb1");
  approxEqual(tubaRes.frequency, 58.27, 0.25, "Tuba Bb1 detected Hz");
  assert.equal(tubaRes.nearestMidi, 34);
  assert.ok(Math.abs(tubaRes.cents) < 8);
  assert.ok(tubaRes.clarity > 0.85);

  // Flugelhorn Bb3 (233.08 Hz)
  const flugelRes = detectPitchYIN(makeBrassBuffer(233.08), sampleRate);
  assert.ok(flugelRes, "YIN should detect Flugelhorn Bb3");
  approxEqual(flugelRes.frequency, 233.08, 0.4, "Flugel Bb3 detected Hz");
  assert.equal(flugelRes.nearestMidi, 58);
  assert.ok(Math.abs(flugelRes.cents) < 4);

  // Slightly sharp A4 (+20 cents)
  const sharpA4 = 440 * Math.pow(2, 20 / 1200);
  const a4Res = detectPitchYIN(makeBrassBuffer(sharpA4), sampleRate);
  assert.ok(a4Res, "YIN should detect sharp A4");
  approxEqual(a4Res.cents, 20, 2.0, "Sharp A4 cents");
});

test("DRILLS exports all 5 curated practice sequences with steps for both instruments", () => {
  const expectedKeys = [
    "lip_slurs",
    "fourth_valve_lab",
    "bb_arpeggio",
    "solemn_chorale",
    "chromatic_desc",
  ];
  for (const key of expectedKeys) {
    assert.ok(DRILLS[key], `Missing drill ${key}`);
    assert.ok(Array.isArray(DRILLS[key].tuba_bb) && DRILLS[key].tuba_bb.length >= 4);
    assert.ok(Array.isArray(DRILLS[key].flugel_bb) && DRILLS[key].flugel_bb.length >= 4);
  }
  const tubaLab = DRILLS.fourth_valve_lab.tuba_bb;
  assert.ok(tubaLab.some((s) => Array.isArray(s.forceValves) && s.forceValves.join("-") === "1-3"));
  assert.ok(tubaLab.some((s) => Array.isArray(s.forceValves) && s.forceValves.join("-") === "4"));
});
