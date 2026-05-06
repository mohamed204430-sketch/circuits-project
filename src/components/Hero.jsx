import { motion } from "framer-motion";

const easeOut = [0.16, 1, 0.3, 1];
const HEADLINE_LINE_1 = ["The", "Visual", "AST"];
const HEADLINE_LINE_2 = ["Generator"];
const SUBTITLE =
  "Turning the abstract syntax tree from theory into a visual artifact — a calculator that doesn’t just evaluate math, it draws it.";

export default function Hero() {
  // Cursor glow follows the pointer via CSS custom properties — no React
  // re-render per move, just a style mutation.
  const handleMove = (e) => {
    e.currentTarget.style.setProperty("--x", `${e.clientX}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY}px`);
  };

  const totalWords = HEADLINE_LINE_1.length + HEADLINE_LINE_2.length;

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

      {/* layer 2 — dark overlay so the moon glow doesn't wash out the
          headline. Strengthened slightly from the previous video to keep
          the hero text legible across the brightest blossom-moon frames. */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.40), rgba(0,0,0,0.48))",
        }}
      />

      {/* layer 2b — vignette darkens the edges */}
      <div className="absolute inset-0 hero-vignette pointer-events-none" />

      {/* layer 3 — cursor radial glow */}
      <div className="absolute inset-0 hero-cursor-glow pointer-events-none" />

      {/* layer 5 — headline + subtitle */}
      <div className="relative z-10 px-6 w-full max-w-6xl">
        <h1 className="hero-headline">
          <span className="block">
            {HEADLINE_LINE_1.map((word, i) => (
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
            {HEADLINE_LINE_2.map((word, i) => (
              <motion.span
                key={word + i}
                initial={{ opacity: 0, y: -60 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.7,
                  delay: 0.2 + (HEADLINE_LINE_1.length + i) * 0.08,
                  ease: easeOut,
                }}
                className="inline-block mr-[0.25em] last:mr-0"
              >
                {word}
              </motion.span>
            ))}
          </span>
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.8,
            delay: 0.2 + totalWords * 0.08 + 0.1,
            ease: easeOut,
          }}
          className="mt-8 md:mt-10 mx-auto max-w-3xl font-serif italic font-normal text-textp/85 text-lg md:text-2xl leading-snug tracking-[-0.005em]"
        >
          {SUBTITLE}
        </motion.p>
      </div>
    </div>
  );
}
