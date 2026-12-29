/**
 * BRASS LAB - Controlador Principal do Estúdio Espacial 3D
 * Integra física acústica exata, palco Three.js 3D, sintetizador Web Audio,
 * afinador de microfone YIN, visualizadores Canvas 2D e estudos automatizados.
 */
import {
  INSTRUMENTS,
  DRILLS,
  computeAcousticState,
  suggestFingering,
  midiToNoteName,
} from "./acoustics.mjs";
import {
  REPERTOIRE,
  compileSongForInstrument,
  compileCustomTrack,
} from "./repertoire.mjs";
import { parseScoreFile } from "./score-importer.mjs";
import { createBrassStage3D } from "./brass-stage-3d.mjs";
import { BrassSynth } from "./synth.mjs";
import { MicTuner } from "./tuner.mjs";
import {
  renderTunerDial,
  renderStandingWave,
  renderHarmonicSpectrum,
} from "./visualizer.mjs";

const INSTRUMENT_ORDER = ["trompete_bb", "flugel_bb", "tuba_bb"];
const DEFAULT_INSTRUMENT = INSTRUMENTS.trompete_bb ? "trompete_bb" : Object.keys(INSTRUMENTS)[0];

const DRILL_LABELS_PT = {
  prova_afinacao: "Prova Afinação (1-3 / 3ª Bomba)",
  extensao_3p: "Extensão 3P e Harmônicos",
  flexibilidade: "Flexibilidade Labial",
  coral_solene: "Coral Solene (Mib / Sib)",
  cromatica: "Descida Cromática",
};

const state = {
  instrumentKey: DEFAULT_INSTRUMENT,
  activeValves: [],
  partial: INSTRUMENTS[DEFAULT_INSTRUMENT]?.defaultPartial ?? 2,
  thirdSlideCm: 0,
  tempC: 20,
  naturalPhysics: true,
  valveMode: "latch", // "latch" | "hold"
  breath: 0.72,
  reverbMix: 0.28,
  vibratoDepth: 0.18,
  cameraPreset: "studio",
  blowing: false,
  micActive: false,
  micReading: null,
  drillRunning: false,
  songRunning: false,
  songPaused: false,
  drillTimers: [],
  songSpeed: 1.0,
  autoTrigger: true,
  smoothedCents: 0,
};

const importedScores = new Map();
const playback = {
  compiled: null,
  songId: null,
  elapsedMs: 0,
  lastTickMs: 0,
  activeStepIdx: -1,
  noteCurrentlyOn: false,
};

const els = {
  stage3d: document.getElementById("stage3d"),
  modeBadge: document.getElementById("modeBadge"),
  physicsToggle: document.getElementById("physicsToggle"),
  physicsLabel: document.getElementById("physicsLabel"),
  micToggle: document.getElementById("micToggle"),
  micLabel: document.getElementById("micLabel"),
  micNotice: document.getElementById("micNotice"),
  thirdSlideSection: document.getElementById("thirdSlideSection"),
  thirdSlideSlider: document.getElementById("thirdSlideSlider"),
  thirdSlideVal: document.getElementById("thirdSlideVal"),
  thirdSlideRec: document.getElementById("thirdSlideRec"),
  thirdSlideNote: document.getElementById("thirdSlideNote"),
  autoSlideBtn: document.getElementById("autoSlideBtn"),
  tunerCanvas: document.getElementById("tunerCanvas"),
  waveCanvas: document.getElementById("waveCanvas"),
  spectrumCanvas: document.getElementById("spectrumCanvas"),
  waveTempLabel: document.getElementById("waveTempLabel"),
  audioStateLabel: document.getElementById("audioStateLabel"),
  metricWritten: document.getElementById("metricWritten"),
  metricConcert: document.getElementById("metricConcert"),
  metricRegister: document.getElementById("metricRegister"),
  metricFingering: document.getElementById("metricFingering"),
  metricFreq: document.getElementById("metricFreq"),
  metricValveErr: document.getElementById("metricValveErr"),
  sugText: document.getElementById("sugText"),
  valveButtons: document.getElementById("valveButtons"),
  blowBtn: document.getElementById("blowBtn"),
  blowLabel: document.getElementById("blowLabel"),
  clearValvesBtn: document.getElementById("clearValvesBtn"),
  partialButtons: document.getElementById("partialButtons"),
  partialReadout: document.getElementById("partialReadout"),
  breathSlider: document.getElementById("breathSlider"),
  breathVal: document.getElementById("breathVal"),
  tempSlider: document.getElementById("tempSlider"),
  tempVal: document.getElementById("tempVal"),
  reverbSlider: document.getElementById("reverbSlider"),
  reverbVal: document.getElementById("reverbVal"),
  vibratoSlider: document.getElementById("vibratoSlider"),
  vibratoVal: document.getElementById("vibratoVal"),
  songsPane: document.getElementById("songsPane"),
  drillsPane: document.getElementById("drillsPane"),
  songSelect: document.getElementById("songSelect"),
  importedOptGroup: document.getElementById("importedOptGroup"),
  scoreFileInput: document.getElementById("scoreFileInput"),
  importScoreBtn: document.getElementById("importScoreBtn"),
  importTrackRow: document.getElementById("importTrackRow"),
  importTrackSelect: document.getElementById("importTrackSelect"),
  songSpeedSlider: document.getElementById("songSpeedSlider"),
  songBpmVal: document.getElementById("songBpmVal"),
  autoTriggerChk: document.getElementById("autoTriggerChk"),
  playSongBtn: document.getElementById("playSongBtn"),
  stopSongBtn: document.getElementById("stopSongBtn"),
  songSeekSlider: document.getElementById("songSeekSlider"),
  songTimeLabel: document.getElementById("songTimeLabel"),
  songSectionBadge: document.getElementById("songSectionBadge"),
  playerTicker: document.getElementById("playerTicker"),
  dropOverlay: document.getElementById("dropOverlay"),
  drillSelect: document.getElementById("drillSelect"),
  playDrillBtn: document.getElementById("playDrillBtn"),
  stopDrillBtn: document.getElementById("stopDrillBtn"),
  drillStepLabel: document.getElementById("drillStepLabel"),
  drillStatus: document.getElementById("drillStatus"),
  noteRibbon: document.getElementById("noteRibbon"),
  ribbonRangeLabel: document.getElementById("ribbonRangeLabel"),
};

function fmtPt(num, digits = 1) {
  return Number(num).toFixed(digits).replace(".", ",");
}

function formatDualNote(noteObj) {
  if (!noteObj) return "--";
  if (noteObj.labelPt) return `${noteObj.labelPt} · ${noteObj.label}`;
  return noteObj.label || "--";
}

function getRegisterLabel(midi, inst) {
  const floor = inst.chromaticFloorMidi ?? inst.playableMidiRange[0];
  if (midi < floor) return "Pedal";
  if (inst.key === "tuba_bb") {
    if (midi <= 35) return "Grave";
    if (midi <= 47) return "Médio";
    return "Agudo";
  }
  if (midi <= 59) return "Grave";
  if (midi <= 71) return "Médio";
  if (midi <= 82) return "Agudo";
  return "Superagudo";
}

function getAudioStatePt(raw) {
  if (raw === "running") return "ÁUDIO ATIVO";
  if (raw === "suspended") return "EM ESPERA";
  return "ÁUDIO PRONTO";
}

const synth = new BrassSynth();
const micTuner = new MicTuner();

let stage3d = null;
try {
  stage3d = createBrassStage3D(els.stage3d, state.instrumentKey, {
    onValveToggle: (vNum) => handleValveInput(vNum, true),
  });
} catch (err) {
  if (els.stage3d) {
    const fallback = document.createElement("div");
    fallback.className = "stage-fallback";
    fallback.textContent = "Palco WebGL indisponível neste navegador. Telemetria e síntese seguem ativas.";
    els.stage3d.appendChild(fallback);
  }
}

function getAcoustic() {
  return computeAcousticState({
    instrumentKey: state.instrumentKey,
    valves: state.activeValves,
    partial: state.partial,
    tempC: state.tempC,
    naturalPhysics: state.naturalPhysics,
    thirdSlideCm: state.thirdSlideCm,
  });
}

function showNotice(msg) {
  if (!msg) {
    els.micNotice.hidden = true;
    els.micNotice.textContent = "";
    return;
  }
  els.micNotice.hidden = false;
  els.micNotice.textContent = msg;
}

function populateDrillOptions() {
  if (!els.drillSelect || !DRILLS) return;
  const availableKeys = Object.keys(DRILLS);
  const preferredOrder = ["prova_afinacao", "extensao_3p", "flexibilidade", "coral_solene", "cromatica"];
  const ordered = [
    ...preferredOrder.filter((k) => availableKeys.includes(k)),
    ...availableKeys.filter((k) => !preferredOrder.includes(k)),
  ];
  const currentVal = els.drillSelect.value;
  els.drillSelect.innerHTML = "";
  for (const key of ordered) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = DRILL_LABELS_PT[key] || DRILLS[key].name || key;
    els.drillSelect.appendChild(opt);
  }
  if (ordered.includes(currentVal)) {
    els.drillSelect.value = currentVal;
  }
}

function buildValveButtons() {
  const inst = INSTRUMENTS[state.instrumentKey];
  const acoustic = getAcoustic();
  els.valveButtons.innerHTML = "";
  els.valveButtons.style.gridTemplateColumns = `repeat(${inst.valves}, minmax(50px, 1fr))`;

  for (const item of acoustic.valveBreakdown) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "valve-btn";
    btn.dataset.vbtn = String(item.valve);
    btn.setAttribute("aria-label", `Pisto ${item.valve}, menos ${item.semitones} semitons`);
    btn.innerHTML =
      `<span class="v-top"><span class="v-num">${item.valve}</span>` +
      `<span class="v-semi">-${item.semitones} st</span></span>` +
      `<span class="v-cm">+${fmtPt(item.addedCm, 1)} cm</span>`;

    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      if (state.valveMode === "hold") {
        setValvePressed(item.valve, true);
      } else {
        handleValveInput(item.valve, true);
      }
    });
    const release = () => {
      if (state.valveMode === "hold") {
        setValvePressed(item.valve, false);
      }
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);

    els.valveButtons.appendChild(btn);
  }
}

function buildPartialButtons() {
  const inst = INSTRUMENTS[state.instrumentKey];
  const count = inst.partials.length;
  els.partialButtons.innerHTML = "";
  els.partialButtons.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;

  for (const p of inst.partials) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "partial-btn";
    btn.dataset.partial = String(p);
    btn.textContent = `n${p}`;
    btn.title = `Parcial harmônica ${p}`;
    btn.addEventListener("click", () => {
      state.partial = p;
      syncState();
    });
    els.partialButtons.appendChild(btn);
  }
}

function buildNoteRibbon() {
  const inst = INSTRUMENTS[state.instrumentKey];
  const [lo, hi] = inst.playableMidiRange;
  const transpose = inst.transposeSemitones || 0;
  const isTransposing = transpose > 0;
  const floorMidi = inst.chromaticFloorMidi ?? lo;

  const loNote = midiToNoteName(lo + transpose);
  const hiNote = midiToNoteName(hi + transpose);
  els.ribbonRangeLabel.textContent = `${loNote.labelPt || loNote.label} — ${hiNote.labelPt || hiNote.label} ${
    isTransposing ? "escrita" : "real"
  }`;

  els.noteRibbon.innerHTML = "";

  for (let midi = lo; midi <= hi; midi++) {
    const displayMidi = isTransposing ? midi + transpose : midi;
    const note = midiToNoteName(displayMidi);
    const labelPt = note.labelPt || note.label;
    const match = labelPt.match(/^([^\d-]+)(-?\d+)$/);
    const noteName = match ? match[1] : note.name;
    const octave = match ? match[2] : String(note.octave);
    const isAcc = note.name.includes("b") || noteName.includes("#") || noteName.includes("b");
    const isPedal = midi < floorMidi;
    const zone = getRegisterLabel(midi, inst);

    const btn = document.createElement("button");
    btn.type = "button";
    let cls = "note-key";
    if (isAcc) cls += " is-accidental";
    if (isPedal) cls += " is-pedal";
    else if (zone === "Superagudo") cls += " is-superhigh";
    else if (zone === "Agudo") cls += " is-high";
    btn.className = cls;
    btn.dataset.midi = String(midi);
    btn.title = `${labelPt} (${zone})`;
    btn.innerHTML = `<span>${noteName}</span><small>${octave}</small>`;

    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      stopDrill();
      const sug = suggestFingering(midi, state.instrumentKey);
      if (sug.primary) {
        state.activeValves = [...sug.primary.valves];
        state.partial = sug.primary.partial;
        state.blowing = true;
        syncState();
        synth.noteOn();
      }
    });
    const up = () => {
      if (!state.drillRunning && state.blowing) {
        state.blowing = false;
        synth.noteOff();
        syncState();
      }
    };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("pointercancel", up);

    els.noteRibbon.appendChild(btn);
  }
}

function setValvePressed(valveNum, pressed) {
  const inst = INSTRUMENTS[state.instrumentKey];
  if (valveNum < 1 || valveNum > inst.valves) return;
  const set = new Set(state.activeValves);
  if (pressed) set.add(valveNum);
  else set.delete(valveNum);
  state.activeValves = Array.from(set).sort((a, b) => a - b);
  syncState();
}

function handleValveInput(valveNum, isToggle) {
  const inst = INSTRUMENTS[state.instrumentKey];
  if (valveNum < 1 || valveNum > inst.valves) return;
  if (isToggle) {
    const has = state.activeValves.includes(valveNum);
    setValvePressed(valveNum, !has);
  }
}

function setThirdSlide(cm) {
  const inst = INSTRUMENTS[state.instrumentKey];
  const maxCm = inst.thirdSlideMaxCm ?? 3.5;
  const clamped = Math.max(0, Math.min(maxCm, Number(cm) || 0));
  state.thirdSlideCm = inst.hasThirdSlideTrigger ? clamped : 0;
  els.thirdSlideSlider.value = String(state.thirdSlideCm);
  syncState();
}

function setCameraPreset(preset) {
  const valid = ["studio", "pistons", "bell"];
  if (!valid.includes(preset)) return;
  state.cameraPreset = preset;
  document.querySelectorAll(".cam-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.cam === preset);
  });
  if (stage3d && typeof stage3d.setCameraPreset === "function") {
    stage3d.setCameraPreset(preset);
  }
}

function switchInstrument(newKey) {
  if (!INSTRUMENTS[newKey] || newKey === state.instrumentKey) return;
  stopDrill();
  state.instrumentKey = newKey;
  const inst = INSTRUMENTS[newKey];
  state.activeValves = [];
  state.partial = inst.defaultPartial;
  state.thirdSlideCm = 0;

  els.thirdSlideSlider.max = String(inst.thirdSlideMaxCm ?? 3.5);
  els.thirdSlideSlider.value = "0";

  document.querySelectorAll("[data-inst]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.inst === newKey);
  });

  if (stage3d && typeof stage3d.setInstrument === "function") {
    stage3d.setInstrument(newKey);
  }
  micTuner.setInstrument(newKey);
  buildValveButtons();
  buildPartialButtons();
  buildNoteRibbon();
  syncState();
}

function buildDiagnosticText(ac, inst, sug) {
  const err = ac.valveErrorCents;
  const errSign = err > 0 ? "+" : "";
  const recCm = ac.recommendedSlidePullCm ?? 0;

  if (inst.hasThirdSlideTrigger) {
    if (recCm > 0.05 && Math.abs(err) > 5.5) {
      return `Puxe a 3ª bomba em +${fmtPt(recCm, 1)} cm para zerar (${errSign}${fmtPt(err, 1)}c)`;
    }
    if (Math.abs(err) <= 5.5 && state.thirdSlideCm > 0.05) {
      return `Afinação compensada pelo gatilho (+${fmtPt(state.thirdSlideCm, 1)} cm).`;
    }
  } else if (sug && sug.primary) {
    const curLabel = ac.fingeringLabelPt || ac.fingeringLabel || "Aberto";
    if (
      sug.primary.valves.includes(4) &&
      !ac.activeValves.includes(4) &&
      Math.abs(err) > Math.abs(sug.primary.valveErrorCents) + 3
    ) {
      return "Use o 4º pisto [4] para zerar o desvio";
    }
    if (
      (sug.primary.fingeringLabelPt || sug.primary.fingeringLabel) !== curLabel &&
      Math.abs(err) > Math.abs(sug.primary.valveErrorCents) + 3
    ) {
      return `Use [${sug.primary.fingeringLabel}] (n=${sug.primary.partial}) para reduzir para ${fmtPt(
        sug.primary.valveErrorCents,
        1
      )}c`;
    }
  }

  const extra = ac.partial === 7 ? " · 7º harmônico ~31c baixo" : "";
  if (ac.activeValves.length === 0) {
    return `Tubo aberto centrado (${fmtPt(err, 1)}c).${extra}`;
  }
  const fLabel = ac.fingeringLabelPt || ac.fingeringLabel;
  return `Dedilhado [${fLabel}] estável (${errSign}${fmtPt(err, 1)}c).${extra}`;
}

function syncState() {
  const inst = INSTRUMENTS[state.instrumentKey];
  const ac = getAcoustic();
  const hasTrigger = Boolean(inst.hasThirdSlideTrigger);
  const recPull = ac.recommendedSlidePullCm ?? 0;

  // Atualizar sintetizador
  synth.setParams({
    frequencyHz: ac.frequencyHz,
    breath: state.breath,
    instrumentKey: state.instrumentKey,
    reverbMix: state.reverbMix,
    vibratoDepth: state.vibratoDepth,
  });

  // Atualizar palco 3D
  const stageValves =
    state.micActive && state.micReading && state.micReading.suggestedFingering
      ? state.micReading.suggestedFingering.valves
      : ac.activeValves;

  if (stage3d && typeof stage3d.update === "function") {
    stage3d.update({
      activeValves: stageValves,
      thirdSlideCm: state.thirdSlideCm,
      blowing: state.blowing || (state.micActive && Boolean(state.micReading)),
      breath:
        state.micActive && state.micReading
          ? Math.min(1, state.micReading.rms * 6)
          : state.breath,
      valveErrorCents: ac.valveErrorCents,
    });
  }

  // Atualizar seção do gatilho da 3ª bomba
  els.thirdSlideSlider.disabled = !hasTrigger;
  els.autoSlideBtn.disabled = !hasTrigger;
  els.thirdSlideNote.hidden = hasTrigger;
  els.thirdSlideVal.textContent = `${fmtPt(state.thirdSlideCm, 1)} cm`;
  els.thirdSlideRec.textContent = hasTrigger
    ? `Rec: +${fmtPt(recPull, 1)} cm`
    : "Não aplicável";
  const writtenLabelEl = els.metricWritten?.previousElementSibling;
  if (writtenLabelEl) {
    writtenLabelEl.textContent = inst.transposeSemitones > 0 ? "Escrita (Sib)" : "Nota (Clave Fá)";
  }

  // Cabeçalhos e controles
  els.waveTempLabel.textContent = `${fmtPt(state.tempC, 1)} °C · ${fmtPt(ac.speedOfSoundMs, 1)} m/s`;
  els.partialReadout.textContent = `n = ${ac.partial}`;
  els.physicsToggle.classList.toggle("is-active", state.naturalPhysics);
  els.physicsLabel.textContent = state.naturalPhysics ? "Física Natural" : "Compensada";
  els.blowBtn.classList.toggle("is-blowing", state.blowing);
  els.blowLabel.textContent = state.blowing ? "Soando (Solte Espaço)" : "Soprar (Espaço)";

  // Telemetria
  if (state.micActive && state.micReading) {
    const r = state.micReading;
    const sf = r.suggestedFingering;
    const writtenNote = midiToNoteName(r.nearestMidi + (inst.transposeSemitones || 0));
    els.metricWritten.textContent = formatDualNote(writtenNote);
    els.metricConcert.textContent = formatDualNote(r.note);
    els.metricRegister.textContent = getRegisterLabel(r.nearestMidi, inst);
    els.metricFingering.textContent = sf
      ? sf.fingeringLabelPt || sf.fingeringLabel
      : "--";
    els.metricFreq.textContent = `${fmtPt(r.frequency, 2)} Hz`;
    els.metricValveErr.textContent = `${r.cents > 0 ? "+" : ""}${fmtPt(r.cents, 1)} c`;
    els.metricValveErr.className = `metric-val num-val ${
      Math.abs(r.cents) <= 5.5 ? "metric-pure" : "metric-sharp"
    }`;
    els.sugText.textContent = sf
      ? `Sugerido [${sf.fingeringLabelPt || sf.fingeringLabel}] em n=${sf.partial} (${fmtPt(
          sf.valveErrorCents,
          1
        )}c natural)`
      : "Nota fora da extensão padrão do instrumento.";
  } else {
    els.metricWritten.textContent = formatDualNote(ac.writtenNote);
    els.metricConcert.textContent = formatDualNote(ac.concertNote);
    els.metricRegister.textContent =
      ac.registerZone || getRegisterLabel(ac.targetMidi, inst);
    els.metricFingering.textContent =
      ac.fingeringLabelPt ||
      (ac.activeValves.length === 0 ? "Aberto" : ac.activeValves.join("-"));
    els.metricFreq.textContent = `${fmtPt(ac.frequencyHz, 2)} Hz`;
    const errSign = ac.valveErrorCents > 0 ? "+" : "";
    els.metricValveErr.textContent = `${errSign}${fmtPt(ac.valveErrorCents, 1)} c`;
    els.metricValveErr.className = `metric-val num-val ${
      Math.abs(ac.valveErrorCents) > 12 ? "metric-sharp" : "metric-pure"
    }`;

    const sug = suggestFingering(ac.targetMidi, state.instrumentKey);
    els.sugText.textContent = buildDiagnosticText(ac, inst, sug);
  }

  // Destaques visuais
  document.querySelectorAll("[data-vbtn]").forEach((btn) => {
    const num = Number(btn.dataset.vbtn);
    btn.classList.toggle("is-active", state.activeValves.includes(num));
  });
  document.querySelectorAll("[data-partial]").forEach((btn) => {
    btn.classList.toggle("is-active", Number(btn.dataset.partial) === state.partial);
  });
  document.querySelectorAll("[data-midi]").forEach((btn) => {
    btn.classList.toggle("is-current", Number(btn.dataset.midi) === ac.targetMidi);
  });

  els.audioStateLabel.textContent = state.micActive
    ? "MICROFONE YIN"
    : state.blowing
    ? "SINTETIZADOR ATIVO"
    : getAudioStatePt(synth.getAudioState());
}

function fmtTime(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getSongObjById(id) {
  if (importedScores.has(id)) return importedScores.get(id);
  return REPERTOIRE.find((item) => item.id === id) || REPERTOIRE[0];
}

function compileSelectedSong(songId) {
  const id = songId || els.songSelect?.value || REPERTOIRE[0]?.id;
  if (importedScores.has(id)) {
    const score = importedScores.get(id);
    const trackIdx = Number(els.importTrackSelect?.value ?? score.defaultTrackIndex ?? 0);
    // Compile at speed 1.0 so live speed multiplier scales playback time smoothly!
    return compileCustomTrack(score, trackIdx, state.instrumentKey, 1.0);
  }
  return compileSongForInstrument(id, state.instrumentKey, 1.0);
}

function refreshImportTrackUI(songObj) {
  if (!els.importTrackRow || !els.importTrackSelect) return;
  if (songObj && songObj.isImported && Array.isArray(songObj.tracks) && songObj.tracks.length > 1) {
    els.importTrackSelect.innerHTML = "";
    songObj.tracks.forEach((tr) => {
      const opt = document.createElement("option");
      opt.value = String(tr.index);
      opt.textContent = `${tr.name} (${tr.noteCount} notas)`;
      els.importTrackSelect.appendChild(opt);
    });
    els.importTrackSelect.value = String(songObj.defaultTrackIndex ?? 0);
    els.importTrackRow.hidden = false;
  } else {
    els.importTrackRow.hidden = true;
    els.importTrackSelect.innerHTML = "";
  }
}

function updateTimelineUI() {
  const compiled = playback.compiled;
  if (!compiled) return;
  const total = Math.max(1, compiled.totalDurationMs);
  const clamped = Math.max(0, Math.min(total, playback.elapsedMs));
  const frac = clamped / total;
  if (els.songSeekSlider) els.songSeekSlider.value = String(Math.round(frac * 1000));
  if (els.songTimeLabel) {
    els.songTimeLabel.textContent = `${fmtTime(clamped / state.songSpeed)} / ${fmtTime(total / state.songSpeed)}`;
  }
}

function updateSongMeta() {
  if (!els.songSelect || !els.songBpmVal) return;
  const song = getSongObjById(els.songSelect.value);
  if (!song) return;
  refreshImportTrackUI(song);
  const bpm = Math.round(song.bpm * state.songSpeed);
  els.songBpmVal.textContent = `${bpm} BPM`;

  if (!state.songRunning && !state.songPaused) {
    try {
      const compiled = compileSelectedSong(song.id);
      playback.compiled = compiled;
      playback.songId = song.id;
      playback.elapsedMs = 0;
      playback.activeStepIdx = -1;
      updateTimelineUI();
      if (els.songSectionBadge) {
        els.songSectionBadge.textContent = compiled.steps[0]?.section || "Pronto";
      }
      if (els.playerTicker) {
        const tag = song.isExcerpt ? "Motivo" : song.isImported ? "Importada" : "Integral";
        const base = song.shortTitle || song.title;
        els.playerTicker.textContent = base.includes(tag)
          ? `Pronto · ${base}`
          : `Pronto · ${base} (${tag})`;
      }
    } catch (err) {
      if (els.playerTicker) els.playerTicker.textContent = `Erro: ${err.message}`;
    }
  }
}

function stopPlayback() {
  state.drillTimers.forEach((id) => clearTimeout(id));
  state.drillTimers = [];
  if (state.drillRunning || state.songRunning || playback.noteCurrentlyOn) {
    state.drillRunning = false;
    state.songRunning = false;
    state.songPaused = false;
    state.blowing = false;
    playback.noteCurrentlyOn = false;
    synth.noteOff();
  }
  playback.elapsedMs = 0;
  playback.activeStepIdx = -1;
  if (els.playDrillBtn) els.playDrillBtn.disabled = false;
  if (els.stopDrillBtn) els.stopDrillBtn.disabled = true;
  if (els.playSongBtn) {
    els.playSongBtn.disabled = false;
    els.playSongBtn.textContent = "Tocar";
  }
  if (els.stopSongBtn) els.stopSongBtn.disabled = true;
  if (els.drillStepLabel) els.drillStepLabel.textContent = "PRONTO";
  updateTimelineUI();
  syncState();
}

function stopDrill() {
  stopPlayback();
}

function applyStepVisuals(step, steps) {
  if (els.drillStepLabel) {
    els.drillStepLabel.textContent = `${String(step.index + 1).padStart(2, "0")}/${steps.length}`;
  }
  if (els.songSectionBadge && step.section) {
    els.songSectionBadge.textContent = step.section;
  }

  if (step.isRest) {
    if (els.playerTicker) {
      els.playerTicker.textContent = `${String(step.index + 1).padStart(2, "0")}/${steps.length} · Pausa`;
    }
    return;
  }

  const inst = INSTRUMENTS[state.instrumentKey];
  state.activeValves = [...step.valves];
  state.partial = step.partial;
  state.breath = step.breath ?? 0.76;
  if (els.breathSlider) els.breathSlider.value = String(Math.round(state.breath * 100));
  if (els.breathVal) els.breathVal.textContent = `${Math.round(state.breath * 100)}%`;

  if (inst.hasThirdSlideTrigger && state.autoTrigger) {
    state.thirdSlideCm = Math.max(
      0,
      Math.min(inst.thirdSlideMaxCm ?? 3.5, step.recommendedSlidePullCm ?? 0)
    );
    if (els.thirdSlideSlider) els.thirdSlideSlider.value = String(state.thirdSlideCm);
  }

  const nextNote = steps.slice(step.index + 1).find((s) => !s.isRest);
  const nextTxt = nextNote ? ` -> ${nextNote.writtenLabelPt} [${nextNote.fingeringLabelPt}]` : "";
  if (els.playerTicker) {
    els.playerTicker.textContent = `${String(step.index + 1).padStart(2, "0")}/${steps.length} · ${step.writtenLabelPt} [${step.fingeringLabelPt}]${nextTxt}`;
  }
}

function findStepIndexAt(steps, elapsedMs) {
  let lo = 0;
  let hi = steps.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (elapsedMs < steps[mid].startMs) hi = mid - 1;
    else if (elapsedMs >= steps[mid].endMs) lo = mid + 1;
    else return mid;
  }
  return steps.length - 1;
}

function tickSongTimeline(nowMs) {
  if (!state.songRunning || !playback.compiled) return;
  const dt = Math.max(0, Math.min(80, nowMs - playback.lastTickMs));
  playback.lastTickMs = nowMs;
  playback.elapsedMs += dt * state.songSpeed;

  const { compiled } = playback;
  if (playback.elapsedMs >= compiled.totalDurationMs) {
    const title = compiled.song.shortTitle || compiled.song.title;
    stopPlayback();
    if (els.playerTicker) els.playerTicker.textContent = `Concluído · ${title}`;
    return;
  }

  const idx = findStepIndexAt(compiled.steps, playback.elapsedMs);
  const step = compiled.steps[idx];
  const localMs = playback.elapsedMs - step.startMs;

  if (idx !== playback.activeStepIdx) {
    playback.activeStepIdx = idx;
    applyStepVisuals(step, compiled.steps);
    if (step.isRest) {
      state.blowing = false;
      playback.noteCurrentlyOn = false;
      synth.noteOff();
    } else {
      state.blowing = true;
      playback.noteCurrentlyOn = true;
      syncState();
      synth.noteOn({ articulation: step.articulation || "marcato" });
    }
    syncState();
  } else if (!step.isRest && playback.noteCurrentlyOn) {
    const gateMs = Math.max(45, step.durationMs * step.gateRatio);
    if (gateMs < step.durationMs - 18 && localMs >= gateMs) {
      state.blowing = false;
      playback.noteCurrentlyOn = false;
      synth.noteOff();
      syncState();
    }
  }

  updateTimelineUI();
}

function playSong(explicitId) {
  const targetId =
    explicitId && (importedScores.has(explicitId) || REPERTOIRE.some((item) => item.id === explicitId))
      ? explicitId
      : els.songSelect?.value || REPERTOIRE[0]?.id;

  if (state.songRunning && !explicitId) {
    // Pausar
    state.songRunning = false;
    state.songPaused = true;
    state.blowing = false;
    playback.noteCurrentlyOn = false;
    synth.noteOff();
    if (els.playSongBtn) els.playSongBtn.textContent = "Retomar";
    syncState();
    return;
  }

  if (state.songPaused && !explicitId && playback.songId === targetId && playback.compiled) {
    // Retomar
    state.songPaused = false;
    state.songRunning = true;
    playback.lastTickMs = performance.now();
    playback.activeStepIdx = -1;
    if (els.playSongBtn) els.playSongBtn.textContent = "Pausar";
    synth.ensureContext();
    return;
  }

  stopPlayback();
  if (state.micActive) toggleMic();
  if (els.songSelect && targetId) els.songSelect.value = targetId;

  let compiled;
  try {
    compiled = compileSelectedSong(targetId);
  } catch (err) {
    if (els.playerTicker) els.playerTicker.textContent = `Erro: ${err.message}`;
    return;
  }

  playback.compiled = compiled;
  playback.songId = targetId;
  playback.elapsedMs = 0;
  playback.lastTickMs = performance.now();
  playback.activeStepIdx = -1;
  playback.noteCurrentlyOn = false;

  state.songRunning = true;
  state.songPaused = false;
  if (els.songBpmVal && compiled.song?.bpm) {
    els.songBpmVal.textContent = `${Math.round(compiled.song.bpm * state.songSpeed)} BPM`;
  }
  if (els.playSongBtn) els.playSongBtn.textContent = "Pausar";
  if (els.stopSongBtn) els.stopSongBtn.disabled = false;
  if (els.playDrillBtn) els.playDrillBtn.disabled = true;
  synth.ensureContext();
  updateTimelineUI();
  tickSongTimeline(performance.now());
}

function seekSong(fraction) {
  if (!playback.compiled) updateSongMeta();
  if (!playback.compiled) return;
  const f = Math.max(0, Math.min(1, Number(fraction) || 0));
  playback.elapsedMs = f * playback.compiled.totalDurationMs;
  playback.activeStepIdx = -1;
  const idx = findStepIndexAt(playback.compiled.steps, playback.elapsedMs);
  const step = playback.compiled.steps[idx];
  if (step) {
    applyStepVisuals(step, playback.compiled.steps);
    syncState();
  }
  updateTimelineUI();
}

function registerImportedScore(scoreObj, autoPlay = false) {
  importedScores.set(scoreObj.id, scoreObj);
  if (els.importedOptGroup) {
    els.importedOptGroup.hidden = false;
    const opt = document.createElement("option");
    opt.value = scoreObj.id;
    opt.textContent = `${scoreObj.shortTitle} (${scoreObj.tracks[scoreObj.defaultTrackIndex].noteCount}n)`;
    els.importedOptGroup.appendChild(opt);
  }
  // Garantir aba Musicas visivel
  document.querySelectorAll("[data-player-tab]").forEach((b) => {
    const active = b.dataset.playerTab === "songs";
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });
  if (els.songsPane) els.songsPane.hidden = false;
  if (els.drillsPane) els.drillsPane.hidden = true;
  if (els.songSelect) els.songSelect.value = scoreObj.id;
  refreshImportTrackUI(scoreObj);
  updateSongMeta();
  showNotice("");
  if (autoPlay) playSong(scoreObj.id);
}

async function handleScoreImportFile(file) {
  if (!file) return;
  try {
    const parsed = await parseScoreFile(file, file.name);
    registerImportedScore(parsed, true);
  } catch (err) {
    showNotice(err.message || "Falha ao importar partitura.");
  }
}

function playDrill(explicitKey) {
  stopDrill();
  if (state.micActive) toggleMic();

  const drillKey = explicitKey && DRILLS[explicitKey] ? explicitKey : els.drillSelect.value;
  if (explicitKey && DRILLS[explicitKey]) {
    els.drillSelect.value = explicitKey;
  }
  const drill = DRILLS[drillKey];
  if (!drill) return;
  const steps = drill[state.instrumentKey] || [];
  if (!steps.length) {
    els.drillStatus.textContent = "Este estudo não possui passos para o instrumento atual.";
    return;
  }

  state.drillRunning = true;
  els.playDrillBtn.disabled = true;
  els.stopDrillBtn.disabled = false;
  synth.ensureContext();

  let offsetMs = 0;
  steps.forEach((step, idx) => {
    const timer = setTimeout(() => {
      if (!state.drillRunning) return;
      if (Array.isArray(step.forceValves)) {
        state.activeValves = [...step.forceValves];
        if (step.partial) state.partial = step.partial;
      } else {
        const sug = suggestFingering(step.midi, state.instrumentKey);
        if (sug.primary) {
          state.activeValves = [...sug.primary.valves];
          state.partial = sug.primary.partial;
        }
      }
      if (typeof step.thirdSlideCm === "number") {
        const maxCm = INSTRUMENTS[state.instrumentKey].thirdSlideMaxCm ?? 3.5;
        state.thirdSlideCm = INSTRUMENTS[state.instrumentKey].hasThirdSlideTrigger
          ? Math.max(0, Math.min(maxCm, step.thirdSlideCm))
          : 0;
        els.thirdSlideSlider.value = String(state.thirdSlideCm);
      }
      state.breath = step.breath ?? 0.72;
      els.breathSlider.value = String(Math.round(state.breath * 100));
      els.breathVal.textContent = `${Math.round(state.breath * 100)}%`;

      state.blowing = true;
      els.drillStepLabel.textContent = `PASSO ${idx + 1}/${steps.length}`;
      els.drillStatus.textContent = `Executando: ${step.label}`;
      syncState();
      synth.noteOn();
    }, offsetMs);
    state.drillTimers.push(timer);
    offsetMs += step.durationMs;
  });

  const endTimer = setTimeout(() => {
    els.drillStatus.textContent = `Concluído: ${DRILL_LABELS_PT[drillKey] || drill.name}`;
    stopDrill();
  }, offsetMs + 180);
  state.drillTimers.push(endTimer);
}

async function toggleMic() {
  showNotice("");
  if (state.micActive) {
    micTuner.stop();
    state.micActive = false;
    state.micReading = null;
    els.micToggle.classList.remove("is-active");
    els.modeBadge.textContent = "MODELO";
    els.modeBadge.classList.remove("is-mic");
    syncState();
    return;
  }

  stopDrill();
  state.blowing = false;
  synth.noteOff();

  await micTuner.start({
    instrumentKey: state.instrumentKey,
    onReading: (reading) => {
      state.micReading = reading;
      syncState();
    },
    onError: (msg) => {
      showNotice(msg);
      state.micActive = false;
      els.micToggle.classList.remove("is-active");
      els.modeBadge.textContent = "MODELO";
      els.modeBadge.classList.remove("is-mic");
    },
  });

  if (micTuner.running) {
    state.micActive = true;
    els.micToggle.classList.add("is-active");
    els.modeBadge.textContent = "MIC YIN";
    els.modeBadge.classList.add("is-mic");
    syncState();
  }
}

// Eventos de UI
document.querySelectorAll("[data-inst]").forEach((btn) => {
  btn.addEventListener("click", () => switchInstrument(btn.dataset.inst));
});

document.querySelectorAll(".cam-btn").forEach((btn) => {
  btn.addEventListener("click", () => setCameraPreset(btn.dataset.cam));
});

document.querySelectorAll("[data-latch]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.valveMode = btn.dataset.latch;
    document.querySelectorAll("[data-latch]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.latch === state.valveMode);
    });
  });
});

els.physicsToggle.addEventListener("click", () => {
  state.naturalPhysics = !state.naturalPhysics;
  syncState();
});

els.micToggle.addEventListener("click", () => toggleMic());

els.thirdSlideSlider.addEventListener("input", () => {
  setThirdSlide(Number(els.thirdSlideSlider.value));
});

els.autoSlideBtn.addEventListener("click", () => {
  const inst = INSTRUMENTS[state.instrumentKey];
  if (!inst.hasThirdSlideTrigger) return;
  const ac = getAcoustic();
  setThirdSlide(ac.recommendedSlidePullCm ?? 0);
});

els.clearValvesBtn.addEventListener("click", () => {
  state.activeValves = [];
  syncState();
});

els.blowBtn.addEventListener("pointerdown", (ev) => {
  ev.preventDefault();
  stopDrill();
  state.blowing = true;
  syncState();
  synth.noteOn();
});
const releaseBlow = () => {
  if (!state.drillRunning && state.blowing) {
    state.blowing = false;
    synth.noteOff();
    syncState();
  }
};
els.blowBtn.addEventListener("pointerup", releaseBlow);
els.blowBtn.addEventListener("pointerleave", releaseBlow);
els.blowBtn.addEventListener("pointercancel", releaseBlow);

els.breathSlider.addEventListener("input", () => {
  state.breath = Number(els.breathSlider.value) / 100;
  els.breathVal.textContent = `${els.breathSlider.value}%`;
  syncState();
});
els.tempSlider.addEventListener("input", () => {
  state.tempC = Number(els.tempSlider.value);
  els.tempVal.textContent = `${state.tempC} °C`;
  syncState();
});
els.reverbSlider.addEventListener("input", () => {
  state.reverbMix = Number(els.reverbSlider.value) / 100;
  els.reverbVal.textContent = `${els.reverbSlider.value}%`;
  syncState();
});
els.vibratoSlider.addEventListener("input", () => {
  state.vibratoDepth = Number(els.vibratoSlider.value) / 100;
  els.vibratoVal.textContent = `${els.vibratoSlider.value}%`;
  syncState();
});

document.querySelectorAll("[data-player-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.playerTab;
    document.querySelectorAll("[data-player-tab]").forEach((b) => {
      const active = b.dataset.playerTab === tab;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });
    if (els.songsPane) els.songsPane.hidden = tab !== "songs";
    if (els.drillsPane) els.drillsPane.hidden = tab !== "drills";
  });
});

if (els.songSelect) {
  els.songSelect.addEventListener("change", () => {
    stopPlayback();
    updateSongMeta();
  });
}
if (els.importTrackSelect) {
  els.importTrackSelect.addEventListener("change", () => {
    stopPlayback();
    updateSongMeta();
  });
}
if (els.importScoreBtn && els.scoreFileInput) {
  els.importScoreBtn.addEventListener("click", () => els.scoreFileInput.click());
  els.scoreFileInput.addEventListener("change", async (ev) => {
    const file = ev.target.files?.[0];
    if (file) await handleScoreImportFile(file);
    ev.target.value = "";
  });
}
if (els.songSeekSlider) {
  els.songSeekSlider.addEventListener("input", () => {
    seekSong(Number(els.songSeekSlider.value) / 1000);
  });
}
if (els.songSpeedSlider) {
  els.songSpeedSlider.addEventListener("input", () => {
    state.songSpeed = Number(els.songSpeedSlider.value);
    const song = getSongObjById(els.songSelect?.value);
    if (song && els.songBpmVal) {
      els.songBpmVal.textContent = `${Math.round(song.bpm * state.songSpeed)} BPM`;
    }
    updateTimelineUI();
  });
}
if (els.autoTriggerChk) {
  els.autoTriggerChk.addEventListener("change", () => {
    state.autoTrigger = Boolean(els.autoTriggerChk.checked);
  });
}
if (els.playSongBtn) els.playSongBtn.addEventListener("click", () => playSong());
if (els.stopSongBtn) els.stopSongBtn.addEventListener("click", stopPlayback);

// Drag-and-drop de partituras (.mid, .musicxml, .abc) em qualquer lugar da janela
let dragDepth = 0;
window.addEventListener("dragenter", (ev) => {
  ev.preventDefault();
  dragDepth++;
  if (els.dropOverlay) els.dropOverlay.hidden = false;
});
window.addEventListener("dragover", (ev) => {
  ev.preventDefault();
});
window.addEventListener("dragleave", (ev) => {
  ev.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0 && els.dropOverlay) els.dropOverlay.hidden = true;
});
window.addEventListener("drop", async (ev) => {
  ev.preventDefault();
  dragDepth = 0;
  if (els.dropOverlay) els.dropOverlay.hidden = true;
  const file = ev.dataTransfer?.files?.[0];
  if (file) await handleScoreImportFile(file);
});

els.playDrillBtn.addEventListener("click", () => playDrill());
els.stopDrillBtn.addEventListener("click", stopDrill);

window.addEventListener("resize", () => {
  if (stage3d && typeof stage3d.resize === "function") {
    stage3d.resize();
  }
});

// Atalhos de teclado
const KEY_VALVE_MAP = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  j: 1,
  k: 2,
  l: 3,
  ";": 4,
};

window.addEventListener("keydown", (ev) => {
  if (ev.target && ["INPUT", "SELECT", "TEXTAREA"].includes(ev.target.tagName)) return;
  const k = ev.key.toLowerCase();

  if (KEY_VALVE_MAP[k]) {
    if (ev.repeat) return;
    const v = KEY_VALVE_MAP[k];
    if (state.valveMode === "hold") {
      setValvePressed(v, true);
    } else {
      handleValveInput(v, true);
    }
    return;
  }

  if (k === " ") {
    ev.preventDefault();
    if (!ev.repeat && !state.blowing) {
      stopDrill();
      state.blowing = true;
      syncState();
      synth.noteOn();
    }
    return;
  }

  if (k === "arrowup" || k === "arrowdown") {
    ev.preventDefault();
    const partials = INSTRUMENTS[state.instrumentKey].partials;
    const idx = partials.indexOf(state.partial);
    const nextIdx =
      k === "arrowup"
        ? Math.min(partials.length - 1, idx + 1)
        : Math.max(0, idx - 1);
    state.partial = partials[nextIdx];
    syncState();
    return;
  }

  if (k === "tab") {
    ev.preventDefault();
    const activeOrder = INSTRUMENT_ORDER.filter((id) => Boolean(INSTRUMENTS[id]));
    const curIdx = activeOrder.indexOf(state.instrumentKey);
    const nextKey = activeOrder[(curIdx + 1) % activeOrder.length];
    switchInstrument(nextKey);
    return;
  }

  if (k === "0" || k === "escape") {
    state.activeValves = [];
    syncState();
  }
});

window.addEventListener("keyup", (ev) => {
  const k = ev.key.toLowerCase();
  if (KEY_VALVE_MAP[k] && state.valveMode === "hold") {
    setValvePressed(KEY_VALVE_MAP[k], false);
  }
  if (k === " " && !state.drillRunning) {
    state.blowing = false;
    synth.noteOff();
    syncState();
  }
});

// Loop de renderização 60 FPS para instrumentos Canvas 2D
function animate(nowMs) {
  tickSongTimeline(nowMs);
  const timeSec = nowMs / 1000;
  const ac = getAcoustic();

  let targetCents = ac.totalCentsOffset;
  let hasSignal = true;
  let noteLabel = ac.writtenNote?.labelPt || ac.concertNote?.labelPt || ac.concertNote.label;
  let freqHz = ac.frequencyHz;
  let sourceLabel = state.naturalPhysics ? "NATURAL" : "COMPENSADA";
  let clarity = null;
  let freqData = synth.getFrequencyData();
  let sampleRate = synth.getSampleRate();
  let isActiveSpec = state.blowing;

  if (state.micActive) {
    sourceLabel = "MIC YIN";
    if (state.micReading) {
      targetCents = state.micReading.cents;
      noteLabel = state.micReading.note?.labelPt || state.micReading.note.label;
      freqHz = state.micReading.frequency;
      clarity = state.micReading.clarity;
      freqData = state.micReading.freqData;
      sampleRate = state.micReading.sampleRate;
      hasSignal = true;
      isActiveSpec = true;
    } else {
      hasSignal = false;
      noteLabel = "--";
      freqHz = 0;
      targetCents = 0;
      isActiveSpec = false;
    }
  }

  state.smoothedCents += (targetCents - state.smoothedCents) * 0.2;

  renderTunerDial(els.tunerCanvas, {
    cents: state.smoothedCents,
    hasSignal,
    noteLabel,
    freqHz,
    sourceLabel,
    clarity,
  });

  renderStandingWave(
    els.waveCanvas,
    {
      partial: ac.partial,
      totalLengthCm: ac.totalLengthCm,
      openLengthCm: ac.openLengthCm,
      wavelengthCm: ac.wavelengthCm,
      activeValves: ac.activeValves,
      blowing: state.blowing || (state.micActive && Boolean(state.micReading)),
      breath: state.breath,
      valveErrorCents: ac.valveErrorCents,
    },
    timeSec
  );

  renderHarmonicSpectrum(
    els.spectrumCanvas,
    freqData,
    sampleRate,
    freqHz > 0 ? freqHz : ac.frequencyHz,
    isActiveSpec,
    ac.partial
  );

  requestAnimationFrame(animate);
}

// Inicialização
populateDrillOptions();
updateSongMeta();
buildValveButtons();
buildPartialButtons();
buildNoteRibbon();
syncState();
requestAnimationFrame(animate);

// Contrato de inspeção e controle automatizado
window.__BRASS_LAB__ = {
  getState: () => ({ ...state, acoustic: getAcoustic() }),
  getRepertoire: () => REPERTOIRE.map((s) => ({ id: s.id, title: s.title, composer: s.composer, bpm: s.bpm, group: s.group, isExcerpt: Boolean(s.isExcerpt) })),
  setInstrument: (key) => switchInstrument(key),
  setValves: (arr) => {
    state.activeValves = Array.isArray(arr) ? arr.slice().sort((a, b) => a - b) : [];
    syncState();
  },
  setPartial: (p) => {
    state.partial = p;
    syncState();
  },
  setThirdSlide: (cm) => setThirdSlide(cm),
  setCameraPreset: (preset) => setCameraPreset(preset),
  playSong,
  seekSong,
  stopPlayback,
  importScoreText: async (text, filename = "importada.abc", autoPlay = false) => {
    const parsed = await parseScoreFile(text, filename);
    registerImportedScore(parsed, autoPlay);
    return parsed.id;
  },
  playDrill,
  stopDrill,
};
