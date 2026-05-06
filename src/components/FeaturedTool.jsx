import { motion } from "framer-motion";
import ToolIcon from "./ToolIcon";

// Entrance choreography per the joshuas.io spec:
//   - Title: slides up 30px + fades, 300ms after the section arrives
//   - Tags / pills: 100ms stagger
//   - Subtitle: 200ms after the title
const easeOut = [0.16, 1, 0.3, 1];

const cardVariants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.3,
      staggerChildren: 0.1,
    },
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: easeOut },
  },
};

const subtitleVariant = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: easeOut, delay: 0.2 },
  },
};

const tagsVariant = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.1, delayChildren: 0.4 },
  },
};

const tagItem = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: easeOut },
  },
};

export default function FeaturedTool({ tool, onOpen }) {
  return (
    <div className={`relative w-full h-full overflow-hidden ${tool.bgClass}`}>
      {/* Background photograph (cover, centered). Falls back to the
          per-tool gradient class above if the image fails to load. */}
      {tool.image && (
        <div
          className="absolute inset-0 bg-no-repeat bg-cover bg-center"
          style={{ backgroundImage: `url("${tool.image}")` }}
          aria-hidden
        />
      )}

      {/* Dark overlay for readability. The default lives in .tool-overlay
          (index.css). Cards with a `tool.overlay` field override it inline
          — used by Card 04 and 05 where the photographs are lighter and
          need a stronger / 3-stop gradient to keep text readable. */}
      <div
        className="tool-overlay"
        style={tool.overlay ? { background: tool.overlay } : undefined}
      />

      {/* Centered framed inner card */}
      <div className="relative z-[2] h-full flex items-center justify-center">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.4 }}
          variants={cardVariants}
          className="relative mx-6 md:mx-16 lg:mx-24 w-full max-w-6xl rounded-2xl px-8 md:px-14 py-14 md:py-20"
        >
          <div className="relative flex flex-col items-start gap-6">
            <motion.div
              variants={fadeUp}
              className="text-mint"
              style={{ color: tool.accent }}
            >
              <ToolIcon name={tool.iconKey} size={56} />
            </motion.div>

            <motion.div
              variants={fadeUp}
              className="flex items-center gap-4 text-textp/70 uppercase tracking-widest3 text-xs"
            >
              <span className="font-mono text-mint">{tool.number}</span>
              <span className="h-px w-8 bg-textp/40" />
              <span>{tool.label}</span>
            </motion.div>

            <motion.h2
              variants={fadeUp}
              className="font-serif italic font-normal text-5xl sm:text-6xl md:text-7xl lg:text-8xl leading-[0.95] tracking-[-0.01em]"
              style={{ color: tool.accent }}
            >
              {tool.headline.map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </motion.h2>

            <motion.p
              variants={subtitleVariant}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.4 }}
              className="text-textp/85 max-w-xl text-base md:text-lg leading-relaxed"
            >
              {tool.blurb}
            </motion.p>

            <motion.div
              variants={tagsVariant}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.4 }}
              className="flex flex-wrap gap-3 mt-2 text-mint"
              style={{ color: tool.accent }}
            >
              {tool.tags.map((t) => (
                <motion.span key={t} variants={tagItem} className="pill">
                  {t}
                </motion.span>
              ))}
            </motion.div>

            <motion.button
              variants={fadeUp}
              onClick={() => onOpen(tool.id)}
              className="mt-6 flex items-center gap-3 text-textp uppercase tracking-widest2 text-sm border-b border-textp/30 pb-1 hover:border-mint hover:text-mint transition-colors"
            >
              Read the Story
              <span aria-hidden>→</span>
            </motion.button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
