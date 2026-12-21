// Interactive 2D algorithmic instrument visuals for the Projects section:
// Fig. P1 — RAG From Scratch (2.5D 384-D manifold, iso-cosine field, optical fibers & 32-bar L2 signature)
// Fig. P2 — TRIDENT (Force-spring NetworkX fraud graph, cubic S-curves, signal comets & containment capsule)
// Fig. P3 — Portfolio.Ai (60fps sub-tick Catmull-Rom OU tape, spring L2 depth bars & cross-mode transition)

const TOKENS = Object.freeze({
  sunken: "#090b0d",
  raised: "#15181d",
  ink: "#eeece6",
  ink2: "#b3b7bf",
  ink3: "#8a909a",
  accent: "#cf6734",
  accentInk: "#ea9264",
  cream: "#f7e9c8",
  line: "rgba(238, 236, 230, 0.08)",
  lineStrong: "rgba(238, 236, 230, 0.16)",
  accentSoft: "rgba(207, 103, 52, 0.14)",
});

const FONT_MONO = '"IBM Plex Mono", ui-monospace, monospace';

const reduceMotionQuery =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

function isReducedMotion() {
  return Boolean(reduceMotionQuery && reduceMotionQuery.matches);
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function setReadout(el, text) {
  if (el && el.textContent !== text) {
    el.textContent = text;
  }
}

function createPrng(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleGaussian(rng) {
  const u = Math.max(rng(), 1e-9);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function paintChromaticChamber(ctx, width, height, topColor, bottomColor, glows) {
  const bg = ctx.createLinearGradient(0, 0, width * 0.25, height);
  bg.addColorStop(0, topColor);
  bg.addColorStop(1, bottomColor);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < glows.length; i++) {
    const g = glows[i];
    const cx = width * g.x;
    const cy = height * g.y;
    const r = Math.max(width, height) * g.r;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, g.color);
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawMicroPill(ctx, text, anchorX, centerY, opts = {}) {
  const fontSize = opts.fontSize ?? 10;
  const weight = opts.fontWeight ?? 400;
  const padX = opts.padX ?? 5;
  const padY = opts.padY ?? 2.5;
  const align = opts.align ?? "left";
  const maxWidth = opts.canvasWidth ?? Infinity;

  ctx.font = `${weight} ${fontSize}px ${FONT_MONO}`;
  const textW = ctx.measureText(text).width;
  const boxW = textW + padX * 2;
  const boxH = fontSize + padY * 2 + 1;

  let boxX = anchorX;
  if (align === "center") boxX = anchorX - boxW * 0.5;
  else if (align === "right") boxX = anchorX - boxW;

  if (Number.isFinite(maxWidth)) {
    boxX = clamp(boxX, 3, Math.max(3, maxWidth - boxW - 3));
  }
  const boxY = centerY - boxH * 0.5;

  traceRoundedRect(ctx, boxX, boxY, boxW, boxH, opts.radius ?? 3.5);
  ctx.fillStyle = opts.bg ?? "rgba(7, 10, 18, 0.9)";
  ctx.fill();

  const borderColor = opts.border ?? "rgba(238, 236, 230, 0.14)";
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = opts.color ?? TOKENS.ink2;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, boxX + padX, centerY + 0.5);
  ctx.textBaseline = "alphabetic";
}

function evalQuadX(x0, cx, x1, t) {
  const u = 1 - t;
  return u * u * x0 + 2 * u * t * cx + t * t * x1;
}

function evalQuadY(y0, cy, y1, t) {
  const u = 1 - t;
  return u * u * y0 + 2 * u * t * cy + t * t * y1;
}

function evalCubicX(x0, cx0, cx1, x1, t) {
  const u = 1 - t;
  return u * u * u * x0 + 3 * u * u * t * cx0 + 3 * u * t * t * cx1 + t * t * t * x1;
}

function evalCubicY(y0, cy0, cy1, y1, t) {
  const u = 1 - t;
  return u * u * u * y0 + 3 * u * u * t * cy0 + 3 * u * t * t * cy1 + t * t * t * y1;
}

/**
 * Shared HiDPI 2D canvas stage controller with ResizeObserver,
 * IntersectionObserver, visibilitychange, and reduced-motion lifecycle.
 */
function createCanvasStage(canvasEl, options = {}) {
  if (!canvasEl || typeof window === "undefined") return null;
  const ctx = canvasEl.getContext("2d");
  if (!ctx) return null;

  const frameEl = canvasEl.closest(".project-stage-frame") || canvasEl.parentElement;
  const heightCssOpt = options.heightCss ?? 260;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let isVisible = true;
  let isDocHidden = Boolean(document.hidden);
  let isDisposed = false;
  let rafId = 0;
  let singleRafId = 0;
  let lastTimeMs = null;
  let loopFn = null;

  function computeSize() {
    const frameW = frameEl ? frameEl.clientWidth : 0;
    const canvasRect = canvasEl.getBoundingClientRect();
    const w = Math.round(canvasRect.width || frameW || 0);
    if (w <= 0) return { w: 0, h: 0 };
    const rawH = typeof heightCssOpt === "function" ? heightCssOpt(w) : heightCssOpt;
    const h = Math.max(180, Math.round(rawH));
    return { w, h };
  }

  function resize() {
    if (isDisposed) return false;
    const { w, h } = computeSize();
    if (w <= 0 || h <= 0) return false;

    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextPixelW = Math.round(w * nextDpr);
    const nextPixelH = Math.round(h * nextDpr);

    if (
      width !== w ||
      height !== h ||
      dpr !== nextDpr ||
      canvasEl.width !== nextPixelW ||
      canvasEl.height !== nextPixelH
    ) {
      width = w;
      height = h;
      dpr = nextDpr;
      canvasEl.style.height = `${h}px`;
      canvasEl.width = nextPixelW;
      canvasEl.height = nextPixelH;
    }
    return true;
  }

  function renderFrame(dt = 0, now = performance.now()) {
    if (isDisposed || width <= 0 || height <= 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (typeof options.onDraw === "function") {
      options.onDraw(ctx, { width, height, dpr, dt, now, reduced: isReducedMotion() });
    }
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTimeMs = null;
  }

  function drawOnce() {
    if (isDisposed) return;
    if (width <= 0 && !resize()) return;
    if (rafId || singleRafId) return;
    singleRafId = window.requestAnimationFrame((now) => {
      singleRafId = 0;
      if (!isDisposed) renderFrame(0, now);
    });
  }

  function tick(now) {
    rafId = 0;
    if (isDisposed || !isVisible || isDocHidden || isReducedMotion() || !loopFn) {
      lastTimeMs = null;
      return;
    }
    if (lastTimeMs === null) lastTimeMs = now;
    const dt = Math.min(Math.max((now - lastTimeMs) / 1000, 0), 0.1);
    lastTimeMs = now;

    if (width <= 0) resize();
    const keepRunning = loopFn(dt, now);
    if (width > 0 && height > 0) {
      renderFrame(dt, now);
    }
    if (keepRunning !== false && !isDisposed && isVisible && !isDocHidden && !isReducedMotion()) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      lastTimeMs = null;
    }
  }

  function startLoop(fn) {
    if (typeof fn === "function") loopFn = fn;
    if (isDisposed) return;
    if (isReducedMotion()) {
      stopLoop();
      drawOnce();
      return;
    }
    if (!isVisible || isDocHidden || !loopFn) return;
    if (singleRafId) {
      window.cancelAnimationFrame(singleRafId);
      singleRafId = 0;
    }
    if (!rafId) {
      lastTimeMs = null;
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function getPointerCoords(e) {
    const rect = canvasEl.getBoundingClientRect();
    const w = rect.width || width || 1;
    const h = rect.height || height || 1;
    return {
      x: ((e.clientX - rect.left) / w) * width,
      y: ((e.clientY - rect.top) / h) * height,
      clientX: e.clientX,
      clientY: e.clientY,
      pointerType: e.pointerType || "mouse",
      width,
      height,
    };
  }

  const onPointerMove = (e) => {
    if (isDisposed || width <= 0) return;
    options.onPointerMove?.(getPointerCoords(e), e);
  };
  const onPointerDown = (e) => {
    if (isDisposed || width <= 0) return;
    options.onPointerDown?.(getPointerCoords(e), e);
  };
  const onPointerUp = (e) => {
    if (isDisposed || width <= 0) return;
    options.onPointerUp?.(getPointerCoords(e), e);
  };
  const onPointerLeave = (e) => {
    if (isDisposed) return;
    options.onPointerLeave?.(e);
  };

  canvasEl.addEventListener("pointermove", onPointerMove);
  canvasEl.addEventListener("pointerdown", onPointerDown);
  canvasEl.addEventListener("pointerup", onPointerUp);
  canvasEl.addEventListener("pointerleave", onPointerLeave);
  canvasEl.addEventListener("pointercancel", onPointerLeave);

  let resizeObserver = null;
  if (typeof window.ResizeObserver === "function" && frameEl) {
    resizeObserver = new window.ResizeObserver(() => {
      if (resize()) {
        if (!rafId) drawOnce();
      }
    });
    resizeObserver.observe(frameEl);
  }
  const onWindowResize = () => {
    if (resize() && !rafId) drawOnce();
  };
  window.addEventListener("resize", onWindowResize, { passive: true });

  let intersectionObserver = null;
  if (typeof window.IntersectionObserver === "function") {
    intersectionObserver = new window.IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        const nextVisible = Boolean(entry && (entry.isIntersecting || entry.intersectionRatio > 0));
        if (nextVisible !== isVisible) {
          isVisible = nextVisible;
          if (isVisible) {
            resize();
            if (loopFn && !isReducedMotion() && !isDocHidden) {
              startLoop(loopFn);
            } else {
              drawOnce();
            }
          } else {
            stopLoop();
          }
        }
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(frameEl || canvasEl);
  }

  const onVisibilityChange = () => {
    isDocHidden = Boolean(document.hidden);
    if (isDocHidden) {
      stopLoop();
    } else if (isVisible) {
      if (loopFn && !isReducedMotion()) {
        startLoop(loopFn);
      } else {
        drawOnce();
      }
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  const onReducedMotionChange = () => {
    if (isReducedMotion()) {
      stopLoop();
      drawOnce();
    } else if (loopFn && isVisible && !isDocHidden) {
      startLoop(loopFn);
    }
  };
  if (reduceMotionQuery && typeof reduceMotionQuery.addEventListener === "function") {
    reduceMotionQuery.addEventListener("change", onReducedMotionChange);
  }

  resize();
  drawOnce();

  return {
    getSize: () => ({ width, height }),
    drawOnce,
    startLoop,
    stopLoop,
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      stopLoop();
      if (singleRafId) {
        window.cancelAnimationFrame(singleRafId);
        singleRafId = 0;
      }
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("resize", onWindowResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (reduceMotionQuery && typeof reduceMotionQuery.removeEventListener === "function") {
        reduceMotionQuery.removeEventListener("change", onReducedMotionChange);
      }
      canvasEl.removeEventListener("pointermove", onPointerMove);
      canvasEl.removeEventListener("pointerdown", onPointerDown);
      canvasEl.removeEventListener("pointerup", onPointerUp);
      canvasEl.removeEventListener("pointerleave", onPointerLeave);
      canvasEl.removeEventListener("pointercancel", onPointerLeave);
    },
  };
}

// ============================================================================
// Fig. P1 — RAG From Scratch
// ============================================================================
function initRagVisual() {
  const figure = document.getElementById("rag-figure");
  const canvas = document.getElementById("rag-canvas");
  if (!figure || !canvas) return null;

  const readout = document.getElementById("rag-readout");
  const runBtn = document.getElementById("rag-run-btn");
  const resultsList = document.getElementById("rag-results-list");
  const tabs = [...figure.querySelectorAll(".segmented button[data-rag-query]")];

  const QUERIES = [
    {
      id: 0,
      label: "THz subsurface void diffraction",
      centroid: { x: 0.27, y: 0.31 },
      latencyMs: 14.2,
      matches: [
        {
          nodeId: 14,
          cos: 0.918,
          tokStart: 256,
          tokEnd: 384,
          text: "Dual-band 350/500 GHz fusion resolves subsurface voids.",
        },
        {
          nodeId: 19,
          cos: 0.884,
          tokStart: 320,
          tokEnd: 448,
          text: "Interior-median scaling masks edge scatter on 46 mm slabs.",
        },
        {
          nodeId: 7,
          cos: 0.861,
          tokStart: 128,
          tokEnd: 256,
          text: "Beam-deconvolution holds localization error to 1.0 mm.",
        },
      ],
    },
    {
      id: 1,
      label: "Vectorized NumPy cosine store",
      centroid: { x: 0.64, y: 0.35 },
      latencyMs: 11.6,
      matches: [
        {
          nodeId: 3,
          cos: 0.934,
          tokStart: 64,
          tokEnd: 192,
          text: "L2-normalized float32 dot ranks 384-D vectors in 0.42 ms.",
        },
        {
          nodeId: 11,
          cos: 0.897,
          tokStart: 192,
          tokEnd: 320,
          text: "Contiguous NumPy matrix avoids Python loop overhead.",
        },
        {
          nodeId: 22,
          cos: 0.852,
          tokStart: 384,
          tokEnd: 512,
          text: "Top-k argpartition selects spans before exact rank sort.",
        },
      ],
    },
    {
      id: 2,
      label: "Strict context grounding guard",
      centroid: { x: 0.48, y: 0.63 },
      latencyMs: 12.8,
      matches: [
        {
          nodeId: 24,
          cos: 0.926,
          tokStart: 384,
          tokEnd: 512,
          text: "Grounding gate abstains when cosine support falls below 0.78.",
        },
        {
          nodeId: 8,
          cos: 0.891,
          tokStart: 128,
          tokEnd: 256,
          text: "Every generated claim binds to [chunk, token_span] evidence.",
        },
        {
          nodeId: 16,
          cos: 0.848,
          tokStart: 256,
          tokEnd: 384,
          text: "Zero-hallucination filter checks span overlap with context.",
        },
      ],
    },
  ];

  // 7 overlapping sliding windows across 512 tokens (128-tok window, 64-tok overlap)
  const TOKEN_WINDOWS = [
    { idx: 0, start: 0, end: 128, row: 0 },
    { idx: 1, start: 64, end: 192, row: 1 },
    { idx: 2, start: 128, end: 256, row: 0 },
    { idx: 3, start: 192, end: 320, row: 1 },
    { idx: 4, start: 256, end: 384, row: 0 },
    { idx: 5, start: 320, end: 448, row: 1 },
    { idx: 6, start: 384, end: 512, row: 0 },
  ];

  // Deterministic 28-node 384-D projection grouped into 3 semantic clusters
  // (Cluster 1 positioned clear of top-right 32-bar L2 signature barcode)
  const rng = createPrng(202604);
  const CLUSTER_CENTERS = [
    { x: 0.27, y: 0.31, label: "THz / Physics", labelBelow: false },
    { x: 0.64, y: 0.35, label: "NumPy / Store", labelBelow: false },
    { x: 0.48, y: 0.63, label: "Grounding / Eval", labelBelow: true },
  ];

  const MATCH_CLUSTER_MAP = new Map([
    [14, { cluster: 0, tokStart: 256, tokEnd: 384 }],
    [19, { cluster: 0, tokStart: 320, tokEnd: 448 }],
    [7, { cluster: 0, tokStart: 128, tokEnd: 256 }],
    [3, { cluster: 1, tokStart: 64, tokEnd: 192 }],
    [11, { cluster: 1, tokStart: 192, tokEnd: 320 }],
    [22, { cluster: 1, tokStart: 384, tokEnd: 512 }],
    [24, { cluster: 2, tokStart: 384, tokEnd: 512 }],
    [8, { cluster: 2, tokStart: 128, tokEnd: 256 }],
    [16, { cluster: 2, tokStart: 256, tokEnd: 384 }],
  ]);

  // Precompute deterministic 32-bar L2 embedding signatures for the 3 query centroids
  const SIG_BARS = 32;
  const querySignatures = QUERIES.map((_, qIdx) => {
    const arr = new Float32Array(SIG_BARS);
    let normSq = 0;
    for (let b = 0; b < SIG_BARS; b++) {
      const harmonic = Math.sin((b + 1) * (0.55 + qIdx * 0.41)) * 0.65;
      const v = harmonic + (rng() - 0.5) * 0.9;
      arr[b] = v;
      normSq += v * v;
    }
    const scale = 1 / Math.max(0.25, Math.sqrt(normSq / SIG_BARS) * 1.45);
    for (let b = 0; b < SIG_BARS; b++) arr[b] = clamp(arr[b] * scale, -1, 1);
    return arr;
  });

  const nodes = [];
  for (let i = 0; i < 28; i++) {
    const preset = MATCH_CLUSTER_MAP.get(i);
    const cluster = preset ? preset.cluster : i % 3;
    const center = CLUSTER_CENTERS[cluster];
    const angle = rng() * Math.PI * 2;
    const rad = 0.042 + rng() * 0.082;
    const nx = clamp(center.x + Math.cos(angle) * rad * 1.12, 0.11, 0.78);
    const ny = clamp(center.y + Math.sin(angle) * rad * 0.90, 0.15, 0.77);

    const win = TOKEN_WINDOWS[i % TOKEN_WINDOWS.length];
    const tokStart = preset ? preset.tokStart : win.start;
    const tokEnd = preset ? preset.tokEnd : win.end;
    const winIdx = TOKEN_WINDOWS.findIndex((w) => w.start === tokStart && w.end === tokEnd);

    const cosByQuery = QUERIES.map((q) => {
      const m = q.matches.find((item) => item.nodeId === i);
      if (m) return m.cos;
      const dx = nx - q.centroid.x;
      const dy = ny - q.centroid.y;
      const dist = Math.hypot(dx, dy);
      return Number(clamp(0.79 - dist * 0.85 + (rng() - 0.5) * 0.04, 0.24, 0.77).toFixed(3));
    });

    // 32-bar L2 vector signature correlated with its cluster query signature
    const baseSig = querySignatures[cluster];
    const sig = new Float32Array(SIG_BARS);
    for (let b = 0; b < SIG_BARS; b++) {
      sig[b] = clamp(baseSig[b] * 0.74 + (rng() - 0.5) * 0.72, -1, 1);
    }

    nodes.push({
      id: i,
      cluster,
      nx,
      ny,
      tokStart,
      tokEnd,
      winIdx: winIdx >= 0 ? winIdx : i % TOKEN_WINDOWS.length,
      cosByQuery,
      sig,
      phaseA: rng() * Math.PI * 2,
      phaseB: rng() * Math.PI * 2,
      liveX: 0,
      liveY: 0,
      liveZ: 0,
    });
  }

  // Precompute intra-cluster k-NN (k = 2) proximity filaments
  const knnEdges = [];
  const seenPairs = new Set();
  nodes.forEach((a) => {
    const peers = nodes
      .filter((b) => b.id !== a.id && b.cluster === a.cluster)
      .map((b) => ({ id: b.id, d: Math.hypot(a.nx - b.nx, a.ny - b.ny) }))
      .sort((u, v) => u.d - v.d)
      .slice(0, 2);
    peers.forEach((p) => {
      const lo = Math.min(a.id, p.id);
      const hi = Math.max(a.id, p.id);
      const key = `${lo}:${hi}`;
      if (!seenPairs.has(key)) {
        seenPairs.add(key);
        knnEdges.push({ a: lo, b: hi, cluster: a.cluster });
      }
    });
  });

  const QUERY_ORIGIN = { x: 0.11, y: 0.72 };
  const initialTab = tabs.find((b) => b.getAttribute("aria-selected") === "true");
  let activeQueryIdx = Number(initialTab?.dataset.ragQuery ?? 0) || 0;
  if (!QUERIES[activeQueryIdx]) activeQueryIdx = 0;

  let fieldCenterX = QUERIES[activeQueryIdx].centroid.x;
  let fieldCenterY = QUERIES[activeQueryIdx].centroid.y;
  let rayAngle = Math.atan2(
    fieldCenterY - QUERY_ORIGIN.y,
    fieldCenterX - QUERY_ORIGIN.x
  );
  let targetRayAngle = rayAngle;
  let arcBlend = 1;
  let manifoldTime = 0;

  let hoveredNodeId = null;
  let pinnedNodeId = null;

  // Live 32-bar L2 spark-barcode display buffer
  const displaySig = new Float32Array(querySignatures[activeQueryIdx]);

  // 4-Stage benchmark choreography state
  let scanActive = false;
  let scanStageIndex = -1;
  let stageElapsedS = 0;
  let stageDurationS = 0.24;
  let benchmarkTimer = 0;

  function formatNodeId(id) {
    return String(id).padStart(2, "0");
  }

  function getTargetSignature() {
    const inspectId = pinnedNodeId ?? hoveredNodeId;
    if (inspectId !== null && nodes[inspectId]) {
      return nodes[inspectId].sig;
    }
    return querySignatures[activeQueryIdx];
  }

  function updateIdleReadout() {
    if (!readout) return;
    const q = QUERIES[activeQueryIdx];
    const inspectId = pinnedNodeId ?? hoveredNodeId;
    if (inspectId !== null) {
      const node = nodes[inspectId];
      const cos = node.cosByQuery[activeQueryIdx];
      setReadout(
        readout,
        `chunk #${formatNodeId(node.id)} · cos ${cos.toFixed(3)} · tok ${node.tokStart}–${node.tokEnd}`
      );
      return;
    }
    const topCos = q.matches[0].cos.toFixed(3);
    setReadout(readout, `384-D · 28 chunks · cos ${topCos}`);
  }

  function buildResultsFragment(queryIdx) {
    const q = QUERIES[queryIdx];
    const frag = document.createDocumentFragment();
    q.matches.forEach((m) => {
      const li = document.createElement("li");
      li.className = "rag-result-item";
      li.dataset.nodeId = String(m.nodeId);

      const meta = document.createElement("span");
      meta.className = "rag-result-meta";
      meta.textContent = `#${formatNodeId(m.nodeId)} · tok ${m.tokStart}–${m.tokEnd}`;

      const body = document.createElement("span");
      body.className = "rag-result-text";
      body.textContent = m.text;

      const score = document.createElement("span");
      score.className = "rag-result-score";
      score.textContent = `cos ${m.cos.toFixed(3)}`;

      li.append(meta, body, score);
      frag.appendChild(li);
    });
    return frag;
  }

  function renderResults(queryIdx, useHandoff = false) {
    if (!resultsList) return;
    if (useHandoff && window.PortfolioMotion?.handoff) {
      window.PortfolioMotion.handoff(resultsList, (target) => {
        target.replaceChildren(buildResultsFragment(queryIdx));
      });
    } else {
      resultsList.replaceChildren(buildResultsFragment(queryIdx));
    }
  }

  function updateNodeProjections(width, manifoldBottom, reduced) {
    const t = reduced ? 0 : manifoldTime;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const z = reduced
        ? Math.sin(n.phaseA) * 0.4
        : Math.sin(t * 0.9 + n.phaseA) * 0.65 + Math.cos(t * 0.55 + n.phaseB) * 0.35;
      const driftX = reduced ? 0 : Math.cos(t * 0.72 + n.phaseB) * 1.9;
      const driftY = reduced ? 0 : Math.sin(t * 0.64 + n.phaseA) * 1.6;
      n.liveX = n.nx * width + driftX;
      n.liveY = n.ny * manifoldBottom + driftY;
      n.liveZ = z;
    }
  }

  function drawSignatureBarcode(ctx, width, inspectId) {
    const compact = width < 480;
    const boxW = compact ? 96 : 122;
    const boxH = 38;
    const boxX = width - boxW - 12;
    const boxY = 10;

    ctx.save();
    traceRoundedRect(ctx, boxX, boxY, boxW, boxH, 5);
    ctx.fillStyle = "rgba(7, 11, 22, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(147, 197, 253, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = `400 9px ${FONT_MONO}`;
    ctx.fillStyle = inspectId !== null ? TOKENS.cream : TOKENS.ink3;
    ctx.textAlign = "left";
    const title =
      inspectId !== null ? `vec #${formatNodeId(inspectId)} · L2` : `q_vec · 384-D`;
    ctx.fillText(title, boxX + 6, boxY + 11);

    const innerX = boxX + 6;
    const innerW = boxW - 12;
    const midY = boxY + 25.5;
    const maxAmp = 9.5;
    const step = innerW / SIG_BARS;
    const barW = Math.max(1.2, step - 1.0);

    // Center zero datum hairline
    ctx.strokeStyle = "rgba(238, 236, 230, 0.09)";
    ctx.beginPath();
    ctx.moveTo(innerX, midY);
    ctx.lineTo(innerX + innerW, midY);
    ctx.stroke();

    for (let b = 0; b < SIG_BARS; b++) {
      const v = displaySig[b];
      const h = Math.max(1, Math.abs(v) * maxAmp);
      const bx = innerX + b * step;
      if (v >= 0) {
        ctx.fillStyle = Math.abs(v) > 0.62 ? TOKENS.cream : TOKENS.accentInk;
        ctx.fillRect(bx, midY - h, barW, h);
      } else {
        ctx.fillStyle = "rgba(179, 183, 191, 0.62)";
        ctx.fillRect(bx, midY, barW, h * 0.85);
      }
    }
    ctx.restore();
  }

  function drawStage(ctx, { width, height, reduced }) {
    const q = QUERIES[activeQueryIdx];
    const topIds = new Set(q.matches.map((m) => m.nodeId));
    const inspectId = pinnedNodeId ?? hoveredNodeId;
    const manifoldBottom = height - 68;
    const stageLocalT = clamp(stageElapsedS / Math.max(0.05, stageDurationS), 0, 1);

    updateNodeProjections(width, manifoldBottom, reduced);

    // Deep sapphire-obsidian chamber background + optical coordinate grid
    paintChromaticChamber(ctx, width, height, "#0d1528", "#090e1a", [
      { x: 0.24, y: 0.28, r: 0.52, color: "rgba(59, 130, 246, 0.14)" },
      { x: 0.78, y: 0.76, r: 0.46, color: "rgba(232, 166, 94, 0.10)" },
    ]);

    ctx.strokeStyle = "rgba(238, 236, 230, 0.04)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 24; x < width; x += 32) {
      ctx.moveTo(x + 0.5, 8);
      ctx.lineTo(x + 0.5, manifoldBottom - 4);
    }
    for (let y = 24; y < manifoldBottom - 4; y += 32) {
      ctx.moveTo(10, y + 0.5);
      ctx.lineTo(width - 10, y + 0.5);
    }
    ctx.stroke();

    // Cluster semantic hulls + labels (reserve rects for callout de-confliction)
    const reservedRects = [];
    CLUSTER_CENTERS.forEach((c, idx) => {
      const cx = c.x * width;
      const cy = c.y * manifoldBottom;
      const isClusterActive = idx === activeQueryIdx;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, width * 0.13, manifoldBottom * 0.20, 0, 0, Math.PI * 2);
      ctx.fillStyle = isClusterActive
        ? "rgba(207, 103, 52, 0.055)"
        : "rgba(238, 236, 230, 0.016)";
      ctx.fill();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = isClusterActive
        ? "rgba(234, 146, 100, 0.24)"
        : "rgba(238, 236, 230, 0.07)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.font = `400 9.5px ${FONT_MONO}`;
      ctx.fillStyle = isClusterActive ? TOKENS.accentInk : "rgba(138, 144, 154, 0.78)";
      ctx.textAlign = "center";
      const labelY = c.labelBelow
        ? Math.min(manifoldBottom - 7, cy + manifoldBottom * 0.22 + 9)
        : Math.max(14, cy - manifoldBottom * 0.22);
      ctx.fillText(c.label, cx, labelY);
      const labelW = ctx.measureText(c.label).width;
      reservedRects.push({
        x0: cx - labelW * 0.5 - 4,
        x1: cx + labelW * 0.5 + 4,
        y0: labelY - 10,
        y1: labelY + 4,
      });
    });

    // Intra-cluster k-NN proximity filaments (2.5D manifold mesh)
    knnEdges.forEach((edge) => {
      const a = nodes[edge.a];
      const b = nodes[edge.b];
      const isActiveCluster = edge.cluster === activeQueryIdx;
      const depthAlpha = 0.055 + (a.liveZ + b.liveZ + 2) * 0.015;
      ctx.strokeStyle = isActiveCluster
        ? `rgba(234, 146, 100, ${(depthAlpha * 1.65).toFixed(3)})`
        : `rgba(238, 236, 230, ${depthAlpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.liveX, a.liveY);
      ctx.lineTo(b.liveX, b.liveY);
      ctx.stroke();
    });

    // Gliding Iso-Cosine Contour Field (cos 0.90 & cos 0.85) around active query centroid
    const ox = QUERY_ORIGIN.x * width;
    const oy = QUERY_ORIGIN.y * manifoldBottom;
    const fx = fieldCenterX * width;
    const fy = fieldCenterY * manifoldBottom;
    const fieldTilt = Math.atan2(fy - oy, fx - ox);

    [
      { rx: width * 0.068, ry: manifoldBottom * 0.11, tag: "0.90", alpha: 0.34 },
      { rx: width * 0.115, ry: manifoldBottom * 0.18, tag: "0.85", alpha: 0.19 },
    ].forEach((iso) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(fieldTilt);
      ctx.beginPath();
      ctx.ellipse(0, 0, iso.rx, iso.ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(234, 146, 100, ${iso.alpha})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Anchor cosine ring tags along the clear bottom centerline with subtle backdrop
      const tagX = fx;
      const tagY = clamp(fy + iso.ry, 14, manifoldBottom - 16);
      ctx.save();
      ctx.font = `400 8.5px ${FONT_MONO}`;
      const tagW = ctx.measureText(iso.tag).width;
      const padX = 3;
      const padY = 1.5;
      traceRoundedRect(ctx, tagX - tagW * 0.5 - padX, tagY - 5 - padY, tagW + padX * 2, 10 + padY * 2, 2.5);
      ctx.fillStyle = "rgba(9, 14, 26, 0.86)";
      ctx.fill();
      ctx.fillStyle = "rgba(234, 146, 100, 0.82)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(iso.tag, tagX, tagY + 0.5);
      ctx.restore();

      reservedRects.push({
        x0: tagX - tagW * 0.5 - padX - 2,
        x1: tagX + tagW * 0.5 + padX + 2,
        y0: tagY - 7,
        y1: tagY + 7,
      });
    });

    // Bottom sliding-window token strip geometry (precomputed so optical fibers couple cleanly)
    const stripTop = manifoldBottom + 4;
    const padX = 16;
    const trackW = Math.max(120, width - padX * 2);
    const windowRects = TOKEN_WINDOWS.map((w) => {
      const x0 = padX + (w.start / 512) * trackW;
      const x1 = padX + (w.end / 512) * trackW;
      const y = stripTop + 23 + w.row * 14;
      return { ...w, x0, x1, y, cx: (x0 + x1) * 0.5 };
    });

    // Optical Fiber Token-to-Manifold Coupling (top-3 + inspected node + Stage 1 ascending pulses)
    const inspectNode = inspectId !== null ? nodes[inspectId] : null;
    const coupledNodes =
      scanActive && scanStageIndex === 1
        ? nodes
        : nodes.filter((n) => topIds.has(n.id) || n.id === inspectId);

    coupledNodes.forEach((n) => {
      const wRect = windowRects[n.winIdx];
      if (!wRect) return;
      const sx = wRect.cx;
      const sy = wRect.y;
      const tx = n.liveX;
      const ty = n.liveY;
      const cy0 = sy - (sy - ty) * 0.46;
      const cy1 = ty + (sy - ty) * 0.42;
      const isInspect = n.id === inspectId;
      const isTop = topIds.has(n.id);

      if (isTop || isInspect || (scanActive && scanStageIndex === 1)) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(sx, cy0, tx, cy1, tx, ty);
        ctx.strokeStyle = isInspect
          ? "rgba(247, 233, 200, 0.46)"
          : isTop
          ? `rgba(234, 146, 100, ${(0.20 * arcBlend).toFixed(3)})`
          : "rgba(238, 236, 230, 0.07)";
        ctx.lineWidth = isInspect ? 1.35 : 1;
        ctx.stroke();

        // Stage 1: ascending embedding pulse from token window into 384-D node
        if (scanActive && scanStageIndex === 1) {
          const stagger = (n.id / 28) * 0.35;
          const pt = clamp((stageLocalT - stagger) / 0.65, 0, 1);
          if (pt > 0 && pt < 1) {
            const px = evalCubicX(sx, sx, tx, tx, pt);
            const py = evalCubicY(sy, cy0, cy1, ty, pt);
            ctx.beginPath();
            ctx.arc(px, py, isTop ? 2.6 : 1.8, 0, Math.PI * 2);
            ctx.fillStyle = isTop ? TOKENS.cream : TOKENS.accentInk;
            ctx.fill();
          }
        }
        ctx.restore();
      }
    });

    // Stage 2: Angular Cosine Radar Sweep from q_vec with soft copper sector gradient
    let radarLeadAngle = null;
    if (scanActive && scanStageIndex === 2) {
      const startAng = -1.35;
      const endAng = 0.22;
      radarLeadAngle = lerp(startAng, endAng, easeOutCubic(stageLocalT));
      const sectorSpan = 0.34;
      const radarR = Math.hypot(width, manifoldBottom) * 0.86;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, radarR, radarLeadAngle - sectorSpan, radarLeadAngle);
      ctx.closePath();
      const grad = ctx.createRadialGradient(ox, oy, 8, ox, oy, radarR);
      grad.addColorStop(0, "rgba(234, 146, 100, 0.24)");
      grad.addColorStop(0.7, "rgba(207, 103, 52, 0.09)");
      grad.addColorStop(1, "rgba(207, 103, 52, 0.0)");
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(radarLeadAngle) * radarR, oy + Math.sin(radarLeadAngle) * radarR);
      ctx.strokeStyle = "rgba(247, 233, 200, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Geodesic quadratic cosine arcs + traveling photon pulses to Top-3 matched chunks
    q.matches.forEach((m, rank) => {
      const node = nodes[m.nodeId];
      const nx = node.liveX;
      const ny = node.liveY;
      const mx = (ox + nx) * 0.5;
      const my = (oy + ny) * 0.5 - (16 + rank * 11);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(mx, my, nx, ny);
      ctx.strokeStyle =
        rank === 0
          ? `rgba(247, 233, 200, ${(0.76 * arcBlend).toFixed(3)})`
          : `rgba(234, 146, 100, ${((0.56 - rank * 0.12) * arcBlend).toFixed(3)})`;
      ctx.lineWidth = rank === 0 ? 1.65 : 1.2;
      ctx.stroke();

      // Traveling geodesic photon pulse along top-3 arc
      if (!reduced && (!scanActive || scanStageIndex >= 2)) {
        const pt = (manifoldTime * (0.48 - rank * 0.06) + rank * 0.31) % 1;
        const tailT = Math.max(0, pt - 0.09);
        const hx = evalQuadX(ox, mx, nx, pt);
        const hy = evalQuadY(oy, my, ny, pt);
        const tx = evalQuadX(ox, mx, nx, tailT);
        const ty = evalQuadY(oy, my, ny, tailT);

        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.strokeStyle = rank === 0 ? TOKENS.cream : TOKENS.accentInk;
        ctx.lineWidth = 2.0;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(hx, hy, rank === 0 ? 2.5 : 2.0, 0, Math.PI * 2);
        ctx.fillStyle = TOKENS.cream;
        ctx.fill();
      }
      ctx.restore();
    });

    // Copper query projection ray
    const rayLen = Math.hypot(fx - ox, fy - oy);
    const rx = ox + Math.cos(rayAngle) * rayLen;
    const ry = oy + Math.sin(rayAngle) * rayLen;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(rx, ry);
    ctx.strokeStyle = TOKENS.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.restore();

    // Query vector origin marker
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox, oy, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = TOKENS.cream;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ox, oy, 9.2, 0, Math.PI * 2);
    ctx.strokeStyle = TOKENS.accentInk;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    drawMicroPill(ctx, "q_vec", ox + 12, oy, {
      align: "left",
      fontSize: 9.5,
      fontWeight: 500,
      color: TOKENS.cream,
      border: "rgba(234, 146, 100, 0.35)",
      canvasWidth: width,
    });
    ctx.restore();

    // Draw all 28 projected chunk nodes (sorted back-to-front by 2.5D liveZ)
    const sortedNodes = [...nodes].sort((a, b) => a.liveZ - b.liveZ);
    const callouts = [];

    sortedNodes.forEach((node) => {
      const nx = node.liveX;
      const ny = node.liveY;
      const isTop = topIds.has(node.id);
      const isInspect = inspectId === node.id;

      let radarHit = false;
      if (radarLeadAngle !== null) {
        const nodeAng = Math.atan2(ny - oy, nx - ox);
        radarHit = Math.abs(nodeAng - radarLeadAngle) < 0.16;
      }

      const depthScale = 1 + node.liveZ * 0.22;
      let r = (isTop ? 5.0 : 3.3) * depthScale;
      if (isInspect) r = 6.2;

      if (isTop || isInspect || radarHit) {
        // Stage 3 contracting target lock ring on top-3
        const lockExtra =
          scanActive && scanStageIndex === 3 && isTop
            ? (1 - easeOutCubic(stageLocalT)) * 11
            : 0;
        ctx.beginPath();
        ctx.arc(nx, ny, r + 4.2 + lockExtra, 0, Math.PI * 2);
        ctx.strokeStyle = isInspect
          ? TOKENS.cream
          : radarHit
          ? "rgba(247, 233, 200, 0.78)"
          : "rgba(234, 146, 100, 0.52)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      const bgAlpha = clamp(0.36 + (node.liveZ + 1) * 0.22, 0.22, 0.78);
      ctx.beginPath();
      ctx.arc(nx, ny, r, 0, Math.PI * 2);
      ctx.fillStyle = isInspect
        ? TOKENS.cream
        : isTop
        ? TOKENS.accentInk
        : radarHit
        ? TOKENS.accent
        : `rgba(179, 183, 191, ${bgAlpha.toFixed(3)})`;
      ctx.fill();

      if (isTop || isInspect) {
        const rank = q.matches.findIndex((m) => m.nodeId === node.id);
        callouts.push({ node, isInspect, rank });
      }
    });

    // Reserve top-right L2 barcode box so callout pills never collide with it
    const barcodeW = width < 480 ? 96 : 122;
    reservedRects.push({
      x0: width - barcodeW - 16,
      x1: width,
      y0: 0,
      y1: 52,
    });
    // Reserve q_vec origin pill region
    reservedRects.push({
      x0: ox - 6,
      x1: ox + 58,
      y0: oy - 10,
      y1: oy + 10,
    });

    // Collision-free dark-pill rank callouts for Top-3 & inspected chunks
    callouts.sort((a, b) => a.node.liveY - b.node.liveY);
    const overlapsAny = (r) =>
      reservedRects.some(
        (prev) => r.x0 < prev.x1 && r.x1 > prev.x0 && r.y0 < prev.y1 && r.y1 > prev.y0
      );

    callouts.forEach(({ node, isInspect, rank }) => {
      const cos = node.cosByQuery[activeQueryIdx];
      const prefix = rank >= 0 ? `R${rank + 1} ` : "";
      const text = `${prefix}#${formatNodeId(node.id)} ${cos.toFixed(3)}`;

      ctx.font = `500 9.5px ${FONT_MONO}`;
      const pillW = ctx.measureText(text).width + 10;
      const pillH = 15.5;
      const minY = 14;
      const maxY = manifoldBottom - 11;

      const buildRect = (leftAligned, yCenter) => {
        const anchorX = leftAligned ? node.liveX - 11 : node.liveX + 11;
        const bx = clamp(
          leftAligned ? anchorX - pillW : anchorX,
          3,
          Math.max(3, width - pillW - 3)
        );
        return {
          leftAligned,
          anchorX,
          yCenter,
          x0: bx - 1,
          x1: bx + pillW + 1,
          y0: yCenter - pillH * 0.5 - 1,
          y1: yCenter + pillH * 0.5 + 1,
        };
      };

      const baseLeft =
        node.liveX > width * 0.62 || (node.liveX < fx - 32 && node.liveX - 11 - pillW > 2);
      const preferredOrder = [baseLeft, !baseLeft];
      let chosen = null;

      // Try preferred side near node Y, then alternate side, checking vertical shifts
      for (const leftSide of preferredOrder) {
        const baseY = clamp(node.liveY, minY, maxY);
        const offsets = [0, 18, -18, 36, -36, 54, -54, 72, -72];
        for (const dy of offsets) {
          const yCandidate = clamp(baseY + dy, minY, maxY);
          const rect = buildRect(leftSide, yCandidate);
          if (!overlapsAny(rect)) {
            chosen = rect;
            break;
          }
        }
        if (chosen) break;
      }

      if (!chosen) {
        chosen = buildRect(baseLeft, clamp(node.liveY, minY, maxY));
      }
      reservedRects.push(chosen);

      drawMicroPill(ctx, text, chosen.anchorX, chosen.yCenter, {
        align: chosen.leftAligned ? "right" : "left",
        fontSize: 9.5,
        fontWeight: 500,
        color: isInspect ? TOKENS.cream : rank === 0 ? TOKENS.cream : TOKENS.ink,
        border: isInspect
          ? "rgba(247, 233, 200, 0.55)"
          : "rgba(234, 146, 100, 0.36)",
        canvasWidth: width,
      });
    });

    // Top-right 32-Bar 384-D L2 Vector Signature Spark-Barcode
    drawSignatureBarcode(ctx, width, inspectId);

    // Bottom sliding-window token strip (512 tok · 64 overlap, rounded 8px capsules)
    ctx.strokeStyle = TOKENS.lineStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, stripTop + 0.5);
    ctx.lineTo(width - padX, stripTop + 0.5);
    ctx.stroke();

    ctx.font = `400 9.5px ${FONT_MONO}`;
    ctx.fillStyle = TOKENS.ink3;
    ctx.textAlign = "left";
    ctx.fillText("512 tok · 64 overlap", padX, stripTop + 14);

    ctx.textAlign = "right";
    const stageText =
      scanActive && scanStageIndex >= 0
        ? ["chunk 512t", "embed 384-D", "cosine scan", "top-3 grounded"][scanStageIndex]
        : `query ${activeQueryIdx + 1}/3`;
    ctx.fillStyle = scanActive ? TOKENS.accentInk : TOKENS.ink3;
    ctx.fillText(stageText, width - padX, stripTop + 14);

    const chunkSweepX =
      scanActive && scanStageIndex === 0 ? padX + stageLocalT * trackW : -1;

    windowRects.forEach((w) => {
      const matchesTop = q.matches.some(
        (m) => m.tokStart === w.start && m.tokEnd === w.end
      );
      const matchesInspect =
        inspectNode && inspectNode.tokStart === w.start && inspectNode.tokEnd === w.end;
      const sweptInStage0 =
        chunkSweepX >= 0 && chunkSweepX >= w.x0 && chunkSweepX <= w.x1 + 18;

      const capH = 8;
      const capY = w.y - capH * 0.5;
      const capW = Math.max(8, w.x1 - w.x0);

      traceRoundedRect(ctx, w.x0, capY, capW, capH, 4);
      ctx.fillStyle = matchesInspect
        ? "rgba(247, 233, 200, 0.24)"
        : sweptInStage0
        ? "rgba(234, 146, 100, 0.30)"
        : matchesTop
        ? "rgba(207, 103, 52, 0.22)"
        : "rgba(238, 236, 230, 0.045)";
      ctx.fill();

      ctx.strokeStyle = matchesInspect
        ? TOKENS.cream
        : sweptInStage0
        ? TOKENS.cream
        : matchesTop
        ? TOKENS.accentInk
        : "rgba(138, 144, 154, 0.36)";
      ctx.lineWidth = matchesInspect || matchesTop || sweptInStage0 ? 1.25 : 1;
      ctx.stroke();
    });

    // Stage 0 reading-head cursor sweeping across 0..512t windows
    if (chunkSweepX >= 0) {
      ctx.save();
      ctx.strokeStyle = TOKENS.cream;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(chunkSweepX, stripTop + 18);
      ctx.lineTo(chunkSweepX, stripTop + 46);
      ctx.stroke();
      ctx.restore();
    }

    // Token axis ticks (0, 256, 512t)
    ctx.font = `400 9px ${FONT_MONO}`;
    ctx.fillStyle = TOKENS.ink3;
    ctx.textAlign = "left";
    ctx.fillText("0", padX, stripTop + 58);
    ctx.textAlign = "center";
    ctx.fillText("256", padX + trackW * 0.5, stripTop + 58);
    ctx.textAlign = "right";
    ctx.fillText("512t", padX + trackW, stripTop + 58);
  }

  let stage = null;

  function stepAnimation(dt) {
    if (isReducedMotion()) return false;
    manifoldTime += dt;

    const q = QUERIES[activeQueryIdx];
    const centroidBlend = 1 - Math.exp(-8.5 * dt);
    fieldCenterX = lerp(fieldCenterX, q.centroid.x, centroidBlend);
    fieldCenterY = lerp(fieldCenterY, q.centroid.y, centroidBlend);

    // Smooth shortest-path rotation for the copper query projection ray
    let diff = targetRayAngle - rayAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 0.002) {
      rayAngle += diff * (1 - Math.exp(-11 * dt));
    } else {
      rayAngle = targetRayAngle;
    }

    if (arcBlend < 0.998) {
      arcBlend = Math.min(1, arcBlend + dt * 3.8);
    } else {
      arcBlend = 1;
    }

    // Smoothly lerp the 32-bar L2 vector signature spark-barcode
    const targetSig = getTargetSignature();
    const sigLerp = 1 - Math.exp(-14 * dt);
    for (let b = 0; b < SIG_BARS; b++) {
      displaySig[b] += (targetSig[b] - displaySig[b]) * sigLerp;
    }

    if (scanActive) {
      stageElapsedS += dt;
    }

    return true;
  }

  function syncSignatureImmediate() {
    const targetSig = getTargetSignature();
    for (let b = 0; b < SIG_BARS; b++) displaySig[b] = targetSig[b];
  }

  function selectQuery(idx, { animate = true } = {}) {
    if (!QUERIES[idx]) return;
    activeQueryIdx = idx;
    pinnedNodeId = null;

    tabs.forEach((btn) => {
      btn.setAttribute("aria-selected", String(Number(btn.dataset.ragQuery) === idx));
    });

    const q = QUERIES[idx];
    targetRayAngle = Math.atan2(
      q.centroid.y - QUERY_ORIGIN.y,
      q.centroid.x - QUERY_ORIGIN.x
    );

    if (isReducedMotion() || !animate) {
      fieldCenterX = q.centroid.x;
      fieldCenterY = q.centroid.y;
      rayAngle = targetRayAngle;
      arcBlend = 1;
      syncSignatureImmediate();
      stage?.drawOnce();
    } else {
      arcBlend = 0.18;
      stage?.startLoop(stepAnimation);
    }

    updateIdleReadout();
    renderResults(idx, animate);
  }

  function hitTestNode(px, py) {
    const { width, height } = stage.getSize();
    const manifoldBottom = height - 68;
    let bestId = null;
    let bestDist = 18;
    for (const node of nodes) {
      const nx = node.liveX || node.nx * width;
      const ny = node.liveY || node.ny * manifoldBottom;
      const d = Math.hypot(px - nx, py - ny);
      if (d < bestDist) {
        bestDist = d;
        bestId = node.id;
      }
    }
    return bestId;
  }

  stage = createCanvasStage(canvas, {
    heightCss: 260,
    onDraw: drawStage,
    onPointerMove: ({ x, y }) => {
      const hit = hitTestNode(x, y);
      canvas.style.cursor = hit !== null ? "pointer" : "crosshair";
      if (hit !== hoveredNodeId) {
        hoveredNodeId = hit;
        if (isReducedMotion()) syncSignatureImmediate();
        updateIdleReadout();
        stage.drawOnce();
      }
    },
    onPointerDown: ({ x, y }) => {
      const hit = hitTestNode(x, y);
      pinnedNodeId = hit === pinnedNodeId ? null : hit;
      if (isReducedMotion()) syncSignatureImmediate();
      updateIdleReadout();
      stage.drawOnce();
    },
    onPointerLeave: () => {
      if (hoveredNodeId !== null) {
        hoveredNodeId = null;
        if (isReducedMotion()) syncSignatureImmediate();
        updateIdleReadout();
        stage.drawOnce();
      }
    },
  });

  // Tab clicks + arrow-key navigation
  const onTabClick = (e) => {
    const idx = Number(e.currentTarget.dataset.ragQuery);
    selectQuery(idx, { animate: true });
  };
  const onTabKeydown = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const cur = tabs.indexOf(e.currentTarget);
    const next = tabs[(cur + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    selectQuery(Number(next.dataset.ragQuery), { animate: true });
  };
  tabs.forEach((btn) => {
    btn.addEventListener("click", onTabClick);
    btn.addEventListener("keydown", onTabKeydown);
  });

  // 4-Stage Benchmark Run Button
  let isBenchmarkRunning = false;
  const finishBenchmark = () => {
    scanActive = false;
    scanStageIndex = -1;
    isBenchmarkRunning = false;
    const q = QUERIES[activeQueryIdx];
    if (readout) {
      setReadout(readout, `384-D · ${q.latencyMs.toFixed(1)} ms · cos ${q.matches[0].cos.toFixed(3)}`);
    }
    renderResults(activeQueryIdx, true);
    stage?.drawOnce();
  };

  const onRunBenchmark = () => {
    if (isBenchmarkRunning || runBtn?.dataset.progressBusy === "1") return;
    isBenchmarkRunning = true;
    scanActive = !isReducedMotion();
    scanStageIndex = 0;
    stageElapsedS = 0;
    stageDurationS = 0.24;

    if (window.PortfolioMotion?.renderSkeletonRows && resultsList) {
      window.PortfolioMotion.renderSkeletonRows(resultsList, 3, "rag");
    }

    if (!isReducedMotion()) {
      stage?.startLoop(stepAnimation);
    }

    const enterStage = (idx, durMs, label) => {
      scanStageIndex = idx;
      stageElapsedS = 0;
      stageDurationS = durMs / 1000;
      setReadout(readout, label);
    };

    const stages = [
      {
        progress: 0.24,
        durationMs: 240,
        onStage: () => enterStage(0, 240, "stage 1/4 · chunking 512 tok · 64 overlap"),
      },
      {
        progress: 0.56,
        durationMs: 320,
        onStage: () => enterStage(1, 320, "stage 2/4 · embedding 384-D vectors"),
      },
      {
        progress: 0.86,
        durationMs: 360,
        onStage: () => enterStage(2, 360, "stage 3/4 · NumPy cosine scan (28×384)"),
      },
      {
        progress: 1.0,
        durationMs: 220,
        onStage: () => enterStage(3, 220, "stage 4/4 · top-3 grounded"),
      },
    ];

    if (window.PortfolioMotion?.runProgress && runBtn) {
      window.PortfolioMotion.runProgress(runBtn, stages, finishBenchmark);
    } else {
      let stepIdx = 0;
      const advance = () => {
        if (stepIdx >= stages.length) {
          finishBenchmark();
          return;
        }
        const st = stages[stepIdx++];
        st.onStage();
        benchmarkTimer = window.setTimeout(advance, isReducedMotion() ? 40 : st.durationMs);
      };
      advance();
    }
  };
  runBtn?.addEventListener("click", onRunBenchmark);

  // Initial mount
  renderResults(activeQueryIdx, false);
  updateIdleReadout();
  if (!isReducedMotion()) {
    stage?.startLoop(stepAnimation);
  }

  return {
    dispose() {
      if (benchmarkTimer) window.clearTimeout(benchmarkTimer);
      tabs.forEach((btn) => {
        btn.removeEventListener("click", onTabClick);
        btn.removeEventListener("keydown", onTabKeydown);
      });
      runBtn?.removeEventListener("click", onRunBenchmark);
      stage?.dispose();
    },
  };
}

// ============================================================================
// Fig. P2 — TRIDENT (NetworkX Email Fraud Graph)
// ============================================================================
function initTridentVisual() {
  const figure = document.getElementById("trident-figure");
  const canvas = document.getElementById("trident-canvas");
  if (!figure || !canvas) return null;

  const frame = document.getElementById("trident-stage-frame") || canvas.closest(".project-stage-frame");
  const readout = document.getElementById("trident-readout");
  const isolateSwitch = document.getElementById("trident-isolate-switch");
  const quarantineBtn = document.getElementById("trident-quarantine-btn");
  const restoreBtn = document.getElementById("trident-restore-btn");
  const probeBubble = document.getElementById("trident-probe-bubble");

  // 19-node Sender (6) -> Recipient (7) -> URL (6) directed graph
  // Outer columns inset so left/right micro-pill labels never collide with S-curve edges;
  // 5 flagged phishing-ring nodes occupy top corridor for clean containment capsule framing.
  const NODES = [
    // Senders (col 0, nx = 0.21 — labels sit cleanly to the outer left)
    { id: 0, col: 0, label: "spoof-mx02", role: "sender", nx: 0.21, ny: 0.14, anomalous: true, score: 0.94 },
    { id: 1, col: 0, label: "relay-x41", role: "sender", nx: 0.21, ny: 0.28, anomalous: true, score: 0.91 },
    { id: 2, col: 0, label: "mx-corp01", role: "sender", nx: 0.21, ny: 0.47, anomalous: false, score: 0.04 },
    { id: 3, col: 0, label: "smtp-west", role: "sender", nx: 0.21, ny: 0.61, anomalous: false, score: 0.05 },
    { id: 4, col: 0, label: "mail-ci03", role: "sender", nx: 0.21, ny: 0.75, anomalous: false, score: 0.03 },
    { id: 5, col: 0, label: "erp-mailer", role: "sender", nx: 0.21, ny: 0.89, anomalous: false, score: 0.06 },

    // Recipients (col 1, nx = 0.50 — labels sit cleanly above each node)
    { id: 6, col: 1, label: "acct-ops", role: "recipient", nx: 0.50, ny: 0.14, anomalous: true, score: 0.87 },
    { id: 7, col: 1, label: "pay-desk", role: "recipient", nx: 0.50, ny: 0.28, anomalous: true, score: 0.84 },
    { id: 8, col: 1, label: "eng-lead", role: "recipient", nx: 0.50, ny: 0.45, anomalous: false, score: 0.07 },
    { id: 9, col: 1, label: "legal-box", role: "recipient", nx: 0.50, ny: 0.57, anomalous: false, score: 0.04 },
    { id: 10, col: 1, label: "sec-triage", role: "recipient", nx: 0.50, ny: 0.69, anomalous: false, score: 0.05 },
    { id: 11, col: 1, label: "hr-intake", role: "recipient", nx: 0.50, ny: 0.81, anomalous: false, score: 0.03 },
    { id: 12, col: 1, label: "devops-bot", role: "recipient", nx: 0.50, ny: 0.92, anomalous: false, score: 0.08 },

    // URLs (col 2, nx = 0.78 — labels sit cleanly to the outer right)
    { id: 13, col: 2, label: "auth-vrfy.cc", role: "url", nx: 0.78, ny: 0.21, anomalous: true, score: 0.93 },
    { id: 14, col: 2, label: "docs.intra", role: "url", nx: 0.78, ny: 0.44, anomalous: false, score: 0.04 },
    { id: 15, col: 2, label: "sso.corp.net", role: "url", nx: 0.78, ny: 0.56, anomalous: false, score: 0.03 },
    { id: 16, col: 2, label: "ci.build.io", role: "url", nx: 0.78, ny: 0.68, anomalous: false, score: 0.05 },
    { id: 17, col: 2, label: "ledger.app", role: "url", nx: 0.78, ny: 0.80, anomalous: false, score: 0.06 },
    { id: 18, col: 2, label: "status.cloud", role: "url", nx: 0.78, ny: 0.91, anomalous: false, score: 0.04 },
  ];

  const EDGES = [
    // Phishing ring edges
    [0, 6], [0, 7], [1, 6], [1, 7],
    [6, 13], [7, 13],
    // Cross-boundary probes from anomalous to benign
    [0, 8], [1, 9],
    // Benign edges
    [2, 8], [2, 9], [3, 9], [3, 10], [4, 10], [4, 11], [5, 11], [5, 12],
    [8, 14], [8, 15], [9, 15], [10, 16], [10, 18], [11, 17], [12, 16], [12, 18],
  ].map(([from, to], idx) => {
    const a = NODES[from];
    const b = NODES[to];
    return {
      from,
      to,
      anomalous: a.anomalous && b.anomalous,
      crossBoundary: a.anomalous !== b.anomalous,
      touchesAnomalous: a.anomalous || b.anomalous,
      phase: (idx * 0.37) % 1,
      speed: a.anomalous && b.anomalous ? 0.58 : 0.27,
    };
  });

  // Damped force-spring state per node
  const rng = createPrng(9419);
  const springNodes = NODES.map(() => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ready: false,
    phaseX: rng() * Math.PI * 2,
    phaseY: rng() * Math.PI * 2,
  }));

  const flaggedNodes = NODES.filter((n) => n.anomalous);
  const anomCentroid = flaggedNodes.reduce(
    (acc, n) => ({ x: acc.x + n.nx / flaggedNodes.length, y: acc.y + n.ny / flaggedNodes.length }),
    { x: 0, y: 0 }
  );

  let isolateTarget = isolateSwitch?.getAttribute("aria-checked") === "true" ? 1 : 0;
  let isolateMix = isolateTarget;
  let quarantineTarget = 0;
  let quarantineProgress = 0;
  let packetTime = 0;

  let pointerActive = false;
  let rawPointerX = 0;
  let rawPointerY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let snappedNodeId = 0;
  let lockedNodeId = null;

  let probeController = null;
  function bindProbeController() {
    if (probeController || !frame || !probeBubble) return;
    if (window.PortfolioMotion?.attachVelocityTilt) {
      probeController = window.PortfolioMotion.attachVelocityTilt(frame, probeBubble);
      probeController.setVisible(false);
    }
  }
  bindProbeController();
  const onMotionReady = () => bindProbeController();
  document.addEventListener("portfolio:motion-ready", onMotionReady);

  function projectNodeTarget(node, width, height) {
    const padX = width < 480 ? 14 : 22;
    const padY = 26;
    const spanW = width - padX * 2;
    const spanH = height - padY * 2;

    let x = padX + node.nx * spanW;
    let y = padY + node.ny * spanH;

    // Gentle focus/zoom (1.0 -> 1.12) toward anomalous subgraph when isolated
    const zoom = lerp(1.0, 1.12, isolateMix);
    const focusX = padX + anomCentroid.x * spanW;
    const focusY = padY + anomCentroid.y * spanH;
    x = focusX + (x - focusX) * zoom + (width * 0.5 - focusX) * 0.22 * isolateMix;
    y = focusY + (y - focusY) * zoom + (height * 0.36 - focusY) * 0.22 * isolateMix;

    // Tighten anomalous nodes slightly inside containment perimeter when quarantined
    if (node.anomalous && quarantineProgress > 0) {
      x = lerp(x, focusX, quarantineProgress * 0.12);
      y = lerp(y, focusY, quarantineProgress * 0.16);
    }

    return { x, y };
  }

  function syncSpringPositions(width, height, dt, reduced) {
    for (let i = 0; i < NODES.length; i++) {
      const target = projectNodeTarget(NODES[i], width, height);
      const s = springNodes[i];

      if (!s.ready || reduced || dt <= 0) {
        s.x = target.x;
        s.y = target.y;
        s.vx = 0;
        s.vy = 0;
        s.ready = true;
        continue;
      }

      // Gentle ambient micro-oscillation (muted inside quarantine capsule)
      const qDamp = NODES[i].anomalous ? 1 - quarantineProgress * 0.85 : 1;
      let goalX = target.x + Math.sin(packetTime * 1.15 + s.phaseX) * 1.6 * qDamp;
      let goalY = target.y + Math.cos(packetTime * 0.92 + s.phaseY) * 1.4 * qDamp;

      // Tactile probe wake repulsion (~6px max deflection when puck passes nearby)
      if (pointerActive) {
        const dx = target.x - rawPointerX;
        const dy = target.y - rawPointerY;
        const dist = Math.hypot(dx, dy);
        const wakeR = 72;
        if (dist > 0.5 && dist < wakeR) {
          const falloff = 1 - dist / wakeR;
          const push = falloff * falloff * 6.2;
          goalX += (dx / dist) * push;
          goalY += (dy / dist) * push;
        }
      }

      const ax = 150 * (goalX - s.x) - 17 * s.vx;
      const ay = 150 * (goalY - s.y) - 17 * s.vy;
      s.vx += ax * dt;
      s.vy += ay * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  function updateSummaryReadout() {
    if (!readout) return;
    const activeInspect = lockedNodeId ?? (pointerActive ? snappedNodeId : null);
    if (activeInspect !== null && NODES[activeInspect]) {
      const n = NODES[activeInspect];
      const deg = EDGES.filter((e) => e.from === n.id || e.to === n.id).length;
      if (n.anomalous && (quarantineTarget === 1 || quarantineProgress > 0.85)) {
        setReadout(readout, `${n.label} · quarantined · 0 active edges`);
      } else {
        setReadout(readout, `${n.label} · score ${n.score.toFixed(2)} · ${deg} edges`);
      }
      return;
    }
    if (quarantineTarget === 1 || quarantineProgress > 0.85) {
      setReadout(readout, "14 active · 5 quarantined · max score 0.08");
    } else {
      setReadout(readout, "19 nodes · 5 flagged · score 0.94");
    }
  }

  function drawSignalComet(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, headT, isAnomalous, alphaScale) {
    const segs = 4;
    const span = isAnomalous ? 0.085 : 0.065;
    for (let s = 0; s < segs; s++) {
      const f0 = s / segs;
      const f1 = (s + 1) / segs;
      const t0 = clamp(headT - span * (1 - f0), 0, 1);
      const t1 = clamp(headT - span * (1 - f1), 0, 1);
      if (t1 <= t0) continue;

      ctx.beginPath();
      ctx.moveTo(evalCubicX(x0, cx0, cx1, x1, t0), evalCubicY(y0, cy0, cy1, y1, t0));
      ctx.lineTo(evalCubicX(x0, cx0, cx1, x1, t1), evalCubicY(y0, cy0, cy1, y1, t1));
      const a = (0.18 + f1 * 0.72) * alphaScale;
      ctx.strokeStyle = isAnomalous
        ? f1 > 0.72
          ? `rgba(247, 233, 200, ${a.toFixed(3)})`
          : `rgba(234, 146, 100, ${a.toFixed(3)})`
        : `rgba(179, 183, 191, ${(a * 0.72).toFixed(3)})`;
      ctx.lineWidth = (isAnomalous ? 0.9 : 0.7) + f1 * (isAnomalous ? 1.7 : 1.2);
      ctx.stroke();
    }

    const hx = evalCubicX(x0, cx0, cx1, x1, headT);
    const hy = evalCubicY(y0, cy0, cy1, y1, headT);
    ctx.beginPath();
    ctx.arc(hx, hy, isAnomalous ? 2.1 : 1.5, 0, Math.PI * 2);
    ctx.fillStyle = isAnomalous
      ? `rgba(247, 233, 200, ${(0.94 * alphaScale).toFixed(3)})`
      : `rgba(238, 236, 230, ${(0.62 * alphaScale).toFixed(3)})`;
    ctx.fill();
  }

  let stage = null;

  function drawStage(ctx, { width, height, dt, reduced }) {
    syncSpringPositions(width, height, dt, reduced);

    // Deep midnight-crimson chamber background
    paintChromaticChamber(ctx, width, height, "#161022", "#0b0e18", [
      { x: 0.74, y: 0.26, r: 0.52, color: "rgba(244, 63, 94, 0.12)" },
      { x: 0.22, y: 0.78, r: 0.46, color: "rgba(232, 166, 94, 0.10)" },
    ]);

    // Subtle column headers
    const cols = [
      { label: "SENDER", x: 0.21 },
      { label: "RECIPIENT", x: 0.50 },
      { label: "URL", x: 0.78 },
    ];
    ctx.font = `500 9px ${FONT_MONO}`;
    ctx.textAlign = "center";
    cols.forEach((c) => {
      const dummy = projectNodeTarget({ nx: c.x, ny: 0.06, anomalous: false }, width, height);
      ctx.fillStyle = "rgba(138, 144, 154, 0.74)";
      ctx.fillText(c.label, dummy.x, 14);
    });

    // Horizontal-tangent cubic S-curve edges + 4-segment tapered signal comets
    EDGES.forEach((edge) => {
      const p0 = springNodes[edge.from];
      const p1 = springNodes[edge.to];
      const dx = p1.x - p0.x;
      const cx0 = p0.x + dx * 0.42;
      const cy0 = p0.y;
      const cx1 = p1.x - dx * 0.42;
      const cy1 = p1.y;

      // Cross-boundary severing animation when quarantined
      if (edge.crossBoundary && quarantineProgress > 0.02) {
        const cutT = lerp(1.0, 0.24, easeOutCubic(quarantineProgress));
        const stubX = evalCubicX(p0.x, cx0, cx1, p1.x, cutT);
        const stubY = evalCubicY(p0.y, cy0, cy1, p1.y, cutT);
        const stubAlpha = (1 - quarantineProgress * 0.72) * 0.36;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(stubX, stubY);
        ctx.strokeStyle = `rgba(234, 146, 100, ${stubAlpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Perpendicular sever end-tick
        const ang = Math.atan2(stubY - p0.y, stubX - p0.x) + Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(stubX - Math.cos(ang) * 4, stubY - Math.sin(ang) * 4);
        ctx.lineTo(stubX + Math.cos(ang) * 4, stubY + Math.sin(ang) * 4);
        ctx.strokeStyle = `rgba(234, 146, 100, ${(stubAlpha * 1.5).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
        return;
      }

      const severed = edge.touchesAnomalous ? quarantineProgress : 0;
      let baseAlpha = edge.anomalous ? 0.56 : 0.22;
      if (!edge.anomalous) {
        baseAlpha = lerp(baseAlpha, 0.08, isolateMix);
      }
      baseAlpha *= 1 - severed * 0.80;
      if (baseAlpha <= 0.02) return;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.bezierCurveTo(cx0, cy0, cx1, cy1, p1.x, p1.y);
      ctx.strokeStyle = edge.anomalous
        ? `rgba(234, 146, 100, ${baseAlpha.toFixed(3)})`
        : `rgba(138, 144, 154, ${baseAlpha.toFixed(3)})`;
      ctx.lineWidth = edge.anomalous ? 1.45 : 1.0;
      if (severed > 0.3) ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tapered signal comets (urgent twin bursts on phishing ring, calm pulses on benign)
      if (severed < 0.65) {
        const cometAlpha = edge.anomalous
          ? 1 - severed * 1.35
          : 1 - isolateMix * 0.72;
        if (cometAlpha > 0.06) {
          const tPrimary = reduced ? 0.56 : (edge.phase + packetTime * edge.speed) % 1;
          drawSignalComet(
            ctx,
            p0.x,
            p0.y,
            cx0,
            cy0,
            cx1,
            cy1,
            p1.x,
            p1.y,
            tPrimary,
            edge.anomalous,
            clamp(cometAlpha, 0, 1)
          );
          if (edge.anomalous && !reduced) {
            const tBurst = (tPrimary + 0.48) % 1;
            drawSignalComet(
              ctx,
              p0.x,
              p0.y,
              cx0,
              cy0,
              cx1,
              cy1,
              p1.x,
              p1.y,
              tBurst,
              true,
              clamp(cometAlpha * 0.82, 0, 1)
            );
          }
        }
      }
      ctx.restore();
    });

    // Containment Perimeter Quarantine Capsule around the 5 anomalous nodes
    let capsuleBounds = null;
    if (quarantineProgress > 0.02) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      flaggedNodes.forEach((n) => {
        const p = springNodes[n.id];
        minX = Math.min(minX, p.x - 54);
        maxX = Math.max(maxX, p.x + 62);
        minY = Math.min(minY, p.y - 22);
        maxY = Math.max(maxY, p.y + 15);
      });
      minX = Math.max(6, minX);
      maxX = Math.min(width - 6, maxX);
      minY = Math.max(18, minY);

      const easeQ = easeOutCubic(quarantineProgress);
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const cw = (maxX - minX) * lerp(1.08, 1.0, easeQ);
      const ch = (maxY - minY) * lerp(1.12, 1.0, easeQ);
      const bx = cx - cw * 0.5;
      const by = cy - ch * 0.5;
      capsuleBounds = { bx, by, cw, ch, cx, cy };

      ctx.save();
      traceRoundedRect(ctx, bx, by, cw, ch, 9);
      ctx.fillStyle = `rgba(207, 103, 52, ${(0.065 * easeQ).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(234, 146, 100, ${(0.62 * easeQ).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = reduced ? 0 : -packetTime * 14;
      ctx.stroke();
      ctx.restore();
    }

    // Node circles
    const activeInspect = lockedNodeId ?? (pointerActive ? snappedNodeId : null);
    NODES.forEach((node, idx) => {
      const p = springNodes[idx];
      const qCollapse = node.anomalous ? quarantineProgress : 0;
      const alpha = node.anomalous ? lerp(1, 0.34, qCollapse) : lerp(1, 0.15, isolateMix);
      const baseR = node.anomalous ? lerp(5.8, 3.8, qCollapse) : 4.2;
      const isInspected = activeInspect === node.id;

      ctx.save();
      ctx.globalAlpha = alpha;

      if (node.anomalous && qCollapse < 0.85) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, baseR + 4.2, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(207, 103, 52, 0.46)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      if (isInspected) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, baseR + 5.8, 0, Math.PI * 2);
        ctx.strokeStyle = TOKENS.cream;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, baseR, 0, Math.PI * 2);
      ctx.fillStyle = node.anomalous ? TOKENS.accent : TOKENS.ink3;
      ctx.fill();

      if (node.anomalous && qCollapse < 0.55) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.1, 0, Math.PI * 2);
        ctx.fillStyle = TOKENS.cream;
        ctx.fill();
      }
      ctx.restore();
    });

    // Collision-free rounded dark micro-pill labels (outer side of SENDER/URL, above RECIPIENT)
    const compactFont = width < 520 ? 8.5 : 9.5;
    NODES.forEach((node, idx) => {
      const p = springNodes[idx];
      const qCollapse = node.anomalous ? quarantineProgress : 0;
      const alpha = node.anomalous ? lerp(1, 0.42, qCollapse) : lerp(1, 0.16, isolateMix);
      const isInspected = activeInspect === node.id;

      let align = "center";
      let lx = p.x;
      let ly = p.y - 13.5;
      if (node.col === 0) {
        align = "right";
        lx = p.x - 10;
        ly = p.y;
      } else if (node.col === 2) {
        align = "left";
        lx = p.x + 10;
        ly = p.y;
      }

      ctx.save();
      ctx.globalAlpha = isInspected ? 1 : alpha;
      drawMicroPill(ctx, node.label, lx, ly, {
        align,
        fontSize: compactFont,
        padX: width < 520 ? 3.5 : 4.5,
        padY: 1.8,
        color: isInspected
          ? TOKENS.cream
          : node.anomalous
          ? qCollapse > 0.5
            ? TOKENS.ink3
            : TOKENS.accentInk
          : TOKENS.ink2,
        bg: "rgba(12, 10, 22, 0.9)",
        border: isInspected
          ? "rgba(247, 233, 200, 0.52)"
          : node.anomalous && qCollapse < 0.5
          ? "rgba(207, 103, 52, 0.36)"
          : "rgba(238, 236, 230, 0.14)",
        canvasWidth: width,
      });
      ctx.restore();
    });

    // Stamped mono containment badge once quarantine engages
    if (capsuleBounds && quarantineProgress > 0.35) {
      const badgeAlpha = clamp((quarantineProgress - 0.35) / 0.5, 0, 1);
      ctx.save();
      ctx.globalAlpha = badgeAlpha;
      drawMicroPill(
        ctx,
        "QUARANTINED · 0 ACTIVE EDGES",
        capsuleBounds.cx,
        capsuleBounds.by + capsuleBounds.ch,
        {
          align: "center",
          fontSize: width < 480 ? 8.5 : 9.5,
          fontWeight: 500,
          padX: 7,
          padY: 2.5,
          color: TOKENS.cream,
          bg: "rgba(21, 24, 29, 0.94)",
          border: "rgba(234, 146, 100, 0.62)",
          canvasWidth: width,
        }
      );
      ctx.restore();
    }

    // Visible copper inspection probe reticle / puck on canvas
    const reticleTargetNode = NODES[lockedNodeId ?? snappedNodeId ?? 0];
    const reticleNodePos = springNodes[reticleTargetNode.id];
    const rx = pointerActive ? pointerX : reticleNodePos.x;
    const ry = pointerActive ? pointerY : reticleNodePos.y;

    ctx.save();
    if (pointerActive && snappedNodeId !== null) {
      const snapPos = springNodes[snappedNodeId];
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(snapPos.x, snapPos.y);
      ctx.strokeStyle = "rgba(234, 146, 100, 0.55)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.beginPath();
    ctx.arc(rx, ry, 13.5, 0, Math.PI * 2);
    ctx.strokeStyle =
      pointerActive || lockedNodeId !== null ? TOKENS.accentInk : "rgba(234, 146, 100, 0.55)";
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = TOKENS.cream;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rx - 17, ry);
    ctx.lineTo(rx - 8, ry);
    ctx.moveTo(rx + 8, ry);
    ctx.lineTo(rx + 17, ry);
    ctx.moveTo(rx, ry - 17);
    ctx.lineTo(rx, ry - 8);
    ctx.moveTo(rx, ry + 8);
    ctx.lineTo(rx, ry + 17);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = TOKENS.cream;
    ctx.fill();
    ctx.restore();
  }

  function stepAnimation(dt) {
    packetTime += dt;

    let moving = !isReducedMotion();
    const isoDiff = isolateTarget - isolateMix;
    if (Math.abs(isoDiff) > 0.003) {
      isolateMix += isoDiff * (1 - Math.exp(-9 * dt));
      moving = true;
    } else {
      isolateMix = isolateTarget;
    }

    const qDiff = quarantineTarget - quarantineProgress;
    if (Math.abs(qDiff) > 0.003) {
      quarantineProgress += qDiff * (1 - Math.exp(-7.5 * dt));
      moving = true;
      updateSummaryReadout();
    } else {
      quarantineProgress = quarantineTarget;
    }

    return moving;
  }

  function findNearestNode(px, py) {
    const { width, height } = stage.getSize();
    let bestId = 0;
    let bestDist = Infinity;
    NODES.forEach((n) => {
      const p = projectNodeTarget(n, width, height);
      const d = Math.hypot(px - p.x, py - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestId = n.id;
      }
    });
    return { id: bestId, dist: bestDist };
  }

  function updateProbeBubble(clientX, clientY, node) {
    if (!probeController || !frame) return;
    const rect = frame.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const statusText =
      node.anomalous && (quarantineTarget === 1 || quarantineProgress > 0.85)
        ? `${node.label} · quarantined`
        : `${node.label} · ${node.score.toFixed(2)}`;
    probeController.setVisible(true);
    probeController.setText(statusText);
    probeController.updateFromPointer(localX, localY);
  }

  stage = createCanvasStage(canvas, {
    heightCss: 260,
    onDraw: drawStage,
    onPointerMove: ({ x, y, clientX, clientY }) => {
      pointerActive = true;
      rawPointerX = x;
      rawPointerY = y;
      const { id, dist } = findNearestNode(x, y);
      const { width, height } = stage.getSize();
      const snapPos = projectNodeTarget(NODES[id], width, height);

      if (dist < 26) {
        pointerX = lerp(x, snapPos.x, 0.72);
        pointerY = lerp(y, snapPos.y, 0.72);
      } else {
        pointerX = x;
        pointerY = y;
      }
      snappedNodeId = id;

      updateProbeBubble(clientX, clientY, NODES[lockedNodeId ?? id]);
      updateSummaryReadout();
      stage.drawOnce();
    },
    onPointerDown: ({ x, y, clientX, clientY }) => {
      const { id, dist } = findNearestNode(x, y);
      if (dist < 30) {
        lockedNodeId = lockedNodeId === id ? null : id;
        snappedNodeId = id;
        if (lockedNodeId !== null) {
          updateProbeBubble(clientX, clientY, NODES[lockedNodeId]);
        } else if (!pointerActive) {
          probeController?.setVisible(false);
        }
      } else {
        lockedNodeId = null;
      }
      updateSummaryReadout();
      stage.drawOnce();
    },
    onPointerLeave: () => {
      pointerActive = false;
      if (lockedNodeId === null) {
        probeController?.setVisible(false);
      }
      updateSummaryReadout();
      stage.drawOnce();
    },
  });

  // Switch: Isolate cluster
  const onIsolateChange = (e) => {
    const checked =
      typeof e.detail?.checked === "boolean"
        ? e.detail.checked
        : isolateSwitch?.getAttribute("aria-checked") === "true";
    isolateTarget = checked ? 1 : 0;
    if (isReducedMotion()) {
      isolateMix = isolateTarget;
      stage?.drawOnce();
    } else {
      stage?.startLoop(stepAnimation);
    }
  };
  isolateSwitch?.addEventListener("switch:change", onIsolateChange);

  // Hold-to-confirm: Quarantine flagged ring
  const onQuarantineConfirm = () => {
    quarantineTarget = 1;
    lockedNodeId = null;
    probeController?.setVisible(false);
    if (restoreBtn) restoreBtn.hidden = false;
    if (isReducedMotion()) {
      quarantineProgress = 1;
      updateSummaryReadout();
      stage?.drawOnce();
    } else {
      stage?.startLoop(stepAnimation);
    }
    updateSummaryReadout();
  };
  quarantineBtn?.addEventListener("hold:confirm", onQuarantineConfirm);

  // Restore button
  const onRestoreClick = () => {
    quarantineTarget = 0;
    lockedNodeId = null;
    probeController?.setVisible(false);
    if (restoreBtn) restoreBtn.hidden = true;
    if (quarantineBtn) {
      window.PortfolioMotion?.resetHoldButton?.(quarantineBtn);
    }
    if (isReducedMotion()) {
      quarantineProgress = 0;
      updateSummaryReadout();
      stage?.drawOnce();
    } else {
      stage?.startLoop(stepAnimation);
    }
    updateSummaryReadout();
  };
  restoreBtn?.addEventListener("click", onRestoreClick);

  updateSummaryReadout();
  if (!isReducedMotion()) {
    stage?.startLoop(stepAnimation);
  }

  return {
    dispose() {
      document.removeEventListener("portfolio:motion-ready", onMotionReady);
      isolateSwitch?.removeEventListener("switch:change", onIsolateChange);
      quarantineBtn?.removeEventListener("hold:confirm", onQuarantineConfirm);
      restoreBtn?.removeEventListener("click", onRestoreClick);
      probeController?.destroy?.();
      stage?.dispose();
    },
  };
}

// ============================================================================
// Fig. P3 — Portfolio.Ai (Streaming Order Book & Tick Trace)
// ============================================================================
function initMarketVisual() {
  const figure = document.getElementById("market-figure");
  const canvas = document.getElementById("market-canvas");
  if (!figure || !canvas) return null;

  const readout = document.getElementById("market-readout");
  const modeTabs = [...figure.querySelectorAll(".segmented button[data-market-mode]")];
  const matchSwitch = document.getElementById("market-match-switch");

  const MAX_TICKS = 92;
  const VISIBLE_TICKS = 88;
  const DEPTH_LEVELS = 7;
  const BASE_PRICE = 184.42;
  const OU_THETA = 0.22;
  const OU_SIGMA = 0.036;
  const TICK_INTERVAL_S = 1 / 6; // ~6 ticks/sec

  const rng = createPrng(18442);
  const ticks = [];
  let currentPrice = BASE_PRICE;
  let displayHeadPrice = BASE_PRICE;
  let tickIndex = 0;
  let tickAccumS = 0;
  let beaconTime = 0;

  // Spring-interpolated L2 liquidity bar widths & fill flash buffers
  const dispBidSizes = new Float32Array(DEPTH_LEVELS);
  const dispAskSizes = new Float32Array(DEPTH_LEVELS);
  const bidFlashes = new Float32Array(DEPTH_LEVELS);
  const askFlashes = new Float32Array(DEPTH_LEVELS);
  let bookInitialized = false;

  const initialModeBtn = modeTabs.find((b) => b.getAttribute("aria-selected") === "true");
  let activeMode = initialModeBtn?.dataset.marketMode === "ladder" ? "ladder" : "stream";
  let modeTarget = activeMode === "ladder" ? 1 : 0;
  let modeBlend = modeTarget;
  let modeAnimFrom = modeBlend;
  let modeAnimElapsed = 1;
  const MODE_TRANSITION_S = 0.28;

  let autoMatchEnabled = matchSwitch
    ? matchSwitch.getAttribute("aria-checked") !== "false"
    : true;

  let scrubActive = false;
  let scrubX = 0;
  let scrubY = 0;

  function stepOuTick(allowFill, triggerFlash = false) {
    const dt = TICK_INTERVAL_S;
    const z = sampleGaussian(rng);
    currentPrice += OU_THETA * (BASE_PRICE - currentPrice) * dt + OU_SIGMA * Math.sqrt(dt) * z;
    currentPrice = clamp(currentPrice, 184.27, 184.57);

    const spread = rng() > 0.74 ? 0.03 : 0.02;
    const latencyMs = Number((3.4 + rng() * 0.9).toFixed(1));
    let fill = null;
    if (allowFill && tickIndex % 7 === 3) {
      const side = rng() > 0.48 ? "ask" : "bid";
      const level = rng() > 0.72 ? 1 : 0;
      fill = {
        side,
        level,
        qty: Math.round(40 + rng() * 140),
        price: Number(currentPrice.toFixed(2)),
        latencyMs,
        age: 0,
      };
      if (triggerFlash) {
        if (side === "ask") askFlashes[level] = 1;
        else bidFlashes[level] = 1;
      }
    }

    ticks.push({
      index: tickIndex++,
      price: Number(currentPrice.toFixed(2)),
      spread,
      latencyMs,
      fill,
    });
    if (ticks.length > MAX_TICKS) ticks.shift();
  }

  // Seed historical trace deterministically
  for (let i = 0; i < MAX_TICKS; i++) {
    stepOuTick(true, false);
    ticks.forEach((t) => {
      if (t.fill) t.fill.age += 0.25;
    });
  }
  displayHeadPrice = ticks[ticks.length - 1].price;

  function computeTargetBook(midPrice, smoothPhase) {
    const bids = [];
    const asks = [];
    const tickStep = 0.01;
    const wave = Math.sin((tickIndex + smoothPhase) * 0.35);

    for (let i = 0; i < DEPTH_LEVELS; i++) {
      const bidPx = Number((midPrice - 0.01 - i * tickStep).toFixed(2));
      const askPx = Number((midPrice + 0.01 + i * tickStep).toFixed(2));
      const bidTarget = Math.round(140 + i * 68 + 45 * Math.cos(i * 1.3 + wave));
      const askTarget = Math.round(135 + i * 64 + 45 * Math.sin(i * 1.1 - wave));

      if (!bookInitialized) {
        dispBidSizes[i] = bidTarget;
        dispAskSizes[i] = askTarget;
      }

      bids.push({
        price: bidPx,
        targetSize: bidTarget,
        dispSize: dispBidSizes[i],
        flash: bidFlashes[i],
        cum: 0,
      });
      asks.push({
        price: askPx,
        targetSize: askTarget,
        dispSize: dispAskSizes[i],
        flash: askFlashes[i],
        cum: 0,
      });
    }
    bookInitialized = true;

    let cumBid = 0;
    let cumAsk = 0;
    for (let i = 0; i < DEPTH_LEVELS; i++) {
      cumBid += bids[i].dispSize;
      cumAsk += asks[i].dispSize;
      bids[i].cum = cumBid;
      asks[i].cum = cumAsk;
    }

    const maxSize = Math.max(
      260,
      ...bids.map((b) => b.dispSize),
      ...asks.map((a) => a.dispSize)
    );
    const maxCum = Math.max(600, cumBid, cumAsk);
    return { bids, asks, maxSize, maxCum };
  }

  function updateReadout(customText) {
    if (!readout) return;
    if (customText) {
      setReadout(readout, customText);
      return;
    }
    const latest = ticks[ticks.length - 1];
    if (!latest) return;
    const tail = autoMatchEnabled ? `tRPC ${latest.latencyMs.toFixed(1)} ms` : "manual";
    setReadout(readout, `mid ${latest.price.toFixed(2)} · spread ${latest.spread.toFixed(2)} · ${tail}`);
  }

  function traceCatmullRom(ctx, pts) {
    if (!pts.length) return;
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) return;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  }

  function drawStreamMode(ctx, width, height, reduced, book, reportScrub) {
    const depthColW = Math.max(108, Math.round(width * 0.32));
    const splitX = width - depthColW;
    const padL = 14;
    const padR = 12;
    const padT = 24;
    const padB = 24;
    const traceW = Math.max(100, splitX - padL - 12);
    const traceH = height - padT - padB;

    const latest = ticks[ticks.length - 1];
    const minP = 184.26;
    const maxP = 184.58;
    const pyFor = (p) => padT + (1 - clamp((p - minP) / (maxP - minP), 0, 1)) * traceH;

    // Horizontal price grid + right-axis figures
    ctx.strokeStyle = "rgba(238, 236, 230, 0.05)";
    ctx.lineWidth = 1;
    ctx.font = `400 9.5px ${FONT_MONO}`;
    ctx.fillStyle = TOKENS.ink3;
    ctx.textAlign = "right";

    [184.30, 184.36, 184.42, 184.48, 184.54].forEach((lvl) => {
      const y = Math.round(pyFor(lvl)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(splitX - 10, y);
      ctx.stroke();
      ctx.fillText(lvl.toFixed(2), splitX - 12, y - 3);
    });

    ctx.textAlign = "left";
    ctx.fillStyle = TOKENS.ink3;
    ctx.fillText("OU MID TRACE · 60 FPS TAPE", padL, 15);

    // 60fps Continuous sub-tick tape coordinates (phase-continuous across shift/push)
    const subPhase = reduced ? 0 : clamp(tickAccumS / TICK_INTERVAL_S, 0, 1);
    const startIdx = Math.max(0, ticks.length - VISIBLE_TICKS);
    const span = Math.max(1, VISIBLE_TICKS - 2);
    const pts = [];

    for (let i = startIdx; i < ticks.length - 1; i++) {
      const rel = i - startIdx - subPhase;
      const x = padL + (rel / span) * traceW;
      if (x < padL - 6) continue;
      pts.push({
        x: clamp(x, padL, padL + traceW),
        y: pyFor(ticks[i].price),
        tick: ticks[i],
      });
    }

    // Damped live head anchor at right edge of trace
    const headY = pyFor(reduced ? latest.price : displayHeadPrice);
    const headPt = {
      x: padL + traceW,
      y: headY,
      tick: latest,
    };
    if (!pts.length || headPt.x - pts[pts.length - 1].x > 0.5) {
      pts.push(headPt);
    } else {
      pts[pts.length - 1] = headPt;
    }

    // Catmull-Rom cubic curve + vertical copper-to-transparent gradient wash
    if (pts.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT - 4, traceW + 4, traceH + 8);
      ctx.clip();

      ctx.beginPath();
      traceCatmullRom(ctx, pts);
      ctx.lineTo(pts[pts.length - 1].x, padT + traceH);
      ctx.lineTo(pts[0].x, padT + traceH);
      ctx.closePath();

      const wash = ctx.createLinearGradient(0, padT, 0, padT + traceH);
      wash.addColorStop(0, "rgba(234, 146, 100, 0.21)");
      wash.addColorStop(0.65, "rgba(207, 103, 52, 0.06)");
      wash.addColorStop(1, "rgba(207, 103, 52, 0.0)");
      ctx.fillStyle = wash;
      ctx.fill();

      ctx.beginPath();
      traceCatmullRom(ctx, pts);
      ctx.strokeStyle = TOKENS.accentInk;
      ctx.lineWidth = 1.65;
      ctx.stroke();
      ctx.restore();
    }

    // Dashed live price level laser to right axis + soft-pulsing live head beacon
    ctx.save();
    ctx.strokeStyle = "rgba(247, 233, 200, 0.24)";
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(headPt.x, headPt.y);
    ctx.lineTo(splitX - 10, headPt.y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!reduced) {
      const pulse = 0.5 + 0.5 * Math.sin(beaconTime * 4.6);
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 4.5 + pulse * 3.6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(234, 146, 100, ${(0.45 - pulse * 0.25).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(headPt.x, headPt.y, 3.1, 0, Math.PI * 2);
    ctx.fillStyle = TOKENS.cream;
    ctx.fill();
    ctx.restore();

    // Order fill diamonds & ripple rings when Auto-match is ON
    if (autoMatchEnabled) {
      let latestFillPt = null;
      pts.forEach((p) => {
        const fill = p.tick.fill;
        if (!fill || p === headPt) return;
        latestFillPt = p;
        const pulseAlpha = clamp(1 - fill.age * 0.55, 0, 0.8);
        if (pulseAlpha > 0.05 && !reduced) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 + fill.age * 11, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(247, 233, 200, ${pulseAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = fill.side === "ask" ? TOKENS.accentInk : TOKENS.ink2;
        ctx.fillRect(-3, -3, 6, 6);
        ctx.strokeStyle = "rgba(9, 11, 13, 0.8)";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-3, -3, 6, 6);
        ctx.restore();
      });

      if (latestFillPt) {
        const f = latestFillPt.tick.fill;
        ctx.font = `400 9.5px ${FONT_MONO}`;
        ctx.fillStyle = TOKENS.cream;
        ctx.textAlign = "left";
        ctx.fillText(
          `tRPC -> Drizzle · ${f.latencyMs.toFixed(1)} ms`,
          padL,
          height - 8
        );
      }
    }

    // Divider between tick trace and L2 depth book
    ctx.strokeStyle = TOKENS.lineStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX + 0.5, 8);
    ctx.lineTo(splitX + 0.5, height - 8);
    ctx.stroke();

    // Right pane: Spring-interpolated L2 depth bars + liquidity fill flash
    const depthX = splitX + 10;
    const depthW = Math.max(80, width - depthX - padR);
    const centerY = height * 0.52;
    const rowH = Math.min(15, (height - 54) / 14);

    ctx.font = `400 9.5px ${FONT_MONO}`;
    ctx.fillStyle = TOKENS.ink3;
    ctx.textAlign = "left";
    ctx.fillText("L2 DEPTH", depthX, 15);

    // Asks above center (--accent-ink #ea9264)
    book.asks.forEach((lvl, i) => {
      const y = centerY - 12 - (i + 1) * rowH;
      const barW = clamp((lvl.dispSize / book.maxSize) * (depthW * 0.72), 2, depthW);
      ctx.fillStyle = "rgba(234, 146, 100, 0.20)";
      ctx.fillRect(depthX + depthW - barW, y, barW, rowH - 2);
      ctx.fillStyle = TOKENS.accentInk;
      ctx.fillRect(depthX + depthW - 2, y, 2, rowH - 2);

      if (lvl.flash > 0.03) {
        ctx.fillStyle = `rgba(247, 233, 200, ${(lvl.flash * 0.42).toFixed(3)})`;
        ctx.fillRect(depthX, y, depthW, rowH - 2);
      }

      ctx.fillStyle = lvl.flash > 0.25 ? TOKENS.cream : TOKENS.accentInk;
      ctx.textAlign = "left";
      ctx.fillText(lvl.price.toFixed(2), depthX, y + rowH - 4);
      ctx.fillStyle = TOKENS.ink2;
      ctx.textAlign = "right";
      ctx.fillText(String(Math.round(lvl.dispSize)), depthX + depthW - 5, y + rowH - 4);
    });

    // Spread divider
    ctx.strokeStyle = TOKENS.lineStrong;
    ctx.beginPath();
    ctx.moveTo(depthX, centerY - 6);
    ctx.lineTo(depthX + depthW, centerY - 6);
    ctx.stroke();
    ctx.fillStyle = TOKENS.cream;
    ctx.textAlign = "left";
    ctx.fillText(`mid ${latest.price.toFixed(2)}`, depthX, centerY + 5);
    ctx.fillStyle = TOKENS.ink3;
    ctx.textAlign = "right";
    ctx.fillText(`Δ ${latest.spread.toFixed(2)}`, depthX + depthW, centerY + 5);

    // Bids below center (--ink-2 #b3b7bf)
    book.bids.forEach((lvl, i) => {
      const y = centerY + 12 + i * rowH;
      const barW = clamp((lvl.dispSize / book.maxSize) * (depthW * 0.72), 2, depthW);
      ctx.fillStyle = "rgba(179, 183, 191, 0.17)";
      ctx.fillRect(depthX + depthW - barW, y, barW, rowH - 2);
      ctx.fillStyle = TOKENS.ink2;
      ctx.fillRect(depthX + depthW - 2, y, 2, rowH - 2);

      if (lvl.flash > 0.03) {
        ctx.fillStyle = `rgba(247, 233, 200, ${(lvl.flash * 0.36).toFixed(3)})`;
        ctx.fillRect(depthX, y, depthW, rowH - 2);
      }

      ctx.fillStyle = lvl.flash > 0.25 ? TOKENS.cream : TOKENS.ink2;
      ctx.textAlign = "left";
      ctx.fillText(lvl.price.toFixed(2), depthX, y + rowH - 4);
      ctx.fillStyle = TOKENS.ink3;
      ctx.textAlign = "right";
      ctx.fillText(String(Math.round(lvl.dispSize)), depthX + depthW - 5, y + rowH - 4);
    });

    // Precision scrub crosshair
    if (scrubActive && reportScrub) {
      const clampedX = clamp(scrubX, padL, width - padR);
      const clampedY = clamp(scrubY, padT, height - padB);
      ctx.save();
      ctx.strokeStyle = "rgba(238, 236, 230, 0.34)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(clampedX, padT - 4);
      ctx.lineTo(clampedX, height - padB + 4);
      ctx.moveTo(padL, clampedY);
      ctx.lineTo(width - padR, clampedY);
      ctx.stroke();
      ctx.setLineDash([]);

      if (clampedX <= splitX && pts.length) {
        let snap = pts[0];
        let bestDx = Infinity;
        for (let i = 0; i < pts.length; i++) {
          const d = Math.abs(pts[i].x - clampedX);
          if (d < bestDx) {
            bestDx = d;
            snap = pts[i];
          }
        }
        ctx.beginPath();
        ctx.arc(snap.x, snap.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = TOKENS.cream;
        ctx.fill();
        updateReadout(
          `px ${snap.tick.price.toFixed(2)} · spread ${snap.tick.spread.toFixed(2)} · tRPC ${snap.tick.latencyMs.toFixed(1)} ms`
        );
      } else {
        const isAsk = clampedY < centerY;
        const list = isAsk ? book.asks : book.bids;
        const levelIdx = clamp(
          Math.floor(
            (isAsk ? centerY - 12 - clampedY : clampedY - (centerY + 12)) / rowH
          ),
          0,
          list.length - 1
        );
        const lvl = list[levelIdx];
        updateReadout(
          `${isAsk ? "ask" : "bid"} ${lvl.price.toFixed(2)} · size ${Math.round(lvl.dispSize)} · spread ${latest.spread.toFixed(2)}`
        );
      }
      ctx.restore();
    }
  }

  function drawLadderMode(ctx, width, height, book, reportScrub) {
    const latest = ticks[ticks.length - 1];
    const padL = 20;
    const padR = 20;
    const padT = 28;
    const padB = 28;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const midX = padL + plotW * 0.5;

    ctx.font = `400 9.5px ${FONT_MONO}`;
    ctx.fillStyle = TOKENS.ink3;
    ctx.textAlign = "left";
    ctx.fillText("CUMULATIVE BID DEPTH", padL, 16);
    ctx.textAlign = "right";
    ctx.fillStyle = TOKENS.accentInk;
    ctx.fillText("CUMULATIVE ASK DEPTH", width - padR, 16);

    ctx.strokeStyle = "rgba(238, 236, 230, 0.05)";
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach((f) => {
      const y = Math.round(padT + plotH * (1 - f)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
    });

    // Cumulative Bid stepped curve (left half, spring-interpolated heights)
    const bidSpan = plotW * 0.46;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(midX - 8, padT + plotH);
    book.bids.forEach((lvl, i) => {
      const x = midX - 8 - ((i + 0.5) / book.bids.length) * bidSpan;
      const y = padT + plotH - (lvl.cum / book.maxCum) * plotH;
      const prevY = i === 0 ? padT + plotH : padT + plotH - (book.bids[i - 1].cum / book.maxCum) * plotH;
      ctx.lineTo(x, prevY);
      ctx.lineTo(x, y);
    });
    ctx.lineTo(padL, padT + plotH - (book.bids[book.bids.length - 1].cum / book.maxCum) * plotH);
    ctx.lineTo(padL, padT + plotH);
    ctx.closePath();
    const bidGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    bidGrad.addColorStop(0, "rgba(179, 183, 191, 0.24)");
    bidGrad.addColorStop(1, "rgba(179, 183, 191, 0.04)");
    ctx.fillStyle = bidGrad;
    ctx.fill();

    ctx.beginPath();
    book.bids.forEach((lvl, i) => {
      const x = midX - 8 - ((i + 0.5) / book.bids.length) * bidSpan;
      const y = padT + plotH - (lvl.cum / book.maxCum) * plotH;
      if (i === 0) ctx.moveTo(midX - 8, padT + plotH);
      else {
        const prevY = padT + plotH - (book.bids[i - 1].cum / book.maxCum) * plotH;
        ctx.lineTo(x, prevY);
      }
      ctx.lineTo(x, y);
    });
    ctx.lineTo(padL, padT + plotH - (book.bids[book.bids.length - 1].cum / book.maxCum) * plotH);
    ctx.strokeStyle = TOKENS.ink2;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Cumulative Ask stepped curve (right half, spring-interpolated heights)
    const askSpan = plotW * 0.46;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(midX + 8, padT + plotH);
    book.asks.forEach((lvl, i) => {
      const x = midX + 8 + ((i + 0.5) / book.asks.length) * askSpan;
      const y = padT + plotH - (lvl.cum / book.maxCum) * plotH;
      const prevY = i === 0 ? padT + plotH : padT + plotH - (book.asks[i - 1].cum / book.maxCum) * plotH;
      ctx.lineTo(x, prevY);
      ctx.lineTo(x, y);
    });
    ctx.lineTo(width - padR, padT + plotH - (book.asks[book.asks.length - 1].cum / book.maxCum) * plotH);
    ctx.lineTo(width - padR, padT + plotH);
    ctx.closePath();
    const askGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    askGrad.addColorStop(0, "rgba(234, 146, 100, 0.26)");
    askGrad.addColorStop(1, "rgba(207, 103, 52, 0.04)");
    ctx.fillStyle = askGrad;
    ctx.fill();

    ctx.beginPath();
    book.asks.forEach((lvl, i) => {
      const x = midX + 8 + ((i + 0.5) / book.asks.length) * askSpan;
      const y = padT + plotH - (lvl.cum / book.maxCum) * plotH;
      if (i === 0) ctx.moveTo(midX + 8, padT + plotH);
      else {
        const prevY = padT + plotH - (book.asks[i - 1].cum / book.maxCum) * plotH;
        ctx.lineTo(x, prevY);
      }
      ctx.lineTo(x, y);
    });
    ctx.lineTo(width - padR, padT + plotH - (book.asks[book.asks.length - 1].cum / book.maxCum) * plotH);
    ctx.strokeStyle = TOKENS.accentInk;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Resting limit price ticks along baseline
    ctx.font = `400 9.5px ${FONT_MONO}`;
    ctx.fillStyle = TOKENS.ink3;
    ctx.textAlign = "center";
    [0, 3, 6].forEach((i) => {
      const bx = midX - 8 - ((i + 0.5) / book.bids.length) * bidSpan;
      const ax = midX + 8 + ((i + 0.5) / book.asks.length) * askSpan;
      ctx.fillText(book.bids[i].price.toFixed(2), bx, height - 10);
      ctx.fillText(book.asks[i].price.toFixed(2), ax, height - 10);
    });

    // Center mid-price axis
    ctx.strokeStyle = TOKENS.lineStrong;
    ctx.beginPath();
    ctx.moveTo(midX, padT);
    ctx.lineTo(midX, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = TOKENS.cream;
    ctx.fillText(latest.price.toFixed(2), midX, padT - 8);

    if (scrubActive && reportScrub) {
      const cx = clamp(scrubX, padL, width - padR);
      const isBidSide = cx < midX;
      const list = isBidSide ? book.bids : book.asks;
      const rel = isBidSide
        ? clamp((midX - 8 - cx) / bidSpan, 0, 1)
        : clamp((cx - (midX + 8)) / askSpan, 0, 1);
      const idx = clamp(Math.floor(rel * list.length), 0, list.length - 1);
      const lvl = list[idx];
      const snapX = isBidSide
        ? midX - 8 - ((idx + 0.5) / list.length) * bidSpan
        : midX + 8 + ((idx + 0.5) / list.length) * askSpan;
      const snapY = padT + plotH - (lvl.cum / book.maxCum) * plotH;

      ctx.save();
      ctx.strokeStyle = "rgba(238, 236, 230, 0.34)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(snapX, padT);
      ctx.lineTo(snapX, padT + plotH);
      ctx.moveTo(padL, snapY);
      ctx.lineTo(width - padR, snapY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(snapX, snapY, 4, 0, Math.PI * 2);
      ctx.fillStyle = TOKENS.cream;
      ctx.fill();
      ctx.restore();

      updateReadout(
        `px ${lvl.price.toFixed(2)} · cum ${Math.round(lvl.cum)} · spread ${latest.spread.toFixed(2)}`
      );
    }
  }

  function drawStage(ctx, { width, height, reduced }) {
    // Deep emerald-slate chamber background
    paintChromaticChamber(ctx, width, height, "#0c1a1e", "#091019", [
      { x: 0.28, y: 0.24, r: 0.52, color: "rgba(20, 184, 166, 0.13)" },
      { x: 0.80, y: 0.76, r: 0.48, color: "rgba(56, 189, 248, 0.11)" },
    ]);

    const latest = ticks[ticks.length - 1];
    const subPhase = reduced ? 0 : clamp(tickAccumS / TICK_INTERVAL_S, 0, 1);
    const book = computeTargetBook(latest.price, subPhase);

    if (modeBlend <= 0.002) {
      drawStreamMode(ctx, width, height, reduced, book, true);
    } else if (modeBlend >= 0.998) {
      drawLadderMode(ctx, width, height, book, true);
    } else {
      // Smooth 280ms cross-transition between Tick+Depth and Order book
      ctx.save();
      ctx.globalAlpha = 1 - modeBlend;
      ctx.translate(-modeBlend * 14, 0);
      drawStreamMode(ctx, width, height, reduced, book, modeTarget === 0);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = modeBlend;
      ctx.translate((1 - modeBlend) * 14, 0);
      drawLadderMode(ctx, width, height, book, modeTarget === 1);
      ctx.restore();
    }
  }

  function stepSimulation(dt) {
    if (isReducedMotion()) return false;
    beaconTime += dt;

    ticks.forEach((t) => {
      if (t.fill) t.fill.age = Math.min(2.2, t.fill.age + dt);
    });

    tickAccumS += dt;
    while (tickAccumS >= TICK_INTERVAL_S) {
      tickAccumS -= TICK_INTERVAL_S;
      stepOuTick(autoMatchEnabled, true);
      if (!scrubActive) updateReadout();
    }

    // 60fps damped head price + spring-interpolated L2 liquidity bars + flash decay
    const latest = ticks[ticks.length - 1];
    displayHeadPrice += (latest.price - displayHeadPrice) * (1 - Math.exp(-18 * dt));

    const subPhase = clamp(tickAccumS / TICK_INTERVAL_S, 0, 1);
    const book = computeTargetBook(latest.price, subPhase);
    const barSmooth = 1 - Math.exp(-12 * dt);
    const flashDecay = Math.exp(-5.2 * dt);

    for (let i = 0; i < DEPTH_LEVELS; i++) {
      dispBidSizes[i] += (book.bids[i].targetSize - dispBidSizes[i]) * barSmooth;
      dispAskSizes[i] += (book.asks[i].targetSize - dispAskSizes[i]) * barSmooth;
      bidFlashes[i] = bidFlashes[i] > 0.005 ? bidFlashes[i] * flashDecay : 0;
      askFlashes[i] = askFlashes[i] > 0.005 ? askFlashes[i] * flashDecay : 0;
    }

    // Tween modeBlend over 280ms ease-out
    if (modeAnimElapsed < MODE_TRANSITION_S) {
      modeAnimElapsed = Math.min(MODE_TRANSITION_S, modeAnimElapsed + dt);
      modeBlend = lerp(
        modeAnimFrom,
        modeTarget,
        easeOutCubic(modeAnimElapsed / MODE_TRANSITION_S)
      );
    } else {
      modeBlend = modeTarget;
    }

    return true;
  }

  const stage = createCanvasStage(canvas, {
    heightCss: 260,
    onDraw: drawStage,
    onPointerMove: ({ x, y }) => {
      scrubActive = true;
      scrubX = x;
      scrubY = y;
      stage.drawOnce();
    },
    onPointerLeave: () => {
      scrubActive = false;
      updateReadout();
      stage.drawOnce();
    },
  });

  function selectMode(mode) {
    const nextMode = mode === "ladder" ? "ladder" : "stream";
    activeMode = nextMode;
    modeTarget = nextMode === "ladder" ? 1 : 0;
    modeTabs.forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.marketMode === activeMode));
    });
    if (!scrubActive) updateReadout();

    if (isReducedMotion()) {
      modeBlend = modeTarget;
      modeAnimElapsed = MODE_TRANSITION_S;
      stage?.drawOnce();
    } else {
      modeAnimFrom = modeBlend;
      modeAnimElapsed = 0;
      stage?.startLoop(stepSimulation);
    }
  }

  const onModeClick = (e) => selectMode(e.currentTarget.dataset.marketMode);
  const onModeKeydown = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const cur = modeTabs.indexOf(e.currentTarget);
    const next = modeTabs[(cur + (e.key === "ArrowRight" ? 1 : modeTabs.length - 1)) % modeTabs.length];
    next.focus();
    selectMode(next.dataset.marketMode);
  };
  modeTabs.forEach((btn) => {
    btn.addEventListener("click", onModeClick);
    btn.addEventListener("keydown", onModeKeydown);
  });

  const onMatchChange = (e) => {
    autoMatchEnabled =
      typeof e.detail?.checked === "boolean"
        ? e.detail.checked
        : matchSwitch?.getAttribute("aria-checked") === "true";
    if (!autoMatchEnabled) {
      bidFlashes.fill(0);
      askFlashes.fill(0);
    }
    if (!scrubActive) updateReadout();
    stage?.drawOnce();
  };
  matchSwitch?.addEventListener("switch:change", onMatchChange);

  updateReadout();
  if (!isReducedMotion()) {
    stage?.startLoop(stepSimulation);
  }

  return {
    dispose() {
      modeTabs.forEach((btn) => {
        btn.removeEventListener("click", onModeClick);
        btn.removeEventListener("keydown", onModeKeydown);
      });
      matchSwitch?.removeEventListener("switch:change", onMatchChange);
      stage?.dispose();
    },
  };
}

// ============================================================================
// Lifecycle bootstrapping & pagehide disposal
// ============================================================================
let activeVisuals = [];

function mountProjectVisuals() {
  disposeProjectVisuals();
  const instances = [initRagVisual(), initTridentVisual(), initMarketVisual()].filter(Boolean);
  activeVisuals = instances;
}

function disposeProjectVisuals() {
  activeVisuals.forEach((v) => v.dispose?.());
  activeVisuals = [];
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountProjectVisuals, { once: true });
  } else {
    mountProjectVisuals();
  }

  window.addEventListener("pagehide", disposeProjectVisuals);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && activeVisuals.length === 0) {
      mountProjectVisuals();
    }
  });
}
