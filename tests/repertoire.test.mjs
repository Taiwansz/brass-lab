import test from "node:test";
import assert from "node:assert/strict";
import { INSTRUMENTS } from "../src/acoustics.mjs";
import {
  REPERTOIRE,
  noteStrToMidi,
  compileSongForInstrument,
  compileCustomTrack,
} from "../src/repertoire.mjs";
import { parseAbcScore } from "../src/score-importer.mjs";

test("noteStrToMidi parses sharps, flats, naturals, and rests accurately", () => {
  assert.equal(noteStrToMidi("C4"), 60);
  assert.equal(noteStrToMidi("A4"), 69);
  assert.equal(noteStrToMidi("Bb3"), 58);
  assert.equal(noteStrToMidi("F#4"), 66);
  assert.equal(noteStrToMidi("Eb5"), 75);
  assert.equal(noteStrToMidi("R"), null);
  assert.equal(noteStrToMidi(null), null);
});

test("REPERTOIRE contains 17 unique songs (3 JVKE motifs + 14 full public-domain works including 5 CCB hymns)", () => {
  assert.equal(REPERTOIRE.length, 17);
  const ids = new Set(REPERTOIRE.map((s) => s.id));
  assert.equal(ids.size, 17);

  const excerpts = REPERTOIRE.filter((s) => s.isExcerpt);
  const fullWorks = REPERTOIRE.filter((s) => !s.isExcerpt);
  assert.equal(excerpts.length, 3);
  assert.equal(fullWorks.length, 14);

  for (const id of ["jvke_golden_hour", "jvke_falling_in_love", "jvke_her"]) {
    assert.ok(excerpts.some((s) => s.id === id));
  }
  for (const id of ["ccb_374", "ccb_375", "ccb_248", "ccb_433", "ccb_106"]) {
    assert.ok(fullWorks.some((s) => s.id === id), `Missing CCB hymn: ${id}`);
  }

  for (const song of fullWorks) {
    const compiled = compileSongForInstrument(song.id, "trompete_bb", 1.0);
    assert.ok(compiled.steps.length >= 40, `${song.id} too few steps: ${compiled.steps.length}`);
    assert.ok(
      compiled.totalDurationMs >= 42000,
      `${song.id} too short: ${(compiled.totalDurationMs / 1000).toFixed(1)}s`
    );
    const sections = new Set(compiled.steps.map((st) => st.section));
    assert.ok(sections.size >= 2, `${song.id} should have multiple sections`);
  }
});

test("Every song compiles cleanly inside playable range with monotonic timestamps (51 combos)", () => {
  const instKeys = Object.keys(INSTRUMENTS);
  for (const song of REPERTOIRE) {
    for (const instKey of instKeys) {
      const inst = INSTRUMENTS[instKey];
      const [lo, hi] = inst.playableMidiRange;
      const compiled = compileSongForInstrument(song.id, instKey, 1.0);

      let prevEnd = 0;
      for (const step of compiled.steps) {
        assert.equal(step.startMs, prevEnd, `Non-monotonic startMs on ${song.id}`);
        assert.ok(step.endMs > step.startMs);
        prevEnd = step.endMs;
        if (step.isRest) continue;
        assert.ok(
          step.midi >= lo && step.midi <= hi,
          `${song.id} on ${instKey}: MIDI ${step.midi} outside [${lo}, ${hi}]`
        );
        assert.ok(inst.partials.includes(step.partial));
        for (const v of step.valves) {
          assert.ok(v >= 1 && v <= inst.valves);
        }
        assert.ok(step.section && step.writtenLabelPt);
      }
      assert.equal(compiled.totalDurationMs, prevEnd);
    }
  }
});

test("compileCustomTrack auto-fits extreme imported score notes into all 3 instruments", () => {
  const parsed = parseAbcScore("T:Super High\nK:C\nL:1/4\nc' d' e' f' g' a' b' c''", "high.abc");
  for (const instKey of Object.keys(INSTRUMENTS)) {
    const [lo, hi] = INSTRUMENTS[instKey].playableMidiRange;
    const compiled = compileCustomTrack(parsed, 0, instKey, 1.0);
    assert.equal(compiled.steps.length, 8);
    for (const s of compiled.steps) {
      assert.ok(s.midi >= lo && s.midi <= hi, `${instKey}: MIDI ${s.midi} out of [${lo}, ${hi}]`);
    }
  }
});

test("speedMultiplier scales durationMs inversely", () => {
  const normal = compileSongForInstrument("tico_tico", "trompete_bb", 1.0);
  const fast = compileSongForInstrument("tico_tico", "trompete_bb", 1.25);
  assert.ok(Math.abs(normal.totalDurationMs / fast.totalDurationMs - 1.25) < 0.02);
});
