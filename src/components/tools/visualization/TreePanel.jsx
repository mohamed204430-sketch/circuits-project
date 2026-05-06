import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import AmbientCanvas from "./AmbientCanvas";
import ASTTree from "./ASTTree";
import GhostTreePreview from "./GhostTreePreview";
import { treeStats } from "./parser";

const EASE = [0.16, 1, 0.3, 1];

// One self-contained canvas: ambient backdrop, tree, floating ƒ(x)
// label (with selection-substring highlight), tree-shape badge, zoom
// controls, recenter button. Reusable in both single and compare modes.
//
// Parent owns: expression text, parsed tree, selection node, accent.
// Panel owns: build-state visual chrome, pan/zoom motion values via
// the ASTTree ref.
export default function TreePanel({
  expression,
  tree,
  source,
  generation,
  audioOn = false,
  selectedNode,
  onSelectNode,
  differingIds,
  onDownloadRef,
  accent,
  ghostPreview = false,
  emptyHeadline,
  emptyHelpText,
  showStats = true,
  showFxLabel = true,
}) {
  const treeRef = useRef(null);
  const [building, setBuilding] = useState(false);
  const [hasMoved, setHasMoved] = useState(false);

  const stats = tree ? treeStats(tree) : null;

  // Hand the parent a stable handle to our internal treeRef so it can call
  // .getSvgElement() / .recenter() / .zoomIn() etc. for shortcuts.
  useEffect(() => {
    onDownloadRef?.(treeRef);
  }, [onDownloadRef]);

  const handleRecenter = () => {
    treeRef.current?.recenter?.();
    setHasMoved(false);
  };

  return (
    <div
      className="relative bg-bgcard rounded-2xl overflow-hidden"
      style={{ minHeight: "min(70vh, 600px)" }}
    >
      <div className="hidden md:block" style={{ minHeight: 600 }} />
      <div className="block md:hidden" style={{ minHeight: 450 }} />

      <AmbientCanvas pulse={building}>
        {tree ? (
          <ASTTree
            key={generation}
            ref={treeRef}
            data={tree}
            audioOn={audioOn}
            selectedId={selectedNode?.id ?? null}
            differingIds={differingIds ?? null}
            onSelectNode={onSelectNode}
            onBuildStart={() => setBuilding(true)}
            onBuildEnd={() => setBuilding(false)}
          />
        ) : (
          <PanelEmptyState
            ghostPreview={ghostPreview}
            accent={accent}
            headline={emptyHeadline}
            help={emptyHelpText}
          />
        )}
      </AmbientCanvas>

      {/* Persistent ƒ(x) label — fades in once a tree is mounted */}
      <AnimatePresence>
        {tree && showFxLabel && (
          <motion.div
            key="fx-label"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 0.4, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, delay: 0.3, ease: EASE }}
            className="pointer-events-none absolute top-4 left-4 max-w-[80%]"
          >
            <FxLabel source={source} expression={expression} selectedNode={selectedNode} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hint pill — top-right of canvas */}
      {tree && (
        <div className="pointer-events-none absolute top-4 right-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-bgdark/75 border border-white/10 text-textp/55 uppercase tracking-widest3 text-[10px]">
          Drag to pan · Pinch or use +/− to zoom
        </div>
      )}

      {/* Tree shape badge — bottom-left, low opacity */}
      <AnimatePresence>
        {tree && showStats && stats && (
          <motion.div
            key="stats"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 0.55, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, delay: 0.4, ease: EASE }}
            className="pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-3 px-3 py-1.5 rounded-full bg-bgdark/75 border border-white/10 text-textp uppercase tracking-widest3 text-[10px]"
          >
            <span>Depth {stats.depth}</span>
            <span aria-hidden className="text-textp/30">·</span>
            <span>{stats.nodes} nodes</span>
            <span aria-hidden className="text-textp/30">·</span>
            <span>{stats.operators} ops</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Zoom + Recenter — bottom-right column */}
      {tree && (
        <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2">
          <AnimatePresence>
            {hasMoved && (
              <motion.button
                key="recenter"
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.2, ease: EASE }}
                onClick={handleRecenter}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-bgdark/85 backdrop-blur-sm border border-white/15 text-textp/85 uppercase tracking-widest2 text-[10px] hover:bg-bgdark transition-colors"
              >
                <CenterIcon />
                <span>Recenter</span>
              </motion.button>
            )}
          </AnimatePresence>

          <div className="inline-flex items-center bg-bgdark/85 backdrop-blur-sm border border-white/15 rounded-full overflow-hidden">
            <button
              type="button"
              onClick={() => treeRef.current?.zoomOut?.()}
              aria-label="Zoom out"
              className="w-9 h-9 flex items-center justify-center text-textp/85 hover:bg-white/5 transition-colors"
            >
              <MinusIcon />
            </button>
            <span aria-hidden className="w-px h-5 bg-white/10" />
            <button
              type="button"
              onClick={() => treeRef.current?.zoomIn?.()}
              aria-label="Zoom in"
              className="w-9 h-9 flex items-center justify-center text-textp/85 hover:bg-white/5 transition-colors"
            >
              <PlusIcon />
            </button>
          </div>
        </div>
      )}

      {/* Watcher — polls the tree's hasMoved flag so Recenter shows up */}
      <PanZoomWatcher treeRef={treeRef} setHasMoved={setHasMoved} tree={tree} />
    </div>
  );
}

function PanZoomWatcher({ treeRef, setHasMoved, tree }) {
  useEffect(() => {
    if (!tree) return;
    const id = setInterval(() => {
      const moved = treeRef.current?.hasMoved?.();
      if (moved) setHasMoved(true);
    }, 250);
    return () => clearInterval(id);
  }, [tree, treeRef, setHasMoved]);
  return null;
}

// ƒ(x) = … with the selected node's source substring underlined
function FxLabel({ source, expression, selectedNode }) {
  const display = source ?? expression ?? "";
  const sel = selectedNode && selectedNode.start != null ? selectedNode : null;

  const fragments = sel
    ? [
        { text: display.slice(0, sel.start), highlight: false },
        { text: display.slice(sel.start, sel.end), highlight: true },
        { text: display.slice(sel.end), highlight: false },
      ]
    : [{ text: display, highlight: false }];

  return (
    <div className="inline-flex items-baseline gap-2 px-3 py-2 rounded-md bg-bgdark/70 border border-white/10">
      <span
        aria-hidden
        className="font-serif italic text-base"
        style={{ color: "rgba(255,255,255,0.55)" }}
      >
        ƒ(x) =
      </span>
      <span className="font-mono text-xs md:text-sm text-textp tracking-tight">
        {fragments.map((f, i) =>
          f.highlight ? (
            <span
              key={i}
              style={{
                background: "rgba(201, 168, 76, 0.22)",
                borderBottom: "1px solid rgba(201, 168, 76, 0.7)",
                padding: "0 1px",
              }}
            >
              {f.text}
            </span>
          ) : (
            <span key={i}>{f.text}</span>
          ),
        )}
      </span>
    </div>
  );
}

function PanelEmptyState({ ghostPreview, accent, headline, help }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
      {ghostPreview && <GhostTreePreview />}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE, delay: 0.2 }}
        className="relative z-10 max-w-xl"
      >
        <p
          className="font-serif italic font-normal text-3xl md:text-5xl text-textp tracking-[-0.01em]"
          style={{ textShadow: "0 4px 32px rgba(0,0,0,0.6)" }}
        >
          {headline ?? "Type an expression — the tree will draw itself."}
        </p>
        {help && (
          <p className="mt-5 text-textp/65 text-sm md:text-base">
            {help.replaceAll(
              "{accent}",
              "",
            )}
            {/* The accent prop isn't used here directly any more — the help
                copy can include any inline emphasis the parent wants. We
                keep the param so external callers don't break. */}
          </p>
        )}
        {!help && (
          <p className="mt-5 text-textp/65 text-sm md:text-base">
            The shape of the tree <em>is</em> the precedence —{" "}
            <span style={{ color: accent }}>multiplication and division</span>{" "}
            sink to the leaves;{" "}
            <span style={{ color: accent }}>addition and subtraction</span>{" "}
            stay closer to the root.
          </p>
        )}
      </motion.div>
    </div>
  );
}

function CenterIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function MinusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M5 12h14" />
    </svg>
  );
}
