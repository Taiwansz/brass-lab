# BRASS LAB

Standalone, zero-dependency physical acoustic brass synthesizer, crafted isometric mechanical valve rig, and live microphone YIN intonation bench built for **Tuba Bb (4 pistons)** and **Flugelhorn Bb (3 pistons)**.

## Features

- **Exact Brass Tubing Acoustics (`src/acoustics.mjs`)**:
  - Open conical bore lengths: **Tuba Bb** (`548.8 cm`, `Bb0` fundamental) and **Flugelhorn Bb** (`137.2 cm`, `Bb2` fundamental).
  - Exact individual valve slide additions (`-2, -1, -3, -5` semitones) and real additive sharpness deviation when combining valves (`1-2 = +10.6c`, `1-3 = +30.3c`, `1-2-3 = +53.5c`) compared directly against pure single-valve alternatives (such as Tuba 4th valve `0.0c`).
  - Natural 7th harmonic flatness (`-31.2c`) and ambient air temperature compensation (`c = 331.3 + 0.606 * T`).
  - YIN autocorrelation pitch detection (`detectPitchYIN`) with CMNDF, silence gate, and parabolic interpolation.
- **Crafted Isometric Mechanical Valve Rig (`src/valve-rig.mjs`)**:
  - Built on vendored isometric solid, lathe, and tube geometry modules (`src/iso/`).
  - Rear tuning slide crooks scaled proportionally to real acoustic tubing length.
  - Critically damped spring-driven pistons that plunge on keypress or click, illuminating active airflow paths through engaged valve loops.
- **Real-Time Web Audio Brass Synthesizer (`src/synth.mjs`)**:
  - Zero audio samples: saw/triangle/sub lip-reed excitation, breath noise chiff, dynamic conical bell low-pass and formant filters, optional vibrato LFO, and procedurally generated hall impulse reverb.
- **Live Microphone Tuner (`src/tuner.mjs`)**:
  - Captures raw mic audio (`4096`-sample buffer for low Tuba fundamentals) and highlights optimal valve fingerings directly on the isometric rig.
- **Curated Practice Drills**:
  - Intonation Proof (`1-3` vs `4th` / `1-2` vs `3rd`), Lip Slurs, Bb Major Orchestral Arpeggio, Solemn Chorale Cadence, and Chromatic Piston Descent.

## Controls

| Input | Action |
| --- | --- |
| `1`, `2`, `3`, `4` (or `J`, `K`, `L`, `;`) | Press / toggle valves |
| `Space` | Blow horn (smooth portamento slur across valve changes) |
| `ArrowUp` / `ArrowDown` | Shift harmonic partial (`n = 1..8`) |
| `Tab` | Switch between Tuba Bb (4V) and Flugelhorn Bb (3V) |
| `0` / `Esc` | Open bore (release all valves) |

## Run Locally

```bash
python serve.py --port 7842
```

Open `http://127.0.0.1:7842` in a modern browser (or double-click `ABRIR_BRASS_LAB.bat` on Windows).

## Tests

```bash
node --test tests/acoustics.test.mjs
```
