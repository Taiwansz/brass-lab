/**
 * BRASS LAB - Acustica Fisica de Metais e Deteccao de Altura YIN
 * Modulo ESM puro e deterministico (zero dependencias externas).
 */

const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const SOLFEGE_FLAT_NAMES = [
  "Dó",
  "Réb",
  "Ré",
  "Mib",
  "Mi",
  "Fá",
  "Solb",
  "Sol",
  "Láb",
  "Lá",
  "Sib",
  "Si",
];

export const INSTRUMENTS = {
  trompete_bb: {
    key: "trompete_bb",
    name: "Trompete Sib (3 Pistos)",
    shortName: "TROMPETE Sib",
    specLabel: "TROMPETE Sib // 3 PISTOS + 3ª BOMBA",
    valves: 3,
    valveSemitones: [2, 1, 3],
    openLengthCm: 137.2,
    fundamentalMidi: 46, // Sib2 real / Do3 escrito (pedal)
    transposeSemitones: 2, // Clave de Sol em Sib = som real + 2 semitons
    partials: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    defaultPartial: 2,
    boreType: "Cilíndrico-Cônico Brilhante",
    formantHz: 1180,
    brightnessMax: 5200,
    playableMidiRange: [46, 89], // Do3 escrito (pedal) ate Sol6 escrito (superagudo)
    chromaticFloorMidi: 52, // Mi3 real / Fa#3 escrito (1-2-3)
    hasThirdSlideTrigger: true,
    thirdSlideMaxCm: 3.5,
  },
  flugel_bb: {
    key: "flugel_bb",
    name: "Flugelhorn Sib (3 Pistos)",
    shortName: "FLUGEL Sib",
    specLabel: "FLUGEL Sib // 3 PISTOS CÔNICO",
    valves: 3,
    valveSemitones: [2, 1, 3],
    openLengthCm: 137.2,
    fundamentalMidi: 46, // Sib2 real / Do3 escrito
    transposeSemitones: 2, // Clave de Sol em Sib = som real + 2 semitons
    partials: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    defaultPartial: 2,
    boreType: "Cônico Aveludado",
    formantHz: 620,
    brightnessMax: 2900,
    playableMidiRange: [52, 84], // Mi3 real / Fa#3 escrito ate Do6 real / Re6 escrito
    chromaticFloorMidi: 52, // Mi3 real / Fa#3 escrito (1-2-3)
    hasThirdSlideTrigger: true,
    thirdSlideMaxCm: 3.5,
  },
  tuba_bb: {
    key: "tuba_bb",
    name: "Tuba Sib (4 Pistos)",
    shortName: "TUBA Sib",
    specLabel: "TUBA Sib // 4 PISTOS COMP.",
    valves: 4,
    valveSemitones: [2, 1, 3, 5],
    openLengthCm: 548.8,
    fundamentalMidi: 22, // Sib0 real = 29,135 Hz
    transposeSemitones: 0, // Som real em clave de Fa
    partials: [1, 2, 3, 4, 5, 6, 7, 8],
    defaultPartial: 2,
    boreType: "Cônico Profundo",
    formantHz: 250,
    brightnessMax: 1450,
    playableMidiRange: [28, 58], // Mi1 ate Sib3
    chromaticFloorMidi: 28,
    hasThirdSlideTrigger: false,
    thirdSlideMaxCm: 0,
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
  const solfege = SOLFEGE_FLAT_NAMES[pc];
  return {
    name,
    octave,
    label: `${name}${octave}`,
    flatLabel: `${name}${octave}`,
    sharpLabel: `${sharpName}${octave}`,
    solfege,
    labelPt: `${solfege}${octave}`,
  };
}

export function getRegisterZone(instrumentKey, targetMidi, partial) {
  if (partial === 1) return "Pedal";
  if (instrumentKey === "tuba_bb") {
    if (targetMidi <= 35) return "Grave";
    if (targetMidi <= 47) return "Médio";
    return "Agudo";
  }
  if (targetMidi <= 59) return "Grave";
  if (targetMidi <= 71) return "Médio";
  if (targetMidi <= 82) return "Agudo";
  return "Superagudo";
}

export function getValveSlideLengths(instrumentKey) {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Instrumento desconhecido: ${instrumentKey}`);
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
  instrumentKey = "trompete_bb",
  valves = [],
  partial,
  tempC = 20,
  naturalPhysics = true,
  thirdSlideCm = 0,
  a4 = 440,
} = {}) {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Instrumento desconhecido: ${instrumentKey}`);

  const activeValves = normalizeValves(valves, inst.valves);
  const effectivePartial = partial ?? inst.defaultPartial;
  const slides = getValveSlideLengths(instrumentKey);

  let semitonesDown = 0;
  let baseAddedLengthCm = 0;
  const valveBreakdown = slides.map((s) => {
    const active = activeValves.includes(s.valve);
    if (active) {
      semitonesDown += s.semitones;
      baseAddedLengthCm += s.addedCm;
    }
    return {
      ...s,
      active,
    };
  });

  const openLengthCm = inst.openLengthCm;
  const basePhysicalLengthCm = openLengthCm + baseAddedLengthCm;
  const idealLengthCm = openLengthCm * Math.pow(2, semitonesDown / 12);

  // Bomba movel do 3o pisto em formato U: puxar d cm adiciona 2 * d cm ao tubo quando o 3o pisto esta acionado.
  const thirdSlideActive = inst.hasThirdSlideTrigger && activeValves.includes(3);
  const rawSlide = Number.isFinite(Number(thirdSlideCm)) ? Number(thirdSlideCm) : 0;
  const effectiveThirdSlideCm = thirdSlideActive
    ? Math.max(0, Math.min(inst.thirdSlideMaxCm, rawSlide))
    : 0;
  const recommendedSlidePullCm = thirdSlideActive
    ? Math.max(0, Math.min(inst.thirdSlideMaxCm, (idealLengthCm - basePhysicalLengthCm) / 2))
    : 0;

  const addedLengthCm = baseAddedLengthCm + effectiveThirdSlideCm * 2;
  const totalLengthCm = openLengthCm + addedLengthCm;

  // Comprimento aditivo dos pistos fica menor que o comprimento multiplicativo ideal em combinacoes.
  const valveErrorCents =
    activeValves.length === 0 ? 0 : 1200 * Math.log2(idealLengthCm / totalLengthCm);

  // 7o harmonico natural (razao 7:4) fica ~31,17 cents abaixo da setima menor temperada.
  const partialErrorCents = effectivePartial === 7 ? -31.1741 : 0;

  // Temperatura do ar altera a velocidade do som c = 331,3 + 0,606*T em relacao a 20 C.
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
  const registerZone = getRegisterZone(instrumentKey, targetMidi, effectivePartial);
  const fingeringLabel = activeValves.length === 0 ? "OPEN" : activeValves.join("-");
  const fingeringLabelPt = activeValves.length === 0 ? "Aberto" : activeValves.join("-");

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
    fingeringLabel,
    fingeringLabelPt,
    openLengthCm,
    addedLengthCm,
    totalLengthCm,
    idealLengthCm,
    wavelengthCm,
    speedOfSoundMs: cNow,
    tempC,
    naturalPhysics,
    thirdSlideCm: effectiveThirdSlideCm,
    recommendedSlidePullCm,
    registerZone,
    valveErrorCents,
    partialErrorCents,
    tempCents,
    totalCentsOffset,
    valveBreakdown,
  };
}

export function suggestFingering(targetMidi, instrumentKey = "trompete_bb") {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Instrumento desconhecido: ${instrumentKey}`);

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
        thirdSlideCm: 0,
      });
      if (state.targetMidi === targetMidi) {
        const absValveErr = Math.abs(state.valveErrorCents);
        const absTotalErr = Math.abs(state.valveErrorCents + state.partialErrorCents);
        // Prioridade: harmonicos confortaveis (2..8) > superagudos (9..12) > pedal (1).
        const tierPenalty = p >= 2 && p <= 8 ? 0 : p >= 9 ? 1 : 2;
        candidates.push({
          partial: p,
          valves: pressed,
          fingeringLabel: state.fingeringLabel,
          fingeringLabelPt: state.fingeringLabelPt,
          valveErrorCents: state.valveErrorCents,
          partialErrorCents: state.partialErrorCents,
          totalNaturalErrorCents: state.valveErrorCents + state.partialErrorCents,
          totalLengthCm: state.totalLengthCm,
          recommendedSlidePullCm: state.recommendedSlidePullCm,
          _rank:
            tierPenalty * 10000 +
            absTotalErr * 100 +
            absValveErr * 10 +
            pressed.length * 4 +
            p * 0.1,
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
 * Estimador de frequencia fundamental YIN com CMNDF e interpolacao parabolica.
 */
export function detectPitchYIN(samples, sampleRate, options = {}) {
  const {
    minFreq = 38,
    maxFreq = 1500,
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

  // Interpolacao parabolica ao redor de tauEstimate para precisao subamostral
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
  extensao_3p: {
    name: "Extensão Real 3 Pistos (Fá#3 ao Dó6 / Pedal ao Agudo)",
    trompete_bb: [
      { midi: 46, durationMs: 850, breath: 0.72, label: "Pedal Dó3 [Aberto]", partial: 1, forceValves: [] },
      { midi: 52, durationMs: 750, breath: 0.74, label: "Fá#3 [1-2-3 + 3ª Bomba]", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 2.96 },
      { midi: 53, durationMs: 700, breath: 0.72, label: "Sol3 [1-3 + 3ª Bomba]", partial: 2, forceValves: [1, 3], thirdSlideCm: 1.59 },
      { midi: 58, durationMs: 650, breath: 0.68, label: "Dó4 [Aberto]", partial: 2, forceValves: [] },
      { midi: 65, durationMs: 600, breath: 0.72, label: "Sol4 [Aberto]", partial: 3, forceValves: [] },
      { midi: 70, durationMs: 600, breath: 0.76, label: "Dó5 [Aberto]", partial: 4, forceValves: [] },
      { midi: 74, durationMs: 580, breath: 0.80, label: "Mi5 [Aberto]", partial: 5, forceValves: [] },
      { midi: 77, durationMs: 580, breath: 0.84, label: "Sol5 [Aberto]", partial: 6, forceValves: [] },
      { midi: 82, durationMs: 750, breath: 0.88, label: "Dó6 [Aberto]", partial: 8, forceValves: [] },
      { midi: 89, durationMs: 850, breath: 0.94, label: "Sol6 Superagudo [Aberto]", partial: 12, forceValves: [] },
    ],
    flugel_bb: [
      { midi: 52, durationMs: 780, breath: 0.70, label: "Fá#3 [1-2-3 + 3ª Bomba]", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 2.96 },
      { midi: 53, durationMs: 720, breath: 0.68, label: "Sol3 [1-3 + 3ª Bomba]", partial: 2, forceValves: [1, 3], thirdSlideCm: 1.59 },
      { midi: 58, durationMs: 650, breath: 0.65, label: "Dó4 [Aberto]", partial: 2, forceValves: [] },
      { midi: 65, durationMs: 600, breath: 0.70, label: "Sol4 [Aberto]", partial: 3, forceValves: [] },
      { midi: 70, durationMs: 600, breath: 0.74, label: "Dó5 [Aberto]", partial: 4, forceValves: [] },
      { midi: 74, durationMs: 600, breath: 0.78, label: "Mi5 [Aberto]", partial: 5, forceValves: [] },
      { midi: 77, durationMs: 620, breath: 0.82, label: "Sol5 [Aberto]", partial: 6, forceValves: [] },
      { midi: 82, durationMs: 800, breath: 0.86, label: "Dó6 [Aberto]", partial: 8, forceValves: [] },
      { midi: 84, durationMs: 850, breath: 0.88, label: "Ré6 [Aberto]", partial: 9, forceValves: [] },
    ],
    tuba_bb: [
      { midi: 28, durationMs: 850, breath: 0.84, label: "Mi1 [2-4]", partial: 2, forceValves: [2, 4] },
      { midi: 29, durationMs: 800, breath: 0.82, label: "Fá1 [4]", partial: 2, forceValves: [4] },
      { midi: 34, durationMs: 700, breath: 0.76, label: "Sib1 [Aberto]", partial: 2, forceValves: [] },
      { midi: 41, durationMs: 650, breath: 0.78, label: "Fá2 [Aberto]", partial: 3, forceValves: [] },
      { midi: 46, durationMs: 650, breath: 0.80, label: "Sib2 [Aberto]", partial: 4, forceValves: [] },
      { midi: 50, durationMs: 650, breath: 0.84, label: "Ré3 [Aberto]", partial: 5, forceValves: [] },
      { midi: 53, durationMs: 700, breath: 0.86, label: "Fá3 [Aberto]", partial: 6, forceValves: [] },
      { midi: 58, durationMs: 850, breath: 0.90, label: "Sib3 [Aberto]", partial: 8, forceValves: [] },
    ],
  },
  prova_afinacao: {
    name: "Prova de Afinação (1-3 vs 3ª Bomba / 4º Pisto)",
    trompete_bb: [
      { midi: 58, durationMs: 650, breath: 0.68, label: "REF Dó4 [Aberto]", partial: 2, forceValves: [] },
      { midi: 55, durationMs: 900, breath: 0.72, label: "Lá3 [1-2] +10,6c", partial: 2, forceValves: [1, 2] },
      { midi: 55, durationMs: 950, breath: 0.72, label: "Lá3 [3] Puro", partial: 2, forceValves: [3], thirdSlideCm: 0 },
      { midi: 53, durationMs: 1050, breath: 0.76, label: "Sol3 [1-3] +30,3c", partial: 2, forceValves: [1, 3], thirdSlideCm: 0 },
      { midi: 53, durationMs: 1100, breath: 0.76, label: "Sol3 [1-3] 3ª Bomba 1,59 cm", partial: 2, forceValves: [1, 3], thirdSlideCm: 1.59 },
      { midi: 52, durationMs: 1050, breath: 0.78, label: "Fá#3 [1-2-3] +53,5c", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 0 },
      { midi: 52, durationMs: 1150, breath: 0.78, label: "Fá#3 [1-2-3] 3ª Bomba 2,96 cm", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 2.96 },
      { midi: 58, durationMs: 850, breath: 0.68, label: "Repouso Dó4 [Aberto]", partial: 2, forceValves: [] },
    ],
    flugel_bb: [
      { midi: 58, durationMs: 650, breath: 0.65, label: "REF Dó4 [Aberto]", partial: 2, forceValves: [] },
      { midi: 55, durationMs: 900, breath: 0.70, label: "Lá3 [1-2] +10,6c", partial: 2, forceValves: [1, 2] },
      { midi: 55, durationMs: 950, breath: 0.70, label: "Lá3 [3] Puro", partial: 2, forceValves: [3], thirdSlideCm: 0 },
      { midi: 53, durationMs: 1050, breath: 0.74, label: "Sol3 [1-3] +30,3c", partial: 2, forceValves: [1, 3], thirdSlideCm: 0 },
      { midi: 53, durationMs: 1100, breath: 0.74, label: "Sol3 [1-3] 3ª Bomba 1,59 cm", partial: 2, forceValves: [1, 3], thirdSlideCm: 1.59 },
      { midi: 52, durationMs: 1050, breath: 0.76, label: "Fá#3 [1-2-3] +53,5c", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 0 },
      { midi: 52, durationMs: 1150, breath: 0.76, label: "Fá#3 [1-2-3] 3ª Bomba 2,96 cm", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 2.96 },
      { midi: 58, durationMs: 850, breath: 0.65, label: "Repouso Dó4 [Aberto]", partial: 2, forceValves: [] },
    ],
    tuba_bb: [
      { midi: 34, durationMs: 700, breath: 0.75, label: "REF Sib1 [Aberto]", partial: 2, forceValves: [] },
      { midi: 29, durationMs: 1100, breath: 0.82, label: "Fá1 [1-3] +30,3c", partial: 2, forceValves: [1, 3] },
      { midi: 29, durationMs: 1100, breath: 0.82, label: "Fá1 [4] Puro", partial: 2, forceValves: [4] },
      { midi: 36, durationMs: 1000, breath: 0.78, label: "Dó2 [1-3] +30,3c", partial: 3, forceValves: [1, 3] },
      { midi: 36, durationMs: 1100, breath: 0.78, label: "Dó2 [4] Puro", partial: 3, forceValves: [4] },
      { midi: 28, durationMs: 1100, breath: 0.86, label: "Mi1 [1-2-3] +53,5c", partial: 2, forceValves: [1, 2, 3] },
      { midi: 28, durationMs: 1200, breath: 0.86, label: "Mi1 [2-4] Compensado", partial: 2, forceValves: [2, 4] },
    ],
  },
  flexibilidade: {
    name: "Flexibilidade Labial (Série Harmônica)",
    trompete_bb: [
      { midi: 58, durationMs: 580, breath: 0.68, label: "n=2 Dó4", partial: 2, forceValves: [] },
      { midi: 65, durationMs: 520, breath: 0.72, label: "n=3 Sol4", partial: 3, forceValves: [] },
      { midi: 70, durationMs: 520, breath: 0.76, label: "n=4 Dó5", partial: 4, forceValves: [] },
      { midi: 74, durationMs: 520, breath: 0.80, label: "n=5 Mi5", partial: 5, forceValves: [] },
      { midi: 77, durationMs: 600, breath: 0.84, label: "n=6 Sol5", partial: 6, forceValves: [] },
      { midi: 74, durationMs: 520, breath: 0.78, label: "n=5 Mi5", partial: 5, forceValves: [] },
      { midi: 70, durationMs: 520, breath: 0.74, label: "n=4 Dó5", partial: 4, forceValves: [] },
      { midi: 65, durationMs: 520, breath: 0.70, label: "n=3 Sol4", partial: 3, forceValves: [] },
      { midi: 58, durationMs: 850, breath: 0.66, label: "n=2 Dó4", partial: 2, forceValves: [] },
    ],
    flugel_bb: [
      { midi: 58, durationMs: 600, breath: 0.64, label: "n=2 Dó4", partial: 2, forceValves: [] },
      { midi: 65, durationMs: 520, breath: 0.68, label: "n=3 Sol4", partial: 3, forceValves: [] },
      { midi: 70, durationMs: 520, breath: 0.74, label: "n=4 Dó5", partial: 4, forceValves: [] },
      { midi: 74, durationMs: 620, breath: 0.80, label: "n=5 Mi5", partial: 5, forceValves: [] },
      { midi: 70, durationMs: 520, breath: 0.72, label: "n=4 Dó5", partial: 4, forceValves: [] },
      { midi: 65, durationMs: 520, breath: 0.68, label: "n=3 Sol4", partial: 3, forceValves: [] },
      { midi: 58, durationMs: 850, breath: 0.62, label: "n=2 Dó4", partial: 2, forceValves: [] },
    ],
    tuba_bb: [
      { midi: 34, durationMs: 650, breath: 0.72, label: "n=2 Sib1", partial: 2, forceValves: [] },
      { midi: 41, durationMs: 550, breath: 0.76, label: "n=3 Fá2", partial: 3, forceValves: [] },
      { midi: 46, durationMs: 550, breath: 0.80, label: "n=4 Sib2", partial: 4, forceValves: [] },
      { midi: 50, durationMs: 650, breath: 0.84, label: "n=5 Ré3", partial: 5, forceValves: [] },
      { midi: 46, durationMs: 550, breath: 0.78, label: "n=4 Sib2", partial: 4, forceValves: [] },
      { midi: 41, durationMs: 550, breath: 0.74, label: "n=3 Fá2", partial: 3, forceValves: [] },
      { midi: 34, durationMs: 900, breath: 0.70, label: "n=2 Sib1", partial: 2, forceValves: [] },
    ],
  },
  coral_solene: {
    name: "Coral Solene (Mib / Sib)",
    trompete_bb: [
      { midi: 63, durationMs: 1100, breath: 0.64, label: "Fá4 (Mib)" },
      { midi: 62, durationMs: 950, breath: 0.62, label: "Mi4 (Ré)" },
      { midi: 60, durationMs: 950, breath: 0.62, label: "Ré4 (Dó)" },
      { midi: 58, durationMs: 1150, breath: 0.64, label: "Dó4 (Sib)" },
      { midi: 63, durationMs: 950, breath: 0.66, label: "Fá4 (Mib)" },
      { midi: 65, durationMs: 1050, breath: 0.68, label: "Sol4 (Fá)" },
      { midi: 58, durationMs: 1450, breath: 0.62, label: "Dó4 (Sib)" },
    ],
    flugel_bb: [
      { midi: 63, durationMs: 1100, breath: 0.60, label: "Fá4 (Mib)" },
      { midi: 62, durationMs: 950, breath: 0.58, label: "Mi4 (Ré)" },
      { midi: 60, durationMs: 950, breath: 0.58, label: "Ré4 (Dó)" },
      { midi: 58, durationMs: 1150, breath: 0.60, label: "Dó4 (Sib)" },
      { midi: 63, durationMs: 950, breath: 0.62, label: "Fá4 (Mib)" },
      { midi: 65, durationMs: 1050, breath: 0.64, label: "Sol4 (Fá)" },
      { midi: 58, durationMs: 1450, breath: 0.58, label: "Dó4 (Sib)" },
    ],
    tuba_bb: [
      { midi: 39, durationMs: 1150, breath: 0.72, label: "Mib2" },
      { midi: 38, durationMs: 1000, breath: 0.68, label: "Ré2" },
      { midi: 36, durationMs: 1000, breath: 0.70, label: "Dó2" },
      { midi: 34, durationMs: 1200, breath: 0.74, label: "Sib1" },
      { midi: 39, durationMs: 1000, breath: 0.74, label: "Mib2" },
      { midi: 41, durationMs: 1100, breath: 0.76, label: "Fá2" },
      { midi: 34, durationMs: 1500, breath: 0.70, label: "Sib1" },
    ],
  },
  cromatica: {
    name: "Descida Cromática Completa",
    trompete_bb: [
      { midi: 58, durationMs: 420, breath: 0.70, label: "Dó4 [Aberto]", partial: 2, forceValves: [] },
      { midi: 57, durationMs: 420, breath: 0.70, label: "Si3 [2]", partial: 2, forceValves: [2] },
      { midi: 56, durationMs: 420, breath: 0.70, label: "Sib3 [1]", partial: 2, forceValves: [1] },
      { midi: 55, durationMs: 420, breath: 0.72, label: "Lá3 [3]", partial: 2, forceValves: [3] },
      { midi: 54, durationMs: 420, breath: 0.72, label: "Láb3 [2-3]", partial: 2, forceValves: [2, 3], thirdSlideCm: 0.77 },
      { midi: 53, durationMs: 520, breath: 0.74, label: "Sol3 [1-3 + 3ª Bomba]", partial: 2, forceValves: [1, 3], thirdSlideCm: 1.59 },
      { midi: 52, durationMs: 650, breath: 0.76, label: "Fá#3 [1-2-3 + 3ª Bomba]", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 2.96 },
    ],
    flugel_bb: [
      { midi: 58, durationMs: 420, breath: 0.66, label: "Dó4 [Aberto]", partial: 2, forceValves: [] },
      { midi: 57, durationMs: 420, breath: 0.66, label: "Si3 [2]", partial: 2, forceValves: [2] },
      { midi: 56, durationMs: 420, breath: 0.66, label: "Sib3 [1]", partial: 2, forceValves: [1] },
      { midi: 55, durationMs: 420, breath: 0.68, label: "Lá3 [3]", partial: 2, forceValves: [3] },
      { midi: 54, durationMs: 420, breath: 0.68, label: "Láb3 [2-3]", partial: 2, forceValves: [2, 3], thirdSlideCm: 0.77 },
      { midi: 53, durationMs: 520, breath: 0.70, label: "Sol3 [1-3 + 3ª Bomba]", partial: 2, forceValves: [1, 3], thirdSlideCm: 1.59 },
      { midi: 52, durationMs: 650, breath: 0.72, label: "Fá#3 [1-2-3 + 3ª Bomba]", partial: 2, forceValves: [1, 2, 3], thirdSlideCm: 2.96 },
    ],
    tuba_bb: [
      { midi: 34, durationMs: 420, breath: 0.78, label: "Sib1 [Aberto]", partial: 2, forceValves: [] },
      { midi: 33, durationMs: 420, breath: 0.78, label: "Lá1 [2]", partial: 2, forceValves: [2] },
      { midi: 32, durationMs: 420, breath: 0.78, label: "Láb1 [1]", partial: 2, forceValves: [1] },
      { midi: 31, durationMs: 420, breath: 0.80, label: "Sol1 [1-2]", partial: 2, forceValves: [1, 2] },
      { midi: 30, durationMs: 420, breath: 0.80, label: "Solb1 [2-3]", partial: 2, forceValves: [2, 3] },
      { midi: 29, durationMs: 520, breath: 0.82, label: "Fá1 [4]", partial: 2, forceValves: [4] },
      { midi: 28, durationMs: 650, breath: 0.82, label: "Mi1 [2-4]", partial: 2, forceValves: [2, 4] },
    ],
  },
};
