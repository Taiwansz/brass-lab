/**
 * BRASS LAB - 3D PBR Studio Stage & Anatomical Brass Instruments
 * Offline vendored Three.js module with physically modeled Bb Trumpet,
 * Bb Flugelhorn, and Bb 4-Valve Concert Tuba.
 * Zero external assets, zero CDN URLs.
 */

import * as THREE from "three";
import { OrbitControls } from "./vendor/three/OrbitControls.js";
import { RoomEnvironment } from "./vendor/three/RoomEnvironment.js";

const SUPPORTED_INSTRUMENTS = new Set(["trompete_bb", "flugel_bb", "tuba_bb"]);

const CAMERA_PRESETS = {
  trompete_bb: {
    studio: { pos: [1.35, 1.85, 10.35], target: [0.0, -0.32, -0.06] },
    pistons: { pos: [-0.95, 1.05, 3.35], target: [-0.22, -0.04, 0.08] },
    bell: { pos: [5.4, -0.18, 3.85], target: [1.15, 0.34, -0.22] },
    plinthY: -1.18,
  },
  flugel_bb: {
    studio: { pos: [1.25, 1.62, 9.25], target: [-0.08, -0.32, -0.06] },
    pistons: { pos: [-0.92, 0.96, 3.15], target: [-0.30, -0.06, 0.10] },
    bell: { pos: [4.65, -0.16, 3.55], target: [0.90, 0.36, -0.24] },
    plinthY: -1.38,
  },
  tuba_bb: {
    studio: { pos: [2.25, 1.25, 12.65], target: [-0.26, -0.32, -0.10] },
    pistons: { pos: [1.45, 0.45, 3.35], target: [0.16, -0.14, 0.24] },
    bell: { pos: [3.25, 2.35, 4.95], target: [-0.32, 1.02, -0.24] },
    plinthY: -1.94,
  },
};

function createCanvasTexture(width, height, drawFn, { repeat = [1, 1], colorSpace = THREE.NoColorSpace } = {}) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildStudioTextures() {
  const brushedRoughness = createCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#e0e0e0";
    ctx.fillRect(0, 0, w, h);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < h; y += 1) {
      const v = Math.floor(204 + rand() * 44);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 420; i += 1) {
      const y = Math.floor(rand() * h);
      const x = Math.floor(rand() * w);
      const len = 18 + Math.floor(rand() * 72);
      const v = Math.floor(185 + rand() * 56);
      ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
      ctx.fillRect(x, y, len, 1);
    }
  });

  const knurlBump = createCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#787878";
    ctx.fillRect(0, 0, w, h);
    const step = 8;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const g = ctx.createRadialGradient(x + step * 0.5, y + step * 0.5, 0.4, x + step * 0.5, y + step * 0.5, step * 0.55);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.55, "#b0b0b0");
        g.addColorStop(1, "#3a3a3a");
        ctx.fillStyle = g;
        ctx.fillRect(x, y, step, step);
      }
    }
  }, { repeat: [6, 1] });

  const pearlColor = createCanvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.36, h * 0.34, 4, w * 0.5, h * 0.5, w * 0.56);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, "#f4f0e8");
    g.addColorStop(0.76, "#e6dfd0");
    g.addColorStop(1, "#d8cfbe");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = "#f9f6ef";
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.ellipse(w * 0.48, h * 0.52, 10 + i * 10, 6 + i * 7, -0.35 + i * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, { colorSpace: THREE.SRGBColorSpace });

  const plinthMap = createCanvasTexture(512, 512, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, w * 0.5);
    bg.addColorStop(0, "#1c1c1e");
    bg.addColorStop(0.55, "#141417");
    bg.addColorStop(1, "#0d0e11");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle concentric machined lathe grooves
    for (let r = 18; r < w * 0.49; r += 3) {
      const alpha = r % 18 === 0 ? 0.08 : 0.028;
      ctx.strokeStyle = `rgba(218, 182, 86, ${alpha})`;
      ctx.lineWidth = r % 36 === 0 ? 1.1 : 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle cardinal ticks around outer studio dial ring
    ctx.strokeStyle = "rgba(218, 182, 86, 0.26)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 72; i += 1) {
      const ang = (i / 72) * Math.PI * 2;
      const inner = i % 6 === 0 ? 214 : 224;
      const outer = 232;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
      ctx.stroke();
    }
  }, { colorSpace: THREE.SRGBColorSpace });

  const floorShadow = createCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.5);
    g.addColorStop(0, "rgba(0, 0, 0, 0.68)");
    g.addColorStop(0.42, "rgba(0, 0, 0, 0.34)");
    g.addColorStop(0.75, "rgba(0, 0, 0, 0.08)");
    g.addColorStop(1, "rgba(0, 0, 0, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const glowRing = createCanvasTexture(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.5);
    g.addColorStop(0, "rgba(255, 240, 200, 0.95)");
    g.addColorStop(0.32, "rgba(255, 210, 120, 0.52)");
    g.addColorStop(0.68, "rgba(255, 185, 80, 0.14)");
    g.addColorStop(1, "rgba(255, 175, 70, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  return { brushedRoughness, knurlBump, pearlColor, plinthMap, floorShadow, glowRing };
}

function createMaterialSet(textures) {
  const mkBrass = (color, roughness, metalness = 0.93) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      roughnessMap: textures.brushedRoughness,
      envMapIntensity: 1.08,
      emissive: new THREE.Color(0xc89b2b),
      emissiveIntensity: 0,
    });

  const mkKnurl = (color, roughness, metalness = 0.94) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      bumpMap: textures.knurlBump,
      bumpScale: 0.018,
      envMapIntensity: 1.02,
      emissive: new THREE.Color(0xc89b2b),
      emissiveIntensity: 0,
    });

  return {
    trumpetBrass: mkBrass(0xdab656, 0.16, 0.93),
    flugelBrass: mkBrass(0xcc8f52, 0.19, 0.91),
    tubaBrass: mkBrass(0xd2ad4c, 0.18, 0.92),
    trumpetKnurl: mkKnurl(0xdab656, 0.24, 0.92),
    flugelKnurl: mkKnurl(0xcc8f52, 0.26, 0.90),
    tubaKnurl: mkKnurl(0xd2ad4c, 0.25, 0.91),
    darkBrass: new THREE.MeshStandardMaterial({
      color: 0xa58234,
      metalness: 0.90,
      roughness: 0.28,
      roughnessMap: textures.brushedRoughness,
      envMapIntensity: 0.95,
    }),
    silver: new THREE.MeshStandardMaterial({
      color: 0xe5e9f0,
      metalness: 0.96,
      roughness: 0.12,
      roughnessMap: textures.brushedRoughness,
      envMapIntensity: 1.15,
    }),
    silverKnurl: mkKnurl(0xe2e6ee, 0.20, 0.95),
    pearl: new THREE.MeshStandardMaterial({
      color: 0xf4f0e8,
      map: textures.pearlColor,
      metalness: 0.08,
      roughness: 0.25,
      envMapIntensity: 0.72,
    }),
    cork: new THREE.MeshStandardMaterial({
      color: 0x7b5636,
      metalness: 0.0,
      roughness: 0.92,
    }),
    felt: new THREE.MeshStandardMaterial({
      color: 0x26211d,
      metalness: 0.0,
      roughness: 0.96,
    }),
    plinthObsidian: new THREE.MeshStandardMaterial({
      color: 0x15161a,
      metalness: 0.22,
      roughness: 0.72,
      envMapIntensity: 0.65,
    }),
    plinthFace: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.plinthMap,
      metalness: 0.24,
      roughness: 0.66,
      envMapIntensity: 0.58,
    }),
    plinthRimBrass: new THREE.MeshStandardMaterial({
      color: 0xc9a24b,
      metalness: 0.91,
      roughness: 0.26,
      envMapIntensity: 1.0,
    }),
    cloneHighlight(baseMat) {
      const m = baseMat.clone();
      m.emissive = new THREE.Color(0xc89b2b);
      m.emissiveIntensity = 0;
      return m;
    },
  };
}

/**
 * Parallel-transport (Bishop frame) swept variable-radius tube BufferGeometry.
 * Eliminates Frenet frame twist spikes and allows true conical brass tubing.
 */
function buildVariableTubeGeometry(points, radiusFn, tubularSegments = 72, radialSegments = 20, capEnds = false) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
  const sampled = curve.getPoints(tubularSegments);
  const tangents = [];
  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    tangents.push(curve.getTangentAt(t).normalize());
  }

  const normals = new Array(tubularSegments + 1);
  const binormals = new Array(tubularSegments + 1);

  const initRef = Math.abs(tangents[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  normals[0] = new THREE.Vector3().crossVectors(tangents[0], initRef).normalize();
  binormals[0] = new THREE.Vector3().crossVectors(tangents[0], normals[0]).normalize();

  const quat = new THREE.Quaternion();
  for (let i = 1; i <= tubularSegments; i += 1) {
    const prevT = tangents[i - 1];
    const currT = tangents[i];
    const dot = THREE.MathUtils.clamp(prevT.dot(currT), -1, 1);
    if (dot < 0.999999) {
      const axis = new THREE.Vector3().crossVectors(prevT, currT).normalize();
      quat.setFromAxisAngle(axis, Math.acos(dot));
      normals[i] = normals[i - 1].clone().applyQuaternion(quat).normalize();
    } else {
      normals[i] = normals[i - 1].clone();
    }
    // Re-orthogonalize against tangent to guard accumulated drift
    normals[i].addScaledVector(currT, -normals[i].dot(currT)).normalize();
    binormals[i] = new THREE.Vector3().crossVectors(currT, normals[i]).normalize();
  }

  const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
  const positions = new Float32Array(vertexCount * 3);
  const vNormals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = [];

  const dir = new THREE.Vector3();
  let vIdx = 0;
  let uvIdx = 0;

  for (let i = 0; i <= tubularSegments; i += 1) {
    const u = i / tubularSegments;
    const p = sampled[i];
    const r = Math.max(0.004, radiusFn(u));
    const n = normals[i];
    const b = binormals[i];

    for (let j = 0; j <= radialSegments; j += 1) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      dir.set(
        n.x * cos + b.x * sin,
        n.y * cos + b.y * sin,
        n.z * cos + b.z * sin
      ).normalize();

      positions[vIdx] = p.x + r * dir.x;
      positions[vIdx + 1] = p.y + r * dir.y;
      positions[vIdx + 2] = p.z + r * dir.z;

      vNormals[vIdx] = dir.x;
      vNormals[vIdx + 1] = dir.y;
      vNormals[vIdx + 2] = dir.z;

      uvs[uvIdx] = u * 4.0;
      uvs[uvIdx + 1] = v;

      vIdx += 3;
      uvIdx += 2;
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("normal", new THREE.BufferAttribute(vNormals, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);

  if (capEnds) {
    // Simple end caps handled via ferrules/spheres on joints when needed
    geom.computeBoundingSphere();
  }

  return geom;
}

function addTube(parent, points, radiusOrFn, material, tubularSegments = 56, radialSegments = 18) {
  const vecPoints = points.map((p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  let geom;
  if (typeof radiusOrFn === "function") {
    geom = buildVariableTubeGeometry(vecPoints, radiusOrFn, tubularSegments, radialSegments);
  } else {
    const curve = new THREE.CatmullRomCurve3(vecPoints, false, "centripetal", 0.5);
    geom = new THREE.TubeGeometry(curve, tubularSegments, radiusOrFn, radialSegments, false);
  }
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildDoubleWalledBell(length, startRadius, rimRadius, exponent, wallThickness, beadRadius, steps = 40, radialSegments = 52) {
  const pts = [];
  const evalR = (t) => {
    const flare = Math.pow(t, exponent);
    const tail = 0.24 * Math.pow(t, exponent * 2.2);
    return startRadius + (rimRadius - startRadius) * ((flare + tail) / 1.24);
  };

  // Exterior wall from stem base to lip rim
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push(new THREE.Vector2(evalR(t), t * length));
  }

  // Rolled brass rim wire bead (outer lip turning cleanly into inner throat)
  const beadSteps = 10;
  const lipCenterR = rimRadius - beadRadius * 0.45;
  const lipCenterY = length;
  for (let i = 1; i <= beadSteps; i += 1) {
    const ang = -Math.PI * 0.08 + (i / beadSteps) * (Math.PI * 1.18);
    const r = lipCenterR + Math.cos(ang) * beadRadius;
    const y = lipCenterY + Math.sin(ang) * beadRadius;
    pts.push(new THREE.Vector2(Math.max(0.01, r), y));
  }

  // Interior throat returning smoothly back down toward the bell stem
  for (let i = steps; i >= 0; i -= 1) {
    const t = i / steps;
    const innerR = Math.max(0.018, evalR(t) - wallThickness);
    pts.push(new THREE.Vector2(innerR, t * length));
  }

  const geom = new THREE.LatheGeometry(pts, radialSegments);
  geom.computeVertexNormals();
  return geom;
}

function createMouthpiece(scale, matSilver) {
  const pts = [
    new THREE.Vector2(0.018 * scale, 0.0),
    new THREE.Vector2(0.068 * scale, 0.0),
    new THREE.Vector2(0.082 * scale, 0.28 * scale),
    new THREE.Vector2(0.095 * scale, 0.36 * scale),
    new THREE.Vector2(0.118 * scale, 0.44 * scale),
    new THREE.Vector2(0.096 * scale, 0.50 * scale),
    new THREE.Vector2(0.128 * scale, 0.60 * scale),
    new THREE.Vector2(0.172 * scale, 0.72 * scale),
    new THREE.Vector2(0.194 * scale, 0.80 * scale),
    new THREE.Vector2(0.188 * scale, 0.86 * scale),
    new THREE.Vector2(0.168 * scale, 0.88 * scale),
    new THREE.Vector2(0.146 * scale, 0.86 * scale),
    new THREE.Vector2(0.115 * scale, 0.74 * scale),
    new THREE.Vector2(0.064 * scale, 0.60 * scale),
    new THREE.Vector2(0.038 * scale, 0.50 * scale),
    new THREE.Vector2(0.026 * scale, 0.0),
  ];
  const geom = new THREE.LatheGeometry(pts, 36);
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, matSilver);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addFerrule(parent, pos, dir, radius, length, material, radialSegments = 24) {
  const geom = new THREE.CylinderGeometry(radius, radius, length, radialSegments);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  mesh.quaternion.setFromUnitVectors(up, axis);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  // Delicate center bead ring on ferrule
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.04, Math.max(0.008, radius * 0.12), 8, radialSegments), material);
  ring.position.copy(mesh.position);
  const ringQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
  ring.quaternion.copy(ringQuat);
  parent.add(ring);
  return mesh;
}

function addBrace(parent, pA, pB, radius, matBrass, matSilver = null) {
  const vA = new THREE.Vector3(pA[0], pA[1], pA[2]);
  const vB = new THREE.Vector3(pB[0], pB[1], pB[2]);
  const diff = new THREE.Vector3().subVectors(vB, vA);
  const len = diff.length();
  if (len < 0.001) return null;

  const group = new THREE.Group();
  const mid = new THREE.Vector3().addVectors(vA, vB).multiplyScalar(0.5);
  group.position.copy(mid);
  const dir = diff.clone().normalize();
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, len, 14), matSilver || matBrass);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Flared solder feet seated flush onto tubing surfaces
  const footGeom = new THREE.CylinderGeometry(radius * 1.48, radius * 0.92, Math.min(0.065, len * 0.28), 16);
  const footA = new THREE.Mesh(footGeom, matBrass);
  footA.position.y = -len * 0.5 + Math.min(0.032, len * 0.14);
  footA.rotation.x = Math.PI;
  group.add(footA);

  const footB = new THREE.Mesh(footGeom, matBrass);
  footB.position.y = len * 0.5 - Math.min(0.032, len * 0.14);
  group.add(footB);

  // Center turned collar bead
  const bead = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.04, radius * 0.26, 8, 18), matBrass);
  bead.rotation.x = Math.PI * 0.5;
  group.add(bead);

  parent.add(group);
  return group;
}

function addWaterKey(parent, pos, dirVec, matBrass, matSilver, matCork, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  const axis = new THREE.Vector3(dirVec[0], dirVec[1], dirVec[2]).normalize();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), axis);

  // Drain nipple
  const nipple = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * scale, 0.026 * scale, 0.06 * scale, 12), matBrass);
  nipple.position.set(0, -0.02 * scale, 0);
  g.add(nipple);

  // Cork cup pad
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.024 * scale, 0.024 * scale, 0.018 * scale, 12), matCork);
  cork.position.set(0, -0.056 * scale, 0);
  g.add(cork);

  // Saddle bracket & lever arm
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.05 * scale, 0.032 * scale, 0.05 * scale), matBrass);
  saddle.position.set(0.11 * scale, -0.016 * scale, 0);
  g.add(saddle);

  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.014 * scale, 0.026 * scale), matSilver);
  lever.position.set(0.08 * scale, -0.066 * scale, 0);
  lever.rotation.z = -0.14;
  g.add(lever);

  const thumbPad = new THREE.Mesh(new THREE.SphereGeometry(0.020 * scale, 12, 10), matSilver);
  thumbPad.position.set(0.20 * scale, -0.082 * scale, 0);
  thumbPad.scale.set(1.2, 0.65, 1.0);
  g.add(thumbPad);

  parent.add(g);
  return g;
}

function addFingerRing(parent, pos, axisNormal, radius, tubeRadius, matBrass, stemVec = null) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tubeRadius, 12, 32), matBrass);
  ring.position.set(pos[0], pos[1], pos[2]);
  const n = new THREE.Vector3(axisNormal[0], axisNormal[1], axisNormal[2]).normalize();
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  ring.castShadow = true;
  ring.receiveShadow = true;
  g.add(ring);

  if (stemVec) {
    const end = new THREE.Vector3(pos[0] + stemVec[0], pos[1] + stemVec[1], pos[2] + stemVec[2]);
    const dir = new THREE.Vector3(stemVec[0], stemVec[1], stemVec[2]).normalize();
    const start = new THREE.Vector3(pos[0], pos[1], pos[2]).addScaledVector(dir, radius * 0.96);
    const len = start.distanceTo(end);
    if (len > 0.005) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(tubeRadius * 0.92, tubeRadius * 1.15, len, 12), matBrass);
      stem.position.addVectors(start, end).multiplyScalar(0.5);
      stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(stem);
    }
  }

  parent.add(g);
  return g;
}

function createBellResonance(innerRadiusAtThroat, coneLength, textureGlow) {
  const group = new THREE.Group();

  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xe5a93b,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const discMat = new THREE.MeshBasicMaterial({
    color: 0xe5a93b,
    map: textureGlow,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Soft flaring glow cone nestled deep inside the bell throat
  const coneGeom = new THREE.CylinderGeometry(innerRadiusAtThroat * 1.55, innerRadiusAtThroat * 0.34, coneLength, 32, 1, true);
  const cone = new THREE.Mesh(coneGeom, coneMat);
  cone.position.y = coneLength * 0.5;
  group.add(cone);

  // Inner acoustic pressure disc facing out of the bell mouth
  const discGeom = new THREE.PlaneGeometry(innerRadiusAtThroat * 2.55, innerRadiusAtThroat * 2.55);
  const disc = new THREE.Mesh(discGeom, discMat);
  disc.rotation.x = Math.PI * 0.5;
  disc.position.y = coneLength * 0.84;
  group.add(disc);

  // Secondary concentric acoustic halo deeper down the throat
  const deepDiscGeom = new THREE.PlaneGeometry(innerRadiusAtThroat * 1.45, innerRadiusAtThroat * 1.45);
  const deepDisc = new THREE.Mesh(deepDiscGeom, discMat);
  deepDisc.rotation.x = Math.PI * 0.5;
  deepDisc.position.y = coneLength * 0.25;
  group.add(deepDisc);

  return { group, coneMat, discMat };
}

function tagValveClickable(root, valveNum) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData.valve = valveNum;
    }
  });
}

function createValveUnit({
  valveNum,
  x,
  yCenter,
  z = 0,
  casingRadius = 0.11,
  casingHeight = 1.06,
  stemHeight = 0.24,
  strokeDist = 0.21,
  matBody,
  matKnurl,
  mats,
}) {
  const unitGroup = new THREE.Group();
  unitGroup.position.set(x, yCenter, z);

  const highlightMat = mats.cloneHighlight(matBody);

  // Fixed main casing
  const body = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius, casingRadius, casingHeight, 32), highlightMat);
  body.castShadow = true;
  body.receiveShadow = true;
  unitGroup.add(body);

  // Silver center waist band with subtle bevel collars
  const midBand = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 1.055, casingRadius * 1.055, casingHeight * 0.14, 32), mats.silver);
  midBand.position.y = -casingHeight * 0.04;
  unitGroup.add(midBand);

  const bandRingUpper = new THREE.Mesh(new THREE.TorusGeometry(casingRadius * 1.055, 0.008, 8, 32), matBody);
  bandRingUpper.rotation.x = Math.PI * 0.5;
  bandRingUpper.position.y = casingHeight * 0.03;
  unitGroup.add(bandRingUpper);

  const bandRingLower = new THREE.Mesh(new THREE.TorusGeometry(casingRadius * 1.055, 0.008, 8, 32), matBody);
  bandRingLower.rotation.x = Math.PI * 0.5;
  bandRingLower.position.y = -casingHeight * 0.11;
  unitGroup.add(bandRingLower);

  // Threaded knurled bottom cap
  const botCapH = casingHeight * 0.10;
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 1.11, casingRadius * 1.11, botCapH, 28), matKnurl);
  botCap.position.y = -casingHeight * 0.5 - botCapH * 0.34;
  botCap.castShadow = true;
  unitGroup.add(botCap);

  const botTip = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 1.04, casingRadius * 0.72, botCapH * 0.52, 24), matBody);
  botTip.position.y = -casingHeight * 0.5 - botCapH * 1.02;
  unitGroup.add(botTip);

  // Threaded knurled top cap with chamfered shoulder
  const topCapH = casingHeight * 0.11;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 1.12, casingRadius * 1.12, topCapH, 28), matKnurl);
  topCap.position.y = casingHeight * 0.5 + topCapH * 0.35;
  topCap.castShadow = true;
  unitGroup.add(topCap);

  const topShoulder = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 0.70, casingRadius * 1.08, topCapH * 0.55, 28), matBody);
  topShoulder.position.y = casingHeight * 0.5 + topCapH * 1.12;
  unitGroup.add(topShoulder);

  // Top guide bushing collar
  const bushing = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 0.42, casingRadius * 0.48, 0.04, 20), mats.silver);
  bushing.position.y = casingHeight * 0.5 + topCapH * 1.44;
  unitGroup.add(bushing);

  // Moving piston assembly (spring-animated along local Y)
  const movingGroup = new THREE.Group();
  const stemBaseY = casingHeight * 0.5 + topCapH * 1.44;

  // Inner sliding silver piston skirt peeking out when open
  const innerPiston = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 0.36, casingRadius * 0.36, strokeDist + 0.10, 22), mats.silver);
  innerPiston.position.y = stemBaseY - (strokeDist + 0.10) * 0.32;
  movingGroup.add(innerPiston);

  // Machined piston stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 0.24, casingRadius * 0.28, stemHeight, 20), mats.silver);
  stem.position.y = stemBaseY + stemHeight * 0.5;
  stem.castShadow = true;
  movingGroup.add(stem);

  // Dark felt bumper washer below button
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 0.48, casingRadius * 0.48, 0.022, 20), mats.felt);
  felt.position.y = stemBaseY + 0.015;
  movingGroup.add(felt);

  // Finger button housing (brass knurled collar + chamfered cup)
  const btnY = stemBaseY + stemHeight + 0.022;
  const btnCup = new THREE.Mesh(new THREE.CylinderGeometry(casingRadius * 0.90, casingRadius * 0.72, 0.056, 28), matKnurl);
  btnCup.position.y = btnY;
  btnCup.castShadow = true;
  movingGroup.add(btnCup);

  const btnRim = new THREE.Mesh(new THREE.TorusGeometry(casingRadius * 0.88, 0.010, 10, 28), mats.silver);
  btnRim.rotation.x = Math.PI * 0.5;
  btnRim.position.y = btnY + 0.028;
  movingGroup.add(btnRim);

  // Domed ivory pearl finger button inlay
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(casingRadius * 0.80, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), mats.pearl);
  pearl.scale.set(1.0, 0.32, 1.0);
  pearl.position.y = btnY + 0.018;
  pearl.castShadow = true;
  movingGroup.add(pearl);

  unitGroup.add(movingGroup);

  // Make the entire valve unit clickable for raycasting
  tagValveClickable(unitGroup, valveNum);

  return {
    valveNum,
    unitGroup,
    movingGroup,
    highlightMat,
    strokeDist,
    strokeCurrent: 0,
    strokeVelocity: 0,
    slideMats: [],
  };
}

/**
 * INSTRUMENT 1: Bb Trumpet (3 Piston Valves, horizontal classic profile)
 */
function buildTrumpet(mats, textures) {
  const root = new THREE.Group();
  root.name = "trompete_bb";
  const brass = mats.trumpetBrass;
  const knurl = mats.trumpetKnurl;
  const silver = mats.silver;

  // --- Leadpipe & Mouthpiece (bottom axis y = -0.34, z = 0) ---
  const mp = createMouthpiece(0.76, silver);
  // Rotate +Y (wide rim/cup) to face -X (player); narrow shank at y=0 seats inside receiver
  mp.rotation.z = Math.PI * 0.5;
  mp.position.set(-2.06, -0.34, 0.0);
  root.add(mp);

  addFerrule(root, [-2.02, -0.34, 0.0], [1, 0, 0], 0.088, 0.24, silver, 24);
  addFerrule(root, [-1.88, -0.34, 0.0], [1, 0, 0], 0.094, 0.045, brass, 24);

  addTube(
    root,
    [
      [-1.92, -0.34, 0.0],
      [-1.00, -0.34, 0.0],
      [0.20, -0.34, 0.0],
      [1.22, -0.34, 0.0],
    ],
    (u) => THREE.MathUtils.lerp(0.056, 0.072, u),
    brass,
    42,
    20
  );

  // --- Main Tuning Slide (right-front U-crook bridging leadpipe to valve 3 upper inlet) ---
  addFerrule(root, [1.22, -0.34, 0.0], [1, 0, 0], 0.086, 0.09, brass);
  addTube(
    root,
    [
      [1.22, -0.34, 0.0],
      [1.64, -0.34, 0.0],
    ],
    0.070,
    silver,
    14,
    18
  );
  addTube(
    root,
    [
      [1.22, 0.06, 0.0],
      [1.64, 0.06, 0.0],
    ],
    0.070,
    silver,
    14,
    18
  );

  addFerrule(root, [1.62, -0.34, 0.0], [1, 0, 0], 0.088, 0.075, brass);
  addFerrule(root, [1.62, 0.06, 0.0], [1, 0, 0], 0.088, 0.075, brass);

  addTube(
    root,
    [
      [1.62, -0.34, 0.0],
      [1.82, -0.34, 0.0],
      [1.98, -0.25, 0.0],
      [2.02, -0.14, 0.0],
      [1.98, -0.03, 0.0],
      [1.82, 0.06, 0.0],
      [1.62, 0.06, 0.0],
    ],
    0.078,
    brass,
    36,
    20
  );

  // Upper main tuning slide return tube feeding valve 3
  addTube(
    root,
    [
      [1.22, 0.06, 0.0],
      [0.34, 0.06, 0.0],
    ],
    0.074,
    brass,
    22,
    18
  );
  addFerrule(root, [1.22, 0.06, 0.0], [1, 0, 0], 0.086, 0.09, brass);
  addFerrule(root, [0.35, 0.06, 0.0], [1, 0, 0], 0.088, 0.07, brass);

  // Water key on underside of main tuning slide lower corner
  addWaterKey(root, [1.74, -0.42, 0.0], [-1, 0, 0], brass, silver, mats.cork, 0.96);

  // --- 3-Valve Piston Cluster ---
  const vx = [-0.43, -0.10, 0.23];
  const valves = [];
  for (let i = 0; i < 3; i += 1) {
    const unit = createValveUnit({
      valveNum: i + 1,
      x: vx[i],
      yCenter: -0.02,
      z: 0.0,
      casingRadius: 0.11,
      casingHeight: 1.06,
      stemHeight: 0.24,
      strokeDist: 0.21,
      matBody: brass,
      matKnurl: knurl,
      mats,
    });
    root.add(unit.unitGroup);
    valves.push(unit);
  }

  // Welded inter-valve spacer bars so cluster reads as one solid machined block
  addBrace(root, [vx[0] + 0.10, 0.24, 0.0], [vx[1] - 0.10, 0.24, 0.0], 0.042, brass, brass);
  addBrace(root, [vx[1] + 0.10, 0.24, 0.0], [vx[2] - 0.10, 0.24, 0.0], 0.042, brass, brass);
  addBrace(root, [vx[0] + 0.10, -0.26, 0.0], [vx[1] - 0.10, -0.26, 0.0], 0.042, brass, brass);
  addBrace(root, [vx[1] + 0.10, -0.26, 0.0], [vx[2] - 0.10, -0.26, 0.0], 0.042, brass, brass);

  // --- 1st Valve Slide (upper-left pointing -X with thumb saddle) ---
  const v1SlideMat = mats.cloneHighlight(brass);
  valves[0].slideMats.push(v1SlideMat);
  addTube(
    root,
    [
      [vx[0] - 0.08, 0.06, 0.03],
      [-0.78, 0.06, 0.03],
    ],
    0.056,
    silver,
    12,
    16
  );
  addTube(
    root,
    [
      [vx[0] - 0.08, 0.30, 0.03],
      [-0.78, 0.30, 0.03],
    ],
    0.056,
    silver,
    12,
    16
  );
  addFerrule(root, [vx[0] - 0.12, 0.06, 0.03], [1, 0, 0], 0.072, 0.07, v1SlideMat);
  addFerrule(root, [vx[0] - 0.12, 0.30, 0.03], [1, 0, 0], 0.072, 0.07, v1SlideMat);
  addTube(
    root,
    [
      [-0.76, 0.06, 0.03],
      [-0.96, 0.06, 0.03],
      [-1.06, 0.18, 0.03],
      [-0.96, 0.30, 0.03],
      [-0.76, 0.30, 0.03],
    ],
    0.064,
    v1SlideMat,
    24,
    16
  );
  addFerrule(root, [-0.76, 0.06, 0.03], [1, 0, 0], 0.072, 0.065, v1SlideMat);
  addFerrule(root, [-0.76, 0.30, 0.03], [1, 0, 0], 0.072, 0.065, v1SlideMat);
  // First-valve thumb saddle U-bracket
  addTube(
    root,
    [
      [-0.86, 0.34, 0.03],
      [-0.86, 0.44, 0.03],
      [-0.78, 0.48, 0.03],
      [-0.70, 0.44, 0.03],
      [-0.70, 0.34, 0.03],
    ],
    0.018,
    brass,
    16,
    10
  );

  // --- 2nd Valve Slide (compact short side crook on +Z face of valve 2) ---
  const v2SlideMat = mats.cloneHighlight(brass);
  valves[1].slideMats.push(v2SlideMat);
  addFerrule(root, [vx[1], 0.04, 0.12], [0, 0, 1], 0.066, 0.06, v2SlideMat);
  addFerrule(root, [vx[1], 0.24, 0.12], [0, 0, 1], 0.066, 0.06, v2SlideMat);
  addTube(
    root,
    [
      [vx[1], 0.04, 0.10],
      [vx[1], 0.04, 0.27],
      [vx[1], 0.14, 0.36],
      [vx[1], 0.24, 0.27],
      [vx[1], 0.24, 0.10],
    ],
    0.056,
    v2SlideMat,
    24,
    16
  );
  // Pull nub on 2nd valve slide
  const nub2 = new THREE.Mesh(new THREE.SphereGeometry(0.030, 14, 12), brass);
  nub2.position.set(vx[1], 0.14, 0.42);
  root.add(nub2);
  addBrace(root, [vx[1], 0.14, 0.36], [vx[1], 0.14, 0.42], 0.018, brass, brass);

  // --- 3rd Valve Slide (ACTIVE sliding trigger crook along -X!) ---
  const v3SlideMat = mats.cloneHighlight(brass);
  valves[2].slideMats.push(v3SlideMat);

  // Fixed knuckle elbows connecting valve 3 casing to outer slide rails at z = +0.23
  addTube(
    root,
    [
      [vx[2] - 0.02, -0.45, 0.08],
      [vx[2] - 0.06, -0.45, 0.23],
      [-0.58, -0.45, 0.23],
    ],
    0.064,
    v3SlideMat,
    20,
    16
  );
  addTube(
    root,
    [
      [vx[2] - 0.02, -0.17, 0.08],
      [vx[2] - 0.06, -0.17, 0.23],
      [-0.58, -0.17, 0.23],
    ],
    0.064,
    v3SlideMat,
    20,
    16
  );
  // Fixed socket ferrules & brackets clamping 3rd slide guides to valves 1 & 2
  addFerrule(root, [-0.58, -0.45, 0.23], [1, 0, 0], 0.072, 0.075, v3SlideMat);
  addFerrule(root, [-0.58, -0.17, 0.23], [1, 0, 0], 0.072, 0.075, v3SlideMat);
  addBrace(root, [vx[1], -0.45, 0.08], [vx[1], -0.45, 0.23], 0.026, brass, silver);
  addBrace(root, [vx[0], -0.17, 0.08], [vx[0], -0.17, 0.23], 0.026, brass, silver);
  addBrace(root, [-0.36, -0.45, 0.23], [-0.36, -0.17, 0.23], 0.020, brass, brass);

  // Stop rod mount for realism
  addBrace(root, [0.16, -0.34, 0.04], [0.16, -0.34, 0.20], 0.015, silver, silver);

  // Animated movable 3rd valve slide assembly
  const thirdSlideGroup = new THREE.Group();
  thirdSlideGroup.name = "thirdSlideGroup";

  // Long polished silver inner rails deeply telescoped inside fixed brass sockets
  addTube(
    thirdSlideGroup,
    [
      [0.14, -0.45, 0.23],
      [-1.08, -0.45, 0.23],
    ],
    0.055,
    silver,
    22,
    16
  );
  addTube(
    thirdSlideGroup,
    [
      [0.14, -0.17, 0.23],
      [-1.08, -0.17, 0.23],
    ],
    0.055,
    silver,
    22,
    16
  );
  // Outer brass U-crook + ferrules + finger ring + water key
  addFerrule(thirdSlideGroup, [-1.06, -0.45, 0.23], [1, 0, 0], 0.073, 0.07, v3SlideMat);
  addFerrule(thirdSlideGroup, [-1.06, -0.17, 0.23], [1, 0, 0], 0.073, 0.07, v3SlideMat);
  addTube(
    thirdSlideGroup,
    [
      [-1.06, -0.45, 0.23],
      [-1.18, -0.45, 0.23],
      [-1.29, -0.31, 0.23],
      [-1.18, -0.17, 0.23],
      [-1.06, -0.17, 0.23],
    ],
    0.064,
    v3SlideMat,
    24,
    16
  );
  // Adjustable ring rail brace & ring beneath 3rd slide
  addBrace(thirdSlideGroup, [-0.94, -0.45, 0.23], [-0.94, -0.17, 0.23], 0.018, brass, silver);
  addFingerRing(thirdSlideGroup, [-0.84, -0.66, 0.23], [0, 0, 1], 0.115, 0.020, brass, [0.0, 0.20, 0.0]);
  addWaterKey(thirdSlideGroup, [-1.14, -0.52, 0.23], [1, 0, 0], brass, silver, mats.cork, 0.72);
  root.add(thirdSlideGroup);

  // --- Bell Branch & Rear Bow (offset cleanly at z = -0.26 beside valves) ---
  addTube(
    root,
    [
      [vx[0] - 0.08, -0.06, -0.02],
      [-0.78, -0.06, -0.16],
      [-1.26, -0.06, -0.26],
      [-1.62, -0.05, -0.26],
      [-1.84, 0.06, -0.26],
      [-1.90, 0.20, -0.26],
      [-1.84, 0.34, -0.26],
      [-1.62, 0.44, -0.26],
    ],
    (u) => THREE.MathUtils.lerp(0.072, 0.092, u),
    brass,
    46,
    20
  );
  addFerrule(root, [vx[0] - 0.12, -0.06, -0.04], [1, 0.0, 0.2], 0.084, 0.075, brass);

  // Straight upper bell stem running above/behind the valves from -1.62 to +1.28
  addTube(
    root,
    [
      [-1.62, 0.44, -0.26],
      [-0.60, 0.44, -0.26],
      [0.45, 0.44, -0.26],
      [1.28, 0.44, -0.26],
    ],
    (u) => THREE.MathUtils.lerp(0.092, 0.124, u),
    brass,
    42,
    22
  );
  addFerrule(root, [-1.62, 0.44, -0.26], [1, 0, 0], 0.104, 0.07, brass);

  // Exponential double-walled Brass Bell Flare facing +X
  const bellGeom = buildDoubleWalledBell(1.40, 0.124, 0.62, 3.0, 0.018, 0.022, 42, 56);
  const bellMesh = new THREE.Mesh(bellGeom, brass);
  bellMesh.rotation.z = -Math.PI * 0.5;
  bellMesh.position.set(1.28, 0.44, -0.26);
  bellMesh.castShadow = true;
  bellMesh.receiveShadow = true;
  root.add(bellMesh);

  // Pinky hook atop the upper bell pipe in front of the valve block
  addTube(
    root,
    [
      [0.52, 0.54, -0.26],
      [0.52, 0.62, -0.26],
      [0.60, 0.72, -0.26],
      [0.70, 0.72, -0.26],
      [0.74, 0.64, -0.26],
    ],
    0.020,
    brass,
    18,
    10
  );

  // Internal Bell Throat Resonance Glow
  const resonance = createBellResonance(0.32, 0.96, textures.glowRing);
  resonance.group.rotation.z = -Math.PI * 0.5;
  resonance.group.position.set(1.76, 0.44, -0.26);
  root.add(resonance.group);

  // --- Structural Braces / Struts (every tube solidly supported!) ---
  addBrace(root, [0.92, -0.34, 0.0], [0.92, 0.44, -0.26], 0.032, brass, silver);
  addBrace(root, [1.26, -0.34, 0.0], [1.26, 0.44, -0.26], 0.032, brass, silver);
  addBrace(root, [1.48, -0.34, 0.0], [1.48, 0.06, 0.0], 0.026, brass, silver);
  addBrace(root, [vx[2], 0.34, -0.08], [vx[2], 0.44, -0.26], 0.028, brass, brass);
  addBrace(root, [vx[0], 0.34, -0.08], [vx[0], 0.44, -0.26], 0.028, brass, brass);
  addBrace(root, [-1.18, -0.34, 0.0], [-1.18, 0.44, -0.26], 0.030, brass, silver);
  addBrace(root, [-1.42, -0.06, -0.26], [-1.42, 0.44, -0.26], 0.024, brass, silver);

  return {
    root,
    valves,
    thirdSlideGroup,
    thirdSlideAxis: new THREE.Vector3(-1, 0, 0),
    thirdSlideMaxUnits: 0.62,
    resonance,
    baseY: 0.0,
    plinthY: CAMERA_PRESETS.trompete_bb.plinthY,
    shadowScale: [4.8, 2.0],
  };
}

/**
 * INSTRUMENT 2: Bb Flugelhorn (warm rose-brass, compact deep conical wrap, wide bell)
 */
function buildFlugelhorn(mats, textures) {
  const root = new THREE.Group();
  root.name = "flugel_bb";
  const brass = mats.flugelBrass;
  const knurl = mats.flugelKnurl;
  const silver = mats.silver;

  // --- Mouthpiece & Short Direct Leadpipe entering Valve 1 side ---
  const mp = createMouthpiece(0.80, silver);
  // Rotate +Y (wide rim/cup) to face -X (player); narrow shank seats inside receiver
  mp.rotation.z = Math.PI * 0.5;
  mp.position.set(-1.58, 0.22, 0.0);
  root.add(mp);

  // Silver tuning shank receiver with knurled adjusting collar
  addFerrule(root, [-1.54, 0.22, 0.0], [1, 0, 0], 0.092, 0.22, silver, 24);
  addFerrule(root, [-1.36, 0.22, 0.0], [1, 0, 0], 0.104, 0.06, knurl, 24);
  addTube(
    root,
    [
      [-1.40, 0.22, 0.0],
      [-0.64, 0.22, 0.0],
    ],
    (u) => THREE.MathUtils.lerp(0.064, 0.080, u),
    brass,
    22,
    20
  );

  // --- 3-Valve Piston Cluster (stockier, slightly tighter flugelhorn layout) ---
  const vx = [-0.56, -0.22, 0.12];
  const valves = [];
  for (let i = 0; i < 3; i += 1) {
    const unit = createValveUnit({
      valveNum: i + 1,
      x: vx[i],
      yCenter: -0.02,
      z: 0.0,
      casingRadius: 0.114,
      casingHeight: 1.02,
      stemHeight: 0.22,
      strokeDist: 0.20,
      matBody: brass,
      matKnurl: knurl,
      mats,
    });
    root.add(unit.unitGroup);
    valves.push(unit);
  }

  // Welded inter-valve spacer bars
  addBrace(root, [vx[0] + 0.10, 0.22, 0.0], [vx[1] - 0.10, 0.22, 0.0], 0.044, brass, brass);
  addBrace(root, [vx[1] + 0.10, 0.22, 0.0], [vx[2] - 0.10, 0.22, 0.0], 0.044, brass, brass);
  addBrace(root, [vx[0] + 0.10, -0.26, 0.0], [vx[1] - 0.10, -0.26, 0.0], 0.044, brass, brass);
  addBrace(root, [vx[1] + 0.10, -0.26, 0.0], [vx[2] - 0.10, -0.26, 0.0], 0.044, brass, brass);

  // --- 1st Valve Slide (angled upper-left U-loop with saddle) ---
  const v1SlideMat = mats.cloneHighlight(brass);
  valves[0].slideMats.push(v1SlideMat);
  addFerrule(root, [vx[0] - 0.10, 0.34, 0.08], [1, 0, -0.3], 0.070, 0.06, v1SlideMat);
  addFerrule(root, [vx[0] - 0.10, -0.02, 0.08], [1, 0, -0.3], 0.070, 0.06, v1SlideMat);
  addTube(
    root,
    [
      [vx[0] - 0.08, 0.34, 0.08],
      [-0.88, 0.38, 0.11],
      [-1.02, 0.36, 0.12],
      [-1.08, 0.18, 0.12],
      [-1.00, 0.00, 0.12],
      [-0.88, -0.02, 0.11],
      [vx[0] - 0.08, -0.02, 0.08],
    ],
    0.058,
    v1SlideMat,
    28,
    16
  );

  // --- 2nd Valve Slide (compact front +Z loop) ---
  const v2SlideMat = mats.cloneHighlight(brass);
  valves[1].slideMats.push(v2SlideMat);
  addFerrule(root, [vx[1], 0.04, 0.12], [0, 0, 1], 0.068, 0.06, v2SlideMat);
  addFerrule(root, [vx[1], 0.24, 0.12], [0, 0, 1], 0.068, 0.06, v2SlideMat);
  addTube(
    root,
    [
      [vx[1], 0.04, 0.11],
      [vx[1], 0.04, 0.28],
      [vx[1], 0.14, 0.36],
      [vx[1], 0.24, 0.28],
      [vx[1], 0.24, 0.11],
    ],
    0.056,
    v2SlideMat,
    22,
    16
  );
  const nub2 = new THREE.Mesh(new THREE.SphereGeometry(0.030, 12, 10), brass);
  nub2.position.set(vx[1], 0.14, 0.42);
  root.add(nub2);
  addBrace(root, [vx[1], 0.14, 0.36], [vx[1], 0.14, 0.42], 0.018, brass, brass);

  // --- 3rd Valve Slide (ACTIVE trigger crook sliding smoothly along -X!) ---
  const v3SlideMat = mats.cloneHighlight(brass);
  valves[2].slideMats.push(v3SlideMat);

  addTube(
    root,
    [
      [vx[2] - 0.02, -0.44, 0.08],
      [vx[2] - 0.06, -0.44, 0.24],
      [-0.64, -0.44, 0.24],
    ],
    0.064,
    v3SlideMat,
    20,
    16
  );
  addTube(
    root,
    [
      [vx[2] - 0.02, -0.16, 0.08],
      [vx[2] - 0.06, -0.16, 0.24],
      [-0.64, -0.16, 0.24],
    ],
    0.064,
    v3SlideMat,
    20,
    16
  );
  addFerrule(root, [-0.64, -0.44, 0.24], [1, 0, 0], 0.072, 0.07, v3SlideMat);
  addFerrule(root, [-0.64, -0.16, 0.24], [1, 0, 0], 0.072, 0.07, v3SlideMat);
  addBrace(root, [vx[1], -0.44, 0.08], [vx[1], -0.44, 0.24], 0.026, brass, silver);
  addBrace(root, [vx[0], -0.16, 0.08], [vx[0], -0.16, 0.24], 0.026, brass, silver);

  const thirdSlideGroup = new THREE.Group();
  thirdSlideGroup.name = "thirdSlideGroup";
  addTube(
    thirdSlideGroup,
    [
      [0.04, -0.44, 0.24],
      [-1.06, -0.44, 0.24],
    ],
    0.055,
    silver,
    22,
    16
  );
  addTube(
    thirdSlideGroup,
    [
      [0.04, -0.16, 0.24],
      [-1.06, -0.16, 0.24],
    ],
    0.055,
    silver,
    22,
    16
  );
  addFerrule(thirdSlideGroup, [-1.06, -0.44, 0.24], [1, 0, 0], 0.073, 0.07, v3SlideMat);
  addFerrule(thirdSlideGroup, [-1.06, -0.16, 0.24], [1, 0, 0], 0.073, 0.07, v3SlideMat);
  addTube(
    thirdSlideGroup,
    [
      [-1.06, -0.44, 0.24],
      [-1.18, -0.44, 0.24],
      [-1.28, -0.30, 0.24],
      [-1.18, -0.16, 0.24],
      [-1.06, -0.16, 0.24],
    ],
    0.064,
    v3SlideMat,
    24,
    16
  );
  addFingerRing(thirdSlideGroup, [-0.88, -0.65, 0.24], [0, 0, 1], 0.118, 0.021, brass, [0.0, 0.20, 0.0]);
  addWaterKey(thirdSlideGroup, [-1.14, -0.51, 0.24], [1, 0, 0], brass, silver, mats.cork, 0.72);
  root.add(thirdSlideGroup);

  // --- Deep Lush Conical Wrap exiting Valve 3 -> Low Bow -> Rear Shepherd's Bow -> Bell ---
  addFerrule(root, [vx[2] + 0.12, -0.14, 0.0], [1, -0.35, -0.15], 0.092, 0.08, brass);
  addTube(
    root,
    [
      [vx[2] + 0.10, -0.14, 0.0],
      [0.62, -0.26, -0.05],
      [0.98, -0.50, -0.11],
      [1.06, -0.78, -0.16],
      [0.86, -0.96, -0.20],
      [0.34, -0.98, -0.24],
      [-0.48, -0.94, -0.26],
      [-1.08, -0.74, -0.28],
      [-1.34, -0.24, -0.28],
      [-1.24, 0.28, -0.28],
      [-0.86, 0.48, -0.28],
      [0.08, 0.48, -0.28],
      [0.54, 0.48, -0.28],
    ],
    (u) => THREE.MathUtils.lerp(0.082, 0.205, Math.pow(u, 1.15)),
    brass,
    88,
    26
  );

  // Water key on bottom crest of deep conical wrap
  addWaterKey(root, [0.96, -0.94, -0.19], [-1, 0.12, 0], brass, silver, mats.cork, 0.92);

  // Wide lush double-walled conical flugelhorn bell flare (~1.5x wider relative to length than trumpet)
  const bellGeom = buildDoubleWalledBell(1.48, 0.205, 0.78, 2.55, 0.020, 0.025, 44, 60);
  const bellMesh = new THREE.Mesh(bellGeom, brass);
  bellMesh.rotation.z = -Math.PI * 0.5;
  bellMesh.position.set(0.54, 0.48, -0.28);
  bellMesh.castShadow = true;
  bellMesh.receiveShadow = true;
  root.add(bellMesh);

  // Classic flugelhorn pinky ring atop bell branch
  addFingerRing(root, [0.18, 0.76, -0.28], [0, 0, 1], 0.088, 0.018, brass, [0, -0.14, 0]);

  // Internal Bell Throat Resonance Glow
  const resonance = createBellResonance(0.42, 1.05, textures.glowRing);
  resonance.group.rotation.z = -Math.PI * 0.5;
  resonance.group.position.set(1.06, 0.48, -0.28);
  root.add(resonance.group);

  // --- Structural Braces / Struts ---
  addBrace(root, [vx[2], 0.34, -0.06], [vx[2], 0.48, -0.28], 0.032, brass, silver);
  addBrace(root, [vx[0], 0.34, -0.06], [vx[0], 0.48, -0.28], 0.032, brass, silver);
  addBrace(root, [0.64, -0.28, -0.06], [0.64, 0.48, -0.28], 0.036, brass, silver);
  addBrace(root, [0.14, -0.52, 0.0], [0.14, -0.96, -0.24], 0.034, brass, silver);
  addBrace(root, [-0.56, -0.52, 0.0], [-0.56, -0.92, -0.26], 0.034, brass, silver);
  addBrace(root, [-1.18, 0.22, -0.04], [-1.18, 0.28, -0.28], 0.028, brass, silver);

  return {
    root,
    valves,
    thirdSlideGroup,
    thirdSlideAxis: new THREE.Vector3(-1, 0, 0),
    thirdSlideMaxUnits: 0.56,
    resonance,
    baseY: 0.08,
    plinthY: CAMERA_PRESETS.flugel_bb.plinthY,
    shadowScale: [4.2, 2.1],
  };
}

/**
 * INSTRUMENT 3: Bb Concert Tuba (4 upright piston valves, grand coiled upright bell)
 */
function buildTuba(mats, textures) {
  const root = new THREE.Group();
  root.name = "tuba_bb";
  const brass = mats.tubaBrass;
  const knurl = mats.tubaKnurl;
  const silver = mats.silver;

  // --- Grand Continuous Outer Coiled Bugle (from valve block exit -> top bow -> bottom bow -> bell stem) ---
  addTube(
    root,
    [
      [0.64, -0.22, 0.16],
      [1.04, -0.18, -0.02],
      [1.24, 0.16, -0.18],
      [1.26, 0.72, -0.22],
      [1.06, 1.24, -0.22],
      [0.68, 1.38, -0.22],
      [0.36, 1.18, -0.22],
      [0.34, 0.56, -0.24],
      [0.68, -0.18, -0.26],
      [0.98, -0.68, -0.26],
      [0.74, -1.16, -0.26],
      [0.14, -1.26, -0.26],
      [-0.44, -0.96, -0.26],
      [-0.50, -0.32, -0.26],
      [-0.48, 0.22, -0.26],
    ],
    (u) => THREE.MathUtils.lerp(0.115, 0.295, Math.pow(u, 1.08)),
    brass,
    120,
    30
  );

  // Protective outer bottom bow guard plate hugging the bottom concert crest
  addTube(
    root,
    [
      [0.98, -0.90, -0.26],
      [0.76, -1.30, -0.26],
      [0.14, -1.44, -0.26],
      [-0.48, -1.16, -0.26],
    ],
    0.105,
    mats.darkBrass,
    28,
    16
  );

  // Decorative main tuning ferrule collars on right ascending branch
  addFerrule(root, [1.24, 0.16, -0.18], [0.05, 1, -0.08], 0.175, 0.10, silver, 28);
  addFerrule(root, [1.26, 0.58, -0.22], [0.0, 1, 0.0], 0.188, 0.09, brass, 28);

  // Secondary inner compensating tuning loop beside the right branch (iconic concert tuba fullness)
  addTube(
    root,
    [
      [0.54, 0.18, -0.02],
      [0.96, 0.24, -0.04],
      [1.06, 0.62, -0.08],
      [0.86, 0.92, -0.12],
      [0.54, 0.86, -0.14],
      [0.44, 0.42, -0.16],
    ],
    0.092,
    brass,
    46,
    20
  );
  addFerrule(root, [0.96, 0.24, -0.04], [0.2, 1, 0], 0.106, 0.08, silver, 22);
  addFerrule(root, [0.44, 0.42, -0.16], [0, -1, 0], 0.106, 0.08, brass, 22);
  addWaterKey(root, [0.16, -1.52, -0.26], [1, 0, 0], brass, silver, mats.cork, 1.15);

  // --- Massive Upright Double-Walled Concert Bell Stack (+Y) ---
  const bellGeom = buildDoubleWalledBell(1.74, 0.295, 0.86, 2.75, 0.024, 0.032, 48, 64);
  const bellMesh = new THREE.Mesh(bellGeom, brass);
  bellMesh.position.set(-0.48, 0.22, -0.26);
  bellMesh.castShadow = true;
  bellMesh.receiveShadow = true;
  root.add(bellMesh);

  // Subtle decorative brass collar ring below bell flare
  addFerrule(root, [-0.48, 0.22, -0.26], [0, 1, 0], 0.312, 0.085, brass, 42);

  // Internal Bell Throat Resonance Glow
  const resonance = createBellResonance(0.48, 1.24, textures.glowRing);
  resonance.group.position.set(-0.48, 0.84, -0.26);
  root.add(resonance.group);

  // --- Front 4-Piston Concert Valve Cluster (valves 1, 2, 3, 4) ---
  const vx = [-0.26, 0.02, 0.30, 0.58];
  const valves = [];
  for (let i = 0; i < 4; i += 1) {
    const unit = createValveUnit({
      valveNum: i + 1,
      x: vx[i],
      yCenter: -0.16,
      z: 0.32,
      casingRadius: 0.094,
      casingHeight: 0.90,
      stemHeight: 0.22,
      strokeDist: 0.19,
      matBody: brass,
      matKnurl: knurl,
      mats,
    });
    root.add(unit.unitGroup);
    valves.push(unit);
  }

  // Welded inter-valve spacer bars
  for (let i = 0; i < 3; i += 1) {
    addBrace(root, [vx[i] + 0.08, 0.06, 0.32], [vx[i + 1] - 0.08, 0.06, 0.32], 0.036, brass, brass);
    addBrace(root, [vx[i] + 0.08, -0.36, 0.32], [vx[i + 1] - 0.08, -0.36, 0.32], 0.036, brass, brass);
  }

  // --- 4 Proportional Coiled Valve Slide Loops Mounted Behind the Valve Block ---
  // Valve 1 (+2 semitones): medium vertical loop
  const v1SlideMat = mats.cloneHighlight(brass);
  valves[0].slideMats.push(v1SlideMat);
  addTube(
    root,
    [
      [vx[0], 0.12, 0.24],
      [vx[0], 0.24, 0.08],
      [vx[0] - 0.06, 0.72, 0.08],
      [vx[0] + 0.02, 0.86, 0.08],
      [vx[0] + 0.08, 0.72, 0.08],
      [vx[0] + 0.04, -0.02, 0.08],
      [vx[0], -0.14, 0.24],
    ],
    0.056,
    v1SlideMat,
    36,
    16
  );
  addFerrule(root, [vx[0] - 0.04, 0.44, 0.08], [0, 1, 0], 0.068, 0.065, silver);
  addFerrule(root, [vx[0] + 0.06, 0.44, 0.08], [0, 1, 0], 0.068, 0.065, silver);

  // Valve 2 (+1 semitone): compact short side loop
  const v2SlideMat = mats.cloneHighlight(brass);
  valves[1].slideMats.push(v2SlideMat);
  addTube(
    root,
    [
      [vx[1], 0.08, 0.24],
      [vx[1], 0.18, 0.06],
      [vx[1] + 0.08, 0.36, 0.04],
      [vx[1] + 0.02, -0.04, 0.06],
      [vx[1], -0.18, 0.24],
    ],
    0.054,
    v2SlideMat,
    26,
    16
  );
  addFerrule(root, [vx[1] + 0.04, 0.20, 0.05], [0, 1, 0], 0.066, 0.06, silver);

  // Valve 3 (+3 semitones): ACTIVE animated pull slide extending upward behind valve 3!
  const v3SlideMat = mats.cloneHighlight(brass);
  valves[2].slideMats.push(v3SlideMat);
  // Fixed lower guide stubs
  addTube(
    root,
    [
      [vx[2] - 0.04, 0.06, 0.24],
      [vx[2] - 0.06, 0.16, 0.08],
      [vx[2] - 0.06, 0.44, 0.08],
    ],
    0.058,
    v3SlideMat,
    18,
    16
  );
  addTube(
    root,
    [
      [vx[2] + 0.04, -0.18, 0.24],
      [vx[2] + 0.08, -0.10, 0.08],
      [vx[2] + 0.08, 0.44, 0.08],
    ],
    0.058,
    v3SlideMat,
    18,
    16
  );
  addFerrule(root, [vx[2] - 0.06, 0.44, 0.08], [0, 1, 0], 0.070, 0.07, v3SlideMat);
  addFerrule(root, [vx[2] + 0.08, 0.44, 0.08], [0, 1, 0], 0.070, 0.07, v3SlideMat);

  const thirdSlideGroup = new THREE.Group();
  thirdSlideGroup.name = "thirdSlideGroup";
  addTube(
    thirdSlideGroup,
    [
      [vx[2] - 0.06, -0.06, 0.08],
      [vx[2] - 0.06, 0.88, 0.08],
    ],
    0.049,
    silver,
    20,
    16
  );
  addTube(
    thirdSlideGroup,
    [
      [vx[2] + 0.08, -0.06, 0.08],
      [vx[2] + 0.08, 0.88, 0.08],
    ],
    0.049,
    silver,
    20,
    16
  );
  addTube(
    thirdSlideGroup,
    [
      [vx[2] - 0.06, 0.86, 0.08],
      [vx[2] - 0.06, 1.00, 0.08],
      [vx[2] + 0.01, 1.08, 0.08],
      [vx[2] + 0.08, 1.00, 0.08],
      [vx[2] + 0.08, 0.86, 0.08],
    ],
    0.060,
    v3SlideMat,
    24,
    16
  );
  addFerrule(thirdSlideGroup, [vx[2] - 0.06, 0.86, 0.08], [0, 1, 0], 0.068, 0.065, v3SlideMat);
  addFerrule(thirdSlideGroup, [vx[2] + 0.08, 0.86, 0.08], [0, 1, 0], 0.068, 0.065, v3SlideMat);
  addFingerRing(thirdSlideGroup, [vx[2] + 0.01, 1.24, 0.08], [0, 0, 1], 0.088, 0.018, brass, [0, -0.14, 0]);
  root.add(thirdSlideGroup);

  // Valve 4 (+5 semitones): tallest rear compensating loop extending down below + up high
  const v4SlideMat = mats.cloneHighlight(brass);
  valves[3].slideMats.push(v4SlideMat);
  addTube(
    root,
    [
      [vx[3] - 0.04, 0.14, 0.24],
      [vx[3] - 0.04, 0.22, 0.02],
      [vx[3] - 0.06, 1.02, 0.02],
      [vx[3] + 0.04, 1.18, 0.02],
      [vx[3] + 0.14, 1.02, 0.02],
      [vx[3] + 0.12, -0.58, 0.02],
      [vx[3] + 0.02, -0.74, 0.02],
      [vx[3] - 0.06, -0.58, 0.02],
      [vx[3] - 0.02, -0.24, 0.24],
    ],
    0.058,
    v4SlideMat,
    56,
    16
  );
  addFerrule(root, [vx[3] - 0.05, 0.62, 0.02], [0, 1, 0], 0.070, 0.065, silver);
  addFerrule(root, [vx[3] + 0.13, 0.62, 0.02], [0, 1, 0], 0.070, 0.065, silver);

  // --- Curved Ergonomic Mouthpipe & Deep Funnel Tuba Mouthpiece ---
  addTube(
    root,
    [
      [vx[0] - 0.08, -0.22, 0.32],
      [-0.58, -0.20, 0.42],
      [-0.90, -0.02, 0.50],
      [-1.08, 0.26, 0.54],
      [-1.24, 0.38, 0.58],
    ],
    (u) => THREE.MathUtils.lerp(0.086, 0.066, u),
    brass,
    36,
    20
  );
  addFerrule(root, [-1.24, 0.38, 0.58], [-1, 0.52, 0.22], 0.088, 0.16, silver, 24);
  const mp = createMouthpiece(1.06, silver);
  const mpAxis = new THREE.Vector3(-1, 0.52, 0.22).normalize();
  // Orient +Y (wide rim/cup) outward toward the player; shank at y=0 seats inside receiver
  mp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mpAxis);
  mp.position.set(-1.20, 0.36, 0.56);
  root.add(mp);

  // Thumb ring mounted right side of valve block (ergonomic tuba support)
  addFingerRing(root, [vx[3] + 0.24, -0.08, 0.32], [0, 0, 1], 0.105, 0.018, brass, [-0.14, 0, 0]);

  // --- Structural Braces / Struts connecting coil, bell, valves, and mouthpipe ---
  addBrace(root, [-0.16, 0.88, -0.26], [0.34, 0.88, -0.22], 0.044, brass, silver);
  addBrace(root, [-0.12, 0.18, -0.26], [0.38, 0.18, -0.24], 0.042, brass, silver);
  addBrace(root, [0.46, 0.62, -0.22], [1.24, 0.62, -0.22], 0.042, brass, silver);
  addBrace(root, [0.16, -0.58, 0.32], [0.16, -0.92, -0.26], 0.038, brass, silver);
  addBrace(root, [vx[0], -0.44, 0.32], [-0.44, -0.60, -0.26], 0.036, brass, silver);
  addBrace(root, [vx[3], -0.44, 0.32], [0.92, -0.48, -0.26], 0.036, brass, silver);
  addBrace(root, [-0.74, 0.10, 0.46], [-0.50, 0.10, -0.02], 0.032, brass, silver);

  return {
    root,
    valves,
    thirdSlideGroup,
    thirdSlideAxis: new THREE.Vector3(0, 1, 0),
    thirdSlideMaxUnits: 0.36,
    resonance,
    baseY: -0.04,
    plinthY: CAMERA_PRESETS.tuba_bb.plinthY,
    shadowScale: [3.6, 2.5],
  };
}

function buildStudioPlinth(mats, textures) {
  const group = new THREE.Group();
  group.name = "studioPlinth";

  // Stepped matte dark obsidian pedestal body
  const profile = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(2.85, -0.22),
    new THREE.Vector2(3.04, -0.14),
    new THREE.Vector2(3.04, -0.06),
    new THREE.Vector2(2.94, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const bodyGeom = new THREE.LatheGeometry(profile, 72);
  bodyGeom.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeom, mats.plinthObsidian);
  body.receiveShadow = true;
  group.add(body);

  // Subtle machined radial face disc
  const topDisc = new THREE.Mesh(new THREE.CircleGeometry(2.90, 72), mats.plinthFace);
  topDisc.rotation.x = -Math.PI * 0.5;
  topDisc.position.y = 0.004;
  topDisc.receiveShadow = true;
  group.add(topDisc);

  // Hairline recessed satin-brass rings
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.93, 0.016, 12, 96), mats.plinthRimBrass);
  outerRing.rotation.x = Math.PI * 0.5;
  outerRing.position.y = 0.003;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.008, 10, 96), mats.plinthRimBrass);
  innerRing.rotation.x = Math.PI * 0.5;
  innerRing.position.y = 0.005;
  group.add(innerRing);

  // Floating subtle bottom glow halo ring under plinth skirt
  const lowerRim = new THREE.Mesh(new THREE.TorusGeometry(2.88, 0.010, 10, 96), mats.darkBrass);
  lowerRim.rotation.x = Math.PI * 0.5;
  lowerRim.position.y = -0.18;
  group.add(lowerRim);

  // Soft radial grounding shadow decal directly beneath active instrument
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.floorShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
  shadowPlane.rotation.x = -Math.PI * 0.5;
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  return { group, shadowPlane, shadowMat };
}

function disposeObjectTree(root) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => materials.add(m));
      } else {
        materials.add(obj.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export function createBrassStage3D(containerEl, initialInstrumentKey = "trompete_bb", options = {}) {
  if (!containerEl) {
    throw new Error("createBrassStage3D requires a valid DOM container element.");
  }

  const onValveToggle = typeof options.onValveToggle === "function" ? options.onValveToggle : null;
  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const scene = new THREE.Scene();

  const initialWidth = Math.max(1, containerEl.clientWidth || window.innerWidth || 1280);
  const initialHeight = Math.max(1, containerEl.clientHeight || window.innerHeight || 720);

  const camera = new THREE.PerspectiveCamera(34, initialWidth / initialHeight, 0.1, 60);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initialWidth, initialHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.setAttribute("aria-label", "Interactive 3D brass instrument stage");

  containerEl.appendChild(renderer.domElement);

  // Studio IBL reflections via offline RoomEnvironment + PMREM
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  if ("environmentIntensity" in scene) {
    scene.environmentIntensity = 0.94;
  }

  // Calibrated zero-purple studio lighting rig (warm key, cool daylight rim, soft bounce)
  const hemi = new THREE.HemisphereLight(0xf6f0e4, 0x1a1714, 0.44);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1d0, 2.55);
  keyLight.position.set(5.4, 6.8, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 22.0;
  keyLight.shadow.camera.left = -4.2;
  keyLight.shadow.camera.right = 4.2;
  keyLight.shadow.camera.top = 4.2;
  keyLight.shadow.camera.bottom = -4.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  // Crisp cool studio daylight rim (hue ~214 deg, strictly outside violet/purple band)
  const rimLight = new THREE.DirectionalLight(0xdce8f8, 1.55);
  rimLight.position.set(-6.0, 4.2, -5.0);
  scene.add(rimLight);

  // Subtle warm bottom bounce to carve underside brass curves
  const bounceLight = new THREE.DirectionalLight(0xe8d0a2, 0.62);
  bounceLight.position.set(0.0, -5.2, 2.6);
  scene.add(bounceLight);

  // Soft warm specular fill accent near the front-left valve face
  const fillLight = new THREE.PointLight(0xffebd0, 1.65, 12, 1.6);
  fillLight.position.set(-2.8, 2.2, 4.2);
  scene.add(fillLight);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 2.1;
  controls.maxDistance = 17.5;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.enablePan = false;

  const textures = buildStudioTextures();
  const mats = createMaterialSet(textures);
  const plinth = buildStudioPlinth(mats, textures);
  scene.add(plinth.group);

  // Build all 3 instruments once for instantaneous crisp switching
  const instruments = {
    trompete_bb: buildTrumpet(mats, textures),
    flugel_bb: buildFlugelhorn(mats, textures),
    tuba_bb: buildTuba(mats, textures),
  };

  Object.values(instruments).forEach((inst) => {
    inst.root.visible = false;
    scene.add(inst.root);
  });

  // --- Runtime State ---
  let currentKey = SUPPORTED_INSTRUMENTS.has(initialInstrumentKey) ? initialInstrumentKey : "trompete_bb";
  let currentPreset = "studio";
  let state = {
    activeValves: [],
    thirdSlideCm: 0,
    blowing: false,
    breath: 0.72,
    valveErrorCents: 0,
  };

  let slideCurrentUnits = 0;
  let plinthCurrentY = CAMERA_PRESETS[currentKey].plinthY;
  let cameraTransitionActive = false;
  const camGoalPos = new THREE.Vector3();
  const camGoalTarget = new THREE.Vector3();

  // Reusable colors for smooth resonance / highlight transitions
  const colorGold = new THREE.Color(0xe5a93b);
  const colorEmerald = new THREE.Color(0x38b57f);
  const colorVermilion = new THREE.Color(0xd94b3d);
  const colorActiveEmissive = new THREE.Color(0xc89b2b);
  const tempResColor = new THREE.Color();

  function applyCameraGoal(presetName, instant = false) {
    const table = CAMERA_PRESETS[currentKey] || CAMERA_PRESETS.trompete_bb;
    const p = table[presetName] || table.studio;
    camGoalPos.set(p.pos[0], p.pos[1], p.pos[2]);
    camGoalTarget.set(p.target[0], p.target[1], p.target[2]);

    if (instant || reducedMotion) {
      camera.position.copy(camGoalPos);
      controls.target.copy(camGoalTarget);
      controls.update();
      cameraTransitionActive = false;
    } else {
      cameraTransitionActive = true;
    }
  }

  function setInstrument(instrumentKey) {
    const nextKey = SUPPORTED_INSTRUMENTS.has(instrumentKey) ? instrumentKey : "trompete_bb";
    if (nextKey === currentKey && instruments[nextKey].root.visible) return;
    currentKey = nextKey;

    Object.entries(instruments).forEach(([key, inst]) => {
      inst.root.visible = key === currentKey;
    });

    const active = instruments[currentKey];
    plinth.shadowPlane.scale.set(active.shadowScale[0], active.shadowScale[1], 1);

    // Reset piston spring state gently on switch
    active.valves.forEach((v) => {
      v.strokeCurrent = 0;
      v.strokeVelocity = 0;
      v.movingGroup.position.y = 0;
    });
    slideCurrentUnits = 0;
    active.thirdSlideGroup.position.set(0, 0, 0);

    applyCameraGoal(currentPreset, reducedMotion);
  }

  function setCameraPreset(preset = "studio") {
    currentPreset = preset === "pistons" || preset === "bell" ? preset : "studio";
    applyCameraGoal(currentPreset, reducedMotion);
  }

  function update(nextState = {}) {
    if (!nextState || typeof nextState !== "object") return;
    if (Array.isArray(nextState.activeValves)) {
      state.activeValves = nextState.activeValves.slice();
    }
    if (typeof nextState.thirdSlideCm === "number" && Number.isFinite(nextState.thirdSlideCm)) {
      state.thirdSlideCm = THREE.MathUtils.clamp(nextState.thirdSlideCm, 0, 3.5);
    }
    if (typeof nextState.blowing === "boolean") {
      state.blowing = nextState.blowing;
    }
    if (typeof nextState.breath === "number" && Number.isFinite(nextState.breath)) {
      state.breath = THREE.MathUtils.clamp(nextState.breath, 0, 1);
    }
    if (typeof nextState.valveErrorCents === "number" && Number.isFinite(nextState.valveErrorCents)) {
      state.valveErrorCents = nextState.valveErrorCents;
    }
  }

  // Cancel scripted camera lerp when user manually orbits
  const handleControlsStart = () => {
    cameraTransitionActive = false;
  };
  controls.addEventListener("start", handleControlsStart);

  // --- Raycaster Click-to-Toggle Valves (drag-safe!) ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerIsDown = false;

  function pickValve(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const active = instruments[currentKey];
    const valveGroups = active.valves.map((v) => v.unitGroup);
    const hits = raycaster.intersectObjects(valveGroups, true);
    if (hits.length > 0) {
      const hitValve = hits[0].object.userData.valve;
      if (Number.isInteger(hitValve) && hitValve >= 1) {
        return hitValve;
      }
    }
    return null;
  }

  const onPointerDown = (e) => {
    pointerIsDown = true;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
  };

  const onPointerUp = (e) => {
    if (!pointerIsDown) return;
    pointerIsDown = false;
    const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (dist <= 6) {
      const valveNum = pickValve(e.clientX, e.clientY);
      if (valveNum !== null && onValveToggle) {
        onValveToggle(valveNum);
      }
    }
  };

  const onPointerMove = (e) => {
    if (pointerIsDown) {
      renderer.domElement.style.cursor = "grabbing";
      return;
    }
    const valveNum = pickValve(e.clientX, e.clientY);
    renderer.domElement.style.cursor = valveNum !== null ? "pointer" : "grab";
  };

  renderer.domElement.style.cursor = "grab";
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("pointermove", onPointerMove);

  function resize() {
    const w = Math.max(1, containerEl.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, containerEl.clientHeight || window.innerHeight || 720);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(containerEl);
  } else {
    window.addEventListener("resize", resize);
  }

  // Initial activation & instant framing
  instruments[currentKey].root.visible = true;
  plinth.shadowPlane.scale.set(instruments[currentKey].shadowScale[0], instruments[currentKey].shadowScale[1], 1);
  plinth.group.position.y = plinthCurrentY;
  applyCameraGoal("studio", true);

  // --- Animation Loop ---
  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  let disposed = false;

  const springStiffness = 285;
  const springDamping = 24;

  function animate(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;
    elapsed += dt;

    const active = instruments[currentKey];

    // Subtle idle float & grounding shadow breath
    const breathFactor = state.blowing ? Math.max(0.18, state.breath) : 0;
    const idleFloat = reducedMotion ? 0 : Math.sin(elapsed * 1.15) * 0.022;
    const blowPulse = state.blowing && !reducedMotion ? Math.sin(elapsed * 26.0) * 0.006 * breathFactor : 0;
    active.root.position.y = active.baseY + idleFloat + blowPulse;

    // Smoothly shift pedestal plane to match instrument vertical scale
    plinthCurrentY = THREE.MathUtils.lerp(plinthCurrentY, active.plinthY, Math.min(1, dt * 6));
    plinth.group.position.y = plinthCurrentY;
    plinth.shadowMat.opacity = 0.72 - idleFloat * 1.6;

    // Smooth camera preset interpolation
    if (cameraTransitionActive) {
      const alpha = 1 - Math.exp(-dt * 5.2);
      camera.position.lerp(camGoalPos, alpha);
      controls.target.lerp(camGoalTarget, alpha);
      if (camera.position.distanceTo(camGoalPos) < 0.015 && controls.target.distanceTo(camGoalTarget) < 0.015) {
        camera.position.copy(camGoalPos);
        controls.target.copy(camGoalTarget);
        cameraTransitionActive = false;
      }
    }
    controls.update();

    // Spring-driven piston valves & active brass emissive highlight
    const activeSet = new Set(state.activeValves);
    active.valves.forEach((v) => {
      const pressed = activeSet.has(v.valveNum);
      const targetStroke = pressed ? v.strokeDist : 0;
      const force = (targetStroke - v.strokeCurrent) * springStiffness;
      v.strokeVelocity += force * dt;
      v.strokeVelocity *= Math.exp(-springDamping * dt);
      v.strokeCurrent = THREE.MathUtils.clamp(v.strokeCurrent + v.strokeVelocity * dt, -0.02, v.strokeDist + 0.03);

      v.movingGroup.position.y = -v.strokeCurrent;

      const targetEmissive = pressed ? (state.blowing ? 0.36 + 0.19 * breathFactor : 0.24) : 0;
      const eAlpha = Math.min(1, dt * 10);
      v.highlightMat.emissive.copy(colorActiveEmissive);
      v.highlightMat.emissiveIntensity = THREE.MathUtils.lerp(v.highlightMat.emissiveIntensity, targetEmissive, eAlpha);
      for (let i = 0; i < v.slideMats.length; i += 1) {
        const sm = v.slideMats[i];
        sm.emissive.copy(colorActiveEmissive);
        sm.emissiveIntensity = THREE.MathUtils.lerp(sm.emissiveIntensity, targetEmissive, eAlpha);
      }
    });

    // Sliding 3rd valve trigger crook driven smoothly by thirdSlideCm (0..3.5 cm)
    const targetSlide = (state.thirdSlideCm / 3.5) * active.thirdSlideMaxUnits;
    const sAlpha = reducedMotion ? 1 : 1 - Math.exp(-dt * 12);
    slideCurrentUnits = THREE.MathUtils.lerp(slideCurrentUnits, targetSlide, sAlpha);
    active.thirdSlideGroup.position.copy(active.thirdSlideAxis).multiplyScalar(slideCurrentUnits);

    // Internal bell throat resonance glow (amber/emerald pure -> vermilion when |err| > 15c)
    const absErr = Math.abs(state.valveErrorCents);
    if (absErr > 15) {
      tempResColor.copy(colorVermilion);
    } else if (absErr <= 6) {
      tempResColor.copy(colorEmerald).lerp(colorGold, 0.35);
    } else {
      const mix = THREE.MathUtils.clamp((absErr - 6) / 9, 0, 1);
      tempResColor.copy(colorGold).lerp(colorVermilion, mix * 0.45);
    }

    const shimmer = reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(elapsed * 14.0);
    const targetConeOp = state.blowing ? (0.18 + 0.28 * breathFactor) * shimmer : 0;
    const targetDiscOp = state.blowing ? (0.28 + 0.44 * breathFactor) * shimmer : 0;
    const gAlpha = Math.min(1, dt * 8);

    active.resonance.coneMat.color.lerp(tempResColor, gAlpha);
    active.resonance.discMat.color.lerp(tempResColor, gAlpha);
    active.resonance.coneMat.opacity = THREE.MathUtils.lerp(active.resonance.coneMat.opacity, targetConeOp, gAlpha);
    active.resonance.discMat.opacity = THREE.MathUtils.lerp(active.resonance.discMat.opacity, targetDiscOp, gAlpha);

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  function destroy() {
    disposed = true;
    cancelAnimationFrame(rafId);

    controls.removeEventListener("start", handleControlsStart);
    controls.dispose();

    renderer.domElement.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    renderer.domElement.removeEventListener("pointermove", onPointerMove);

    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    } else {
      window.removeEventListener("resize", resize);
    }

    disposeObjectTree(scene);

    Object.values(textures).forEach((tex) => {
      if (tex && typeof tex.dispose === "function") tex.dispose();
    });

    envTarget.dispose();
    roomEnv.dispose();
    pmrem.dispose();
    renderer.dispose();

    if (renderer.domElement.parentNode === containerEl) {
      containerEl.removeChild(renderer.domElement);
    }
  }

  return {
    setInstrument,
    update,
    setCameraPreset,
    resize,
    destroy,
  };
}
