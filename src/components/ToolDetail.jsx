import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { X } from "lucide-react";
import ToolIcon from "./ToolIcon";
import { tools } from "../data/tools";
import STAToolApp from "./tools/STAToolApp";
import CMOSToolApp from "./tools/CMOSToolApp";
import NetlistToolApp from "./tools/NetlistToolApp";
import KMapToolApp from "./tools/KMapToolApp";
import GlitchToolApp from "./tools/GlitchToolApp";

// Maps the data-driven `toolKey` field to the actual interactive component.
// Adding a new tool = add the file under components/tools/ and one entry here.
const TOOL_REGISTRY = {
  sta: STAToolApp,
  cmos: CMOSToolApp,
  netlist: NetlistToolApp,
  kmap: KMapToolApp,
  glitch: GlitchToolApp,
};

export default function ToolDetail({ activeId, onClose, onOpen }) {
  const tool = tools.find((t) => t.id === activeId);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    if (activeId) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId, onClose]);

  // Lock the host page scroll and pause the home-page Lenis instance so
  // wheel events inside the modal scroll the modal natively. The
  // `data-lenis-prevent` attribute on the inner article tells Lenis to
  // ignore wheel events that bubble from inside, even after restart.
  useEffect(() => {
    if (!activeId) return;
    document.body.style.overflow = "hidden";
    document.body.classList.add("panel-open");
    window.dispatchEvent(new CustomEvent("lenis-stop"));
    return () => {
      document.body.style.overflow = "";
      document.body.classList.remove("panel-open");
      window.dispatchEvent(new CustomEvent("lenis-start"));
    };
  }, [activeId]);

  return (
    <AnimatePresence>
      {tool && (
        <ToolDetailModal
          key={tool.id}
          tool={tool}
          onClose={onClose}
          onOpen={onOpen}
        />
      )}
    </AnimatePresence>
  );
}

function ToolDetailModal({ tool, onClose, onOpen }) {
  const scrollRef = useRef(null);
  const lenisRef = useRef(null);
  const ToolApp = TOOL_REGISTRY[tool.toolKey];

  // Mount a Lenis instance scoped to the modal's own scroll container so
  // wheel input inside the modal is smoothed with the same momentum as the
  // home page. The home-page Lenis is paused via `lenis-stop` while this
  // modal is open, so the two never fight.
  useEffect(() => {
    const wrapper = scrollRef.current;
    if (!wrapper) return;
    const content = wrapper.firstElementChild;
    if (!content) return;

    const lenis = new Lenis({
      wrapper,
      content,
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      lerp: 0.1,
      smoothWheel: true,
      syncTouch: true,
      syncTouchLerp: 0.075,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    });
    lenisRef.current = lenis;

    let rafId;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollToSteps = () => {
    lenisRef.current?.scrollTo("#steps", { duration: 1.5, offset: -24 });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[60]"
    >
      <div
        ref={scrollRef}
        data-lenis-prevent
        className="absolute inset-0 overflow-y-auto bg-bgdark text-textp"
      >
        {/* Single content wrapper — Lenis treats wrapper.firstElementChild
            as its scroll content, so all sections must live inside one node. */}
        <div>
        {/* Close bar */}
        <div className="sticky top-0 z-10 bg-bgdark/85 backdrop-blur-md border-b border-white/10 px-6 md:px-12 py-5 flex items-center justify-between">
          <span className="font-serif uppercase tracking-widest2 text-sm">
            Circuits — {tool.subtitle}
          </span>
          <button
            onClick={onClose}
            className="flex items-center gap-2 uppercase tracking-widest2 text-xs hover:text-mint transition-colors"
          >
            <X size={16} strokeWidth={1.5} />
            <span>Close</span>
          </button>
        </div>

        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className={`relative ${tool.bgClass}`}
        >
          {tool.image && (
            <div
              className="absolute inset-0 bg-no-repeat bg-cover bg-center opacity-50"
              style={{ backgroundImage: `url("${tool.image}")` }}
              aria-hidden
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-bgdark/40 via-bgdark/55 to-bgdark pointer-events-none" />
          <div className="relative max-w-5xl mx-auto px-6 md:px-12 py-24 md:py-32">
            <div className="flex items-center gap-4 text-muted uppercase tracking-widest3 text-xs mb-6">
              <span className="font-mono text-mint">{tool.number}</span>
              <span className="h-px w-8 bg-muted/60" />
              <span>{tool.label}</span>
            </div>
            <h1
              className="font-serif italic font-normal text-5xl md:text-7xl leading-[0.95] tracking-[-0.01em]"
              style={{ color: tool.accent }}
            >
              {tool.title}
            </h1>
            <p className="mt-6 max-w-2xl text-textp/85 text-base md:text-lg">
              {tool.blurb}
            </p>
            <div
              className="mt-8 flex flex-wrap gap-3"
              style={{ color: tool.accent }}
            >
              {tool.tags.map((t) => (
                <span key={t} className="pill">
                  {t}
                </span>
              ))}
            </div>
            <button
              onClick={scrollToSteps}
              className="mt-10 inline-flex items-center gap-3 uppercase tracking-widest2 text-sm border-b pb-1 transition-colors"
              style={{ borderColor: `${tool.accent}55`, color: tool.accent }}
            >
              Read the Story
              <span aria-hidden>↓</span>
            </button>
          </div>
        </motion.section>

        {/* Steps — How to use this tool */}
        <section
          id="steps"
          className="px-6 md:px-12 py-20 md:py-28 border-b border-white/10 scroll-mt-24"
        >
          <div className="max-w-5xl mx-auto">
            <div className="mb-12 flex items-end justify-between gap-8">
              <div>
                <p className="uppercase tracking-widest3 text-xs text-mint mb-4">
                  How to Use This Tool
                </p>
                <h2 className="font-serif italic font-normal text-3xl md:text-5xl tracking-[-0.01em]">
                  Three steps to first result.
                </h2>
              </div>
              <span style={{ color: tool.accent }} className="hidden md:block">
                <ToolIcon name={tool.iconKey} size={64} />
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {tool.steps.map((s) => (
                <div key={s.n} className="relative p-8 bg-bgcard rounded-xl">
                  <span
                    className="font-mono text-xs"
                    style={{ color: tool.accent }}
                  >
                    Step {s.n}
                  </span>
                  <h3 className="mt-3 font-serif italic font-normal text-2xl md:text-3xl text-textp tracking-[-0.01em]">
                    {s.h}
                  </h3>
                  <p className="mt-4 text-textp/75 text-sm leading-relaxed">
                    {s.p}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* The interactive tool */}
        <section className="px-6 md:px-12 py-20 md:py-28 border-b border-white/10">
          <div className="max-w-5xl mx-auto">
            <div className="mb-10">
              <p className="uppercase tracking-widest3 text-xs text-mint mb-4">
                The Interactive Tool
              </p>
              <h2 className="font-serif italic font-normal text-3xl md:text-5xl tracking-[-0.01em]">
                Try it now.
              </h2>
            </div>
            {ToolApp ? (
              <ToolApp accent={tool.accent} tool={tool} />
            ) : (
              <p className="text-textp/60 text-sm">
                No interactive component is registered for this tool.
              </p>
            )}
          </div>
        </section>

        {/* Tech stack */}
        <section className="px-6 md:px-12 py-20 md:py-24 border-b border-white/10">
          <div className="max-w-3xl mx-auto">
            <p className="uppercase tracking-widest3 text-xs text-mint mb-6">
              Tech Stack
            </p>
            <div className="flex flex-wrap gap-3 text-mint">
              {tool.stack.map((s) => (
                <span
                  key={s}
                  className="pill text-xs"
                  style={{ color: tool.accent }}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Next tool */}
        <NextTool activeId={tool.id} onOpen={onOpen} />
        </div>
      </div>
    </motion.div>
  );
}

function NextTool({ activeId, onOpen }) {
  const idx = tools.findIndex((t) => t.id === activeId);
  const next = tools[(idx + 1) % tools.length];

  return (
    <section className="px-6 md:px-12 py-20 md:py-28">
      <div className="max-w-5xl mx-auto">
        <button
          onClick={() => onOpen(next.id)}
          className={`group block w-full text-left rounded-xl overflow-hidden ${next.bgClass} relative`}
        >
          <div className="relative px-8 md:px-14 py-12 md:py-16 flex items-center justify-between gap-8">
            <div>
              <p className="uppercase tracking-widest3 text-xs text-textp/70 mb-3">
                Next Feature →
              </p>
              <h3
                className="font-serif italic font-normal text-3xl md:text-5xl leading-tight tracking-[-0.01em] group-hover:underline decoration-2 underline-offset-8"
                style={{ color: next.accent }}
              >
                {next.title}
              </h3>
              <p className="mt-3 text-textp/75 max-w-xl">{next.blurb}</p>
            </div>
            <div style={{ color: next.accent }} className="hidden md:block">
              <ToolIcon name={next.iconKey} size={120} />
            </div>
          </div>
        </button>
      </div>
    </section>
  );
}
