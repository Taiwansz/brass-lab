/**
 * BRASS LAB - Crafted Isometric Mechanical Valve Rig (SVG)
 * Built on vendored iso-kit, lathe, and tube geometry engines.
 */
import {
  fitProjection,
  slabOf,
  cylinder,
  insetPlan,
  corners,
  boxCorners,
  haloOf,
  planOutline,
  ring,
  pointsAt,
  knurl,
  sideArc,
  sideSeam,
  topTicks,
  topMatrix,
  depthOf,
  translateAlong,
  iso,
  pathOf,
  solidSvg,
  lineSvg,
  dotsSvg,
  faceTextSvg,
  figureSvg,
} from "./iso/iso-kit.mjs";
import * as G from "./iso/lathe.mjs";
import { tubePieces, tubeSvg } from "./iso/tube.mjs";
import { INSTRUMENTS, getValveSlideLengths } from "./acoustics.mjs";

const VIEW_W = 760;
const VIEW_H = 440;
const PISTON_STROKE = 14.5; // world Z plunge distance when pressed

function drawSorted(entries) {
  return entries
    .sort((a, b) => a.depth - b.depth)
    .map((e) => e.svg)
    .join("");
}

function buildRigMarkup(instrumentKey) {
  const inst = INSTRUMENTS[instrumentKey] || INSTRUMENTS.tuba_bb;
  const isTuba = inst.valves === 4;
  const slides = getValveSlideLengths(inst.key);

  const valveCount = inst.valves;
  const valveSpacing = isTuba ? 34 : 38;
  const blockSpan = (valveCount - 1) * valveSpacing;
  const blockX0 = -blockSpan / 2 - 4;
  const valveXs = Array.from({ length: valveCount }, (_, i) => blockX0 + i * valveSpacing);

  // World layout around origin (X: mouthpiece -> bell, Y: rear crooks negative -> front ruler positive, Z: up)
  const basePlan = {
    x: isTuba ? -168 : -154,
    y: -96,
    w: isTuba ? 360 : 326,
    d: 184,
    r: 12,
  };
  const baseZ = 10;
  const baseH = 14;
  const deckZ = baseZ + baseH; // 24
  const boreZ = 66;
  const valveY = 4;
  const casingR = isTuba ? 11.5 : 10.2;
  const casingZ0 = deckZ + 18; // 42
  const casingH = 54;
  const casingZ1 = casingZ0 + casingH; // 96

  // Bounding points for fitProjection so nothing clips across both instruments
  const fitPts = [
    ...boxCorners(basePlan, 0, deckZ + 10),
    [basePlan.x - 42, valveY, boreZ + 18],
    [basePlan.x + basePlan.w + 54, valveY, boreZ + 44],
    [basePlan.x + basePlan.w + 54, valveY, boreZ - 36],
    [valveXs[0], -104, boreZ + 12],
    [valveXs[valveCount - 1], 44, casingZ1 + 32],
    [0, 0, casingZ1 + 36],
  ];

  const P = fitProjection(fitPts, VIEW_W, VIEW_H, {
    pad: 22,
    headroom: 4,
    azimuth: 40,
    elevation: 28,
  });

  const layers = [];

  // 1. Base halo + 4 rubber/machined feet
  layers.push({
    depth: -1000,
    svg: `<path class="iso-halo" d="${haloOf(insetPlan(basePlan, 4), 0, 2, P)}"/>`,
  });

  for (const [fx, fy] of corners(basePlan, 22)) {
    const foot = cylinder(fx, fy, 11, 0, baseZ, P, 24, 0.5);
    const footRing = sideArc(fx, fy, 11, baseZ * 0.45, P, 24);
    layers.push({
      depth: -900 + depthOf([fx, fy, 0], P) * 0.01,
      svg: solidSvg(foot, {
        tone: "lo",
        crease: "faint",
        className: "brass-foot",
        inner: lineSvg(footRing, { tone: "faint" }),
      }),
    });
  }

  // 2. Heavy chamfered anodized bench base plate
  const baseSolid = slabOf(basePlan, baseZ, baseH, P, 8, 1.2);
  const groove = planOutline(insetPlan(basePlan, 6.5), deckZ, P, 8);
  const midSeam = sideSeam(basePlan, baseZ + baseH * 0.48, P, 8);
  const screwCorners = corners(basePlan, 14);
  const screwRings = screwCorners.map(([sx, sy]) => ring(sx, sy, 3.2, deckZ, P, 16)).join("");
  const screwDots = pointsAt(
    screwCorners.map(([sx, sy]) => [sx, sy, deckZ]),
    P
  );

  // Spec plate on front-left of base
  const plaquePlan = {
    x: basePlan.x + 18,
    y: basePlan.y + basePlan.d - 30,
    w: isTuba ? 104 : 114,
    d: 18,
    r: 3,
  };
  const plaque = slabOf(plaquePlan, deckZ, 1.8, P, 4, 0.4);
  const plaqueTextMtx = topMatrix([plaquePlan.x + 8, plaquePlan.y + 12], deckZ + 1.8, P, "x");
  const plaqueText = isTuba ? "TUBA Bb // 4V" : "FLUGEL Bb // 3V";
  const plaqueScrews = pointsAt(
    [
      [plaquePlan.x + 3.5, plaquePlan.y + 3.5, deckZ + 1.8],
      [plaquePlan.x + plaquePlan.w - 3.5, plaquePlan.y + 3.5, deckZ + 1.8],
      [plaquePlan.x + 3.5, plaquePlan.y + plaquePlan.d - 3.5, deckZ + 1.8],
      [plaquePlan.x + plaquePlan.w - 3.5, plaquePlan.y + plaquePlan.d - 3.5, deckZ + 1.8],
    ],
    P
  );

  // Bore metric ruler strip cleanly to the right of the spec plate (zero overlap)
  const rulerX0 = plaquePlan.x + plaquePlan.w + 18;
  const rulerX1 = basePlan.x + basePlan.w - 28;
  const rulerY = basePlan.y + basePlan.d - 21;
  const rulerPlan = { x: rulerX0, y: rulerY - 7, w: rulerX1 - rulerX0, d: 14, r: 2.5 };
  const rulerSlab = slabOf(rulerPlan, deckZ, 1.2, P, 3, 0.3);
  const rTicks = topTicks(rulerX0 + 8, rulerX1 - 8, 5, 5, rulerY + 6.5, deckZ + 1.2, [3.0, 6.0], P, "x");

  // Valve number badges printed flush on deck in front of each casing
  const badgeSvg = valveXs
    .map((vx, i) => {
      const bp = { x: vx - 9, y: valveY + 22, w: 18, d: 14, r: 2.5 };
      const bs = slabOf(bp, deckZ, 1.2, P, 3, 0.25);
      const bm = topMatrix([vx, valveY + 32.5], deckZ + 1.2, P, "x");
      return (
        solidSvg(bs, { tone: "lo", crease: "faint", className: "brass-badge" }) +
        faceTextSvg(bm, String(i + 1), { size: 7.5, tone: "hi", anchor: "middle" })
      );
    })
    .join("");

  // Mounting rail pad under valve block
  const railPlan = {
    x: valveXs[0] - 22,
    y: valveY - 17,
    w: blockSpan + 44,
    d: 34,
    r: 6,
  };
  const railSlab = slabOf(railPlan, deckZ, 4, P, 5, 0.6);

  layers.push({
    depth: -500,
    svg:
      solidSvg(baseSolid, {
        tone: "lo",
        crease: "mid",
        className: "brass-base",
        inner: lineSvg(midSeam, { tone: "faint" }),
      }) +
      lineSvg(groove, { tone: "faint" }) +
      lineSvg(screwRings, { tone: "lo" }) +
      dotsSvg(screwDots, { size: 1.15, tone: "hi" }) +
      solidSvg(plaque, { tone: "mid", crease: "faint", className: "brass-plaque" }) +
      faceTextSvg(plaqueTextMtx, plaqueText, { size: 5.8, tone: "hi", anchor: "start" }) +
      dotsSvg(plaqueScrews, { size: 0.7, tone: "mid" }) +
      solidSvg(rulerSlab, { tone: "lo", crease: "faint", className: "brass-ruler" }) +
      lineSvg(rTicks.minor, { tone: "lo" }) +
      lineSvg(rTicks.major, { tone: "hi" }) +
      solidSvg(railSlab, { tone: "mid", crease: "faint", className: "brass-rail" }) +
      badgeSvg,
  });

  // 3. Stanchion support posts holding the valve block and main bore
  const stanchions = [
    { x: valveXs[0] - 48, y: valveY, h: boreZ - deckZ - 4, r: 4.5 },
    { x: valveXs[valveCount - 1] + 54, y: valveY, h: boreZ - deckZ - 8, r: 5.2 },
    ...valveXs.map((vx) => ({ x: vx, y: valveY, h: casingZ0 - (deckZ + 4) + 2, r: 6.2 })),
  ];
  for (const st of stanchions) {
    const baseZPost = st.r === 6.2 ? deckZ + 4 : deckZ;
    const post = cylinder(st.x, st.y, st.r, baseZPost, st.h, P, 20, 0.35);
    const flange = cylinder(st.x, st.y, st.r + 3, baseZPost, 2.5, P, 20, 0.3);
    const postBias = st.x < valveXs[0] ? -40 : -3;
    layers.push({
      depth: depthOf([st.x, st.y, baseZPost + st.h * 0.4], P) + postBias,
      svg:
        solidSvg(flange, { tone: "lo", crease: "faint", className: "brass-stanchion" }) +
        solidSvg(post, { tone: "mid", crease: "faint", className: "brass-stanchion" }),
    });
  }

  // 4. Rear Tuning Slide Crooks (scaled proportionally to real valve added lengths)
  // Longer semitone drops reach further back in -Y so geometry mirrors real acoustics.
  const maxSlideReach = isTuba ? 88 : 66;
  const maxAddedCm = Math.max(...slides.map((s) => s.addedCm));
  const slideTubeR = isTuba ? 4.8 : 4.2;

  for (let i = 0; i < valveCount; i++) {
    const vx = valveXs[i];
    const slide = slides[i];
    const ratio = slide.addedCm / maxAddedCm;
    const reach = 28 + ratio * (maxSlideReach - 28);
    const zUpper = boreZ + 9 - (i % 2) * 1.5;
    const zLower = boreZ - 9 - (i % 2) * 1.5;
    const yBack = valveY - reach;
    const xOut = vx - 4.5;
    const xIn = vx + 4.5;

    const rawPts = [
      [xOut, valveY - casingR * 0.65, zUpper],
      [xOut, yBack, zUpper],
      [xIn, yBack, zLower],
      [xIn, valveY - casingR * 0.65, zLower],
    ];
    const smoothPts = G.fillet(rawPts, 9, 8);
    const pieces = tubePieces(smoothPts, slideTubeR, P, { maxLength: 26, spacing: 2.0 });
    const ferruleL = cylinder(xOut, yBack + 14, slideTubeR + 1.4, zUpper - 1.5, 3, P, 16, 0.2);

    // Centerline path for animated airflow glow when valve is engaged
    const flowD = pathOf(
      smoothPts.map((pt) => iso(pt, P)),
      false
    );

    // Small rear slide support foot resting on base deck if crook extends far back
    const braceSvg =
      reach > 48
        ? solidSvg(cylinder(vx, yBack + 14, 3.2, deckZ, zLower - deckZ - 2, P, 16, 0.2), {
            tone: "lo",
            crease: "faint",
            className: "brass-stanchion",
          }) +
          solidSvg(cylinder(vx, yBack + 14, 5.2, deckZ, 2.2, P, 16, 0.2), {
            tone: "lo",
            crease: "faint",
            className: "brass-stanchion",
          })
        : "";

    layers.push({
      depth: depthOf([vx, valveY - reach * 0.55, boreZ], P) - 35,
      svg:
        `<g class="valve-crook" data-crook="${i + 1}">` +
        braceSvg +
        pieces.map((pc) => tubeSvg(pc, { tone: "mid" })).join("") +
        solidSvg(ferruleL, { tone: "mid", crease: "faint", className: "brass-ferrule" }) +
        `<path class="airflow-path airflow-crook" data-airflow-crook="${i + 1}" d="${flowD}"/>` +
        `</g>`,
    });
  }

  // 5. Leadpipe & Lathe-turned Mouthpiece on the left (-X)
  const leadStart = [basePlan.x - 16, valveY, boreZ];
  const leadEnd = [valveXs[0] - casingR + 1, valveY, boreZ];
  const leadPts = G.resample([leadStart, leadEnd], 6);
  const leadPieces = tubePieces(leadPts, isTuba ? 5.2 : 4.2, P, { maxLength: 32, spacing: 2.5 });
  const mpFrame = G.frameAlong([basePlan.x - 38, valveY, boreZ], [1, 0, 0]);
  const mpProfile = isTuba
    ? [
        [0, 11.2, 1],
        [4, 12.6, 1],
        [9, 11.4, 1],
        [15, 7.2, 1],
        [24, 5.4, 0],
      ]
    : [
        [0, 8.8, 1],
        [3.5, 9.8, 1],
        [8, 8.6, 1],
        [14, 5.5, 1],
        [24, 4.3, 0],
      ];
  const mouthpiece = G.lathe(mpProfile, mpFrame, P, { steps: 36 });
  const leadFlowD = pathOf(
    leadPts.map((pt) => iso(pt, P)),
    false
  );

  layers.push({
    depth: depthOf([basePlan.x - 6, valveY, boreZ], P) + 2,
    svg:
      `<g class="brass-leadpipe">` +
      leadPieces.map((pc) => tubeSvg(pc, { tone: "hi" })).join("") +
      solidSvg(mouthpiece, { tone: "hi", crease: "faint", className: "brass-mouthpiece" }) +
      `<path class="airflow-path airflow-main" data-airflow="main-in" d="${leadFlowD}"/>` +
      `</g>`,
  });

  // 6. Inter-valve connecting knuckles
  for (let i = 0; i < valveCount - 1; i++) {
    const xA = valveXs[i] + casingR - 1.5;
    const xB = valveXs[i + 1] - casingR + 1.5;
    const knuckle = tubePieces(
      [
        [xA, valveY, boreZ],
        [xB, valveY, boreZ],
      ],
      isTuba ? 5.6 : 4.8,
      P,
      { maxLength: 24, spacing: 2.0 }
    );
    layers.push({
      depth: depthOf([(xA + xB) / 2, valveY, boreZ], P) - 1,
      svg: knuckle.map((pc) => tubeSvg(pc, { tone: "hi" })).join(""),
    });
  }

  // 7. Valve Casings + Moving Pistons (with interactive click target)
  const pistonAnchors = [];
  for (let i = 0; i < valveCount; i++) {
    const vx = valveXs[i];
    const bottomCapH = 7;
    const botCap = cylinder(vx, valveY, casingR + 1.1, casingZ0 - bottomCapH, bottomCapH, P, 28, 0.5);
    const botKnurl = knurl(vx, valveY, casingR + 1.1, casingZ0 - bottomCapH + 1, casingZ0 - 1, 20, P, 0.2);

    const casing = cylinder(vx, valveY, casingR, casingZ0, casingH, P, 32, 0.6);
    const seamLo = sideArc(vx, valveY, casingR, casingZ0 + 14, P, 28);
    const seamHi = sideArc(vx, valveY, casingR, casingZ0 + 40, P, 28);

    const topCollar = cylinder(vx, valveY, casingR + 1.4, casingZ1 - 1, 5.5, P, 28, 0.6);
    const collarKnurl = knurl(vx, valveY, casingR + 1.4, casingZ1, casingZ1 + 3.8, 22, P, 0.2);

    // Piston stem, spring cap & pearl-inlaid finger button (translates down -Z on plunge)
    const stemZ0 = casingZ1 + 2;
    const stemH = 22;
    const stem = cylinder(vx, valveY, 3.6, stemZ0, stemH, P, 20, 0.25);
    const button = cylinder(vx, valveY, 9.2, stemZ0 + stemH, 4.2, P, 28, 0.6);
    const pearl = cylinder(vx, valveY, 6.2, stemZ0 + stemH + 4.0, 0.9, P, 24, 0.2);
    const buttonRing = ring(vx, valveY, 7.6, stemZ0 + stemH + 4.2, P, 24);

    pistonAnchors.push({ valve: i + 1, x: vx, y: valveY });

    layers.push({
      depth: depthOf([vx, valveY, casingZ0 + casingH * 0.5], P) + 10,
      svg:
        `<g class="valve-assembly" data-valve="${i + 1}" role="button" tabindex="0" aria-label="Valve ${i + 1}">` +
        solidSvg(botCap, {
          tone: "mid",
          crease: "faint",
          className: "brass-cap",
          inner: lineSvg(botKnurl, { tone: "lo" }),
        }) +
        solidSvg(casing, {
          tone: "hi",
          crease: "mid",
          className: "brass-casing",
          inner: lineSvg(seamLo, { tone: "mid" }) + lineSvg(seamHi, { tone: "mid" }),
        }) +
        solidSvg(topCollar, {
          tone: "mid",
          crease: "faint",
          className: "brass-collar",
          inner: lineSvg(collarKnurl, { tone: "lo" }),
        }) +
        `<g class="piston-moving" data-piston="${i + 1}">` +
        solidSvg(stem, { tone: "hi", crease: "faint", className: "piston-stem" }) +
        solidSvg(button, { tone: "hi", crease: "mid", className: "piston-button" }) +
        solidSvg(pearl, { tone: "hi", crease: "faint", lit: true, className: "piston-pearl" }) +
        lineSvg(buttonRing, { tone: "mid" }) +
        `</g>` +
        `</g>`,
    });
  }

  // 8. Lathe-turned Conical Brass Bell Throat & Flare (+X)
  const bellStartX = valveXs[valveCount - 1] + casingR - 1;
  const bellLength = isTuba ? 116 : 98;
  const bellFrame = G.frameAlong([bellStartX, valveY, boreZ], [1, 0, 0]);
  const bellProfile = isTuba
    ? [
        [0, 6.2, 0],
        [20, 7.6, 1],
        [42, 10.6, 1],
        [62, 15.8, 1],
        [80, 23.8, 1],
        [96, 34.0, 1],
        [108, 43.2, 1],
        [114, 46.5, 1],
        [116, 44.2, 0],
      ]
    : [
        [0, 4.9, 0],
        [20, 6.2, 1],
        [40, 8.6, 1],
        [58, 12.6, 1],
        [74, 18.2, 1],
        [86, 24.4, 1],
        [94, 28.5, 1],
        [98, 29.5, 1],
        [98, 27.6, 0],
      ];

  const bellSolid = G.lathe(bellProfile, bellFrame, P, { steps: 48 });
  const bellRimR = isTuba ? 44.2 : 27.6;
  const bellRimInner = G.circleOf(bellFrame, bellLength, bellRimR - 2.2, P, 40);
  const bellFlowD = pathOf(
    [
      iso([bellStartX, valveY, boreZ], P),
      iso([bellStartX + bellLength * 0.92, valveY, boreZ], P),
    ],
    false
  );
  const mainAcrossD = pathOf(
    [
      iso([valveXs[0], valveY, boreZ], P),
      iso([valveXs[valveCount - 1], valveY, boreZ], P),
    ],
    false
  );

  layers.push({
    depth: depthOf([bellStartX + bellLength * 0.45, valveY, boreZ], P) + 18,
    svg:
      `<g class="brass-bell-group">` +
      solidSvg(bellSolid, { tone: "hi", crease: "mid", className: "brass-bell" }) +
      lineSvg(bellRimInner, { tone: "faint" }) +
      `<path class="airflow-path airflow-main" data-airflow="main-mid" d="${mainAcrossD}"/>` +
      `<path class="airflow-path airflow-main" data-airflow="main-out" d="${bellFlowD}"/>` +
      `</g>`,
  });

  const body = drawSorted(layers);
  const svg = figureSvg({
    width: VIEW_W,
    height: VIEW_H,
    label: `Isometric mechanical valve rig for ${inst.name}`,
    body,
    className: "brass-rig-svg",
  });

  return { svg, P, valveCount, pistonAnchors };
}

export function createValveRig(containerEl, initialInstrumentKey = "tuba_bb", options = {}) {
  const { onValveToggle } = options;

  let currentKey = initialInstrumentKey;
  let projection = null;
  let valveCount = 4;
  let pistonEls = [];
  let crookEls = [];
  let airflowCrookEls = [];
  let airflowMainEls = [];
  let valveAssemblyEls = [];

  // Spring physics state per valve
  let targetDown = [0, 0, 0, 0];
  let currentDown = [0, 0, 0, 0];
  let velocity = [0, 0, 0, 0];
  let isBlowing = false;
  let breathLevel = 0;
  let rafId = null;
  let lastTime = performance.now();

  function renderInstrument(key) {
    currentKey = key;
    const built = buildRigMarkup(key);
    projection = built.P;
    valveCount = built.valveCount;
    containerEl.innerHTML = built.svg;

    pistonEls = Array.from(containerEl.querySelectorAll("[data-piston]"));
    crookEls = Array.from(containerEl.querySelectorAll("[data-crook]"));
    airflowCrookEls = Array.from(containerEl.querySelectorAll("[data-airflow-crook]"));
    airflowMainEls = Array.from(containerEl.querySelectorAll('[data-airflow^="main"]'));
    valveAssemblyEls = Array.from(containerEl.querySelectorAll("[data-valve]"));

    valveAssemblyEls.forEach((el) => {
      const valveNum = Number(el.getAttribute("data-valve"));
      const trigger = (ev) => {
        ev.preventDefault();
        if (typeof onValveToggle === "function") onValveToggle(valveNum);
      };
      el.addEventListener("pointerdown", trigger);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") trigger(ev);
      });
    });

    applyTransforms();
  }

  function applyTransforms() {
    if (!projection) return;
    for (let i = 0; i < valveCount; i++) {
      const pEl = pistonEls[i];
      const dz = -currentDown[i] * PISTON_STROKE;
      if (pEl) {
        pEl.setAttribute("transform", translateAlong(projection, [0, 0, dz]));
      }
      const pressed = targetDown[i] > 0.5;
      const assy = valveAssemblyEls[i];
      if (assy) assy.classList.toggle("is-active", pressed);
      const crook = crookEls[i];
      if (crook) crook.classList.toggle("is-active", pressed);
      const afCrook = airflowCrookEls[i];
      if (afCrook) {
        afCrook.classList.toggle("is-flowing", pressed && isBlowing);
        afCrook.style.opacity = pressed && isBlowing ? String(Math.min(1, 0.35 + breathLevel * 0.65)) : "0";
      }
    }
    airflowMainEls.forEach((el) => {
      el.classList.toggle("is-flowing", isBlowing);
      el.style.opacity = isBlowing ? String(Math.min(1, 0.3 + breathLevel * 0.7)) : "0";
    });
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Critically damped spring feel for machined brass pistons
    const stiffness = 420;
    const damping = 30;
    for (let i = 0; i < 4; i++) {
      const force = (targetDown[i] - currentDown[i]) * stiffness;
      const damp = velocity[i] * damping;
      velocity[i] += (force - damp) * dt;
      currentDown[i] += velocity[i] * dt;
      if (Math.abs(targetDown[i] - currentDown[i]) < 0.001 && Math.abs(velocity[i]) < 0.005) {
        currentDown[i] = targetDown[i];
        velocity[i] = 0;
      }
    }

    applyTransforms();
    rafId = requestAnimationFrame(tick);
  }

  renderInstrument(initialInstrumentKey);
  rafId = requestAnimationFrame(tick);

  return {
    setInstrument(key) {
      if (key !== currentKey) {
        targetDown = [0, 0, 0, 0];
        currentDown = [0, 0, 0, 0];
        velocity = [0, 0, 0, 0];
        renderInstrument(key);
      }
    },
    update({ activeValves = [], blowing = false, breath = 0 } = {}) {
      for (let i = 0; i < 4; i++) {
        targetDown[i] = activeValves.includes(i + 1) ? 1 : 0;
      }
      isBlowing = Boolean(blowing);
      breathLevel = breath;
      // Snap immediately if motion is reduced
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        currentDown = [...targetDown];
        velocity = [0, 0, 0, 0];
      }
      applyTransforms();
    },
    destroy() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
}
