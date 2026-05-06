import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import FeaturedTool from "./components/FeaturedTool";
import DeepDive from "./components/DeepDive";
import Cosmos from "./components/Cosmos";
import ToolDetail from "./components/ToolDetail";
import StoryPanel from "./components/StoryPanel";
import Footer from "./components/Footer";
import { tools } from "./data/tools";
import "./App.css";

gsap.registerPlugin(ScrollTrigger);

// Lenis momentum-based smooth scroll using the exact joshuas.io config
// (essentially the Lenis defaults). Driven by gsap.ticker so a single RAF
// loop powers both Lenis and ScrollTrigger — required when ScrollTrigger
// drives the stack-section fade. `lenis.on("scroll", ScrollTrigger.update)`
// keeps the fade locked to Lenis's smoothed scroll, not the native scroll.
// The `lenisRef` guard prevents StrictMode's double-invoke in dev from
// recreating the instance. Listens for `lenis-stop`/`lenis-start` so modals
// can pause scroll. Intentionally does NOT respect prefers-reduced-motion —
// matches joshuas.io, which applies smooth scroll to all visitors.
function useSmoothScroll() {
  const lenisRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (lenisRef.current) return;

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      lerp: 0.1,
      smoothWheel: true,
      // Touch smoothing on phones/tablets — same momentum feel as the
      // desktop wheel scroll. syncTouchLerp is intentionally tighter than
      // the wheel `lerp` so finger flicks stop with less coast.
      syncTouch: true,
      syncTouchLerp: 0.075,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    });
    lenisRef.current = lenis;

    lenis.on("scroll", ScrollTrigger.update);
    const tickerCb = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tickerCb);
    gsap.ticker.lagSmoothing(0);

    const onStop = () => lenis.stop();
    const onStart = () => lenis.start();
    window.addEventListener("lenis-stop", onStop);
    window.addEventListener("lenis-start", onStart);

    return () => {
      gsap.ticker.remove(tickerCb);
      window.removeEventListener("lenis-stop", onStop);
      window.removeEventListener("lenis-start", onStart);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);
}

// joshuas.io-style hard handoff: each leaving sticky section dims to near-
// black by the time the next section is only ~halfway over it. Uses ONLY
// `filter: brightness()`, not `opacity`, so the section stays fully opaque
// throughout — no bleed-through of the page bg or earlier sections is
// mathematically possible. `power2.in` keeps the section visible at the
// start then drops it sharply near the handoff. The trigger range
// "top top" → "center top" finishes the fade while the incoming section is
// only halfway up, so the visible area is always the new section at full
// brightness or the old one dimmed-but-opaque underneath.
function useStackFadeOut() {
  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll(".stack-section"),
    );
    if (sections.length < 2) return;

    const triggers = sections.slice(0, -1).map((sec) =>
      ScrollTrigger.create({
        trigger: sec,
        start: "top top",
        end: "center top",
        scrub: true,
        animation: gsap.fromTo(
          sec,
          { filter: "brightness(1)" },
          { filter: "brightness(0.3)", ease: "power2.in" },
        ),
      }),
    );

    return () => {
      triggers.forEach((t) => t.kill());
    };
  }, []);
}

// joshuas.io card-lift effect. Each .stack-section is sticky at top:0 with
// height:100vh; as scrollY moves through each viewport-tall slot, the section
// being left behind scales 1 → 0.95 and rounds its bottom corners 0 → 24px.
function useStackScrollEffect() {
  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll(".stack-section"),
    );
    if (!sections.length) return;
    let rafId = null;

    const update = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      for (let i = 0; i < sections.length - 1; i++) {
        const p = Math.max(0, Math.min(1, (y - i * vh) / vh));
        const scale = 1 - p * 0.05;
        const r = (p * 24).toFixed(2);
        const sec = sections[i];
        sec.style.transform = `scale(${scale.toFixed(4)})`;
        sec.style.borderBottomLeftRadius = `${r}px`;
        sec.style.borderBottomRightRadius = `${r}px`;
        if (i === 0) {
          sec.style.borderTopLeftRadius = `${r}px`;
          sec.style.borderTopRightRadius = `${r}px`;
        }
      }
      rafId = null;
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(update);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);
}

function App() {
  // Open-state for the two distinct overlay modals. Only one is non-null
  // at a time; the dispatcher below enforces it.
  const [interactiveId, setInteractiveId] = useState(null);
  const [articleRecord, setArticleRecord] = useState(null);

  useSmoothScroll();
  useStackScrollEffect();
  useStackFadeOut();

  // Id-to-record map for the magazine's project tools. The visualization
  // card opens the interactive AST tool; the other four open the article-
  // style StoryPanel via the same dispatcher.
  const recordsById = useMemo(() => {
    const map = new Map();
    tools.forEach((t) =>
      map.set(t.id, {
        ...t,
        kind: t.routeKind === "interactive" ? "interactive" : "article",
      }),
    );
    return map;
  }, []);

  const jumpTo = useCallback((id) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // Unified open dispatcher — every "Read the Story" / "Read More" /
  // story-card / Next-feature button funnels through this one callback.
  // It looks up the id, decides which overlay to mount, and clears the
  // other so the two modals are mutually exclusive.
  const openItem = useCallback(
    (id) => {
      const rec = recordsById.get(id);
      if (!rec) return;
      if (rec.kind === "interactive") {
        setArticleRecord(null);
        setInteractiveId(id);
      } else {
        setInteractiveId(null);
        setArticleRecord(rec);
      }
    },
    [recordsById],
  );

  const closeInteractive = useCallback(() => setInteractiveId(null), []);
  const closeArticle = useCallback(() => setArticleRecord(null), []);

  return (
    <div className="bg-bgdark text-textp">
      <Navbar onJump={jumpTo} />

      <main>
        {/* sticky stack: hero + 5 featured tools */}
        <div className="stack-wrapper">
          <section
            id="hero"
            className="stack-section"
            data-stack-idx="0"
          >
            <Hero />
          </section>

          {tools.map((t, i) => (
            <section
              key={t.id}
              id={t.id}
              className="stack-section"
              data-stack-idx={i + 1}
            >
              <FeaturedTool tool={t} onOpen={openItem} />
            </section>
          ))}
        </div>

        {/* Editorial deep-dive — scroll-driven AST animation, sits between
            the 5-card stack above and the cosmos closer below. */}
        <div className="relative z-10">
          <DeepDive onOpenTool={() => openItem("visualization")} />
        </div>

        {/* Cinematic cosmos closer — full-bleed, 100-frame image sequence
            timed to scroll, then a normal-flow pull quote. Replaces the old
            "Where ASTs Hide in Your Daily Life" grid. */}
        <div className="relative z-10">
          <Cosmos />
        </div>

        <Footer />
      </main>

      <ToolDetail
        activeId={interactiveId}
        onClose={closeInteractive}
        onOpen={openItem}
      />
      <StoryPanel tool={articleRecord} onClose={closeArticle} />
    </div>
  );
}

export default App;
