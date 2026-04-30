import { motion } from "framer-motion";

const easeOut = [0.16, 1, 0.3, 1];
const HEADLINE = ["For", "Engineers", "&", "Innovators"];

export default function Hero() {
  // Cursor glow follows the pointer via CSS custom properties — no React
  // re-render per move, just a style mutation.
  const handleMove = (e) => {
    e.currentTarget.style.setProperty("--x", `${e.clientX}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY}px`);
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden flex flex-col items-center justify-center text-center"
      onMouseMove={handleMove}
    >
      {/* layer 0 — gradient backdrop (fallback while video loads) */}
      <div className="absolute inset-0 hero-bg-gradient" />

      {/* layer 1 — looping background video */}
      <video
        className="absolute inset-0 w-full h-full object-cover"
        src="/videos/hero.mp4"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden
      />

      {/* layer 2 — lighter gradient overlay so the video stays vibrant */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.35), rgba(0,0,0,0.45))",
        }}
      />

      {/* layer 2b — vignette darkens the edges */}
      <div className="absolute inset-0 hero-vignette pointer-events-none" />

      {/* layer 3 — cursor radial glow */}
      <div className="absolute inset-0 hero-cursor-glow pointer-events-none" />

      {/* layer 5 — headline only */}
      <div className="relative z-10 px-6 w-full max-w-6xl">
        <h1 className="hero-headline">
          <span className="block">
            {HEADLINE.slice(0, 2).map((word, i) => (
              <motion.span
                key={word + i}
                initial={{ opacity: 0, y: -60 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.7,
                  delay: 0.2 + i * 0.08,
                  ease: easeOut,
                }}
                className="inline-block mr-[0.25em] last:mr-0"
              >
                {word}
              </motion.span>
            ))}
          </span>
          <span className="block">
            {HEADLINE.slice(2).map((word, i) => (
              <motion.span
                key={word + i}
                initial={{ opacity: 0, y: -60 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.7,
                  delay: 0.2 + (i + 2) * 0.08,
                  ease: easeOut,
                }}
                className="inline-block mr-[0.25em] last:mr-0"
              >
                {word}
              </motion.span>
            ))}
          </span>
        </h1>
      </div>
    </div>
  );
}
