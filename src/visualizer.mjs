/**
 * BRASS LAB - Instrumentos Canvas 2D (60 FPS, DPR-aware)
 * Mostrador analógico +/-50c, onda estacionária cônica e espectro harmônico f1-f10.
 */

const PALETTE = {
  bg: "#0b0d11",
  plate: "#14161b",
  border: "rgba(212, 180, 90, 0.22)",
  ivory: "#F2EFE8",
  muted: "#9BA0AA",
  faint: "#2f343f",
  brass: "#D4B45A",
  brassBright: "#E7CF7F",
  vermilion: "#D15B44",
  emerald: "#3FA77A",
};

const reducedMotionQuery =
  typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

function fmtPt(value, digits = 1) {
  return Number(value).toFixed(digits).replace(".", ",");
}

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
    sourceLabel = "MODELO",
    clarity = null,
  } = state;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h * 0.89;
  const radius = Math.min(w * 0.35, h * 0.6);
  const startAngle = Math.PI + 0.34;
  const endAngle = Math.PI * 2 - 0.34;
  const span = endAngle - startAngle;

  const angleForCents = (c) => {
    const clamped = Math.max(-50, Math.min(50, c));
    return startAngle + ((clamped + 50) / 100) * span;
  };

  // Trilha base
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, endAngle);
  ctx.strokeStyle = PALETTE.faint;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.stroke();

  // Zona ideal esmeralda (-5 a +5 cents)
  ctx.beginPath();
  ctx.arc(cx, cy, radius, angleForCents(-5), angleForCents(5));
  ctx.strokeStyle = PALETTE.emerald;
  ctx.lineWidth = 5.5;
  ctx.stroke();

  // Zonas de atenção vermelhão
  ctx.beginPath();
  ctx.arc(cx, cy, radius, angleForCents(15), angleForCents(50));
  ctx.strokeStyle = "rgba(209, 91, 68, 0.38)";
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, angleForCents(-50), angleForCents(-15));
  ctx.strokeStyle = "rgba(209, 91, 68, 0.38)";
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Marcações de 5 em 5 cents
  for (let c = -50; c <= 50; c += 5) {
    const a = angleForCents(c);
    const isZero = c === 0;
    const isMajor = c % 25 === 0 || c % 10 === 0;
    const rOut = radius - 6;
    const rIn = isZero ? radius - 20 : isMajor ? radius - 15 : radius - 10;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.lineTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.strokeStyle = isZero ? PALETTE.emerald : isMajor ? PALETTE.ivory : PALETTE.muted;
    ctx.lineWidth = isZero ? 1.8 : isMajor ? 1.2 : 0.75;
    ctx.stroke();

    if (c === -50 || c === -25 || c === 0 || c === 25 || c === 50) {
      const rTxt = radius + 13;
      ctx.font = '600 9px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = isZero ? PALETTE.emerald : PALETTE.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lbl = c > 0 ? `+${c}` : `${c}`;
      ctx.fillText(lbl, cx + Math.cos(a) * rTxt, cy + Math.sin(a) * rTxt);
    }
  }

  // Ponteiro e cor de status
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
  const tipX = cx + Math.cos(nAngle) * (radius - 5);
  const tipY = cy + Math.sin(nAngle) * (radius - 5);
  const tailX = cx - Math.cos(nAngle) * 10;
  const tailY = cy - Math.sin(nAngle) * 10;

  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(tipX, tipY);
  ctx.strokeStyle = needleColor;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.stroke();

  // Pivô
  ctx.beginPath();
  ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.plate;
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = needleColor;
  ctx.fill();

  // Leitura central em PT-BR
  const statusTxt = !hasSignal
    ? "SEM SINAL"
    : inTune
    ? "AFINADO"
    : cents > 0
    ? "ALTO"
    : "BAIXO";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 21px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(noteLabel, cx, cy - radius * 0.48);

  ctx.font = '600 10.5px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = needleColor;
  const cSign = cents > 0 ? "+" : "";
  ctx.fillText(
    hasSignal ? `${cSign}${fmtPt(cents, 1)}c  ${statusTxt}` : statusTxt,
    cx,
    cy - radius * 0.23
  );

  // Cabeçalho do mostrador
  ctx.font = '600 9.5px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = "left";
  const clarityTxt = clarity !== null ? ` · CLAR ${Math.round(clarity * 100)}%` : "";
  ctx.fillText(`${sourceLabel}${clarityTxt}`, 10, 12);

  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(freqHz > 0 ? `${fmtPt(freqHz, 2)} Hz` : "-- Hz", w - 10, 12);
}

export function renderStandingWave(canvas, state, timeSec) {
  const { ctx, w, h } = syncCanvas(canvas);
  const {
    partial = 2,
    totalLengthCm = 137.2,
    openLengthCm = 137.2,
    wavelengthCm = 294.4,
    activeValves = [],
    blowing = false,
    breath = 0.72,
    valveErrorCents = 0,
  } = state;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w, h);

  const padX = 14;
  const padTop = 26;
  const padBot = 20;
  const drawH = h - padTop - padBot;
  const cy = padTop + drawH / 2;

  const stretchRatio = Math.min(1.42, totalLengthCm / Math.max(1, openLengthCm));
  const maxBoreW = w - padX * 2;
  const boreW = maxBoreW * (0.74 + ((stretchRatio - 1) / 0.42) * 0.26);
  const x0 = padX;
  const x1 = x0 + boreW;

  const halfHeightAt = (u) => {
    const base = drawH * 0.16;
    const flare = drawH * 0.34 * Math.pow(u, 1.85);
    return base + flare;
  };

  // Preenchimento do tubo cônico
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const u = i / 56;
    const x = x0 + u * boreW;
    const y = cy - halfHeightAt(u);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = 56; i >= 0; i--) {
    const u = i / 56;
    const x = x0 + u * boreW;
    const y = cy + halfHeightAt(u);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(212, 180, 90, 0.06)";
  ctx.fill();

  // Paredes do tubo
  ctx.strokeStyle = PALETTE.faint;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const u = i / 56;
    const x = x0 + u * boreW;
    const y = cy - halfHeightAt(u);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const u = i / 56;
    const x = x0 + u * boreW;
    const y = cy + halfHeightAt(u);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Eixo de equilíbrio
  ctx.beginPath();
  ctx.setLineDash([3, 4]);
  ctx.moveTo(x0, cy);
  ctx.lineTo(x1, cy);
  ctx.strokeStyle = "rgba(155, 160, 170, 0.25)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  // Divisor entre tubo aberto e tubulação adicionada
  const openRatio = openLengthCm / Math.max(1, totalLengthCm);
  const openX = x0 + boreW * openRatio;
  if (activeValves.length > 0 && openX < x1 - 4) {
    ctx.beginPath();
    ctx.moveTo(openX, cy - halfHeightAt(openRatio) - 3);
    ctx.lineTo(openX, cy + halfHeightAt(openRatio) + 3);
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const isReduced = reducedMotionQuery ? reducedMotionQuery.matches : false;
  const oscSpeed = blowing ? 5.6 + partial * 1.1 : 2.0;
  const ampScale = blowing ? 0.54 + breath * 0.34 : 0.42;
  const phase = isReduced ? 0.85 : Math.sin(timeSec * oscSpeed);
  const k = Math.max(1, partial) * Math.PI;
  const waveColor = Math.abs(valveErrorCents) > 15 ? PALETTE.vermilion : PALETTE.brassBright;

  // Envelope
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const x = x0 + u * boreW;
    const env = Math.cos(k * u) * halfHeightAt(u) * ampScale;
    if (i === 0) ctx.moveTo(x, cy - env);
    else ctx.lineTo(x, cy - env);
  }
  ctx.strokeStyle = "rgba(212, 180, 90, 0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const x = x0 + u * boreW;
    const env = Math.cos(k * u) * halfHeightAt(u) * ampScale;
    if (i === 0) ctx.moveTo(x, cy + env);
    else ctx.lineTo(x, cy + env);
  }
  ctx.stroke();

  // Onda instantânea
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const x = x0 + u * boreW;
    const y = cy - Math.cos(k * u) * phase * halfHeightAt(u) * ampScale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = waveColor;
  ctx.lineWidth = blowing ? 2.1 : 1.45;
  ctx.stroke();

  // Nós de pressão
  const nodes = Math.max(1, partial);
  for (let n = 0; n < nodes; n++) {
    const u = (n + 0.5) / nodes;
    const nx = x0 + u * boreW;
    ctx.beginPath();
    ctx.arc(nx, cy, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.bg;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ivory;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Cabeçalho em PT-BR
  ctx.font = '600 9.5px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(`PARCIAL n=${partial} · COMP. ${fmtPt(totalLengthCm, 1)} cm`, 10, 12);

  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`λ ${fmtPt(wavelengthCm, 0)} cm`, w - 10, 12);

  // Rodapé em PT-BR
  ctx.font = '600 9px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = "left";
  ctx.fillText("BOCAL", x0, h - 9);
  ctx.textAlign = "right";
  ctx.fillText(
    activeValves.length ? `+PISTOS [${activeValves.join("-")}]` : "TUBO ABERTO",
    x1,
    h - 9
  );
}

const HARMONIC_COUNT = 10;
const peakHolds = new Float32Array(HARMONIC_COUNT);

export function renderHarmonicSpectrum(
  canvas,
  freqData,
  sampleRate,
  fundamentalHz,
  isActive,
  partial = 2
) {
  const { ctx, w, h } = syncCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, w, h);

  const count = HARMONIC_COUNT;
  const padX = 12;
  const padTop = 24;
  const padBot = 18;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;
  const gap = 5;
  const barW = (plotW - gap * (count - 1)) / count;

  // Grade horizontal sutil
  for (let i = 0; i <= 3; i++) {
    const gy = padTop + (i / 3) * plotH;
    ctx.beginPath();
    ctx.moveTo(padX, gy);
    ctx.lineTo(w - padX, gy);
    ctx.strokeStyle = "rgba(155, 160, 170, 0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.font = '600 9.5px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("ESPECTRO HARMÔNICO (f1–f10)", 10, 12);

  const hasFFT = freqData && sampleRate && fundamentalHz > 20 && isActive;
  const binHz = hasFFT ? sampleRate / (freqData.length * 2) : 1;

  for (let k = 1; k <= count; k++) {
    let norm = 0;
    if (hasFFT) {
      const targetHz = fundamentalHz * k;
      const centerBin = Math.round(targetHz / binHz);
      if (centerBin >= 1 && centerBin < freqData.length - 1) {
        let maxDb = -100;
        for (
          let b = Math.max(1, centerBin - 2);
          b <= Math.min(freqData.length - 1, centerBin + 2);
          b++
        ) {
          if (freqData[b] > maxDb) maxDb = freqData[b];
        }
        norm = Math.max(0.04, Math.min(1, (maxDb + 86) / 70));
      }
    } else {
      const roll = Math.exp(-0.24 * (k - 1));
      norm = 0.08 + roll * 0.25 * (k === partial ? 1.3 : 0.72);
    }

    if (norm > peakHolds[k - 1]) {
      peakHolds[k - 1] = norm;
    } else {
      peakHolds[k - 1] = Math.max(norm, peakHolds[k - 1] - 0.014);
    }

    const bx = padX + (k - 1) * (barW + gap);
    const bh = norm * plotH;
    const by = padTop + plotH - bh;

    ctx.fillStyle = hasFFT
      ? k === 1
        ? PALETTE.brassBright
        : k <= 5
        ? PALETTE.brass
        : "#8F7C41"
      : "rgba(155, 160, 170, 0.24)";
    ctx.fillRect(bx, by, barW, bh);

    // Pico retido
    const py = padTop + plotH - peakHolds[k - 1] * plotH;
    ctx.fillStyle = hasFFT ? PALETTE.ivory : "rgba(242, 239, 232, 0.26)";
    ctx.fillRect(bx, py - 1.5, barW, 1.5);

    ctx.textAlign = "center";
    ctx.font = '600 8.5px "JetBrains Mono", "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = k === 1 ? PALETTE.ivory : PALETTE.muted;
    ctx.fillText(`f${k}`, bx + barW / 2, h - 9);
  }
}
