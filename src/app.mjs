/**
 * BRASS LAB - Main Application Controller
 * Coordinates physical acoustics, isometric valve rig, Web Audio brass synth,
 * live YIN microphone tuner, 60 FPS canvas visualizers, and drill sequencer.
 */
import {
  INSTRUMENTS,
  DRILLS,
  computeAcousticState,
  suggestFingering,
  midiToNoteName,
} from "./acoustics.mjs";
import { createValveRig } from "./valve-rig.mjs";
import { BrassSynth } from "./synth.mjs";
import { MicTuner } from "./tuner.mjs";
import {
  renderTunerDial,
  renderStandingWave,
  renderHarmonicSpectrum,
} from "./visualizer.mjs";

const state = {
  instrumentKey: "tuba_bb",
  activeValves: [],
  partial: 2,
  tempC: 20,
  naturalPhysics: true,
  valveMode: "latch", // "latch" | "hold"
  breath: 0.72,
  reverbMix: 0.28,
  vibratoDepth: 0.0,
  blowing: false,
  micActive: false,
  micReading: null,
  drillRunning: false,
  drillTimers: [],
  smoothedCents: 0,
};

const els = {
  rigMount: document.getElementById("valveRigMount"),
  rigTitle: document.getElementById("rigTitle"),
  rigReadout: document.getElementById("rigReadout"),
  modeBadge: document.getElementById("modeBadge"),
  physicsToggle: document.getElementById("physicsToggle"),
  physicsLabel: document.getElementById("physicsLabel"),
  micToggle: document.getElementById("micToggle"),
  micLabel: document.getElementById("micLabel"),
  micNotice: document.getElementById("micNotice"),
  tunerCanvas: document.getElementById("tunerCanvas"),
  waveCanvas: document.getElementById("waveCanvas"),
  spectrumCanvas: document.getElementById("spectrumCanvas"),
  waveTempLabel: document.getElementById("waveTempLabel"),
  audioStateLabel: document.getElementById("audioStateLabel"),
  metricConcert: document.getElementById("metricConcert"),
  metricWritten: document.getElementById("metricWritten"),
  metricFingering: document.getElementById("metricFingering"),
  metricFreq: document.getElementById("metricFreq"),
  metricValveErr: document.getElementById("metricValveErr"),
  metricDelta: document.getElementById("metricDelta"),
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
  drillSelect: document.getElementById("drillSelect"),
  playDrillBtn: document.getElementById("playDrillBtn"),
  stopDrillBtn: document.getElementById("stopDrillBtn"),
  drillStepLabel: document.getElementById("drillStepLabel"),
  drillStatus: document.getElementById("drillStatus"),
  noteRibbon: document.getElementById("noteRibbon"),
  ribbonRangeLabel: document.getElementById("ribbonRangeLabel"),
};

const synth = new BrassSynth();
const micTuner = new MicTuner();

const rig = createValveRig(els.rigMount, state.instrumentKey, {
  onValveToggle: (vNum) => handleValveInput(vNum, true),
});

function getAcoustic() {
  return computeAcousticState({
    instrumentKey: state.instrumentKey,
    valves: state.activeValves,
    partial: state.partial,
    tempC: state.tempC,
    naturalPhysics: state.naturalPhysics,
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

function buildValveButtons() {
  const inst = INSTRUMENTS[state.instrumentKey];
  const acoustic = getAcoustic();
  els.valveButtons.innerHTML = "";
  els.valveButtons.style.gridTemplateColumns = `repeat(${inst.valves}, minmax(0, 1fr))`;

  for (const item of acoustic.valveBreakdown) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "valve-btn";
    btn.dataset.vbtn = String(item.valve);
    btn.innerHTML =
      `<span class="v-num">${item.valve}</span>` +
      `<span class="v-semi">-${item.semitones} st</span>` +
      `<span class="v-cm">+${item.addedCm.toFixed(1)}cm</span>`;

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
  els.partialButtons.innerHTML = "";
  els.partialButtons.style.gridTemplateColumns = `repeat(${inst.partials.length}, minmax(0, 1fr))`;

  for (const p of inst.partials) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "partial-btn";
    btn.dataset.partial = String(p);
    btn.textContent = `n${p}`;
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
  els.ribbonRangeLabel.textContent = `${midiToNoteName(lo).label} — ${midiToNoteName(hi).label} CONCERT`;
  els.noteRibbon.innerHTML = "";

  for (let midi = lo; midi <= hi; midi++) {
    const note = midiToNoteName(midi);
    const isAcc = note.name.includes("b");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `note-key${isAcc ? " is-accidental" : ""}`;
    btn.dataset.midi = String(midi);
    btn.innerHTML = `<span>${note.name}</span><small>${note.octave}</small>`;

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

function switchInstrument(newKey) {
  if (!INSTRUMENTS[newKey] || newKey === state.instrumentKey) return;
  stopDrill();
  state.instrumentKey = newKey;
  const inst = INSTRUMENTS[newKey];
  state.activeValves = [];
  state.partial = inst.defaultPartial;

  document.querySelectorAll("[data-inst]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.inst === newKey);
  });

  rig.setInstrument(newKey);
  micTuner.setInstrument(newKey);
  buildValveButtons();
  buildPartialButtons();
  buildNoteRibbon();
  syncState();
}

function syncState() {
  const inst = INSTRUMENTS[state.instrumentKey];
  const ac = getAcoustic();

  // Push parameters to Web Audio synth
  synth.setParams({
    frequencyHz: ac.frequencyHz,
    breath: state.breath,
    instrumentKey: state.instrumentKey,
    reverbMix: state.reverbMix,
    vibratoDepth: state.vibratoDepth,
  });

  // Update isometric valve rig (when mic is listening and detects a note, display suggested valves!)
  const rigValves =
    state.micActive && state.micReading && state.micReading.suggestedFingering
      ? state.micReading.suggestedFingering.valves
      : ac.activeValves;

  rig.update({
    activeValves: rigValves,
    blowing: state.blowing || (state.micActive && Boolean(state.micReading)),
    breath: state.micActive && state.micReading ? Math.min(1, state.micReading.rms * 6) : state.breath,
  });

  // Update DOM readouts
  els.rigTitle.textContent = inst.name.toUpperCase();
  els.rigReadout.textContent = `L = ${ac.totalLengthCm.toFixed(1)} cm // ${ac.fingeringLabel}`;
  els.waveTempLabel.textContent = `${state.tempC.toFixed(1)} C // c = ${ac.speedOfSoundMs.toFixed(1)} m/s`;
  els.partialReadout.textContent = `n = ${ac.partial}`;
  els.physicsToggle.classList.toggle("is-active", state.naturalPhysics);
  els.physicsLabel.textContent = state.naturalPhysics ? "NATURAL PHYSICS" : "COMPENSATED";
  els.blowBtn.classList.toggle("is-blowing", state.blowing);
  els.blowLabel.textContent = state.blowing ? "SOUNDING (RELEASE SPACE)" : "BLOW HORN (SPACE)";

  if (state.micActive && state.micReading) {
    const r = state.micReading;
    const sf = r.suggestedFingering;
    els.metricConcert.textContent = r.note.label;
    els.metricWritten.textContent = midiToNoteName(r.nearestMidi + inst.transposeSemitones).label;
    els.metricFingering.textContent = sf ? sf.fingeringLabel : "--";
    els.metricFreq.textContent = `${r.frequency.toFixed(2)} Hz`;
    els.metricValveErr.textContent = `${r.cents > 0 ? "+" : ""}${r.cents.toFixed(1)} c`;
    els.metricValveErr.className = `metric-val ${Math.abs(r.cents) <= 5.5 ? "metric-pure" : "metric-sharp"}`;
    els.metricDelta.textContent = sf ? `+${(sf.totalLengthCm - ac.openLengthCm).toFixed(1)} cm` : "--";
    els.sugText.textContent = sf
      ? `Suggested [${sf.fingeringLabel}] on n=${sf.partial} (${sf.valveErrorCents.toFixed(1)}c natural)`
      : "Outside standard bore range";
  } else {
    els.metricConcert.textContent = ac.concertNote.label;
    els.metricWritten.textContent = ac.writtenNote.label;
    els.metricFingering.textContent = ac.fingeringLabel;
    els.metricFreq.textContent = `${ac.frequencyHz.toFixed(2)} Hz`;
    const errSign = ac.valveErrorCents > 0 ? "+" : "";
    els.metricValveErr.textContent = `${errSign}${ac.valveErrorCents.toFixed(1)} c`;
    els.metricValveErr.className = `metric-val ${
      Math.abs(ac.valveErrorCents) > 12 ? "metric-sharp" : "metric-pure"
    }`;
    els.metricDelta.textContent = `+${ac.addedLengthCm.toFixed(1)} cm`;

    const sug = suggestFingering(ac.targetMidi, state.instrumentKey);
    if (sug.primary) {
      if (sug.primary.fingeringLabel !== ac.fingeringLabel && Math.abs(ac.valveErrorCents) > Math.abs(sug.primary.valveErrorCents) + 3) {
        els.sugText.textContent = `Use [${sug.primary.fingeringLabel}] (n=${sug.primary.partial}) to drop error to ${sug.primary.valveErrorCents.toFixed(1)}c`;
      } else {
        const extra = ac.partial === 7 ? " | 7th partial ~31c flat" : "";
        els.sugText.textContent = `[${ac.fingeringLabel}] optimal (${ac.valveErrorCents.toFixed(1)}c)${extra}`;
      }
    } else {
      els.sugText.textContent = "Extended register fingering";
    }
  }

  // Highlight buttons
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
    ? "MIC YIN ACTIVE"
    : state.blowing
    ? "SYNTH SOUNDING"
    : synth.getAudioState().toUpperCase();
}

function stopDrill() {
  state.drillTimers.forEach((id) => clearTimeout(id));
  state.drillTimers = [];
  if (state.drillRunning) {
    state.drillRunning = false;
    state.blowing = false;
    synth.noteOff();
  }
  els.playDrillBtn.disabled = false;
  els.stopDrillBtn.disabled = true;
  els.drillStepLabel.textContent = "IDLE";
  syncState();
}

function playDrill() {
  stopDrill();
  if (state.micActive) toggleMic();

  const drillKey = els.drillSelect.value;
  const drill = DRILLS[drillKey];
  if (!drill) return;
  const steps = drill[state.instrumentKey] || [];
  if (!steps.length) return;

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
      state.breath = step.breath ?? 0.75;
      els.breathSlider.value = String(Math.round(state.breath * 100));
      els.breathVal.textContent = `${Math.round(state.breath * 100)}%`;

      state.blowing = true;
      els.drillStepLabel.textContent = `STEP ${idx + 1}/${steps.length}`;
      els.drillStatus.textContent = `Playing: ${step.label}`;
      syncState();
      synth.noteOn();
    }, offsetMs);
    state.drillTimers.push(timer);
    offsetMs += step.durationMs;
  });

  const endTimer = setTimeout(() => {
    els.drillStatus.textContent = `Completed: ${drill.name}`;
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
    els.modeBadge.textContent = "SYNTH MODEL";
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
      els.modeBadge.textContent = "SYNTH MODEL";
      els.modeBadge.classList.remove("is-mic");
    },
  });

  if (micTuner.running) {
    state.micActive = true;
    els.micToggle.classList.add("is-active");
    els.modeBadge.textContent = "LIVE MIC YIN";
    els.modeBadge.classList.add("is-mic");
    syncState();
  }
}

// Wire controls
document.querySelectorAll("[data-inst]").forEach((btn) => {
  btn.addEventListener("click", () => switchInstrument(btn.dataset.inst));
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
  els.tempVal.textContent = `${state.tempC} C`;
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

els.playDrillBtn.addEventListener("click", playDrill);
els.stopDrillBtn.addEventListener("click", stopDrill);

// Keyboard mapping (real horn ergonomics)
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
    const nextIdx = k === "arrowup" ? Math.min(partials.length - 1, idx + 1) : Math.max(0, idx - 1);
    state.partial = partials[nextIdx];
    syncState();
    return;
  }

  if (k === "tab") {
    ev.preventDefault();
    switchInstrument(state.instrumentKey === "tuba_bb" ? "flugel_bb" : "tuba_bb");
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

// 60 FPS Canvas Telemetry Render Loop
function animate(nowMs) {
  const timeSec = nowMs / 1000;
  const ac = getAcoustic();

  let targetCents = ac.totalCentsOffset;
  let hasSignal = true;
  let noteLabel = ac.concertNote.label;
  let freqHz = ac.frequencyHz;
  let sourceLabel = state.naturalPhysics ? "NATURAL" : "COMP";
  let clarity = null;
  let freqData = synth.getFrequencyData();
  let sampleRate = synth.getSampleRate();
  let isActiveSpec = state.blowing;

  if (state.micActive) {
    sourceLabel = "MIC YIN";
    if (state.micReading) {
      targetCents = state.micReading.cents;
      noteLabel = state.micReading.note.label;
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

// Initial boot
buildValveButtons();
buildPartialButtons();
buildNoteRibbon();
syncState();
requestAnimationFrame(animate);

// Debug hook for automated testing (read-only/trigger state cleanly)
window.__BRASS_LAB__ = {
  getState: () => ({ ...state, acoustic: getAcoustic() }),
  setValves: (arr) => {
    state.activeValves = Array.isArray(arr) ? arr.slice().sort((a, b) => a - b) : [];
    syncState();
  },
  setInstrument: (key) => switchInstrument(key),
  setPartial: (p) => {
    state.partial = p;
    syncState();
  },
  playDrill,
  stopDrill,
};
