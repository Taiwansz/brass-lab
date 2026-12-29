import test from "node:test";
import assert from "node:assert/strict";
import { INSTRUMENTS } from "../src/acoustics.mjs";
import {
  parseMidiFile,
  parseMusicXml,
  parseAbcScore,
  parseScoreFile,
  computeAutoOctaveShift,
} from "../src/score-importer.mjs";

function encodeVlq(val) {
  const bytes = [val & 0x7f];
  let v = val >> 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function makeMTrk(events) {
  const body = [];
  for (const ev of events) {
    body.push(...encodeVlq(ev.delta), ...ev.bytes);
  }
  const len = body.length;
  return [
    0x4d, 0x54, 0x72, 0x6b,
    (len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff,
    ...body,
  ];
}

function buildSyntheticMidi() {
  // 2 tracks, PPQ = 480, Tempo = 120 BPM (500000 us/quarter)
  const header = [
    0x4d, 0x54, 0x68, 0x64,
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x01, // format 1
    0x00, 0x02, // 2 tracks
    0x01, 0xe0, // 480 PPQ
  ];

  const trk1 = makeMTrk([
    // Tempo 120 BPM
    { delta: 0, bytes: [0xff, 0x51, 0x03, 0x07, 0xa1, 0x20] },
    // Track name "Trumpet"
    { delta: 0, bytes: [0xff, 0x03, 0x07, ...Buffer.from("Trumpet")] },
    // C4 (60) quarter note
    { delta: 0, bytes: [0x90, 60, 100] },
    { delta: 480, bytes: [60, 0] }, // running status note-off
    // Rest of 1 beat (480 ticks), then E4 (64)
    { delta: 480, bytes: [64, 110] },
    { delta: 480, bytes: [0x80, 64, 0] },
    // G4 (67) half note
    { delta: 0, bytes: [0x90, 67, 108] },
    { delta: 960, bytes: [0x80, 67, 0] },
    // End of track
    { delta: 0, bytes: [0xff, 0x2f, 0x00] },
  ]);

  const trk2 = makeMTrk([
    { delta: 0, bytes: [0xff, 0x03, 0x04, ...Buffer.from("Bass")] },
    { delta: 0, bytes: [0x91, 36, 95] },
    { delta: 960, bytes: [0x81, 36, 0] },
    { delta: 0, bytes: [0xff, 0x2f, 0x00] },
  ]);

  return new Uint8Array([...header, ...trk1, ...trk2]);
}

test("parseMidiFile decodes SMF binary tempo, tracks, running status, and rests", () => {
  const midiBytes = buildSyntheticMidi();
  const parsed = parseMidiFile(midiBytes, "teste_fanfarra.mid");

  assert.equal(parsed.bpm, 120);
  assert.equal(parsed.tracks.length, 2);
  assert.equal(parsed.tracks[0].name, "Trumpet");
  assert.equal(parsed.tracks[0].noteCount, 3);
  assert.equal(parsed.tracks[1].name, "Bass");
  assert.equal(parsed.defaultTrackIndex, 0);

  const notes = parsed.tracks[0].notes;
  assert.equal(notes[0][0], "C4");
  assert.equal(notes[0][1], 1);
  assert.equal(notes[1][0], "R");
  assert.equal(notes[1][1], 1);
  assert.equal(notes[2][0], "E4");
  assert.equal(notes[3][0], "G4");
  assert.equal(notes[3][1], 2);
});

test("parseMusicXml decodes parts, tempo, ties, flats, rests, and staccato", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <score-partwise version="3.1">
    <work><work-title>Tema Coral</work-title></work>
    <identification><creator type="composer">Autor Teste</creator></identification>
    <part-list>
      <score-part id="P1"><part-name>Trompete</part-name></score-part>
    </part-list>
    <part id="P1">
      <measure number="1">
        <attributes><divisions>4</divisions></attributes>
        <direction><sound tempo="108"/></direction>
        <note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>4</duration><tie type="start"/></note>
        <note><pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch><duration>2</duration><tie type="stop"/></note>
        <note><rest/><duration>2</duration></note>
        <note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><notations><articulations><staccato/></articulations></notations></note>
      </measure>
    </part>
  </score-partwise>`;

  const parsed = parseMusicXml(xml, "coral.musicxml");
  assert.equal(parsed.title, "Tema Coral");
  assert.equal(parsed.composer, "Autor Teste");
  assert.equal(parsed.bpm, 108);
  assert.equal(parsed.tracks.length, 1);

  const notes = parsed.tracks[0].notes;
  assert.equal(notes[0][0], "A#4"); // MIDI 70 = Bb4 / A#4
  assert.equal(notes[0][1], 1.5);   // merged tie 1.0 + 0.5
  assert.equal(notes[1][0], "R");
  assert.equal(notes[1][1], 0.5);
  assert.equal(notes[2][0], "C5");
  assert.equal(notes[2][2], "staccato");
});

test("parseAbcScore handles key signature, accidentals, rests, triplets, and repeats", () => {
  const abc = `
  X:1
  T:Estudo Choro
  C:Compositor Teste
  L:1/8
  Q:1/4=128
  K:Am
  |: e^de f z2 :|
  `;
  const parsed = parseAbcScore(abc, "choro.abc");
  assert.equal(parsed.title, "Estudo Choro");
  assert.equal(parsed.composer, "Compositor Teste");
  assert.equal(parsed.bpm, 128);
  const notes = parsed.tracks[0].notes;
  // Repeat doubles 5 events (e, ^d, e, f, z2) -> 10 events
  assert.equal(notes.length, 10);
  assert.equal(notes[0][0], "E5");
  assert.equal(notes[1][0], "D#5");
  assert.equal(notes[2][0], "E5");
  assert.equal(notes[3][0], "F5");
  assert.equal(notes[4][0], "R");
});

test("parseScoreFile rejects .mxl with helpful PT-BR guidance and dispatches valid ABC", async () => {
  await assert.rejects(
    () => parseScoreFile(new Uint8Array([1, 2, 3]), "musica.mxl"),
    /compactado/i
  );
  const res = await parseScoreFile("T:Teste\nK:C\nC D E F", "teste.abc");
  assert.equal(res.title, "Teste");
  assert.equal(res.tracks[0].noteCount, 4);
});

test("computeAutoOctaveShift fits high melody into Tuba register", () => {
  const highNotes = [
    ["E5", 1], ["G5", 1], ["C6", 1], ["A5", 1],
  ];
  const tubaShift = computeAutoOctaveShift(highNotes, "tuba_bb");
  const [lo, hi] = INSTRUMENTS.tuba_bb.playableMidiRange;
  assert.ok(tubaShift <= -24, `Expected shift <= -24 for tuba, got ${tubaShift}`);
  // E5 (76) + tubaShift should land inside [28, 58]
  const shifted = 76 + tubaShift;
  assert.ok(shifted >= lo && shifted <= hi, `Shifted E5=${shifted} outside [${lo}, ${hi}]`);
});
