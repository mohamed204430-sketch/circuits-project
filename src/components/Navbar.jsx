import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, X } from "lucide-react";
import { tools } from "../data/tools";

export default function Navbar({ onJump }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const handleJump = (id) => {
    setOpen(false);
    requestAnimationFrame(() => onJump?.(id));
  };

  return (
    <>
      <header
        className="site-navbar fixed top-0 left-0 right-0 z-40 px-6 md:px-10 py-5 flex items-center justify-between bg-transparent"
      >
        <button
          onClick={() => handleJump("hero")}
          className="font-serif text-textp tracking-widest2 text-base md:text-lg uppercase"
        >
          Circuits
        </button>

        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 text-textp uppercase tracking-widest2 text-sm hover:text-mint transition-colors"
        >
          <Plus size={18} strokeWidth={1.5} />
          <span>Menu</span>
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-50 bg-bgdark text-textp"
          >
            <div className="absolute inset-0 circuit-bg" />
            <div className="relative h-full flex flex-col px-8 md:px-16 py-8">
              <div className="flex justify-between items-center mb-12 md:mb-20">
                <span className="font-serif uppercase tracking-widest2 text-base">
                  Circuits
                </span>
                <button
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 uppercase tracking-widest2 text-sm hover:text-mint transition-colors"
                >
                  <X size={18} strokeWidth={1.5} />
                  <span>Close</span>
                </button>
              </div>

              <nav className="flex-1 flex flex-col justify-center">
                <p className="text-muted uppercase tracking-widest3 text-xs mb-8">
                  Featured Tools
                </p>
                <ul className="space-y-4 md:space-y-6">
                  {tools.map((t, i) => (
                    <motion.li
                      key={t.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15 + i * 0.07, duration: 0.5 }}
                    >
                      <button
                        onClick={() => handleJump(t.id)}
                        className="group flex items-baseline gap-6 text-left w-full"
                      >
                        <span className="text-muted text-sm font-mono w-10">
                          {t.number}
                        </span>
                        <span className="font-serif italic font-normal text-3xl md:text-5xl lg:text-6xl text-textp tracking-[-0.01em] group-hover:text-mint transition-colors">
                          {t.title}
                        </span>
                      </button>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              <div className="flex flex-col md:flex-row md:justify-between gap-4 pt-8 border-t border-white/10 text-xs uppercase tracking-widest2 text-muted">
                <span>For Engineers &amp; Innovators</span>
                <span>Final Year Project · 2025</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
