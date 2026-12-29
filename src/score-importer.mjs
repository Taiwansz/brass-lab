/**
 * BRASS LAB - Importador Universal Offline de Partituras (.mid, .musicxml, .abc)
 * Modulo ESM puro (zero dependencias, zero DOMParser obrigatorio).
 */
import { INSTRUMENTS, midiToNoteName } from "./acoustics.mjs";

const NOTE_NAMES_SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const STEP_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const KEY_SIGNATURES = {
  C: {}, Am: {},
  G: { F: 1 }, Em: { F: 1 },
  D: { F: 1, C: 1 }, Bm: { F: 1, C: 1 },
  A: { F: 1, C: 1, G: 1 }, "F#m": { F: 1, C: 1, G: 1 },
  E: { F: 1, C: 1, G: 1, D: 1 }, "C#m": { F: 1, C: 1, G: 1, D: 1 },
  B: { F: 1, C: 1, G: 1, D: 1, A: 1 }, "G#m": { F: 1, C: 1, G: 1, D: 1, A: 1 },
  F: { B: -1 }, Dm: { B: -1 },
  Bb: { B: -1, E: -1 }, Gm: { B: -1, E: -1 },
  Eb: { B: -1, E: -1, A: -1 }, Cm: { B: -1, E: -1, A: -1 },
  Ab: { B: -1, E: -1, A: -1, D: -1 }, Fm: { B: -1, E: -1, A: -1, D: -1 },
  Db: { B: -1, E: -1, A: -1, D: -1, G: -1 }, Bbm: { B: -1, E: -1, A: -1, D: -1, G: -1 },
};

function midiToCanonicalStr(midi) {
  const rounded = Math.max(0, Math.min(127, Math.round(midi)));
  const pc = rounded % 12;
  const oct = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES_SHARP[pc]}${oct}`;
}

function cleanTitleFromFilename(filename) {
  return String(filename || "Partitura Importada")
    .replace(/^.*[\\/]/, "")
    .replace(/\.(mid|midi|xml|musicxml|abc)$/i, "")
    .replace(/[_-]+/g, " ")
    .trim() || "Partitura Importada";
}

function slugId(prefix, title) {
  const slug = String(title || "score")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return `${prefix}_${slug || "score"}_${Date.now().toString(36)}`;
}

function pickBestTrack(tracks) {
  if (!tracks.length) return 0;
  let bestIdx = 0;
  let bestScore = -1;
  tracks.forEach((tr, i) => {
    const sounding = tr.notes.filter((n) => n[0] !== "R");
    if (!sounding.length) return;
    const avgMidi = sounding.reduce((acc, n) => acc + (n._midi ?? 65), 0) / sounding.length;
    const regPenalty = avgMidi < 42 || avgMidi > 88 ? 0.6 : 1.0;
    const score = sounding.length * regPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  });
  return bestIdx;
}

function eventsToMonophonicNotes(rawEvents, ticksPerQuarter, sectionLabel = "Importada") {
  // rawEvents: [{ startTick, endTick, midi, velocity }]
  if (!rawEvents.length) return [];
  const sorted = rawEvents
    .filter((e) => e.endTick > e.startTick)
    .sort((a, b) => a.startTick - b.startTick || b.midi - a.midi);

  // Deduplicate simultaneous onsets keeping the highest melodic pitch
  const reduced = [];
  for (const ev of sorted) {
    const prev = reduced[reduced.length - 1];
    if (prev && Math.abs(ev.startTick - prev.startTick) <= ticksPerQuarter * 0.08) {
      if (ev.midi > prev.midi) {
        prev.midi = ev.midi;
        prev.endTick = Math.max(prev.endTick, ev.endTick);
        prev.velocity = Math.max(prev.velocity, ev.velocity);
      }
      continue;
    }
    if (prev && ev.startTick < prev.endTick) {
      prev.endTick = ev.startTick;
    }
    reduced.push({ ...ev });
  }

  const out = [];
  let cursorTick = 0;
  for (const ev of reduced) {
    if (ev.endTick <= ev.startTick) continue;
    const gapBeats = (ev.startTick - cursorTick) / ticksPerQuarter;
    if (gapBeats >= 0.125) {
      out.push(["R", Number(gapBeats.toFixed(4)), "rest", 0, sectionLabel]);
    }
    const beats = Math.max(0.125, (ev.endTick - ev.startTick) / ticksPerQuarter);
    const breath = Math.max(0.45, Math.min(0.95, 0.45 + ((ev.velocity ?? 90) / 127) * 0.5));
    const art = beats <= 0.35 ? "staccato" : beats >= 1.25 ? "legato" : "marcato";
    out.push([midiToCanonicalStr(ev.midi), Number(beats.toFixed(4)), art, Number(breath.toFixed(2)), sectionLabel]);
    out[out.length - 1]._midi = ev.midi;
    cursorTick = ev.endTick;
  }

  return out;
}

/**
 * Parser binario padrao MIDI (SMF Formato 0 e 1).
 */
export function parseMidiFile(arrayBuffer, filename = "importado.mid") {
  const buf = arrayBuffer instanceof Uint8Array
    ? arrayBuffer
    : new Uint8Array(arrayBuffer);
  if (buf.length < 14) {
    throw new Error("Arquivo MIDI inválido ou truncado.");
  }

  const readStr = (pos, len) => {
    let s = "";
    for (let i = 0; i < len && pos + i < buf.length; i++) {
      s += String.fromCharCode(buf[pos + i]);
    }
    return s;
  };
  const readU16 = (pos) => (buf[pos] << 8) | buf[pos + 1];
  const readU32 = (pos) =>
    ((buf[pos] << 24) >>> 0) + (buf[pos + 1] << 16) + (buf[pos + 2] << 8) + buf[pos + 3];

  if (readStr(0, 4) !== "MThd") {
    throw new Error("Cabeçalho MIDI (MThd) não encontrado.");
  }
  const headerLen = readU32(4);
  const trackCount = readU16(10);
  const division = readU16(12);
  if (division & 0x8000) {
    throw new Error("Divisão de tempo SMPTE não suportada. Exporte o MIDI em PPQ padrão.");
  }
  const ticksPerQuarter = Math.max(1, division);

  let pos = 8 + headerLen;
  let bpm = 120;
  let tempoFound = false;
  const tracks = [];

  for (let t = 0; t < trackCount && pos + 8 <= buf.length; t++) {
    const chunkId = readStr(pos, 4);
    const chunkLen = readU32(pos + 4);
    const trkEnd = Math.min(buf.length, pos + 8 + chunkLen);
    pos += 8;

    if (chunkId !== "MTrk") {
      pos = trkEnd;
      continue;
    }

    let cur = pos;
    let absTick = 0;
    let runningStatus = 0;
    let trackName = `Faixa ${t + 1}`;
    const activeNotes = new Map();
    const rawEvents = [];

    const readVlq = () => {
      let value = 0;
      let count = 0;
      while (cur < trkEnd && count < 4) {
        const b = buf[cur++];
        value = (value << 7) | (b & 0x7f);
        count++;
        if ((b & 0x80) === 0) break;
      }
      return value;
    };

    while (cur < trkEnd) {
      const delta = readVlq();
      absTick += delta;
      if (cur >= trkEnd) break;

      let status = buf[cur];
      if (status & 0x80) {
        cur++;
        if (status < 0xf0) runningStatus = status;
      } else {
        status = runningStatus;
      }

      if (status === 0xff) {
        if (cur >= trkEnd) break;
        const metaType = buf[cur++];
        const len = readVlq();
        const endMeta = Math.min(trkEnd, cur + len);
        if (metaType === 0x51 && endMeta - cur >= 3 && !tempoFound) {
          const mpqn = (buf[cur] << 16) | (buf[cur + 1] << 8) | buf[cur + 2];
          if (mpqn > 0) {
            bpm = Math.max(40, Math.min(220, Math.round(60000000 / mpqn)));
            tempoFound = true;
          }
        } else if (metaType === 0x03) {
          const decoded = readStr(cur, endMeta - cur).trim();
          if (decoded) trackName = decoded;
        }
        cur = endMeta;
        if (metaType === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVlq();
        cur = Math.min(trkEnd, cur + len);
      } else {
        const eventType = status & 0xf0;
        const channel = status & 0x0f;
        if (eventType === 0xc0 || eventType === 0xd0) {
          cur = Math.min(trkEnd, cur + 1);
        } else if (eventType === 0x90 || eventType === 0x80) {
          if (cur + 2 > trkEnd) break;
          const note = buf[cur++];
          const vel = buf[cur++];
          if (channel === 9) continue; // ignorar bateria GM

          const key = `${channel}:${note}`;
          if (eventType === 0x90 && vel > 0) {
            if (activeNotes.has(key)) {
              const prev = activeNotes.get(key);
              rawEvents.push({ startTick: prev.tick, endTick: absTick, midi: note, velocity: prev.vel });
            }
            activeNotes.set(key, { tick: absTick, vel });
          } else if (activeNotes.has(key)) {
            const prev = activeNotes.get(key);
            rawEvents.push({ startTick: prev.tick, endTick: absTick, midi: note, velocity: prev.vel });
            activeNotes.delete(key);
          }
        } else {
          cur = Math.min(trkEnd, cur + 2);
        }
      }
    }

    // Fechar notas abertas no fim da faixa
    for (const [key, prev] of activeNotes.entries()) {
      const note = Number(key.split(":")[1]);
      rawEvents.push({ startTick: prev.tick, endTick: absTick + ticksPerQuarter, midi: note, velocity: prev.vel });
    }

    const notes = eventsToMonophonicNotes(rawEvents, ticksPerQuarter, trackName);
    const noteCount = notes.filter((n) => n[0] !== "R").length;
    if (noteCount > 0) {
      tracks.push({
        index: tracks.length,
        name: trackName,
        noteCount,
        notes: notes.map((n) => {
          const clean = [n[0], n[1], n[2], n[3], n[4]];
          Object.defineProperty(clean, "_midi", { value: n._midi, enumerable: false });
          return clean;
        }),
      });
    }

    pos = trkEnd;
  }

  if (!tracks.length) {
    throw new Error("Nenhuma nota melódica encontrada no arquivo MIDI (apenas bateria ou vazio).");
  }

  const title = cleanTitleFromFilename(filename);
  const defaultTrackIndex = pickBestTrack(tracks);

  return {
    id: slugId("mid", title),
    title,
    shortTitle: title.slice(0, 26),
    composer: "Arquivo MIDI",
    genre: "Importada (.mid)",
    group: "Partituras Importadas",
    bpm,
    isImported: true,
    tracks,
    defaultTrackIndex,
  };
}

/**
 * Parser puro JS de MusicXML (.musicxml / .xml).
 */
export function parseMusicXml(xmlText, filename = "importado.musicxml") {
  const text = String(xmlText || "");
  if (!/<score-(partwise|timewise)/i.test(text)) {
    throw new Error("Arquivo XML não parece ser um MusicXML válido.");
  }

  const getTag = (block, tag) => {
    const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
    return m ? m[1].trim() : "";
  };

  const title =
    getTag(text, "work-title") ||
    getTag(text, "movement-title") ||
    cleanTitleFromFilename(filename);
  const composerMatch = text.match(/<creator[^>]*type=["']composer["'][^>]*>([\s\S]*?)<\/creator>/i);
  const composer = composerMatch ? composerMatch[1].trim() : "Arquivo MusicXML";

  let bpm = 110;
  const tempoSound = text.match(/<sound[^>]*tempo=["']([0-9.]+)["']/i);
  const perMin = getTag(text, "per-minute");
  if (tempoSound) bpm = Math.max(40, Math.min(220, Math.round(Number(tempoSound[1]))));
  else if (perMin && Number(perMin) > 0) bpm = Math.max(40, Math.min(220, Math.round(Number(perMin))));

  // Mapear nomes das partes
  const partNames = {};
  const partListRegex = /<score-part\s+id=["']([^"']+)["'][^>]*>([\s\S]*?)<\/score-part>/gi;
  let pm;
  while ((pm = partListRegex.exec(text)) !== null) {
    partNames[pm[1]] = getTag(pm[2], "part-name") || `Parte ${pm[1]}`;
  }

  const tracks = [];
  const partRegex = /<part\s+id=["']([^"']+)["'][^>]*>([\s\S]*?)<\/part>/gi;
  let partMatch;
  while ((partMatch = partRegex.exec(text)) !== null) {
    const partId = partMatch[1];
    const partBody = partMatch[2];
    const partName = partNames[partId] || `Parte ${partId}`;

    let divisions = 1;
    let measureNum = 0;
    const rawNotes = [];
    const pendingTie = new Map();

    const measureRegex = /<measure[^>]*>([\s\S]*?)<\/measure>/gi;
    let mm;
    while ((mm = measureRegex.exec(partBody)) !== null) {
      measureNum++;
      const mBody = mm[1];
      const divStr = getTag(mBody, "divisions");
      if (divStr && Number(divStr) > 0) divisions = Number(divStr);

      const sectionLabel = `Comp. ${measureNum}`;
      const noteRegex = /<note(?:\s[^>]*)?>([\s\S]*?)<\/note>/gi;
      let nm;
      while ((nm = noteRegex.exec(mBody)) !== null) {
        const nBody = nm[1];
        if (/<grace\b/i.test(nBody)) continue;

        const durVal = Number(getTag(nBody, "duration") || 0);
        const beats = divisions > 0 ? durVal / divisions : 1;
        if (beats <= 0) continue;

        const isChord = /<chord\b/i.test(nBody);
        const isRest = /<rest\b/i.test(nBody);
        const isStaccato = /<staccato\b/i.test(nBody);
        const tieStart = /<tie[^>]*type=["']start["']/i.test(nBody);
        const tieStop = /<tie[^>]*type=["']stop["']/i.test(nBody);

        if (isRest) {
          rawNotes.push(["R", Number(beats.toFixed(4)), "rest", 0, sectionLabel]);
          continue;
        }

        const pitchBlock = getTag(nBody, "pitch");
        if (!pitchBlock) continue;
        const step = getTag(pitchBlock, "step").toUpperCase();
        const alter = Number(getTag(pitchBlock, "alter") || 0);
        const octave = Number(getTag(pitchBlock, "octave") || 4);
        if (!(step in STEP_SEMITONE)) continue;

        const midi = (octave + 1) * 12 + STEP_SEMITONE[step] + alter;

        if (isChord) {
          // Manter nota mais aguda do acorde
          const last = rawNotes[rawNotes.length - 1];
          if (last && last[0] !== "R" && midi > (last._midi ?? -1)) {
            last[0] = midiToCanonicalStr(midi);
            last._midi = midi;
          }
          continue;
        }

        if (tieStop && pendingTie.has(midi)) {
          const prevEntry = pendingTie.get(midi);
          prevEntry[1] = Number((prevEntry[1] + beats).toFixed(4));
          if (!tieStart) pendingTie.delete(midi);
          continue;
        }

        const art = isStaccato ? "staccato" : beats >= 1.5 ? "legato" : "marcato";
        const entry = [midiToCanonicalStr(midi), Number(beats.toFixed(4)), art, 0.78, sectionLabel];
        Object.defineProperty(entry, "_midi", { value: midi, enumerable: false });
        rawNotes.push(entry);
        if (tieStart) pendingTie.set(midi, entry);
      }
    }

    const noteCount = rawNotes.filter((n) => n[0] !== "R").length;
    if (noteCount > 0) {
      tracks.push({
        index: tracks.length,
        name: partName,
        noteCount,
        notes: rawNotes,
      });
    }
  }

  if (!tracks.length) {
    throw new Error("Nenhuma nota encontrada no arquivo MusicXML.");
  }

  const defaultTrackIndex = pickBestTrack(tracks);
  return {
    id: slugId("xml", title),
    title,
    shortTitle: title.slice(0, 26),
    composer,
    genre: "Importada (.xml)",
    group: "Partituras Importadas",
    bpm,
    isImported: true,
    tracks,
    defaultTrackIndex,
  };
}

/**
 * Parser de notacao ABC (.abc).
 */
export function parseAbcScore(abcText, filename = "importado.abc") {
  const lines = String(abcText || "").replace(/\r\n/g, "\n").split("\n");
  let title = cleanTitleFromFilename(filename);
  let composer = "Arquivo ABC";
  let bpm = 120;
  let unitBeats = 0.5; // L:1/8 = 0.5 seminima
  let keyName = "C";
  const bodyLines = [];

  for (const raw of lines) {
    const line = raw.replace(/%.*$/, "").trim();
    if (!line) continue;
    if (/^[A-Za-z]:/.test(line)) {
      const field = line[0].toUpperCase();
      const val = line.slice(2).trim();
      if (field === "T" && title === cleanTitleFromFilename(filename)) title = val || title;
      else if (field === "C") composer = val || composer;
      else if (field === "L") {
        const m = val.match(/^(\d+)\s*\/\s*(\d+)$/);
        if (m) unitBeats = (Number(m[1]) / Number(m[2])) * 4;
      } else if (field === "Q") {
        const qm = val.match(/(?:(\d+)\s*\/\s*(\d+)\s*=\s*)?(\d+)/);
        if (qm) {
          const num = qm[1] ? Number(qm[1]) : 1;
          const den = qm[2] ? Number(qm[2]) : 4;
          const valBpm = Number(qm[3]);
          bpm = Math.max(40, Math.min(220, Math.round(valBpm * ((num / den) * 4))));
        }
      } else if (field === "K") {
        keyName = val.split(/\s+/)[0].replace(/maj/i, "").replace(/min/i, "m");
      }
      continue;
    }
    bodyLines.push(line);
  }

  const keySig = KEY_SIGNATURES[keyName] || KEY_SIGNATURES[keyName[0]?.toUpperCase()] || {};
  const rawBody = bodyLines.join(" ");

  // Expandir repeticoes simples |: ... :|
  const expandedBody = rawBody.replace(/\|:([^:]*):\|/g, (_, inner) => `| ${inner} | ${inner} |`);

  const notes = [];
  let measureAcc = {};
  let tripletRemaining = 0;

  const tokenRe = /(\|+|\[[A-Za-z]:[^\]]*\]|\(\d|[_^=]{1,2}[A-Ga-g][,']*[\d/]*|[A-Ga-gzx][,']*[\d/]*)/g;
  let match;
  while ((match = tokenRe.exec(expandedBody)) !== null) {
    const tok = match[1];
    if (tok.startsWith("|")) {
      measureAcc = {};
      continue;
    }
    if (tok.startsWith("[")) continue;
    if (/^\(\d/.test(tok)) {
      const n = Number(tok[1]);
      if (n === 3) tripletRemaining = 3;
      continue;
    }

    const nm = tok.match(/^([_^=]{0,2})([A-Ga-gzx])([,']*)([\d/]*)$/);
    if (!nm) continue;
    const [, accStr, letter, octStr, durStr] = nm;

    let mult = 1;
    if (durStr) {
      if (durStr.includes("/")) {
        const [a, b] = durStr.split("/");
        const num = a === "" ? 1 : Number(a);
        const den = b === "" ? 2 : Number(b);
        mult = den > 0 ? num / den : 1;
      } else {
        mult = Number(durStr) || 1;
      }
    }
    if (tripletRemaining > 0) {
      mult *= 2 / 3;
      tripletRemaining--;
    }

    const beats = Math.max(0.125, unitBeats * mult);
    if (letter === "z" || letter === "x") {
      notes.push(["R", Number(beats.toFixed(4)), "rest", 0, "Melodia ABC"]);
      continue;
    }

    const upper = letter.toUpperCase();
    let alter;
    if (accStr === "^") alter = 1;
    else if (accStr === "^^") alter = 2;
    else if (accStr === "_") alter = -1;
    else if (accStr === "__") alter = -2;
    else if (accStr === "=") alter = 0;
    else if (upper in measureAcc) alter = measureAcc[upper];
    else alter = keySig[upper] || 0;

    if (accStr) measureAcc[upper] = alter;

    let octave = letter === letter.toLowerCase() ? 5 : 4;
    for (const ch of octStr) {
      if (ch === "'") octave += 1;
      else if (ch === ",") octave -= 1;
    }

    const midi = (octave + 1) * 12 + STEP_SEMITONE[upper] + alter;
    const art = beats <= 0.35 ? "staccato" : beats >= 1.25 ? "legato" : "marcato";
    const entry = [midiToCanonicalStr(midi), Number(beats.toFixed(4)), art, 0.78, "Melodia ABC"];
    Object.defineProperty(entry, "_midi", { value: midi, enumerable: false });
    notes.push(entry);
  }

  const noteCount = notes.filter((n) => n[0] !== "R").length;
  if (!noteCount) {
    throw new Error("Nenhuma nota encontrada no arquivo ABC.");
  }

  return {
    id: slugId("abc", title),
    title,
    shortTitle: title.slice(0, 26),
    composer,
    genre: "Importada (.abc)",
    group: "Partituras Importadas",
    bpm,
    isImported: true,
    tracks: [
      {
        index: 0,
        name: "Melodia ABC",
        noteCount,
        notes,
      },
    ],
    defaultTrackIndex: 0,
  };
}

/**
 * Despacha a leitura por extensao (.mid/.midi, .musicxml/.xml, .abc).
 */
export async function parseScoreFile(fileOrData, filenameArg = "") {
  const filename =
    filenameArg ||
    (fileOrData && typeof fileOrData.name === "string" ? fileOrData.name : "importado.abc");
  const lower = filename.toLowerCase();

  if (lower.endsWith(".mxl")) {
    throw new Error(
      "Arquivo .mxl compactado: exporte como .musicxml ou .mid no MuseScore para importar localmente."
    );
  }

  if (lower.endsWith(".mid") || lower.endsWith(".midi")) {
    const buffer =
      fileOrData && typeof fileOrData.arrayBuffer === "function"
        ? await fileOrData.arrayBuffer()
        : fileOrData;
    return parseMidiFile(buffer, filename);
  }

  if (lower.endsWith(".musicxml") || lower.endsWith(".xml")) {
    const text =
      fileOrData && typeof fileOrData.text === "function"
        ? await fileOrData.text()
        : String(fileOrData);
    return parseMusicXml(text, filename);
  }

  if (lower.endsWith(".abc") || lower.endsWith(".txt")) {
    const text =
      fileOrData && typeof fileOrData.text === "function"
        ? await fileOrData.text()
        : String(fileOrData);
    return parseAbcScore(text, filename);
  }

  throw new Error(
    "Formato não suportado. Use arquivos .mid, .midi, .musicxml, .xml ou .abc."
  );
}

/**
 * Calcula automaticamente o deslocamento de oitava (-36..+24) que encaixa melhor
 * as notas da partitura dentro da extensao tocavel do instrumento.
 */
export function computeAutoOctaveShift(notes, instrumentKey = "trompete_bb") {
  const inst = INSTRUMENTS[instrumentKey];
  if (!inst) return 0;
  const [lo, hi] = inst.playableMidiRange;
  const midis = [];
  for (const n of notes || []) {
    if (!n || n[0] === "R" || n[0] === null) continue;
    if (typeof n._midi === "number") {
      midis.push(n._midi);
    } else {
      const m = String(n[0]).match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
      if (!m) continue;
      let pc = STEP_SEMITONE[m[1].toUpperCase()];
      if (m[2] === "#") pc += 1;
      else if (m[2] === "b") pc -= 1;
      midis.push((Number(m[3]) + 1) * 12 + pc);
    }
  }
  if (!midis.length) return 0;

  const targetCenter = (lo + hi) / 2;
  let bestShift = 0;
  let bestInRange = -1;
  let bestDist = Infinity;

  for (const shift of [-36, -24, -12, 0, 12, 24]) {
    let inRange = 0;
    let avg = 0;
    for (const m of midis) {
      const sm = m + shift;
      avg += sm;
      if (sm >= lo && sm <= hi) inRange++;
    }
    avg /= midis.length;
    const dist = Math.abs(avg - targetCenter);
    if (inRange > bestInRange || (inRange === bestInRange && dist < bestDist)) {
      bestInRange = inRange;
      bestDist = dist;
      bestShift = shift;
    }
  }

  return bestShift;
}

export function foldMidiIntoRange(midi, lo, hi) {
  let m = midi;
  while (m < lo) m += 12;
  while (m > hi) m -= 12;
  return m;
}
