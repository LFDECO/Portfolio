// Multi-Scale Single-Draw-Call WebGL2 Glass Shatter & Reverse Reassembly Engine
// Crystalline mosaic fracture transitions with spiderweb shockwave propagation,
// 3-tap chromatic refraction, dual-light specular bevels, theme/hue-aware live
// DOM/canvas snapshot compositing, interruptible mid-flight reversal, and
// reduced-motion fallback.

import * as THREE from "../vendor/three/three.module.min.js";

const GRID_COLS = 38;
const GRID_ROWS = 24;

const SHATTER_DURATION_MS = 960;
const RESTORE_DURATION_MS = 900;
const MIN_REVERSAL_DURATION_MS = 240;
const REDUCED_FADE_MS = 180;

const WHEEL_THRESHOLD = 44;
const WHEEL_PAUSE_RESET_MS = 160;
const SAME_DIR_LOCK_MS = 430;
const SCROLL_EPSILON = 4;

const SWIPE_DISTANCE_PX = 52;
const SWIPE_VELOCITY_PX_MS = 0.42;
const SWIPE_MIN_FLICK_PX = 24;
const SWIPE_MAX_DURATION_MS = 700;

const DEFAULT_IMPACT = Object.freeze({ x: 0.5, y: 0.46 });
const CAMERA_FOV_DEG = 38;
const CAMERA_HALF_FOV_TAN = Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);

const SURFACE_BOX_SELECTOR = [
  ".about-highlights",
  ".project",
  ".record-block",
  ".spectral",
  ".rag-result-item",
  ".stage-frame",
  ".scan-frame",
  ".project-stage-frame",
  ".segmented",
  ".segmented-pill",
  ".btn",
  ".bands li",
  ".squash-switch",
  ".hold-btn",
  ".btn-progress",
].join(", ");

const AURA_PALETTES = Object.freeze({
  thz: [
    { x: 0.22, y: 0.24, r: 0.62, c: "rgba(255, 98, 36, 0.34)" },
    { x: 0.78, y: 0.28, r: 0.58, c: "rgba(255, 180, 58, 0.28)" },
    { x: 0.52, y: 0.80, r: 0.62, c: "rgba(34, 211, 238, 0.25)" },
  ],
  thermal: [
    { x: 0.24, y: 0.28, r: 0.60, c: "rgba(249, 115, 22, 0.32)" },
    { x: 0.76, y: 0.22, r: 0.56, c: "rgba(251, 191, 36, 0.25)" },
    { x: 0.55, y: 0.82, r: 0.60, c: "rgba(99, 102, 241, 0.22)" },
  ],
  spectral: [
    { x: 0.20, y: 0.30, r: 0.60, c: "rgba(16, 185, 129, 0.28)" },
    { x: 0.78, y: 0.26, r: 0.58, c: "rgba(14, 165, 233, 0.28)" },
    { x: 0.52, y: 0.80, r: 0.58, c: "rgba(249, 115, 22, 0.26)" },
  ],
  rag: [
    { x: 0.22, y: 0.28, r: 0.60, c: "rgba(37, 99, 235, 0.27)" },
    { x: 0.76, y: 0.26, r: 0.56, c: "rgba(6, 182, 212, 0.25)" },
    { x: 0.50, y: 0.82, r: 0.58, c: "rgba(234, 88, 12, 0.24)" },
  ],
  trident: [
    { x: 0.22, y: 0.26, r: 0.60, c: "rgba(244, 63, 94, 0.27)" },
    { x: 0.76, y: 0.28, r: 0.56, c: "rgba(245, 158, 11, 0.26)" },
    { x: 0.50, y: 0.82, r: 0.60, c: "rgba(139, 92, 246, 0.20)" },
  ],
  market: [
    { x: 0.22, y: 0.26, r: 0.60, c: "rgba(16, 185, 129, 0.27)" },
    { x: 0.76, y: 0.28, r: 0.58, c: "rgba(59, 130, 246, 0.26)" },
    { x: 0.52, y: 0.82, r: 0.56, c: "rgba(245, 158, 11, 0.20)" },
  ],
});

const CHAMBER_GRADIENTS = Object.freeze({
  thz: ["#10182b", "#090d18"],
  thermal: ["#141326", "#090d18"],
  spectral: ["#0d1924", "#080e16"],
  rag: ["#0d1528", "#090e1a"],
  trident: ["#161022", "#0b0e18"],
  market: ["#0c1a1e", "#091019"],
  default: ["#0d1322", "#090d18"],
});

// Exact mirror of styles-shatter.css [data-plate-hue] palettes for zero-shift frame 0 capture
const PLATE_HUE_PALETTES = Object.freeze({
  light: {
    thz: {
      top: "#fbf1e8", mid: "#f3f0ec", bot: "#e7f0f8",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(255, 106, 48, 0.19)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(34, 211, 238, 0.16)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(251, 178, 68, 0.14)" },
      ],
    },
    "amber-sky": {
      top: "#faf1e9", mid: "#f1f1f0", bot: "#e9eef8",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(244, 118, 68, 0.16)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(99, 102, 241, 0.13)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(56, 189, 248, 0.14)" },
      ],
    },
    thermal: {
      top: "#fbf0e6", mid: "#f3efe9", bot: "#ebeef8",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(249, 115, 22, 0.19)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(99, 102, 241, 0.15)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(251, 191, 36, 0.15)" },
      ],
    },
    spectral: {
      top: "#ebf7f2", mid: "#eef3f6", bot: "#f7efe9",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(16, 185, 129, 0.17)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(249, 115, 22, 0.14)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(14, 165, 233, 0.17)" },
      ],
    },
    rag: {
      top: "#eaf1fb", mid: "#eef2f7", bot: "#f7efe9",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(37, 99, 235, 0.17)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(234, 88, 12, 0.14)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(6, 182, 212, 0.16)" },
      ],
    },
    trident: {
      top: "#fbecef", mid: "#f4eff3", bot: "#eeeef9",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(244, 63, 94, 0.16)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(139, 92, 246, 0.15)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(245, 158, 11, 0.14)" },
      ],
    },
    market: {
      top: "#eaf7f3", mid: "#edf2f8", bot: "#f6f1e8",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(16, 185, 129, 0.17)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(245, 158, 11, 0.13)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(59, 130, 246, 0.16)" },
      ],
    },
    aurora: {
      top: "#f9f0e8", mid: "#eff2f6", bot: "#eaeff8",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(234, 102, 48, 0.16)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(99, 102, 241, 0.14)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(20, 184, 166, 0.14)" },
      ],
    },
  },
  dark: {
    thz: {
      top: "#141222", mid: "#0a101e", bot: "#08131f",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(255, 98, 36, 0.25)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(34, 211, 238, 0.20)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(251, 176, 58, 0.16)" },
      ],
    },
    "amber-sky": {
      top: "#131222", mid: "#0a0f1d", bot: "#0a1324",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(235, 106, 56, 0.21)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(99, 102, 241, 0.18)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(56, 189, 248, 0.18)" },
      ],
    },
    thermal: {
      top: "#161222", mid: "#0b0f1d", bot: "#0c1024",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(249, 115, 22, 0.25)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(99, 102, 241, 0.22)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(251, 191, 36, 0.16)" },
      ],
    },
    spectral: {
      top: "#091a20", mid: "#09111e", bot: "#13111f",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(16, 185, 129, 0.23)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(249, 115, 22, 0.18)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(14, 165, 233, 0.23)" },
      ],
    },
    rag: {
      top: "#0b162c", mid: "#09101f", bot: "#13111e",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(37, 99, 235, 0.26)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(234, 88, 12, 0.18)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(6, 182, 212, 0.21)" },
      ],
    },
    trident: {
      top: "#191024", mid: "#0c0f1e", bot: "#111026",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(244, 63, 94, 0.24)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(139, 92, 246, 0.22)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(245, 158, 11, 0.17)" },
      ],
    },
    market: {
      top: "#091a20", mid: "#091222", bot: "#12121e",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(16, 185, 129, 0.24)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(245, 158, 11, 0.16)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(59, 130, 246, 0.22)" },
      ],
    },
    aurora: {
      top: "#141224", mid: "#0a1120", bot: "#091522",
      blobs: [
        { x: 0.84, y: 0.14, r: 0.68, c: "rgba(235, 106, 56, 0.22)" },
        { x: 0.14, y: 0.86, r: 0.62, c: "rgba(99, 102, 241, 0.20)" },
        { x: 0.52, y: 0.44, r: 0.54, c: "rgba(20, 184, 166, 0.19)" },
      ],
    },
  },
});

function scaleRgbaAlpha(rgbaStr, multiplier) {
  return rgbaStr.replace(/([\d.]+)\)$/, (_, a) => `${(Number(a) * multiplier).toFixed(3)})`);
}

function zeroRgbaAlpha(rgbaStr) {
  return rgbaStr.replace(/([\d.]+)\)$/, "0)");
}

const STAGGER_OFFSETS_MS = Object.freeze([48, 90, 126, 156, 182, 204, 222, 236]);

const LEAD_MASK_SELECTOR =
  ".hero-name .pull-up-line, .section-head h2 .pull-up-line, .contact h2 .pull-up-line";
const LEAD_META_SELECTOR = ".hero-eyebrow, .section-note, .section-tools";
const SUPPORT_POP_SELECTOR = [
  ".lede",
  ".actions .btn",
  ".about-lead",
  ".about-narrative > p",
  ".about-highlights",
  ".focus-row",
  ".activity-item",
  ".entry-side",
  ".entry-head",
  ".entry-body > p",
  ".figures > div",
  ".points > li",
  ".project-head",
  ".sheet-plate-project > p",
  ".record-block",
  ".skills > div",
  ".contact-line",
  ".contact-folio > .note",
  ".colophon-row",
].join(", ");

const reduceMotionQuery =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

const prefersReducedMotion = () => Boolean(reduceMotionQuery && reduceMotionQuery.matches);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const pad2 = n => String(n).padStart(2, "0");

// Exact CSS cubic-bezier solver for JS rAF parity
function createCubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = t => ((ax * t + bx) * t + cx) * t;
  const sampleY = t => ((ay * t + by) * t + cy) * t;
  const sampleDX = t => (3 * ax * t + 2 * bx) * t + cx;

  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-5) break;
      const dx = sampleDX(t);
      if (Math.abs(dx) < 1e-5) break;
      t = clamp(t - err / dx, 0, 1);
    }
    return clamp(sampleY(t), 0, 1);
  };
}

const easeShatter = createCubicBezier(0.18, 1, 0.26, 1);
const easeRestore = createCubicBezier(0.22, 1, 0.36, 1);

// Deterministic PRNG for airtight shard jitter
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function traceRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function parseColorAlpha(cssColor) {
  if (!cssColor || cssColor === "transparent") return 0;
  const rgbaMatch = cssColor.match(/rgba?\([^,]+,[^,]+,[^,]+(?:,\s*([\d.]+))?\)/i);
  if (rgbaMatch) {
    return rgbaMatch[1] === undefined ? 1 : Number.parseFloat(rgbaMatch[1]);
  }
  return 1;
}

function buildShatterGeometry() {
  const rng = mulberry32(0x5b1407a3);
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const vxCount = cols + 1;
  const vyCount = rows + 1;

  // Multi-frequency domain warp + deterministic jitter (outer border strictly clamped to [0, 1])
  const gridX = new Float32Array(vxCount * vyCount);
  const gridY = new Float32Array(vxCount * vyCount);

  for (let gy = 0; gy < vyCount; gy++) {
    for (let gx = 0; gx < vxCount; gx++) {
      const idx = gy * vxCount + gx;
      let u = gx / cols;
      let v = gy / rows;

      if (gx > 0 && gx < cols) {
        const warpU =
          Math.sin(v * Math.PI * 3.0 + u * 2.1) * 0.14 +
          Math.cos(v * Math.PI * 5.0 - u * 4.2) * 0.06;
        const jU = (rng() * 2 - 1) * 0.24;
        const offsetU = clamp(warpU + jU, -0.34, 0.34);
        u = clamp(u + offsetU / cols, 0, 1);
      }
      if (gy > 0 && gy < rows) {
        const warpV =
          Math.cos(u * Math.PI * 3.0 - v * 2.4) * 0.14 +
          Math.sin(u * Math.PI * 5.0 + v * 4.0) * 0.06;
        const jV = (rng() * 2 - 1) * 0.24;
        const offsetV = clamp(warpV + jV, -0.34, 0.34);
        v = clamp(v + offsetV / rows, 0, 1);
      }

      gridX[idx] = u;
      gridY[idx] = v;
    }
  }

  const posList = [];
  const uvList = [];
  const baryList = [];
  const centroidList = [];
  const randList = [];
  const metaList = [];

  function pushTriangleCoords(x0, y0, x1, y1, x2, y2, shardScale) {
    const cx = (x0 + x1 + x2) / 3;
    const cy = (y0 + y1 + y2) / 3;

    const speed = 0.56 + rng() * 0.94;
    const spinAngle = (rng() * 2 - 1) * 1.0;
    const axisTilt = rng() * Math.PI * 2;
    const phase = rng();
    const swirlSign = rng() > 0.5 ? 1.0 : -1.0;
    const rayPhase = rng();

    const triX = [x0, x1, x2];
    const triY = [y0, y1, y2];
    const triBary = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];

    for (let k = 0; k < 3; k++) {
      posList.push(triX[k], triY[k], 0);
      uvList.push(triX[k], triY[k]);
      baryList.push(triBary[k][0], triBary[k][1], triBary[k][2]);
      centroidList.push(cx, cy);
      randList.push(speed, spinAngle, axisTilt, phase);
      metaList.push(shardScale, swirlSign, rayPhase);
    }
  }

  // Multi-scale crystal mosaic: zero T-junctions by matching outer quad edges identically
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const a = gy * vxCount + gx;
      const b = a + 1;
      const c = a + vxCount + 1;
      const d = a + vxCount;

      const ax = gridX[a], ay = gridY[a];
      const bx = gridX[b], by = gridY[b];
      const cx = gridX[c], cy = gridY[c];
      const dx = gridX[d], dy = gridY[d];

      const qcx = (ax + bx + cx + dx) * 0.25;
      const qcy = (ay + by + cy + dy) * 0.25;
      const distCenter = Math.hypot((qcx - 0.5) * 1.55, qcy - 0.48);
      // Higher density of acute crystal splinters near the central impact zone (~46% overall)
      const fineProb = clamp(0.62 - distCenter * 0.28, 0.30, 0.64);

      if (rng() < fineProb) {
        // 4 acute splinters radiating from an interior convex-combination vertex
        let wA = 0.16 + rng() * 0.18;
        let wB = 0.16 + rng() * 0.18;
        let wC = 0.16 + rng() * 0.18;
        let wD = 0.16 + rng() * 0.18;
        const wSum = wA + wB + wC + wD;
        wA /= wSum;
        wB /= wSum;
        wC /= wSum;
        wD /= wSum;

        const px = wA * ax + wB * bx + wC * cx + wD * dx;
        const py = wA * ay + wB * by + wC * cy + wD * dy;

        pushTriangleCoords(ax, ay, bx, by, px, py, 0.0);
        pushTriangleCoords(bx, by, cx, cy, px, py, 0.0);
        pushTriangleCoords(cx, cy, dx, dy, px, py, 0.0);
        pushTriangleCoords(dx, dy, ax, ay, px, py, 0.0);
      } else if (rng() > 0.5) {
        // 2 broader hero polygonal facets
        pushTriangleCoords(ax, ay, bx, by, cx, cy, 1.0);
        pushTriangleCoords(ax, ay, cx, cy, dx, dy, 1.0);
      } else {
        pushTriangleCoords(ax, ay, bx, by, dx, dy, 1.0);
        pushTriangleCoords(bx, by, cx, cy, dx, dy, 1.0);
      }
    }
  }

  const shardCount = Math.floor(posList.length / 9);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(posList), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvList), 2));
  geometry.setAttribute("aBary", new THREE.BufferAttribute(new Float32Array(baryList), 3));
  geometry.setAttribute("aCentroid", new THREE.BufferAttribute(new Float32Array(centroidList), 2));
  geometry.setAttribute("aRand", new THREE.BufferAttribute(new Float32Array(randList), 4));
  geometry.setAttribute("aShardMeta", new THREE.BufferAttribute(new Float32Array(metaList), 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 10);
  geometry.userData.shardCount = shardCount;

  return geometry;
}

const VERTEX_SHADER = /* glsl */ `
  in vec3 aBary;
  in vec2 aCentroid;
  in vec4 aRand;
  in vec3 aShardMeta;

  uniform float uProgress;
  uniform vec2 uImpact;
  uniform float uAspect;

  out vec2 vUv;
  out vec3 vBary;
  out float vLocalT;
  out vec3 vNormal;
  out float vCrack;
  out float vShock;
  out float vShardScale;

  vec3 rotateRodrigues(vec3 v, vec3 k, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  }

  void main() {
    vUv = uv;
    vBary = aBary;
    vShardScale = aShardMeta.x;

    // Exact flat airtight quad at uProgress <= 0.0001
    if (uProgress <= 0.0001) {
      vLocalT = 0.0;
      vNormal = vec3(0.0, 0.0, 1.0);
      vCrack = 0.0;
      vShock = 0.0;
      vec3 flatPos = vec3((position.x - 0.5) * uAspect, position.y - 0.5, 0.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(flatPos, 1.0);
      return;
    }

    vec2 aspectScale = vec2(uAspect, 1.0);
    vec2 radialVec = (aCentroid - uImpact) * aspectScale;
    float d = length(radialVec);
    float theta = atan(radialVec.y, radialVec.x);

    // Anisotropic 7-ray + 13-ray spiderweb fracture veins propagating outward
    float rayPattern =
      0.5 + 0.30 * sin(theta * 7.0 + aShardMeta.z * 0.45) +
      0.20 * cos(theta * 13.0 - d * 2.6);
    float baseDelay = pow(d / 1.52, 0.76) * 0.24;
    float veinBias = (1.0 - clamp(rayPattern, 0.0, 1.0)) * 0.065;
    float delay = clamp(baseDelay + veinBias + aRand.w * 0.032, 0.0, 0.33);

    // Expanding crack shockwave ring ahead of shard detachment
    float waveFront = uProgress * 1.48;
    float distFromWave = abs(d - waveFront);
    float shockBand = (1.0 - smoothstep(0.0, 0.19, distFromWave)) *
                      smoothstep(0.0, 0.03, uProgress) *
                      (1.0 - smoothstep(0.44, 0.72, uProgress));
    vShock = shockBand;

    float t = clamp((uProgress - delay) / (1.0 - delay), 0.0, 1.0);
    vLocalT = t;
    vCrack = smoothstep(0.0, 0.06, uProgress) * (0.45 + 0.55 * smoothstep(0.0, 0.18, t));

    vec2 centerWorld = (aCentroid - 0.5) * aspectScale;
    if (t <= 0.0) {
      vNormal = vec3(0.0, 0.0, 1.0);
      // Subtle tempered-glass acoustic flex ripple just ahead of detachment
      float flexZ = 0.022 * shockBand;
      vec3 flexPos = vec3((position.x - 0.5) * uAspect, position.y - 0.5, flexZ);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(flexPos, 1.0);
      return;
    }

    // Fine splinters scatter faster and spin crisply; broad hero facets peel back stately
    float isBroad = step(0.45, aShardMeta.x);
    float shrink = 1.0 - 0.22 * smoothstep(0.76, 1.0, t);
    vec3 pLocal = vec3((position.xy - aCentroid) * aspectScale * shrink, 0.0);

    vec2 dir = d > 0.001
      ? radialVec / d
      : vec2(cos(aRand.z), sin(aRand.z));
    vec2 tangent = vec2(-dir.y, dir.x) * aShardMeta.y;

    vec3 axis = normalize(vec3(
      -dir.y * cos(aRand.z) + 0.42 * sin(aRand.z * 2.0),
       dir.x * cos(aRand.z) + 0.42 * cos(aRand.z * 2.0),
       0.62 * sin(aRand.w * 6.2831853)
    ));

    float spinMag = mix(3.2 + 2.6 * aRand.x, 1.6 + 1.4 * aRand.x, isBroad);
    float angle = aRand.y * spinMag * (0.36 * t + 0.64 * t * t);
    vec3 rotPos = rotateRodrigues(pLocal, axis, angle);
    vNormal = normalize(rotateRodrigues(vec3(0.0, 0.0, 1.0), axis, angle));

    // Radial impulse + aerodynamic swirl + buoyant arc + smooth gravity + depth cascade
    float impulse = mix((0.46 + 0.66 * aRand.x) * 0.72, (0.28 + 0.46 * aRand.x) * 0.56, isBroad);
    float swirlAmp = mix(0.24, 0.12, isBroad) * (0.4 + 0.6 * aRand.w);
    float upwardKick = mix(0.32 + 0.34 * aRand.w, 0.18 + 0.22 * aRand.w, isBroad);

    float zFrontBias = 0.44 * (1.0 - smoothstep(0.0, 1.05, d));
    float zSpread = mix((aRand.x - 0.42) * 1.12, (aRand.x - 0.56) * 0.78, isBroad);
    float zScatter = clamp((zSpread + zFrontBias) * t, -1.32, 0.96);

    vec3 displacement = vec3(
      dir.x * impulse * t * 1.14 + tangent.x * swirlAmp * t * (1.0 - 0.42 * t),
      dir.y * impulse * t * 0.90 + tangent.y * swirlAmp * t * (1.0 - 0.42 * t) + upwardKick * sin(t * 1.45) - 1.26 * t * t,
      zScatter
    );

    vec3 worldPos = vec3(centerWorld, 0.0) + rotPos + displacement;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uProgress;
  uniform float uDarkMode;

  in vec2 vUv;
  in vec3 vBary;
  in float vLocalT;
  in vec3 vNormal;
  in float vCrack;
  in float vShock;
  in float vShardScale;

  out vec4 outColor;

  void main() {
    vec4 centerTex = texture(uMap, vUv);
    if (centerTex.a < 0.004) discard;

    vec3 color = centerTex.rgb;

    if (uProgress > 0.001) {
      vec3 n = normalize(vNormal);

      // 3-tap chromatic optical refraction as each crystal facet tilts in 3D space
      if (vLocalT > 0.005) {
        float tilt = 1.0 - clamp(abs(n.z), 0.0, 1.0);
        vec2 refrOffset = n.xy * (0.013 * tilt * smoothstep(0.0, 0.22, vLocalT));
        float rCh = texture(uMap, clamp(vUv + refrOffset, 0.001, 0.999)).r;
        float bCh = texture(uMap, clamp(vUv - refrOffset, 0.001, 0.999)).b;
        color = vec3(rCh, centerTex.g, bCh);
      }

      // Resolution-independent chamfered bevels & hairline spiderweb seams via fwidth()
      vec3 fw = max(fwidth(vBary), vec3(0.0005));
      vec3 pxDist = vBary / fw;
      float edgePx = min(pxDist.x, min(pxDist.y, pxDist.z));

      float hairline = 1.0 - smoothstep(0.0, 1.15, edgePx);
      float bevel = 1.0 - smoothstep(0.0, 3.6, edgePx);

      // Theme-tuned dichroic prism edge colors
      vec3 cyanLight = vec3(0.18, 0.72, 0.96);
      vec3 amberLight = vec3(0.96, 0.50, 0.18);
      vec3 cyanDark = vec3(0.26, 0.88, 1.0);
      vec3 amberDark = vec3(1.0, 0.66, 0.30);

      vec3 cyanGlint = mix(cyanLight, cyanDark, uDarkMode);
      vec3 amberGlint = mix(amberLight, amberDark, uDarkMode);
      float prismMix = clamp(vBary.x * 0.72 + vBary.y * 0.28 + vLocalT * 0.38, 0.0, 1.0);
      vec3 prism = mix(cyanGlint, amberGlint, prismMix);

      // Light mode bevel depth-contrast keeps shards razor sharp against luminous pastel gradients
      color *= 1.0 - bevel * 0.08 * vCrack * (1.0 - uDarkMode);

      float rimStrength = (bevel * 0.34 + hairline * 0.76) * vCrack;
      color += prism * rimStrength * mix(0.46, 0.66, uDarkMode);

      // Spiderweb shockwave fracture flash racing across seams before shards peel away
      float shockFlash = hairline * (vShock * 0.95 + smoothstep(0.0, 0.05, uProgress) * (1.0 - smoothstep(0.14, 0.48, vLocalT)) * 0.45);
      vec3 flashTint = mix(vec3(0.98, 0.99, 1.0), vec3(0.84, 0.95, 1.0), uDarkMode);
      color += mix(flashTint, prism, 0.25) * shockFlash * mix(0.55, 0.72, uDarkMode);

      // Dual-light specular caustics & Fresnel glass sheen
      float ndv = abs(n.z);
      float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.5);
      vec3 keyDir = normalize(vec3(0.38, 0.72, 0.58));
      vec3 rimDir = normalize(vec3(-0.52, -0.28, 0.80));
      float keySpec = pow(max(abs(dot(n, keyDir)), 0.0), 16.0);
      float rimSpec = pow(max(abs(dot(n, rimDir)), 0.0), 12.0);
      float tumbleMask = smoothstep(0.0, 0.08, vLocalT);
      float facetBoost = mix(0.92, 1.18, vShardScale);

      vec3 specColor = mix(vec3(1.0, 0.98, 0.95), vec3(0.90, 0.96, 1.0), uDarkMode);
      color += mix(specColor, prism, 0.34) * (fresnel * 0.46 + (keySpec * 0.48 + rimSpec * 0.26) * facetBoost) * tumbleMask;
    }

    float alpha = centerTex.a * (1.0 - smoothstep(0.74, 1.0, vLocalT));
    if (alpha < 0.004) discard;

    outColor = vec4(clamp(color, 0.0, 1.0), alpha);
  }
`;

function initGlassShatter() {
  const deck = document.getElementById("shatter-deck");
  const stage = document.getElementById("shatter-stage");
  const glCanvas = document.getElementById("glass-shatter-canvas");
  if (!deck || !stage || !glCanvas) return;

  const root = document.documentElement;
  const countEl = document.getElementById("plate-count");
  const titleEl = document.getElementById("plate-title");
  const dotsEl = document.getElementById("plate-dots");
  const prevBtn = document.getElementById("plate-prev-btn");
  const nextBtn = document.getElementById("plate-next-btn");
  const activityEl = document.getElementById("activity");

  root.classList.add("shatter-ready");

  const getAllPlates = () => [...stage.querySelectorAll(".glass-plate")];
  const getVisiblePlates = () => getAllPlates().filter(el => !el.hidden);

  // Singleton WebGL renderer & mesh setup
  let renderer = null;
  let scene = null;
  let camera = null;
  let material = null;
  let geometry = null;
  let mesh = null;
  let stageTexture = null;
  let webglAvailable = false;
  let webglContextLost = false;
  let stageWidth = 1;
  let stageHeight = 1;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: false,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 16 / 10, 0.1, 20);
    camera.position.set(0, 0, 0.5 / CAMERA_HALF_FOV_TAN);
    camera.lookAt(0, 0, 0);

    geometry = buildShatterGeometry();

    // Seed with a 1x1 transparent canvas so texture uniform is always valid
    const seedCanvas = document.createElement("canvas");
    seedCanvas.width = 2;
    seedCanvas.height = 2;
    stageTexture = new THREE.CanvasTexture(seedCanvas);
    // Keep NoColorSpace so ShaderMaterial samples exact sRGB bytes without double-gamma darkening
    stageTexture.colorSpace = THREE.NoColorSpace;
    stageTexture.minFilter = THREE.LinearFilter;
    stageTexture.magFilter = THREE.LinearFilter;
    stageTexture.generateMipmaps = false;
    stageTexture.flipY = true;

    material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        uMap: { value: stageTexture },
        uProgress: { value: 0 },
        uImpact: { value: new THREE.Vector2(DEFAULT_IMPACT.x, DEFAULT_IMPACT.y) },
        uAspect: { value: 16 / 10 },
        uDarkMode: { value: root.dataset.theme === "dark" ? 1 : 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    webglAvailable = true;
  } catch {
    webglAvailable = false;
  }

  glCanvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    webglContextLost = true;
    glCanvas.classList.remove("is-active");
    if (transition && transition.mode !== "fade") {
      settleToPlate(currentPlate);
    }
  });

  glCanvas.addEventListener("webglcontextrestored", () => {
    webglContextLost = false;
    syncRendererSize();
  });

  function syncRendererSize() {
    const rect = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || stage.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || stage.clientHeight || 1));
    stageWidth = w;
    stageHeight = h;

    if (!renderer || !camera || !material) return;
    const aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.position.z = 0.5 / CAMERA_HALF_FOV_TAN;
    camera.updateProjectionMatrix();
    material.uniforms.uAspect.value = aspect;
  }

  syncRendererSize();

  // Wrap .contact h2 idempotently for masked headline pop-up parity
  document.querySelectorAll(".glass-plate .contact h2").forEach(h2 => {
    if (h2.querySelector(".pull-up-line")) return;
    const text = h2.textContent.trim();
    if (!text) return;
    const mask = document.createElement("span");
    mask.className = "pull-up-mask";
    const line = document.createElement("span");
    line.className = "pull-up-line";
    line.textContent = text;
    mask.appendChild(line);
    h2.replaceChildren(mask);
  });

  // Fast ~2ms Plate Snapshot Compositor with per-plate cache
  const snapshotCache = new Map();
  let lastSnapshotScaleKey = "";
  let lastTextPopCount = 0;

  function cancelTextPop(plateEl) {
    if (!plateEl || !plateEl.__textPopAnims) return;
    const anims = plateEl.__textPopAnims;
    plateEl.__textPopAnims = null;
    for (let i = 0; i < anims.length; i++) {
      try {
        anims[i].cancel();
      } catch {
        // Ignore already-finished or detached animations
      }
    }
  }

  function triggerPlateTextPop(plateEl, { baseDelayMs = 0 } = {}) {
    if (!plateEl || prefersReducedMotion() || typeof plateEl.animate !== "function") {
      return 0;
    }

    cancelTextPop(plateEl);

    const anims = [];

    // Lead: masked headlines slide cleanly from behind baseline clip
    plateEl.querySelectorAll(LEAD_MASK_SELECTOR).forEach(el => {
      if (el.hidden || el.closest("[hidden]")) return;
      const anim = el.animate(
        [
          { transform: "translate3d(0, 108%, 0)" },
          { transform: "translate3d(0, 0, 0)" },
        ],
        {
          duration: 520,
          delay: baseDelayMs,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "backwards",
        }
      );
      anims.push(anim);
    });

    // Lead: eyebrow & section metadata fade-rise together with headline
    plateEl.querySelectorAll(LEAD_META_SELECTOR).forEach(el => {
      if (el.hidden || el.closest("[hidden]") || el.closest("[data-aura]")) return;
      const anim = el.animate(
        [
          { opacity: 0, transform: "translate3d(0, 12px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        {
          duration: 400,
          delay: baseDelayMs,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "backwards",
        }
      );
      anims.push(anim);
    });

    // Support & details: non-uniform shrinking stagger wave (never animate [data-aura] or canvas)
    const kept = [];
    const seen = new Set();
    plateEl.querySelectorAll(SUPPORT_POP_SELECTOR).forEach(el => {
      if (seen.has(el) || el.hidden || el.closest("[hidden]") || el.closest("[data-aura]")) return;
      seen.add(el);
      if (kept.some(prev => prev.contains(el))) return;
      kept.push(el);
    });

    for (let i = 0; i < kept.length; i++) {
      const offset = i < STAGGER_OFFSETS_MS.length ? STAGGER_OFFSETS_MS[i] : 240;
      const anim = kept[i].animate(
        [
          { opacity: 0, transform: "translate3d(0, 18px, 0) scale(0.985)" },
          { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
        ],
        {
          duration: 450,
          delay: baseDelayMs + offset,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "backwards",
        }
      );
      anims.push(anim);
    }

    plateEl.__textPopAnims = anims;
    lastTextPopCount = anims.length;

    if (anims.length && typeof Promise.allSettled === "function") {
      Promise.allSettled(anims.map(a => a.finished)).then(() => {
        if (plateEl.__textPopAnims === anims) {
          plateEl.__textPopAnims = null;
        }
      });
    }

    return anims.length;
  }

  function clearSnapshotCache() {
    snapshotCache.clear();
  }

  function getSnapshotMetrics(stageRect) {
    const baseScale = clamp(window.devicePixelRatio || 1.25, 1.25, 1.5);
    const widthCapScale = 1920 / Math.max(1, stageRect.width);
    const scale = Math.max(0.75, Math.min(baseScale, widthCapScale));
    const cw = Math.max(2, Math.round(stageRect.width * scale));
    const ch = Math.max(2, Math.round(stageRect.height * scale));
    return { scale, cw, ch };
  }

  function getPooledCanvas(plateEl, cw, ch) {
    let c = snapshotCache.get(plateEl);
    if (c) {
      if (c.width !== cw) c.width = cw;
      if (c.height !== ch) c.height = ch;
      return c;
    }
    c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    snapshotCache.set(plateEl, c);
    return c;
  }

  function drawWrappedText(ctx, text, elRect, firstLineRect, stageRect, cs, textAlign) {
    const rawLines = text.replace(/\s+/g, " ").trim();
    if (!rawLines) return;

    const fontSize = Number.parseFloat(cs.fontSize) || 16;
    const rawLineH = Number.parseFloat(cs.lineHeight);
    const lineHeight = Number.isFinite(rawLineH) ? rawLineH : fontSize * 1.45;
    const maxW = Math.max(12, elRect.width + 1);
    const baseX = firstLineRect.left - stageRect.left;
    let y = elRect.top - stageRect.top + Math.max(0, (lineHeight - fontSize) * 0.42);
    const leftEdge = elRect.left - stageRect.left;

    const words = rawLines.split(" ");
    let line = "";
    let isFirst = true;

    const flush = (lineText, drawY) => {
      if (!lineText) return;
      let x = isFirst ? baseX : leftEdge;
      if (textAlign === "center") {
        const w = ctx.measureText(lineText).width;
        x = leftEdge + (maxW - w) * 0.5;
      } else if (textAlign === "right" || textAlign === "end") {
        const w = ctx.measureText(lineText).width;
        x = leftEdge + maxW - w;
      }
      ctx.fillText(lineText, x, drawY);
    };

    for (let i = 0; i < words.length; i++) {
      const candidate = line ? `${line} ${words[i]}` : words[i];
      const available = isFirst ? Math.max(12, elRect.right - firstLineRect.left + 1) : maxW;
      if (line && ctx.measureText(candidate).width > available) {
        flush(line, y);
        line = words[i];
        y += lineHeight;
        isFirst = false;
        if (y > stageRect.height + lineHeight) return;
      } else {
        line = candidate;
      }
    }
    if (line && y <= stageRect.height + lineHeight) {
      flush(line, y);
    }
  }

  function isElementVisibleInSnapshot(el, plateRect) {
    if (!el || el.hidden) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number.parseFloat(cs.opacity) < 0.03) {
      return false;
    }
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (r.bottom < plateRect.top - 4 || r.top > plateRect.bottom + 4) return false;
    if (r.right < plateRect.left - 4 || r.left > plateRect.right + 4) return false;
    return true;
  }

  function capturePlateTexture(plateEl, { forceFresh = false } = {}) {
    if (!plateEl) return null;
    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width < 10 || stageRect.height < 10) return null;

    const { scale, cw, ch } = getSnapshotMetrics(stageRect);
    const scaleKey = `${cw}x${ch}`;
    if (scaleKey !== lastSnapshotScaleKey) {
      lastSnapshotScaleKey = scaleKey;
      clearSnapshotCache();
    }

    const cached = snapshotCache.get(plateEl);
    if (!forceFresh && cached) {
      return cached;
    }

    // Cancel any active pop-up animations so resting text captures at full opacity
    cancelTextPop(plateEl);

    // Temporarily reveal unvisited parked plate invisibly for accurate layout & canvas capture
    const wasParked = plateEl.classList.contains("is-parked");
    const prevVisibility = plateEl.style.visibility;
    const prevOpacity = plateEl.style.opacity;
    const prevZ = plateEl.style.zIndex;
    const prevTransform = plateEl.style.transform;

    if (wasParked) {
      plateEl.classList.remove("is-parked");
      plateEl.classList.add("is-underneath");
      plateEl.style.visibility = "visible";
      plateEl.style.opacity = "0";
      plateEl.style.zIndex = "0";
      plateEl.style.transform = "none";
      void plateEl.offsetWidth;
    }

    const snapCanvas = getPooledCanvas(plateEl, cw, ch);
    const ctx = snapCanvas.getContext("2d");
    if (!ctx) {
      if (wasParked) {
        plateEl.classList.remove("is-underneath");
        plateEl.classList.add("is-parked");
        plateEl.style.visibility = prevVisibility;
        plateEl.style.opacity = prevOpacity;
        plateEl.style.zIndex = prevZ;
        plateEl.style.transform = prevTransform;
      }
      return null;
    }

    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, stageRect.width, stageRect.height);

    const plateCS = getComputedStyle(plateEl);
    const parsedRadius = Number.parseFloat(plateCS.borderTopLeftRadius);
    const cardRadius = Number.isFinite(parsedRadius) ? parsedRadius : 0;
    const sw = stageRect.width;
    const sh = stageRect.height;

    const isDark = root.dataset.theme === "dark";
    const hueKey = plateEl.dataset.plateHue || "thz";
    const themePalettes = isDark ? PLATE_HUE_PALETTES.dark : PLATE_HUE_PALETTES.light;
    const huePalette = themePalettes[hueKey] || themePalettes.thz;

    // 1. Full-bleed complementary Light/Dark gradient hue base + optional 64px / 16px optical grid
    if (cardRadius > 0) {
      traceRoundedRect(ctx, 0, 0, sw, sh, cardRadius);
      ctx.save();
      ctx.clip();
    } else {
      ctx.save();
    }

    // Match CSS linear-gradient(155deg, top 0%, mid 52%, bot 100%)
    const rad155 = ((155 - 90) * Math.PI) / 180;
    const dx = Math.cos(rad155) * sw * 0.5;
    const dy = Math.sin(rad155) * sh * 0.5;
    const baseGrad = ctx.createLinearGradient(sw * 0.5 - dx, sh * 0.5 - dy, sw * 0.5 + dx, sh * 0.5 + dy);
    baseGrad.addColorStop(0, huePalette.top);
    baseGrad.addColorStop(0.52, huePalette.mid);
    baseGrad.addColorStop(1, huePalette.bot);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, sw, sh);

    // 3 radial hue washes fading to matching RGB at 0 alpha (no white/gray halo in dark mode)
    const maxStageDim = Math.max(sw, sh, 120);
    huePalette.blobs.forEach(blob => {
      const bx = sw * blob.x;
      const by = sh * blob.y;
      const rad = maxStageDim * blob.r;
      const hg = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
      hg.addColorStop(0, blob.c);
      hg.addColorStop(0.72, zeroRgbaAlpha(blob.c));
      hg.addColorStop(1, zeroRgbaAlpha(blob.c));
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, sw, sh);
    });

    if (!document.body.classList.contains("grid-muted")) {
      // Subtle 16px minor mineral optical grid
      ctx.beginPath();
      ctx.strokeStyle = isDark ? "rgba(226, 234, 248, 0.018)" : "rgba(20, 23, 31, 0.015)";
      ctx.lineWidth = 1;
      for (let x = 0.5; x < sw; x += 16) {
        if ((Math.round(x - 0.5) & 63) === 0) continue;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, sh);
      }
      for (let y = 0.5; y < sh; y += 16) {
        if ((Math.round(y - 0.5) & 63) === 0) continue;
        ctx.moveTo(0, y);
        ctx.lineTo(sw, y);
      }
      ctx.stroke();

      // Subtle 64px major mineral optical grid
      ctx.beginPath();
      ctx.strokeStyle = isDark ? "rgba(226, 234, 248, 0.045)" : "rgba(20, 23, 31, 0.038)";
      ctx.lineWidth = 1;
      for (let x = 0.5; x < sw; x += 64) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, sh);
      }
      for (let y = 0.5; y < sh; y += 64) {
        ctx.moveTo(0, y);
        ctx.lineTo(sw, y);
      }
      ctx.stroke();
    }

    // Clip scroll container region if present
    const scroller = plateEl.querySelector(".glass-plate-scroll");
    const clipRect = scroller ? scroller.getBoundingClientRect() : stageRect;

    // 2. Paint vibrant radial halos for each [data-aura] element inside plateEl
    const auraNodes = plateEl.querySelectorAll("[data-aura]");
    auraNodes.forEach(node => {
      if (!isElementVisibleInSnapshot(node, clipRect)) return;
      const auraKey = node.getAttribute("data-aura");
      const palette = AURA_PALETTES[auraKey];
      if (!palette) return;

      const r = node.getBoundingClientRect();
      const ax = r.left - stageRect.left - 24;
      const ay = r.top - stageRect.top - 22;
      const aw = r.width + 48;
      const ah = r.height + 40;
      const maxDim = Math.max(aw, ah, 120);

      palette.forEach(blob => {
        const bx = ax + aw * blob.x;
        const by = ay + ah * blob.y;
        const rad = maxDim * blob.r;
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
        g.addColorStop(0, blob.c);
        g.addColorStop(0.55, scaleRgbaAlpha(blob.c, 0.32));
        g.addColorStop(1, zeroRgbaAlpha(blob.c));
        ctx.fillStyle = g;
        ctx.fillRect(ax - rad * 0.35, ay - rad * 0.35, aw + rad * 0.7, ah + rad * 0.7);
      });
    });

    // Subtle hairline dividers inside editorial layout
    plateEl.querySelectorAll(".section-head, .focus-row").forEach(el => {
      if (!isElementVisibleInSnapshot(el, clipRect)) return;
      const cs = getComputedStyle(el);
      const bw = Number.parseFloat(cs.borderBottomWidth) || 0;
      if (bw < 0.5 || parseColorAlpha(cs.borderBottomColor) < 0.01) return;
      const r = el.getBoundingClientRect();
      ctx.fillStyle = cs.borderBottomColor;
      ctx.fillRect(r.left - stageRect.left, r.bottom - stageRect.top - bw, r.width, bw);
    });

    // 3. Paint visible surface boxes from getBoundingClientRect() + getComputedStyle()
    const boxNodes = plateEl.querySelectorAll(SURFACE_BOX_SELECTOR);
    boxNodes.forEach(el => {
      if (!isElementVisibleInSnapshot(el, clipRect)) return;
      const r = el.getBoundingClientRect();
      const x = r.left - stageRect.left;
      const y = r.top - stageRect.top;
      const w = r.width;
      const h = r.height;
      const cs = getComputedStyle(el);
      const rad = Number.parseFloat(cs.borderTopLeftRadius) || 0;
      const bgColor = cs.backgroundColor;
      const bgAlpha = parseColorAlpha(bgColor);
      const isChamber =
        el.classList.contains("stage-frame") ||
        el.classList.contains("scan-frame") ||
        el.classList.contains("project-stage-frame");

      traceRoundedRect(ctx, x, y, w, h, rad);

      if (isChamber) {
        const auraHost = el.closest("[data-aura]");
        const stops = CHAMBER_GRADIENTS[auraHost?.getAttribute("data-aura")] || CHAMBER_GRADIENTS.default;
        const cg = ctx.createLinearGradient(x, y, x, y + h);
        cg.addColorStop(0, stops[0]);
        cg.addColorStop(1, stops[1]);
        ctx.fillStyle = cg;
        ctx.fill();
      } else if (bgAlpha > 0.01) {
        ctx.fillStyle = bgColor;
        ctx.fill();
      } else if (el.classList.contains("segmented-pill")) {
        ctx.fillStyle = isDark ? "#eef2f8" : "#14171f";
        ctx.fill();
      }

      const borderW = Number.parseFloat(cs.borderTopWidth) || 0;
      if (borderW >= 0.5 && parseColorAlpha(cs.borderTopColor) > 0.01) {
        ctx.strokeStyle = cs.borderTopColor;
        ctx.lineWidth = borderW;
        ctx.stroke();
      }
    });

    // 4. Draw every visible <canvas> inside plateEl (live Three.js WebGL + 2D stages!)
    const canvases = plateEl.querySelectorAll("canvas");
    canvases.forEach(c => {
      if (c === glCanvas || !isElementVisibleInSnapshot(c, clipRect)) return;
      try {
        c.__threeRender?.();
      } catch {
        // Ignore individual stage render errors during snapshot
      }
      const r = c.getBoundingClientRect();
      if (c.width < 1 || c.height < 1 || r.width < 2 || r.height < 2) return;
      const x = r.left - stageRect.left;
      const y = r.top - stageRect.top;

      const frame = c.closest(".stage-frame, .scan-frame, .project-stage-frame");
      const frameRad = frame ? Number.parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 12 : 8;

      ctx.save();
      traceRoundedRect(ctx, x, y, r.width, r.height, frameRad);
      ctx.clip();
      try {
        ctx.drawImage(c, x, y, r.width, r.height);
      } catch {
        // Ignore zero-sized or unavailable canvas buffer
      }
      ctx.restore();
    });

    // 5. Walk visible SHOW_TEXT nodes via TreeWalker and paint at exact Range client rects
    const walker = document.createTreeWalker(plateEl, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let textNode;

    while ((textNode = walker.nextNode())) {
      const value = textNode.nodeValue;
      if (!value || !value.trim()) continue;
      const parent = textNode.parentElement;
      if (!parent || parent.hidden) continue;
      if (parent.closest("[hidden], script, style, svg")) continue;

      const cs = getComputedStyle(parent);
      if (cs.display === "none" || cs.visibility === "hidden" || Number.parseFloat(cs.opacity) < 0.03) {
        continue;
      }

      const parentRect = parent.getBoundingClientRect();
      if (parentRect.width < 1 || parentRect.height < 1) continue;
      if (parentRect.bottom < clipRect.top - 2 || parentRect.top > clipRect.bottom + 2) continue;

      range.selectNodeContents(textNode);
      const clientRects = range.getClientRects();
      if (!clientRects.length) continue;

      const fontSizePx = Number.parseFloat(cs.fontSize) || 16;
      const fontSpec = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.font = fontSpec;
      ctx.fillStyle = cs.color || (isDark ? "#eef2f8" : "#14171f");
      ctx.textBaseline = "top";
      ctx.textAlign = "left";

      if (clientRects.length === 1) {
        const tr = clientRects[0];
        if (tr.width < 0.5 || tr.height < 0.5) continue;
        const txt = value.replace(/\s+/g, " ").trim();
        if (!txt) continue;
        const drawX = tr.left - stageRect.left;
        const drawY = tr.top - stageRect.top + Math.max(0, (tr.height - fontSizePx) * 0.45);
        ctx.fillText(txt, drawX, drawY);
      } else {
        drawWrappedText(ctx, value, parentRect, clientRects[0], stageRect, cs, cs.textAlign);
      }
    }

    ctx.restore();

    // Only draw outer perimeter hairline when plate has rounded card corners (skipped full-bleed)
    if (cardRadius > 0) {
      traceRoundedRect(ctx, 0.5, 0.5, sw - 1, sh - 1, cardRadius);
      ctx.strokeStyle = "rgba(20, 23, 29, 0.13)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();

    if (wasParked) {
      plateEl.classList.remove("is-underneath");
      plateEl.classList.add("is-parked");
      plateEl.style.visibility = prevVisibility;
      plateEl.style.opacity = prevOpacity;
      plateEl.style.zIndex = prevZ;
      plateEl.style.transform = prevTransform;
    }

    return snapCanvas;
  }

  function bindSnapshotToGPU(snapCanvas) {
    if (!stageTexture || !snapCanvas) return false;
    stageTexture.image = snapCanvas;
    stageTexture.needsUpdate = true;
    return true;
  }

  function renderWebGL(progress, impact) {
    if (!webglAvailable || webglContextLost || !renderer || !scene || !camera || !material) return;
    material.uniforms.uProgress.value = clamp(progress, 0, 1);
    if (impact) {
      material.uniforms.uImpact.value.set(clamp(impact.x, 0, 1), clamp(impact.y, 0, 1));
    }
    renderer.render(scene, camera);
  }

  // State machine variables
  let visiblePlates = getVisiblePlates();
  let currentIndex = 0;
  let currentPlate = visiblePlates[0] || null;
  let transition = null;
  let isSyncingNav = false;
  let progressSyncRafId = 0;
  let lastImpact = { x: DEFAULT_IMPACT.x, y: DEFAULT_IMPACT.y };

  // Wheel & inertia lock state
  let accumDelta = 0;
  let lastWheelTs = 0;
  let wheelLockUntil = 0;
  let wheelLockDir = 0;

  // Touch gesture state
  let touchState = null;

  function resolvePlateForHash(hash) {
    const raw = String(hash || "").replace(/^#/, "").trim();
    if (!raw || raw === "top" || raw === "hero-sheet") {
      const hero = document.getElementById("hero-sheet");
      return hero ? visiblePlates.indexOf(hero) : 0;
    }
    let target = null;
    try {
      target = document.getElementById(decodeURIComponent(raw));
    } catch {
      target = document.getElementById(raw);
    }
    if (!target) return -1;
    const plate = target.classList.contains("glass-plate")
      ? target
      : target.closest(".glass-plate");
    if (!plate || plate.hidden) return -1;
    return visiblePlates.indexOf(plate);
  }

  function clearPlateStateClasses(plate) {
    if (!plate) return;
    plate.classList.remove("is-current", "is-underneath", "is-hidden-for-shatter", "is-transitioning");
    plate.style.removeProperty("--under-scale");
    plate.style.removeProperty("--under-opacity");
    plate.style.removeProperty("opacity");
    plate.style.removeProperty("visibility");
    plate.style.removeProperty("z-index");
    plate.style.removeProperty("transform");
    plate.style.removeProperty("pointer-events");
  }

  function resetPlateScroll(plate) {
    const scroller = plate?.querySelector(".glass-plate-scroll");
    if (scroller) scroller.scrollTop = 0;
  }

  function parkAllExcept(keepSet) {
    getAllPlates().forEach(plate => {
      if (keepSet.has(plate)) return;
      clearPlateStateClasses(plate);
      plate.classList.add("is-parked");
    });
  }

  function settleToPlate(activePlate) {
    getAllPlates().forEach(plate => {
      clearPlateStateClasses(plate);
      if (plate === activePlate && !plate.hidden) {
        plate.classList.remove("is-parked");
        plate.classList.add("is-current");
      } else {
        plate.classList.add("is-parked");
      }
    });
    glCanvas.classList.remove("is-active");
    if (material) {
      material.uniforms.uProgress.value = 0;
    }
  }

  function cancelTransition() {
    if (transition?.rafId) {
      cancelAnimationFrame(transition.rafId);
      transition.rafId = 0;
    }
    transition = null;
  }

  function syncVernierProgress() {
    const count = visiblePlates.length;
    const progress = count > 1 ? currentIndex / (count - 1) : 1;
    root.style.setProperty("--scroll-progress", clamp(progress, 0, 1).toFixed(4));
  }

  function syncNavLinks() {
    if (isSyncingNav) return;
    isSyncingNav = true;
    try {
      const navSection = currentPlate?.dataset.navSection || "";
      const targetHref = navSection && navSection !== "top" ? `#${navSection}` : null;
      document.querySelectorAll('.nav a[href^="#"], .menu-panel a[href^="#"]').forEach(link => {
        const isCurrent = targetHref !== null && link.getAttribute("href") === targetHref;
        if (link.classList.contains("is-current") !== isCurrent) {
          link.classList.toggle("is-current", isCurrent);
        }
        if (isCurrent) {
          if (link.getAttribute("aria-current") !== "location") {
            link.setAttribute("aria-current", "location");
          }
        } else if (link.hasAttribute("aria-current")) {
          link.removeAttribute("aria-current");
        }
      });
    } finally {
      isSyncingNav = false;
    }
  }

  function rebuildDots() {
    if (!dotsEl) return;
    const frag = document.createDocumentFragment();
    visiblePlates.forEach((plate, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "plate-dot";
      btn.setAttribute("role", "tab");
      btn.dataset.plateDot = String(idx);
      const title = plate.dataset.plateTitle || `Section ${idx + 1}`;
      btn.setAttribute("aria-label", `${pad2(idx + 1)}: ${title}`);
      btn.title = title;
      const selected = idx === currentIndex;
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      btn.tabIndex = selected ? 0 : -1;
      frag.appendChild(btn);
    });
    dotsEl.replaceChildren(frag);
  }

  function syncControlsUI() {
    const count = visiblePlates.length;
    if (countEl) {
      countEl.textContent = `${pad2(currentIndex + 1)} / ${pad2(count)}`;
    }
    if (titleEl) {
      titleEl.textContent = currentPlate?.dataset.plateTitle || "";
    }
    if (prevBtn) {
      prevBtn.disabled = currentIndex <= 0;
    }
    if (nextBtn) {
      nextBtn.disabled = currentIndex >= count - 1;
    }
    if (dotsEl) {
      const dots = dotsEl.querySelectorAll(".plate-dot");
      if (dots.length !== count) {
        rebuildDots();
      } else {
        dots.forEach((dot, idx) => {
          const selected = idx === currentIndex;
          dot.setAttribute("aria-selected", selected ? "true" : "false");
          dot.tabIndex = selected ? 0 : -1;
        });
      }
    }
    syncVernierProgress();
    syncNavLinks();
  }

  function scheduleVernierResync() {
    if (progressSyncRafId) return;
    progressSyncRafId = requestAnimationFrame(() => {
      progressSyncRafId = 0;
      syncVernierProgress();
      syncNavLinks();
    });
  }

  function wakePlate(plate) {
    if (!plate) return;
    window.dispatchEvent(new Event("resize"));
    window.PortfolioMotion?.refreshSegmented?.(plate);
    requestAnimationFrame(() => {
      syncVernierProgress();
      syncNavLinks();
    });
  }

  function applyUnderStyles(plate, progress, isRestoreMode) {
    if (!plate) return;
    const minOpacity = isRestoreMode ? 0.25 : 0.3;
    const scale = 0.986 + 0.014 * progress;
    const opacity = minOpacity + (1 - minOpacity) * progress;
    plate.style.transform = `scale(${scale.toFixed(4)})`;
    plate.style.opacity = opacity.toFixed(4);
  }

  function runTransitionFrame(now) {
    if (!transition) return;

    const tx = transition;
    const raw = clamp((now - tx.startTime) / tx.duration, 0, 1);
    const eased = tx.easeFn(raw);

    if (tx.mode === "fade") {
      const p = tx.startProgress + (tx.targetProgress - tx.startProgress) * eased;
      tx.progress = p;
      tx.underPlate.style.opacity = p.toFixed(4);
      tx.shatterPlate.style.opacity = (1 - p).toFixed(4);

      if (raw < 1) {
        tx.rafId = requestAnimationFrame(runTransitionFrame);
        return;
      }

      const landedPlate = tx.targetProgress >= 0.5 ? tx.underPlate : tx.shatterPlate;
      cancelTransition();
      settleToPlate(landedPlate);
      currentIndex = visiblePlates.indexOf(landedPlate);
      currentPlate = landedPlate;
      syncControlsUI();
      wakePlate(landedPlate);
      return;
    }

    const p = tx.startProgress + (tx.targetProgress - tx.startProgress) * eased;
    tx.progress = p;

    renderWebGL(p, tx.impact);

    // Direct inline compositor writes on underlying plate (avoids inherited CSS var recalc)
    const uScale = tx.underStartScale + (tx.underTargetScale - tx.underStartScale) * eased;
    const uOpacity = tx.underStartOpacity + (tx.underTargetOpacity - tx.underStartOpacity) * eased;
    tx.underScale = uScale;
    tx.underOpacity = uOpacity;
    tx.underPlate.style.transform = `scale(${uScale.toFixed(4)})`;
    tx.underPlate.style.opacity = uOpacity.toFixed(4);

    if (tx.direction > 0 && tx.targetProgress === 1) {
      tx.underPlate.style.pointerEvents = p >= 0.64 ? "auto" : "none";
    }

    if (raw < 1) {
      tx.rafId = requestAnimationFrame(runTransitionFrame);
      return;
    }

    const finalPlate = tx.targetProgress >= 0.5 ? tx.underPlate : tx.shatterPlate;
    cancelTransition();
    settleToPlate(finalPlate);
    currentIndex = visiblePlates.indexOf(finalPlate);
    currentPlate = finalPlate;
    syncControlsUI();
    wakePlate(finalPlate);
  }

  function startFadeTransition(leavingPlate, targetPlate, direction) {
    const startOpacity = 0;
    parkAllExcept(new Set([leavingPlate, targetPlate]));
    clearPlateStateClasses(leavingPlate);
    clearPlateStateClasses(targetPlate);

    leavingPlate.classList.remove("is-parked");
    leavingPlate.classList.add("is-current", "is-transitioning");
    leavingPlate.style.opacity = "1";
    leavingPlate.style.zIndex = "3";

    targetPlate.classList.remove("is-parked");
    targetPlate.classList.add("is-current", "is-transitioning");
    targetPlate.style.opacity = "0";
    targetPlate.style.zIndex = "4";
    targetPlate.style.pointerEvents = "none";

    glCanvas.classList.remove("is-active");

    transition = {
      mode: "fade",
      shatterPlate: leavingPlate,
      underPlate: targetPlate,
      progress: startOpacity,
      startProgress: startOpacity,
      targetProgress: 1,
      startTime: performance.now(),
      duration: REDUCED_FADE_MS,
      easeFn: easeRestore,
      rafId: 0,
      direction,
    };

    wakePlate(targetPlate);
    transition.rafId = requestAnimationFrame(runTransitionFrame);
  }

  function goToPlate(targetIdx, { instant = false } = {}) {
    visiblePlates = getVisiblePlates();
    if (!visiblePlates.length) return false;
    if (typeof targetIdx !== "number" || !Number.isInteger(targetIdx)) return false;
    if (targetIdx < 0 || targetIdx >= visiblePlates.length) return false;

    const targetPlate = visiblePlates[targetIdx];
    if (!targetPlate) return false;

    // Instant jump or reduced-motion override while active
    if (instant) {
      cancelTransition();
      cancelTextPop(currentPlate);
      currentIndex = targetIdx;
      currentPlate = targetPlate;
      resetPlateScroll(targetPlate);
      settleToPlate(targetPlate);
      syncControlsUI();
      wakePlate(targetPlate);
      return true;
    }

    // Mid-flight reversal (interrupt-ui): reverse uProgress directly from current p with zero jump
    if (transition) {
      const tx = transition;
      if (targetPlate === tx.shatterPlate && tx.targetProgress === 1) {
        if (tx.rafId) cancelAnimationFrame(tx.rafId);
        // Cancel incoming pop-up so forward-shatter plate seals seamlessly back to resting text
        cancelTextPop(tx.underPlate);
        const remaining = clamp(tx.progress, 0.01, 1);
        tx.startProgress = tx.progress;
        tx.targetProgress = 0;
        tx.direction = -1;
        tx.startTime = performance.now();
        tx.easeFn = easeRestore;
        if (tx.mode === "fade") {
          tx.duration = Math.max(90, REDUCED_FADE_MS * remaining);
        } else {
          tx.duration = Math.max(MIN_REVERSAL_DURATION_MS, RESTORE_DURATION_MS * remaining);
          tx.underStartScale = tx.underScale ?? 1;
          tx.underStartOpacity = tx.underOpacity ?? 1;
          tx.underTargetScale = 0.986;
          tx.underTargetOpacity = 0.25;
          tx.underPlate.style.pointerEvents = "none";
        }
        currentIndex = targetIdx;
        currentPlate = targetPlate;
        syncControlsUI();
        tx.rafId = requestAnimationFrame(runTransitionFrame);
        return true;
      }

      if (targetPlate === tx.underPlate && tx.targetProgress === 0) {
        if (tx.rafId) cancelAnimationFrame(tx.rafId);
        const remaining = clamp(1 - tx.progress, 0.01, 1);
        tx.startProgress = tx.progress;
        tx.targetProgress = 1;
        tx.direction = 1;
        tx.startTime = performance.now();
        tx.easeFn = easeShatter;
        if (tx.mode === "fade") {
          tx.duration = Math.max(90, REDUCED_FADE_MS * remaining);
        } else {
          tx.duration = Math.max(MIN_REVERSAL_DURATION_MS, SHATTER_DURATION_MS * remaining);
          tx.underStartScale = tx.underScale ?? 0.986;
          tx.underStartOpacity = tx.underOpacity ?? 0.25;
          tx.underTargetScale = 1;
          tx.underTargetOpacity = 1;
        }
        currentIndex = targetIdx;
        currentPlate = targetPlate;
        syncControlsUI();
        tx.rafId = requestAnimationFrame(runTransitionFrame);
        return true;
      }

      if (targetPlate === currentPlate && targetIdx === currentIndex) {
        return false;
      }

      // Jumping to a third unrelated plate: settle visually clean first
      const visualBase = currentPlate;
      cancelTransition();
      settleToPlate(visualBase);
    }

    if (targetPlate === currentPlate && targetIdx === currentIndex) {
      return false;
    }

    const fromIndex = currentIndex;
    const leavingPlate = currentPlate;
    const direction = targetIdx > fromIndex ? 1 : -1;

    // Update logical state immediately on input (interrupt-ui rule)
    currentIndex = targetIdx;
    currentPlate = targetPlate;
    resetPlateScroll(targetPlate);
    syncControlsUI();

    if (!leavingPlate || leavingPlate === targetPlate) {
      settleToPlate(targetPlate);
      wakePlate(targetPlate);
      return true;
    }

    if (prefersReducedMotion() || !webglAvailable || webglContextLost) {
      startFadeTransition(leavingPlate, targetPlate, direction);
      return true;
    }

    syncRendererSize();

    const impact = { x: lastImpact.x, y: lastImpact.y };

    if (direction > 0) {
      // Scroll Down: SHATTER leavingPlate (uProgress: 0 -> 1) over targetPlate underneath
      const snap = capturePlateTexture(leavingPlate, { forceFresh: true });
      if (!snap || !bindSnapshotToGPU(snap)) {
        startFadeTransition(leavingPlate, targetPlate, direction);
        return true;
      }

      // Draw airtight frame 0 BEFORE hiding DOM leavingPlate to prevent any flash
      renderWebGL(0, impact);
      glCanvas.classList.add("is-active");

      parkAllExcept(new Set([leavingPlate, targetPlate]));
      clearPlateStateClasses(leavingPlate);
      clearPlateStateClasses(targetPlate);

      leavingPlate.classList.remove("is-parked");
      leavingPlate.classList.add("is-hidden-for-shatter");

      targetPlate.classList.remove("is-parked");
      targetPlate.classList.add("is-underneath");
      applyUnderStyles(targetPlate, 0, false);

      // Pop incoming text upward through the clearing shards
      triggerPlateTextPop(targetPlate, { baseDelayMs: 110 });

      // Wake targetPlate stages immediately while it settles underneath
      requestAnimationFrame(() => {
        if (transition && transition.underPlate === targetPlate) {
          wakePlate(targetPlate);
        }
      });

      transition = {
        mode: "shatter",
        shatterPlate: leavingPlate,
        underPlate: targetPlate,
        progress: 0,
        startProgress: 0,
        targetProgress: 1,
        underScale: 0.986,
        underOpacity: 0.3,
        underStartScale: 0.986,
        underTargetScale: 1,
        underStartOpacity: 0.3,
        underTargetOpacity: 1,
        startTime: performance.now(),
        duration: SHATTER_DURATION_MS,
        easeFn: easeShatter,
        rafId: 0,
        impact,
        direction: 1,
      };
    } else {
      // Scroll Up: RESTORE targetPlate (uProgress: 1 -> 0) over receding leavingPlate
      // Include full text on the reassembling glass shards so it restores seamlessly at 0
      const snap = capturePlateTexture(targetPlate, { forceFresh: false });
      if (!snap || !bindSnapshotToGPU(snap)) {
        startFadeTransition(leavingPlate, targetPlate, direction);
        return true;
      }

      cancelTextPop(leavingPlate);
      renderWebGL(1, impact);
      glCanvas.classList.add("is-active");

      parkAllExcept(new Set([leavingPlate, targetPlate]));
      clearPlateStateClasses(leavingPlate);
      clearPlateStateClasses(targetPlate);

      leavingPlate.classList.remove("is-parked");
      leavingPlate.classList.add("is-underneath");
      leavingPlate.style.transform = "scale(1)";
      leavingPlate.style.opacity = "1";

      targetPlate.classList.remove("is-parked");
      targetPlate.classList.add("is-hidden-for-shatter");

      transition = {
        mode: "restore",
        shatterPlate: targetPlate,
        underPlate: leavingPlate,
        progress: 1,
        startProgress: 1,
        targetProgress: 0,
        underScale: 1,
        underOpacity: 1,
        underStartScale: 1,
        underTargetScale: 0.986,
        underStartOpacity: 1,
        underTargetOpacity: 0.25,
        startTime: performance.now(),
        duration: RESTORE_DURATION_MS,
        easeFn: easeRestore,
        rafId: 0,
        impact,
        direction: -1,
      };
    }

    transition.rafId = requestAnimationFrame(runTransitionFrame);
    return true;
  }

  // Track last pointer position passively for organic uImpact coordinates
  function updateImpactFromEvent(e) {
    const rect = stage.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = 1 - (e.clientY - rect.top) / rect.height; // Flip Y to WebGL UV space
    lastImpact = {
      x: clamp(nx, 0.06, 0.94),
      y: clamp(ny, 0.06, 0.94),
    };
  }

  stage.addEventListener("pointermove", updateImpactFromEvent, { passive: true });
  stage.addEventListener("pointerdown", updateImpactFromEvent, { passive: true });

  // Dynamic #activity leaf synchronization via MutationObserver
  function syncDynamicPlates() {
    visiblePlates = getVisiblePlates();
    if (!visiblePlates.length) return;

    const preservedIdx = currentPlate ? visiblePlates.indexOf(currentPlate) : -1;
    if (preservedIdx !== -1) {
      currentIndex = preservedIdx;
    } else {
      currentIndex = clamp(currentIndex, 0, visiblePlates.length - 1);
      currentPlate = visiblePlates[currentIndex];
      if (!transition) {
        settleToPlate(currentPlate);
        wakePlate(currentPlate);
      }
    }

    getAllPlates().forEach(plate => {
      const inActive = transition && (plate === transition.shatterPlate || plate === transition.underPlate);
      if (inActive) return;
      clearPlateStateClasses(plate);
      if (plate === currentPlate && !plate.hidden) {
        plate.classList.remove("is-parked");
        plate.classList.add("is-current");
      } else {
        plate.classList.add("is-parked");
      }
    });

    rebuildDots();
    syncControlsUI();
  }

  if (activityEl && typeof MutationObserver === "function") {
    const activityObserver = new MutationObserver(syncDynamicPlates);
    activityObserver.observe(activityEl, { attributes: true, attributeFilter: ["hidden"] });
  }

  // Keep header nav active state immune to script.js IntersectionObserver scroll-spy
  if (typeof MutationObserver === "function") {
    const navObserver = new MutationObserver(() => {
      if (!isSyncingNav) syncNavLinks();
    });
    document.querySelectorAll(".nav, .menu-panel").forEach(container => {
      navObserver.observe(container, {
        attributes: true,
        attributeFilter: ["class", "aria-current"],
        subtree: true,
      });
    });
  }

  // Viewport resize invalidates snapshot cache and resizes singleton WebGL renderer
  let resizeRafId = 0;
  function onResize() {
    if (resizeRafId) return;
    resizeRafId = requestAnimationFrame(() => {
      resizeRafId = 0;
      clearSnapshotCache();
      syncRendererSize();
      scheduleVernierResync();
    });
  }
  window.addEventListener("resize", onResize, { passive: true });

  if (typeof window.ResizeObserver === "function") {
    const ro = new ResizeObserver(onResize);
    ro.observe(stage);
  }

  // Theme & optical grid changes invalidate cached plate textures and update shader rim tint
  document.addEventListener("portfolio:theme-change", e => {
    const isDark = e.detail?.theme === "dark" || root.dataset.theme === "dark";
    clearSnapshotCache();
    if (material && material.uniforms.uDarkMode) {
      material.uniforms.uDarkMode.value = isDark ? 1 : 0;
    }
  });

  document.addEventListener("switch:change", e => {
    const targetId = e.detail?.id || e.target?.id;
    if (targetId === "bench-grid-switch") {
      clearSnapshotCache();
    }
  });

  // Boundary-aware wheel handler (same-direction inertia lock, instant opposite reversal)
  function normalizeWheelDeltaY(e) {
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= window.innerHeight;
    return dy;
  }

  function onWheel(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const target = e.target instanceof Element ? e.target : null;
    if (target && target.closest("input, textarea, select, [data-origin-panel]:not([hidden]), .menu-panel")) {
      return;
    }

    const dy = normalizeWheelDeltaY(e);
    if (Math.abs(dy) < 0.5) return;

    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.6 && Math.abs(e.deltaY) < 6) {
      return;
    }

    const scroller = currentPlate?.querySelector(".glass-plate-scroll");
    if (scroller && scroller.scrollHeight > scroller.clientHeight + SCROLL_EPSILON) {
      if (dy > 0 && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - SCROLL_EPSILON) {
        accumDelta = 0;
        return;
      }
      if (dy < 0 && scroller.scrollTop > SCROLL_EPSILON) {
        accumDelta = 0;
        return;
      }
    }

    e.preventDefault();

    const dir = dy > 0 ? 1 : -1;
    const now = performance.now();

    // Only lock SAME direction so opposite-direction reversal is instant
    if (dir === wheelLockDir && now < wheelLockUntil) {
      accumDelta = 0;
      return;
    }

    // Immediate reset on direction flip or pause
    if (now - lastWheelTs > WHEEL_PAUSE_RESET_MS || (accumDelta !== 0 && Math.sign(accumDelta) !== dir)) {
      accumDelta = 0;
    }

    lastWheelTs = now;
    accumDelta += dy;

    if (Math.abs(accumDelta) >= WHEEL_THRESHOLD) {
      accumDelta = 0;
      visiblePlates = getVisiblePlates();
      const nextIdx = currentIndex + dir;
      if (nextIdx >= 0 && nextIdx < visiblePlates.length) {
        wheelLockDir = dir;
        wheelLockUntil = now + SAME_DIR_LOCK_MS;
        goToPlate(nextIdx);
      }
    }
  }

  window.addEventListener("wheel", onWheel, { passive: false });

  // Touch swipe handler (outside interactive 3D/2D canvases)
  stage.addEventListener(
    "touchstart",
    e => {
      if (e.touches.length !== 1) {
        touchState = null;
        return;
      }
      const target = e.target instanceof Element ? e.target : null;
      if (
        target &&
        target.closest(
          ".stage-canvas, #scan, .project-stage-canvas, input, textarea, select, [data-origin-panel]:not([hidden]), .menu-panel"
        )
      ) {
        touchState = null;
        return;
      }

      const t = e.touches[0];
      const scroller = currentPlate?.querySelector(".glass-plate-scroll");
      const scrollable = Boolean(scroller && scroller.scrollHeight > scroller.clientHeight + SCROLL_EPSILON);
      const atTop = !scrollable || scroller.scrollTop <= SCROLL_EPSILON;
      const atBottom =
        !scrollable || scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - SCROLL_EPSILON;

      touchState = {
        x: t.clientX,
        y: t.clientY,
        time: performance.now(),
        atTop,
        atBottom,
      };
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchend",
    e => {
      if (!touchState || !e.changedTouches.length) {
        touchState = null;
        return;
      }
      const start = touchState;
      touchState = null;

      const now = performance.now();
      const elapsed = Math.max(1, now - start.time);
      if (elapsed > SWIPE_MAX_DURATION_MS) return;

      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const vx = absX / elapsed;
      const vy = absY / elapsed;

      let dir = 0;
      const horizTrigger = absX >= SWIPE_DISTANCE_PX || (vx >= SWIPE_VELOCITY_PX_MS && absX >= SWIPE_MIN_FLICK_PX);
      const vertTrigger = absY >= SWIPE_DISTANCE_PX || (vy >= SWIPE_VELOCITY_PX_MS && absY >= SWIPE_MIN_FLICK_PX);

      if (horizTrigger && absX > absY * 1.25) {
        dir = dx < 0 ? 1 : -1;
      } else if (vertTrigger && absY > absX * 1.25) {
        const scroller = currentPlate?.querySelector(".glass-plate-scroll");
        const scrollable = Boolean(scroller && scroller.scrollHeight > scroller.clientHeight + SCROLL_EPSILON);
        const nowAtTop = !scrollable || scroller.scrollTop <= SCROLL_EPSILON;
        const nowAtBottom =
          !scrollable || scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - SCROLL_EPSILON;

        if (dy < 0 && start.atBottom && nowAtBottom) {
          dir = 1;
        } else if (dy > 0 && start.atTop && nowAtTop) {
          dir = -1;
        }
      }

      if (dir !== 0) {
        visiblePlates = getVisiblePlates();
        const nextIdx = currentIndex + dir;
        if (nextIdx >= 0 && nextIdx < visiblePlates.length) {
          goToPlate(nextIdx);
        }
      }
    },
    { passive: true }
  );

  stage.addEventListener("touchcancel", () => {
    touchState = null;
  }, { passive: true });

  // Button, dots, and keyboard navigation
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      goToPlate(currentIndex - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      goToPlate(currentIndex + 1);
    });
  }

  if (dotsEl) {
    dotsEl.addEventListener("click", e => {
      const target = e.target instanceof Element ? e.target.closest(".plate-dot[data-plate-dot]") : null;
      if (!target) return;
      const idx = Number.parseInt(target.dataset.plateDot || "", 10);
      if (Number.isInteger(idx)) {
        goToPlate(idx);
      }
    });
  }

  document.addEventListener("keydown", e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;

    const activeEl = document.activeElement;
    if (
      activeEl instanceof Element &&
      (activeEl.tagName === "INPUT" ||
        activeEl.tagName === "TEXTAREA" ||
        activeEl.tagName === "SELECT" ||
        activeEl.isContentEditable)
    ) {
      return;
    }

    visiblePlates = getVisiblePlates();
    if (!visiblePlates.length) return;

    let targetIdx = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "PageDown") {
      targetIdx = currentIndex + 1;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "PageUp") {
      targetIdx = currentIndex - 1;
    } else if (e.key === "Home") {
      targetIdx = 0;
    } else if (e.key === "End") {
      targetIdx = visiblePlates.length - 1;
    }

    if (targetIdx === null) return;

    e.preventDefault();
    const clamped = clamp(targetIdx, 0, visiblePlates.length - 1);
    if (clamped !== currentIndex) {
      goToPlate(clamped);
    }
  });

  // Capture-phase #anchor interceptor (ahead of script.js) + hash sync
  function closeOpenHeaderMenus() {
    const mobileMenu = document.querySelector("details.menu");
    if (mobileMenu && mobileMenu.open) {
      mobileMenu.open = false;
      const summary = mobileMenu.querySelector("summary");
      if (summary) summary.setAttribute("aria-expanded", "false");
    }

    document.querySelectorAll("[data-origin-menu]").forEach(menu => {
      const panel = menu.querySelector("[data-origin-panel]");
      const trigger = menu.querySelector("[data-origin-trigger]");
      if (!panel || panel.hidden) return;
      if (trigger && trigger.getAttribute("aria-expanded") === "true") {
        trigger.click();
      } else {
        panel.hidden = true;
        if (trigger) trigger.setAttribute("aria-expanded", "false");
      }
    });
  }

  document.addEventListener(
    "click",
    e => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;

      visiblePlates = getVisiblePlates();
      const idx = resolvePlateForHash(href);
      if (idx === -1) return;

      e.preventDefault();
      e.stopPropagation();

      closeOpenHeaderMenus();
      goToPlate(idx);

      try {
        if (window.location.hash !== href) {
          history.pushState(null, "", href);
        }
      } catch {
        // Ignore history restrictions on non-standard origins
      }
    },
    true
  );

  window.addEventListener("hashchange", () => {
    visiblePlates = getVisiblePlates();
    const idx = window.location.hash ? resolvePlateForHash(window.location.hash) : 0;
    if (idx !== -1 && idx !== currentIndex) {
      goToPlate(idx);
    }
  });

  // Initial mount: honor URL hash if valid, keep active plate on top immediately,
  // park non-current plates after 2 rAF frames so Three.js / 2D canvases measure real sizes.
  const initialHashIdx = window.location.hash ? resolvePlateForHash(window.location.hash) : -1;
  if (initialHashIdx > 0 && initialHashIdx < visiblePlates.length) {
    currentIndex = initialHashIdx;
    currentPlate = visiblePlates[initialHashIdx];
  } else {
    currentIndex = 0;
    currentPlate = visiblePlates[0] || null;
  }

  if (currentPlate) {
    currentPlate.classList.add("is-current");
  }
  rebuildDots();
  syncControlsUI();

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      visiblePlates = getVisiblePlates();
      if (!currentPlate || currentPlate.hidden) {
        currentIndex = 0;
        currentPlate = visiblePlates[0] || null;
      } else {
        currentIndex = visiblePlates.indexOf(currentPlate);
      }
      if (!transition && currentPlate) {
        syncRendererSize();
        settleToPlate(currentPlate);
        rebuildDots();
        syncControlsUI();
        wakePlate(currentPlate);
        triggerPlateTextPop(currentPlate, { baseDelayMs: 40 });
      }
    });
  });

  // Public API handle (with PortfolioBook compatibility alias)
  const api = Object.freeze({
    goToPlate(targetIdx, options) {
      return goToPlate(targetIdx, options);
    },
    goToPage(targetIdx, options) {
      return goToPlate(targetIdx, options);
    },
    getCurrentIndex() {
      return currentIndex;
    },
    getPlateCount() {
      return getVisiblePlates().length;
    },
    getPageCount() {
      return getVisiblePlates().length;
    },
    getState() {
      return {
        currentIndex,
        plateCount: getVisiblePlates().length,
        isTransitioning: Boolean(transition),
        mode: transition ? transition.mode : "idle",
        progress: transition ? transition.progress : 0,
        webglActive: webglAvailable && !webglContextLost,
        shardCount: geometry?.userData?.shardCount || 0,
        darkMode: root.dataset.theme === "dark",
        reducedMotion: prefersReducedMotion(),
        cacheSize: snapshotCache.size,
        lastTextPopCount,
      };
    },
  });

  window.PortfolioShatter = api;
  window.PortfolioBook = api;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initGlassShatter, { once: true });
} else {
  initGlassShatter();
}
