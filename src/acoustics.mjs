/**
 * BRASS LAB - Physical Brass Acoustics & YIN Pitch Detection
 * Pure deterministic ESM module (zero dependencies).
 */

const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export const INSTRUMENTS = {
  tuba_bb: {
    key: "tuba_bb",
    name: "Tuba Bb (4 Pistos)",
    shortName: "TUBA Bb",
    specLabel: "TUBA Bb // 4-VALVE COMP",
    valves: 4,
    valveSemitones: [2, 1, 3, 5],
    openLengthCm: 548.8,
    fundamentalMidi: 22, // Bb0 = 29.135 Hz (18 ft open bore)
    transposeSemitones: 0, // Concert bass clef pitch
    partials: [1, 2, 3, 4, 5, 6, 7, 8],
    defaultPartial: 2,
    boreType: "Deep Conical",
    formantHz: 250,
    brightnessMax: 1400,
    playableMidiRange: [29, 58], // F1 to Bb3
  },
  flugel_bb: {
    key: "flugel_bb",
    name: "Flugelhorn Bb (3 Pistos)",
    shortName: "FLUGEL Bb",
    specLabel: "FLUGEL Bb // 3-VALVE CONICAL",
    valves: 3,
    valveSemitones: [2, 1, 3],
    openLengthCm: 137.2,
    fundamentalMidi: 46, // Bb2 = 116.54 Hz (4.5 ft open bore)
    transposeSemitones: 2, // Written Bb treble clef = concert + 2 semitones
    partials: [2, 3, 4, 5, 6, 7, 8],
    defaultPartial: 2,
    boreType: "Conical Mellow",
    formantHz: 640,
    brightnessMax: 3200,
    playableMidiRange: [52, 82], // E3 to Bb5
  },
};

export function speedOfSound(tempC = 20) {
  return 331.3 + 0.606 * tempC;
}

export function midiToFreq(midi, a4 = 440) {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq, a4 = 440) {
  return 69 + 12 * Math.log2(freq / a4);
}

export function midiToNoteName(midi) {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const name = FLAT_NAMES[pc];
  const sharpName = SHARP_NAMES[pc];
  return {
    name,
    octave,
    label: `${name}${octave}`,
    flatLabel: `${name}${octave}`,
    sharpLabel: `${sharpName}${octave}`,
  };
}

export function getValveSlideLengths(instrumentKey) {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Unknown instrument: ${instrumentKey}`);
  return inst.valveSemitones.map((semitones, idx) => ({
    valve: idx + 1,
    semitones,
    addedCm: inst.openLengthCm * (Math.pow(2, semitones / 12) - 1),
  }));
}

function normalizeValves(valves, maxValves) {
  const set = new Set();
  if (Array.isArray(valves)) {
    for (const v of valves) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 1 && n <= maxValves) {
        set.add(n);
      }
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function computeAcousticState({
  instrumentKey = "tuba_bb",
  valves = [],
  partial,
  tempC = 20,
  naturalPhysics = true,
  a4 = 440,
} = {}) {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Unknown instrument: ${instrumentKey}`);

  const activeValves = normalizeValves(valves, inst.valves);
  const effectivePartial = partial ?? inst.defaultPartial;
  const slides = getValveSlideLengths(instrumentKey);

  let semitonesDown = 0;
  let addedLengthCm = 0;
  const valveBreakdown = slides.map((s) => {
    const active = activeValves.includes(s.valve);
    if (active) {
      semitonesDown += s.semitones;
      addedLengthCm += s.addedCm;
    }
    return {
      ...s,
      active,
    };
  });

  const openLengthCm = inst.openLengthCm;
  const totalLengthCm = openLengthCm + addedLengthCm;
  const idealLengthCm = openLengthCm * Math.pow(2, semitonesDown / 12);

  // Additive tubing length is shorter than multiplicative ideal length when >= 2 valves combine.
  const valveErrorCents =
    activeValves.length === 0 ? 0 : 1200 * Math.log2(idealLengthCm / totalLengthCm);

  // Natural 7th harmonic (7:4 ratio) sits ~31.17 cents flat relative to equal-temperament minor 7th.
  const partialErrorCents = effectivePartial === 7 ? -31.1741 : 0;

  // Ambient air temperature shifts acoustic wave speed c = 331.3 + 0.606*T relative to 20 C reference.
  const cNow = speedOfSound(tempC);
  const cRef = speedOfSound(20);
  const tempCents = 1200 * Math.log2(cNow / cRef);

  const openHarmonicMidi = Math.round(inst.fundamentalMidi + 12 * Math.log2(effectivePartial));
  const targetMidi = openHarmonicMidi - semitonesDown;
  const baseFreqHz = midiToFreq(targetMidi, a4);

  const totalCentsOffset = naturalPhysics
    ? valveErrorCents + partialErrorCents + tempCents
    : tempCents;

  const frequencyHz = baseFreqHz * Math.pow(2, totalCentsOffset / 1200);
  const wavelengthCm = (cNow * 100) / frequencyHz;

  return {
    instrumentKey,
    frequencyHz,
    baseFreqHz,
    targetMidi,
    concertNote: midiToNoteName(targetMidi),
    writtenNote: midiToNoteName(targetMidi + inst.transposeSemitones),
    partial: effectivePartial,
    valves: activeValves,
    activeValves,
    fingeringLabel: activeValves.length === 0 ? "OPEN" : activeValves.join("-"),
    openLengthCm,
    addedLengthCm,
    totalLengthCm,
    idealLengthCm,
    wavelengthCm,
    speedOfSoundMs: cNow,
    tempC,
    naturalPhysics,
    valveErrorCents,
    partialErrorCents,
    tempCents,
    totalCentsOffset,
    valveBreakdown,
  };
}

export function suggestFingering(targetMidi, instrumentKey = "tuba_bb") {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Unknown instrument: ${instrumentKey}`);

  const candidates = [];
  const totalMasks = 1 << inst.valves;

  for (const p of inst.partials) {
    for (let mask = 0; mask < totalMasks; mask++) {
      const pressed = [];
      for (let i = 0; i < inst.valves; i++) {
        if (mask & (1 << i)) pressed.push(i + 1);
      }
      const state = computeAcousticState({
        instrumentKey,
        valves: pressed,
        partial: p,
        tempC: 20,
        naturalPhysics: true,
      });
      if (state.targetMidi === targetMidi) {
        const absValveErr = Math.abs(state.valveErrorCents);
        const absTotalErr = Math.abs(state.valveErrorCents + state.partialErrorCents);
        const comfortable = p >= 2 && p <= 6 ? 0 : 1;
        candidates.push({
          partial: p,
          valves: pressed,
          fingeringLabel: state.fingeringLabel,
          valveErrorCents: state.valveErrorCents,
          partialErrorCents: state.partialErrorCents,
          totalNaturalErrorCents: state.valveErrorCents + state.partialErrorCents,
          totalLengthCm: state.totalLengthCm,
          _rank: absTotalErr * 100 + absValveErr * 10 + pressed.length * 4 + comfortable * 50 + p * 0.1,
        });
      }
    }
  }

  candidates.sort((a, b) => a._rank - b._rank);
  const cleaned = candidates.map(({ _rank, ...rest }) => rest);

  return {
    targetMidi,
    primary: cleaned[0] || null,
    alternatives: cleaned.slice(1, 5),
  };
}

/**
 * YIN fundamental frequency estimator with CMNDF and parabolic interpolation.
 */
export function detectPitchYIN(samples, sampleRate, options = {}) {
  const {
    minFreq = 40,
    maxFreq = 1200,
    threshold = 0.14,
    minRms = 0.008,
    a4 = 440,
  } = options;

  if (!samples || samples.length < 64 || !sampleRate) return null;

  let energy = 0;
  for (let i = 0; i < samples.length; i++) {
    energy += samples[i] * samples[i];
  }
  const rms = Math.sqrt(energy / samples.length);
  if (rms < minRms) return null;

  const halfSize = Math.floor(samples.length / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxTau = Math.min(halfSize - 1, Math.floor(sampleRate / minFreq));
  if (minTau >= maxTau) return null;

  const diff = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    const limit = samples.length - tau;
    for (let i = 0; i < limit; i++) {
      const delta = samples[i] - samples[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }

  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  let tauEstimate = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  // Fallback to global minimum inside valid lag window if below relaxed ceiling
  if (tauEstimate === -1) {
    let bestTau = minTau;
    let bestVal = cmnd[minTau];
    for (let tau = minTau + 1; tau <= maxTau; tau++) {
      if (cmnd[tau] < bestVal) {
        bestVal = cmnd[tau];
        bestTau = tau;
      }
    }
    if (bestVal > 0.35) return null;
    tauEstimate = bestTau;
  }

  // Parabolic interpolation around tauEstimate for sub-sample precision
  let betterTau = tauEstimate;
  if (tauEstimate > 1 && tauEstimate < maxTau) {
    const s0 = cmnd[tauEstimate - 1];
    const s1 = cmnd[tauEstimate];
    const s2 = cmnd[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-12) {
      betterTau = tauEstimate + (s2 - s0) / denom;
    }
  }

  const frequency = sampleRate / betterTau;
  if (!Number.isFinite(frequency) || frequency < minFreq || frequency > maxFreq) {
    return null;
  }

  const clarity = Math.max(0, Math.min(1, 1 - cmnd[tauEstimate]));
  const midiFloat = freqToMidi(frequency, a4);
  const nearestMidi = Math.round(midiFloat);
  const cents = (midiFloat - nearestMidi) * 100;

  return {
    frequency,
    clarity,
    rms,
    midiFloat,
    nearestMidi,
    cents,
    note: midiToNoteName(nearestMidi),
  };
}

export const DRILLS = {
  lip_slurs: {
    name: "Lip Slurs (Open Harmonics)",
    tuba_bb: [
      { midi: 34, durationMs: 650, breath: 0.72, label: "n=2 Bb1", partial: 2, forceValves: [] },
      { midi: 41, durationMs: 550, breath: 0.76, label: "n=3 F2", partial: 3, forceValves: [] },
      { midi: 46, durationMs: 550, breath: 0.80, label: "n=4 Bb2", partial: 4, forceValves: [] },
      { midi: 50, durationMs: 650, breath: 0.84, label: "n=5 D3", partial: 5, forceValves: [] },
      { midi: 46, durationMs: 550, breath: 0.78, label: "n=4 Bb2", partial: 4, forceValves: [] },
      { midi: 41, durationMs: 550, breath: 0.74, label: "n=3 F2", partial: 3, forceValves: [] },
      { midi: 34, durationMs: 900, breath: 0.70, label: "n=2 Bb1", partial: 2, forceValves: [] },
    ],
    flugel_bb: [
      { midi: 58, durationMs: 600, breath: 0.65, label: "n=2 Bb3", partial: 2, forceValves: [] },
      { midi: 65, durationMs: 520, breath: 0.70, label: "n=3 F4", partial: 3, forceValves: [] },
      { midi: 70, durationMs: 520, breath: 0.76, label: "n=4 Bb4", partial: 4, forceValves: [] },
      { midi: 74, durationMs: 600, breath: 0.82, label: "n=5 D5", partial: 5, forceValves: [] },
      { midi: 70, durationMs: 520, breath: 0.74, label: "n=4 Bb4", partial: 4, forceValves: [] },
      { midi: 65, durationMs: 520, breath: 0.68, label: "n=3 F4", partial: 3, forceValves: [] },
      { midi: 58, durationMs: 850, breath: 0.62, label: "n=2 Bb3", partial: 2, forceValves: [] },
    ],
  },
  fourth_valve_lab: {
    name: "Intonation Proof (1-3 vs 4th / 1-2 vs 3rd)",
    tuba_bb: [
      { midi: 34, durationMs: 700, breath: 0.75, label: "REF Bb1 (OPEN)", partial: 2, forceValves: [] },
      { midi: 29, durationMs: 1100, breath: 0.82, label: "F1 [1-3] SHARP", partial: 2, forceValves: [1, 3] },
      { midi: 29, durationMs: 1100, breath: 0.82, label: "F1 [4] PURE", partial: 2, forceValves: [4] },
      { midi: 36, durationMs: 1000, breath: 0.78, label: "C2 [1-3] SHARP", partial: 3, forceValves: [1, 3] },
      { midi: 36, durationMs: 1100, breath: 0.78, label: "C2 [4] PURE", partial: 3, forceValves: [4] },
      { midi: 28, durationMs: 1100, breath: 0.86, label: "E1 [1-2-3] SHARP", partial: 2, forceValves: [1, 2, 3] },
      { midi: 28, durationMs: 1200, breath: 0.86, label: "E1 [2-4] IMPROVED", partial: 2, forceValves: [2, 4] },
    ],
    flugel_bb: [
      { midi: 58, durationMs: 650, breath: 0.65, label: "REF Bb3 (OPEN)", partial: 2, forceValves: [] },
      { midi: 55, durationMs: 950, breath: 0.72, label: "G3 [1-2] +10.6c", partial: 2, forceValves: [1, 2] },
      { midi: 55, durationMs: 1000, breath: 0.72, label: "G3 [3] PURE", partial: 2, forceValves: [3] },
      { midi: 53, durationMs: 1050, breath: 0.74, label: "F3 [1-3] +30.3c", partial: 2, forceValves: [1, 3] },
      { midi: 52, durationMs: 1100, breath: 0.76, label: "E3 [1-2-3] +53.5c", partial: 2, forceValves: [1, 2, 3] },
      { midi: 58, durationMs: 900, breath: 0.68, label: "HOME Bb3 (OPEN)", partial: 2, forceValves: [] },
    ],
  },
  bb_arpeggio: {
    name: "Bb Major Orchestral Arpeggio",
    tuba_bb: [
      { midi: 34, durationMs: 520, breath: 0.78, label: "Bb1" },
      { midi: 38, durationMs: 480, breath: 0.78, label: "D2" },
      { midi: 41, durationMs: 480, breath: 0.80, label: "F2" },
      { midi: 46, durationMs: 650, breath: 0.84, label: "Bb2" },
      { midi: 50, durationMs: 480, breath: 0.82, label: "D3" },
      { midi: 46, durationMs: 480, breath: 0.78, label: "Bb2" },
      { midi: 41, durationMs: 480, breath: 0.75, label: "F2" },
      { midi: 34, durationMs: 950, breath: 0.72, label: "Bb1" },
    ],
    flugel_bb: [
      { midi: 58, durationMs: 480, breath: 0.64, label: "Bb3" },
      { midi: 62, durationMs: 440, breath: 0.68, label: "D4" },
      { midi: 65, durationMs: 440, breath: 0.72, label: "F4" },
      { midi: 70, durationMs: 620, breath: 0.78, label: "Bb4" },
      { midi: 74, durationMs: 460, breath: 0.80, label: "D5" },
      { midi: 70, durationMs: 440, breath: 0.74, label: "Bb4" },
      { midi: 65, durationMs: 440, breath: 0.70, label: "F4" },
      { midi: 58, durationMs: 900, breath: 0.62, label: "Bb3" },
    ],
  },
  solemn_chorale: {
    name: "Solemn Chorale Cadence (Eb / Bb)",
    tuba_bb: [
      { midi: 39, durationMs: 1150, breath: 0.72, label: "Eb2" },
      { midi: 38, durationMs: 1000, breath: 0.68, label: "D2" },
      { midi: 36, durationMs: 1000, breath: 0.70, label: "C2" },
      { midi: 34, durationMs: 1200, breath: 0.74, label: "Bb1" },
      { midi: 39, durationMs: 1000, breath: 0.74, label: "Eb2" },
      { midi: 41, durationMs: 1100, breath: 0.76, label: "F2" },
      { midi: 34, durationMs: 1500, breath: 0.70, label: "Bb1" },
    ],
    flugel_bb: [
      { midi: 63, durationMs: 1100, breath: 0.60, label: "Eb4" },
      { midi: 62, durationMs: 950, breath: 0.58, label: "D4" },
      { midi: 60, durationMs: 950, breath: 0.58, label: "C4" },
      { midi: 58, durationMs: 1150, breath: 0.60, label: "Bb3" },
      { midi: 63, durationMs: 950, breath: 0.62, label: "Eb4" },
      { midi: 65, durationMs: 1050, breath: 0.64, label: "F4" },
      { midi: 58, durationMs: 1450, breath: 0.58, label: "Bb3" },
    ],
  },
  chromatic_desc: {
    name: "Chromatic Piston Descent",
    tuba_bb: [
      { midi: 34, durationMs: 420, breath: 0.78, label: "Bb1 [0]" },
      { midi: 33, durationMs: 420, breath: 0.78, label: "A1 [2]" },
      { midi: 32, durationMs: 420, breath: 0.78, label: "Ab1 [1]" },
      { midi: 31, durationMs: 420, breath: 0.80, label: "G1 [1-2]" },
      { midi: 30, durationMs: 420, breath: 0.80, label: "Gb1 [2-3]" },
      { midi: 29, durationMs: 520, breath: 0.82, label: "F1 [4]" },
      { midi: 28, durationMs: 650, breath: 0.82, label: "E1 [2-4]" },
    ],
    flugel_bb: [
      { midi: 58, durationMs: 400, breath: 0.68, label: "Bb3 [0]" },
      { midi: 57, durationMs: 400, breath: 0.68, label: "A3 [2]" },
      { midi: 56, durationMs: 400, breath: 0.68, label: "Ab3 [1]" },
      { midi: 55, durationMs: 400, breath: 0.70, label: "G3 [3]" },
      { midi: 54, durationMs: 400, breath: 0.70, label: "Gb3 [2-3]" },
      { midi: 53, durationMs: 480, breath: 0.72, label: "F3 [1-3]" },
      { midi: 52, durationMs: 620, breath: 0.74, label: "E3 [1-2-3]" },
    ],
  },
};
