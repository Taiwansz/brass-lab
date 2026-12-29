import test from "node:test";
import assert from "node:assert/strict";
import {
  INSTRUMENTS,
  DRILLS,
  speedOfSound,
  midiToFreq,
  freqToMidi,
  midiToNoteName,
  getRegisterZone,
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

test("INSTRUMENTS defines trompete_bb, flugel_bb, and tuba_bb with complete physical specs", () => {
  const trumpet = INSTRUMENTS.trompete_bb;
  assert.ok(trumpet);
  assert.equal(trumpet.name, "Trompete Sib (3 Pistos)");
  assert.equal(trumpet.shortName, "TROMPETE Sib");
  assert.equal(trumpet.valves, 3);
  assert.deepEqual(trumpet.valveSemitones, [2, 1, 3]);
  assert.equal(trumpet.openLengthCm, 137.2);
  assert.equal(trumpet.fundamentalMidi, 46);
  assert.equal(trumpet.transposeSemitones, 2);
  assert.deepEqual(trumpet.partials, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(trumpet.defaultPartial, 2);
  assert.equal(trumpet.boreType, "Cilíndrico-Cônico Brilhante");
  assert.equal(trumpet.formantHz, 1180);
  assert.equal(trumpet.brightnessMax, 5200);
  assert.deepEqual(trumpet.playableMidiRange, [46, 89]);
  assert.equal(trumpet.chromaticFloorMidi, 52);
  assert.equal(trumpet.hasThirdSlideTrigger, true);
  assert.equal(trumpet.thirdSlideMaxCm, 3.5);

  const flugel = INSTRUMENTS.flugel_bb;
  assert.ok(flugel);
  assert.equal(flugel.name, "Flugelhorn Sib (3 Pistos)");
  assert.equal(flugel.shortName, "FLUGEL Sib");
  assert.equal(flugel.valves, 3);
  assert.deepEqual(flugel.valveSemitones, [2, 1, 3]);
  assert.equal(flugel.openLengthCm, 137.2);
  assert.equal(flugel.fundamentalMidi, 46);
  assert.equal(flugel.transposeSemitones, 2);
  assert.deepEqual(flugel.partials, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(flugel.formantHz, 620);
  assert.equal(flugel.brightnessMax, 2900);
  assert.deepEqual(flugel.playableMidiRange, [52, 84]);
  assert.equal(flugel.chromaticFloorMidi, 52);
  assert.equal(flugel.hasThirdSlideTrigger, true);
  assert.equal(flugel.thirdSlideMaxCm, 3.5);

  const tuba = INSTRUMENTS.tuba_bb;
  assert.ok(tuba);
  assert.equal(tuba.name, "Tuba Sib (4 Pistos)");
  assert.equal(tuba.shortName, "TUBA Sib");
  assert.equal(tuba.valves, 4);
  assert.deepEqual(tuba.valveSemitones, [2, 1, 3, 5]);
  assert.equal(tuba.openLengthCm, 548.8);
  assert.equal(tuba.fundamentalMidi, 22);
  assert.equal(tuba.transposeSemitones, 0);
  assert.deepEqual(tuba.partials, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(tuba.formantHz, 250);
  assert.equal(tuba.brightnessMax, 1450);
  assert.deepEqual(tuba.playableMidiRange, [28, 58]);
  assert.equal(tuba.chromaticFloorMidi, 28);
  assert.equal(tuba.hasThirdSlideTrigger, false);
  assert.equal(tuba.thirdSlideMaxCm, 0);
});

test("speedOfSound scales linearly with ambient temperature", () => {
  approxEqual(speedOfSound(20), 343.42, 0.05, "20C");
  approxEqual(speedOfSound(0), 331.3, 0.05, "0C");
  approxEqual(speedOfSound(30), 349.48, 0.05, "30C");
  assert.ok(speedOfSound(30) > speedOfSound(20));
});

test("midiToFreq, freqToMidi, and midiToNoteName return exact frequencies and PT-BR solfege", () => {
  approxEqual(midiToFreq(69), 440, 1e-6, "A4");
  approxEqual(midiToFreq(34), 58.27047, 0.01, "Bb1");
  approxEqual(midiToFreq(58), 233.08188, 0.01, "Bb3");
  approxEqual(freqToMidi(440), 69, 1e-6, "freqToMidi A4");
  approxEqual(freqToMidi(116.54094), 46, 0.01, "freqToMidi Bb2");

  const expectedSolfege = ["Dó", "Réb", "Ré", "Mib", "Mi", "Fá", "Solb", "Sol", "Láb", "Lá", "Sib", "Si"];
  for (let pc = 0; pc < 12; pc++) {
    const n = midiToNoteName(60 + pc);
    assert.equal(n.solfege, expectedSolfege[pc]);
    assert.equal(n.labelPt, `${expectedSolfege[pc]}4`);
    assert.equal(n.octave, 4);
  }

  const bb1 = midiToNoteName(34);
  assert.equal(bb1.name, "Bb");
  assert.equal(bb1.octave, 1);
  assert.equal(bb1.label, "Bb1");
  assert.equal(bb1.flatLabel, "Bb1");
  assert.equal(bb1.sharpLabel, "A#1");
  assert.equal(bb1.solfege, "Sib");
  assert.equal(bb1.labelPt, "Sib1");
});

test("getRegisterZone classifies PT-BR registers for trumpet, flugelhorn, and tuba", () => {
  assert.equal(getRegisterZone("trompete_bb", 46, 1), "Pedal");
  assert.equal(getRegisterZone("trompete_bb", 52, 2), "Grave");
  assert.equal(getRegisterZone("trompete_bb", 59, 2), "Grave");
  assert.equal(getRegisterZone("trompete_bb", 60, 3), "Médio");
  assert.equal(getRegisterZone("trompete_bb", 71, 4), "Médio");
  assert.equal(getRegisterZone("trompete_bb", 72, 5), "Agudo");
  assert.equal(getRegisterZone("trompete_bb", 82, 8), "Agudo");
  assert.equal(getRegisterZone("trompete_bb", 84, 9), "Superagudo");
  assert.equal(getRegisterZone("trompete_bb", 89, 12), "Superagudo");

  assert.equal(getRegisterZone("flugel_bb", 58, 2), "Grave");
  assert.equal(getRegisterZone("flugel_bb", 65, 3), "Médio");
  assert.equal(getRegisterZone("flugel_bb", 74, 5), "Agudo");
  assert.equal(getRegisterZone("flugel_bb", 84, 9), "Superagudo");

  assert.equal(getRegisterZone("tuba_bb", 22, 1), "Pedal");
  assert.equal(getRegisterZone("tuba_bb", 28, 2), "Grave");
  assert.equal(getRegisterZone("tuba_bb", 35, 2), "Grave");
  assert.equal(getRegisterZone("tuba_bb", 36, 3), "Médio");
  assert.equal(getRegisterZone("tuba_bb", 47, 4), "Médio");
  assert.equal(getRegisterZone("tuba_bb", 48, 5), "Agudo");
  assert.equal(getRegisterZone("tuba_bb", 58, 8), "Agudo");
});

test("computeAcousticState: open states and full trompete_bb range n=1..n=12", () => {
  const pedal = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [],
    partial: 1,
    tempC: 20,
  });
  assert.equal(pedal.targetMidi, 46);
  assert.equal(pedal.concertNote.labelPt, "Sib2");
  assert.equal(pedal.writtenNote.labelPt, "Dó3");
  assert.equal(pedal.registerZone, "Pedal");
  assert.equal(pedal.fingeringLabelPt, "Aberto");
  assert.equal(pedal.fingeringLabel, "OPEN");
  approxEqual(pedal.valveErrorCents, 0, 1e-6, "pedal open error");

  const superHigh = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [],
    partial: 12,
    tempC: 20,
  });
  assert.equal(superHigh.targetMidi, 89);
  assert.equal(superHigh.concertNote.labelPt, "Fá6");
  assert.equal(superHigh.writtenNote.labelPt, "Sol6");
  assert.equal(superHigh.registerZone, "Superagudo");
  approxEqual(superHigh.frequencyHz, midiToFreq(89), 0.1, "trumpet n=12 F6 concert Hz");

  const tuba = computeAcousticState({
    instrumentKey: "tuba_bb",
    valves: [],
    partial: 2,
    tempC: 20,
  });
  assert.equal(tuba.targetMidi, 34);
  assert.equal(tuba.concertNote.label, "Bb1");
  assert.equal(tuba.concertNote.labelPt, "Sib1");
  assert.equal(tuba.writtenNote.labelPt, "Sib1");
  assert.equal(tuba.registerZone, "Grave");
  approxEqual(tuba.totalLengthCm, 548.8, 0.01, "Tuba open length");
  approxEqual(tuba.wavelengthCm, (speedOfSound(20) * 100) / 58.27047, 0.5, "Tuba Bb1 wavelength");

  const flugel = computeAcousticState({
    instrumentKey: "flugel_bb",
    valves: [],
    partial: 2,
    tempC: 20,
  });
  assert.equal(flugel.targetMidi, 58);
  assert.equal(flugel.concertNote.label, "Bb3");
  assert.equal(flugel.writtenNote.label, "C4");
  assert.equal(flugel.writtenNote.labelPt, "Dó4");
  approxEqual(flugel.frequencyHz, 233.08, 0.05, "Flugel Bb3 Hz");
});

test("computeAcousticState: 3rd valve slide trigger math compensates 1-3 and 1-2-3 to ~0.0c", () => {
  const unpulled13 = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [1, 3],
    partial: 2,
    thirdSlideCm: 0,
  });
  approxEqual(unpulled13.valveErrorCents, 30.315, 0.05, "1-3 unpulled sharp");
  approxEqual(unpulled13.recommendedSlidePullCm, 1.59, 0.01, "1-3 recommended pull cm");
  assert.equal(unpulled13.thirdSlideCm, 0);

  const pulled13 = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [1, 3],
    partial: 2,
    thirdSlideCm: unpulled13.recommendedSlidePullCm,
  });
  approxEqual(pulled13.totalLengthCm - unpulled13.totalLengthCm, unpulled13.recommendedSlidePullCm * 2, 1e-6, "2x U-slide length");
  approxEqual(pulled13.valveErrorCents, 0, 0.1, "1-3 pulled error");
  approxEqual(pulled13.frequencyHz, midiToFreq(53), 0.05, "1-3 pulled F3 concert Hz");

  const unpulled123 = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [1, 2, 3],
    partial: 2,
    thirdSlideCm: 0,
  });
  approxEqual(unpulled123.valveErrorCents, 53.549, 0.05, "1-2-3 unpulled sharp");
  approxEqual(unpulled123.recommendedSlidePullCm, 2.955, 0.01, "1-2-3 recommended pull cm");

  const pulled123 = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [1, 2, 3],
    partial: 2,
    thirdSlideCm: unpulled123.recommendedSlidePullCm,
  });
  approxEqual(pulled123.valveErrorCents, 0, 0.1, "1-2-3 pulled error");

  // Slide pull has zero effect when valve 3 is not pressed
  const noV3 = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [1, 2],
    partial: 2,
    thirdSlideCm: 2.5,
  });
  assert.equal(noV3.thirdSlideCm, 0);
  assert.equal(noV3.recommendedSlidePullCm, 0);
  approxEqual(noV3.valveErrorCents, 10.63, 0.05, "1-2 unaffected by 3rd slide");

  // Flugelhorn also supports the 3rd slide trigger
  const flugelPulled13 = computeAcousticState({
    instrumentKey: "flugel_bb",
    valves: [1, 3],
    partial: 2,
    thirdSlideCm: 1.5895,
  });
  approxEqual(flugelPulled13.valveErrorCents, 0, 0.1, "flugel 1-3 pulled error");

  // Tuba has no 3rd slide trigger
  const tubaNoTrigger = computeAcousticState({
    instrumentKey: "tuba_bb",
    valves: [1, 3],
    partial: 2,
    thirdSlideCm: 3.0,
  });
  assert.equal(tubaNoTrigger.thirdSlideCm, 0);
  assert.equal(tubaNoTrigger.recommendedSlidePullCm, 0);
  approxEqual(tubaNoTrigger.valveErrorCents, 30.315, 0.05, "tuba 1-3 stays sharp without 4th valve");

  // Clamp beyond thirdSlideMaxCm
  const clamped = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [1, 2, 3],
    partial: 2,
    thirdSlideCm: 9.0,
  });
  assert.equal(clamped.thirdSlideCm, 3.5);
});

test("computeAcousticState: 7th partial flat, temperature shift, and compensated toggle", () => {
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

  const comp = computeAcousticState({
    instrumentKey: "trompete_bb",
    valves: [1, 3],
    partial: 2,
    tempC: 20,
    naturalPhysics: false,
  });
  approxEqual(comp.frequencyHz, midiToFreq(comp.targetMidi), 0.01, "compensated 1-3");
  approxEqual(comp.totalCentsOffset, 0, 1e-6, "compensated totalCentsOffset");
});

test("suggestFingering ranks partials 2..8 ahead of 9..12 ahead of pedal (1) across all 3 instruments", () => {
  const trumpetC4 = suggestFingering(58, "trompete_bb");
  assert.equal(trumpetC4.primary.partial, 2);
  assert.deepEqual(trumpetC4.primary.valves, []);
  assert.equal(trumpetC4.primary.fingeringLabelPt, "Aberto");

  const trumpetG3 = suggestFingering(55, "trompete_bb");
  assert.deepEqual(trumpetG3.primary.valves, [3]);
  approxEqual(trumpetG3.primary.valveErrorCents, 0, 1e-6, "trumpet G3 conc V3 pure");

  const trumpetPedal = suggestFingering(46, "trompete_bb");
  assert.equal(trumpetPedal.primary.partial, 1);
  assert.deepEqual(trumpetPedal.primary.valves, []);

  const trumpetSuper = suggestFingering(89, "trompete_bb");
  assert.equal(trumpetSuper.primary.partial, 12);
  assert.deepEqual(trumpetSuper.primary.valves, []);

  const trumpetBb5 = suggestFingering(82, "trompete_bb");
  assert.equal(trumpetBb5.primary.partial, 8);
  assert.deepEqual(trumpetBb5.primary.valves, []);

  const trumpetAb5 = suggestFingering(80, "trompete_bb");
  assert.equal(trumpetAb5.primary.partial, 8);
  assert.deepEqual(trumpetAb5.primary.valves, [1]);

  const tubaF1 = suggestFingering(29, "tuba_bb");
  assert.deepEqual(tubaF1.primary.valves, [4]);
  approxEqual(tubaF1.primary.valveErrorCents, 0, 1e-6, "Tuba F1 V4 error");
  assert.ok(
    tubaF1.alternatives.some((alt) => alt.valves.join("-") === "1-3" && Math.abs(alt.valveErrorCents - 30.315) < 0.05),
    "alternatives should include sharp 1-3 (+30.3c)"
  );

  const flugelG3 = suggestFingering(55, "flugel_bb");
  assert.deepEqual(flugelG3.primary.valves, [3]);
  approxEqual(flugelG3.primary.valveErrorCents, 0, 1e-6, "Flugel G3 V3 error");
});

test("detectPitchYIN tracks synthetic Tuba, Flugelhorn, and Trumpet waveforms", () => {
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

  assert.equal(detectPitchYIN(new Float32Array(4096), sampleRate), null);

  const tubaRes = detectPitchYIN(makeBrassBuffer(58.27), sampleRate);
  assert.ok(tubaRes);
  approxEqual(tubaRes.frequency, 58.27, 0.25, "Tuba Bb1 Hz");
  assert.equal(tubaRes.note.labelPt, "Sib1");

  const flugelRes = detectPitchYIN(makeBrassBuffer(233.08), sampleRate);
  assert.ok(flugelRes);
  approxEqual(flugelRes.frequency, 233.08, 0.4, "Flugel Bb3 Hz");
  assert.equal(flugelRes.note.labelPt, "Sib3");

  const trumpetHighF6 = midiToFreq(89);
  const superRes = detectPitchYIN(makeBrassBuffer(trumpetHighF6), sampleRate);
  assert.ok(superRes, "YIN should detect Trumpet superagudo F6 concert");
  approxEqual(superRes.frequency, trumpetHighF6, 1.5, "Trumpet F6 Hz");
  assert.equal(superRes.nearestMidi, 89);

  const sharpA4 = 440 * Math.pow(2, 20 / 1200);
  const a4Res = detectPitchYIN(makeBrassBuffer(sharpA4), sampleRate);
  assert.ok(a4Res);
  approxEqual(a4Res.cents, 20, 2.0, "Sharp A4 cents");
});

test("DRILLS exports all 5 PT-BR sequences covering all 3 instruments with valid acoustics", () => {
  const expectedKeys = [
    "extensao_3p",
    "prova_afinacao",
    "flexibilidade",
    "coral_solene",
    "cromatica",
  ];
  const instKeys = ["trompete_bb", "flugel_bb", "tuba_bb"];

  for (const key of expectedKeys) {
    assert.ok(DRILLS[key], `Missing drill ${key}`);
    assert.ok(typeof DRILLS[key].name === "string" && DRILLS[key].name.length > 5);
    for (const ik of instKeys) {
      const steps = DRILLS[key][ik];
      assert.ok(Array.isArray(steps) && steps.length >= 6, `${key}.${ik} should have >= 6 steps`);
      const inst = INSTRUMENTS[ik];
      for (const s of steps) {
        assert.ok(Number.isInteger(s.midi));
        assert.ok(
          s.midi >= inst.playableMidiRange[0] && s.midi <= inst.playableMidiRange[1],
          `${key}.${ik} step "${s.label}" MIDI ${s.midi} out of playable range`
        );
        assert.ok(s.durationMs > 0);
        assert.ok(s.breath > 0 && s.breath <= 1);
        if (s.partial !== undefined && Array.isArray(s.forceValves)) {
          const st = computeAcousticState({
            instrumentKey: ik,
            valves: s.forceValves,
            partial: s.partial,
            thirdSlideCm: s.thirdSlideCm || 0,
          });
          assert.equal(
            st.targetMidi,
            s.midi,
            `${key}.${ik} step "${s.label}" physical MIDI mismatch`
          );
        }
      }
    }
  }

  assert.ok(DRILLS.prova_afinacao.trompete_bb.some((s) => (s.thirdSlideCm || 0) > 1.0));
  assert.ok(DRILLS.prova_afinacao.flugel_bb.some((s) => (s.thirdSlideCm || 0) > 1.0));
  assert.ok(DRILLS.prova_afinacao.tuba_bb.some((s) => Array.isArray(s.forceValves) && s.forceValves.join("-") === "4"));
});
