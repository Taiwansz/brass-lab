/**
 * BRASS LAB - Repertorio Musical Completo (12 Obras)
 * - 3 Motivos Pop Atual (JVKE — excertos de demonstracao)
 * - 9 Obras em Dominio Publico em forma multi-secao completa (45s–95s+)
 * Inclui compilador unificado para partituras importadas (.mid, .musicxml, .abc).
 */
import { INSTRUMENTS, computeAcousticState, suggestFingering } from "./acoustics.mjs";
import { computeAutoOctaveShift, foldMidiIntoRange } from "./score-importer.mjs";

const NOTE_OFFSETS = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const ARTICULATION_GATE = {
  staccato: 0.56,
  marcato: 0.78,
  legato: 0.96,
};

export function noteStrToMidi(str) {
  if (str === null || str === undefined) return null;
  const trimmed = String(str).trim();
  if (!trimmed || trimmed.toUpperCase() === "R") return null;

  const match = trimmed.match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
  if (!match) {
    throw new Error(`Nota invalida: "${str}"`);
  }
  const letter = match[1].toUpperCase();
  const acc = match[2];
  const octave = Number(match[3]);
  let pc = NOTE_OFFSETS[letter];
  if (acc === "#") pc += 1;
  else if (acc === "b") pc -= 1;

  return (octave + 1) * 12 + pc;
}

function tagSection(label, arr) {
  return arr.map((item) => {
    const [note, beats, art = "marcato", breath = 0.76] = item;
    return [note, beats, art, breath, label];
  });
}

function shiftNotesSemitones(arr, semitones) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return arr.map((item) => {
    const [note, beats, art = "marcato", breath = 0.76, section] = item;
    const midi = noteStrToMidi(note);
    if (midi === null) return ["R", beats, "rest", 0, section];
    const m = midi + semitones;
    const pc = ((m % 12) + 12) % 12;
    const oct = Math.floor(m / 12) - 1;
    return [`${names[pc]}${oct}`, beats, art, breath, section];
  });
}

function scaleBreath(arr, delta, minB = 0.45, maxB = 0.96) {
  return arr.map((item) => {
    const [note, beats, art = "marcato", breath = 0.76, section] = item;
    if (note === "R" || note === null) return [note, beats, "rest", 0, section];
    return [note, beats, art, Math.max(minB, Math.min(maxB, Number((breath + delta).toFixed(2)))), section];
  });
}

// ============================================================================
// Blocos base das 9 obras em dominio publico (formas multi-secao completas)
// ============================================================================

// 1. Hino a Alegria (Beethoven) — Exposicao + Variacao + Coda (~62s)
const HINO_A = [
  ["A4", 1, "marcato", 0.74], ["A4", 1, "marcato", 0.74], ["Bb4", 1, "marcato", 0.76], ["C5", 1, "marcato", 0.80],
  ["C5", 1, "marcato", 0.80], ["Bb4", 1, "legato", 0.76], ["A4", 1, "legato", 0.74], ["G4", 1, "legato", 0.72],
  ["F4", 1, "marcato", 0.70], ["F4", 1, "marcato", 0.70], ["G4", 1, "legato", 0.72], ["A4", 1, "legato", 0.74],
  ["A4", 1.5, "legato", 0.76], ["G4", 0.5, "legato", 0.72], ["G4", 2, "legato", 0.70],
];
const HINO_A2 = [
  ["A4", 1, "marcato", 0.76], ["A4", 1, "marcato", 0.76], ["Bb4", 1, "marcato", 0.78], ["C5", 1, "marcato", 0.82],
  ["C5", 1, "marcato", 0.82], ["Bb4", 1, "legato", 0.78], ["A4", 1, "legato", 0.76], ["G4", 1, "legato", 0.74],
  ["F4", 1, "marcato", 0.72], ["F4", 1, "marcato", 0.72], ["G4", 1, "legato", 0.74], ["A4", 1, "legato", 0.76],
  ["G4", 1.5, "legato", 0.74], ["F4", 0.5, "legato", 0.72], ["F4", 2, "legato", 0.74],
];
const HINO_B = [
  ["G4", 1, "marcato", 0.74], ["G4", 1, "marcato", 0.74], ["A4", 1, "legato", 0.76], ["F4", 1, "legato", 0.72],
  ["G4", 1, "legato", 0.74], ["A4", 0.5, "legato", 0.76], ["Bb4", 0.5, "legato", 0.78], ["A4", 1, "legato", 0.76], ["F4", 1, "legato", 0.72],
  ["G4", 1, "legato", 0.74], ["A4", 0.5, "legato", 0.76], ["Bb4", 0.5, "legato", 0.78], ["A4", 1, "legato", 0.76], ["G4", 1, "legato", 0.74],
  ["F4", 1, "legato", 0.72], ["G4", 1, "legato", 0.74], ["C4", 2, "legato", 0.70],
];
const HINO_CODA = [
  ["F4", 1, "marcato", 0.84], ["A4", 1, "marcato", 0.88], ["C5", 1, "marcato", 0.92], ["F5", 1.5, "marcato", 0.95],
  ["E5", 0.5, "legato", 0.90], ["D5", 1, "legato", 0.86], ["C5", 1, "legato", 0.84],
  ["Bb4", 1, "marcato", 0.84], ["A4", 1, "marcato", 0.86], ["G4", 1, "marcato", 0.84], ["C5", 1, "marcato", 0.90],
  ["F4", 3.0, "legato", 0.92],
];

// 2. Marcha Triunfal de Aida (Verdi) — Fanfarra + Resposta + Modulacao + Coda (~52s)
const AIDA_A = [
  ["F4", 0.333, "staccato", 0.82], ["F4", 0.333, "staccato", 0.82], ["F4", 0.333, "staccato", 0.82],
  ["Bb4", 1.5, "marcato", 0.88], ["F4", 0.5, "staccato", 0.80],
  ["Bb4", 0.5, "staccato", 0.84], ["D5", 0.5, "marcato", 0.88], ["F5", 1.5, "marcato", 0.92], ["R", 0.5],
  ["D5", 0.333, "staccato", 0.84], ["Eb5", 0.333, "staccato", 0.84], ["F5", 0.333, "staccato", 0.86],
  ["Eb5", 0.5, "marcato", 0.82], ["C5", 0.5, "marcato", 0.80], ["D5", 1.0, "marcato", 0.84], ["Bb4", 1.0, "marcato", 0.82],
];
const AIDA_B = [
  ["F4", 0.333, "staccato", 0.80], ["F4", 0.333, "staccato", 0.80], ["F4", 0.333, "staccato", 0.80],
  ["Bb4", 1.0, "marcato", 0.86], ["D5", 1.0, "marcato", 0.88],
  ["F5", 0.333, "staccato", 0.90], ["F5", 0.333, "staccato", 0.90], ["F5", 0.333, "staccato", 0.92],
  ["Eb5", 0.5, "marcato", 0.86], ["D5", 0.5, "marcato", 0.84], ["C5", 0.5, "marcato", 0.82], ["D5", 0.5, "marcato", 0.84],
  ["Eb5", 1.0, "marcato", 0.86], ["C5", 0.5, "staccato", 0.82], ["A4", 0.5, "staccato", 0.80], ["Bb4", 1.5, "marcato", 0.88], ["R", 0.5],
];
const AIDA_C = [
  ["Bb4", 0.5, "staccato", 0.82], ["Bb4", 0.5, "staccato", 0.82], ["C5", 0.5, "staccato", 0.84], ["D5", 0.5, "marcato", 0.88],
  ["Eb5", 1.0, "marcato", 0.90], ["D5", 0.5, "staccato", 0.86], ["C5", 0.5, "staccato", 0.84],
  ["D5", 1.0, "marcato", 0.88], ["Bb4", 0.5, "staccato", 0.82], ["G4", 0.5, "staccato", 0.80],
  ["A4", 0.333, "staccato", 0.82], ["Bb4", 0.333, "staccato", 0.84], ["C5", 0.333, "staccato", 0.86],
  ["D5", 1.0, "marcato", 0.88], ["F4", 1.0, "marcato", 0.82],
];
const AIDA_CODA = [
  ["Bb4", 0.333, "staccato", 0.88], ["Bb4", 0.333, "staccato", 0.88], ["Bb4", 0.333, "staccato", 0.88],
  ["D5", 0.5, "marcato", 0.90], ["F5", 0.5, "marcato", 0.92], ["Bb5", 1.5, "marcato", 0.96], ["R", 0.5],
  ["F5", 0.5, "marcato", 0.92], ["D5", 0.5, "marcato", 0.88], ["F5", 0.5, "marcato", 0.92], ["Bb4", 2.5, "marcato", 0.95],
];

// 3. Abertura Guilherme Tell (Rossini) — Chamada + Galope A + Episodio B + A' + Coda (~50s)
const TELL_CALL = [
  ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
  ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
  ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.80], ["Eb4", 0.5, "marcato", 0.84], ["F4", 0.5, "marcato", 0.86], ["G4", 0.5, "marcato", 0.88],
];
const TELL_A = [
  ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
  ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
  ["G4", 0.5, "staccato", 0.86], ["F4", 0.5, "staccato", 0.84], ["Eb4", 0.5, "staccato", 0.82], ["D4", 0.5, "staccato", 0.80],
  ["Eb4", 0.5, "staccato", 0.84], ["F4", 0.5, "staccato", 0.86], ["G4", 0.5, "staccato", 0.88], ["Bb4", 0.5, "marcato", 0.90],
  ["C5", 0.5, "marcato", 0.92], ["Bb4", 0.5, "staccato", 0.88], ["G4", 0.5, "staccato", 0.84], ["F4", 0.5, "staccato", 0.82],
  ["Eb4", 1.0, "marcato", 0.88], ["R", 0.5],
];
const TELL_B = [
  ["G4", 0.25, "staccato", 0.82], ["G4", 0.25, "staccato", 0.82], ["G4", 0.5, "staccato", 0.86],
  ["Ab4", 0.25, "staccato", 0.84], ["G4", 0.25, "staccato", 0.82], ["F4", 0.5, "staccato", 0.80],
  ["Eb4", 0.5, "staccato", 0.82], ["G4", 0.5, "staccato", 0.86], ["Bb4", 0.5, "marcato", 0.90], ["Eb5", 0.5, "marcato", 0.92],
  ["D5", 0.5, "staccato", 0.90], ["C5", 0.5, "staccato", 0.88], ["Bb4", 0.5, "staccato", 0.86], ["Ab4", 0.5, "staccato", 0.84],
  ["G4", 0.5, "staccato", 0.82], ["F4", 0.5, "staccato", 0.80], ["Eb4", 0.5, "marcato", 0.84], ["F4", 0.5, "marcato", 0.86],
  ["G4", 0.5, "staccato", 0.88], ["Bb4", 0.5, "staccato", 0.90], ["Ab4", 0.5, "staccato", 0.86], ["F4", 0.5, "staccato", 0.82],
  ["Eb4", 1.0, "marcato", 0.88], ["R", 0.5],
];
const TELL_CODA = [
  ["Eb4", 0.25, "staccato", 0.88], ["G4", 0.25, "staccato", 0.90], ["Bb4", 0.5, "marcato", 0.92],
  ["Eb5", 0.25, "staccato", 0.92], ["D5", 0.25, "staccato", 0.90], ["C5", 0.25, "staccato", 0.88], ["Bb4", 0.25, "staccato", 0.88],
  ["Eb5", 0.5, "marcato", 0.94], ["Bb4", 0.5, "staccato", 0.90], ["G4", 0.5, "staccato", 0.88], ["Bb4", 0.5, "marcato", 0.90],
  ["Eb5", 0.5, "marcato", 0.95], ["Eb5", 0.5, "marcato", 0.95], ["Eb4", 2.0, "marcato", 0.96],
];

// 4. Sinfonia do Novo Mundo - Largo (Dvorak) — Tema A + B + A' + Coda (~78s)
const NOVO_A = [
  ["G4", 0.75, "legato", 0.62], ["Bb4", 0.25, "legato", 0.66], ["Bb4", 1.5, "legato", 0.70],
  ["G4", 0.75, "legato", 0.64], ["F4", 0.25, "legato", 0.60], ["Eb4", 1.5, "legato", 0.64],
  ["F4", 0.75, "legato", 0.62], ["G4", 0.25, "legato", 0.66], ["Bb4", 0.75, "legato", 0.72], ["G4", 0.25, "legato", 0.66],
  ["F4", 2.0, "legato", 0.64],
  ["G4", 0.75, "legato", 0.64], ["Bb4", 0.25, "legato", 0.68], ["Bb4", 1.5, "legato", 0.72],
  ["G4", 0.75, "legato", 0.66], ["F4", 0.25, "legato", 0.60], ["Eb4", 1.5, "legato", 0.64],
  ["F4", 0.75, "legato", 0.62], ["G4", 0.25, "legato", 0.66], ["F4", 0.75, "legato", 0.62], ["Eb4", 0.25, "legato", 0.58],
  ["Eb4", 2.0, "legato", 0.60],
];
const NOVO_B = [
  ["C5", 1.0, "legato", 0.70], ["Eb5", 1.0, "legato", 0.76], ["D5", 1.0, "legato", 0.74], ["Bb4", 1.0, "legato", 0.68],
  ["C5", 0.75, "legato", 0.72], ["Bb4", 0.25, "legato", 0.68], ["G4", 2.0, "legato", 0.64],
  ["Ab4", 1.0, "legato", 0.66], ["C5", 1.0, "legato", 0.74], ["Bb4", 1.0, "legato", 0.72], ["G4", 1.0, "legato", 0.66],
  ["F4", 2.0, "legato", 0.60], ["R", 0.5],
];
const NOVO_CODA = [
  ["G4", 1.0, "legato", 0.60], ["F4", 1.0, "legato", 0.56], ["Eb4", 3.0, "legato", 0.52],
];

// 5. Assim Falou Zaratustra (Strauss) — 3 Chamadas Cosmicas + Climax (~56s)
const ZARA_1 = [
  ["C4", 2.25, "marcato", 0.78], ["R", 0.25],
  ["G4", 2.25, "marcato", 0.84], ["R", 0.25],
  ["C5", 3.5, "marcato", 0.90],
  ["E5", 0.75, "legato", 0.94], ["Eb5", 3.25, "marcato", 0.88], ["R", 0.5],
];
const ZARA_2 = [
  ["C4", 2.25, "marcato", 0.82], ["R", 0.25],
  ["G4", 2.25, "marcato", 0.88], ["R", 0.25],
  ["C5", 3.5, "marcato", 0.92],
  ["Eb5", 0.75, "legato", 0.90], ["E5", 3.5, "marcato", 0.96], ["R", 0.5],
];
const ZARA_3 = [
  ["C4", 1.5, "marcato", 0.86], ["G4", 1.5, "marcato", 0.90], ["C5", 2.0, "marcato", 0.94],
  ["D5", 0.75, "legato", 0.92], ["E5", 1.25, "marcato", 0.96], ["F5", 1.0, "marcato", 0.95], ["G5", 2.0, "marcato", 0.98],
  ["C5", 1.0, "marcato", 0.94], ["E5", 1.0, "marcato", 0.96], ["G5", 1.5, "marcato", 0.98], ["C5", 3.5, "legato", 0.96],
];

// 6. Na Gruta do Rei da Montanha (Grieg) — 4 Ciclos em crescendo (~62s)
const GRUTA_CORE = [
  ["D4", 0.5, "staccato", 0.62], ["E4", 0.5, "staccato", 0.64], ["F4", 0.5, "staccato", 0.66], ["G4", 0.5, "staccato", 0.68],
  ["A4", 0.5, "staccato", 0.70], ["F4", 0.5, "staccato", 0.66], ["A4", 1.0, "marcato", 0.72],
  ["G#4", 0.5, "staccato", 0.68], ["E4", 0.5, "staccato", 0.64], ["G#4", 1.0, "marcato", 0.70],
  ["G4", 0.5, "staccato", 0.68], ["Eb4", 0.5, "staccato", 0.64], ["G4", 1.0, "marcato", 0.70],
  ["D4", 0.5, "staccato", 0.66], ["E4", 0.5, "staccato", 0.68], ["F4", 0.5, "staccato", 0.70], ["G4", 0.5, "staccato", 0.72],
  ["A4", 0.5, "staccato", 0.74], ["F4", 0.5, "staccato", 0.70], ["A4", 0.5, "staccato", 0.76], ["D5", 0.5, "marcato", 0.80],
  ["C5", 0.5, "staccato", 0.76], ["A4", 0.5, "staccato", 0.72], ["F4", 0.5, "staccato", 0.68], ["A4", 0.5, "staccato", 0.72],
  ["C5", 1.5, "marcato", 0.78], ["R", 0.5],
];
const GRUTA_BRIDGE = [
  ["A4", 0.5, "staccato", 0.82], ["Bb4", 0.5, "staccato", 0.84], ["C5", 0.5, "staccato", 0.86], ["D5", 0.5, "staccato", 0.88],
  ["E5", 0.5, "staccato", 0.90], ["C5", 0.5, "staccato", 0.86], ["E5", 1.0, "marcato", 0.92],
  ["D#5", 0.5, "staccato", 0.88], ["B4", 0.5, "staccato", 0.84], ["D#5", 1.0, "marcato", 0.90],
  ["D5", 0.5, "staccato", 0.88], ["Bb4", 0.5, "staccato", 0.84], ["D5", 1.0, "marcato", 0.90],
  ["A4", 0.5, "staccato", 0.84], ["C5", 0.5, "staccato", 0.86], ["D5", 0.5, "staccato", 0.88], ["E5", 0.5, "staccato", 0.90],
  ["F5", 1.0, "marcato", 0.94], ["D5", 0.5, "staccato", 0.90], ["A4", 0.5, "staccato", 0.86], ["D5", 1.5, "marcato", 0.94], ["R", 0.5],
];
const GRUTA_FINALE = [
  ["D4", 0.5, "staccato", 0.92], ["R", 0.5], ["D5", 0.5, "marcato", 0.95], ["R", 0.5],
  ["A4", 0.5, "staccato", 0.92], ["D5", 0.5, "staccato", 0.94], ["F5", 0.5, "marcato", 0.96], ["D5", 2.0, "marcato", 0.98],
];

// 7. When the Saints Go Marching In — Chorus 1 + Chorus 2 + Shout Chorus (~56s)
const SAINTS_C1 = [
  ["F4", 0.5, "marcato", 0.78], ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82], ["C5", 2.5, "legato", 0.86],
  ["F4", 0.5, "marcato", 0.78], ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82], ["C5", 2.5, "legato", 0.86],
  ["F4", 0.5, "marcato", 0.78], ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82],
  ["C5", 1.0, "marcato", 0.86], ["A4", 1.0, "marcato", 0.82], ["F4", 1.0, "marcato", 0.78], ["A4", 1.0, "marcato", 0.82], ["G4", 2.0, "legato", 0.78],
  ["A4", 0.5, "marcato", 0.80], ["A4", 0.5, "marcato", 0.80], ["G4", 0.5, "marcato", 0.78], ["F4", 1.5, "legato", 0.76],
  ["F4", 0.5, "marcato", 0.78], ["A4", 1.0, "marcato", 0.82], ["C5", 1.0, "marcato", 0.86], ["C5", 0.5, "staccato", 0.84], ["Bb4", 2.0, "legato", 0.82],
  ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82], ["C5", 1.0, "marcato", 0.86], ["A4", 1.0, "marcato", 0.82], ["F4", 1.0, "marcato", 0.78], ["G4", 1.0, "marcato", 0.80], ["F4", 2.0, "legato", 0.82],
];
const SAINTS_SOLO = [
  ["F4", 0.5, "staccato", 0.82], ["G4", 0.5, "staccato", 0.84], ["A4", 0.5, "staccato", 0.86], ["C5", 0.5, "marcato", 0.88], ["D5", 1.0, "legato", 0.90], ["C5", 0.5, "staccato", 0.86], ["R", 0.5],
  ["F4", 0.5, "staccato", 0.82], ["A4", 0.5, "staccato", 0.86], ["Bb4", 0.5, "staccato", 0.88], ["C5", 1.0, "marcato", 0.92], ["Eb5", 0.5, "marcato", 0.94], ["D5", 0.5, "staccato", 0.90], ["C5", 0.5, "staccato", 0.88],
  ["A4", 0.5, "staccato", 0.84], ["C5", 0.5, "staccato", 0.88], ["D5", 0.5, "staccato", 0.90], ["F5", 1.0, "marcato", 0.94], ["D5", 0.5, "staccato", 0.90], ["C5", 0.5, "staccato", 0.88], ["Bb4", 0.5, "staccato", 0.86],
  ["A4", 1.0, "marcato", 0.86], ["G4", 0.5, "staccato", 0.82], ["F4", 1.5, "legato", 0.84], ["R", 0.5],
  ["A4", 0.5, "marcato", 0.86], ["Bb4", 0.5, "marcato", 0.88], ["C5", 0.5, "marcato", 0.90], ["D5", 0.5, "marcato", 0.92], ["F5", 1.5, "marcato", 0.96], ["C5", 0.5, "staccato", 0.90],
  ["D5", 0.5, "staccato", 0.90], ["C5", 0.5, "staccato", 0.88], ["Bb4", 0.5, "staccato", 0.86], ["A4", 0.5, "staccato", 0.84], ["G4", 0.5, "staccato", 0.82], ["F4", 2.0, "marcato", 0.92],
];

// 8. Tico-Tico no Fuba (Zequinha de Abreu) — Forma Rondo A -> B -> A -> C -> Coda (~72s)
const TICO_A = [
  ["E5", 0.5, "staccato", 0.78], ["D#5", 0.5, "staccato", 0.76], ["E5", 0.5, "staccato", 0.80],
  ["F5", 0.5, "staccato", 0.82], ["E5", 0.5, "legato", 0.80], ["A5", 1.0, "marcato", 0.88], ["R", 0.5],
  ["E5", 0.5, "staccato", 0.78], ["D#5", 0.5, "staccato", 0.76], ["E5", 0.5, "staccato", 0.80],
  ["F5", 0.5, "staccato", 0.82], ["E5", 0.5, "legato", 0.80], ["A5", 1.0, "marcato", 0.88], ["R", 0.5],
  ["E5", 0.5, "staccato", 0.78], ["D#5", 0.5, "staccato", 0.76], ["E5", 0.5, "staccato", 0.80],
  ["F5", 0.5, "staccato", 0.82], ["E5", 0.5, "legato", 0.80], ["C5", 0.5, "staccato", 0.76],
  ["B4", 0.5, "staccato", 0.74], ["A4", 0.5, "staccato", 0.72], ["G#4", 0.5, "staccato", 0.72], ["A4", 0.5, "marcato", 0.76],
  ["B4", 1.0, "marcato", 0.78], ["D5", 0.5, "staccato", 0.80], ["R", 0.5],
  ["B4", 0.5, "staccato", 0.74], ["C5", 0.5, "staccato", 0.76], ["D5", 0.5, "staccato", 0.80],
  ["E5", 1.0, "marcato", 0.84], ["F5", 0.5, "staccato", 0.82], ["E5", 0.5, "staccato", 0.80], ["D5", 0.5, "staccato", 0.78],
  ["C5", 0.5, "staccato", 0.76], ["B4", 0.5, "staccato", 0.74], ["A4", 0.5, "staccato", 0.72], ["G#4", 0.5, "staccato", 0.72], ["A4", 1.5, "marcato", 0.80], ["R", 0.5],
];
const TICO_B = [
  ["C#5", 0.5, "staccato", 0.78], ["E5", 0.5, "staccato", 0.82], ["A5", 0.5, "marcato", 0.88], ["G#5", 0.5, "staccato", 0.86],
  ["F#5", 0.5, "staccato", 0.84], ["E5", 0.5, "staccato", 0.80], ["D5", 0.5, "staccato", 0.78], ["C#5", 0.5, "staccato", 0.76],
  ["B4", 0.5, "staccato", 0.74], ["D5", 0.5, "staccato", 0.78], ["F#5", 0.5, "marcato", 0.84], ["E5", 0.5, "staccato", 0.80],
  ["D5", 0.5, "staccato", 0.78], ["C#5", 0.5, "staccato", 0.76], ["B4", 1.0, "marcato", 0.78], ["R", 0.5],
  ["E5", 0.5, "staccato", 0.82], ["D#5", 0.5, "staccato", 0.80], ["E5", 0.5, "staccato", 0.82], ["G#5", 0.5, "marcato", 0.88],
  ["F#5", 0.5, "staccato", 0.84], ["E5", 0.5, "staccato", 0.80], ["D5", 0.5, "staccato", 0.78], ["B4", 0.5, "staccato", 0.74],
  ["A4", 0.5, "staccato", 0.74], ["C#5", 0.5, "staccato", 0.78], ["E5", 0.5, "marcato", 0.84], ["A4", 1.5, "marcato", 0.82], ["R", 0.5],
];
const TICO_C = [
  ["C5", 0.5, "staccato", 0.78], ["D5", 0.5, "staccato", 0.80], ["E5", 0.5, "staccato", 0.82], ["G5", 1.0, "marcato", 0.88],
  ["F5", 0.5, "staccato", 0.84], ["E5", 0.5, "staccato", 0.82], ["D5", 0.5, "staccato", 0.78],
  ["C5", 0.5, "staccato", 0.76], ["E5", 0.5, "staccato", 0.80], ["G5", 0.5, "marcato", 0.88], ["A5", 1.0, "marcato", 0.92],
  ["G5", 0.5, "staccato", 0.86], ["F5", 0.5, "staccato", 0.82], ["E5", 0.5, "staccato", 0.80],
  ["D5", 0.5, "staccato", 0.78], ["F5", 0.5, "staccato", 0.82], ["A5", 0.5, "marcato", 0.90], ["G5", 0.5, "staccato", 0.86],
  ["F5", 0.5, "staccato", 0.82], ["E5", 0.5, "staccato", 0.80], ["D5", 0.5, "staccato", 0.78], ["B4", 0.5, "staccato", 0.74],
  ["C5", 0.5, "marcato", 0.80], ["G4", 0.5, "staccato", 0.74], ["C5", 1.5, "marcato", 0.84], ["R", 0.5],
];

// 9. The Entertainer (Scott Joplin) — Intro + Strain A + Strain B + Retorno (~58s)
const ENT_INTRO = [
  ["D5", 0.25, "staccato", 0.74], ["E5", 0.25, "staccato", 0.76], ["C5", 0.25, "staccato", 0.74], ["A4", 0.5, "staccato", 0.72],
  ["B4", 0.25, "staccato", 0.72], ["G4", 0.5, "staccato", 0.70],
  ["D4", 0.25, "staccato", 0.68], ["E4", 0.25, "staccato", 0.70], ["C4", 0.5, "marcato", 0.72], ["R", 0.5],
];
const ENT_A = [
  ["D4", 0.25, "staccato", 0.72], ["D#4", 0.25, "staccato", 0.74], ["E4", 0.25, "staccato", 0.76], ["C5", 0.5, "marcato", 0.84],
  ["E4", 0.25, "staccato", 0.76], ["C5", 0.5, "marcato", 0.84], ["E4", 0.25, "staccato", 0.76], ["C5", 1.25, "legato", 0.86], ["R", 0.25],
  ["C5", 0.25, "staccato", 0.82], ["D5", 0.25, "staccato", 0.84], ["D#5", 0.25, "staccato", 0.86], ["E5", 0.25, "staccato", 0.88],
  ["C5", 0.25, "staccato", 0.82], ["D5", 0.25, "staccato", 0.84], ["E5", 0.5, "marcato", 0.88], ["B4", 0.25, "staccato", 0.78], ["D5", 0.5, "marcato", 0.84], ["C5", 1.0, "marcato", 0.84], ["R", 0.5],
  ["D4", 0.25, "staccato", 0.72], ["D#4", 0.25, "staccato", 0.74], ["E4", 0.25, "staccato", 0.76], ["C5", 0.5, "marcato", 0.84],
  ["E4", 0.25, "staccato", 0.76], ["C5", 0.5, "marcato", 0.84], ["E4", 0.25, "staccato", 0.76], ["C5", 1.25, "legato", 0.86], ["R", 0.25],
  ["A4", 0.25, "staccato", 0.76], ["G4", 0.25, "staccato", 0.74], ["F#4", 0.25, "staccato", 0.74], ["A4", 0.25, "staccato", 0.78],
  ["C5", 0.25, "staccato", 0.84], ["E5", 0.5, "marcato", 0.88], ["D5", 0.25, "staccato", 0.84], ["C5", 0.25, "staccato", 0.82], ["A4", 0.25, "staccato", 0.78], ["D5", 1.0, "marcato", 0.86], ["R", 0.5],
];
const ENT_B = [
  ["E5", 0.5, "marcato", 0.88], ["G5", 0.5, "marcato", 0.90], ["E5", 0.25, "staccato", 0.86], ["C5", 0.25, "staccato", 0.82],
  ["D5", 0.5, "marcato", 0.84], ["F5", 0.5, "marcato", 0.88], ["D5", 0.25, "staccato", 0.84], ["B4", 0.25, "staccato", 0.80],
  ["C5", 0.5, "marcato", 0.84], ["E5", 0.5, "marcato", 0.88], ["G5", 0.5, "marcato", 0.92], ["E5", 0.5, "staccato", 0.86],
  ["D5", 0.5, "staccato", 0.84], ["C5", 0.5, "staccato", 0.82], ["B4", 0.5, "staccato", 0.78], ["G4", 0.5, "staccato", 0.74],
  ["A4", 0.5, "staccato", 0.78], ["C5", 0.5, "staccato", 0.82], ["E5", 0.5, "marcato", 0.88], ["D5", 0.5, "staccato", 0.84],
  ["C5", 0.5, "staccato", 0.82], ["B4", 0.5, "staccato", 0.78], ["A4", 0.5, "staccato", 0.76], ["G4", 0.5, "staccato", 0.74],
  ["C5", 0.5, "marcato", 0.84], ["G4", 0.5, "staccato", 0.76], ["E4", 0.5, "staccato", 0.74], ["C5", 1.5, "marcato", 0.86], ["R", 0.5],
];

// ============================================================================
// Blocos base dos 5 Hinos Completos do Hinario 5 CCB (melodias em dominio publico)
// ============================================================================

// Hino 374 CCB - "Santo! Santo! Santo!" (Nicaea - J. B. Dykes, 1861, Mib maior)
const CCB_374_STROFA = [
  ["Eb4", 1, "marcato", 0.72], ["Eb4", 1, "marcato", 0.72], ["G4", 1, "marcato", 0.76], ["G4", 1, "marcato", 0.76],
  ["Bb4", 2, "legato", 0.80], ["Bb4", 2, "legato", 0.80],
  ["C5", 2, "legato", 0.84], ["C5", 1, "marcato", 0.84], ["C5", 1, "marcato", 0.84],
  ["Bb4", 2, "legato", 0.80], ["G4", 2, "legato", 0.76],
  ["Bb4", 1.5, "legato", 0.80], ["Bb4", 0.5, "marcato", 0.80], ["Bb4", 1, "marcato", 0.82], ["Bb4", 1, "marcato", 0.82],
  ["Eb5", 2, "legato", 0.88], ["D5", 1, "legato", 0.85], ["C5", 1, "legato", 0.82],
  ["Bb4", 1, "legato", 0.80], ["A4", 1, "legato", 0.78], ["Bb4", 1, "legato", 0.80], ["C5", 1, "legato", 0.82],
  ["Bb4", 3.5, "legato", 0.80], ["R", 0.5],
  ["Eb4", 1, "marcato", 0.74], ["Eb4", 1, "marcato", 0.74], ["G4", 1, "marcato", 0.78], ["G4", 1, "marcato", 0.78],
  ["Bb4", 2, "legato", 0.82], ["Bb4", 2, "legato", 0.82],
  ["C5", 2, "legato", 0.86], ["C5", 1, "marcato", 0.86], ["C5", 1, "marcato", 0.86],
  ["Bb4", 2, "legato", 0.82], ["Bb4", 2, "legato", 0.80],
  ["Eb5", 2, "legato", 0.90], ["Bb4", 1, "legato", 0.84], ["Bb4", 1, "legato", 0.84],
  ["C5", 2, "legato", 0.86], ["G4", 2, "legato", 0.78],
  ["Ab4", 1, "legato", 0.78], ["F4", 1, "legato", 0.74], ["F4", 2, "legato", 0.74],
  ["Eb4", 3.5, "legato", 0.76], ["R", 0.5],
];

// Hino 375 CCB - "A paz Eu vos deixo" (Ville du Havre - P. P. Bliss, 1876, Do maior)
const CCB_375_STROFA = [
  ["G4", 1, "legato", 0.72],
  ["G4", 2, "legato", 0.74], ["F4", 1, "legato", 0.70], ["E4", 1, "legato", 0.68],
  ["E4", 2, "legato", 0.68], ["D4", 1, "legato", 0.64], ["E4", 1, "legato", 0.68],
  ["F4", 1, "legato", 0.70], ["A4", 1, "legato", 0.76], ["G4", 1, "legato", 0.74], ["F4", 1, "legato", 0.70],
  ["E4", 3, "legato", 0.70], ["G4", 1, "legato", 0.74],
  ["C5", 2, "legato", 0.84], ["B4", 1, "legato", 0.80], ["A4", 1, "legato", 0.78],
  ["A4", 2, "legato", 0.78], ["G4", 1, "legato", 0.74], ["F#4", 1, "legato", 0.72],
  ["G4", 3, "legato", 0.76], ["G4", 1, "legato", 0.76],
  ["C5", 2, "legato", 0.86], ["C5", 1, "marcato", 0.84], ["B4", 1, "legato", 0.82],
  ["A4", 2, "legato", 0.80], ["A4", 1, "marcato", 0.80], ["A4", 1, "marcato", 0.80],
  ["D5", 2, "legato", 0.88], ["D5", 1, "marcato", 0.86], ["C5", 1, "legato", 0.84],
  ["B4", 2, "legato", 0.82], ["G4", 1, "legato", 0.76], ["G4", 1, "legato", 0.76],
  ["C5", 2, "legato", 0.86], ["C5", 1, "marcato", 0.86], ["C5", 1, "marcato", 0.86],
  ["C5", 2, "legato", 0.86], ["B4", 1, "legato", 0.82], ["C5", 1, "legato", 0.86],
  ["C5", 3, "legato", 0.84], ["R", 1],
];
const CCB_375_CORO = [
  ["G4", 1.5, "legato", 0.78], ["G4", 0.5, "legato", 0.76], ["G4", 3, "legato", 0.80], ["R", 1],
  ["G4", 1.5, "legato", 0.78], ["G4", 0.5, "legato", 0.76], ["G4", 2.5, "legato", 0.82],
  ["E4", 0.5, "legato", 0.72], ["G4", 0.5, "legato", 0.76],
  ["A4", 2, "legato", 0.82], ["A4", 1, "marcato", 0.82], ["C5", 1, "legato", 0.86],
  ["C5", 2, "legato", 0.86], ["B4", 1, "legato", 0.82], ["C5", 1, "legato", 0.86],
  ["C5", 3.5, "legato", 0.84], ["R", 0.5],
];

// Hino 248 CCB - "Gloria! Aleluia! Sinto Jesus" (Assurance - P. P. Knapp, 1873, Re maior)
const CCB_248_STROFA = [
  ["F#4", 0.5, "legato", 0.70], ["E4", 0.5, "legato", 0.68], ["D4", 0.5, "legato", 0.66],
  ["A4", 1.5, "legato", 0.76], ["A4", 0.5, "marcato", 0.76], ["G4", 0.5, "legato", 0.72], ["A4", 0.5, "legato", 0.76],
  ["B4", 1.0, "legato", 0.80], ["A4", 2.0, "legato", 0.78], ["R", 0.5],
  ["A4", 0.5, "legato", 0.76], ["A4", 0.5, "legato", 0.76],
  ["D5", 1.5, "legato", 0.86], ["C#5", 0.5, "legato", 0.82], ["B4", 1.0, "legato", 0.80],
  ["B4", 0.5, "legato", 0.80], ["A#4", 0.5, "legato", 0.78], ["B4", 1.0, "legato", 0.80],
  ["C#5", 2.5, "legato", 0.84], ["R", 0.5],
  ["F#4", 0.5, "legato", 0.72], ["E4", 0.5, "legato", 0.68], ["D4", 0.5, "legato", 0.66],
  ["A4", 1.5, "legato", 0.78], ["A4", 0.5, "marcato", 0.78], ["G4", 0.5, "legato", 0.74], ["A4", 0.5, "legato", 0.78],
  ["B4", 1.0, "legato", 0.80], ["A4", 2.0, "legato", 0.78], ["R", 0.5],
  ["A4", 0.5, "legato", 0.78], ["D5", 0.5, "legato", 0.84],
  ["E5", 1.0, "legato", 0.88], ["D5", 0.5, "legato", 0.84], ["C#5", 1.0, "legato", 0.82],
  ["D5", 0.5, "legato", 0.84], ["C#5", 0.5, "legato", 0.82], ["B4", 1.0, "legato", 0.78],
  ["A4", 2.5, "legato", 0.76], ["R", 0.5],
];
const CCB_248_CORO = [
  ["A4", 0.5, "marcato", 0.80], ["D5", 0.5, "marcato", 0.86],
  ["F#5", 1.5, "legato", 0.92], ["E5", 0.5, "legato", 0.88], ["D5", 1.0, "legato", 0.84],
  ["B4", 1.0, "legato", 0.80], ["G4", 0.5, "legato", 0.74], ["A4", 1.5, "legato", 0.80], ["R", 0.5],
  ["A4", 0.5, "marcato", 0.80], ["D5", 0.5, "marcato", 0.86],
  ["F#5", 1.5, "legato", 0.92], ["E5", 0.5, "legato", 0.88], ["D5", 1.0, "legato", 0.84],
  ["C#5", 1.0, "legato", 0.82], ["B4", 0.5, "legato", 0.78], ["C#5", 1.0, "legato", 0.82],
  ["A4", 2.0, "legato", 0.78], ["R", 0.5],
  ["A4", 0.5, "marcato", 0.80], ["D5", 0.5, "marcato", 0.86],
  ["F#5", 1.5, "legato", 0.92], ["E5", 0.5, "legato", 0.88], ["D5", 1.0, "legato", 0.84],
  ["B4", 1.0, "legato", 0.80], ["G4", 0.5, "legato", 0.74], ["A4", 1.5, "legato", 0.80], ["R", 0.5],
  ["A4", 0.5, "marcato", 0.80], ["D5", 0.5, "marcato", 0.86],
  ["E5", 1.0, "legato", 0.88], ["D5", 0.5, "legato", 0.84], ["C#5", 1.0, "legato", 0.82],
  ["D5", 0.5, "legato", 0.84], ["C#5", 0.5, "legato", 0.82], ["E5", 1.0, "legato", 0.88],
  ["D5", 2.5, "legato", 0.86], ["R", 0.5],
];

// Hino 433 CCB - "Na santa escola" (Bethany - L. Mason, 1856, Sib maior)
const CCB_433_STROFA = [
  ["D5", 2, "legato", 0.82], ["C5", 1.5, "legato", 0.78], ["Bb4", 0.5, "legato", 0.76],
  ["Bb4", 1, "legato", 0.76], ["G4", 1, "legato", 0.70], ["G4", 2, "legato", 0.70],
  ["F4", 2, "legato", 0.68], ["Bb4", 1.5, "legato", 0.76], ["D5", 0.5, "legato", 0.82],
  ["C5", 3.5, "legato", 0.78], ["R", 0.5],
  ["D5", 2, "legato", 0.82], ["C5", 1.5, "legato", 0.78], ["Bb4", 0.5, "legato", 0.76],
  ["Bb4", 1, "legato", 0.76], ["G4", 1, "legato", 0.70], ["G4", 2, "legato", 0.70],
  ["F4", 1.5, "legato", 0.68], ["D4", 0.5, "legato", 0.64], ["F4", 1, "legato", 0.68], ["A4", 1, "legato", 0.74],
  ["Bb4", 3.5, "legato", 0.76], ["R", 0.5],
  ["Eb5", 2, "legato", 0.86], ["F5", 1.5, "legato", 0.90], ["F5", 0.5, "legato", 0.90],
  ["F5", 1, "legato", 0.90], ["D5", 1, "legato", 0.84], ["D5", 2, "legato", 0.84],
  ["Eb5", 2, "legato", 0.86], ["F5", 1.5, "legato", 0.90], ["Eb5", 0.5, "legato", 0.86],
  ["D5", 1, "legato", 0.82], ["C5", 1, "legato", 0.78], ["Bb4", 2, "legato", 0.76],
  ["D5", 2, "legato", 0.82], ["C5", 1.5, "legato", 0.78], ["Bb4", 0.5, "legato", 0.76],
  ["Bb4", 1, "legato", 0.76], ["G4", 1, "legato", 0.70], ["G4", 2, "legato", 0.70],
  ["F4", 1.5, "legato", 0.68], ["D4", 0.5, "legato", 0.64], ["F4", 1, "legato", 0.68], ["A4", 1, "legato", 0.74],
  ["Bb4", 3.5, "legato", 0.76], ["R", 0.5],
];

// Hino 106 CCB - "Em nome do nosso Redentor" (New Britain - Trad., 1835, Sol maior)
const CCB_106_STROFA = [
  ["D4", 1, "legato", 0.64],
  ["G4", 2, "legato", 0.72], ["B4", 0.5, "legato", 0.76], ["G4", 0.5, "legato", 0.72],
  ["B4", 2, "legato", 0.78], ["A4", 1, "legato", 0.74],
  ["G4", 2, "legato", 0.72], ["E4", 1, "legato", 0.66],
  ["D4", 2, "legato", 0.64], ["D4", 1, "legato", 0.64],
  ["G4", 2, "legato", 0.72], ["B4", 0.5, "legato", 0.76], ["G4", 0.5, "legato", 0.72],
  ["B4", 2, "legato", 0.78], ["A4", 1, "legato", 0.74],
  ["D5", 3, "legato", 0.86],
  ["D5", 1, "legato", 0.86],
  ["B4", 1.5, "legato", 0.80], ["D5", 0.5, "legato", 0.86], ["B4", 0.5, "legato", 0.80], ["G4", 0.5, "legato", 0.74],
  ["D4", 2, "legato", 0.66], ["E4", 0.5, "legato", 0.68], ["G4", 0.5, "legato", 0.74],
  ["G4", 1, "legato", 0.74], ["E4", 0.5, "legato", 0.68], ["D4", 1.5, "legato", 0.66],
  ["D4", 2, "legato", 0.64], ["D4", 1, "legato", 0.66],
  ["G4", 2, "legato", 0.74], ["B4", 0.5, "legato", 0.78], ["G4", 0.5, "legato", 0.74],
  ["B4", 2, "legato", 0.78], ["A4", 1, "legato", 0.74],
  ["G4", 3, "legato", 0.72],
];

export const REPERTOIRE = [
  {
    id: "jvke_golden_hour",
    title: "golden hour (Motivo)",
    shortTitle: "golden hour (Motivo)",
    composer: "JVKE",
    genre: "Pop Atual / JVKE",
    group: "Pop Atual / JVKE (Motivos)",
    bpm: 94,
    isExcerpt: true,
    recommendedInstrument: "trompete_bb",
    description: "Motivo de demonstração (arpejo + refrão). Para a música inteira, importe um .mid ou .musicxml.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Intro", [
        ["A4", 0.333, "legato", 0.62], ["B4", 0.333, "legato", 0.64], ["C#5", 0.333, "legato", 0.68],
        ["E5", 0.333, "legato", 0.72], ["C#5", 0.333, "legato", 0.68], ["B4", 0.333, "legato", 0.64],
        ["G#4", 0.333, "legato", 0.62], ["B4", 0.333, "legato", 0.64], ["C#5", 0.333, "legato", 0.68],
        ["E5", 0.333, "legato", 0.72], ["C#5", 0.333, "legato", 0.68], ["B4", 0.333, "legato", 0.64],
        ["G4", 0.333, "legato", 0.62], ["B4", 0.333, "legato", 0.66], ["D#5", 0.333, "legato", 0.72],
        ["E5", 0.333, "legato", 0.75], ["D#5", 0.333, "legato", 0.70], ["B4", 0.333, "legato", 0.66],
        ["F#4", 0.333, "legato", 0.62], ["A4", 0.333, "legato", 0.66], ["C#5", 0.333, "legato", 0.70],
        ["E5", 0.333, "legato", 0.74], ["C#5", 0.333, "legato", 0.68], ["A4", 0.333, "legato", 0.64],
        ["E4", 0.5, "legato", 0.65], ["G#4", 0.5, "legato", 0.70], ["B4", 0.5, "legato", 0.74], ["E5", 0.5, "legato", 0.78],
      ]),
      ...tagSection("Refrão", [
        ["E5", 0.5, "marcato", 0.80], ["E5", 0.5, "marcato", 0.80], ["E5", 0.5, "marcato", 0.80], ["E5", 0.5, "marcato", 0.82],
        ["D#5", 0.5, "legato", 0.78], ["E5", 1.0, "legato", 0.84], ["R", 0.5],
        ["C#5", 0.5, "legato", 0.76], ["E5", 0.5, "legato", 0.80], ["G#5", 0.5, "legato", 0.86], ["A5", 1.0, "legato", 0.90],
        ["G#5", 0.5, "legato", 0.84], ["F#5", 0.5, "legato", 0.80], ["E5", 0.5, "legato", 0.76], ["D#5", 0.5, "legato", 0.72], ["E5", 1.0, "legato", 0.80],
        ["G#5", 0.5, "legato", 0.84], ["F#5", 0.5, "legato", 0.78], ["E5", 2.0, "legato", 0.76],
      ]),
    ],
  },
  {
    id: "jvke_falling_in_love",
    title: "this is what falling in love feels like (Motivo)",
    shortTitle: "falling in love (Motivo)",
    composer: "JVKE",
    genre: "Pop Atual / JVKE",
    group: "Pop Atual / JVKE (Motivos)",
    bpm: 112,
    isExcerpt: true,
    recommendedInstrument: "trompete_bb",
    description: "Motivo do refrão em Si maior. Importe um arquivo .mid/.musicxml para tocar a faixa completa.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: tagSection("Refrão", [
      ["D#5", 0.5, "marcato", 0.74], ["F#5", 0.5, "marcato", 0.78], ["D#5", 0.5, "legato", 0.74], ["F#5", 0.5, "legato", 0.80],
      ["C#5", 1.5, "legato", 0.74], ["R", 0.5],
      ["D#5", 0.5, "marcato", 0.76], ["F#5", 0.5, "marcato", 0.80], ["D#5", 0.5, "legato", 0.76], ["F#5", 0.5, "legato", 0.82],
      ["B4", 1.5, "legato", 0.74], ["R", 0.5],
      ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.76], ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.78],
      ["C#5", 0.5, "legato", 0.74], ["B4", 0.5, "legato", 0.70], ["A#4", 1.0, "legato", 0.68],
      ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.76], ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.78],
      ["C#5", 0.5, "legato", 0.74], ["B4", 0.5, "legato", 0.70], ["G#4", 1.0, "legato", 0.68],
      ["F#4", 0.5, "legato", 0.70], ["G#4", 0.5, "legato", 0.74], ["B4", 1.0, "marcato", 0.82],
      ["B4", 0.5, "legato", 0.80], ["A#4", 0.5, "legato", 0.76], ["G#4", 0.5, "legato", 0.72], ["F#4", 1.5, "legato", 0.70],
    ]),
  },
  {
    id: "jvke_her",
    title: "her (Motivo)",
    shortTitle: "her (Motivo)",
    composer: "JVKE",
    genre: "Pop Atual / JVKE",
    group: "Pop Atual / JVKE (Motivos)",
    bpm: 76,
    isExcerpt: true,
    recommendedInstrument: "flugel_bb",
    description: "Motivo lírico em Si maior. Importe um arquivo .mid/.musicxml para tocar a faixa completa.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: tagSection("Tema Lírico", [
      ["B4", 0.75, "legato", 0.64], ["G#4", 0.75, "legato", 0.62], ["D#4", 0.75, "legato", 0.58], ["B4", 1.25, "legato", 0.68],
      ["F#4", 0.75, "legato", 0.60], ["C#4", 0.75, "legato", 0.56], ["A#4", 1.5, "legato", 0.68], ["R", 0.5],
      ["B4", 0.5, "legato", 0.66], ["D#5", 0.5, "legato", 0.72], ["F#5", 0.75, "legato", 0.78], ["G#5", 0.75, "legato", 0.82],
      ["F#5", 0.5, "legato", 0.76], ["D#5", 1.0, "legato", 0.70],
      ["C#5", 0.5, "legato", 0.68], ["B4", 0.5, "legato", 0.66], ["G#4", 0.75, "legato", 0.62], ["F#4", 1.25, "legato", 0.60],
      ["B4", 0.5, "legato", 0.66], ["D#5", 0.5, "legato", 0.72], ["F#5", 1.0, "legato", 0.76],
      ["D#5", 0.5, "legato", 0.70], ["C#5", 0.5, "legato", 0.66], ["B4", 2.0, "legato", 0.62],
    ]),
  },
  {
    id: "hino_alegria",
    title: "Hino à Alegria — Integral (Sinfonia nº 9)",
    shortTitle: "Hino à Alegria",
    composer: "L. van Beethoven",
    genre: "Clássico",
    group: "Clássico & Ópera (Integrais)",
    bpm: 116,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Forma completa: Exposição A–A'–B–A', Variação Heroica e Coda.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Tema A", HINO_A),
      ...tagSection("Tema A'", HINO_A2),
      ...tagSection("Tema B", HINO_B),
      ...tagSection("Retorno A'", HINO_A2),
      ...tagSection("Variação Heroica", scaleBreath(HINO_A, 0.1)),
      ...tagSection("Variação Final", scaleBreath(HINO_A2, 0.12)),
      ...tagSection("Coda", HINO_CODA),
    ],
  },
  {
    id: "aida_marcha",
    title: "Marcha Triunfal de Aida — Integral",
    shortTitle: "Marcha de Aida",
    composer: "G. Verdi",
    genre: "Ópera",
    group: "Clássico & Ópera (Integrais)",
    bpm: 112,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Fanfarra A, Resposta B, Episódio C, Modulação Triunfal e Coda.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Fanfarra A", AIDA_A),
      ...tagSection("Resposta B", AIDA_B),
      ...tagSection("Episódio C", AIDA_C),
      ...tagSection("Modulação (+1 tom)", shiftNotesSemitones(tagSection("Modulação", AIDA_A), 2)),
      ...tagSection("Modulação B (+1 tom)", shiftNotesSemitones(tagSection("Modulação B", AIDA_B), 2)),
      ...tagSection("Retorno A", AIDA_A),
      ...tagSection("Resposta Final", scaleBreath(AIDA_B, 0.04)),
      ...tagSection("Episódio Final", scaleBreath(AIDA_C, 0.06)),
      ...tagSection("Coda Triunfal", AIDA_CODA),
    ],
  },
  {
    id: "guilherme_tell",
    title: "Abertura Guilherme Tell — Galope Integral",
    shortTitle: "Guilherme Tell",
    composer: "G. Rossini",
    genre: "Clássico",
    group: "Clássico & Ópera (Integrais)",
    bpm: 144,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Chamada inicial, Galope A, Episódio B, Retorno A' e Coda Virtuosa.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Chamada I", TELL_CALL),
      ...tagSection("Galope A", TELL_A),
      ...tagSection("Episódio B", TELL_B),
      ...tagSection("Chamada II", TELL_CALL),
      ...tagSection("Galope A'", scaleBreath(TELL_A, 0.04)),
      ...tagSection("Episódio B'", scaleBreath(TELL_B, 0.05)),
      ...tagSection("Galope Modulado (+1 tom)", shiftNotesSemitones(tagSection("Galope Mod.", TELL_A), 2)),
      ...tagSection("Episódio Modulado (+1 tom)", shiftNotesSemitones(tagSection("Episódio Mod.", TELL_B), 2)),
      ...tagSection("Episódio Final", scaleBreath(TELL_B, 0.06)),
      ...tagSection("Retorno A", scaleBreath(TELL_A, 0.08)),
      ...tagSection("Chamada Final", scaleBreath(TELL_CALL, 0.10)),
      ...tagSection("Coda Virtuosa", TELL_CODA),
    ],
  },
  {
    id: "novo_mundo",
    title: "Sinfonia do Novo Mundo — Largo Integral",
    shortTitle: "Novo Mundo (Largo)",
    composer: "A. Dvořák",
    genre: "Romântico",
    group: "Clássico & Ópera (Integrais)",
    bpm: 66,
    isExcerpt: false,
    recommendedInstrument: "flugel_bb",
    description: "Forma completa: Tema A, Seção Central B, Retorno A' e Coda.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Tema A", NOVO_A),
      ...tagSection("Seção B", NOVO_B),
      ...tagSection("Retorno A'", scaleBreath(NOVO_A, 0.04)),
      ...tagSection("Coda", NOVO_CODA),
    ],
  },
  {
    id: "zaratustra",
    title: "Assim Falou Zaratustra — Abertura Integral",
    shortTitle: "Zaratustra (2001)",
    composer: "R. Strauss",
    genre: "Cinema / Épico",
    group: "Cinema & Sinfônico (Integrais)",
    bpm: 78,
    isExcerpt: false,
    recommendedInstrument: "tuba_bb",
    description: "Abertura cósmica completa com as três chamadas monumentais e clímax.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Pulso Pedal", [
        ["C4", 0.5, "staccato", 0.58], ["G4", 0.5, "staccato", 0.60], ["C4", 0.5, "staccato", 0.58], ["G4", 0.5, "staccato", 0.60],
        ["C4", 0.5, "staccato", 0.62], ["G4", 0.5, "staccato", 0.64], ["C4", 0.5, "staccato", 0.64], ["G4", 0.5, "staccato", 0.66],
      ]),
      ...tagSection("Chamada I (Menor)", ZARA_1),
      ...tagSection("Chamada II (Maior)", ZARA_2),
      ...tagSection("Chamada III (Clímax)", ZARA_3),
      ...tagSection("Coda Monumental", [
        ["C4", 1.5, "marcato", 0.90], ["G4", 1.5, "marcato", 0.92], ["C5", 2.0, "marcato", 0.96],
        ["E5", 1.0, "marcato", 0.96], ["G5", 2.0, "marcato", 0.98], ["C5", 4.0, "legato", 0.95],
      ]),
    ],
  },
  {
    id: "gruta_montanha",
    title: "Na Gruta do Rei da Montanha — Integral",
    shortTitle: "Rei da Montanha",
    composer: "E. Grieg",
    genre: "Sinfônico",
    group: "Cinema & Sinfônico (Integrais)",
    bpm: 126,
    isExcerpt: false,
    recommendedInstrument: "tuba_bb",
    description: "Quatro ciclos em crescendo dinâmico (pp -> mf -> f -> ff) e final.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Ciclo I (pp)", scaleBreath(GRUTA_CORE, -0.10)),
      ...tagSection("Ciclo II (p)", scaleBreath(GRUTA_CORE, -0.02)),
      ...tagSection("Ponte I (mf)", GRUTA_BRIDGE),
      ...tagSection("Ciclo III (f)", scaleBreath(GRUTA_CORE, 0.08)),
      ...tagSection("Ponte II (ff)", scaleBreath(GRUTA_BRIDGE, 0.06)),
      ...tagSection("Ciclo IV (ff)", scaleBreath(GRUTA_CORE, 0.16)),
      ...tagSection("Coda Final", GRUTA_FINALE),
    ],
  },
  {
    id: "when_the_saints",
    title: "When the Saints — Arranjo Completo",
    shortTitle: "When the Saints",
    composer: "Trad. Nova Orleans",
    genre: "Jazz",
    group: "Jazz, Ragtime & Brasil (Integrais)",
    bpm: 142,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Intro, Chorus Principal, Chorus Sincopado e Shout Chorus final.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Chorus I", SAINTS_C1),
      ...tagSection("Improviso I", SAINTS_SOLO),
      ...tagSection("Chorus II", scaleBreath(SAINTS_C1, 0.06)),
      ...tagSection("Improviso II", scaleBreath(SAINTS_SOLO, 0.08)),
      ...tagSection("Shout Chorus", scaleBreath(SAINTS_C1, 0.12)),
      ...tagSection("Tag Final", [
        ["A4", 0.5, "marcato", 0.88], ["Bb4", 0.5, "marcato", 0.90], ["C5", 1.0, "marcato", 0.94],
        ["A4", 1.0, "marcato", 0.88], ["F4", 1.0, "marcato", 0.86], ["G4", 1.0, "marcato", 0.88], ["F4", 3.0, "marcato", 0.94],
      ]),
    ],
  },
  {
    id: "tico_tico",
    title: "Tico-Tico no Fubá — Rondó Integral",
    shortTitle: "Tico-Tico no Fubá",
    composer: "Zequinha de Abreu",
    genre: "Brasil / Choro",
    group: "Jazz, Ragtime & Brasil (Integrais)",
    bpm: 128,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Forma Rondó completa: Tema A (Lá m) -> B (Lá M) -> A -> C (Dó M) -> Final.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Tema A (Lá m)", TICO_A),
      ...tagSection("Tema B (Lá M)", TICO_B),
      ...tagSection("Retorno A", TICO_A),
      ...tagSection("Tema C (Dó M)", TICO_C),
      ...tagSection("Final A", scaleBreath(TICO_A, 0.08)),
    ],
  },
  {
    id: "the_entertainer",
    title: "The Entertainer — Forma Integral",
    shortTitle: "The Entertainer",
    composer: "Scott Joplin",
    genre: "Ragtime",
    group: "Jazz, Ragtime & Brasil (Integrais)",
    bpm: 98,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Intro, Strain A, Strain B, Retorno Strain A e Coda Ragtime.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Intro", ENT_INTRO),
      ...tagSection("Strain A", ENT_A),
      ...tagSection("Strain A'", scaleBreath(ENT_A, 0.03)),
      ...tagSection("Strain B", ENT_B),
      ...tagSection("Strain B'", scaleBreath(ENT_B, 0.05)),
      ...tagSection("Retorno A", scaleBreath(ENT_A, 0.06)),
      ...tagSection("Coda", [
        ["E5", 0.25, "staccato", 0.86], ["D5", 0.25, "staccato", 0.84], ["C5", 0.5, "marcato", 0.86],
        ["G4", 0.5, "staccato", 0.80], ["C5", 1.5, "marcato", 0.90],
      ]),
    ],
  },
  // Hinos completos do Hinario 5 CCB
  {
    id: "ccb_374",
    title: "Hino 374 CCB — Santo! Santo! Santo!",
    shortTitle: "Hino 374 — Santo!",
    composer: "J. B. Dykes (Nicaea, 1861)",
    genre: "Hinário 5 CCB",
    group: "Hinário 5 CCB (Integrais)",
    bpm: 86,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Tonalidade oficial Mib maior (4/4): Introdução, 3 Estrofes completas e Amém.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Introdução", CCB_374_STROFA.slice(-14)),
      ...tagSection("1ª Estrofe", CCB_374_STROFA),
      ...tagSection("2ª Estrofe", scaleBreath(CCB_374_STROFA, 0.04)),
      ...tagSection("3ª Estrofe (Tutti)", scaleBreath(CCB_374_STROFA, 0.08)),
      ...tagSection("Amém", [["Ab4", 2, "legato", 0.74], ["G4", 3, "legato", 0.72]]),
    ],
  },
  {
    id: "ccb_375",
    title: "Hino 375 CCB — A paz Eu vos deixo",
    shortTitle: "Hino 375 — A paz",
    composer: "P. P. Bliss (Ville du Havre, 1876)",
    genre: "Hinário 5 CCB",
    group: "Hinário 5 CCB (Integrais)",
    bpm: 82,
    isExcerpt: false,
    recommendedInstrument: "flugel_bb",
    description: "Tonalidade oficial Dó maior (4/4): Introdução, 2 Estrofes completas, Coros e Amém.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Introdução", CCB_375_CORO),
      ...tagSection("1ª Estrofe", CCB_375_STROFA),
      ...tagSection("Coro I", CCB_375_CORO),
      ...tagSection("2ª Estrofe", scaleBreath(CCB_375_STROFA, 0.05)),
      ...tagSection("Coro Final", scaleBreath(CCB_375_CORO, 0.08)),
      ...tagSection("Amém", [["C5", 2, "legato", 0.76], ["C5", 3, "legato", 0.72]]),
    ],
  },
  {
    id: "ccb_248",
    title: "Hino 248 CCB — Glória! Aleluia! Sinto Jesus",
    shortTitle: "Hino 248 — Glória!",
    composer: "P. P. Knapp (Assurance, 1873)",
    genre: "Hinário 5 CCB",
    group: "Hinário 5 CCB (Integrais)",
    bpm: 76,
    isExcerpt: false,
    recommendedInstrument: "trompete_bb",
    description: "Tonalidade oficial Ré maior (9/8): Introdução, 2 Estrofes completas e Coros.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Introdução", CCB_248_CORO.slice(0, 18)),
      ...tagSection("1ª Estrofe", CCB_248_STROFA),
      ...tagSection("Coro I", CCB_248_CORO),
      ...tagSection("2ª Estrofe", scaleBreath(CCB_248_STROFA, 0.04)),
      ...tagSection("Coro Final", scaleBreath(CCB_248_CORO, 0.08)),
    ],
  },
  {
    id: "ccb_433",
    title: "Hino 433 CCB — Na santa escola",
    shortTitle: "Hino 433 — Na escola",
    composer: "L. Mason (Bethany, 1856)",
    genre: "Hinário 5 CCB",
    group: "Hinário 5 CCB (Integrais)",
    bpm: 80,
    isExcerpt: false,
    recommendedInstrument: "flugel_bb",
    description: "Tonalidade oficial Sib maior (4/4): Introdução, 2 Estrofes completas e Amém.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Introdução", CCB_433_STROFA.slice(-14)),
      ...tagSection("1ª Estrofe", CCB_433_STROFA),
      ...tagSection("2ª Estrofe", scaleBreath(CCB_433_STROFA, 0.06)),
      ...tagSection("Amém", [["Eb5", 2, "legato", 0.74], ["D5", 3, "legato", 0.70]]),
    ],
  },
  {
    id: "ccb_106",
    title: "Hino 106 CCB — Em nome do nosso Redentor",
    shortTitle: "Hino 106 — Redentor",
    composer: "Trad. (New Britain, 1835)",
    genre: "Hinário 5 CCB",
    group: "Hinário 5 CCB (Integrais)",
    bpm: 76,
    isExcerpt: false,
    recommendedInstrument: "tuba_bb",
    description: "Tonalidade oficial Sol maior (3/4): Introdução, 3 Estrofes completas e Amém.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ...tagSection("Introdução", CCB_106_STROFA.slice(-12)),
      ...tagSection("1ª Estrofe", CCB_106_STROFA),
      ...tagSection("2ª Estrofe", scaleBreath(CCB_106_STROFA, 0.04)),
      ...tagSection("3ª Estrofe (Tutti)", scaleBreath(CCB_106_STROFA, 0.08)),
      ...tagSection("Amém", [["C5", 2, "legato", 0.72], ["B4", 3, "legato", 0.68]]),
    ],
  },
];

function compileNotesArray(notesArr, songMeta, instrumentKey, speedMultiplier, explicitShift, foldOutliers) {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Instrumento desconhecido: ${instrumentKey}`);
  const [lo, hi] = inst.playableMidiRange;

  const clampedSpeed = Math.max(0.5, Math.min(2.0, Number(speedMultiplier) || 1.0));
  const effectiveBpm = songMeta.bpm * clampedSpeed;
  const msPerBeat = 60000 / effectiveBpm;

  let cursorMs = 0;
  const steps = notesArr.map((entry, index) => {
    const [noteStr, beats, articulation = "marcato", breath = 0.75, section = "Tema"] = entry;
    const durationMs = Math.max(30, Math.round(beats * msPerBeat));
    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    cursorMs = endMs;

    const baseMidi = noteStrToMidi(noteStr);
    if (baseMidi === null) {
      return {
        index,
        isRest: true,
        midi: null,
        beats,
        startMs,
        endMs,
        durationMs,
        gateRatio: 0,
        breath: 0,
        articulation: "rest",
        section,
        partial: inst.defaultPartial,
        valves: [],
        fingeringLabelPt: "Pausa",
        writtenLabelPt: "Pausa",
        concertLabelPt: "Pausa",
        recommendedSlidePullCm: 0,
      };
    }

    let midi = baseMidi + explicitShift;
    if (foldOutliers) {
      midi = foldMidiIntoRange(midi, lo, hi);
    }

    const sug = suggestFingering(midi, instrumentKey);
    if (!sug.primary) {
      throw new Error(
        `Nota MIDI ${midi} (${noteStr} + shift ${explicitShift}) fora da extensao de ${instrumentKey}`
      );
    }

    const ac = computeAcousticState({
      instrumentKey,
      valves: sug.primary.valves,
      partial: sug.primary.partial,
      tempC: 20,
      naturalPhysics: true,
      thirdSlideCm: 0,
    });

    return {
      index,
      isRest: false,
      midi,
      beats,
      startMs,
      endMs,
      durationMs,
      gateRatio: ARTICULATION_GATE[articulation] ?? ARTICULATION_GATE.marcato,
      breath,
      articulation,
      section,
      partial: sug.primary.partial,
      valves: [...sug.primary.valves],
      fingeringLabelPt: ac.fingeringLabelPt || ac.fingeringLabel,
      writtenLabelPt: ac.writtenNote.labelPt || ac.writtenNote.label,
      concertLabelPt: ac.concertNote.labelPt || ac.concertNote.label,
      recommendedSlidePullCm: ac.recommendedSlidePullCm ?? 0,
    };
  });

  return {
    song: songMeta,
    effectiveBpm,
    totalDurationMs: cursorMs,
    steps,
  };
}

export function compileSongForInstrument(songId, instrumentKey = "trompete_bb", speedMultiplier = 1.0) {
  const song = REPERTOIRE.find((item) => item.id === songId);
  if (!song) throw new Error(`Musica nao encontrada: ${songId}`);
  const shift = song.octaveShiftByInstrument?.[instrumentKey] ?? 0;
  return compileNotesArray(song.notes, song, instrumentKey, speedMultiplier, shift, false);
}

export function compileCustomTrack(scoreObj, trackIndex = 0, instrumentKey = "trompete_bb", speedMultiplier = 1.0) {
  if (!scoreObj || !Array.isArray(scoreObj.tracks) || !scoreObj.tracks.length) {
    throw new Error("Partitura importada sem faixas válidas.");
  }
  const safeIdx = Math.max(0, Math.min(scoreObj.tracks.length - 1, trackIndex));
  const track = scoreObj.tracks[safeIdx];
  const autoShift = computeAutoOctaveShift(track.notes, instrumentKey);
  return compileNotesArray(track.notes, scoreObj, instrumentKey, speedMultiplier, autoShift, true);
}
