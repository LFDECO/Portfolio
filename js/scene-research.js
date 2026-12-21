import { THREE, PALETTE, prefersReducedMotion, createStage } from "./three-core.js";

const N = 46;
const SLAB_SIZE = 3.1;
const SLAB_THICKNESS = SLAB_SIZE * (6 / N); // Exact 46 × 46 × 6 mm proportions
const RELIEF_MAX_HEIGHT = 0.72;

const VOIDS = [
  { name: "Void A", x: 29.5, y: 16.5, rx: 4.2, ry: 3.0, a: 0.22 },
  { name: "Void B", x: 14.5, y: 30.5, rx: 2.4, ry: 2.0, a: 0.15 },
];

const THERMAL_STOPS = [
  [0.0, [9, 11, 13]],
  [0.22, [52, 36, 30]],
  [0.45, [128, 54, 24]],
  [0.65, [196, 98, 42]],
  [0.84, [232, 166, 94]],
  [1.0, [247, 233, 200]],
];

const THZ_IDLE_READOUT = {
  "3d-specimen": "46 × 46 × 6 mm · 2 voids",
  "3d-relief": "46 × 46 mm · fused thermal relief",
};

const THZ_CAM_SPECIMEN = Object.freeze([3.55, 3.35, 4.75]);
const THZ_CAM_RELIEF = Object.freeze([2.85, 3.85, 4.35]);
const THZ_CAM_TARGET = Object.freeze([0, 0.08, 0]);

const ECHO_POOL_SIZE = 8;

const SENTINEL_BANDS = [
  { index: 0, code: "B1", nm: 443, region: "Coastal aerosol", group: "coastal" },
  { index: 1, code: "B2", nm: 490, region: "Blue · RGB prior", group: "rgb" },
  { index: 2, code: "B3", nm: 560, region: "Green · RGB prior", group: "rgb" },
  { index: 3, code: "B4", nm: 665, region: "Red · RGB prior", group: "rgb" },
  { index: 4, code: "B5", nm: 705, region: "Red Edge 1", group: "red-edge" },
  { index: 5, code: "B6", nm: 740, region: "Red Edge 2", group: "red-edge" },
  { index: 6, code: "B7", nm: 783, region: "Red Edge 3", group: "red-edge" },
  { index: 7, code: "B8", nm: 842, region: "NIR", group: "nir" },
  { index: 8, code: "B8A", nm: 865, region: "Narrow NIR", group: "nir" },
  { index: 9, code: "B9", nm: 945, region: "Water vapour", group: "nir" },
  { index: 10, code: "B10", nm: 1375, region: "SWIR · Cirrus", group: "swir" },
  { index: 11, code: "B11", nm: 1610, region: "SWIR 1", group: "swir" },
  { index: 12, code: "B12", nm: 2190, region: "SWIR 2", group: "swir" },
];

const SPECTRAL_IDLE_READOUT = "13 bands (443–2190 nm) → 1×1 conv (45 params) → 3 ch";

function mmToWorld(mm) {
  return ((mm - 22.5) / (N - 1)) * SLAB_SIZE;
}

function mmRadiusToWorld(rMm) {
  return (rMm / (N - 1)) * SLAB_SIZE;
}

function worldToMm(wx, wz) {
  const x = Math.round((wx / SLAB_SIZE) * (N - 1) + 22.5);
  const y = Math.round((wz / SLAB_SIZE) * (N - 1) + 22.5);
  return {
    x: Math.min(N - 1, Math.max(0, x)),
    y: Math.min(N - 1, Math.max(0, y)),
  };
}

function clamp01(t) {
  return Math.min(1, Math.max(0, t));
}

function smoothstep01(t) {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

/**
 * Evaluate the copper thermal colormap matching script.js.
 * @param {number} t - Normalized intensity in [0, 1].
 * @returns {[number, number, number]} sRGB triplet in [0, 255].
 */
function sampleThermalStop(t) {
  const u = clamp01(t);
  for (let i = 1; i < THERMAL_STOPS.length; i++) {
    if (u <= THERMAL_STOPS[i][0]) {
      const [t0, c0] = THERMAL_STOPS[i - 1];
      const [t1, c1] = THERMAL_STOPS[i];
      const f = (u - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return THERMAL_STOPS[THERMAL_STOPS.length - 1][1];
}

/**
 * Compute deterministic 46x46 synthetic THz reflection maps matching script.js.
 */
function computeThzSimulation() {
  const rng = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = (r) => {
    const u = Math.max(r(), 1e-9);
    const v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const inside = (x, y) => x >= 5 && x <= 40 && y >= 5 && y <= 40;

  const truth = (x, y, freq) => {
    if (!inside(x, y)) return 0.08;
    let v = 0.5;
    const infill = Math.cos((2 * Math.PI * (x + y)) / 5.5);
    v += (freq === 500 ? 0.05 : 0.025) * infill;
    for (const d of VOIDS) {
      const q = ((x - d.x) / d.rx) ** 2 + ((y - d.y) / d.ry) ** 2;
      if (q < 1) v += d.a * (freq === 500 ? 1 : 0.8);
    }
    const edge = Math.min(x - 5, 40 - x, y - 5, 40 - y);
    if (edge < 1.5) v += 0.22 * (1 - edge / 1.5);
    return v;
  };

  const blur = (src, sigma) => {
    const k = [];
    const R = Math.ceil(sigma * 3);
    let s = 0;
    for (let i = -R; i <= R; i++) {
      const w = Math.exp(-(i * i) / (2 * sigma * sigma));
      k.push(w);
      s += w;
    }
    for (let i = 0; i < k.length; i++) k[i] /= s;
    const tmp = new Float32Array(N * N);
    const out = new Float32Array(N * N);
    const at = (a, x, y) => a[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let v = 0;
        for (let i = -R; i <= R; i++) v += k[i + R] * at(src, x + i, y);
        tmp[y * N + x] = v;
      }
    }
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let v = 0;
        for (let i = -R; i <= R; i++) v += k[i + R] * at(tmp, x, y + i);
        out[y * N + x] = v;
      }
    }
    return out;
  };

  const band = (freq, sigma, noise, seed) => {
    const r = rng(seed);
    const t = new Float32Array(N * N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) t[y * N + x] = truth(x, y, freq);
    }
    const b = blur(t, sigma);
    for (let i = 0; i < b.length; i++) b[i] += noise * gauss(r);
    return b;
  };

  const interiorMedian = (a) => {
    const vals = [];
    for (let y = 8; y <= 37; y++) {
      for (let x = 8; x <= 37; x++) vals.push(a[y * N + x]);
    }
    vals.sort((p, q) => p - q);
    return vals[vals.length >> 1];
  };

  const b350 = band(350, 1.7, 0.03, 7);
  const b500 = band(500, 1.15, 0.05, 11);
  const m350 = interiorMedian(b350);
  const m500 = interiorMedian(b500);

  const fused = new Float32Array(N * N);
  for (let i = 0; i < fused.length; i++) {
    const x = i % N;
    const y = (i / N) | 0;
    const masked = !inside(x, y) ? 0.16 : Math.min(x - 5, 40 - x, y - 5, 40 - y) < 2 ? 1 : null;
    fused[i] = masked ?? 0.5 * (b350[i] / m350 + b500[i] / m500);
  }

  const fVals = [];
  for (let y = 8; y <= 37; y++) {
    for (let x = 8; x <= 37; x++) fVals.push(fused[y * N + x]);
  }
  fVals.sort((p, q) => p - q);
  const med = fVals[fVals.length >> 1];
  const mad = fVals.map((v) => Math.abs(v - med)).sort((p, q) => p - q)[fVals.length >> 1];
  const thresh = med + 6 * mad;

  const mask = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) mask[i] = fused[i] > thresh ? 1 : 0;

  return { b350, b500, fused, mask, lo: 0.55, hi: 1.45 };
}

function disposeSceneResources(scene) {
  const geometries = new Set();
  const materials = new Set();
  scene.traverse((obj) => {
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

function createEdgesLine(geometry, color, opacity = 0.9) {
  const edges = new THREE.EdgesGeometry(geometry);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
  });
  return new THREE.LineSegments(edges, mat);
}

/**
 * Collect static fadeable materials under a group once at build time so cross-fades
 * never allocate or recompile shaders during morph transitions.
 */
function collectStaticFadeEntries(group) {
  const seen = new Set();
  const entries = [];
  group.traverse((obj) => {
    const raw = obj.material;
    if (!raw) return;
    const list = Array.isArray(raw) ? raw : [raw];
    for (const mat of list) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      if (mat.visible === false || mat.userData?.dynamicOpacity) continue;
      const baseOpacity = typeof mat.opacity === "number" ? mat.opacity : 1;
      const solidDepth = mat.depthWrite !== false && baseOpacity >= 0.99;
      mat.transparent = true;
      entries.push({ mat, baseOpacity, solidDepth });
    }
  });
  return entries;
}

function applyFadeEntries(entries, blend) {
  const b = clamp01(blend);
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    entry.mat.opacity = entry.baseOpacity * b;
    if (entry.solidDepth) {
      entry.mat.depthWrite = b > 0.84;
    }
  }
}

/**
 * Build a millimeter reference stage reticle beneath the 46x46 mm specimen/relief.
 */
function buildThzReferenceStage(baseY) {
  const group = new THREE.Group();
  const half = SLAB_SIZE * 0.5;
  const pad = 0.24;
  const outer = half + pad;

  const points = [];
  const pushSeg = (x0, y0, z0, x1, y1, z1) => {
    points.push(x0, y0, z0, x1, y1, z1);
  };

  // Subtle 46x46 mm boundary and 10 mm tick marks along edges
  pushSeg(-half, baseY, -half, half, baseY, -half);
  pushSeg(half, baseY, -half, half, baseY, half);
  pushSeg(half, baseY, half, -half, baseY, half);
  pushSeg(-half, baseY, half, -half, baseY, -half);

  for (let mm = 0; mm <= 45; mm += 5) {
    const p = mmToWorld(mm);
    const tick = mm % 10 === 0 ? 0.11 : 0.055;
    pushSeg(p, baseY, half, p, baseY, half + tick);
    pushSeg(p, baseY, -half, p, baseY, -half - tick);
    pushSeg(-half, baseY, p, -half - tick, baseY, p);
    pushSeg(half, baseY, p, half + tick, baseY, p);
  }

  // Corner L-brackets on outer frame
  const bLen = 0.24;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * outer;
      const cz = sz * outer;
      pushSeg(cx, baseY, cz, cx - sx * bLen, baseY, cz);
      pushSeg(cx, baseY, cz, cx, baseY, cz - sz * bLen);
    }
  }

  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const gridLines = new THREE.LineSegments(
    gridGeo,
    new THREE.LineBasicMaterial({ color: 0x8a909a, transparent: true, opacity: 0.58 })
  );
  group.add(gridLines);

  return group;
}

/**
 * Build 45-degree alternating rectilinear FDM infill struts clipped inside the slab.
 */
function buildRectilinearInfill() {
  const halfInner = SLAB_SIZE * 0.5 - 0.09;
  const pitchWorld = mmRadiusToWorld(4.6);
  const layerHeights = [
    { y: -SLAB_THICKNESS * 0.24, dir: 1 },
    { y: -SLAB_THICKNESS * 0.08, dir: -1 },
    { y: SLAB_THICKNESS * 0.08, dir: 1 },
    { y: SLAB_THICKNESS * 0.24, dir: -1 },
  ];

  const posPlus = [];
  const posMinus = [];

  for (const { y, dir } of layerHeights) {
    const target = dir === 1 ? posPlus : posMinus;
    const maxC = halfInner * 2;
    for (let c = -maxC + pitchWorld * 0.5; c <= maxC - pitchWorld * 0.5; c += pitchWorld) {
      const xMin = Math.max(-halfInner, c - halfInner);
      const xMax = Math.min(halfInner, c + halfInner);
      if (xMax - xMin < 0.02) continue;
      const z0 = dir === 1 ? c - xMin : xMin - c;
      const z1 = dir === 1 ? c - xMax : xMax - c;
      target.push(xMin, y, z0, xMax, y, z1);
    }
  }

  const group = new THREE.Group();

  const makeLayer = (positions, color, opacity) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color, transparent: true, opacity })
    );
  };

  group.add(makeLayer(posPlus, 0xb3b7bf, 0.44));
  group.add(makeLayer(posMinus, PALETTE.copperGlow, 0.36));

  // Inner FDM sample perimeter boundary [5..40 mm] matching the 2D scan coupon rim
  const minW = mmToWorld(5);
  const maxW = mmToWorld(40);
  const rimY = SLAB_THICKNESS * 0.5 + 0.002;
  const rimGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(minW, rimY, minW),
    new THREE.Vector3(maxW, rimY, minW),
    new THREE.Vector3(maxW, rimY, maxW),
    new THREE.Vector3(minW, rimY, maxW),
  ]);
  const rimLoop = new THREE.LineLoop(
    rimGeo,
    new THREE.LineBasicMaterial({ color: PALETTE.accentLight, transparent: true, opacity: 0.68 })
  );
  group.add(rimLoop);

  return group;
}

/**
 * Build the 3D FDM polymer specimen assembly with internal infill, subsurface voids,
 * THz beam, and a pre-allocated time-of-flight reflection echo ring pool.
 */
function buildSpecimenGroup() {
  const group = new THREE.Group();
  const topY = SLAB_THICKNESS * 0.5 + 0.008;

  // Translucent dark-graphite polymer slab (46 x 46 x 6 mm)
  const slabGeo = new THREE.BoxGeometry(SLAB_SIZE, SLAB_THICKNESS, SLAB_SIZE);
  const slabMat = new THREE.MeshPhysicalMaterial({
    color: 0x242830,
    emissive: 0x090b0d,
    emissiveIntensity: 0.2,
    roughness: 0.3,
    metalness: 0.08,
    transparent: true,
    opacity: 0.38,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const slabMesh = new THREE.Mesh(slabGeo, slabMat);
  slabMesh.renderOrder = 2;
  group.add(slabMesh);

  // Invisible solid pick plane on top face for smooth mm-coordinate raycasting
  const pickPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(SLAB_SIZE, SLAB_SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  pickPlane.position.y = SLAB_THICKNESS * 0.5 + 0.004;
  group.add(pickPlane);

  // Crisp copper + cream wireframe bounds (slightly offset to eliminate edge coplanarity)
  const slabEdgeGeo = new THREE.BoxGeometry(SLAB_SIZE + 0.002, SLAB_THICKNESS + 0.002, SLAB_SIZE + 0.002);
  group.add(createEdgesLine(slabEdgeGeo, PALETTE.copperGlow, 0.88));
  const cornerGeo = new THREE.BoxGeometry(SLAB_SIZE + 0.014, SLAB_THICKNESS + 0.014, SLAB_SIZE + 0.014);
  group.add(createEdgesLine(cornerGeo, PALETTE.cream, 0.32));

  // Subtle FDM print-layer striations along the 6 mm perimeter walls
  const layerPts = [];
  const halfS = SLAB_SIZE * 0.5 + 0.001;
  for (let l = 1; l <= 4; l++) {
    const ly = -SLAB_THICKNESS * 0.5 + (SLAB_THICKNESS * l) / 5;
    layerPts.push(
      -halfS, ly, -halfS, halfS, ly, -halfS,
      halfS, ly, -halfS, halfS, ly, halfS,
      halfS, ly, halfS, -halfS, ly, halfS,
      -halfS, ly, halfS, -halfS, ly, -halfS
    );
  }
  const layerGeo = new THREE.BufferGeometry();
  layerGeo.setAttribute("position", new THREE.Float32BufferAttribute(layerPts, 3));
  group.add(
    new THREE.LineSegments(
      layerGeo,
      new THREE.LineBasicMaterial({ color: 0x8a909a, transparent: true, opacity: 0.34 })
    )
  );

  // 45° rectilinear internal infill
  group.add(buildRectilinearInfill());

  // Subsurface void defects matching (29.5, 16.5) and (14.5, 30.5)
  const voidAssemblies = [];
  const coreGeo = new THREE.SphereGeometry(1, 28, 20);
  const shellGeo = new THREE.IcosahedronGeometry(1, 2);

  VOIDS.forEach((v, idx) => {
    const voidGroup = new THREE.Group();
    const wx = mmToWorld(v.x);
    const wz = mmToWorld(v.y);
    const wy = idx === 0 ? 0.016 : -0.014;
    const rxW = mmRadiusToWorld(v.rx);
    const rzW = mmRadiusToWorld(v.ry);
    const ryW = SLAB_THICKNESS * (idx === 0 ? 0.28 : 0.22);

    voidGroup.position.set(wx, wy, wz);

    // Warm copper inner void core
    const outerCoreMat = new THREE.MeshStandardMaterial({
      color: PALETTE.copperGlow,
      emissive: PALETTE.accentLight,
      emissiveIntensity: idx === 0 ? 0.95 : 0.78,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    });
    const outerCore = new THREE.Mesh(coreGeo, outerCoreMat);
    outerCore.scale.set(rxW, ryW, rzW);
    voidGroup.add(outerCore);

    // Hot cream inner nucleus
    const innerCoreMat = new THREE.MeshStandardMaterial({
      color: PALETTE.cream,
      emissive: PALETTE.cream,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      transparent: true,
      opacity: 0.96,
    });
    const innerCore = new THREE.Mesh(coreGeo, innerCoreMat);
    innerCore.scale.set(rxW * 0.54, ryW * 0.56, rzW * 0.54);
    voidGroup.add(innerCore);

    // Wireframe segmentation shell around void
    const shell = new THREE.LineSegments(
      new THREE.WireframeGeometry(shellGeo),
      new THREE.LineBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0.72 })
    );
    shell.scale.set(rxW * 1.14, ryW * 1.18, rzW * 1.14);
    voidGroup.add(shell);

    // Surface projection ring directly above defect on top face
    const ringPts = [];
    const segs = 40;
    for (let s = 0; s < segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      ringPts.push(
        new THREE.Vector3(
          Math.cos(theta) * rxW * 1.05,
          SLAB_THICKNESS * 0.5 - wy + 0.005,
          Math.sin(theta) * rzW * 1.05
        )
      );
    }
    const ringMat = new THREE.LineBasicMaterial({
      color: PALETTE.cream,
      transparent: true,
      opacity: 0.75,
    });
    voidGroup.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), ringMat));

    group.add(voidGroup);
    voidAssemblies.push({
      def: v,
      wx,
      wy,
      wz,
      rxW,
      ryW,
      rzW,
      outerCoreMat,
      shell,
      baseEmissive: idx === 0 ? 0.95 : 0.78,
      lastEchoTime: -10,
    });
  });

  // Pre-allocated pool of subsurface THz time-of-flight reflection echo rings (zero per-frame allocs)
  const echoGeo = new THREE.RingGeometry(0.83, 1.0, 40);
  echoGeo.rotateX(-Math.PI / 2);
  const echoPool = [];
  for (let i = 0; i < ECHO_POOL_SIZE; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: PALETTE.copperGlow,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    mat.userData.dynamicOpacity = true;
    const mesh = new THREE.Mesh(echoGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 4;
    group.add(mesh);
    echoPool.push({
      mesh,
      mat,
      active: false,
      age: 0,
      duration: 0.86,
      startY: 0,
      endY: topY + 0.016,
      startR: 0.045,
      endR: 0.3,
      strength: 1,
    });
  }

  // Animated THz raster laser / beam crosshair & focal cone
  const { beamGroup, coneMat } = buildThzBeamAssembly();
  beamGroup.position.set(mmToWorld(VOIDS[0].x), 0, mmToWorld(VOIDS[0].y));
  group.add(beamGroup);

  const fadeEntries = collectStaticFadeEntries(group);

  return {
    group,
    pickPlane,
    beamGroup,
    coneMat,
    voidAssemblies,
    echoPool,
    topY,
    fadeEntries,
  };
}

/**
 * Build the animated THz raster beam focal cone, emitter ring, and top-face crosshair.
 */
function buildThzBeamAssembly() {
  const beamGroup = new THREE.Group();
  const topY = SLAB_THICKNESS * 0.5 + 0.008;
  const emitterY = topY + 0.92;

  const emitterRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.015, 10, 28).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: PALETTE.copperGlow,
      emissive: PALETTE.accent,
      emissiveIntensity: 0.55,
      metalness: 0.65,
      roughness: 0.25,
      transparent: true,
      opacity: 1,
    })
  );
  emitterRing.position.y = emitterY;
  beamGroup.add(emitterRing);

  const coneHeight = emitterY - topY;
  const beamRadiusMm = mmRadiusToWorld(1.8); // ~3.6 mm diffraction-limited THz waist
  const coneGeo = new THREE.ConeGeometry(0.105, coneHeight, 24, 1, true);
  coneGeo.rotateX(Math.PI);
  const coneMat = new THREE.MeshBasicMaterial({
    color: PALETTE.copperGlow,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  coneMat.userData.dynamicOpacity = true;
  const focalCone = new THREE.Mesh(coneGeo, coneMat);
  focalCone.position.y = topY + coneHeight * 0.5;
  beamGroup.add(focalCone);

  const beamAxisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, emitterY, 0),
    new THREE.Vector3(0, topY, 0),
  ]);
  beamGroup.add(
    new THREE.Line(
      beamAxisGeo,
      new THREE.LineBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0.72 })
    )
  );

  const spotDisc = new THREE.Mesh(
    new THREE.CircleGeometry(beamRadiusMm * 0.36, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: PALETTE.cream,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  spotDisc.position.y = topY;
  beamGroup.add(spotDisc);

  const ringPoints = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    ringPoints.push(new THREE.Vector3(Math.cos(a) * beamRadiusMm, topY + 0.002, Math.sin(a) * beamRadiusMm));
  }
  beamGroup.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ringPoints),
      new THREE.LineBasicMaterial({ color: PALETTE.copperGlow, transparent: true, opacity: 0.88 })
    )
  );

  const crossLen = 0.24;
  const crossPts = [
    -crossLen, topY + 0.002, 0, -beamRadiusMm * 1.25, topY + 0.002, 0,
    beamRadiusMm * 1.25, topY + 0.002, 0, crossLen, topY + 0.002, 0,
    0, topY + 0.002, -crossLen, 0, topY + 0.002, -beamRadiusMm * 1.25,
    0, topY + 0.002, beamRadiusMm * 1.25, 0, topY + 0.002, crossLen,
  ];
  const crossGeo = new THREE.BufferGeometry();
  crossGeo.setAttribute("position", new THREE.Float32BufferAttribute(crossPts, 3));
  beamGroup.add(
    new THREE.LineSegments(
      crossGeo,
      new THREE.LineBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0.82 })
    )
  );

  return { beamGroup, coneMat };
}

/**
 * Build the 3D 46x46 displaced thermal reflection relief mesh from fused simulation data,
 * with pre-allocated morph displacement buffers, traveling Z iso-contour scanline,
 * void peak halos, and 3D hover elevation pin.
 */
function buildReliefGroup(sim) {
  const group = new THREE.Group();
  const baseY = -SLAB_THICKNESS * 0.5;
  const datumY = baseY + 0.04;

  // Heightmap plane (46 x 46 vertices matching exact simulation coordinates)
  const geo = new THREE.PlaneGeometry(SLAB_SIZE, SLAB_SIZE, N - 1, N - 1);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const baseColors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();
  const disp = new Float32Array(N * N);
  const xCoords = new Float32Array(N);

  for (let ix = 0; ix < N; ix++) {
    xCoords[ix] = mmToWorld(ix);
  }

  for (let iy = 0; iy < N; iy++) {
    for (let ix = 0; ix < N; ix++) {
      const idx = iy * N + ix;
      const t = clamp01((sim.fused[idx] - sim.lo) / (sim.hi - sim.lo));
      const d = t * RELIEF_MAX_HEIGHT;
      disp[idx] = d;
      pos.setY(idx, datumY + d);

      const [r, g, b] = sampleThermalStop(t);
      color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      const cOff = idx * 3;
      colors[cOff] = color.r;
      colors[cOff + 1] = color.g;
      colors[cOff + 2] = color.b;
      baseColors[cOff] = color.r;
      baseColors[cOff + 1] = color.g;
      baseColors[cOff + 2] = color.b;
    }
  }
  const colorAttr = new THREE.BufferAttribute(colors, 3);
  geo.setAttribute("color", colorAttr);
  geo.computeVertexNormals();

  const surfaceMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.14,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });
  const surfaceMesh = new THREE.Mesh(geo, surfaceMat);
  surfaceMesh.renderOrder = 1;
  group.add(surfaceMesh);

  // Subtle topographic grid lines every 3 px across the surface (with base displacement array)
  const gridPts = [];
  const gridDispList = [];
  for (let iy = 0; iy < N; iy += 3) {
    for (let ix = 0; ix < N - 1; ix++) {
      const i0 = iy * N + ix;
      const i1 = iy * N + ix + 1;
      gridPts.push(
        pos.getX(i0), datumY + 0.004 + disp[i0], pos.getZ(i0),
        pos.getX(i1), datumY + 0.004 + disp[i1], pos.getZ(i1)
      );
      gridDispList.push(disp[i0], disp[i1]);
    }
  }
  for (let ix = 0; ix < N; ix += 3) {
    for (let iy = 0; iy < N - 1; iy++) {
      const i0 = iy * N + ix;
      const i1 = (iy + 1) * N + ix;
      gridPts.push(
        pos.getX(i0), datumY + 0.004 + disp[i0], pos.getZ(i0),
        pos.getX(i1), datumY + 0.004 + disp[i1], pos.getZ(i1)
      );
      gridDispList.push(disp[i0], disp[i1]);
    }
  }
  const gridGeo = new THREE.BufferGeometry();
  const gridPos = new THREE.Float32BufferAttribute(gridPts, 3);
  gridGeo.setAttribute("position", gridPos);
  const gridBaseDisp = new Float32Array(gridDispList);
  const gridLines = new THREE.LineSegments(
    gridGeo,
    new THREE.LineBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0.2 })
  );
  gridLines.renderOrder = 2;
  group.add(gridLines);

  // Segmentation mask contour lifted onto the 3D relief peaks
  const contourPts = [];
  const contourDispList = [];
  const maskAt = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? sim.mask[y * N + x] : 0);
  const dispAt = (x, y) => {
    const cx = Math.min(N - 1, Math.max(0, x));
    const cy = Math.min(N - 1, Math.max(0, y));
    return disp[cy * N + cx];
  };
  const step = SLAB_SIZE / (N - 1);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (!maskAt(x, y)) continue;
      const wx = mmToWorld(x);
      const wz = mmToWorld(y);
      const d = dispAt(x, y);
      const h = datumY + 0.012 + d;
      if (!maskAt(x, y - 1)) {
        contourPts.push(wx - step * 0.5, h, wz - step * 0.5, wx + step * 0.5, h, wz - step * 0.5);
        contourDispList.push(d, d);
      }
      if (!maskAt(x, y + 1)) {
        contourPts.push(wx - step * 0.5, h, wz + step * 0.5, wx + step * 0.5, h, wz + step * 0.5);
        contourDispList.push(d, d);
      }
      if (!maskAt(x - 1, y)) {
        contourPts.push(wx - step * 0.5, h, wz - step * 0.5, wx - step * 0.5, h, wz + step * 0.5);
        contourDispList.push(d, d);
      }
      if (!maskAt(x + 1, y)) {
        contourPts.push(wx + step * 0.5, h, wz - step * 0.5, wx + step * 0.5, h, wz + step * 0.5);
        contourDispList.push(d, d);
      }
    }
  }
  const contourGeo = new THREE.BufferGeometry();
  const contourPos = new THREE.Float32BufferAttribute(contourPts, 3);
  contourGeo.setAttribute("position", contourPos);
  const contourBaseDisp = new Float32Array(contourDispList);
  const contourLines = new THREE.LineSegments(
    contourGeo,
    new THREE.LineBasicMaterial({ color: PALETTE.cream, transparent: true, opacity: 0.92 })
  );
  contourLines.renderOrder = 2;
  group.add(contourLines);

  // Bilinear displacement sampler in [0..N-1] mm coordinates
  const sampleBilinearDisp = (fx, fy) => {
    const cx = Math.min(N - 1, Math.max(0, fx));
    const cy = Math.min(N - 1, Math.max(0, fy));
    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const x1 = Math.min(N - 1, x0 + 1);
    const y1 = Math.min(N - 1, y0 + 1);
    const tx = cx - x0;
    const ty = cy - y0;
    const d00 = disp[y0 * N + x0];
    const d10 = disp[y0 * N + x1];
    const d01 = disp[y1 * N + x0];
    const d11 = disp[y1 * N + x1];
    return (d00 * (1 - tx) + d10 * tx) * (1 - ty) + (d01 * (1 - tx) + d11 * tx) * ty;
  };

  // Void peak iso-contour rings that gently illuminate when the Z scanline passes
  const voidPeakRings = VOIDS.map((v) => {
    const segs = 36;
    const pts = [];
    const ringDisp = new Float32Array(segs);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const mx = v.x + Math.cos(a) * v.rx * 0.78;
      const my = v.y + Math.sin(a) * v.ry * 0.78;
      const d = sampleBilinearDisp(mx, my);
      ringDisp[s] = d;
      pts.push(mmToWorld(mx), datumY + 0.016 + d, mmToWorld(my));
    }
    const rGeo = new THREE.BufferGeometry();
    const rPos = new THREE.Float32BufferAttribute(pts, 3);
    rGeo.setAttribute("position", rPos);
    const rMat = new THREE.LineBasicMaterial({
      color: PALETTE.copperGlow,
      transparent: true,
      opacity: 0.22,
    });
    rMat.userData.dynamicOpacity = true;
    const loop = new THREE.LineLoop(rGeo, rMat);
    loop.renderOrder = 3;
    group.add(loop);
    return { def: v, pos: rPos, baseDisp: ringDisp, mat: rMat, loop };
  });

  // Traveling copper topographic scanline + subtle trailing iso-profile across the Z axis
  const buildScanProfileLine = (hexColor) => {
    const arr = new Float32Array(N * 3);
    for (let ix = 0; ix < N; ix++) {
      arr[ix * 3] = xCoords[ix];
      arr[ix * 3 + 1] = datumY + 0.015;
      arr[ix * 3 + 2] = 0;
    }
    const lGeo = new THREE.BufferGeometry();
    const lPos = new THREE.BufferAttribute(arr, 3);
    lGeo.setAttribute("position", lPos);
    const lMat = new THREE.LineBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0,
    });
    lMat.userData.dynamicOpacity = true;
    const line = new THREE.Line(lGeo, lMat);
    line.visible = false;
    line.renderOrder = 4;
    group.add(line);
    return { line, pos: lPos, mat: lMat };
  };

  const scanWave = buildScanProfileLine(PALETTE.copperGlow);
  const scanTrail = buildScanProfileLine(PALETTE.accentLight);

  // Crisp 3D vertical elevation pin + floating surface ring for raycast hover
  const probeGroup = new THREE.Group();
  probeGroup.visible = false;

  const stemGeo = new THREE.BufferGeometry();
  const stemPos = new THREE.Float32BufferAttribute([0, datumY, 0, 0, datumY + 0.3, 0], 3);
  stemGeo.setAttribute("position", stemPos);
  const stemMat = new THREE.LineBasicMaterial({
    color: PALETTE.cream,
    transparent: true,
    opacity: 0.92,
  });
  stemMat.userData.dynamicOpacity = true;
  const stemLine = new THREE.Line(stemGeo, stemMat);
  stemLine.renderOrder = 5;
  probeGroup.add(stemLine);

  const pinHeadMat = new THREE.MeshBasicMaterial({
    color: PALETTE.cream,
    transparent: true,
    opacity: 0.96,
  });
  pinHeadMat.userData.dynamicOpacity = true;
  const pinHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), pinHeadMat);
  pinHead.renderOrder = 5;
  probeGroup.add(pinHead);

  const pinContactMat = new THREE.MeshBasicMaterial({
    color: PALETTE.copperGlow,
    transparent: true,
    opacity: 0.95,
  });
  pinContactMat.userData.dynamicOpacity = true;
  const pinContact = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), pinContactMat);
  pinContact.renderOrder = 5;
  probeGroup.add(pinContact);

  const probeRingPts = [];
  const probeRingSegs = 32;
  const probeRingRadius = mmRadiusToWorld(1.55);
  for (let i = 0; i < probeRingSegs; i++) {
    const a = (i / probeRingSegs) * Math.PI * 2;
    probeRingPts.push(new THREE.Vector3(Math.cos(a) * probeRingRadius, 0, Math.sin(a) * probeRingRadius));
  }
  const probeRingMat = new THREE.LineBasicMaterial({
    color: PALETTE.copperGlow,
    transparent: true,
    opacity: 0.94,
  });
  probeRingMat.userData.dynamicOpacity = true;
  const probeRing = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(probeRingPts), probeRingMat);
  probeRing.renderOrder = 5;
  probeGroup.add(probeRing);

  group.add(probeGroup);

  // Dark plinth base positioned just beneath the heightmap floor (avoids coplanar z-fighting)
  const plinthGeo = new THREE.BoxGeometry(SLAB_SIZE, 0.08, SLAB_SIZE);
  const plinth = new THREE.Mesh(
    plinthGeo,
    new THREE.MeshStandardMaterial({
      color: 0x15181d,
      roughness: 0.58,
      metalness: 0.18,
      transparent: true,
      opacity: 1,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
  );
  plinth.position.y = baseY - 0.006;
  plinth.renderOrder = 0;
  group.add(plinth);

  const plinthEdgeGeo = new THREE.BoxGeometry(SLAB_SIZE + 0.003, 0.08 + 0.003, SLAB_SIZE + 0.003);
  const plinthEdges = createEdgesLine(plinthEdgeGeo, 0xb3b7bf, 0.72);
  plinthEdges.position.y = baseY - 0.006;
  plinthEdges.renderOrder = 1;
  group.add(plinthEdges);

  const fadeEntries = collectStaticFadeEntries(group);

  let lastMorphEase = 1;
  const setMorphElevation = (ease, force = false) => {
    const e = clamp01(ease);
    if (!force && Math.abs(e - lastMorphEase) < 1e-5) return;
    lastMorphEase = e;

    const pArr = pos.array;
    for (let i = 0; i < N * N; i++) {
      pArr[i * 3 + 1] = datumY + disp[i] * e;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const gArr = gridPos.array;
    for (let i = 0, len = gridBaseDisp.length; i < len; i++) {
      gArr[i * 3 + 1] = datumY + 0.004 + gridBaseDisp[i] * e;
    }
    gridPos.needsUpdate = true;

    const cArr = contourPos.array;
    for (let i = 0, len = contourBaseDisp.length; i < len; i++) {
      cArr[i * 3 + 1] = datumY + 0.012 + contourBaseDisp[i] * e;
    }
    contourPos.needsUpdate = true;

    for (let v = 0; v < voidPeakRings.length; v++) {
      const vr = voidPeakRings[v];
      const rArr = vr.pos.array;
      for (let s = 0, len = vr.baseDisp.length; s < len; s++) {
        rArr[s * 3 + 1] = datumY + 0.016 + vr.baseDisp[s] * e;
      }
      vr.pos.needsUpdate = true;
    }
  };

  let colorsModified = false;
  const resetVertexColors = () => {
    if (!colorsModified) return;
    colorAttr.array.set(baseColors);
    colorAttr.needsUpdate = true;
    colorsModified = false;
  };

  const markColorsModified = () => {
    colorsModified = true;
    colorAttr.needsUpdate = true;
  };

  return {
    group,
    surfaceMesh,
    datumY,
    disp,
    xCoords,
    colorAttr,
    baseColors,
    voidPeakRings,
    scanWave,
    scanTrail,
    probe: {
      group: probeGroup,
      stemPos,
      stemMat,
      pinHead,
      pinHeadMat,
      pinContact,
      pinContactMat,
      ring: probeRing,
      ringMat: probeRingMat,
      surfaceY: datumY,
    },
    fadeEntries,
    setMorphElevation,
    resetVertexColors,
    markColorsModified,
  };
}

/**
 * Initialize Stage 1: 3D Terahertz FDM Polymer Specimen & Reflection Relief (#thz-3d).
 */
function initThzStage() {
  const container = document.getElementById("thz-3d");
  if (!container) return null;

  const figure = document.getElementById("thz-figure");
  const readout = document.getElementById("readout");
  const selectedTab = figure?.querySelector("[data-band][aria-selected='true']");
  let currentMode = selectedTab?.dataset.band || "3d-specimen";

  const initialCamPos = currentMode === "3d-relief" ? THZ_CAM_RELIEF : THZ_CAM_SPECIMEN;

  const stage = createStage(container, {
    orbit: true,
    fov: 38,
    cameraPos: initialCamPos,
    target: THZ_CAM_TARGET,
    minPolarAngle: 0.18,
    maxPolarAngle: Math.PI * 0.62,
  });
  if (!stage.isSupported) return null;

  const { scene, camera, renderer, controls } = stage;

  // Lighting
  scene.add(new THREE.AmbientLight(0xeeece6, 0.68));
  scene.add(new THREE.HemisphereLight(PALETTE.cream, 0x090b0d, 0.54));
  const keyLight = new THREE.DirectionalLight(PALETTE.cream, 1.95);
  keyLight.position.set(4.2, 6.8, 4.8);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(PALETTE.copperGlow, 1.25);
  rimLight.position.set(-4.5, 3.2, -4.2);
  scene.add(rimLight);

  const sim = computeThzSimulation();
  const rootGroup = new THREE.Group();
  rootGroup.add(buildThzReferenceStage(-SLAB_THICKNESS * 0.5 - 0.058));

  const specimen = buildSpecimenGroup();
  const relief = buildReliefGroup(sim);
  rootGroup.add(specimen.group);
  rootGroup.add(relief.group);
  scene.add(rootGroup);

  // Morph & spherical camera glide state (pre-allocated vectors/sphericals)
  let targetMorph = currentMode === "3d-relief" ? 1 : 0;
  let reliefMorph = targetMorph;
  let lastAppliedBlend = -1;

  const camDefaultTarget = new THREE.Vector3(THZ_CAM_TARGET[0], THZ_CAM_TARGET[1], THZ_CAM_TARGET[2]);
  const camSpecVec = new THREE.Vector3(THZ_CAM_SPECIMEN[0], THZ_CAM_SPECIMEN[1], THZ_CAM_SPECIMEN[2]);
  const camReliefVec = new THREE.Vector3(THZ_CAM_RELIEF[0], THZ_CAM_RELIEF[1], THZ_CAM_RELIEF[2]);
  const camFromSph = new THREE.Spherical();
  const camToSph = new THREE.Spherical();
  const camCurSph = new THREE.Spherical();
  const camOffsetVec = new THREE.Vector3();
  let camGlideActive = false;
  let camGlideProgress = 1;

  // Pre-allocated warm highlight color target for relief scanline illumination
  const reliefGlowColor = new THREE.Color(PALETTE.cream);

  const hideReliefProbe = () => {
    if (relief.probe.group.visible) {
      relief.probe.group.visible = false;
    }
  };

  const clearEchoRings = () => {
    for (let i = 0; i < specimen.echoPool.length; i++) {
      const e = specimen.echoPool[i];
      e.active = false;
      e.mesh.visible = false;
    }
  };

  const syncMorphState = (morphValue, force = false) => {
    const m = clamp01(morphValue);
    if (!force && Math.abs(m - lastAppliedBlend) < 1e-5) return;
    lastAppliedBlend = m;

    const ease = smoothstep01(m);
    const specimenBlend = 1 - ease;
    const reliefBlend = ease;

    specimen.group.visible = specimenBlend >= 0.01;
    relief.group.visible = reliefBlend >= 0.01;

    if (specimen.group.visible) {
      applyFadeEntries(specimen.fadeEntries, specimenBlend);
    } else {
      clearEchoRings();
    }
    if (relief.group.visible) {
      applyFadeEntries(relief.fadeEntries, reliefBlend);
      relief.setMorphElevation(ease, force);
    }
  };

  const startCameraGlide = (destVec) => {
    if (controls?._sphericalDelta) {
      controls._sphericalDelta.set(0, 0, 0);
    }
    const pivot = controls ? controls.target : camDefaultTarget;
    if (prefersReducedMotion()) {
      camGlideActive = false;
      camera.position.copy(destVec);
      camera.lookAt(pivot);
      if (controls) controls.update();
      return;
    }

    camOffsetVec.copy(camera.position).sub(pivot);
    if (camOffsetVec.lengthSq() < 1e-4) {
      camGlideActive = false;
      return;
    }
    camFromSph.setFromVector3(camOffsetVec);

    camOffsetVec.copy(destVec).sub(pivot);
    camToSph.setFromVector3(camOffsetVec);

    let dTheta = camToSph.theta - camFromSph.theta;
    while (dTheta > Math.PI) dTheta -= Math.PI * 2;
    while (dTheta < -Math.PI) dTheta += Math.PI * 2;
    camToSph.theta = camFromSph.theta + dTheta;

    if (
      Math.abs(camToSph.radius - camFromSph.radius) < 1e-3 &&
      Math.abs(camToSph.phi - camFromSph.phi) < 1e-3 &&
      Math.abs(dTheta) < 1e-3
    ) {
      camGlideActive = false;
      return;
    }

    camGlideProgress = 0;
    camGlideActive = true;
  };

  let initialized = false;
  const applyMode = (mode) => {
    const prevMode = currentMode;
    currentMode = mode;
    const isSpecimen = mode === "3d-specimen";
    const isRelief = mode === "3d-relief";
    const is3d = isSpecimen || isRelief;

    if (!isRelief) {
      hideReliefProbe();
    }

    if (isSpecimen) {
      targetMorph = 0;
    } else if (isRelief) {
      targetMorph = 1;
    }

    if (!initialized || prefersReducedMotion()) {
      reliefMorph = targetMorph;
      syncMorphState(reliefMorph, true);
      if (initialized && is3d) {
        startCameraGlide(isRelief ? camReliefVec : camSpecVec);
      }
      if (prefersReducedMotion()) {
        clearEchoRings();
        relief.scanWave.line.visible = false;
        relief.scanTrail.line.visible = false;
        relief.resetVertexColors();
      }
    } else if (is3d && prevMode !== mode) {
      // Ensure both groups wake smoothly at the start of a morph transition
      syncMorphState(reliefMorph, true);
      startCameraGlide(isRelief ? camReliefVec : camSpecVec);
    } else if (!is3d) {
      camGlideActive = false;
    }

    stage.setActive(is3d);
    if (is3d) {
      stage.render();
    }
  };

  applyMode(currentMode);
  initialized = true;

  const onThzMode = (e) => {
    const mode = e?.detail?.mode;
    if (mode) applyMode(mode);
  };
  document.addEventListener("thz:mode", onThzMode);

  // Scroll-coupled pitch tilt (+-0.05 rad on rootGroup.rotation.x)
  let targetScrollTilt = 0;
  let currentScrollTilt = 0;
  const updateScrollTilt = () => {
    if (!figure || prefersReducedMotion()) {
      targetScrollTilt = 0;
      return;
    }
    const rect = figure.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 1;
    const figCenter = rect.top + rect.height * 0.5;
    const norm = THREE.MathUtils.clamp((vh * 0.5 - figCenter) / (vh * 0.65), -1, 1);
    targetScrollTilt = norm * 0.05;
  };
  updateScrollTilt();
  window.addEventListener("scroll", updateScrollTilt, { passive: true });
  window.addEventListener("resize", updateScrollTilt, { passive: true });

  // Cancel active camera glide immediately on manual orbit interaction
  const onControlsStart = () => {
    camGlideActive = false;
  };
  if (controls) {
    controls.addEventListener("start", onControlsStart);
  }

  // Subtle raycast hover over 3D specimen or relief to update #readout & relief elevation pin
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tempLocalPt = new THREE.Vector3();
  let isDragging = false;

  const updateReliefProbeAt = (lx, ly, lz, blend) => {
    const p = relief.probe;
    p.surfaceY = ly;
    p.group.visible = blend >= 0.05;
    p.group.position.set(lx, 0, lz);

    const topPinY = ly + 0.24;
    p.stemPos.setXYZ(0, 0, relief.datumY, 0);
    p.stemPos.setXYZ(1, 0, topPinY, 0);
    p.stemPos.needsUpdate = true;

    p.pinHead.position.set(0, topPinY, 0);
    p.pinContact.position.set(0, ly + 0.008, 0);
    p.ring.position.set(0, ly + 0.016, 0);

    p.stemMat.opacity = 0.92 * blend;
    p.pinHeadMat.opacity = 0.96 * blend;
    p.pinContactMat.opacity = 0.95 * blend;
    p.ringMat.opacity = 0.94 * blend;
  };

  const onPointerDown = () => {
    isDragging = true;
    camGlideActive = false;
    hideReliefProbe();
  };
  const onPointerUp = () => {
    isDragging = false;
  };
  const onPointerMove = (e) => {
    if (isDragging || container.hidden) return;
    if (currentMode !== "3d-specimen" && currentMode !== "3d-relief") return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const target = currentMode === "3d-specimen" ? specimen.pickPlane : relief.surfaceMesh;
    const hits = raycaster.intersectObject(target, false);
    if (!hits.length) {
      const wasVisible = relief.probe.group.visible;
      hideReliefProbe();
      if (readout) readout.textContent = THZ_IDLE_READOUT[currentMode];
      if (wasVisible && prefersReducedMotion()) stage.render();
      return;
    }

    tempLocalPt.copy(hits[0].point);
    rootGroup.worldToLocal(tempLocalPt);
    const { x, y } = worldToMm(tempLocalPt.x, tempLocalPt.z);

    if (currentMode === "3d-specimen") {
      hideReliefProbe();
      if (readout) {
        const hitVoid = VOIDS.find((v) => ((x - v.x) / v.rx) ** 2 + ((y - v.y) / v.ry) ** 2 <= 1.15);
        readout.textContent = hitVoid
          ? `x ${String(x).padStart(2, "0")} mm  y ${String(y).padStart(2, "0")} mm · ${hitVoid.name}`
          : `x ${String(x).padStart(2, "0")} mm  y ${String(y).padStart(2, "0")} mm · 45° infill`;
      }
    } else {
      updateReliefProbeAt(tempLocalPt.x, tempLocalPt.y, tempLocalPt.z, smoothstep01(reliefMorph));
      if (readout) {
        const val = sim.fused[y * N + x];
        readout.textContent = `x ${String(x).padStart(2, "0")} mm  y ${String(y).padStart(2, "0")} mm  norm ${val.toFixed(3)}`;
      }
      if (prefersReducedMotion()) stage.render();
    }
  };
  const onPointerLeave = () => {
    isDragging = false;
    const wasVisible = relief.probe.group.visible;
    hideReliefProbe();
    if (!container.hidden && readout && THZ_IDLE_READOUT[currentMode]) {
      readout.textContent = THZ_IDLE_READOUT[currentMode];
    }
    if (wasVisible && prefersReducedMotion()) stage.render();
  };

  renderer.domElement.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  renderer.domElement.addEventListener("pointermove", onPointerMove, { passive: true });
  renderer.domElement.addEventListener("pointerleave", onPointerLeave, { passive: true });

  const motionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  const onMotionPrefChange = () => {
    if (prefersReducedMotion()) {
      camGlideActive = false;
      reliefMorph = targetMorph;
      currentScrollTilt = 0;
      rootGroup.rotation.x = 0;
      clearEchoRings();
      relief.scanWave.line.visible = false;
      relief.scanTrail.line.visible = false;
      relief.resetVertexColors();
      syncMorphState(reliefMorph, true);
      stage.render();
    } else {
      updateScrollTilt();
    }
  };
  if (motionQuery && typeof motionQuery.addEventListener === "function") {
    motionQuery.addEventListener("change", onMotionPrefChange);
  }

  // Spawn a subsurface time-of-flight reflection echo ring from the pre-allocated pool
  const spawnEchoRing = (wx, wy, wz, endRadius, strength) => {
    let slot = null;
    for (let i = 0; i < specimen.echoPool.length; i++) {
      if (!specimen.echoPool[i].active) {
        slot = specimen.echoPool[i];
        break;
      }
    }
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.88;
    slot.startY = wy + 0.01;
    slot.endY = specimen.topY + 0.016;
    slot.startR = 0.042;
    slot.endR = endRadius;
    slot.strength = strength;
    slot.mesh.position.set(wx, slot.startY, wz);
    slot.mesh.scale.set(slot.startR, 1, slot.startR);
    slot.mat.color.setHex(PALETTE.cream);
    slot.mat.opacity = 0;
    slot.mesh.visible = true;
  };

  const updateScanProfile = (profileObj, rowFloat, morphEase, opacityValue) => {
    if (rowFloat < 0 || rowFloat > N - 1 || opacityValue <= 0.005) {
      profileObj.line.visible = false;
      return;
    }
    profileObj.line.visible = true;
    profileObj.mat.opacity = opacityValue;

    const y0 = Math.floor(rowFloat);
    const y1 = Math.min(N - 1, y0 + 1);
    const fy = rowFloat - y0;
    const wz = mmToWorld(rowFloat);
    const pArr = profileObj.pos.array;
    const dArr = relief.disp;
    const xArr = relief.xCoords;
    const base = relief.datumY + 0.015;

    for (let ix = 0; ix < N; ix++) {
      const d = dArr[y0 * N + ix] * (1 - fy) + dArr[y1 * N + ix] * fy;
      const off = ix * 3;
      pArr[off] = xArr[ix];
      pArr[off + 1] = base + d * morphEase;
      pArr[off + 2] = wz;
    }
    profileObj.pos.needsUpdate = true;
  };

  // Unified Stage 1 animation loop: morph, camera glide, scroll pitch, specimen beam + echo rings, live 3D relief scan
  stage.setAnimationLoop((elapsed, delta) => {
    const is3d = currentMode === "3d-specimen" || currentMode === "3d-relief";
    if (!is3d) return;

    if (prefersReducedMotion()) {
      reliefMorph = targetMorph;
      syncMorphState(reliefMorph);
      rootGroup.rotation.x = 0;
      return;
    }

    const dt = Math.max(0, delta || 0);

    // 1. Exponential damping on reliefMorph (0 = specimen, 1 = relief)
    const morphDiff = targetMorph - reliefMorph;
    if (dt > 0 && Math.abs(morphDiff) > 0.0004) {
      reliefMorph += morphDiff * (1 - Math.exp(-7.5 * dt));
      if (Math.abs(targetMorph - reliefMorph) <= 0.0004) {
        reliefMorph = targetMorph;
      }
    } else if (Math.abs(morphDiff) <= 0.0004) {
      reliefMorph = targetMorph;
    }
    syncMorphState(reliefMorph);

    const morphEase = smoothstep01(reliefMorph);
    const specimenBlend = 1 - morphEase;
    const reliefBlend = morphEase;

    // 2. Smooth spherical camera arc glide (auto-cancelled on pointerdown / controls start)
    if (camGlideActive && dt > 0) {
      camGlideProgress += (1 - camGlideProgress) * (1 - Math.exp(-6.5 * dt));
      if (1 - camGlideProgress < 0.001) {
        camGlideProgress = 1;
        camGlideActive = false;
      }
      const gEase = smoothstep01(camGlideProgress);
      camCurSph.radius = THREE.MathUtils.lerp(camFromSph.radius, camToSph.radius, gEase);
      camCurSph.phi = THREE.MathUtils.lerp(camFromSph.phi, camToSph.phi, gEase);
      camCurSph.theta = THREE.MathUtils.lerp(camFromSph.theta, camToSph.theta, gEase);
      camCurSph.makeSafe();

      const pivot = controls ? controls.target : camDefaultTarget;
      camOffsetVec.setFromSpherical(camCurSph);
      camera.position.copy(pivot).add(camOffsetVec);
      camera.lookAt(pivot);
    }

    // 3. Scroll-coupled pitch tilt (+-0.05 rad) + gentle resting azimuth breath
    if (dt > 0) {
      currentScrollTilt += (targetScrollTilt - currentScrollTilt) * (1 - Math.exp(-8.5 * dt));
    } else {
      currentScrollTilt = targetScrollTilt;
    }
    rootGroup.rotation.x = currentScrollTilt;

    if (controls && !isDragging) {
      rootGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.055;
    }

    // 4. Specimen choreography: raster THz focal beam + subsurface void ToF echo rings
    if (specimen.group.visible) {
      const minMm = 6;
      const maxMm = 39;
      const span = maxMm - minMm;
      const period = 10.5;
      const phase = (elapsed % period) / period;
      const rows = 8;
      const rowFloat = phase * rows;
      const rowIdx = Math.floor(rowFloat);
      const rowFrac = rowFloat - rowIdx;
      const xMm = rowIdx % 2 === 0 ? minMm + rowFrac * span : maxMm - rowFrac * span;
      const yMm = minMm + ((rowIdx + 0.5) / rows) * span;
      const beamWx = mmToWorld(xMm);
      const beamWz = mmToWorld(yMm);

      specimen.beamGroup.position.set(beamWx, 0, beamWz);

      let beamOverVoid = 0;
      for (let i = 0; i < specimen.voidAssemblies.length; i++) {
        const va = specimen.voidAssemblies[i];
        const q = ((xMm - va.def.x) / (va.def.rx * 1.25)) ** 2 + ((yMm - va.def.y) / (va.def.ry * 1.25)) ** 2;
        const proximity = Math.max(0, 1 - q);
        beamOverVoid = Math.max(beamOverVoid, proximity);
        const pulse = 0.08 * Math.sin(elapsed * 2.4 + (va.def.x > 20 ? 0 : 1.5));
        va.outerCoreMat.emissiveIntensity = va.baseEmissive + pulse + proximity * 0.72;
        va.shell.rotation.y = elapsed * 0.14;

        // Emit rising copper time-of-flight reflection echo ring when focal cone sweeps void
        if (dt > 0 && proximity > 0.24 && specimenBlend > 0.25 && elapsed - va.lastEchoTime >= 0.27) {
          va.lastEchoTime = elapsed;
          const echoX = beamWx * 0.55 + va.wx * 0.45;
          const echoZ = beamWz * 0.55 + va.wz * 0.45;
          const maxR = Math.max(va.rxW, va.rzW) * 1.38;
          spawnEchoRing(echoX, va.wy, echoZ, maxR, 0.55 + proximity * 0.45);
        }
      }
      specimen.coneMat.opacity = (0.15 + beamOverVoid * 0.16) * specimenBlend;

      // Update active echo rings in pre-allocated pool
      for (let i = 0; i < specimen.echoPool.length; i++) {
        const echo = specimen.echoPool[i];
        if (!echo.active) continue;
        echo.age += dt;
        if (echo.age >= echo.duration) {
          echo.active = false;
          echo.mesh.visible = false;
          continue;
        }
        const u = echo.age / echo.duration;
        const riseEase = 1 - (1 - u) * (1 - u);
        const curY = THREE.MathUtils.lerp(echo.startY, echo.endY, riseEase);
        const curR = THREE.MathUtils.lerp(echo.startR, echo.endR, riseEase);
        echo.mesh.position.y = curY;
        echo.mesh.scale.set(curR, 1, curR);
        echo.mat.color.setHex(u < 0.24 ? PALETTE.cream : PALETTE.copperGlow);
        echo.mat.opacity = Math.sin(u * Math.PI) * (1 - u * 0.3) * 0.84 * echo.strength * specimenBlend;
      }
    }

    // 5. Live 3D Relief choreography: traveling Z topographic scanline + void peak illumination + hover pin pulse
    if (relief.group.visible) {
      const scanPeriod = 6.6;
      const scanCycle = (elapsed % scanPeriod) / scanPeriod;
      const scanRow = -2.4 + scanCycle * (N - 1 + 4.8);
      const edgeEnv = clamp01(Math.min(scanRow / 3.2, (N - 1 - scanRow) / 3.2));

      updateScanProfile(relief.scanWave, scanRow, morphEase, 0.86 * edgeEnv * reliefBlend);
      const trailRow = scanRow - 1.4;
      const trailEnv = clamp01(Math.min(trailRow / 3.2, (N - 1 - trailRow) / 3.2));
      updateScanProfile(relief.scanTrail, trailRow, morphEase, 0.36 * trailEnv * reliefBlend);

      // Compute void peak illumination envelopes as the Z scanline passes Void A (y=16.5) and Void B (y=30.5)
      let v0Boost = 0;
      let v1Boost = 0;
      for (let v = 0; v < relief.voidPeakRings.length; v++) {
        const vr = relief.voidPeakRings[v];
        const dy = scanRow - vr.def.y;
        const sigma = dy < 0 ? vr.def.ry * 0.78 : vr.def.ry * 2.15;
        const peakGlow = Math.exp(-0.5 * (dy / sigma) ** 2);
        if (v === 0) v0Boost = peakGlow;
        else v1Boost = peakGlow;

        vr.mat.color.setHex(peakGlow > 0.58 ? PALETTE.cream : PALETTE.copperGlow);
        vr.mat.opacity = (0.2 + peakGlow * 0.74) * reliefBlend;
      }

      // Gently illuminate surface vertices along the traveling iso-contour band and void peaks
      const cArr = relief.colorAttr.array;
      const bArr = relief.baseColors;
      const gr = reliefGlowColor.r;
      const gg = reliefGlowColor.g;
      const gb = reliefGlowColor.b;
      const v0 = VOIDS[0];
      const v1 = VOIDS[1];

      for (let iy = 0; iy < N; iy++) {
        const rDist = (iy - scanRow) / 1.45;
        const rowGlow = Math.abs(rDist) < 3.4 ? Math.exp(-0.5 * rDist * rDist) * 0.16 : 0;
        const dy0 = (iy - v0.y) / (v0.ry * 1.18);
        const dy1 = (iy - v1.y) / (v1.ry * 1.18);
        const checkV0 = v0Boost > 0.02 && Math.abs(dy0) < 1.5;
        const checkV1 = v1Boost > 0.02 && Math.abs(dy1) < 1.5;

        for (let ix = 0; ix < N; ix++) {
          let boost = rowGlow;
          if (checkV0) {
            const dx0 = (ix - v0.x) / (v0.rx * 1.18);
            const q0 = dx0 * dx0 + dy0 * dy0;
            if (q0 < 2.2) boost += Math.exp(-1.35 * q0) * v0Boost * 0.28;
          }
          if (checkV1) {
            const dx1 = (ix - v1.x) / (v1.rx * 1.18);
            const q1 = dx1 * dx1 + dy1 * dy1;
            if (q1 < 2.2) boost += Math.exp(-1.35 * q1) * v1Boost * 0.28;
          }
          const cOff = (iy * N + ix) * 3;
          if (boost > 0.003) {
            const f = Math.min(0.42, boost);
            cArr[cOff] = bArr[cOff] + (gr - bArr[cOff]) * f;
            cArr[cOff + 1] = bArr[cOff + 1] + (gg - bArr[cOff + 1]) * f;
            cArr[cOff + 2] = bArr[cOff + 2] + (gb - bArr[cOff + 2]) * f;
          } else {
            cArr[cOff] = bArr[cOff];
            cArr[cOff + 1] = bArr[cOff + 1];
            cArr[cOff + 2] = bArr[cOff + 2];
          }
        }
      }
      relief.markColorsModified();

      // Subtle breathing pulse on floating hover ring if active
      if (relief.probe.group.visible) {
        const ringScale = 1 + 0.065 * Math.sin(elapsed * 5.2);
        relief.probe.ring.scale.set(ringScale, 1, ringScale);
        relief.probe.pinHead.rotation.y = elapsed * 1.2;
        relief.probe.stemMat.opacity = 0.92 * reliefBlend;
        relief.probe.pinHeadMat.opacity = 0.96 * reliefBlend;
        relief.probe.pinContactMat.opacity = 0.95 * reliefBlend;
        relief.probe.ringMat.opacity = 0.94 * reliefBlend;
      }
    } else {
      relief.scanWave.line.visible = false;
      relief.scanTrail.line.visible = false;
    }
  });

  return () => {
    document.removeEventListener("thz:mode", onThzMode);
    window.removeEventListener("scroll", updateScrollTilt);
    window.removeEventListener("resize", updateScrollTilt);
    if (controls) {
      controls.removeEventListener("start", onControlsStart);
    }
    if (motionQuery && typeof motionQuery.removeEventListener === "function") {
      motionQuery.removeEventListener("change", onMotionPrefChange);
    }
    renderer.domElement.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    renderer.domElement.removeEventListener("pointermove", onPointerMove);
    renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
    disposeSceneResources(scene);
    stage.dispose();
  };
}

function getPlatePalette(band) {
  if (band.group === "rgb") {
    const isBlue = band.index === 1;
    const isGreen = band.index === 2;
    return {
      color: isBlue ? 0x265c8c : isGreen ? 0x246652 : 0xa34324,
      emissive: isBlue ? 0x1d4ed8 : isGreen ? 0x10b981 : PALETTE.accentLight,
      baseEmissive: 0.26,
      edge: isBlue ? 0x60a5fa : isGreen ? 0x34d399 : PALETTE.copperGlow,
      opacity: 0.64,
    };
  }
  if (band.group === "red-edge") {
    return {
      color: 0x5c342c,
      emissive: 0xb45309,
      baseEmissive: 0.14,
      edge: PALETTE.copperGlow,
      opacity: 0.52,
    };
  }
  if (band.group === "nir") {
    return {
      color: 0x3b2e58,
      emissive: 0x6d28d9,
      baseEmissive: 0.12,
      edge: 0xc4b5fd,
      opacity: 0.50,
    };
  }
  if (band.group === "coastal") {
    return {
      color: 0x254866,
      emissive: 0x0284c7,
      baseEmissive: 0.14,
      edge: 0x67e8f9,
      opacity: 0.54,
    };
  }
  return {
    color: 0x1e3a42,
    emissive: 0x0f766e,
    baseEmissive: 0.11,
    edge: 0x5eead4,
    opacity: 0.54,
  };
}

/**
 * Build the 3D Sentinel-2 13-band -> 1x1 projection (45 params) -> 3 RGB -> Frozen ResNet-50 assembly.
 */
function buildSpectralPipeline() {
  const pipeline = new THREE.Group();

  // Subtle stage baseline bar linking architecture modules
  const railGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-2.95, -0.78, 0),
    new THREE.Vector3(3.05, -0.78, 0),
  ]);
  pipeline.add(
    new THREE.Line(
      railGeo,
      new THREE.LineBasicMaterial({ color: 0x8a909a, transparent: true, opacity: 0.48 })
    )
  );

  // Bottleneck Frame: 1x1 Projection Matrix (45 params) at x = +0.16
  const projX = 0.16;
  const projGroup = new THREE.Group();
  projGroup.position.set(projX, 0, 0);

  const projFrameGeo = new THREE.BoxGeometry(0.14, 0.94, 0.86);
  const projFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0x261d19,
    emissive: PALETTE.accent,
    emissiveIntensity: 0.24,
    roughness: 0.25,
    metalness: 0.2,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  projGroup.add(new THREE.Mesh(projFrameGeo, projFrameMat));
  const projFrameEdges = createEdgesLine(projFrameGeo, PALETTE.copperGlow, 0.94);
  projGroup.add(projFrameEdges);

  // 45 luminous parameter nodes inside the 1x1 projection aperture: 3 output rows x 15 cols = 45
  const nodeGeo = new THREE.SphereGeometry(0.017, 8, 8);
  const nodeMat = new THREE.MeshBasicMaterial({ color: PALETTE.cream });
  const paramNodes = new THREE.InstancedMesh(nodeGeo, nodeMat, 45);
  const dummy = new THREE.Object3D();
  let nodeIdx = 0;
  for (let r = 0; r < 3; r++) {
    const ny = (1 - r) * 0.24;
    for (let c = 0; c < 15; c++) {
      const nz = (c - 7) * 0.048;
      dummy.position.set(0, ny, nz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      paramNodes.setMatrixAt(nodeIdx++, dummy.matrix);
    }
  }
  paramNodes.instanceMatrix.needsUpdate = true;
  projGroup.add(paramNodes);
  pipeline.add(projGroup);

  // Three RGB Output Channel planes at x = +1.06 .. +1.42
  const outputChannels = [
    { x: 1.06, y: 0.22, color: 0xcf6734, edge: PALETTE.copperGlow },
    { x: 1.24, y: 0.0, color: PALETTE.copperGlow, edge: PALETTE.cream },
    { x: 1.42, y: -0.22, color: 0x8a909a, edge: 0xb3b7bf },
  ];
  const outGeo = new THREE.BoxGeometry(0.052, 0.68, 0.62);
  outputChannels.forEach((ch) => {
    const chGroup = new THREE.Group();
    chGroup.position.set(ch.x, 0, 0);
    const mat = new THREE.MeshPhysicalMaterial({
      color: ch.color,
      emissive: ch.color,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(outGeo, mat);
    chGroup.add(mesh);
    const edges = createEdgesLine(outGeo, ch.edge, 0.9);
    chGroup.add(edges);
    pipeline.add(chGroup);

    ch.mesh = mesh;
    ch.mat = mat;
    ch.edgeMat = edges.material;
    ch.baseEmissive = 0.25;
    ch.baseOpacity = 0.52;
    ch.baseEdgeOpacity = 0.9;
  });

  // 13 Stacked 3D Spectral Band Plates (B1 .. B12) + converging projection beams
  const plateGeo = new THREE.BoxGeometry(0.052, 1.24, 1.04);
  const plateEntries = [];
  const platePickTargets = [];

  SENTINEL_BANDS.forEach((band, i) => {
    const px = -2.85 + i * 0.175;
    const style = getPlatePalette(band);

    const plateGroup = new THREE.Group();
    plateGroup.position.set(px, 0, 0);

    const mat = new THREE.MeshPhysicalMaterial({
      color: style.color,
      emissive: style.emissive,
      emissiveIntensity: style.baseEmissive,
      roughness: 0.28,
      metalness: 0.1,
      transparent: true,
      opacity: style.opacity,
      clearcoat: 0.35,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(plateGeo, mat);
    mesh.userData.bandIndex = i;
    plateGroup.add(mesh);
    platePickTargets.push(mesh);

    const edgeLines = createEdgesLine(plateGeo, style.edge, band.group === "rgb" ? 0.94 : 0.76);
    plateGroup.add(edgeLines);

    const ridgeGeo = new THREE.BoxGeometry(0.06, 0.032, band.group === "rgb" ? 0.46 : 0.22);
    const ridgeMat = new THREE.MeshBasicMaterial({
      color: band.group === "rgb" ? PALETTE.cream : style.edge,
      transparent: true,
      opacity: band.group === "rgb" ? 0.92 : 0.58,
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.y = 0.638;
    plateGroup.add(ridge);

    pipeline.add(plateGroup);

    const beamVerts = [];
    const pz = ((i - 6) / 6) * 0.22;
    outputChannels.forEach((ch) => {
      beamVerts.push(px + 0.03, 0, pz, projX, ch.y, pz * 0.45);
      beamVerts.push(projX, ch.y, pz * 0.45, ch.x - 0.03, 0, 0);
    });
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute("position", new THREE.Float32BufferAttribute(beamVerts, 3));
    const baseBeamColor = band.group === "rgb" ? PALETTE.copperGlow : 0x8a909a;
    const baseBeamOpacity = band.group === "rgb" ? 0.38 : 0.18;
    const beamMat = new THREE.LineBasicMaterial({
      color: baseBeamColor,
      transparent: true,
      opacity: baseBeamOpacity,
    });
    pipeline.add(new THREE.LineSegments(beamGeo, beamMat));

    plateEntries.push({
      band,
      style,
      plateGroup,
      mat,
      edgeLines,
      beamGeo,
      beamMat,
      baseBeamColor,
      baseBeamOpacity,
      px,
      pz,
      currentLift: 0,
      currentOpacity: style.opacity,
      currentEmissive: style.baseEmissive,
      currentBeamOpacity: baseBeamOpacity,
    });
  });

  // Stylized Frozen ResNet-50 residual block stack at x = +1.98 .. +2.82 (individual per-stage materials)
  const resnetSpecs = [
    { x: 1.98, w: 0.16, h: 0.86, d: 0.72 },
    { x: 2.24, w: 0.18, h: 0.72, d: 0.60 },
    { x: 2.52, w: 0.20, h: 0.58, d: 0.48 },
    { x: 2.82, w: 0.22, h: 0.44, d: 0.36 },
  ];
  const resnetStages = [];

  resnetSpecs.forEach((st, idx) => {
    const blockMat = new THREE.MeshPhysicalMaterial({
      color: 0x20242c,
      emissive: 0x15181d,
      emissiveIntensity: 0.28,
      roughness: 0.4,
      metalness: 0.22,
      transparent: true,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const bGeo = new THREE.BoxGeometry(st.w, st.h, st.d);
    const block = new THREE.Mesh(bGeo, blockMat);
    block.position.set(st.x, 0, 0);
    pipeline.add(block);

    const bEdgeGeo = new THREE.BoxGeometry(st.w + 0.003, st.h + 0.003, st.d + 0.003);
    const edges = createEdgesLine(bEdgeGeo, 0xb3b7bf, 0.78);
    edges.position.set(st.x, 0, 0);
    pipeline.add(edges);

    const prevX = idx === 0 ? outputChannels[2].x + 0.03 : resnetSpecs[idx - 1].x + resnetSpecs[idx - 1].w * 0.5;
    const nextX = st.x - st.w * 0.5;
    const linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(prevX, 0, 0),
      new THREE.Vector3(nextX, 0, 0),
    ]);
    const linkMat = new THREE.LineBasicMaterial({ color: 0x8a909a, transparent: true, opacity: 0.56 });
    pipeline.add(new THREE.Line(linkGeo, linkMat));

    let arcCurve = null;
    let arcMat = null;
    if (idx < resnetSpecs.length - 1) {
      const next = resnetSpecs[idx + 1];
      arcCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(st.x, st.h * 0.5, 0),
        new THREE.Vector3((st.x + next.x) * 0.5, st.h * 0.5 + 0.22, 0),
        new THREE.Vector3(next.x, next.h * 0.5, 0)
      );
      const arcGeo = new THREE.BufferGeometry().setFromPoints(arcCurve.getPoints(18));
      arcMat = new THREE.LineBasicMaterial({
        color: PALETTE.copperGlow,
        transparent: true,
        opacity: 0.48,
      });
      pipeline.add(new THREE.Line(arcGeo, arcMat));
    }

    resnetStages.push({
      ...st,
      block,
      blockMat,
      edgeMat: edges.material,
      linkMat,
      arcCurve,
      arcMat,
    });
  });

  // Final backbone link from stage 3 exit into classification headTip
  const lastStage = resnetSpecs[resnetSpecs.length - 1];
  const tailLinkGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(lastStage.x + lastStage.w * 0.5, 0, 0),
    new THREE.Vector3(2.99, 0, 0),
  ]);
  const tailLinkMat = new THREE.LineBasicMaterial({ color: 0x8a909a, transparent: true, opacity: 0.56 });
  pipeline.add(new THREE.Line(tailLinkGeo, tailLinkMat));

  const headTipMat = new THREE.MeshStandardMaterial({
    color: PALETTE.copperGlow,
    emissive: PALETTE.accentLight,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const headTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), headTipMat);
  headTip.position.set(3.08, 0, 0);
  pipeline.add(headTip);

  const pulseGeo = new THREE.SphereGeometry(0.026, 10, 10);
  const pulses = [0, 1, 2].map((k) => {
    const pMat = new THREE.MeshBasicMaterial({
      color: k === 1 ? PALETTE.cream : PALETTE.copperGlow,
    });
    const m = new THREE.Mesh(pulseGeo, pMat);
    m.userData.channel = k;
    pipeline.add(m);
    return m;
  });

  return {
    pipeline,
    projX,
    projFrameMat,
    projFrameEdgesMat: projFrameEdges.material,
    paramNodes,
    outputChannels,
    plateEntries,
    platePickTargets,
    resnetStages,
    tailLinkMat,
    headTip,
    headTipMat,
    pulses,
  };
}

/**
 * Initialize Stage 2: 3D Sentinel-2 Multispectral Projection Cube (#spectral-3d).
 */
function initSpectralStage() {
  const container = document.getElementById("spectral-3d");
  const wrap = document.getElementById("spectral-wrap") || container?.closest(".spectral-showcase") || document;
  const readout = document.getElementById("spectral-readout");
  const pills = [...wrap.querySelectorAll(".bands li[data-band-index]")];

  // Query DOM .flow spans for subtle forward-pass pipeline step sync (zero layout shift)
  const flowLead = wrap.querySelector(".flow > span:not(.flow-step)");
  const flowStepEls = [...wrap.querySelectorAll(".flow .flow-step")];
  const flowNodes = [flowLead, ...flowStepEls].filter(Boolean);
  flowNodes.forEach((el) => {
    el.style.transition = "color 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)";
  });

  let lastFlowActiveIdx = -2;
  const syncFlowStepDom = (stageIdx) => {
    if (stageIdx === lastFlowActiveIdx) return;
    lastFlowActiveIdx = stageIdx;
    for (let i = 0; i < flowNodes.length; i++) {
      const el = flowNodes[i];
      if (stageIdx < 0) {
        el.removeAttribute("data-flow-active");
        el.style.color = "";
        el.style.opacity = "";
      } else if (i === stageIdx) {
        el.setAttribute("data-flow-active", "true");
        el.style.opacity = "1";
        el.style.color = el.classList.contains("is-accent") ? "var(--ink)" : "var(--accent-ink)";
      } else {
        el.removeAttribute("data-flow-active");
        el.style.color = "";
        el.style.opacity = el.classList.contains("is-accent") ? "0.78" : "0.68";
      }
    }
  };

  let hoveredBand = null;
  let rayHoveredBand = null;
  let lockedBand = null;
  let onStateChange = () => {};

  const getEffectiveBand = () => hoveredBand ?? rayHoveredBand ?? lockedBand;

  const syncDomReadoutAndPills = () => {
    const active = getEffectiveBand();
    const highlightedPillIndex = lockedBand ?? rayHoveredBand;

    pills.forEach((li) => {
      const idx = Number(li.dataset.bandIndex);
      li.classList.toggle("is-active", highlightedPillIndex === idx);
    });

    if (readout) {
      if (active !== null && SENTINEL_BANDS[active]) {
        const b = SENTINEL_BANDS[active];
        readout.textContent = `${b.code} · ${b.nm} nm · ${b.region} · 1×1 conv → 3 ch`;
      } else {
        readout.textContent = SPECTRAL_IDLE_READOUT;
      }
    }
    onStateChange();
  };

  // Always bind pill interactivity so readout & active state work even without WebGL
  pills.forEach((li) => {
    const idx = Number(li.dataset.bandIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= SENTINEL_BANDS.length) return;

    li.addEventListener("pointerenter", () => {
      hoveredBand = idx;
      syncDomReadoutAndPills();
    });
    li.addEventListener("pointerleave", () => {
      if (hoveredBand === idx) hoveredBand = null;
      syncDomReadoutAndPills();
    });
    li.addEventListener("focus", () => {
      hoveredBand = idx;
      syncDomReadoutAndPills();
    });
    li.addEventListener("blur", () => {
      if (hoveredBand === idx) hoveredBand = null;
      syncDomReadoutAndPills();
    });
    li.addEventListener("click", () => {
      lockedBand = lockedBand === idx ? null : idx;
      syncDomReadoutAndPills();
    });
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        lockedBand = lockedBand === idx ? null : idx;
        syncDomReadoutAndPills();
      } else if (e.key === "Escape" && lockedBand !== null) {
        lockedBand = null;
        syncDomReadoutAndPills();
      }
    });
  });

  if (!container) return null;

  const stage = createStage(container, {
    orbit: true,
    fov: 34,
    cameraPos: [0.35, 1.42, 6.25],
    target: [0.05, 0.04, 0],
    minPolarAngle: 0.35,
    maxPolarAngle: Math.PI * 0.62,
    minAzimuthAngle: -Math.PI * 0.45,
    maxAzimuthAngle: Math.PI * 0.45,
  });
  if (!stage.isSupported) return null;

  const { scene, camera, renderer } = stage;

  // Responsive FOV fit so all 13 bands + ResNet stack stay framed on narrow & wide screens
  const fitCameraFov = (aspect) => {
    if (!aspect || !Number.isFinite(aspect)) return;
    const reqFov = THREE.MathUtils.radToDeg(2 * Math.atan(3.55 / (6.2 * Math.max(aspect, 0.9))));
    camera.fov = Math.max(33, Math.min(48, reqFov));
    camera.updateProjectionMatrix();
  };
  fitCameraFov(camera.aspect);
  stage.onResize((_w, _h, aspect) => fitCameraFov(aspect));

  // Lighting (strictly optical-bench cream, copperGlow, and neutral ink/slate)
  scene.add(new THREE.AmbientLight(0xeeece6, 0.78));
  scene.add(new THREE.HemisphereLight(PALETTE.cream, 0x090b0d, 0.58));
  const key = new THREE.DirectionalLight(PALETTE.cream, 1.8);
  key.position.set(2.5, 6.0, 5.2);
  scene.add(key);
  const warmRim = new THREE.DirectionalLight(PALETTE.copperGlow, 1.25);
  warmRim.position.set(-5.2, 2.2, 2.8);
  scene.add(warmRim);
  const neutralFill = new THREE.DirectionalLight(0xb3b7bf, 0.68);
  neutralFill.position.set(5.4, -1.6, -4.0);
  scene.add(neutralFill);

  const {
    pipeline,
    projX,
    projFrameMat,
    projFrameEdgesMat,
    paramNodes,
    outputChannels,
    plateEntries,
    platePickTargets,
    resnetStages,
    tailLinkMat,
    headTip,
    headTipMat,
    pulses,
  } = buildSpectralPipeline();
  scene.add(pipeline);

  // Pre-allocated scratch helpers (zero per-frame allocations)
  const apertureDummy = new THREE.Object3D();
  const tempArcPt = new THREE.Vector3();
  const colorA = new THREE.Color();
  const colorB = new THREE.Color();
  let apertureAtRest = true;

  const resetApertureNodes = () => {
    if (apertureAtRest) return;
    let idx = 0;
    for (let r = 0; r < 3; r++) {
      const ny = (1 - r) * 0.24;
      for (let c = 0; c < 15; c++) {
        const nz = (c - 7) * 0.048;
        apertureDummy.position.set(0, ny, nz);
        apertureDummy.scale.setScalar(1);
        apertureDummy.updateMatrix();
        paramNodes.setMatrixAt(idx++, apertureDummy.matrix);
      }
    }
    paramNodes.instanceMatrix.needsUpdate = true;
    apertureAtRest = true;
  };

  const resetDownstreamCascade = () => {
    resetApertureNodes();
    projFrameEdgesMat.opacity = 0.94;
    projFrameEdgesMat.color.setHex(PALETTE.copperGlow);
    for (let i = 0; i < outputChannels.length; i++) {
      const ch = outputChannels[i];
      ch.mat.emissiveIntensity = ch.baseEmissive;
      ch.mat.opacity = ch.baseOpacity;
      ch.edgeMat.opacity = ch.baseEdgeOpacity;
      ch.edgeMat.color.setHex(ch.edge);
    }
    for (let i = 0; i < resnetStages.length; i++) {
      const st = resnetStages[i];
      st.blockMat.emissive.setHex(0x15181d);
      st.blockMat.emissiveIntensity = 0.28;
      st.edgeMat.color.setHex(0xb3b7bf);
      st.edgeMat.opacity = 0.78;
      st.linkMat.color.setHex(0x8a909a);
      st.linkMat.opacity = 0.56;
      if (st.arcMat) {
        st.arcMat.color.setHex(PALETTE.copperGlow);
        st.arcMat.opacity = 0.48;
      }
    }
    tailLinkMat.color.setHex(0x8a909a);
    tailLinkMat.opacity = 0.56;
    headTipMat.emissiveIntensity = 0.65;
    headTip.scale.setScalar(1);
  };

  // Compute harmonic wave position sweeping 0..12 smoothly over ~7.5s
  const WAVE_PERIOD = 7.5;
  const getHarmonicWavePos = (elapsed) => {
    const cycle = (elapsed % WAVE_PERIOD) / WAVE_PERIOD;
    return -1.45 + cycle * 14.9;
  };

  const applyVisualTargets = (elapsed, dt) => {
    const active = getEffectiveBand();
    const reduced = prefersReducedMotion();
    const instant = dt <= 0 || reduced;
    const alpha = instant ? 1 : 1 - Math.exp(-12 * dt);
    const wavePos = active === null && !reduced ? getHarmonicWavePos(elapsed) : -10;

    for (let i = 0; i < plateEntries.length; i++) {
      const entry = plateEntries[i];
      let targetLift = 0;
      let targetOpacity = entry.style.opacity;
      let targetEmissive = entry.style.baseEmissive;
      let targetEdgeOpacity = entry.band.group === "rgb" ? 0.94 : 0.76;
      let targetBeamOpacity = entry.baseBeamOpacity;
      let highlightBlend = 0;

      if (active !== null) {
        if (active === i) {
          targetLift = 0.26;
          targetOpacity = 0.88;
          targetEmissive = 0.72;
          targetEdgeOpacity = 1.0;
          targetBeamOpacity = 0.9;
          highlightBlend = 1.0;
        } else {
          targetLift = 0;
          targetOpacity = entry.style.opacity * 0.62;
          targetEmissive = entry.style.baseEmissive * 0.55;
          targetEdgeOpacity = 0.42;
          targetBeamOpacity = 0.08;
          highlightBlend = 0;
        }
      } else if (!reduced) {
        const dist = (i - wavePos) / 1.28;
        const crest = Math.abs(dist) < 3.6 ? Math.exp(-0.5 * dist * dist) : 0;
        targetLift = crest * 0.086;
        targetOpacity = entry.style.opacity + (0.8 - entry.style.opacity) * crest * 0.72;
        targetEmissive = entry.style.baseEmissive + crest * 0.42;
        targetEdgeOpacity = Math.min(1, targetEdgeOpacity + crest * 0.22);
        targetBeamOpacity = entry.baseBeamOpacity + crest * 0.48;
        highlightBlend = crest * 0.82;
      }

      const prevLift = entry.currentLift;
      entry.currentLift += (targetLift - entry.currentLift) * alpha;
      entry.currentOpacity += (targetOpacity - entry.currentOpacity) * alpha;
      entry.currentEmissive += (targetEmissive - entry.currentEmissive) * alpha;
      entry.currentBeamOpacity += (targetBeamOpacity - entry.currentBeamOpacity) * alpha;

      entry.plateGroup.position.y = entry.currentLift;
      const s = 1 + (entry.currentLift / 0.26) * 0.055;
      entry.plateGroup.scale.setScalar(s);

      // Keep converging beam origin coupled to lifted plate Y (update buffer only when lift moved)
      if (instant || Math.abs(entry.currentLift - prevLift) > 1e-5) {
        const posAttr = entry.beamGeo.attributes.position;
        for (let c = 0; c < 3; c++) {
          posAttr.setY(c * 4, entry.currentLift);
        }
        posAttr.needsUpdate = true;
      }

      entry.mat.opacity = entry.currentOpacity;
      entry.mat.emissiveIntensity = entry.currentEmissive;
      entry.edgeLines.material.opacity = targetEdgeOpacity;
      entry.beamMat.opacity = entry.currentBeamOpacity;

      if (highlightBlend > 0.02) {
        const targetHex = active !== null ? PALETTE.cream : PALETTE.copperGlow;
        colorA.setHex(entry.style.edge).lerp(colorB.setHex(targetHex), highlightBlend);
        entry.edgeLines.material.color.copy(colorA);

        colorA.setHex(entry.baseBeamColor).lerp(colorB.setHex(PALETTE.cream), highlightBlend * 0.88);
        entry.beamMat.color.copy(colorA);
      } else {
        entry.edgeLines.material.color.setHex(entry.style.edge);
        entry.beamMat.color.setHex(active !== null ? 0x8a909a : entry.baseBeamColor);
      }
    }

    if (reduced) {
      projFrameMat.emissiveIntensity = active !== null ? 0.44 : 0.24;
    }
  };

  onStateChange = () => {
    if (prefersReducedMotion()) {
      applyVisualTargets(0, 0);
      resetDownstreamCascade();
      syncFlowStepDom(-1);
    }
    stage.render();
  };

  // Raycast hover/click directly on the 13 spectral plates
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownXY = null;
  let isDragging = false;

  const pickPlate = (clientX, clientY) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(platePickTargets, false);
    return hits.length ? hits[0].object.userData.bandIndex : null;
  };

  const onPointerDown = (e) => {
    isDragging = true;
    pointerDownXY = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e) => {
    if (isDragging) return;
    const hitIdx = pickPlate(e.clientX, e.clientY);
    renderer.domElement.style.cursor = hitIdx !== null ? "pointer" : "grab";
    if (hitIdx !== rayHoveredBand) {
      rayHoveredBand = hitIdx;
      syncDomReadoutAndPills();
    }
  };
  const onPointerUp = (e) => {
    const down = pointerDownXY;
    isDragging = false;
    pointerDownXY = null;
    if (!down) return;
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (dist > 6) return;

    const hitIdx = pickPlate(e.clientX, e.clientY);
    if (hitIdx !== null) {
      lockedBand = lockedBand === hitIdx ? null : hitIdx;
    } else if (lockedBand !== null) {
      lockedBand = null;
    }
    syncDomReadoutAndPills();
  };
  const onPointerLeave = () => {
    isDragging = false;
    pointerDownXY = null;
    renderer.domElement.style.cursor = "grab";
    if (rayHoveredBand !== null) {
      rayHoveredBand = null;
      syncDomReadoutAndPills();
    }
  };

  renderer.domElement.addEventListener("pointerdown", onPointerDown, { passive: true });
  renderer.domElement.addEventListener("pointermove", onPointerMove, { passive: true });
  renderer.domElement.addEventListener("pointerup", onPointerUp, { passive: true });
  renderer.domElement.addEventListener("pointerleave", onPointerLeave, { passive: true });

  const motionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  const onMotionPrefChange = () => {
    if (prefersReducedMotion()) {
      pulses.forEach((p) => {
        p.visible = false;
      });
      applyVisualTargets(0, 0);
      resetDownstreamCascade();
      syncFlowStepDom(-1);
      stage.render();
    }
  };
  if (motionQuery && typeof motionQuery.addEventListener === "function") {
    motionQuery.addEventListener("change", onMotionPrefChange);
  }

  // Latched multi-band pulse origins for smooth sequential launches across B1..B12 (443-2190 nm)
  const latchedBands = [1, 2, 3];
  let prevPassT = 1;

  const latchCurrentWaveBands = (elapsed) => {
    const wavePos = getHarmonicWavePos(elapsed);
    const center = Math.min(12, Math.max(0, Math.round(wavePos)));
    latchedBands[0] = Math.max(0, center - 1);
    latchedBands[1] = center;
    latchedBands[2] = Math.min(12, center + 1);
  };

  // Animation loop: harmonic 13-band sweep, 45-param aperture ripple, 4-stage ResNet cascade & DOM .flow sync
  stage.setAnimationLoop((elapsed, delta) => {
    applyVisualTargets(elapsed, delta);

    if (prefersReducedMotion()) {
      pulses.forEach((p) => {
        p.visible = false;
      });
      resetDownstreamCascade();
      syncFlowStepDom(-1);
      return;
    }

    const active = getEffectiveBand();
    const passT = (elapsed * 0.42) % 1;
    if (passT < prevPassT) {
      latchCurrentWaveBands(elapsed);
    }
    prevPassT = passT;

    // Sync DOM .flow pipeline highlight with active forward-pass stage
    const flowStageIdx = passT < 0.31 ? 0 : passT < 0.49 ? 1 : passT < 0.65 ? 2 : 3;
    syncFlowStepDom(flowStageIdx);

    // 1. Update 3 forward-pass carrier pulses across [0..1] lifecycle:
    //    [0, 0.34]: Spectral band plate -> 1x1 projection aperture (projX)
    //    (0.34, 0.54]: 1x1 aperture -> 3 RGB output channel planes
    //    (0.54, 0.65]: 3 RGB output channels -> ResNet-50 stem entry
    //    (0.65, 1.0]: ResNet-50 4-stage backbone & skip-connection Bezier arcs -> headTip (x = 3.08)
    const st0EntryX = resnetStages[0].x - resnetStages[0].w * 0.5;
    const stLast = resnetStages[resnetStages.length - 1];

    for (let k = 0; k < pulses.length; k++) {
      const p = pulses[k];
      p.visible = true;
      const srcBandIdx = active !== null ? active : latchedBands[k];
      const srcEntry = plateEntries[srcBandIdx];
      const ch = outputChannels[k];
      const tk = clamp01((passT - k * 0.016) / 0.968);

      if (tk <= 0.34) {
        const u = smoothstep01(tk / 0.34);
        p.position.set(
          THREE.MathUtils.lerp(srcEntry.px + 0.03, projX, u),
          THREE.MathUtils.lerp(srcEntry.currentLift, ch.y, u),
          THREE.MathUtils.lerp(srcEntry.pz, srcEntry.pz * 0.45, u)
        );
        p.scale.setScalar(0.86 + 0.28 * Math.sin(u * Math.PI));
      } else if (tk <= 0.54) {
        const u = smoothstep01((tk - 0.34) / 0.2);
        p.position.set(
          THREE.MathUtils.lerp(projX, ch.x, u),
          THREE.MathUtils.lerp(ch.y, 0, u),
          THREE.MathUtils.lerp(srcEntry.pz * 0.45, 0, u)
        );
        p.scale.setScalar(0.95 + 0.22 * Math.sin(u * Math.PI));
      } else if (tk <= 0.65) {
        const u = smoothstep01((tk - 0.54) / 0.11);
        p.position.set(
          THREE.MathUtils.lerp(ch.x, st0EntryX, u),
          0,
          0
        );
        p.scale.setScalar(0.92);
      } else {
        const u = clamp01((tk - 0.65) / 0.35);
        if (k === 0) {
          // Vault sequentially across the 3 residual skip-connection Bezier arcs then into headTip
          if (u <= 0.84) {
            const arcFloat = (u / 0.84) * 3;
            const arcIdx = Math.min(2, Math.floor(arcFloat));
            const arcFrac = arcFloat - arcIdx;
            resnetStages[arcIdx].arcCurve.getPoint(arcFrac, tempArcPt);
            p.position.copy(tempArcPt);
          } else {
            const tailU = smoothstep01((u - 0.84) / 0.16);
            p.position.set(
              THREE.MathUtils.lerp(stLast.x, 3.08, tailU),
              THREE.MathUtils.lerp(stLast.h * 0.5, 0, tailU),
              0
            );
          }
          p.scale.setScalar(0.92);
        } else if (k === 1) {
          // Main residual backbone stream straight through the 4 stages into headTip
          const easeU = smoothstep01(u);
          p.position.set(THREE.MathUtils.lerp(st0EntryX, 3.08, easeU), 0, 0);
          p.scale.setScalar(1.04);
        } else {
          // Companion feature stream converging into headTip
          const easeU = smoothstep01(u);
          const env = Math.sin(u * Math.PI);
          p.position.set(
            THREE.MathUtils.lerp(st0EntryX, 3.08, easeU),
            -0.06 * Math.sin(u * Math.PI * 3) * env,
            0.11 * Math.sin(u * Math.PI * 2) * env
          );
          p.scale.setScalar(0.88);
        }
      }
    }

    // 2. t in [0.30, 0.50]: 45-parameter (3x15) aperture emissive pulse & InstancedMesh matrix scale ripple
    const baseProjEmissive = active !== null ? 0.44 : 0.24;
    if (passT >= 0.29 && passT <= 0.51) {
      const uAp = clamp01((passT - 0.3) / 0.2);
      const envAp = Math.sin(uAp * Math.PI);
      projFrameMat.emissiveIntensity = baseProjEmissive + envAp * 0.5;
      colorA.setHex(PALETTE.copperGlow).lerp(colorB.setHex(PALETTE.cream), envAp * 0.65);
      projFrameEdgesMat.color.copy(colorA);
      projFrameEdgesMat.opacity = 0.94 + envAp * 0.06;

      const rowSweep = uAp * 2.6 - 0.3;
      let idx = 0;
      for (let r = 0; r < 3; r++) {
        const ny = (1 - r) * 0.24;
        const rowWeight = Math.exp(-((r - rowSweep) ** 2) / 0.62);
        for (let c = 0; c < 15; c++) {
          const nz = (c - 7) * 0.048;
          const colNorm = Math.abs(c - 7) / 7;
          const colWave = Math.sin(clamp01((uAp - colNorm * 0.26) / 0.74) * Math.PI);
          const scale = 1 + Math.max(0, rowWeight * colWave) * 0.76;
          apertureDummy.position.set(0, ny, nz);
          apertureDummy.scale.setScalar(scale);
          apertureDummy.updateMatrix();
          paramNodes.setMatrixAt(idx++, apertureDummy.matrix);
        }
      }
      paramNodes.instanceMatrix.needsUpdate = true;
      apertureAtRest = false;
    } else {
      projFrameMat.emissiveIntensity = baseProjEmissive;
      projFrameEdgesMat.color.setHex(PALETTE.copperGlow);
      projFrameEdgesMat.opacity = 0.94;
      resetApertureNodes();
    }

    // 3. t in [0.46, 0.66]: 3 RGB output channel planes sequential emissive & edge pulse
    for (let c = 0; c < outputChannels.length; c++) {
      const ch = outputChannels[c];
      const chStart = 0.46 + c * 0.025;
      const uCh = clamp01((passT - chStart) / 0.15);
      const envCh = uCh > 0 && uCh < 1 ? Math.sin(uCh * Math.PI) : 0;
      ch.mat.emissiveIntensity = ch.baseEmissive + envCh * 0.56;
      ch.mat.opacity = ch.baseOpacity + envCh * 0.24;
      ch.edgeMat.opacity = ch.baseEdgeOpacity + envCh * 0.1;
      if (envCh > 0.01) {
        colorA.setHex(ch.edge).lerp(colorB.setHex(PALETTE.cream), envCh * 0.75);
        ch.edgeMat.color.copy(colorA);
      } else {
        ch.edgeMat.color.setHex(ch.edge);
      }
    }

    // 4. t in [0.64, 1.0]: 4-stage ResNet-50 residual blocks + skip-connection Bezier arcs + headTip pulse
    for (let s = 0; s < resnetStages.length; s++) {
      const st = resnetStages[s];
      const stStart = 0.64 + s * 0.068;
      const uSt = clamp01((passT - stStart) / 0.13);
      const envSt = uSt > 0 && uSt < 1 ? Math.sin(uSt * Math.PI) : 0;

      st.blockMat.emissiveIntensity = 0.28 + envSt * 0.64;
      if (envSt > 0.01) {
        colorA.setHex(0x15181d).lerp(colorB.setHex(PALETTE.accent), envSt * 0.85);
        st.blockMat.emissive.copy(colorA);

        colorA.setHex(0xb3b7bf).lerp(colorB.setHex(PALETTE.cream), envSt * 0.9);
        st.edgeMat.color.copy(colorA);
        st.edgeMat.opacity = 0.78 + envSt * 0.22;

        colorA.setHex(0x8a909a).lerp(colorB.setHex(PALETTE.copperGlow), envSt * 0.85);
        st.linkMat.color.copy(colorA);
        st.linkMat.opacity = 0.56 + envSt * 0.38;
      } else {
        st.blockMat.emissive.setHex(0x15181d);
        st.edgeMat.color.setHex(0xb3b7bf);
        st.edgeMat.opacity = 0.78;
        st.linkMat.color.setHex(0x8a909a);
        st.linkMat.opacity = 0.56;
      }

      if (st.arcMat) {
        const arcStart = 0.675 + s * 0.068;
        const uArc = clamp01((passT - arcStart) / 0.12);
        const envArc = uArc > 0 && uArc < 1 ? Math.sin(uArc * Math.PI) : 0;
        st.arcMat.opacity = 0.48 + envArc * 0.52;
        if (envArc > 0.01) {
          colorA.setHex(PALETTE.copperGlow).lerp(colorB.setHex(PALETTE.cream), envArc * 0.82);
          st.arcMat.color.copy(colorA);
        } else {
          st.arcMat.color.setHex(PALETTE.copperGlow);
        }
      }
    }

    // Output classification headTip flare at end of ResNet-50 forward pass
    const uTip = clamp01((passT - 0.88) / 0.12);
    const envTip = uTip > 0 && uTip < 1 ? Math.sin(uTip * Math.PI) : 0;
    tailLinkMat.opacity = 0.56 + envTip * 0.4;
    tailLinkMat.color.setHex(envTip > 0.2 ? PALETTE.copperGlow : 0x8a909a);
    headTipMat.emissiveIntensity = 0.65 + envTip * 0.95;
    headTip.scale.setScalar(1 + envTip * 0.24);

    headTip.rotation.y = elapsed * 0.7 + envTip * 0.35;
    headTip.rotation.x = Math.sin(elapsed * 0.9) * 0.2;
    pipeline.rotation.y = Math.sin(elapsed * 0.22) * 0.035;
  });

  return () => {
    syncFlowStepDom(-1);
    flowNodes.forEach((el) => {
      el.style.transition = "";
    });
    if (motionQuery && typeof motionQuery.removeEventListener === "function") {
      motionQuery.removeEventListener("change", onMotionPrefChange);
    }
    renderer.domElement.removeEventListener("pointerdown", onPointerDown);
    renderer.domElement.removeEventListener("pointermove", onPointerMove);
    renderer.domElement.removeEventListener("pointerup", onPointerUp);
    renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
    disposeSceneResources(scene);
    stage.dispose();
  };
}

function initResearchScenes() {
  const cleanups = [initThzStage(), initSpectralStage()].filter(Boolean);
  if (cleanups.length) {
    window.addEventListener("pagehide", (e) => {
      if (!e.persisted) {
        cleanups.forEach((fn) => fn());
      }
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initResearchScenes, { once: true });
} else {
  initResearchScenes();
}
