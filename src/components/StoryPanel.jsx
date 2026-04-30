import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { X } from "lucide-react";
import { storiesContent } from "../data/storiesContent";

const ease = [0.25, 0.1, 0.25, 1];

export default function StoryPanel({ tool, onClose }) {
  // While open: lock scroll, mark body for navbar suppression CSS, pause Lenis.
  useEffect(() => {
    if (!tool) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    document.body.classList.add("panel-open");
    window.dispatchEvent(new CustomEvent("lenis-stop"));
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.body.classList.remove("panel-open");
      window.dispatchEvent(new CustomEvent("lenis-start"));
      window.removeEventListener("keydown", onKey);
    };
  }, [tool, onClose]);

  return (
    <AnimatePresence>
      {tool && <Panel tool={tool} onClose={onClose} />}
    </AnimatePresence>
  );
}

function Panel({ tool, onClose }) {
  const story = storiesContent[tool.id];
  if (!story) return null;

  return (
    <motion.div
      key={tool.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease }}
      // backdrop-blur covers the cards behind during the open transition.
      // z-[1000] guarantees it sits above the navbar (z-40) regardless of CSS.
      className="fixed inset-0 z-[1000] bg-black/55 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.article
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ duration: 0.6, ease, delay: 0.05 }}
        // Lenis: let this container scroll natively instead of being hijacked.
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-0 overflow-y-auto bg-bgdark text-textp"
      >
        {/* Top bar — sticky so close stays reachable on long articles */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 md:px-12 py-5 bg-bgdark/85 backdrop-blur-md border-b border-white/10">
          <span className="font-serif italic uppercase tracking-widest2 text-sm">
            Circuits — Stories of Interest
          </span>
          <button
            onClick={onClose}
            className="flex items-center gap-2 uppercase tracking-widest2 text-xs hover:text-mint transition-colors"
            aria-label="Close article"
          >
            <X size={16} strokeWidth={1.5} />
            <span>Close</span>
          </button>
        </div>

        {/* Hero — large image with title overlaid. Reuses the same editorial
            photo as the matching card in the homepage stories grid via
            tool.storyImage from tools.js. */}
        <header className="relative">
          <img
            src={tool.storyImage}
            alt={tool.storyAlt}
            className="block w-full object-cover"
            style={{ aspectRatio: "2 / 1", minHeight: 360 }}
          />

          {/* Gradient so title stays readable when a real image lands here */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/0 via-black/40 to-bgdark pointer-events-none" />

          <div className="absolute inset-x-0 bottom-0 px-6 md:px-12 pb-12 md:pb-16">
            <div className="max-w-5xl mx-auto">
              <p className="font-mono text-xs text-mint mb-3">{tool.number}</p>
              <div className="flex flex-wrap items-center gap-x-2 mb-6 text-[10px] uppercase tracking-widest3 text-mint">
                {tool.tags.map((t, i) => (
                  <span key={t}>
                    {i > 0 && <span className="mr-2 text-textp/40">·</span>}
                    {t}
                  </span>
                ))}
              </div>
              <h1
                className="font-serif italic font-normal text-4xl sm:text-5xl md:text-7xl leading-[0.95] tracking-[-0.01em]"
                style={{ color: tool.accent }}
              >
                {tool.title}
              </h1>
              <p className="mt-5 text-textp/70 text-xs uppercase tracking-widest2">
                Written by {story.author} · {story.date}
              </p>
            </div>
          </div>
        </header>

        {/* Pull quote */}
        <section className="px-6 md:px-12 py-16 md:py-24">
          <div className="max-w-4xl mx-auto">
            <p
              className="font-serif italic font-normal text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-[-0.01em]"
              style={{ color: tool.accent }}
            >
              &ldquo;{story.pullQuote}&rdquo;
            </p>
          </div>
        </section>

        {/* Body */}
        <section className="px-6 md:px-12 pb-24 md:pb-32">
          <div className="max-w-2xl mx-auto">
            {story.paragraphs.map((p, i) => (
              <p
                key={i}
                className={`text-textp/85 text-base md:text-lg leading-relaxed mb-6 ${
                  i === 0 ? "dropcap" : ""
                }`}
              >
                {p}
              </p>
            ))}
          </div>
        </section>

        {/* Footer rule + return-to-index link */}
        <section className="border-t border-white/10 px-6 md:px-12 py-12 md:py-16 text-center">
          <button
            onClick={onClose}
            className="inline-flex items-center gap-2 uppercase tracking-widest2 text-xs text-mint border-b border-mint/40 pb-1 hover:border-mint"
          >
            Return to the Index
            <span aria-hidden>↑</span>
          </button>
        </section>
      </motion.article>
    </motion.div>
  );
}
