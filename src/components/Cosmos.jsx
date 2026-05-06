import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

// ────────────────────────────────────────────────────────────────────────────
// Cinematic full-bleed cosmos section.
//
// Section is 600vh tall — the canvas takes over the viewport for a long,
// deliberate cinematic moment, fading up from black on entry and back to
// black on exit. Five text panels sit at hand-placed positions over each
// frame's empty / dark areas; only one is ever visible at a time, with a
// brief gap of pure video between panels.
//
// Implementation:
//   - Canvas is `position: fixed` (per spec) and pointer-events none, so
//     it never intercepts UI elsewhere on the page. Its opacity is driven
//     by section progress: 0 outside the section, fading 0→1 in the first
//     30 vh of section scroll, holding at 1, fading 1→0 in the last 30 vh.
//   - Panels live inside a sticky 100 vh wrapper inside the 600 vh section
//     so each one's per-panel position is relative to the viewport while
//     the section is being scrolled through.
//   - Promise.all preloads every frame before the scroll loop activates,
//     triggered by an IntersectionObserver at 1.5 viewports out.
//   - Math.round snaps the displayed frame to the nearest whole index;
//     image smoothing is on, with DPR-aware pixel buffers, so paused
//     scroll positions look like photographs.
// ────────────────────────────────────────────────────────────────────────────

const TOTAL_FRAMES = 99;
const FRAME_DIR = "/images/cosmos-sequence";
const FINAL_FRAME = TOTAL_FRAMES;

const frameUrl = (i) =>
  `${FRAME_DIR}/cosmos_${String(i).padStart(4, "0")}.jpg`;

// Five panels. Each has a `desktopStyle` for its hand-placed position over
// its frame range, and a fade window with a hard transition gap to the
// next panel — so at any scroll moment, the sum of all panel opacities is
// at most 1.0 and there is a brief moment of pure video between panels.
const PANELS = [
  {
    eyebrow: "Prologue",
    title: "It begins as nothing",
    body:
      "An expression — typed, parsed, gone in a blink. The same silent ritual happens billions of times a second, scattered across the universe of code.",
    desktopStyle: {
      top: "50%",
      left: "8%",
      transform: "translateY(-50%)",
      maxWidth: "420px",
      textAlign: "left",
    },
    fadeIn: 0.0,
    fullStart: 0.02,
    fullEnd: 0.16,
    fadeOut: 0.18,
  },
  {
    eyebrow: "Zoom Out",
    title: "Each one is a tree",
    body:
      "Every keystroke in every editor on Earth becomes a tiny syntax tree. Most live for milliseconds. Most are never seen by human eyes.",
    desktopStyle: {
      top: "18%",
      left: "10%",
      maxWidth: "420px",
      textAlign: "left",
    },
    fadeIn: 0.20,
    fullStart: 0.22,
    fullEnd: 0.33,
    fadeOut: 0.35,
  },
  {
    eyebrow: "The Planet",
    title: "Multiplied across a world",
    body:
      "Now scale that up. Every browser parsing JavaScript. Every compiler reading C++. Every database planning a query. Every IDE catching an error before you finish the line.",
    desktopStyle: {
      top: "38%",
      left: "8%",
      transform: "translateY(-50%)",
      maxWidth: "440px",
      textAlign: "left",
    },
    fadeIn: 0.37,
    fullStart: 0.39,
    fullEnd: 0.53,
    fadeOut: 0.55,
  },
  {
    eyebrow: "The Network",
    title: "A grammar of the modern world",
    body:
      "These trees are the silent infrastructure of the internet. They route your messages. They optimize your searches. They translate one language into another, one moment into another.",
    desktopStyle: {
      bottom: "14%",
      left: "8%",
      maxWidth: "460px",
      textAlign: "left",
    },
    fadeIn: 0.57,
    fullStart: 0.59,
    fullEnd: 0.78,
    fadeOut: 0.80,
  },
  {
    eyebrow: "The Truth",
    title: "You’ve been surrounded all along",
    body:
      "Every glowing line on this map is data — and every piece of that data, at some point in its journey, was a tree. You just learned to see them.",
    desktopStyle: {
      top: "15%",
      right: "8%",
      maxWidth: "480px",
      textAlign: "right",
    },
    fadeIn: 0.82,
    fullStart: 0.84,
    fullEnd: 0.98,
    fadeOut: 1.0,
  },
];

// Mobile fallback — varied desktop positioning collapses to a single
// centred slot so panels never end up in awkward corners on small screens.
const MOBILE_STYLE = {
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  maxWidth: "88vw",
  padding: "0 6vw",
  textAlign: "center",
};

function windowOpacity(progress, win) {
  const { fadeIn, fullStart, fullEnd, fadeOut } = win;
  if (progress <= fadeIn || progress >= fadeOut) return 0;
  if (progress < fullStart) return (progress - fadeIn) / (fullStart - fadeIn);
  if (progress > fullEnd) return 1 - (progress - fullEnd) / (fadeOut - fullEnd);
  return 1;
}

// Canvas opacity follows the same window curve, with the entrance/exit
// fades pinned to 30 vh worth of section scroll (≈ 0.05 of the 600 vh
// total). Section background is pure black so the fade reads as the
// canvas opening from / closing into a black curtain.
const CANVAS_FADE = 0.05;

function canvasOpacity(progress) {
  if (progress <= 0 || progress >= 1) return 0;
  if (progress < CANVAS_FADE) return progress / CANVAS_FADE;
  if (progress > 1 - CANVAS_FADE) return (1 - progress) / CANVAS_FADE;
  return 1;
}

export default function Cosmos() {
  const reducedMotion = useReducedMotion();
  return (
    <>
      {reducedMotion ? <CosmosStatic /> : <CosmosScroll />}
      <ClosingPullQuote />
    </>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Scroll-driven cinematic implementation
// ────────────────────────────────────────────────────────────────────────────

function CosmosScroll() {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const panelRefs = useRef([]);
  const imagesRef = useRef([]);
  const lastDrawnFrameRef = useRef(-1);
  const [shouldPreload, setShouldPreload] = useState(false);
  const [ready, setReady] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  // Helpers — declared above the effects to keep hook ordering linter-clean.

  function currentProgress() {
    const section = sectionRef.current;
    if (!section) return 0;
    const rect = section.getBoundingClientRect();
    const vh = window.innerHeight;
    const sectionHeight = section.offsetHeight;
    const scrollableRange = sectionHeight - vh;
    if (scrollableRange <= 0) return 0;
    const scrolled = -rect.top;
    return Math.max(0, Math.min(1, scrolled / scrollableRange));
  }

  // Size the canvas to viewport × devicePixelRatio, set CSS dimensions in
  // pixels, scale the 2D context by DPR, and re-enable high-quality image
  // smoothing. Setting canvas.width/.height resets the entire context
  // state, so the smoothing flags + scale must be re-applied each time
  // this runs. Called on mount and on every resize.
  function setupCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";
    // Force the next draw to repaint at the new dimensions instead of
    // skipping via the lastDrawnFrameRef short-circuit.
    lastDrawnFrameRef.current = -1;
  }

  function drawAtProgress(progress) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const imgs = imagesRef.current;
    if (!imgs || !imgs.length) return;
    const idx = Math.max(
      0,
      Math.min(TOTAL_FRAMES - 1, Math.round(progress * (TOTAL_FRAMES - 1))),
    );
    if (idx === lastDrawnFrameRef.current) return;

    let drawIdx = idx;
    while (drawIdx >= 0) {
      const img = imgs[drawIdx];
      if (img && img.complete && img.naturalWidth > 0) break;
      drawIdx--;
    }
    if (drawIdx < 0) return;
    const img = imgs[drawIdx];

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Reset to dpr-scaled identity each draw so a stray transform
    // (e.g. from devtools) can't desync coordinates. Re-affirm the
    // smoothing flags as a defensive no-op.
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";

    // Cover-fit math operates in CSS pixel space (the context is already
    // dpr-scaled, so drawImage coordinates are CSS pixels). Whichever
    // axis is "too short" relative to the source aspect snaps to the
    // viewport; the other axis overflows symmetrically and gets cropped.
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;
    ctx.clearRect(0, 0, cssW, cssH);

    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = cssW / cssH;
    let drawW, drawH, drawX, drawY;
    if (imgAspect > canvasAspect) {
      drawH = cssH;
      drawW = drawH * imgAspect;
      drawX = (cssW - drawW) / 2;
      drawY = 0;
    } else {
      drawW = cssW;
      drawH = drawW / imgAspect;
      drawX = 0;
      drawY = (cssH - drawH) / 2;
    }
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    lastDrawnFrameRef.current = idx;
  }

  function applyOpacities(progress) {
    PANELS.forEach((win, i) => {
      const el = panelRefs.current[i];
      if (!el) return;
      el.style.opacity = String(windowOpacity(progress, win));
    });
    const canvas = canvasRef.current;
    if (canvas) {
      const o = canvasOpacity(progress);
      canvas.style.opacity = String(o);
      // pointer-events stays "none" forever, but flip visibility off when
      // fully transparent so the GPU can skip compositing.
      canvas.style.visibility = o === 0 ? "hidden" : "visible";
    }
  }

  // Mobile detection — single resize listener, no re-renders unless the
  // breakpoint actually flips.
  useEffect(() => {
    const update = () => setIsMobile(window.innerWidth < 768);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // Configure the canvas pixel buffer + smoothing state on mount and on
  // every viewport resize. This runs even before the preload finishes so
  // the canvas is correctly sized the moment the first frame arrives.
  useEffect(() => {
    setupCanvas();
    const onResize = () => {
      setupCanvas();
      // Repaint at the new dimensions if a sequence is already loaded.
      if (imagesRef.current.length > 0) drawAtProgress(currentProgress());
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Preload trigger: 1.5 viewports out.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShouldPreload(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldPreload(true);
          obs.disconnect();
        }
      },
      { rootMargin: "150% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Promise.all preload — section only "activates" once every frame is
  // decoded so we never paint a half-loaded sequence.
  useEffect(() => {
    if (!shouldPreload) return;
    const imgs = [];
    let cancelled = false;
    let count = 0;
    const promises = [];
    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      imgs.push(img);
      promises.push(
        new Promise((resolve) => {
          img.onload = () => {
            count += 1;
            if (!cancelled) setLoadedCount(count);
            resolve(true);
          };
          img.onerror = () => {
            count += 1;
            if (!cancelled) setLoadedCount(count);
            resolve(false);
          };
          img.src = frameUrl(i);
        }),
      );
    }
    imagesRef.current = imgs;
    Promise.all(promises).then(() => {
      if (cancelled) return;
      setReady(true);
      drawAtProgress(currentProgress());
      applyOpacities(currentProgress());
    });
    return () => {
      cancelled = true;
    };
  }, [shouldPreload]);

  // rAF-throttled scroll loop. Runs once `ready` flips; tears down cleanly
  // on unmount.
  useEffect(() => {
    if (!ready) return;
    let rafId = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const p = currentProgress();
        drawAtProgress(p);
        applyOpacities(p);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [ready]);

  return (
    <>
      {/* Fixed canvas — covers the viewport edge-to-edge while the section
          is scrolling past. Opacity controlled by JS based on section
          progress, so it's invisible whenever the user isn't inside the
          cosmos section. pointerEvents:none means it never intercepts
          interaction; visibility flips to hidden at opacity 0 so the GPU
          can short-circuit. */}
      <canvas
        ref={canvasRef}
        aria-hidden
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          pointerEvents: "none",
          zIndex: 1,
          opacity: 0,
          visibility: "hidden",
          background: "#000",
        }}
      />

      <section
        id="cosmos"
        ref={sectionRef}
        className="relative bg-black"
        style={{ height: "600vh" }}
      >
        {/* Sticky panel layer — sits above the fixed canvas thanks to its
            higher z-index. pointerEvents none on the wrapper so wheel /
            touch / clicks fall through to the page (Lenis still smoothes
            scroll). */}
        <div
          className="sticky top-0 h-screen w-full pointer-events-none"
          style={{ zIndex: 10 }}
        >
          {PANELS.map((p, i) => {
            const style = {
              position: "absolute",
              opacity: 0,
              transition: "opacity 220ms linear",
              ...(isMobile ? MOBILE_STYLE : p.desktopStyle),
            };
            return (
              <div
                key={p.eyebrow}
                ref={(el) => (panelRefs.current[i] = el)}
                style={style}
              >
                <PanelContent
                  eyebrow={p.eyebrow}
                  title={p.title}
                  body={p.body}
                  align={isMobile ? "center" : p.desktopStyle.textAlign}
                />
              </div>
            );
          })}

          {/* Loading pill — fixed in viewport, only visible while the
              section is preloading. */}
          <LoadingOverlay
            visible={!ready && shouldPreload}
            loaded={loadedCount}
            total={TOTAL_FRAMES}
          />
        </div>
      </section>
    </>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Panel + helpers
// ────────────────────────────────────────────────────────────────────────────

function PanelContent({ eyebrow, title, body, align = "left" }) {
  // Strong but subtle stacked text-shadow keeps every panel readable
  // against bright glowing-Earth frames *without* dimming the video.
  const shadow =
    "0 2px 20px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.7), 0 1px 3px rgba(0,0,0,0.95)";
  // Localised radial halo behind the text — soft, fades to fully
  // transparent at the edges, never reaches the viewport edges. The
  // halo's shape follows the panel's text alignment so it sits behind
  // the words rather than off to one side.
  const haloOrigin =
    align === "right"
      ? "70% 50%"
      : align === "center"
      ? "50% 50%"
      : "30% 50%";
  return (
    <div
      style={{
        position: "relative",
        padding: "24px 32px",
        textAlign: align,
        background: `radial-gradient(ellipse 90% 80% at ${haloOrigin}, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.18) 45%, transparent 75%)`,
      }}
    >
      <p
        className="uppercase tracking-widest3 text-[11px] mb-5"
        style={{ color: "#c9a84c", textShadow: shadow }}
      >
        {eyebrow}
      </p>
      <h3
        className="font-serif italic font-normal text-3xl md:text-5xl lg:text-6xl leading-[1.05] tracking-[-0.01em] text-textp mb-6"
        style={{ textShadow: shadow }}
      >
        {title}
      </h3>
      <p
        className="text-textp/95 text-base md:text-lg leading-relaxed"
        style={{ textShadow: shadow }}
      >
        {body}
      </p>
    </div>
  );
}

function LoadingOverlay({ visible, loaded, total }) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="absolute inset-0 pointer-events-none flex items-end justify-end p-6 md:p-10"
      style={{ zIndex: 20 }}
    >
      <div className="flex flex-col items-end gap-3">
        <div className="flex items-center gap-3">
          <span
            className="block w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: "#c9a84c" }}
            aria-hidden
          />
          <span
            className="uppercase tracking-widest3 text-[10px]"
            style={{ color: "#c9a84c" }}
          >
            Loading sequence
          </span>
        </div>
        <div className="w-40 h-px bg-white/15 overflow-hidden">
          <div
            className="h-full"
            style={{
              width: `${(loaded / total) * 100}%`,
              backgroundColor: "#c9a84c",
              transition: "width 200ms linear",
            }}
          />
        </div>
      </div>
    </motion.div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Reduced-motion fallback — no scroll-driven canvas, no fixed-position
// chrome. Static final frame as a fixed background, panels stacked.
// ────────────────────────────────────────────────────────────────────────────

function CosmosStatic() {
  return (
    <section className="relative bg-black overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none bg-no-repeat bg-cover bg-center"
        style={{ backgroundImage: `url("${frameUrl(FINAL_FRAME)}")` }}
        aria-hidden
      />
      <div className="relative max-w-3xl mx-auto px-6 md:px-12 py-32 md:py-48 flex flex-col gap-20">
        {PANELS.map((p) => (
          <div key={p.eyebrow}>
            <p
              className="uppercase tracking-widest3 text-[11px] mb-5"
              style={{
                color: "#c9a84c",
                textShadow:
                  "0 2px 20px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.7)",
              }}
            >
              {p.eyebrow}
            </p>
            <h3
              className="font-serif italic font-normal text-3xl md:text-5xl leading-[1.05] tracking-[-0.01em] text-textp mb-5"
              style={{
                textShadow:
                  "0 2px 20px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.7)",
              }}
            >
              {p.title}
            </h3>
            <p
              className="text-textp/95 text-base md:text-lg leading-relaxed"
              style={{
                textShadow:
                  "0 2px 20px rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.7)",
              }}
            >
              {p.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Closing pull quote — normal page flow after the cinematic section.
// ────────────────────────────────────────────────────────────────────────────

function ClosingPullQuote() {
  return (
    <div className="relative bg-bgdark px-6 md:px-12 py-32 md:py-48">
      <div className="max-w-5xl mx-auto text-center">
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="font-serif italic font-normal text-4xl md:text-6xl lg:text-7xl leading-[1.1] tracking-[-0.01em]"
        >
          “One concept. Everywhere at once.”
        </motion.p>
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 0.55 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.9, delay: 0.4 }}
          className="mt-10 uppercase tracking-widest3 text-xs text-textp"
        >
          — the ubiquity of the abstract syntax tree
        </motion.p>
      </div>
    </div>
  );
}
