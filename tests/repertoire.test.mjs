import test from "node:test";
import assert from "node:assert/strict";
import { INSTRUMENTS } from "../src/acoustics.mjs";
import { REPERTOIRE, noteStrToMidi, compileSongForInstrument } from "../src/repertoire.mjs";

test("noteStrToMidi parses sharps, flats, naturals, and rests accurately", () => {
  assert.equal(noteStrToMidi("C4"), 60);
  assert.equal(noteStrToMidi("A4"), 69);
  assert.equal(noteStrToMidi("Bb3"), 58);
  assert.equal(noteStrToMidi("F#4"), 66);
  assert.equal(noteStrToMidi("Eb5"), 75);
  assert.equal(noteStrToMidi("R"), null);
  assert.equal(noteStrToMidi(null), null);
});

test("REPERTOIRE contains exactly 12 unique songs including 3 JVKE tracks", () => {
  assert.equal(REPERTOIRE.length, 12);
  const ids = new Set(REPERTOIRE.map((s) => s.id));
  assert.equal(ids.size, 12);

  for (const requiredId of ["jvke_golden_hour", "jvke_falling_in_love", "jvke_her"]) {
    assert.ok(ids.has(requiredId), `Missing JVKE track: ${requiredId}`);
  }

  for (const song of REPERTOIRE) {
    assert.ok(song.bpm > 40 && song.bpm < 220, `Invalid BPM on ${song.id}`);
    assert.ok(Array.isArray(song.notes) && song.notes.length >= 16, `Too few notes on ${song.id}`);
    assert.ok(song.title && song.composer && song.genre && song.group);
  }
});

test("Every song compiles cleanly inside playable range for all 3 instruments (36 combos)", () => {
  const instKeys = Object.keys(INSTRUMENTS);
  assert.equal(instKeys.length, 3);

  for (const song of REPERTOIRE) {
    for (const instKey of instKeys) {
      const inst = INSTRUMENTS[instKey];
      const [lo, hi] = inst.playableMidiRange;
      const compiled = compileSongForInstrument(song.id, instKey, 1.0);
      assert.equal(compiled.steps.length, song.notes.length);
      assert.ok(compiled.totalDurationMs > 2000);

      for (const step of compiled.steps) {
        if (step.isRest) continue;
        assert.ok(
          step.midi >= lo && step.midi <= hi,
          `${song.id} on ${instKey}: MIDI ${step.midi} outside [${lo}, ${hi}]`
        );
        assert.ok(inst.partials.includes(step.partial), `${song.id} invalid partial ${step.partial}`);
        for (const v of step.valves) {
          assert.ok(v >= 1 && v <= inst.valves, `${song.id} invalid valve ${v}`);
        }
        assert.ok(step.gateRatio > 0.4 && step.gateRatio <= 1.0);
        assert.ok(step.writtenLabelPt && step.concertLabelPt);
      }
    }
  }
});

test("speedMultiplier scales durationMs inversely", () => {
  const normal = compileSongForInstrument("jvke_golden_hour", "trompete_bb", 1.0);
  const fast = compileSongForInstrument("jvke_golden_hour", "trompete_bb", 1.25);
  assert.ok(fast.effectiveBpm > normal.effectiveBpm);
  assert.ok(fast.totalDurationMs < normal.totalDurationMs);
  assert.ok(Math.abs(normal.totalDurationMs / fast.totalDurationMs - 1.25) < 0.02);
});
