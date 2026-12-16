// Tactile UI Physics & Motion Layer
// Implements: Tab Pill Glide, Magnetic Buttons, Origin-Aware Menus, Skeleton Handoff,
// Search Expand, Toggle Squash, Button-to-Progress, Hold-to-Confirm, Velocity Tilt, Liquid Heart.

const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const prefersReducedMotion = () => reduceMotionQuery.matches;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function stepSpring(x, v, target, omega, zeta, dt) {
  const accel = -(omega * omega) * (x - target) - 2 * zeta * omega * v;
  const nv = v + accel * dt;
  const nx = x + nv * dt;
  return [nx, nv];
}

// Accurate cubic-bezier(x1, y1, x2, y2) solver for JS-driven timelines
function cubicBezier(x1, y1, x2, y2) {
  const sampleX = t => ((1 - 3 * x2 + 3 * x1) * t * t * t) + ((3 * x2 - 6 * x1) * t * t) + (3 * x1 * t);
  const sampleDX = t => (3 * (1 - 3 * x2 + 3 * x1) * t * t) + (2 * (3 * x2 - 6 * x1) * t) + (3 * x1);
  const sampleY = t => ((1 - 3 * y2 + 3 * y1) * t * t * t) + ((3 * y2 - 6 * y1) * t * t) + (3 * y1 * t);

  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-4) break;
      const dx = sampleDX(t);
      if (Math.abs(dx) < 1e-5) break;
      t = clamp(t - err / dx, 0, 1);
    }
    return sampleY(t);
  };
}

const easeOutCubic = cubicBezier(0.22, 1, 0.36, 1);

/* --------------------------------------------------------------------------
   1. Tab Pill Glide (.segmented)
   -------------------------------------------------------------------------- */
const segmentedRegistry = new WeakMap();
const activeSegmentedSet = new Set();

function setupSegmented(container) {
  if (!container) return;
  let state = segmentedRegistry.get(container);

  if (!state) {
    let pill = container.querySelector(":scope > .segmented-pill");
    if (!pill) {
      pill = document.createElement("span");
      pill.className = "segmented-pill";
      pill.setAttribute("aria-hidden", "true");
      container.prepend(pill);
    }
    container.classList.add("has-pill-glide");

    state = {
      container,
      pill,
      curL: 0,
      curR: 0,
      curT: 0,
      curH: 0,
      vL: 0,
      vR: 0,
      vT: 0,
      vH: 0,
      tgtL: 0,
      tgtR: 0,
      tgtT: 0,
      tgtH: 0,
      rafId: 0,
      lastTime: 0,
      initialized: false,
      applyPill() {
        const w = Math.max(0, state.curR - state.curL);
        const h = Math.max(0, state.curH);
        state.pill.style.transform = `translate3d(${state.curL.toFixed(2)}px, ${state.curT.toFixed(2)}px, 0)`;
        state.pill.style.width = `${w.toFixed(2)}px`;
        state.pill.style.height = `${h.toFixed(2)}px`;
      },
      stopRaf() {
        if (state.rafId) {
          cancelAnimationFrame(state.rafId);
          state.rafId = 0;
        }
      },
      snapToTarget() {
        state.stopRaf();
        state.curL = state.tgtL;
        state.curR = state.tgtR;
        state.curT = state.tgtT;
        state.curH = state.tgtH;
        state.vL = 0;
        state.vR = 0;
        state.vT = 0;
        state.vH = 0;
        state.initialized = true;
        state.applyPill();
        state.pill.classList.add("is-ready");
      },
      tick(now) {
        state.rafId = 0;
        if (prefersReducedMotion()) {
          state.snapToTarget();
          return;
        }

        const dt = clamp((now - state.lastTime) / 1000, 0.001, 0.032);
        state.lastTime = now;

        const steps = Math.max(1, Math.ceil(dt / 0.008));
        const sdt = dt / steps;
        const sameRow = Math.abs(state.tgtT - state.curT) <= 1;

        for (let i = 0; i < steps; i++) {
          if (sameRow) {
            const movingRight = (state.tgtR - state.curR > 0.25) || (state.tgtL - state.curL > 0.25);
            const movingLeft = (state.tgtL - state.curL < -0.25) || (state.tgtR - state.curR < -0.25);

            let omegaL = 32;
            let zetaL = 0.82;
            let omegaR = 32;
            let zetaR = 0.82;

            if (movingRight && !movingLeft) {
              omegaR = 36;
              zetaR = 0.82;
              omegaL = 20;
              zetaL = 0.78;
            } else if (movingLeft && !movingRight) {
              omegaL = 36;
              zetaL = 0.82;
              omegaR = 20;
              zetaR = 0.78;
            }

            [state.curL, state.vL] = stepSpring(state.curL, state.vL, state.tgtL, omegaL, zetaL, sdt);
            [state.curR, state.vR] = stepSpring(state.curR, state.vR, state.tgtR, omegaR, zetaR, sdt);
            [state.curT, state.vT] = stepSpring(state.curT, state.vT, state.tgtT, 32, 0.82, sdt);
            [state.curH, state.vH] = stepSpring(state.curH, state.vH, state.tgtH, 32, 0.82, sdt);
          } else {
            [state.curL, state.vL] = stepSpring(state.curL, state.vL, state.tgtL, 28, 0.82, sdt);
            [state.curR, state.vR] = stepSpring(state.curR, state.vR, state.tgtR, 28, 0.82, sdt);
            [state.curT, state.vT] = stepSpring(state.curT, state.vT, state.tgtT, 28, 0.82, sdt);
            [state.curH, state.vH] = stepSpring(state.curH, state.vH, state.tgtH, 28, 0.82, sdt);
          }
        }

        state.applyPill();

        const settled =
          Math.abs(state.curL - state.tgtL) < 0.15 &&
          Math.abs(state.curR - state.tgtR) < 0.15 &&
          Math.abs(state.curT - state.tgtT) < 0.15 &&
          Math.abs(state.curH - state.tgtH) < 0.15 &&
          Math.abs(state.vL) < 0.5 &&
          Math.abs(state.vR) < 0.5 &&
          Math.abs(state.vT) < 0.5 &&
          Math.abs(state.vH) < 0.5;

        if (settled) {
          state.snapToTarget();
        } else {
          state.rafId = requestAnimationFrame(state.tick);
        }
      },
      sync(immediate = false) {
        const activeBtn = container.querySelector('button[aria-selected="true"]');
        if (!activeBtn || container.offsetParent === null || activeBtn.offsetWidth === 0) {
          if (!activeBtn) state.pill.classList.remove("is-ready");
          state.stopRaf();
          return;
        }

        state.tgtL = activeBtn.offsetLeft;
        state.tgtR = activeBtn.offsetLeft + activeBtn.offsetWidth;
        state.tgtT = activeBtn.offsetTop;
        state.tgtH = activeBtn.offsetHeight;

        if (!state.initialized || immediate || prefersReducedMotion()) {
          state.snapToTarget();
          return;
        }

        state.pill.classList.add("is-ready");
        if (!state.rafId) {
          state.lastTime = performance.now();
          state.rafId = requestAnimationFrame(state.tick);
        }
      },
    };

    const mo = new MutationObserver(() => state.sync(false));
    mo.observe(container, {
      attributes: true,
      attributeFilter: ["aria-selected"],
      subtree: true,
    });

    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => state.sync(true));
      ro.observe(container);
      container.querySelectorAll("button[aria-selected]").forEach(btn => ro.observe(btn));
    }

    segmentedRegistry.set(container, state);
    activeSegmentedSet.add(state);
  }

  state.sync(true);
}

function refreshSegmented(root = document) {
  if (!root) return;
  if (root instanceof Element && root.matches(".segmented")) {
    setupSegmented(root);
  }
  if (typeof root.querySelectorAll === "function") {
    root.querySelectorAll(".segmented").forEach(setupSegmented);
  }
}

/* --------------------------------------------------------------------------
   2. Magnetic Button ([data-magnetic])
   -------------------------------------------------------------------------- */
const magneticStates = new Set();

function initMagneticButtons(root = document) {
  root.querySelectorAll("[data-magnetic]").forEach(el => {
    if (el.dataset.magneticInit === "1") return;
    el.dataset.magneticInit = "1";

    let inner = el.querySelector(":scope > .btn-magnetic-inner");
    if (!inner) {
      inner = document.createElement("span");
      inner.className = "btn-magnetic-inner";
      while (el.firstChild) {
        inner.appendChild(el.firstChild);
      }
      el.appendChild(inner);
    }

    const state = {
      el,
      inner,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ix: 0,
      iy: 0,
      ivx: 0,
      ivy: 0,
      tx: 0,
      ty: 0,
      itx: 0,
      ity: 0,
      rafId: 0,
      lastTime: 0,
      applyVars() {
        el.style.setProperty("--mag-x", `${state.x.toFixed(2)}px`);
        el.style.setProperty("--mag-y", `${state.y.toFixed(2)}px`);
        inner.style.setProperty("--mag-inner-x", `${state.ix.toFixed(2)}px`);
        inner.style.setProperty("--mag-inner-y", `${state.iy.toFixed(2)}px`);
      },
      resetImmediate() {
        if (state.rafId) {
          cancelAnimationFrame(state.rafId);
          state.rafId = 0;
        }
        state.x = 0;
        state.y = 0;
        state.vx = 0;
        state.vy = 0;
        state.ix = 0;
        state.iy = 0;
        state.ivx = 0;
        state.ivy = 0;
        state.tx = 0;
        state.ty = 0;
        state.itx = 0;
        state.ity = 0;
        state.applyVars();
      },
      tick(now) {
        state.rafId = 0;
        if (prefersReducedMotion()) {
          state.resetImmediate();
          return;
        }

        const dt = clamp((now - state.lastTime) / 1000, 0.001, 0.032);
        state.lastTime = now;

        const steps = Math.max(1, Math.ceil(dt / 0.008));
        const sdt = dt / steps;
        const omega = 24;
        const zeta = 0.72;

        for (let i = 0; i < steps; i++) {
          [state.x, state.vx] = stepSpring(state.x, state.vx, state.tx, omega, zeta, sdt);
          [state.y, state.vy] = stepSpring(state.y, state.vy, state.ty, omega, zeta, sdt);
          [state.ix, state.ivx] = stepSpring(state.ix, state.ivx, state.itx, omega, zeta, sdt);
          [state.iy, state.ivy] = stepSpring(state.iy, state.ivy, state.ity, omega, zeta, sdt);
        }

        state.applyVars();

        const settled =
          Math.abs(state.x - state.tx) < 0.05 &&
          Math.abs(state.y - state.ty) < 0.05 &&
          Math.abs(state.ix - state.itx) < 0.05 &&
          Math.abs(state.iy - state.ity) < 0.05 &&
          Math.abs(state.vx) < 0.25 &&
          Math.abs(state.vy) < 0.25 &&
          Math.abs(state.ivx) < 0.25 &&
          Math.abs(state.ivy) < 0.25;

        if (settled) {
          state.x = state.tx;
          state.y = state.ty;
          state.ix = state.itx;
          state.iy = state.ity;
          state.vx = 0;
          state.vy = 0;
          state.ivx = 0;
          state.ivy = 0;
          state.applyVars();
        } else {
          state.rafId = requestAnimationFrame(state.tick);
        }
      },
      ensureRaf() {
        if (!state.rafId && !prefersReducedMotion()) {
          state.lastTime = performance.now();
          state.rafId = requestAnimationFrame(state.tick);
        }
      },
    };

    magneticStates.add(state);

    el.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2 - state.x;
      const cy = rect.top + rect.height / 2 - state.y;
      const nx = clamp((e.clientX - cx) / (rect.width / 2), -1, 1);
      const ny = clamp((e.clientY - cy) / (rect.height / 2), -1, 1);
      state.tx = nx * 3.5;
      state.ty = ny * 2.5;
      state.itx = nx * 3.0;
      state.ity = ny * 2.0;
      state.ensureRaf();
    });

    const release = () => {
      state.tx = 0;
      state.ty = 0;
      state.itx = 0;
      state.ity = 0;
      state.ensureRaf();
    };

    el.addEventListener("pointerleave", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("blur", release);
  });
}

/* --------------------------------------------------------------------------
   3. Origin-Aware Menu (details.menu & [data-origin-menu])
   -------------------------------------------------------------------------- */
function setPanelOrigin(panel, clientX, clientY, fallbackEl) {
  const panelRect = panel.getBoundingClientRect();
  let px = clientX;
  let py = clientY;
  if (px == null || py == null) {
    const refRect = fallbackEl.getBoundingClientRect();
    px = refRect.left + refRect.width / 2;
    py = refRect.top + refRect.height / 2;
  }
  const ox = clamp(px - panelRect.left, 0, Math.max(1, panelRect.width));
  const oy = clamp(py - panelRect.top, 0, Math.max(1, panelRect.height));
  panel.style.setProperty("--origin-x", `${ox.toFixed(1)}px`);
  panel.style.setProperty("--origin-y", `${oy.toFixed(1)}px`);
}

function animateMenuPanel(panel, keyframes, duration) {
  if (panel._originAnim) {
    panel._originAnim.cancel();
    panel._originAnim = null;
  }
  if (prefersReducedMotion() || typeof panel.animate !== "function") {
    return Promise.resolve();
  }
  const anim = panel.animate(keyframes, {
    duration,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: "forwards",
  });
  panel._originAnim = anim;
  return anim.finished
    .catch(() => {})
    .finally(() => {
      if (panel._originAnim === anim) {
        anim.cancel();
        panel._originAnim = null;
      }
    });
}

function copyTextSafe(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return fallbackCopy(text);
}

function fallbackCopy(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  } catch {
    // Ignore copy failures in restricted contexts
  }
  return Promise.resolve();
}

function initHeaderOriginMenus(root = document) {
  root.querySelectorAll("[data-origin-menu]").forEach(menu => {
    if (menu.dataset.originMenuInit === "1") return;
    menu.dataset.originMenuInit = "1";

    const trigger = menu.querySelector("[data-origin-trigger]");
    const panel = menu.querySelector("[data-origin-panel]");
    if (!trigger || !panel) return;

    let isOpen = !panel.hidden;
    let isClosing = false;
    let lastPoint = null;

    const openMenu = (clientX, clientY) => {
      isClosing = false;
      isOpen = true;
      panel.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      lastPoint = clientX != null && clientY != null ? { x: clientX, y: clientY } : null;
      setPanelOrigin(panel, clientX, clientY, trigger);
      animateMenuPanel(
        panel,
        [
          { opacity: 0, transform: "scale(0.84)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        220
      );
    };

    const closeMenu = (clientX = null, clientY = null, { restoreFocus = false } = {}) => {
      if (!isOpen || isClosing) return;
      isClosing = true;
      trigger.setAttribute("aria-expanded", "false");
      if (clientX != null && clientY != null) {
        setPanelOrigin(panel, clientX, clientY, trigger);
      } else if (lastPoint) {
        setPanelOrigin(panel, lastPoint.x, lastPoint.y, trigger);
      } else {
        setPanelOrigin(panel, null, null, trigger);
      }
      animateMenuPanel(
        panel,
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0, transform: "scale(0.86)" },
        ],
        150
      ).then(() => {
        if (!isClosing) return;
        isClosing = false;
        isOpen = false;
        panel.hidden = true;
        if (restoreFocus) trigger.focus();
      });
    };

    trigger.addEventListener("click", e => {
      const pt = e.detail > 0 ? { x: e.clientX, y: e.clientY } : null;
      if (isOpen && !isClosing) {
        closeMenu(pt?.x ?? null, pt?.y ?? null);
      } else {
        openMenu(pt?.x ?? null, pt?.y ?? null);
      }
    });

    panel.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        closeMenu(null, null);
      });
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && isOpen && !isClosing) {
        closeMenu(null, null, { restoreFocus: true });
      }
    });

    document.addEventListener("click", e => {
      if (isOpen && !isClosing && !menu.contains(e.target)) {
        closeMenu(null, null);
      }
    });

    const copyBtn = panel.querySelector("[data-copy-email]");
    if (copyBtn) {
      const statusEl = copyBtn.querySelector("[data-copy-status]");
      const originalStatus = statusEl ? statusEl.textContent : "";
      let copyTimer = 0;

      copyBtn.addEventListener("click", () => {
        const email = copyBtn.getAttribute("data-copy-email") || "";
        copyTextSafe(email).then(() => {
          copyBtn.classList.add("is-copied");
          if (statusEl) statusEl.textContent = "Copied";
          if (copyTimer) clearTimeout(copyTimer);
          copyTimer = setTimeout(() => {
            copyBtn.classList.remove("is-copied");
            if (statusEl) statusEl.textContent = originalStatus;
          }, 1600);
        });
      });
    }
  });
}

function initMobileDetailsMenu(root = document) {
  const menu = root.querySelector("details.menu");
  if (!menu || menu.dataset.originDetailsInit === "1") return;
  menu.dataset.originDetailsInit = "1";

  const summary = menu.querySelector("summary");
  const panel = menu.querySelector(".menu-panel");
  if (!summary || !panel) return;

  const openDesc = Object.getOwnPropertyDescriptor(HTMLDetailsElement.prototype, "open");
  let isClosing = false;
  let lastPoint = null;

  // Allow 150ms close animation to complete even if script.js sets menu.open = false synchronously
  if (openDesc && openDesc.get && openDesc.set) {
    Object.defineProperty(menu, "open", {
      configurable: true,
      get() {
        return openDesc.get.call(this);
      },
      set(val) {
        if (!val && isClosing) return;
        openDesc.set.call(this, Boolean(val));
      },
    });
  }

  const setNativeOpen = val => {
    if (openDesc && openDesc.set) {
      openDesc.set.call(menu, val);
    } else {
      menu.open = val;
    }
  };

  summary.setAttribute("aria-expanded", String(menu.open));

  const openMenu = (clientX, clientY) => {
    isClosing = false;
    setNativeOpen(true);
    summary.setAttribute("aria-expanded", "true");
    lastPoint = clientX != null && clientY != null ? { x: clientX, y: clientY } : null;
    setPanelOrigin(panel, clientX, clientY, summary);
    animateMenuPanel(
      panel,
      [
        { opacity: 0, transform: "scale(0.84)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      220
    );
  };

  const closeMenu = (clientX = null, clientY = null, { restoreFocus = false } = {}) => {
    if (!menu.open || isClosing) return;
    isClosing = true;
    summary.setAttribute("aria-expanded", "false");
    if (clientX != null && clientY != null) {
      setPanelOrigin(panel, clientX, clientY, summary);
    } else if (lastPoint) {
      setPanelOrigin(panel, lastPoint.x, lastPoint.y, summary);
    } else {
      setPanelOrigin(panel, null, null, summary);
    }
    animateMenuPanel(
      panel,
      [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(0.86)" },
      ],
      150
    ).then(() => {
      if (!isClosing) return;
      isClosing = false;
      setNativeOpen(false);
      if (restoreFocus) summary.focus();
    });
  };

  summary.addEventListener("click", e => {
    e.preventDefault();
    const pt = e.detail > 0 ? { x: e.clientX, y: e.clientY } : null;
    if (menu.open && !isClosing) {
      closeMenu(pt?.x ?? null, pt?.y ?? null);
    } else {
      openMenu(pt?.x ?? null, pt?.y ?? null);
    }
  });

  panel.addEventListener(
    "click",
    e => {
      if (e.target.closest("a")) {
        closeMenu(null, null);
      }
    },
    true
  );

  document.addEventListener(
    "keydown",
    e => {
      if (e.key === "Escape" && menu.open && !isClosing) {
        closeMenu(null, null, { restoreFocus: true });
      }
    },
    true
  );

  document.addEventListener(
    "click",
    e => {
      if (menu.open && !isClosing && !menu.contains(e.target)) {
        closeMenu(null, null);
      }
    },
    true
  );
}

/* --------------------------------------------------------------------------
   4. Skeleton Handoff (renderSkeletonRows & handoff)
   -------------------------------------------------------------------------- */
const handoffRafs = new WeakMap();

function renderSkeletonRows(containerEl, count = 3, variant) {
  if (!containerEl) return;
  const resolvedVariant =
    variant ||
    (containerEl.id === "rag-results-list" || containerEl.classList.contains("rag-results")
      ? "rag"
      : "activity");

  const tag = containerEl.tagName === "UL" || containerEl.tagName === "OL" ? "li" : "div";
  const frag = document.createDocumentFragment();

  for (let i = 0; i < count; i++) {
    const row = document.createElement(tag);
    row.className = `skeleton-row skeleton-row-${resolvedVariant}`;
    row.setAttribute("aria-hidden", "true");

    const b1 = document.createElement("span");
    b1.className = "skeleton-bar skeleton-bar-sm";
    const b2 = document.createElement("span");
    b2.className = "skeleton-bar skeleton-bar-md";
    const b3 = document.createElement("span");
    b3.className = "skeleton-bar skeleton-bar-xs";

    if (resolvedVariant === "rag") {
      b1.style.width = "64px";
      b2.style.width = `${62 - (i % 3) * 8}%`;
      b3.style.width = "58px";
    } else {
      b1.style.width = `${76 + (i % 2) * 14}px`;
      b2.style.width = `${72 - (i % 3) * 10}%`;
      b3.style.width = "48px";
    }

    row.append(b1, b2, b3);
    frag.appendChild(row);
  }

  containerEl.replaceChildren(frag);
}

function handoff(containerEl, populateFn) {
  if (!containerEl || typeof populateFn !== "function") {
    return Promise.resolve();
  }

  const prevRaf = handoffRafs.get(containerEl);
  if (prevRaf) {
    cancelAnimationFrame(prevRaf);
    handoffRafs.delete(containerEl);
  }

  const oldNodes = [...containerEl.childNodes].filter(n => n.nodeType === Node.ELEMENT_NODE);
  if (prefersReducedMotion() || oldNodes.length === 0) {
    containerEl.replaceChildren();
    populateFn(containerEl);
    return Promise.resolve();
  }

  const prevHeight = containerEl.offsetHeight;
  const skeletonLayer = document.createElement("div");
  skeletonLayer.className = "handoff-skeleton-layer";
  skeletonLayer.setAttribute("aria-hidden", "true");
  oldNodes.forEach(node => skeletonLayer.appendChild(node));

  const contentLayer = document.createElement("div");
  contentLayer.className = "handoff-content-layer";
  populateFn(contentLayer);

  const shimmerBand = document.createElement("div");
  shimmerBand.className = "handoff-shimmer-band";
  shimmerBand.setAttribute("aria-hidden", "true");

  containerEl.classList.add("handoff-host");
  if (prevHeight > 0) {
    containerEl.style.minHeight = `${prevHeight}px`;
  }
  containerEl.style.setProperty("--handoff-x", "-15%");
  containerEl.replaceChildren(contentLayer, skeletonLayer, shimmerBand);

  return new Promise(resolve => {
    const duration = 680;
    const start = performance.now();

    const finish = () => {
      handoffRafs.delete(containerEl);
      const finalNodes = [...contentLayer.childNodes];
      containerEl.replaceChildren(...finalNodes);
      containerEl.classList.remove("handoff-host");
      containerEl.style.removeProperty("--handoff-x");
      containerEl.style.minHeight = "";
      resolve();
    };

    const tick = now => {
      if (prefersReducedMotion()) {
        finish();
        return;
      }
      const rawT = clamp((now - start) / duration, 0, 1);
      const eased = easeOutCubic(rawT);
      const pos = -15 + 130 * eased;
      containerEl.style.setProperty("--handoff-x", `${pos.toFixed(2)}%`);

      if (rawT < 1) {
        const id = requestAnimationFrame(tick);
        handoffRafs.set(containerEl, id);
      } else {
        finish();
      }
    };

    const id = requestAnimationFrame(tick);
    handoffRafs.set(containerEl, id);
  });
}

/* --------------------------------------------------------------------------
   5. Search Expand ([data-search-expand])
   -------------------------------------------------------------------------- */
function initSearchExpand(root = document) {
  root.querySelectorAll("[data-search-expand]").forEach(wrap => {
    if (wrap.dataset.searchExpandInit === "1") return;
    wrap.dataset.searchExpandInit = "1";

    const toggleBtn = wrap.querySelector("[data-search-toggle]");
    const input = wrap.querySelector("#project-filter-input, input[type='search'], input");
    const clearBtn = wrap.querySelector("[data-search-clear]");
    if (!toggleBtn || !input) return;

    const dispatchFilter = query => {
      document.dispatchEvent(new CustomEvent("projects:filter", { detail: { query } }));
    };

    const syncClear = () => {
      if (clearBtn) {
        clearBtn.hidden = input.value.length === 0;
      }
    };

    const open = ({ focusInput = true } = {}) => {
      wrap.classList.add("is-open");
      toggleBtn.setAttribute("aria-expanded", "true");
      input.tabIndex = 0;
      syncClear();
      if (focusInput) {
        requestAnimationFrame(() => input.focus());
      }
    };

    const close = ({ focusToggle = false } = {}) => {
      wrap.classList.remove("is-open");
      toggleBtn.setAttribute("aria-expanded", "false");
      input.tabIndex = -1;
      if (focusToggle) {
        toggleBtn.focus();
      }
    };

    toggleBtn.addEventListener("click", () => {
      if (wrap.classList.contains("is-open")) {
        if (input.value.trim() === "") {
          close();
        } else {
          input.focus();
        }
      } else {
        open({ focusInput: true });
      }
    });

    input.addEventListener("input", () => {
      syncClear();
      dispatchFilter(input.value.trim());
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        input.value = "";
        syncClear();
        dispatchFilter("");
        input.focus();
      });
    }

    input.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (input.value.length > 0) {
          input.value = "";
          syncClear();
          dispatchFilter("");
        } else {
          close({ focusToggle: true });
        }
      }
    });

    wrap.addEventListener("focusout", () => {
      requestAnimationFrame(() => {
        if (!wrap.contains(document.activeElement) && input.value.trim() === "") {
          close();
        }
      });
    });

    document.addEventListener("keydown", e => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      open({ focusInput: true });
    });
  });
}

/* --------------------------------------------------------------------------
   6. Toggle Squash ([data-squash-switch]) & Optical Grid Binding
   -------------------------------------------------------------------------- */
function syncOpticalGridFromSwitch(el) {
  if (!el || el.id !== "bench-grid-switch") return;
  const checked = el.getAttribute("aria-checked") === "true";
  document.body.classList.toggle("grid-muted", !checked);
}

function initSquashSwitches(root = document) {
  root.querySelectorAll("[data-squash-switch]").forEach(el => {
    if (el.dataset.squashSwitchInit === "1") return;
    el.dataset.squashSwitchInit = "1";

    const knob = el.querySelector(".squash-knob");
    syncOpticalGridFromSwitch(el);

    el.addEventListener("pointerdown", e => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (!prefersReducedMotion()) {
        el.classList.add("is-pressing");
      }
    });

    const clearPress = () => el.classList.remove("is-pressing");
    el.addEventListener("pointerup", clearPress);
    el.addEventListener("pointercancel", clearPress);
    el.addEventListener("pointerleave", clearPress);

    el.addEventListener("click", () => {
      clearPress();
      const checked = el.getAttribute("aria-checked") !== "true";
      el.setAttribute("aria-checked", String(checked));

      if (knob && !prefersReducedMotion() && typeof knob.animate === "function") {
        if (knob._squashAnim) knob._squashAnim.cancel();
        knob.style.transformOrigin = checked ? "0% 50%" : "100% 50%";
        knob._squashAnim = knob.animate(
          [
            { transform: "scaleX(1.36) scaleY(0.76)" },
            { transform: "scaleX(0.93) scaleY(1.07)", offset: 0.62 },
            { transform: "scale(1, 1)" },
          ],
          {
            duration: 280,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          }
        );
      }

      el.dispatchEvent(
        new CustomEvent("switch:change", {
          bubbles: true,
          detail: { checked, id: el.id },
        })
      );
    });
  });

  if (document.body.dataset.benchGridListener !== "1") {
    document.body.dataset.benchGridListener = "1";
    document.addEventListener("switch:change", e => {
      const targetId = e.detail?.id || e.target?.id;
      if (targetId === "bench-grid-switch") {
        document.body.classList.toggle("grid-muted", !e.detail.checked);
      }
    });
  }
}

/* --------------------------------------------------------------------------
   7. Button to Progress (runProgress)
   -------------------------------------------------------------------------- */
function runProgress(btnEl, stages, onComplete) {
  if (!btnEl || btnEl.dataset.progressBusy === "1") return;
  btnEl.dataset.progressBusy = "1";

  const labelEl = btnEl.querySelector(".btn-progress-label");
  const originalLabel = btnEl.dataset.originalLabel || (labelEl ? labelEl.textContent : "");
  if (!btnEl.dataset.originalLabel && labelEl) {
    btnEl.dataset.originalLabel = originalLabel;
  }

  const normalizedStages =
    Array.isArray(stages) && stages.length
      ? stages
      : [{ progress: 1, durationMs: 750 }];

  const doneLabel = btnEl.dataset.doneLabel || originalLabel;
  const initialWidth = btnEl.offsetWidth;

  const finishSequence = () => {
    btnEl.classList.remove("is-running");
    btnEl.removeAttribute("aria-busy");
    btnEl.style.width = "";
    if (initialWidth > 0) {
      btnEl.style.minWidth = `${initialWidth}px`;
    }
    if (labelEl) labelEl.textContent = doneLabel;
    btnEl.classList.add("is-done");

    if (typeof onComplete === "function") {
      onComplete();
    }

    setTimeout(() => {
      btnEl.classList.remove("is-done");
      if (labelEl) labelEl.textContent = originalLabel;
      btnEl.style.minWidth = "";
      btnEl.style.setProperty("--btn-fill", "0");
      delete btnEl.dataset.progressBusy;
    }, 1100);
  };

  if (prefersReducedMotion()) {
    let idx = 0;
    const stepNext = () => {
      if (idx >= normalizedStages.length) {
        finishSequence();
        return;
      }
      const st = normalizedStages[idx++];
      if (typeof st.onStage === "function") st.onStage(st, idx - 1);
      setTimeout(stepNext, Math.min(100, Math.max(20, st.durationMs || 60)));
    };
    stepNext();
    return;
  }

  if (initialWidth > 0) {
    btnEl.style.width = `${initialWidth}px`;
  }
  btnEl.style.setProperty("--btn-fill", "0");
  btnEl.setAttribute("aria-busy", "true");
  btnEl.classList.add("is-running");

  let stageIndex = 0;
  let stageStart = performance.now();
  let fromProgress = 0;

  const runStage = idx => {
    const st = normalizedStages[idx];
    if (typeof st.onStage === "function") {
      st.onStage(st, idx);
    }
  };

  runStage(0);

  const tick = now => {
    if (prefersReducedMotion()) {
      for (let i = stageIndex + 1; i < normalizedStages.length; i++) {
        runStage(i);
      }
      finishSequence();
      return;
    }

    const current = normalizedStages[stageIndex];
    const dur = Math.max(16, current.durationMs || 240);
    const t = clamp((now - stageStart) / dur, 0, 1);
    const easedT = easeOutCubic(t);
    const val = fromProgress + (current.progress - fromProgress) * easedT;
    btnEl.style.setProperty("--btn-fill", clamp(val, 0, 1).toFixed(4));

    if (t >= 1) {
      fromProgress = current.progress;
      stageIndex++;
      if (stageIndex >= normalizedStages.length) {
        btnEl.style.setProperty("--btn-fill", "1");
        finishSequence();
        return;
      }
      stageStart = now;
      runStage(stageIndex);
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

/* --------------------------------------------------------------------------
   8. Hold to Confirm ([data-hold-confirm] & resetHoldButton)
   -------------------------------------------------------------------------- */
const holdStateMap = new WeakMap();

function resetHoldButton(btnEl) {
  if (!btnEl) return;
  const st = holdStateMap.get(btnEl);
  if (st) {
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    st.mode = "idle";
    st.fill = 0;
  }
  btnEl.classList.remove("is-confirmed", "is-holding");
  btnEl.disabled = false;
  btnEl.style.setProperty("--hold-fill", "0");
  const labelEl = btnEl.querySelector(".hold-btn-label");
  if (labelEl && btnEl.dataset.originalLabel) {
    labelEl.textContent = btnEl.dataset.originalLabel;
  }
}

function initHoldConfirm(root = document) {
  root.querySelectorAll("[data-hold-confirm]").forEach(btn => {
    if (btn.dataset.holdInit === "1") return;
    btn.dataset.holdInit = "1";

    const labelEl = btn.querySelector(".hold-btn-label");
    if (labelEl && !btn.dataset.originalLabel) {
      btn.dataset.originalLabel = labelEl.textContent;
    }

    const holdMs = Math.max(120, Number(btn.dataset.holdMs) || 900);
    const confirmedLabel = btn.dataset.confirmedLabel || "Quarantined";

    const state = {
      mode: "idle", // "idle" | "charging" | "draining" | "confirmed"
      fill: 0,
      rafId: 0,
      lastTime: 0,
      apply() {
        btn.style.setProperty("--hold-fill", clamp(state.fill, 0, 1).toFixed(4));
      },
      stopRaf() {
        if (state.rafId) {
          cancelAnimationFrame(state.rafId);
          state.rafId = 0;
        }
      },
      complete() {
        state.stopRaf();
        state.mode = "confirmed";
        state.fill = 1;
        state.apply();
        btn.classList.remove("is-holding");
        btn.classList.add("is-confirmed");
        btn.disabled = true;
        if (labelEl) labelEl.textContent = confirmedLabel;
        btn.dispatchEvent(new CustomEvent("hold:confirm", { bubbles: true }));
      },
      tick(now) {
        state.rafId = 0;
        const dtMs = Math.max(1, Math.min(48, now - state.lastTime));
        state.lastTime = now;

        if (state.mode === "charging") {
          state.fill = clamp(state.fill + dtMs / holdMs, 0, 1);
          state.apply();
          if (state.fill >= 1) {
            state.complete();
            return;
          }
          state.rafId = requestAnimationFrame(state.tick);
        } else if (state.mode === "draining") {
          if (prefersReducedMotion()) {
            state.fill = 0;
            state.mode = "idle";
            state.apply();
            return;
          }
          state.fill = clamp(state.fill - (dtMs / holdMs) * 2.4, 0, 1);
          state.apply();
          if (state.fill <= 0) {
            state.mode = "idle";
            return;
          }
          state.rafId = requestAnimationFrame(state.tick);
        }
      },
      startHold() {
        if (btn.disabled || btn.classList.contains("is-confirmed") || state.mode === "charging") {
          return;
        }
        state.mode = "charging";
        btn.classList.add("is-holding");
        state.lastTime = performance.now();
        if (!state.rafId) {
          state.rafId = requestAnimationFrame(state.tick);
        }
      },
      abortHold() {
        if (state.mode !== "charging") return;
        btn.classList.remove("is-holding");
        state.mode = "draining";
        btn.dispatchEvent(new CustomEvent("hold:abort", { bubbles: true }));
        if (prefersReducedMotion()) {
          state.stopRaf();
          state.fill = 0;
          state.mode = "idle";
          state.apply();
          return;
        }
        state.lastTime = performance.now();
        if (!state.rafId) {
          state.rafId = requestAnimationFrame(state.tick);
        }
      },
    };

    holdStateMap.set(btn, state);

    btn.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (btn.disabled || btn.classList.contains("is-confirmed")) return;
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointers
      }
      state.startHold();
    });

    const onPointerEnd = () => state.abortHold();
    btn.addEventListener("pointerup", onPointerEnd);
    btn.addEventListener("pointercancel", onPointerEnd);
    btn.addEventListener("lostpointercapture", onPointerEnd);

    btn.addEventListener("keydown", e => {
      if (e.key !== " " && e.key !== "Enter") return;
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (btn.disabled || btn.classList.contains("is-confirmed")) return;
      e.preventDefault();
      state.startHold();
    });

    btn.addEventListener("keyup", e => {
      if (e.key === " " || e.key === "Enter") {
        state.abortHold();
      }
    });

    btn.addEventListener("blur", () => state.abortHold());
  });
}

/* --------------------------------------------------------------------------
   9. Velocity Tilt (attachVelocityTilt)
   -------------------------------------------------------------------------- */
function attachVelocityTilt(containerEl, bubbleEl) {
  if (!containerEl || !bubbleEl) {
    return {
      updateFromPointer() {},
      setPosition() {},
      setVisible() {},
      setText() {},
      destroy() {},
    };
  }

  let localX = 0;
  let localY = 0;
  let hasPrev = false;
  let prevX = 0;
  let prevTime = 0;
  let activeVx = 0;
  let theta = 0; // radians; torque equation maps px/s -> rad so fast swipes tilt 6-15 deg
  let thetaDot = 0;
  let rafId = 0;
  let lastFrame = 0;
  let destroyed = false;

  const setPosition = (lx, ly) => {
    localX = lx;
    localY = ly;
    const cw = containerEl.clientWidth || 300;
    const ch = containerEl.clientHeight || 300;
    const bw = bubbleEl.offsetWidth || 110;
    const bh = bubbleEl.offsetHeight || 26;

    const x = clamp(lx - bw / 2, 8, Math.max(8, cw - bw - 8));
    const preferredTop = ly - bh - 14;
    const y = preferredTop >= 8 ? preferredTop : clamp(ly + 16, 8, Math.max(8, ch - bh - 8));

    bubbleEl.style.setProperty("--vb-x", `${x.toFixed(2)}px`);
    bubbleEl.style.setProperty("--vb-y", `${y.toFixed(2)}px`);
  };

  const applyTilt = () => {
    const deg = prefersReducedMotion() ? 0 : clamp((theta * 180) / Math.PI, -15, 15);
    bubbleEl.style.setProperty("--vb-deg", `${deg.toFixed(2)}deg`);
  };

  const stopRaf = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = now => {
    rafId = 0;
    if (destroyed || prefersReducedMotion()) {
      theta = 0;
      thetaDot = 0;
      activeVx = 0;
      applyTilt();
      return;
    }

    const dt = clamp((now - lastFrame) / 1000, 0.001, 0.032);
    lastFrame = now;

    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const sdt = dt / steps;

    for (let i = 0; i < steps; i++) {
      // Damped torsional pendulum: theta'' = -210*theta - 18.5*theta' + 0.022*vx
      const accel = -210 * theta - 18.5 * thetaDot + 0.022 * activeVx;
      thetaDot += accel * sdt;
      theta += thetaDot * sdt;

      const maxRad = (15 * Math.PI) / 180;
      if (theta > maxRad) {
        theta = maxRad;
        if (thetaDot > 0) thetaDot = 0;
      } else if (theta < -maxRad) {
        theta = -maxRad;
        if (thetaDot < 0) thetaDot = 0;
      }

      activeVx *= Math.exp(-16 * sdt);
    }

    applyTilt();

    const deg = Math.abs((theta * 180) / Math.PI);
    const degDot = Math.abs((thetaDot * 180) / Math.PI);
    if (deg < 0.06 && degDot < 0.15 && Math.abs(activeVx) < 1) {
      theta = 0;
      thetaDot = 0;
      activeVx = 0;
      applyTilt();
    } else {
      rafId = requestAnimationFrame(tick);
    }
  };

  const ensureRaf = () => {
    if (!rafId && !destroyed && !prefersReducedMotion()) {
      lastFrame = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };

  const updateFromPointer = (lx, ly, vxPxPerSec) => {
    if (destroyed) return;
    setPosition(lx, ly);

    const now = performance.now();
    let vx = vxPxPerSec;
    if (vx === undefined || vx === null) {
      if (hasPrev) {
        const dt = clamp((now - prevTime) / 1000, 0.004, 0.1);
        vx = clamp((lx - prevX) / dt, -3200, 3200);
      } else {
        vx = 0;
      }
    } else {
      vx = clamp(vx, -3200, 3200);
    }

    prevX = lx;
    prevTime = now;
    hasPrev = true;

    if (prefersReducedMotion()) {
      theta = 0;
      thetaDot = 0;
      activeVx = 0;
      applyTilt();
      return;
    }

    activeVx = vx;
    if (Math.abs(activeVx) > 2 || Math.abs(theta) > 0.001) {
      ensureRaf();
    }
  };

  const setVisible = visible => {
    if (destroyed) return;
    const show = Boolean(visible);
    bubbleEl.hidden = !show;
    bubbleEl.setAttribute("aria-hidden", show ? "false" : "true");
    if (!show) {
      hasPrev = false;
      activeVx = 0;
      theta = 0;
      thetaDot = 0;
      stopRaf();
      applyTilt();
    } else {
      setPosition(localX, localY);
    }
  };

  const setText = text => {
    if (destroyed) return;
    if (bubbleEl.textContent !== text) {
      bubbleEl.textContent = text;
      if (!bubbleEl.hidden) {
        setPosition(localX, localY);
      }
    }
  };

  const destroy = () => {
    destroyed = true;
    stopRaf();
  };

  return {
    updateFromPointer,
    setPosition,
    setVisible,
    setText,
    destroy,
  };
}

/* --------------------------------------------------------------------------
   10. Liquid Heart (#liquid-heart)
   -------------------------------------------------------------------------- */
function initLiquidHeart(root = document) {
  const btn = root.querySelector("#liquid-heart");
  if (!btn || btn.dataset.liquidHeartInit === "1") return;
  btn.dataset.liquidHeartInit = "1";

  const countEl = btn.querySelector("#liquid-heart-count");
  const frontPath = btn.querySelector(".liquid-heart-wave-front");
  const backPath = btn.querySelector(".liquid-heart-wave-back");
  const STORAGE_KEY = "sb_portfolio_appreciate_v1";
  const BASE_COUNT = 42;
  const POINTS = 20;

  let pressed = false;
  try {
    pressed = localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    pressed = false;
  }

  let h = pressed ? 1.04 : 0;
  let rafId = 0;

  const hToBaseY = level => 21.5 - level * 17.8;

  const buildWavePath = (baseY, amp, phase1, phase2) => {
    if (baseY >= 23.8) return "M0 24 H24 V24 H0 Z";
    if (amp < 0.02) return `M0 ${baseY.toFixed(2)} H24 V24 H0 Z`;

    let d = "";
    for (let i = 0; i < POINTS; i++) {
      const x = (i / (POINTS - 1)) * 24;
      const wave =
        Math.sin(x * 0.34 - phase1) * 0.68 +
        Math.sin(x * 0.62 + phase2) * 0.32;
      const y = clamp(baseY + amp * wave, 0, 24);
      d += i === 0 ? `M${x.toFixed(2)} ${y.toFixed(2)}` : ` L${x.toFixed(2)} ${y.toFixed(2)}`;
    }
    return `${d} L24 24 L0 24 Z`;
  };

  const renderFlat = level => {
    const baseY = hToBaseY(level);
    const d = level <= 0.001 ? "M0 24 H24 V24 H0 Z" : `M0 ${baseY.toFixed(2)} H24 V24 H0 Z`;
    if (frontPath) frontPath.setAttribute("d", d);
    if (backPath) backPath.setAttribute("d", d);
  };

  const syncDom = () => {
    btn.setAttribute("aria-pressed", String(pressed));
    if (countEl) countEl.textContent = String(pressed ? BASE_COUNT + 1 : BASE_COUNT);
  };

  syncDom();
  renderFlat(h);

  const animateTo = targetPressed => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    const targetH = targetPressed ? 1.04 : 0;
    if (prefersReducedMotion()) {
      h = targetH;
      renderFlat(h);
      return;
    }

    const startH = h;
    const fillDur = targetPressed ? 720 : 480;
    const totalDur = targetPressed ? 1350 : 620;
    const startTime = performance.now();

    const tick = now => {
      rafId = 0;
      if (prefersReducedMotion()) {
        h = targetH;
        renderFlat(h);
        return;
      }

      const elapsedMs = now - startTime;
      const elapsedSec = elapsedMs / 1000;
      const fillT = clamp(elapsedMs / fillDur, 0, 1);
      const easedFill = 1 - Math.pow(1 - fillT, 3);
      h = startH + (targetH - startH) * easedFill;

      const baseY = hToBaseY(h);
      const peakAmp = targetPressed ? 2.15 : 1.1;
      const amp = peakAmp * Math.exp(-3.1 * elapsedSec);
      const phase1 = elapsedSec * 9.5;
      const phase2 = elapsedSec * 14.0;

      if (frontPath) {
        frontPath.setAttribute("d", buildWavePath(baseY, amp, phase1, phase2));
      }
      if (backPath) {
        backPath.setAttribute("d", buildWavePath(baseY - amp * 0.14, amp * 0.92, phase1 - 1.45, phase2 + 2.1));
      }

      if (elapsedMs < totalDur && amp >= 0.025) {
        rafId = requestAnimationFrame(tick);
      } else {
        h = targetH;
        renderFlat(h);
      }
    };

    rafId = requestAnimationFrame(tick);
  };

  btn.addEventListener("click", () => {
    pressed = !pressed;
    try {
      localStorage.setItem(STORAGE_KEY, pressed ? "1" : "0");
    } catch {
      // Ignore storage failures
    }
    syncDom();
    animateTo(pressed);
  });
}

/* --------------------------------------------------------------------------
   11. Section Heading Masks, Header Scroll Vernier & Optical Chamber Depth
   -------------------------------------------------------------------------- */
let resetChamberDepthForReducedMotion = () => {};

function initSectionHeadingMasks(root = document) {
  root.querySelectorAll(".section-head h2").forEach(h2 => {
    if (h2.querySelector(".pull-up-mask")) return;
    const mask = document.createElement("span");
    mask.className = "pull-up-mask";
    const line = document.createElement("span");
    line.className = "pull-up-line";
    while (h2.firstChild) {
      line.appendChild(h2.firstChild);
    }
    mask.appendChild(line);
    h2.appendChild(mask);
  });
}

function initScrollChoreography(root = document) {
  if (document.body.dataset.scrollChoreographyInit === "1") return;
  document.body.dataset.scrollChoreographyInit = "1";

  const headerEl = root.querySelector(".site-header");
  const SECTION_IDS = ["about", "research", "projects", "record", "contact"];
  let vernierEl = null;
  const ticks = [];

  if (headerEl) {
    vernierEl = headerEl.querySelector("#scroll-vernier, .scroll-vernier");
    if (!vernierEl) {
      vernierEl = document.createElement("div");
      vernierEl.className = "scroll-vernier";
      vernierEl.id = "scroll-vernier";
      vernierEl.setAttribute("aria-hidden", "true");
      headerEl.appendChild(vernierEl);
    }
    if (!vernierEl.querySelector(".scroll-vernier-fill")) {
      const fill = document.createElement("span");
      fill.className = "scroll-vernier-fill";
      vernierEl.prepend(fill);
    }

    SECTION_IDS.forEach(id => {
      const sectionEl = document.getElementById(id);
      if (!sectionEl) return;
      let tickEl = vernierEl.querySelector(`.scroll-vernier-tick[data-section-tick="${id}"]`);
      if (!tickEl) {
        tickEl = document.createElement("span");
        tickEl.className = "scroll-vernier-tick";
        tickEl.dataset.sectionTick = id;
        vernierEl.appendChild(tickEl);
      }
      ticks.push({ id, sectionEl, tickEl, ratio: 0 });
    });
  }

  const stageRecords = [];
  const visibleStages = new Set();
  root.querySelectorAll(".hero-stage, #thz-figure, #spectral-wrap, .project-stage").forEach(stageEl => {
    const frameEl = stageEl.querySelector(".stage-frame, .scan-frame, .project-stage-frame");
    if (!frameEl) return;
    const rec = { stageEl, frameEl };
    stageRecords.push(rec);
    visibleStages.add(rec);
  });

  if (typeof IntersectionObserver === "function" && stageRecords.length) {
    const stageByEl = new Map(stageRecords.map(r => [r.stageEl, r]));
    const stageObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          const rec = stageByEl.get(entry.target);
          if (!rec) return;
          if (entry.isIntersecting) {
            visibleStages.add(rec);
          } else {
            visibleStages.delete(rec);
          }
        });
      },
      { rootMargin: "140px 0px 140px 0px", threshold: 0 }
    );
    stageRecords.forEach(rec => stageObserver.observe(rec.stageEl));
  }

  const readingItems = [...root.querySelectorAll(".entry, .project")];
  let scrollRafId = 0;

  const recomputeVernierTicks = () => {
    if (!ticks.length) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const offset = (headerEl ? headerEl.offsetHeight : 64) + 16;
    const curY = window.scrollY;

    ticks.forEach(t => {
      const targetY = clamp(curY + t.sectionEl.getBoundingClientRect().top - offset, 0, maxScroll);
      t.ratio = clamp(targetY / maxScroll, 0.005, 0.996);
      t.tickEl.style.left = `${(t.ratio * 100).toFixed(3)}%`;
    });
  };

  const syncScrollFrame = () => {
    scrollRafId = 0;
    const vh = Math.max(1, window.innerHeight);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const progress = clamp(window.scrollY / maxScroll, 0, 1);

    // 1) Vernier ticks passed state
    for (let i = 0; i < ticks.length; i++) {
      const t = ticks[i];
      t.tickEl.classList.toggle("is-passed", progress + 0.002 >= t.ratio);
    }

    // 2) Active Swiss-monograph reading rail (.entry / .project in 20%-55% viewport band)
    const bandTop = vh * 0.20;
    const bandBottom = vh * 0.55;
    const bandFocus = vh * 0.36;
    let activeReadingEl = null;
    let bestScore = Infinity;

    for (let i = 0; i < readingItems.length; i++) {
      const item = readingItems[i];
      if (item.hidden || item.offsetParent === null) continue;
      const rect = item.getBoundingClientRect();
      if (rect.bottom <= bandTop || rect.top >= bandBottom) continue;

      const dist =
        rect.top <= bandFocus && rect.bottom >= bandFocus
          ? 0
          : Math.min(Math.abs(rect.top - bandFocus), Math.abs(rect.bottom - bandFocus));

      if (dist < bestScore) {
        bestScore = dist;
        activeReadingEl = item;
      }
    }

    for (let i = 0; i < readingItems.length; i++) {
      const item = readingItems[i];
      item.classList.toggle("is-in-view", item === activeReadingEl);
    }

    // 3) Continuous scroll-coupled optical chamber depth (--stage-scroll in [-1, 1])
    if (!prefersReducedMotion()) {
      const halfVh = vh * 0.5;
      const normSpan = Math.max(1, vh * 0.65);
      visibleStages.forEach(rec => {
        if (rec.stageEl.closest("[hidden]")) return;
        const rect = rec.frameEl.getBoundingClientRect();
        if (rect.height <= 0) return;
        const u = clamp((rect.top + rect.height * 0.5 - halfVh) / normSpan, -1, 1);
        rec.frameEl.style.setProperty("--stage-scroll", u.toFixed(3));
      });
    }
  };

  const scheduleScrollFrame = () => {
    if (!scrollRafId) {
      scrollRafId = requestAnimationFrame(syncScrollFrame);
    }
  };

  resetChamberDepthForReducedMotion = () => {
    stageRecords.forEach(rec => {
      rec.frameEl.style.setProperty("--stage-scroll", "0");
    });
  };

  recomputeVernierTicks();
  syncScrollFrame();

  window.addEventListener("scroll", scheduleScrollFrame, { passive: true });
  window.addEventListener(
    "resize",
    () => {
      recomputeVernierTicks();
      scheduleScrollFrame();
    },
    { passive: true }
  );

  document.addEventListener("projects:filter", () => {
    requestAnimationFrame(() => {
      recomputeVernierTicks();
      syncScrollFrame();
    });
  });

  if (typeof ResizeObserver === "function") {
    let resizeRaf = 0;
    const bodyRo = new ResizeObserver(() => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        recomputeVernierTicks();
        syncScrollFrame();
      });
    });
    bodyRo.observe(document.body);
  }
}

/* --------------------------------------------------------------------------
   Global Reduced Motion Listener & Bootstrap
   -------------------------------------------------------------------------- */
if (typeof reduceMotionQuery.addEventListener === "function") {
  reduceMotionQuery.addEventListener("change", () => {
    if (prefersReducedMotion()) {
      activeSegmentedSet.forEach(st => st.snapToTarget());
      magneticStates.forEach(st => st.resetImmediate());
      resetChamberDepthForReducedMotion();
    }
  });
}

function initAll() {
  refreshSegmented(document);
  initMagneticButtons(document);
  initHeaderOriginMenus(document);
  initMobileDetailsMenu(document);
  initSearchExpand(document);
  initSquashSwitches(document);
  initHoldConfirm(document);
  initLiquidHeart(document);
  initSectionHeadingMasks(document);
  initScrollChoreography(document);
}

window.PortfolioMotion = {
  refreshSegmented,
  handoff,
  renderSkeletonRows,
  runProgress,
  resetHoldButton,
  attachVelocityTilt,
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initAll();
    document.dispatchEvent(new CustomEvent("portfolio:motion-ready"));
  });
} else {
  initAll();
  document.dispatchEvent(new CustomEvent("portfolio:motion-ready"));
}
