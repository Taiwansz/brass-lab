/**
 * BRASS LAB - Repertorio Musical Automatico (12 Partituras)
 * Inclui 3 faixas de JVKE + classicos, opera, sinfonico, jazz, ragtime e choro.
 * Notas em altura real (Concerto), transpostas automaticamente para cada instrumento.
 */
import { INSTRUMENTS, computeAcousticState, suggestFingering } from "./acoustics.mjs";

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

export const REPERTOIRE = [
  {
    id: "jvke_golden_hour",
    title: "golden hour (Intro + Refrão)",
    shortTitle: "golden hour",
    composer: "JVKE",
    genre: "Pop Atual / JVKE",
    group: "Pop Atual / JVKE",
    bpm: 94,
    recommendedInstrument: "trompete_bb",
    description: "Arpejo em 6/8 da introdução seguido do refrão principal em Mi maior.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      // Intro arpejo em Mi maior (cascata A -> G#m -> G+ -> F#m -> E)
      ["A4", 0.333, "legato", 0.62], ["B4", 0.333, "legato", 0.64], ["C#5", 0.333, "legato", 0.68],
      ["E5", 0.333, "legato", 0.72], ["C#5", 0.333, "legato", 0.68], ["B4", 0.333, "legato", 0.64],
      ["G#4", 0.333, "legato", 0.62], ["B4", 0.333, "legato", 0.64], ["C#5", 0.333, "legato", 0.68],
      ["E5", 0.333, "legato", 0.72], ["C#5", 0.333, "legato", 0.68], ["B4", 0.333, "legato", 0.64],
      ["G4", 0.333, "legato", 0.62], ["B4", 0.333, "legato", 0.66], ["D#5", 0.333, "legato", 0.72],
      ["E5", 0.333, "legato", 0.75], ["D#5", 0.333, "legato", 0.70], ["B4", 0.333, "legato", 0.66],
      ["F#4", 0.333, "legato", 0.62], ["A4", 0.333, "legato", 0.66], ["C#5", 0.333, "legato", 0.70],
      ["E5", 0.333, "legato", 0.74], ["C#5", 0.333, "legato", 0.68], ["A4", 0.333, "legato", 0.64],
      ["E4", 0.5, "legato", 0.65], ["G#4", 0.5, "legato", 0.70], ["B4", 0.5, "legato", 0.74], ["E5", 0.5, "legato", 0.78],
      // Refrao principal
      ["E5", 0.5, "marcato", 0.80], ["E5", 0.5, "marcato", 0.80], ["E5", 0.5, "marcato", 0.80], ["E5", 0.5, "marcato", 0.82],
      ["D#5", 0.5, "legato", 0.78], ["E5", 1.0, "legato", 0.84], ["R", 0.5],
      ["C#5", 0.5, "legato", 0.76], ["E5", 0.5, "legato", 0.80], ["G#5", 0.5, "legato", 0.86], ["A5", 1.0, "legato", 0.90],
      ["G#5", 0.5, "legato", 0.84], ["F#5", 0.5, "legato", 0.80], ["E5", 0.5, "legato", 0.76], ["D#5", 0.5, "legato", 0.72], ["E5", 1.0, "legato", 0.80],
      ["G#5", 0.5, "legato", 0.84], ["F#5", 0.5, "legato", 0.78], ["E5", 2.0, "legato", 0.76],
    ],
  },
  {
    id: "jvke_falling_in_love",
    title: "this is what falling in love feels like",
    shortTitle: "falling in love",
    composer: "JVKE",
    genre: "Pop Atual / JVKE",
    group: "Pop Atual / JVKE",
    bpm: 112,
    recommendedInstrument: "trompete_bb",
    description: "Refrão em Si maior com síncopes leves e fraseado cantável.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      // "Feels like sun, on my skin"
      ["D#5", 0.5, "marcato", 0.74], ["F#5", 0.5, "marcato", 0.78], ["D#5", 0.5, "legato", 0.74], ["F#5", 0.5, "legato", 0.80],
      ["C#5", 1.5, "legato", 0.74], ["R", 0.5],
      // "So this is love, I know it is"
      ["D#5", 0.5, "marcato", 0.76], ["F#5", 0.5, "marcato", 0.80], ["D#5", 0.5, "legato", 0.76], ["F#5", 0.5, "legato", 0.82],
      ["B4", 1.5, "legato", 0.74], ["R", 0.5],
      // "I know I sound super cliche"
      ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.76], ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.78],
      ["C#5", 0.5, "legato", 0.74], ["B4", 0.5, "legato", 0.70], ["A#4", 1.0, "legato", 0.68],
      // "But you make me feel some type of way"
      ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.76], ["C#5", 0.5, "staccato", 0.74], ["D#5", 0.5, "staccato", 0.78],
      ["C#5", 0.5, "legato", 0.74], ["B4", 0.5, "legato", 0.70], ["G#4", 1.0, "legato", 0.68],
      // "This is falling, falling in love"
      ["F#4", 0.5, "legato", 0.70], ["G#4", 0.5, "legato", 0.74], ["B4", 1.0, "marcato", 0.82],
      ["B4", 0.5, "legato", 0.80], ["A#4", 0.5, "legato", 0.76], ["G#4", 0.5, "legato", 0.72], ["F#4", 1.5, "legato", 0.70],
    ],
  },
  {
    id: "jvke_her",
    title: "her (Tema Lírico)",
    shortTitle: "her",
    composer: "JVKE",
    genre: "Pop Atual / JVKE",
    group: "Pop Atual / JVKE",
    bpm: 76,
    recommendedInstrument: "flugel_bb",
    description: "Motivo balada em Si maior com arpejos suaves, ideal para Flugelhorn.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      // Intro motif
      ["B4", 0.75, "legato", 0.64], ["G#4", 0.75, "legato", 0.62], ["D#4", 0.75, "legato", 0.58], ["B4", 1.25, "legato", 0.68],
      ["F#4", 0.75, "legato", 0.60], ["C#4", 0.75, "legato", 0.56], ["A#4", 1.5, "legato", 0.68], ["R", 0.5],
      // Frase ascendente
      ["B4", 0.5, "legato", 0.66], ["D#5", 0.5, "legato", 0.72], ["F#5", 0.75, "legato", 0.78], ["G#5", 0.75, "legato", 0.82],
      ["F#5", 0.5, "legato", 0.76], ["D#5", 1.0, "legato", 0.70],
      // Resolucao
      ["C#5", 0.5, "legato", 0.68], ["B4", 0.5, "legato", 0.66], ["G#4", 0.75, "legato", 0.62], ["F#4", 1.25, "legato", 0.60],
      // Eco final
      ["B4", 0.5, "legato", 0.66], ["D#5", 0.5, "legato", 0.72], ["F#5", 1.0, "legato", 0.76],
      ["D#5", 0.5, "legato", 0.70], ["C#5", 0.5, "legato", 0.66], ["B4", 2.0, "legato", 0.62],
    ],
  },
  {
    id: "hino_alegria",
    title: "Hino à Alegria (Sinfonia nº 9)",
    shortTitle: "Hino à Alegria",
    composer: "L. van Beethoven",
    genre: "Clássico",
    group: "Clássico & Ópera",
    bpm: 116,
    recommendedInstrument: "trompete_bb",
    description: "Tema clássico completo (A + B + A') em Fá maior.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      // Parte A
      ["A4", 1, "marcato", 0.76], ["A4", 1, "marcato", 0.76], ["Bb4", 1, "marcato", 0.78], ["C5", 1, "marcato", 0.82],
      ["C5", 1, "marcato", 0.82], ["Bb4", 1, "legato", 0.78], ["A4", 1, "legato", 0.76], ["G4", 1, "legato", 0.74],
      ["F4", 1, "marcato", 0.72], ["F4", 1, "marcato", 0.72], ["G4", 1, "legato", 0.74], ["A4", 1, "legato", 0.76],
      ["A4", 1.5, "legato", 0.78], ["G4", 0.5, "legato", 0.74], ["G4", 2, "legato", 0.72],
      // Parte A'
      ["A4", 1, "marcato", 0.76], ["A4", 1, "marcato", 0.76], ["Bb4", 1, "marcato", 0.78], ["C5", 1, "marcato", 0.82],
      ["C5", 1, "marcato", 0.82], ["Bb4", 1, "legato", 0.78], ["A4", 1, "legato", 0.76], ["G4", 1, "legato", 0.74],
      ["F4", 1, "marcato", 0.72], ["F4", 1, "marcato", 0.72], ["G4", 1, "legato", 0.74], ["A4", 1, "legato", 0.76],
      ["G4", 1.5, "legato", 0.74], ["F4", 0.5, "legato", 0.72], ["F4", 2, "legato", 0.74],
      // Parte B
      ["G4", 1, "marcato", 0.74], ["G4", 1, "marcato", 0.74], ["A4", 1, "legato", 0.76], ["F4", 1, "legato", 0.72],
      ["G4", 1, "legato", 0.74], ["A4", 0.5, "legato", 0.76], ["Bb4", 0.5, "legato", 0.78], ["A4", 1, "legato", 0.76], ["F4", 1, "legato", 0.72],
      ["G4", 1, "legato", 0.74], ["A4", 0.5, "legato", 0.76], ["Bb4", 0.5, "legato", 0.78], ["A4", 1, "legato", 0.76], ["G4", 1, "legato", 0.74],
      ["F4", 1, "legato", 0.72], ["G4", 1, "legato", 0.74], ["C4", 2, "legato", 0.70],
      // Retorno final
      ["A4", 1, "marcato", 0.78], ["A4", 1, "marcato", 0.78], ["Bb4", 1, "marcato", 0.80], ["C5", 1, "marcato", 0.84],
      ["C5", 1, "marcato", 0.84], ["Bb4", 1, "legato", 0.80], ["A4", 1, "legato", 0.78], ["G4", 1, "legato", 0.74],
      ["F4", 1, "marcato", 0.74], ["F4", 1, "marcato", 0.74], ["G4", 1, "legato", 0.76], ["A4", 1, "legato", 0.78],
      ["G4", 1.5, "legato", 0.76], ["F4", 0.5, "legato", 0.74], ["F4", 2, "legato", 0.78],
    ],
  },
  {
    id: "aida_marcha",
    title: "Marcha Triunfal de Aida",
    shortTitle: "Marcha de Aida",
    composer: "G. Verdi",
    genre: "Ópera",
    group: "Clássico & Ópera",
    bpm: 114,
    recommendedInstrument: "trompete_bb",
    description: "Fanfarra heroica com tercinas características em Sib maior.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      // Chamada heroica
      ["F4", 0.333, "staccato", 0.82], ["F4", 0.333, "staccato", 0.82], ["F4", 0.333, "staccato", 0.82],
      ["Bb4", 1.5, "marcato", 0.88], ["F4", 0.5, "staccato", 0.80],
      ["Bb4", 0.5, "staccato", 0.84], ["D5", 0.5, "marcato", 0.88], ["F5", 1.5, "marcato", 0.92], ["R", 0.5],
      // Tercinas de resposta
      ["D5", 0.333, "staccato", 0.84], ["Eb5", 0.333, "staccato", 0.84], ["F5", 0.333, "staccato", 0.86],
      ["Eb5", 0.5, "marcato", 0.82], ["C5", 0.5, "marcato", 0.80], ["D5", 1.0, "marcato", 0.84], ["Bb4", 1.0, "marcato", 0.82],
      // Repeticao com subida triunfal
      ["F4", 0.333, "staccato", 0.82], ["F4", 0.333, "staccato", 0.82], ["F4", 0.333, "staccato", 0.82],
      ["Bb4", 1.0, "marcato", 0.88], ["D5", 1.0, "marcato", 0.90],
      ["F5", 0.333, "staccato", 0.90], ["F5", 0.333, "staccato", 0.90], ["F5", 0.333, "staccato", 0.92],
      ["Eb5", 0.5, "marcato", 0.86], ["D5", 0.5, "marcato", 0.84], ["C5", 0.5, "marcato", 0.82], ["D5", 0.5, "marcato", 0.84],
      ["Bb4", 2.0, "marcato", 0.90],
    ],
  },
  {
    id: "guilherme_tell",
    title: "Abertura Guilherme Tell (Galope)",
    shortTitle: "Guilherme Tell",
    composer: "G. Rossini",
    genre: "Clássico",
    group: "Clássico & Ópera",
    bpm: 146,
    recommendedInstrument: "trompete_bb",
    description: "Famoso galope final em Mib maior com ataques staccato rápidos.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
      ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
      ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.80], ["Eb4", 0.5, "marcato", 0.84], ["F4", 0.5, "marcato", 0.86], ["G4", 0.5, "marcato", 0.88],
      ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
      ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.25, "staccato", 0.78], ["Bb3", 0.5, "staccato", 0.82],
      ["G4", 0.5, "staccato", 0.86], ["F4", 0.5, "staccato", 0.84], ["Eb4", 0.5, "staccato", 0.82], ["D4", 0.5, "staccato", 0.80],
      ["Eb4", 0.5, "staccato", 0.84], ["F4", 0.5, "staccato", 0.86], ["G4", 0.5, "staccato", 0.88], ["Bb4", 0.5, "marcato", 0.90],
      ["C5", 0.5, "marcato", 0.92], ["Bb4", 0.5, "staccato", 0.88], ["G4", 0.5, "staccato", 0.84], ["F4", 0.5, "staccato", 0.82],
      ["Eb4", 1.5, "marcato", 0.90],
    ],
  },
  {
    id: "novo_mundo",
    title: "Sinfonia do Novo Mundo (Largo)",
    shortTitle: "Novo Mundo (Largo)",
    composer: "A. Dvořák",
    genre: "Romântico",
    group: "Clássico & Ópera",
    bpm: 66,
    recommendedInstrument: "flugel_bb",
    description: "Tema lento e cantável em Mib maior, perfeito para Flugelhorn.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ["G4", 0.75, "legato", 0.62], ["Bb4", 0.25, "legato", 0.66], ["Bb4", 1.5, "legato", 0.70],
      ["G4", 0.75, "legato", 0.64], ["F4", 0.25, "legato", 0.60], ["Eb4", 1.5, "legato", 0.64],
      ["F4", 0.75, "legato", 0.62], ["G4", 0.25, "legato", 0.66], ["Bb4", 0.75, "legato", 0.72], ["G4", 0.25, "legato", 0.66],
      ["F4", 2.0, "legato", 0.64],
      ["G4", 0.75, "legato", 0.64], ["Bb4", 0.25, "legato", 0.68], ["Bb4", 1.5, "legato", 0.72],
      ["G4", 0.75, "legato", 0.66], ["F4", 0.25, "legato", 0.60], ["Eb4", 1.5, "legato", 0.64],
      ["F4", 0.75, "legato", 0.62], ["G4", 0.25, "legato", 0.66], ["F4", 0.75, "legato", 0.62], ["Eb4", 0.25, "legato", 0.58],
      ["Eb4", 2.0, "legato", 0.60],
    ],
  },
  {
    id: "zaratustra",
    title: "Assim Falou Zaratustra (2001)",
    shortTitle: "Zaratustra (2001)",
    composer: "R. Strauss",
    genre: "Cinema / Épico",
    group: "Cinema & Sinfônico",
    bpm: 78,
    recommendedInstrument: "tuba_bb",
    description: "Abertura cósmica em Dó maior (Dó–Sol–Dó–Mi/Mib), brilho épico na tuba e trompete.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      // Primeira chamada (C -> G -> C -> Mi -> Mib)
      ["C4", 1.75, "marcato", 0.80], ["R", 0.25],
      ["G4", 1.75, "marcato", 0.86], ["R", 0.25],
      ["C5", 2.75, "marcato", 0.92],
      ["E5", 0.5, "legato", 0.95], ["Eb5", 2.5, "marcato", 0.90], ["R", 0.5],
      // Segunda chamada (Mib -> Mi)
      ["C4", 1.75, "marcato", 0.82], ["R", 0.25],
      ["G4", 1.75, "marcato", 0.88], ["R", 0.25],
      ["C5", 2.75, "marcato", 0.94],
      ["Eb5", 0.5, "legato", 0.92], ["E5", 2.5, "marcato", 0.96], ["R", 0.5],
      // Climax (C -> G -> C -> E -> C)
      ["C4", 1.0, "marcato", 0.88], ["G4", 1.0, "marcato", 0.90], ["C5", 1.0, "marcato", 0.94],
      ["E5", 1.0, "marcato", 0.96], ["G5", 1.0, "marcato", 0.98], ["C5", 2.5, "marcato", 0.94],
    ],
  },
  {
    id: "gruta_montanha",
    title: "Na Gruta do Rei da Montanha",
    shortTitle: "Rei da Montanha",
    composer: "E. Grieg",
    genre: "Sinfônico",
    group: "Cinema & Sinfônico",
    bpm: 126,
    recommendedInstrument: "tuba_bb",
    description: "Marcha cromática staccato de Peer Gynt, vitrine clássica para tuba.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ["D4", 0.5, "staccato", 0.68], ["E4", 0.5, "staccato", 0.70], ["F4", 0.5, "staccato", 0.72], ["G4", 0.5, "staccato", 0.74],
      ["A4", 0.5, "staccato", 0.76], ["F4", 0.5, "staccato", 0.72], ["A4", 1.0, "marcato", 0.78],
      ["G#4", 0.5, "staccato", 0.74], ["E4", 0.5, "staccato", 0.70], ["G#4", 1.0, "marcato", 0.76],
      ["G4", 0.5, "staccato", 0.74], ["Eb4", 0.5, "staccato", 0.70], ["G4", 1.0, "marcato", 0.76],
      ["D4", 0.5, "staccato", 0.72], ["E4", 0.5, "staccato", 0.74], ["F4", 0.5, "staccato", 0.76], ["G4", 0.5, "staccato", 0.78],
      ["A4", 0.5, "staccato", 0.80], ["F4", 0.5, "staccato", 0.76], ["A4", 0.5, "staccato", 0.82], ["D5", 0.5, "marcato", 0.86],
      ["C5", 0.5, "staccato", 0.82], ["A4", 0.5, "staccato", 0.78], ["F4", 0.5, "staccato", 0.74], ["A4", 0.5, "staccato", 0.78],
      ["C5", 2.0, "marcato", 0.86],
    ],
  },
  {
    id: "when_the_saints",
    title: "When the Saints Go Marching In",
    shortTitle: "When the Saints",
    composer: "Trad. Nova Orleans",
    genre: "Jazz",
    group: "Jazz, Ragtime & Brasil",
    bpm: 144,
    recommendedInstrument: "trompete_bb",
    description: "Clássico chorus Dixieland em Fá maior com swing energético.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ["F4", 0.5, "marcato", 0.78], ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82], ["C5", 2.5, "legato", 0.86],
      ["F4", 0.5, "marcato", 0.78], ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82], ["C5", 2.5, "legato", 0.86],
      ["F4", 0.5, "marcato", 0.78], ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82],
      ["C5", 1.0, "marcato", 0.86], ["A4", 1.0, "marcato", 0.82], ["F4", 1.0, "marcato", 0.78], ["A4", 1.0, "marcato", 0.82], ["G4", 2.0, "legato", 0.78],
      ["A4", 0.5, "marcato", 0.80], ["A4", 0.5, "marcato", 0.80], ["G4", 0.5, "marcato", 0.78], ["F4", 1.5, "legato", 0.76],
      ["F4", 0.5, "marcato", 0.78], ["A4", 1.0, "marcato", 0.82], ["C5", 1.0, "marcato", 0.86], ["C5", 0.5, "staccato", 0.84], ["Bb4", 2.0, "legato", 0.82],
      ["A4", 0.5, "marcato", 0.80], ["Bb4", 0.5, "marcato", 0.82], ["C5", 1.0, "marcato", 0.86], ["A4", 1.0, "marcato", 0.82], ["F4", 1.0, "marcato", 0.78], ["G4", 1.0, "marcato", 0.80], ["F4", 2.0, "legato", 0.82],
    ],
  },
  {
    id: "tico_tico",
    title: "Tico-Tico no Fubá (Tema A)",
    shortTitle: "Tico-Tico no Fubá",
    composer: "Zequinha de Abreu",
    genre: "Brasil / Choro",
    group: "Jazz, Ragtime & Brasil",
    bpm: 128,
    recommendedInstrument: "trompete_bb",
    description: "Choro brasileiro em Lá menor com articulação sincopada precisa.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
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
      ["C5", 0.5, "staccato", 0.76], ["B4", 0.5, "staccato", 0.74], ["A4", 0.5, "staccato", 0.72], ["G#4", 0.5, "staccato", 0.72], ["A4", 1.5, "marcato", 0.80],
    ],
  },
  {
    id: "the_entertainer",
    title: "The Entertainer (Tema A)",
    shortTitle: "The Entertainer",
    composer: "Scott Joplin",
    genre: "Ragtime",
    group: "Jazz, Ragtime & Brasil",
    bpm: 96,
    recommendedInstrument: "trompete_bb",
    description: "Clássico ragtime sincopado em Dó maior com saltos de oitava leves.",
    octaveShiftByInstrument: { trompete_bb: 0, flugel_bb: 0, tuba_bb: -24 },
    notes: [
      ["D5", 0.25, "staccato", 0.76], ["E5", 0.25, "staccato", 0.78], ["C5", 0.25, "staccato", 0.74], ["A4", 0.5, "staccato", 0.74],
      ["B4", 0.25, "staccato", 0.74], ["G4", 0.5, "staccato", 0.72],
      ["D4", 0.25, "staccato", 0.70], ["E4", 0.25, "staccato", 0.72], ["C4", 0.5, "marcato", 0.74], ["R", 0.5],
      ["D5", 0.25, "staccato", 0.76], ["E5", 0.25, "staccato", 0.78], ["C5", 0.25, "staccato", 0.74], ["A4", 0.5, "staccato", 0.74],
      ["B4", 0.25, "staccato", 0.74], ["C5", 0.5, "staccato", 0.78], ["A4", 1.0, "marcato", 0.78], ["R", 0.5],
      ["D5", 0.25, "staccato", 0.76], ["E5", 0.25, "staccato", 0.78], ["C5", 0.25, "staccato", 0.74], ["A4", 0.5, "staccato", 0.74],
      ["B4", 0.25, "staccato", 0.74], ["G4", 0.5, "staccato", 0.72],
      ["D4", 0.25, "staccato", 0.70], ["E4", 0.25, "staccato", 0.72], ["C4", 0.25, "staccato", 0.70], ["D4", 0.25, "staccato", 0.72], ["E4", 0.25, "staccato", 0.74], ["C4", 0.5, "staccato", 0.72],
      ["C4", 0.25, "staccato", 0.70], ["D4", 0.25, "staccato", 0.72], ["E4", 0.25, "staccato", 0.74], ["C4", 0.25, "staccato", 0.70], ["D4", 0.25, "staccato", 0.72], ["E4", 0.25, "staccato", 0.74],
      ["C4", 1.0, "marcato", 0.78],
    ],
  },
];

export function compileSongForInstrument(songId, instrumentKey = "trompete_bb", speedMultiplier = 1.0) {
  const song = REPERTOIRE.find((item) => item.id === songId);
  if (!song) throw new Error(`Musica nao encontrada: ${songId}`);

  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) throw new Error(`Instrumento desconhecido: ${instrumentKey}`);

  const clampedSpeed = Math.max(0.5, Math.min(2.0, Number(speedMultiplier) || 1.0));
  const effectiveBpm = song.bpm * clampedSpeed;
  const msPerBeat = 60000 / effectiveBpm;
  const shift = song.octaveShiftByInstrument?.[instrumentKey] ?? 0;

  let totalDurationMs = 0;
  const steps = song.notes.map((entry) => {
    const [noteStr, beats, articulation = "marcato", breath = 0.75] = entry;
    const durationMs = Math.round(beats * msPerBeat);
    totalDurationMs += durationMs;

    const baseMidi = noteStrToMidi(noteStr);
    if (baseMidi === null) {
      return {
        isRest: true,
        midi: null,
        beats,
        durationMs,
        gateRatio: 0,
        breath: 0,
        articulation: "rest",
        partial: inst.defaultPartial,
        valves: [],
        fingeringLabelPt: "Pausa",
        writtenLabelPt: "Pausa",
        concertLabelPt: "Pausa",
        recommendedSlidePullCm: 0,
      };
    }

    const midi = baseMidi + shift;
    const sug = suggestFingering(midi, instrumentKey);
    if (!sug.primary) {
      throw new Error(
        `Nota MIDI ${midi} (${noteStr} + shift ${shift}) fora da extensao de ${instrumentKey}`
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
      isRest: false,
      midi,
      beats,
      durationMs,
      gateRatio: ARTICULATION_GATE[articulation] ?? ARTICULATION_GATE.marcato,
      breath,
      articulation,
      partial: sug.primary.partial,
      valves: [...sug.primary.valves],
      fingeringLabelPt: ac.fingeringLabelPt || ac.fingeringLabel,
      writtenLabelPt: ac.writtenNote.labelPt || ac.writtenNote.label,
      concertLabelPt: ac.concertNote.labelPt || ac.concertNote.label,
      recommendedSlidePullCm: ac.recommendedSlidePullCm ?? 0,
    };
  });

  return {
    song,
    effectiveBpm,
    totalDurationMs,
    steps,
  };
}
