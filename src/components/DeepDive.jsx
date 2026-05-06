import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

// ────────────────────────────────────────────────────────────────────────────
// Editorial deep-dive section: opener → scroll-driven canvas (60-frame image
// sequence, "Apple-style") → pull quote → CTA. Inserted between the 5-card
// stack and the Stories of Interest grid in App.jsx.
//
// Performance notes:
//   - Vanilla JS only. No GSAP, no Lenis-aware scroll math, no <video>.
//   - rAF-throttled scroll listener writes the current frame index onto the
//     canvas and a single "progress" attribute on the section root; per-panel
//     and per-callout opacity is then read off the data-progress in another
//     rAF tick. Keeps React out of the hot path.
//   - IntersectionObserver delays the 60-frame preload until the section is
//     within ~1 viewport of the user. ~8 MB total payload — acceptable.
//   - prefers-reduced-motion swaps the canvas for a static final-frame img
//     and stacks every panel/callout vertically as a regular article.
// ────────────────────────────────────────────────────────────────────────────

const TOTAL_FRAMES = 60;
const FRAME_DIR = "/images/tree-sequence";

const frameUrl = (i) =>
  `${FRAME_DIR}/frame_${String(i).padStart(4, "0")}.jpg`;

// Four text panels — each pinned to a quarter of scroll progress.
// Centre / fadeIn / fadeOut chosen so consecutive panels briefly cross-
// fade rather than pop, but never linger visually together.
const PANELS = [
  {
    eyebrow: "01 — The Seed",
    title: "Every expression has a shape",
    body: "Before a compiler can understand math, it must first choose a shape for it. That shape is a tree.",
    fadeIn: 0.0,
    fullStart: 0.04,
    fullEnd: 0.21,
    fadeOut: 0.25,
  },
  {
    eyebrow: "02 — The Trunk",
    title: "The trunk is precedence",
    body:
      "Operators that bind tighter — multiplication, division — sit lower in the tree. Operators that bind looser — addition, subtraction — sit higher. Compiler engineers call this operator precedence.",
    fadeIn: 0.25,
    fullStart: 0.29,
    fullEnd: 0.46,
    fadeOut: 0.5,
  },
  {
    eyebrow: "03 — The Branches",
    title: "The branches are structure",
    body:
      "Each branch is a sub-expression. The parser walks the input character by character, deciding at every step whether to extend the current branch or grow a new one.",
    fadeIn: 0.5,
    fullStart: 0.54,
    fullEnd: 0.71,
    fadeOut: 0.75,
  },
  {
    eyebrow: "04 — The Leaves",
    title: "The leaves are values",
    body:
      "At the tips of every branch sit the values themselves — numbers and variables. The compiler evaluates the tree from leaves to root, returning a single answer.",
    fadeIn: 0.75,
    fullStart: 0.79,
    fullEnd: 0.96,
    fadeOut: 1.0,
  },
];

// Definition cards on the right rail. peakFrame is converted to a progress
// value at render time. Each card fades in ~5 frames before peak and out ~5
// frames after.
const CALLOUTS = [
  {
    term: "Precedence",
    definition:
      "The rule that determines which operator gets evaluated first when there’s no parentheses.",
    peakFrame: 20,
  },
  {
    term: "Recursive Descent",
    definition:
      "The most common parsing technique — a function for each grammar rule, calling each other downward.",
    peakFrame: 35,
  },
  {
    term: "Leaf Node",
    definition:
      "A node with no children. Always a value — never an operator.",
    peakFrame: 50,
  },
];

// fadeWindow translates a peak frame into a (fadeIn, fullStart, fullEnd,
// fadeOut) progress quartet. Width chosen so the callout reads as a
// momentary aside without competing with the central animation.
const CALLOUT_FADE = 6 / TOTAL_FRAMES; // ~10% of section progress

// Smooth interpolation [0..1] → [0..1] following an in/out window. Exposed
// so panels and callouts share one curve.
function windowOpacity(progress, win) {
  const { fadeIn, fullStart, fullEnd, fadeOut } = win;
  if (progress <= fadeIn || progress >= fadeOut) return 0;
  if (progress < fullStart) {
    return (progress - fadeIn) / (fullStart - fadeIn);
  }
  if (progress > fullEnd) {
    return 1 - (progress - fullEnd) / (fadeOut - fullEnd);
  }
  return 1;
}

function calloutWindow(peakFrame) {
  const peak = (peakFrame - 1) / (TOTAL_FRAMES - 1);
  return {
    fadeIn: peak - CALLOUT_FADE,
    fullStart: peak - CALLOUT_FADE * 0.4,
    fullEnd: peak + CALLOUT_FADE * 0.4,
    fadeOut: peak + CALLOUT_FADE,
  };
}

// Custom 500ms easeOut smooth scroll — Lenis is mounted globally but its
// scrollTo isn't exposed on a ref we can reach from here, so we drive
// `window.scrollTo` directly with a rAF loop.
function smoothScrollTo(targetY, duration = 500) {
  const startY = window.scrollY;
  const distance = targetY - startY;
  const startTime = performance.now();
  function step(now) {
    const elapsed = now - startTime;
    const t = Math.min(1, elapsed / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    window.scrollTo(0, startY + distance * eased);
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

export default function DeepDive({ onOpenTool }) {
  const reducedMotion = useReducedMotion();

  return (
    <section id="deep-dive" className="relative bg-bgdark text-textp">
      {/* Subtle radial gradient at the very top creates a "page break" feel
          without modifying the cards above. */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-64 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 60% 100% at 50% 0%, rgba(201,168,76,0.08) 0%, transparent 70%)",
        }}
      />

      <Opener />

      {reducedMotion ? <StaticFallback /> : <ScrollAnimation />}

      <PullQuote />

      <Cta onOpenTool={onOpenTool} />
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Opener
// ────────────────────────────────────────────────────────────────────────────

function Opener() {
  return (
    <div className="relative px-6 md:px-12 pt-28 md:pt-40 pb-12 md:pb-20">
      <div className="max-w-4xl mx-auto">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.6 }}
          className="uppercase tracking-widest3 text-xs text-mint mb-6"
          style={{ color: "#c9a84c" }}
        >
          Deep Dive
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7 }}
          className="font-serif italic font-normal text-5xl md:text-7xl lg:text-8xl leading-[0.95] tracking-[-0.01em]"
        >
          How a tree learns to read math
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, delay: 0.15 }}
          className="mt-12 md:mt-16 font-serif italic text-2xl md:text-4xl leading-[1.15] text-textp/85 tracking-[-0.005em]"
        >
          “Why does every line of code you’ve ever written start its life as a tree?”
        </motion.p>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-10 md:mt-14 max-w-2xl text-textp/75 text-base md:text-lg leading-relaxed"
        >
          Before a compiler can run your code, it has to understand it. And
          before it can understand it, it has to give it a shape. That shape
          — branching, hierarchical, precise — is what we call an Abstract
          Syntax Tree. Watch one grow.
        </motion.p>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Scroll-driven canvas + panels + callouts
// ────────────────────────────────────────────────────────────────────────────

function ScrollAnimation() {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const stickyRef = useRef(null);
  const panelRefs = useRef([]);
  const calloutRefs = useRef([]);
  const imagesRef = useRef([]);
  const lastDrawnFrameRef = useRef(-1);
  const [shouldPreload, setShouldPreload] = useState(false);

  // Helper functions live above the useEffects so the lint rule
  // (react-hooks/immutability) sees declarations before references.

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

  function drawAtProgress(progress) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const imgs = imagesRef.current;
    if (!imgs || !imgs.length) return;
    const idx = Math.max(
      0,
      Math.min(TOTAL_FRAMES - 1, Math.floor(progress * TOTAL_FRAMES)),
    );
    if (idx === lastDrawnFrameRef.current) return;

    // Walk back to the most recent successfully-decoded frame so we never
    // flash a partially-loaded one.
    let drawIdx = idx;
    while (drawIdx >= 0) {
      const img = imgs[drawIdx];
      if (img && img.complete && img.naturalWidth > 0) break;
      drawIdx--;
    }
    if (drawIdx < 0) return;

    const img = imgs[drawIdx];
    sizeCanvasToFit(canvas, img);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const imgAspect = img.naturalWidth / img.naturalHeight;
    const cssAspect = cssW / cssH;
    let drawW, drawH;
    if (imgAspect > cssAspect) {
      drawW = cssW;
      drawH = cssW / imgAspect;
    } else {
      drawH = cssH;
      drawW = cssH * imgAspect;
    }
    const offsetX = (cssW - drawW) / 2;
    const offsetY = (cssH - drawH) / 2;
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    lastDrawnFrameRef.current = idx;
  }

  function applyOpacities(progress) {
    PANELS.forEach((win, i) => {
      const el = panelRefs.current[i];
      if (!el) return;
      el.style.opacity = String(windowOpacity(progress, win));
    });
    CALLOUTS.forEach((c, i) => {
      const el = calloutRefs.current[i];
      if (!el) return;
      el.style.opacity = String(
        windowOpacity(progress, calloutWindow(c.peakFrame)),
      );
    });
  }

  // Intersection-observer trigger for preload (fires when section comes
  // within 1 viewport of the user's scroll position).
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
      { rootMargin: "100% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Preload all 60 frames once the section is in range. Stored on a ref so
  // the scroll loop can read them without triggering re-renders.
  useEffect(() => {
    if (!shouldPreload) return;
    const imgs = [];
    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = frameUrl(i);
      imgs.push(img);
    }
    imagesRef.current = imgs;
    // Force an immediate draw the moment the first image arrives so the
    // canvas isn't blank during preload.
    const first = imgs[0];
    const initialDraw = () => drawAtProgress(currentProgress());
    if (first.complete) initialDraw();
    else first.addEventListener("load", initialDraw, { once: true });
  }, [shouldPreload]);

  // Scroll loop. rAF-throttled, reads section bounds + viewport, resolves
  // progress (0..1), draws the matching frame, and updates panel/callout
  // opacities by direct DOM mutation (no React).
  useEffect(() => {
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
  }, []);

  return (
    <div
      ref={sectionRef}
      className="relative w-full"
      // 4× viewport height so the user has plenty of scroll room to step
      // through the 60 frames at a comfortable pace.
      style={{ height: "400vh" }}
    >
      <div
        ref={stickyRef}
        className="sticky top-0 h-screen overflow-hidden flex items-center justify-center px-4 md:px-12"
      >
        {/* Canvas — central */}
        <div className="relative w-full max-w-[820px] aspect-[4/3] md:aspect-[16/10]">
          <canvas
            ref={canvasRef}
            className="block w-full h-full rounded-2xl"
            style={{
              background:
                "radial-gradient(ellipse 80% 70% at 50% 50%, rgba(255,255,255,0.04) 0%, transparent 70%)",
            }}
          />
        </div>

        {/* Left rail — text panels (desktop) */}
        <div className="hidden md:block absolute left-6 lg:left-16 top-1/2 -translate-y-1/2 max-w-sm w-[26vw] min-w-[260px] pointer-events-none">
          <div className="relative h-[340px]">
            {PANELS.map((p, i) => (
              <div
                key={p.eyebrow}
                ref={(el) => (panelRefs.current[i] = el)}
                style={{ opacity: 0, transition: "opacity 220ms linear" }}
                className="absolute inset-0"
              >
                <p
                  className="uppercase tracking-widest3 text-[11px] mb-4"
                  style={{ color: "#c9a84c" }}
                >
                  {p.eyebrow}
                </p>
                <h3 className="font-serif italic font-normal text-3xl lg:text-4xl leading-[1.05] tracking-[-0.01em] mb-5">
                  {p.title}
                </h3>
                <p className="text-textp/75 text-sm md:text-base leading-relaxed">
                  {p.body}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right rail — definition callouts (desktop) */}
        <div className="hidden md:block absolute right-6 lg:right-16 top-1/2 -translate-y-1/2 max-w-xs w-[22vw] min-w-[220px] pointer-events-none">
          <div className="relative h-[300px]">
            {CALLOUTS.map((c, i) => (
              <div
                key={c.term}
                ref={(el) => (calloutRefs.current[i] = el)}
                style={{ opacity: 0, transition: "opacity 220ms linear" }}
                className="absolute inset-0"
              >
                <CalloutCard term={c.term} definition={c.definition} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile fallbacks — callouts above the sticky canvas, panels below.
          The canvas itself still scroll-animates; the surrounding text is
          static narrative on small screens. */}
      <div className="md:hidden absolute inset-x-0 -top-2 px-6 flex flex-col gap-3 -translate-y-full">
        {CALLOUTS.map((c) => (
          <CalloutCard key={c.term} term={c.term} definition={c.definition} />
        ))}
      </div>
      <div className="md:hidden absolute inset-x-0 bottom-0 px-6 flex flex-col gap-12 translate-y-full pt-12 pb-16">
        {PANELS.map((p) => (
          <div key={p.eyebrow}>
            <p
              className="uppercase tracking-widest3 text-[11px] mb-3"
              style={{ color: "#c9a84c" }}
            >
              {p.eyebrow}
            </p>
            <h3 className="font-serif italic font-normal text-2xl leading-[1.05] tracking-[-0.01em] mb-4">
              {p.title}
            </h3>
            <p className="text-textp/75 text-sm leading-relaxed">{p.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Reduced-motion fallback — static final frame plus stacked editorial copy.
// ────────────────────────────────────────────────────────────────────────────

function StaticFallback() {
  return (
    <div className="relative w-full px-6 md:px-12 py-12 md:py-20">
      <div className="max-w-3xl mx-auto">
        <img
          src={frameUrl(TOTAL_FRAMES)}
          alt="Final frame of the AST growing animation"
          className="block w-full rounded-2xl mb-12"
        />
        <div className="flex flex-col gap-6 mb-12">
          {CALLOUTS.map((c) => (
            <CalloutCard key={c.term} term={c.term} definition={c.definition} />
          ))}
        </div>
        <div className="flex flex-col gap-12">
          {PANELS.map((p) => (
            <div key={p.eyebrow}>
              <p
                className="uppercase tracking-widest3 text-[11px] mb-3"
                style={{ color: "#c9a84c" }}
              >
                {p.eyebrow}
              </p>
              <h3 className="font-serif italic font-normal text-2xl md:text-3xl leading-[1.05] tracking-[-0.01em] mb-4">
                {p.title}
              </h3>
              <p className="text-textp/75 text-sm md:text-base leading-relaxed">
                {p.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Pull quote
// ────────────────────────────────────────────────────────────────────────────

function PullQuote() {
  return (
    <div className="relative px-6 md:px-12 py-32 md:py-48">
      <div className="max-w-5xl mx-auto text-center">
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="font-serif italic font-normal text-4xl md:text-6xl lg:text-7xl leading-[1.1] tracking-[-0.01em]"
        >
          “The shape of the tree IS the meaning of the code.”
        </motion.p>
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 0.55 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.9, delay: 0.4 }}
          className="mt-10 uppercase tracking-widest3 text-xs text-textp"
        >
          — a maxim of compiler design
        </motion.p>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// CTA
// ────────────────────────────────────────────────────────────────────────────

function Cta({ onOpenTool }) {
  const handleClick = () => {
    const target = document.getElementById("visualization");
    if (!target) {
      onOpenTool?.();
      return;
    }
    const targetY =
      target.getBoundingClientRect().top + window.scrollY;
    smoothScrollTo(targetY, 500);
    // Wait for the scroll to land before launching the modal so the user
    // sees the page transition rather than the modal slamming over a
    // mid-scroll viewport.
    setTimeout(() => onOpenTool?.(), 520);
  };

  return (
    <div className="relative px-6 md:px-12 pb-32 md:pb-48">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-3xl mx-auto text-center"
      >
        <p
          className="uppercase tracking-widest3 text-xs mb-6"
          style={{ color: "#c9a84c" }}
        >
          Try it yourself
        </p>
        <p className="text-textp/85 text-lg md:text-xl leading-relaxed max-w-2xl mx-auto mb-10">
          You’ve seen how a tree grows in theory. Now generate one from any
          expression you can dream up — and watch the parser do the same
          thing in real time.
        </p>
        <motion.button
          type="button"
          onClick={handleClick}
          whileHover={{ boxShadow: "0 0 0 1px #c9a84c55, 0 0 28px #c9a84c55" }}
          whileTap={{ scale: 0.97 }}
          transition={{ duration: 0.15 }}
          className="inline-flex items-center gap-3 px-7 py-4 rounded-full text-bgdark font-medium uppercase tracking-widest2 text-sm transition-shadow"
          style={{ backgroundColor: "#c9a84c" }}
        >
          Open the interactive tool
          <span aria-hidden>↑</span>
        </motion.button>
      </motion.div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Shared subcomponents
// ────────────────────────────────────────────────────────────────────────────

function CalloutCard({ term, definition }) {
  return (
    <div
      className="relative rounded-xl px-5 py-4 backdrop-blur-sm"
      style={{
        backgroundColor: "rgba(15,17,21,0.72)",
        border: "1px solid rgba(201,168,76,0.45)",
        boxShadow: "0 0 0 1px rgba(201,168,76,0.08), 0 8px 24px rgba(0,0,0,0.35)",
      }}
    >
      <p
        className="uppercase tracking-widest3 text-[10px] mb-2"
        style={{ color: "#c9a84c" }}
      >
        {term}
      </p>
      <p className="font-serif italic text-sm md:text-base leading-snug text-textp/90">
        {definition}
      </p>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// High-DPI canvas sizing — kept outside the component so it doesn't form a
// new closure on every render.
// ────────────────────────────────────────────────────────────────────────────

function sizeCanvasToFit(canvas, img) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.round(rect.width);
  const cssH = Math.round(rect.height);
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;
  // image arg is not used here, but kept in the signature so future code
  // could match the canvas aspect to the source frame if desired.
  void img;
}
