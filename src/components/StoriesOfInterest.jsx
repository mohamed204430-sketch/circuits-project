import { useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import styles from "./StoriesOfInterest.module.css";

const TITLE = "STORIES OF INTEREST";
const ease = [0.25, 0.1, 0.25, 1];

// Filter taxonomy mirrors the five interactive tools — each label maps 1:1
// to a card's `category`, with ALL as the default catch-all.
const FILTERS = ["ALL", "TIMING", "CMOS", "PARSING", "BOOLEAN", "GLITCH"];

// Layout variant per card. Five-card sequence: half · half · full · half · half.
// Each `id` matches a tool in tools.js so onCardClick(id) opens the right
// StoryPanel without any extra mapping.
const CARDS = [
  {
    id: "sta",
    tool: "TOOL 01",
    quote:
      "“In silicon design, time is not a guideline — it is law.” The critical path is enforced before a single gate is etched into the wafer.",
    tags: ["TIMING", "CRITICAL PATH"],
    category: "TIMING",
    size: "half",
    dims: "1200 × 900",
    image: "/images/vishnu-mohanan-pfR18JNEMv8-unsplash.jpg",
    alt: "Blue PCB circuit board macro",
  },
  {
    id: "cmos",
    tool: "TOOL 02",
    quote:
      "“Every logic gate is a silent contest between PMOS and NMOS.” The simulator makes the tug-of-war visible, nanosecond by nanosecond.",
    tags: ["TRANSISTORS", "CMOS"],
    category: "CMOS",
    size: "half",
    dims: "1200 × 900",
    image: "/images/laura-ockel-nIEHqGSymRU-unsplash.jpg",
    alt: "Rainbow silicon wafer",
  },
  {
    id: "netlist",
    tool: "TOOL 03",
    quote:
      "“Strip away the schematic and what remains is a graph.” Nodes, edges, and the hidden geometry of connectivity, waiting to be mapped and traversed.",
    tags: ["PARSING", "GRAPHS", "TOPOLOGY"],
    category: "PARSING",
    size: "full",
    dims: "2400 × 1000",
    image: "/images/nelson-wong-K-LiCErG938-unsplash.jpg",
    alt: "Geometric mirror reflections",
  },
  {
    id: "kmap",
    tool: "TOOL 04",
    quote:
      "“Every redundant gate costs power, area, and switching time.” The K-Map solver finds what can be eliminated before the design ever reaches silicon.",
    tags: ["BOOLEAN", "MINIMIZATION"],
    category: "BOOLEAN",
    size: "half",
    dims: "1200 × 900",
    image: "/images/laura-ockel-UzNVV_u6qkc-unsplash.jpg",
    alt: "Silicon wafer grid pattern",
  },
  {
    id: "glitch",
    tool: "TOOL 05",
    quote:
      "“A glitch is a ghost in the circuit — a transient pulse born from unequal delays.” Invisible to casual inspection, capable of corrupting an entire safety-critical system.",
    tags: ["GLITCH", "SIGNAL INTEGRITY"],
    category: "GLITCH",
    size: "half",
    dims: "1200 × 900",
    image: "/images/egor-komarov-sfPOy3hrqY4-unsplash.jpg",
    alt: "Modular synthesizer panel",
  },
];

export default function StoriesOfInterest({ onOpen }) {
  const [filter, setFilter] = useState("ALL");
  const visible =
    filter === "ALL" ? CARDS : CARDS.filter((c) => c.category === filter);

  // Scroll-driven rise: while the section enters the viewport (its top moves
  // from the bottom of the screen to ~30% down), translate it from +80px to 0.
  // Combined with the rounded top corners + top shadow this reads as a card
  // being lifted into place — same vocabulary as the featured stack above.
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "start 25%"],
  });
  const sectionY = useTransform(scrollYProgress, [0, 1], [80, 0]);

  return (
    <motion.section
      ref={sectionRef}
      id="stories-of-interest"
      className={styles.section}
      style={{ y: sectionY }}
    >
      <div className={styles.container}>
        <h2 className={styles.title}>{TITLE}</h2>

        {/* Filter pills */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.6, ease, delay: 0.4 }}
          className={styles.filters}
          role="tablist"
          aria-label="Story filters"
        >
          {FILTERS.map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f)}
                className={`${styles.filterBtn} ${
                  active ? styles.filterBtnActive : ""
                } ${f === "ALL" ? styles.filterBtnPill : styles.filterBtnLink}`}
              >
                {f}
              </button>
            );
          })}
        </motion.div>

        {/* Body — varied grid + sticky promo */}
        <div className={styles.body}>
          <div className={styles.grid}>
            <AnimatePresence mode="popLayout">
              {visible.map((card) => (
                <motion.button
                  key={card.id}
                  layout
                  onClick={() => onOpen?.(card.id)}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.45, ease }}
                  className={`${styles.card} ${
                    card.size === "full" ? styles.cardFull : styles.cardHalf
                  }`}
                  aria-label={`Read ${card.tool}`}
                >
                  <div className={styles.cardImg}>
                    {card.image ? (
                      <img
                        src={card.image}
                        alt={card.alt}
                        className={styles.cardImage}
                        loading="lazy"
                      />
                    ) : (
                      <div className="img-placeholder">
                        <span>{card.dims}</span>
                      </div>
                    )}
                  </div>

                  {/* Hover quote overlay — beige gradient at top */}
                  <div className={styles.cardOverlay}>
                    <p className={styles.cardQuote}>{card.quote}</p>
                  </div>

                  {/* Always-on bottom meta */}
                  <div className={styles.cardFooter}>
                    <span className={styles.cardTags}>
                      {card.tags.join(" · ")}
                    </span>
                    <span className={styles.cardTool}>{card.tool}</span>
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>

            {visible.length === 0 && (
              <p className={styles.empty}>
                No stories in this category yet.
              </p>
            )}
          </div>

          {/* Sticky promo — pure image, no link, no overlays */}
          <motion.aside
            className={styles.promo}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease, delay: 0.2 }}
          >
            <div className={styles.promoCard}>
              <img
                src="/images/stefan-gall-sF4RV2lDtW0-unsplash.jpg"
                alt="Developer workspace"
                className={styles.promoImage}
              />
            </div>
          </motion.aside>
        </div>
      </div>
    </motion.section>
  );
}
