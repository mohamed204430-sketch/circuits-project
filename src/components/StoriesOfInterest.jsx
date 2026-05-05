import { useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import styles from "./StoriesOfInterest.module.css";
import { stories } from "../data/stories";

const TITLE = "WHERE ASTS HIDE IN YOUR DAILY LIFE";
const ease = [0.25, 0.1, 0.25, 1];

// One filter per `category` value on the five stories, with ALL as the
// default catch-all. Mirrors the data file — change a story's category
// in stories.js and add the matching label here.
const FILTERS = ["ALL", "EDITORS", "FORMATTERS", "AI", "TRANSPILERS", "DATABASES"];

// The grid is data-driven: stories.js owns the layout variant per card
// (half · half · full · half · half by default), the image, the tags, and
// the category. Click a card → onOpen(story.id) → App resolves the id
// against `stories` and opens the StoryPanel modal.
const CARDS = stories;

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
