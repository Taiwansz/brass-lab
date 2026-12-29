/**
 * BRASS LAB - 60 FPS DPR-Aware Canvas 2D Acoustic Instruments
 * Analog +/-50c tuner dial, bore standing pressure wave, and harmonic FFT analyzer.
 */

const PALETTE = {
  bg: "#101114",
  plate: "#15171B",
  border: "#262930",
  ivory: "#F0EDE6",
  muted: "#8E929B",
  faint: "#363A44",
  brass: "#C8B560",
  brassBright: "#E3CF77",
  vermilion: "#C9533C",
  emerald: "#3FA77A",
};

function syncCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(120, Math.round(rect.width));
  const h = Math.max(80, Math.round(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

export function renderTunerDial(canvas, state) {
  const { ctx, w, h } = syncCanvas(canvas);
  const {
    cents = 0,
    hasSignal = false,
    noteLabel = "--",
    freqHz = 0,
    sourceLabel = "MODEL",
    clarity = null,
  } = state;

  ctx.clearRect(0, 0, w, h);

  // Subtle recessed dial plate
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.87;
  const radius = Math.min(w * 0.39, h * 0.62);
  const startAngle = Math.PI + 0.36;
  const endAngle = Math.PI * 2 - 0.36;
  const span = endAngle - startAngle;

  const angleForCents = (c) => {
    const clamped = Math.max(-50, Math.min(50, c));
    return startAngle + ((clamped + 50) / 100) * span;
  };

  // Base arc track
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, endAngle);
  ctx.strokeStyle = PALETTE.faint;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.stroke();

  // Sweet spot emerald zone (-5 to +5 cents)
  ctx.beginPath();
  ctx.arc(cx, cy, radius, angleForCents(-5), angleForCents(5));
  ctx.strokeStyle = PALETTE.emerald;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Sharp warning zone (+15 to +50 cents)
  ctx.beginPath();
  ctx.arc(cx, cy, radius, angleForCents(15), angleForCents(50));
  ctx.strokeStyle = "rgba(201, 83, 60, 0.35)";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Flat warning zone (-50 to -15 cents)
  ctx.beginPath();
  ctx.arc(cx, cy, radius, angleForCents(-50), angleForCents(-15));
  ctx.strokeStyle = "rgba(201, 83, 60, 0.35)";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Engraved ticks every 5 cents
  for (let c = -50; c <= 50; c += 5) {
    const a = angleForCents(c);
    const isZero = c === 0;
    const isMajor = c % 25 === 0 || c % 10 === 0;
    const rOut = radius - 8;
    const rIn = isZero ? radius - 26 : isMajor ? radius - 20 : radius - 14;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.lineTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.strokeStyle = isZero ? PALETTE.emerald : isMajor ? PALETTE.ivory : PALETTE.muted;
    ctx.lineWidth = isZero ? 2 : isMajor ? 1.3 : 0.8;
    ctx.stroke();

    if (c === -50 || c === -25 || c === 0 || c === 25 || c === 50) {
      const rTxt = radius + 16;
      ctx.font = '600 10px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = isZero ? PALETTE.emerald : PALETTE.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lbl = c > 0 ? `+${c}` : `${c}`;
      ctx.fillText(lbl, cx + Math.cos(a) * rTxt, cy + Math.sin(a) * rTxt);
    }
  }

  // Needle angle & status color
  const absCents = Math.abs(cents);
  const inTune = hasSignal && absCents <= 5.5;
  const needleColor = !hasSignal
    ? PALETTE.muted
    : inTune
    ? PALETTE.emerald
    : absCents <= 15
    ? PALETTE.brassBright
    : PALETTE.vermilion;

  const nAngle = angleForCents(hasSignal ? cents : 0);
  const tipX = cx + Math.cos(nAngle) * (radius - 6);
  const tipY = cy + Math.sin(nAngle) * (radius - 6);
  const tailX = cx - Math.cos(nAngle) * 14;
  const tailY = cy - Math.sin(nAngle) * 14;

  // Needle shadow + line
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(tipX, tipY);
  ctx.strokeStyle = needleColor;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.stroke();

  // Pivot cap
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.plate;
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = needleColor;
  ctx.fill();

  // Readout cluster inside arch
  const statusTxt = !hasSignal
    ? "AWAITING SIGNAL"
    : inTune
    ? "IN TUNE"
    : cents > 0
    ? "SHARP"
    : "FLAT";

  ctx.textAlign = "center";
  ctx.font = '700 28px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(noteLabel, cx, cy - radius * 0.44);

  ctx.font = '600 13px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = needleColor;
  const cSign = cents > 0 ? "+" : "";
  ctx.fillText(
    hasSignal ? `${cSign}${cents.toFixed(1)}c  ${statusTxt}` : statusTxt,
    cx,
    cy - radius * 0.24
  );

  ctx.font = '600 10px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.muted;
  ctx.textBaseline = "middle";
  const clarityTxt = clarity !== null ? `  CLR ${Math.round(clarity * 100)}%` : "";
  ctx.textAlign = "left";
  ctx.fillText(`${sourceLabel}${clarityTxt}`, 14, 16);
  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(freqHz > 0 ? `${freqHz.toFixed(2)} Hz` : "-- Hz", w - 14, 16);
}

export function renderStandingWave(canvas, state, timeSec) {
  const { ctx, w, h } = syncCanvas(canvas);
  const {
    partial = 2,
    totalLengthCm = 548.8,
    openLengthCm = 548.8,
    wavelengthCm = 588.8,
    activeValves = [],
    blowing = false,
    breath = 0.72,
    valveErrorCents = 0,
  } = state;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w, h);

  const padX = 28;
  const padTop = 34;
  const padBot = 28;
  const drawH = h - padTop - padBot;
  const cy = padTop + drawH / 2;

  // Scale bore visual width gently with added valve tubing length (normalized against max 1.45x)
  const stretchRatio = Math.min(1.38, totalLengthCm / openLengthCm);
  const maxBoreW = w - padX * 2;
  const boreW = maxBoreW * (0.72 + ((stretchRatio - 1) / 0.38) * 0.28);
  const x0 = padX;
  const x1 = x0 + boreW;

  // Conical bore wall silhouette
  const halfHeightAt = (u) => {
    const base = drawH * 0.14;
    const flare = drawH * 0.34 * Math.pow(u, 1.85);
    return base + flare;
  };

  // Fill bore interior subtly
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const x = x0 + u * boreW;
    const y = cy - halfHeightAt(u);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = 60; i >= 0; i--) {
    const u = i / 60;
    const x = x0 + u * boreW;
    const y = cy + halfHeightAt(u);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(200, 181, 96, 0.05)";
  ctx.fill();

  // Upper & lower walls
  ctx.strokeStyle = PALETTE.faint;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const x = x0 + u * boreW;
    const y = cy - halfHeightAt(u);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const x = x0 + u * boreW;
    const y = cy + halfHeightAt(u);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Center equilibrium axis
  ctx.beginPath();
  ctx.setLineDash([4, 5]);
  ctx.moveTo(x0, cy);
  ctx.lineTo(x1, cy);
  ctx.strokeStyle = "rgba(142, 146, 155, 0.25)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  // Open vs added length separator line
  const openX = x0 + boreW * (openLengthCm / totalLengthCm);
  if (activeValves.length > 0 && openX < x1 - 4) {
    ctx.beginPath();
    ctx.moveTo(openX, cy - halfHeightAt(openLengthCm / totalLengthCm) - 4);
    ctx.lineTo(openX, cy + halfHeightAt(openLengthCm / totalLengthCm) + 4);
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Acoustic standing pressure wave inside conical horn (closed mouthpiece node, open bell vent)
  const oscSpeed = blowing ? 5.8 + partial * 1.4 : 2.1;
  const ampScale = blowing ? 0.52 + breath * 0.36 : 0.42;
  const phase = Math.sin(timeSec * oscSpeed);
  const k = Math.max(1, partial) * Math.PI;
  const waveColor = Math.abs(valveErrorCents) > 15 ? PALETTE.vermilion : PALETTE.brassBright;

  // Envelope ghost curves (+ / -)
  ctx.beginPath();
  for (let i = 0; i <= 140; i++) {
    const u = i / 140;
    const x = x0 + u * boreW;
    const env = Math.cos(k * u) * halfHeightAt(u) * ampScale;
    if (i === 0) ctx.moveTo(x, cy - env);
    else ctx.lineTo(x, cy - env);
  }
  ctx.strokeStyle = "rgba(200, 181, 96, 0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= 140; i++) {
    const u = i / 140;
    const x = x0 + u * boreW;
    const env = Math.cos(k * u) * halfHeightAt(u) * ampScale;
    if (i === 0) ctx.moveTo(x, cy + env);
    else ctx.lineTo(x, cy + env);
  }
  ctx.stroke();

  // Live oscillating wave + mirror
  ctx.beginPath();
  for (let i = 0; i <= 140; i++) {
    const u = i / 140;
    const x = x0 + u * boreW;
    const y = cy - Math.cos(k * u) * phase * halfHeightAt(u) * ampScale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = waveColor;
  ctx.lineWidth = blowing ? 2.2 : 1.5;
  ctx.stroke();

  // Node markers (zero pressure crossings)
  const nodes = Math.max(1, partial);
  for (let n = 0; n < nodes; n++) {
    const u = (n + 0.5) / nodes;
    const nx = x0 + u * boreW;
    ctx.beginPath();
    ctx.arc(nx, cy, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.bg;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ivory;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Top telemetry header
  ctx.font = '600 10.5px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(`PARTIAL n=${partial}`, 16, 16);

  ctx.fillStyle = PALETTE.brass;
  ctx.fillText(`L = ${totalLengthCm.toFixed(1)} cm`, 116, 16);

  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`WAVELENGTH ${wavelengthCm.toFixed(1)} cm`, w - 16, 16);

  // Bottom legend
  ctx.textAlign = "left";
  ctx.font = '500 9.5px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText("MOUTHPIECE", x0, h - 12);
  ctx.textAlign = "right";
  ctx.fillText(activeValves.length ? `+VALVE [${activeValves.join("-")}]` : "OPEN BORE", x1, h - 12);
}

const peakHolds = new Float32Array(8);

export function renderHarmonicSpectrum(canvas, freqData, sampleRate, fundamentalHz, isActive, partial = 2) {
  const { ctx, w, h } = syncCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w, h);

  const count = 8;
  const padX = 24;
  const padTop = 30;
  const padBot = 28;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;
  const gap = 10;
  const barW = (plotW - gap * (count - 1)) / count;

  // Baseline grid lines
  for (let i = 0; i <= 3; i++) {
    const gy = padTop + (i / 3) * plotH;
    ctx.beginPath();
    ctx.moveTo(padX, gy);
    ctx.lineTo(w - padX, gy);
    ctx.strokeStyle = "rgba(38, 41, 48, 0.9)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.font = '600 10px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = "left";
  ctx.fillText("HARMONIC OVERTONE ENERGY (f1 - f8)", 16, 15);

  const hasFFT = freqData && sampleRate && fundamentalHz > 20 && isActive;
  const binHz = hasFFT ? sampleRate / (freqData.length * 2) : 1;

  for (let k = 1; k <= count; k++) {
    let norm = 0;
    if (hasFFT) {
      const targetHz = fundamentalHz * k;
      const centerBin = Math.round(targetHz / binHz);
      if (centerBin >= 1 && centerBin < freqData.length - 1) {
        let maxDb = -100;
        for (let b = Math.max(1, centerBin - 2); b <= Math.min(freqData.length - 1, centerBin + 2); b++) {
          if (freqData[b] > maxDb) maxDb = freqData[b];
        }
        // Map -86 dB .. -16 dB -> 0 .. 1
        norm = Math.max(0.03, Math.min(1, (maxDb + 86) / 70));
      }
    } else {
      // Quiet theoretical preview of conical brass rolloff when idle
      const roll = Math.exp(-0.28 * (k - 1));
      norm = 0.08 + roll * 0.22 * (k === partial ? 1.25 : 0.72);
    }

    // Peak hold decay
    if (norm > peakHolds[k - 1]) {
      peakHolds[k - 1] = norm;
    } else {
      peakHolds[k - 1] = Math.max(norm, peakHolds[k - 1] - 0.012);
    }

    const bx = padX + (k - 1) * (barW + gap);
    const bh = norm * plotH;
    const by = padTop + plotH - bh;

    // Bar body
    ctx.fillStyle = hasFFT
      ? k === 1
        ? PALETTE.brassBright
        : k <= 4
        ? PALETTE.brass
        : "#8E834B"
      : "rgba(142, 146, 155, 0.26)";
    ctx.fillRect(bx, by, barW, bh);

    // Peak hold cap
    const py = padTop + plotH - peakHolds[k - 1] * plotH;
    ctx.fillStyle = hasFFT ? PALETTE.ivory : "rgba(240, 237, 230, 0.25)";
    ctx.fillRect(bx, py - 2, barW, 2);

    // Label
    ctx.textAlign = "center";
    ctx.font = '600 10px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = k === 1 ? PALETTE.ivory : PALETTE.muted;
    ctx.fillText(`f${k}`, bx + barW / 2, h - 12);
  }
}
