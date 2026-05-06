import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

// Decorative atmosphere layer for the AST canvas.
// Composed of three independent strata so each can be tuned separately:
//   1. Radial spotlight gradient (CSS, brightest at the centre top)
//   2. Dot-grid texture (CSS background-image, ~6% opacity)
//   3. Twelve drifting particles (motion.span, GPU-cheap transforms)
// Reduced-motion: the particles freeze, gradient + grid stay.

const PARTICLE_COUNT = 12;

// Deterministic pseudo-random so the particles render in the same spots
// across re-renders — no jitter when React reconciles.
function seedRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export default function AmbientCanvas({ pulse = false, children }) {
  const reduce = useReducedMotion();

  const particles = useMemo(() => {
    const rand = seedRandom(2026);
    return Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      id: i,
      // Percentage positions so the layout works at any container width.
      left: `${rand() * 100}%`,
      top: `${rand() * 100}%`,
      size: 1 + rand() * 1.6,
      // Big slow drifts: -28..28px over 22-38s. Each particle gets a
      // unique phase so they never march in formation.
      driftX: (rand() * 56 - 28).toFixed(1),
      driftY: (rand() * 56 - 28).toFixed(1),
      duration: 22 + rand() * 16,
      delay: rand() * -20,
      opacity: 0.08 + rand() * 0.12,
    }));
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden rounded-2xl">
      {/* Layer 1 — radial spotlight, brightens momentarily during build pulse */}
      <motion.div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        initial={false}
        animate={{ opacity: pulse ? 1 : 0.7 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        style={{
          background:
            "radial-gradient(ellipse 70% 65% at 50% 35%, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.025) 35%, transparent 70%)",
        }}
      />

      {/* Layer 2 — dot grid texture */}
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.22) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          backgroundPosition: "0 0",
          opacity: 0.1,
        }}
      />

      {/* Layer 3 — drifting ambient particles (frozen if reduced-motion) */}
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
      >
        {particles.map((p) => (
          <motion.span
            key={p.id}
            className="absolute rounded-full bg-white"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              opacity: p.opacity,
              willChange: reduce ? undefined : "transform",
            }}
            initial={false}
            animate={
              reduce
                ? { x: 0, y: 0 }
                : {
                    x: [0, Number(p.driftX), 0],
                    y: [0, Number(p.driftY), 0],
                  }
            }
            transition={
              reduce
                ? undefined
                : {
                    duration: p.duration,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: p.delay,
                  }
            }
          />
        ))}
      </div>

      {/* Tree mounts above all atmosphere */}
      <div className="relative w-full h-full">{children}</div>
    </div>
  );
}
