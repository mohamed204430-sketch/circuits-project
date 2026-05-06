import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import TreePanel from "./visualization/TreePanel";
import {
  astToHierarchy,
  parseExpression,
  ParseError,
} from "./visualization/parser";
import { astToDot } from "./visualization/dot";
import { setAudioMuted } from "./visualization/audioCues";
import { explainAst } from "./visualization/explainAst";
import { diffTrees } from "./visualization/compareDiff";

const EXAMPLES = [
  "2 + 3 * 4",
  "(1 + 2) * (3 - 4)",
  "a + b * c",
  "((2 + 3) * 4) / 5",
  "x * y + z / 2",
];

const COMPARE_PARENS = { a: "2 + 3 * 4", b: "(2 + 3) * 4" };
const FIRST_VISIT_KEY = "parsed:first-visit-tooltip-shown";
const TYPEWRITER_MS_PER_CHAR = 30;
const EASE = [0.16, 1, 0.3, 1];

// Parse → return { ok, ast, tree, error } record. Never throws.
function tryParse(source) {
  try {
    const ast = parseExpression(source);
    return { ok: true, ast, tree: astToHierarchy(ast) };
  } catch (err) {
    if (err instanceof ParseError) return { ok: false, error: err.message };
    return { ok: false, error: "Something went wrong while parsing." };
  }
}

// One panel's reactive bundle. Used twice in compare mode.
function makeBlankPanel() {
  return {
    expression: "",
    ast: null,
    tree: null,
    source: null,
    generation: 0,
    error: null,
    selected: null,
  };
}

export default function VisualizationToolApp({ accent = "#c9a84c" }) {
  const [panelA, setPanelA] = useState(makeBlankPanel());
  const [panelB, setPanelB] = useState(makeBlankPanel());
  const [compareMode, setCompareMode] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [copiedDot, setCopiedDot] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [firstVisitTip, setFirstVisitTip] = useState(false);

  // Refs so keyboard shortcuts can dispatch into the right panel and so
  // download-svg can grab the live <svg> element.
  const rootRef = useRef(null);
  const inputARef = useRef(null);
  const inputBRef = useRef(null);
  const treeARef = useRef(null);
  const treeBRef = useRef(null);
  const typewriterTimers = useRef([]);

  useEffect(() => setAudioMuted(!audioOn), [audioOn]);

  // First-visit guidance — show a tooltip after ~12 s of empty state if the
  // user hasn't dismissed it on a previous visit.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(FIRST_VISIT_KEY)) return;
    if (panelA.tree) return;
    const t = setTimeout(() => setFirstVisitTip(true), 12000);
    return () => clearTimeout(t);
  }, [panelA.tree]);

  const dismissFirstVisit = useCallback(() => {
    setFirstVisitTip(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(FIRST_VISIT_KEY, "1");
    }
  }, []);

  // ───────────────────── Generation primitives

  const generateInto = useCallback((setter, source) => {
    const result = tryParse(source);
    if (result.ok) {
      setter((p) => ({
        ...p,
        ast: result.ast,
        tree: result.tree,
        source: source.trim(),
        generation: p.generation + 1,
        error: null,
        selected: null,
      }));
    } else {
      setter((p) => ({
        ...p,
        ast: null,
        tree: null,
        source: null,
        error: result.error,
        selected: null,
      }));
    }
  }, []);

  const cancelTypewriters = () => {
    typewriterTimers.current.forEach((id) => clearInterval(id));
    typewriterTimers.current = [];
  };

  const handleSubmit = (e) => {
    e?.preventDefault?.();
    cancelTypewriters();
    if (compareMode) {
      generateInto(setPanelA, panelA.expression);
      generateInto(setPanelB, panelB.expression);
    } else {
      generateInto(setPanelA, panelA.expression);
    }
    dismissFirstVisit();
  };

  const handleReset = () => {
    cancelTypewriters();
    setPanelA(makeBlankPanel());
    setPanelB(makeBlankPanel());
  };

  // Typewriter writes a sample into a panel's input, then triggers a parse
  // when finished. Used for example chips — drives the satisfying "watch
  // the input fill in then watch the tree build" sequence.
  const typewriteInto = useCallback(
    (which, sample) => {
      cancelTypewriters();
      const setter = which === "a" ? setPanelA : setPanelB;
      setter((p) => ({ ...p, expression: "", error: null }));
      let i = 0;
      const id = setInterval(() => {
        i += 1;
        setter((p) => ({ ...p, expression: sample.slice(0, i) }));
        if (i >= sample.length) {
          clearInterval(id);
          typewriterTimers.current = typewriterTimers.current.filter(
            (x) => x !== id,
          );
          setTimeout(() => generateInto(setter, sample), 120);
        }
      }, TYPEWRITER_MS_PER_CHAR);
      typewriterTimers.current.push(id);
      (which === "a" ? inputARef : inputBRef).current?.focus();
    },
    [generateInto],
  );

  const handleChip = (sample) => {
    typewriteInto("a", sample);
    dismissFirstVisit();
  };

  const handleCompareParensChip = () => {
    typewriteInto("a", COMPARE_PARENS.a);
    typewriteInto("b", COMPARE_PARENS.b);
    dismissFirstVisit();
  };

  // ───────────────────── Copy DOT / Download SVG

  const handleCopyDot = useCallback(async () => {
    if (!panelA.tree) return;
    try {
      await navigator.clipboard.writeText(astToDot(panelA.tree));
      setCopiedDot(true);
      setTimeout(() => setCopiedDot(false), 1600);
    } catch {
      setPanelA((p) => ({ ...p, error: "Couldn't access the clipboard." }));
    }
  }, [panelA.tree]);

  const handleDownloadSvg = useCallback(() => {
    const svgEl = treeARef.current?.current?.getSvgElement?.();
    if (!svgEl) return;
    const clone = svgEl.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ast.svg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  // ───────────────────── Keyboard shortcuts (only active when our tool has focus)

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") {
        if (helpOpen) {
          setHelpOpen(false);
          return;
        }
        // Clear node selection on any panel.
        setPanelA((p) => (p.selected ? { ...p, selected: null } : p));
        setPanelB((p) => (p.selected ? { ...p, selected: null } : p));
        return;
      }

      const inOurTool = rootRef.current?.contains(document.activeElement);
      if (!inOurTool) return;

      const cmd = e.metaKey || e.ctrlKey;
      if (!cmd) return;

      if (e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
        return;
      }
      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        handleReset();
        return;
      }
      if (e.key.toLowerCase() === "d") {
        e.preventDefault();
        handleDownloadSvg();
        return;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // handleSubmit / handleReset / handleDownloadSvg are stable enough for
    // this effect — it only reads the latest values from refs / state on fire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [helpOpen, compareMode, panelA.expression, panelB.expression]);

  // ───────────────────── Compare-mode diff

  const diff = useMemo(() => {
    if (!compareMode || !panelA.tree || !panelB.tree) return null;
    return diffTrees(panelA.tree, panelB.tree);
  }, [compareMode, panelA.tree, panelB.tree]);

  // ───────────────────── Render

  const explanation = panelA.ast ? explainAst(panelA.ast, panelA.source) : null;
  const explanationB =
    compareMode && panelB.ast ? explainAst(panelB.ast, panelB.source) : null;

  return (
    <div ref={rootRef} className="flex flex-col gap-6 w-full">
      {/* ─────────────────── Top form */}
      <form onSubmit={handleSubmit} className="bg-bgcard rounded-2xl p-6 md:p-8 flex flex-col gap-5">
        <div className="flex items-center gap-4 flex-wrap">
          <p className="uppercase tracking-widest3 text-xs" style={{ color: accent }}>
            The Visualization
          </p>
          <span className="h-px w-10 bg-white/20" />
          <p className="uppercase tracking-widest3 text-xs text-textp/55">
            type an expression — watch the parser fold precedence into shape
          </p>
          <div className="ml-auto flex items-center gap-2">
            <CompareToggle on={compareMode} onChange={setCompareMode} accent={accent} />
            <HelpButton onClick={() => setHelpOpen((v) => !v)} active={helpOpen} />
          </div>
        </div>

        {/* Inputs — single or split */}
        <div className={compareMode ? "grid grid-cols-1 md:grid-cols-2 gap-4" : ""}>
          <ExpressionInput
            ref={inputARef}
            label={compareMode ? "Expression A" : null}
            value={panelA.expression}
            onChange={(value) =>
              setPanelA((p) => ({ ...p, expression: value, error: null }))
            }
            error={panelA.error}
            errorId="ast-error-a"
            accent={accent}
          />
          {compareMode && (
            <ExpressionInput
              ref={inputBRef}
              label="Expression B"
              value={panelB.expression}
              onChange={(value) =>
                setPanelB((p) => ({ ...p, expression: value, error: null }))
              }
              error={panelB.error}
              errorId="ast-error-b"
              accent={accent}
            />
          )}
        </div>

        {/* Action row */}
        <div className="flex flex-wrap items-center gap-3">
          <motion.button
            type="submit"
            whileHover={{ boxShadow: `0 0 0 1px ${accent}55, 0 0 22px ${accent}55` }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="inline-flex items-center gap-3 px-6 md:px-7 py-3 md:py-3.5 rounded-full text-bgdark font-medium uppercase tracking-widest2 text-xs md:text-sm transition-shadow"
            style={{ backgroundColor: accent }}
          >
            {compareMode ? "Generate Both" : "Generate Tree"}
            <span aria-hidden>→</span>
          </motion.button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-textp/80 uppercase tracking-widest2 text-xs hover:bg-white/5 transition-colors"
          >
            Reset
          </button>

          {!compareMode && (
            <>
              <button
                type="button"
                onClick={handleCopyDot}
                disabled={!panelA.tree}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-textp/80 uppercase tracking-widest2 text-xs hover:bg-white/5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
              >
                {copiedDot ? "Copied DOT" : "Copy DOT"}
              </button>

              <button
                type="button"
                onClick={handleDownloadSvg}
                disabled={!panelA.tree}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/15 text-textp/80 uppercase tracking-widest2 text-xs hover:bg-white/5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
              >
                Download SVG
              </button>
            </>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setAudioOn((v) => !v)}
              aria-pressed={audioOn}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-full border border-white/15 text-textp/65 uppercase tracking-widest2 text-[10px] hover:bg-white/5 transition-colors"
              title={audioOn ? "Mute audio cues" : "Enable audio cues"}
            >
              <SpeakerIcon on={audioOn} />
              <span>{audioOn ? "Sound on" : "Muted"}</span>
            </button>
          </div>
        </div>

        {/* Chips — single mode shows examples; compare mode shows the parens demo */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="uppercase tracking-widest3 text-[10px] text-textp/45 mr-2">
            Try
          </span>
          {compareMode ? (
            <motion.button
              type="button"
              onClick={handleCompareParensChip}
              whileHover={{ boxShadow: `0 0 0 1px ${accent}66, 0 0 14px ${accent}33` }}
              whileTap={{ scale: 0.97 }}
              className="font-mono text-xs md:text-sm px-3.5 py-2 rounded-full border border-white/12 bg-bgdark/40 text-textp/85 transition-colors"
            >
              Show me the parens example
            </motion.button>
          ) : (
            EXAMPLES.map((sample) => (
              <motion.button
                key={sample}
                type="button"
                onClick={() => handleChip(sample)}
                whileHover={{ boxShadow: `0 0 0 1px ${accent}66, 0 0 14px ${accent}33` }}
                whileTap={{ scale: 0.97 }}
                className="font-mono text-xs md:text-sm px-3.5 py-2 rounded-full border border-white/12 bg-bgdark/40 text-textp/85 transition-colors"
              >
                {sample}
              </motion.button>
            ))
          )}
        </div>

        {/* First-visit tooltip — anchored under the inputs */}
        <AnimatePresence>
          {firstVisitTip && !panelA.tree && (
            <motion.div
              key="first-visit"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="self-start inline-flex items-center gap-3 px-4 py-2.5 rounded-full border bg-bgdark/85"
              style={{ borderColor: `${accent}55` }}
            >
              <span aria-hidden style={{ color: accent }}>↳</span>
              <span className="text-textp/85 text-sm">
                Try{" "}
                <span className="font-mono" style={{ color: accent }}>
                  (2 + 3) * 4
                </span>{" "}
                — see what parens do.
              </span>
              <button
                type="button"
                onClick={dismissFirstVisit}
                aria-label="Dismiss tip"
                className="text-textp/55 hover:text-textp transition-colors"
              >
                ×
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {/* ─────────────────── Stage(s) */}
      {compareMode ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TreePanel
            expression={panelA.expression}
            tree={panelA.tree}
            source={panelA.source}
            generation={panelA.generation}
            audioOn={audioOn}
            selectedNode={panelA.selected}
            onSelectNode={(node) =>
              setPanelA((p) => ({
                ...p,
                selected:
                  node == null
                    ? null
                    : p.selected?.id === node.id
                    ? null
                    : node,
              }))
            }
            differingIds={diff?.a}
            accent={accent}
            ghostPreview={false}
            emptyHeadline="Expression A"
            emptyHelpText="Type or use a chip to load both expressions."
            onDownloadRef={(ref) => (treeARef.current = ref)}
          />
          <TreePanel
            expression={panelB.expression}
            tree={panelB.tree}
            source={panelB.source}
            generation={panelB.generation}
            audioOn={audioOn}
            selectedNode={panelB.selected}
            onSelectNode={(node) =>
              setPanelB((p) => ({
                ...p,
                selected:
                  node == null
                    ? null
                    : p.selected?.id === node.id
                    ? null
                    : node,
              }))
            }
            differingIds={diff?.b}
            accent={accent}
            ghostPreview={false}
            emptyHeadline="Expression B"
            emptyHelpText="Type or use a chip to load both expressions."
            onDownloadRef={(ref) => (treeBRef.current = ref)}
          />
        </div>
      ) : (
        <TreePanel
          expression={panelA.expression}
          tree={panelA.tree}
          source={panelA.source}
          generation={panelA.generation}
          audioOn={audioOn}
          selectedNode={panelA.selected}
          onSelectNode={(node) =>
            setPanelA((p) => ({
              ...p,
              selected:
                node == null
                  ? null
                  : p.selected?.id === node.id
                  ? null
                  : node,
            }))
          }
          accent={accent}
          ghostPreview
          onDownloadRef={(ref) => (treeARef.current = ref)}
        />
      )}

      {/* ─────────────────── Explanation card(s) */}
      <AnimatePresence>
        {(explanation || explanationB) && (
          <motion.div
            key="explanation"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.4 }}
            className={
              compareMode && explanationB
                ? "grid grid-cols-1 md:grid-cols-2 gap-4"
                : ""
            }
          >
            {explanation && (
              <ExplanationCard
                accent={accent}
                source={panelA.source}
                text={explanation}
                title={compareMode ? "Why tree A" : "Why this shape"}
              />
            )}
            {compareMode && explanationB && (
              <ExplanationCard
                accent={accent}
                source={panelB.source}
                text={explanationB}
                title="Why tree B"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Help popover */}
      <AnimatePresence>
        {helpOpen && (
          <HelpPopover onClose={() => setHelpOpen(false)} accent={accent} />
        )}
      </AnimatePresence>
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Subcomponents
// ───────────────────────────────────────────────────────────────────────────

const ExpressionInput = forwardRef(function ExpressionInput(
  { label, value, onChange, error, errorId, accent },
  ref,
) {
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <span
          className="uppercase tracking-widest3 text-[10px]"
          style={{ color: accent, opacity: 0.85 }}
        >
          {label}
        </span>
      )}
      <div className="flex items-center gap-3 bg-bgdark/50 border border-white/10 rounded-xl px-5 py-4 md:py-5 focus-within:border-white/30 transition-colors">
        <span
          aria-hidden
          className="font-serif italic text-2xl md:text-3xl select-none"
          style={{ color: accent, opacity: 0.85 }}
        >
          ƒ(x)
        </span>
        <span aria-hidden className="text-textp/30 text-2xl md:text-3xl select-none">
          ›
        </span>
        <input
          ref={ref}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          inputMode="text"
          placeholder="2 + 3 * 4"
          className="flex-1 bg-transparent outline-none font-mono text-textp text-xl md:text-3xl tracking-tight placeholder:text-textp/30"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          aria-label="Math expression to parse"
        />
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={errorId}
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="text-sm leading-relaxed"
            style={{ color: "#e88a7a" }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
});

function ExplanationCard({ accent, source, text, title }) {
  return (
    <div className="bg-bgcard rounded-2xl p-6 md:p-7 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span
          className="uppercase tracking-widest3 text-[10px]"
          style={{ color: accent }}
        >
          {title ?? "Why this shape"}
        </span>
        {source && (
          <span className="font-mono text-xs text-textp/55 truncate">
            {source}
          </span>
        )}
      </div>
      <p className="text-textp/85 text-sm md:text-base leading-relaxed">
        {text}
      </p>
    </div>
  );
}

function CompareToggle({ on, onChange, accent }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      aria-pressed={on}
      className="relative inline-flex items-center gap-2 px-3 py-2 rounded-full border text-textp/80 uppercase tracking-widest2 text-[10px] transition-colors"
      style={{
        borderColor: on ? `${accent}55` : "rgba(255,255,255,0.15)",
        boxShadow: on ? `0 0 0 1px ${accent}55, 0 0 14px ${accent}33` : "none",
      }}
      title={on ? "Exit compare mode" : "Compare two expressions side by side"}
    >
      <CompareIcon on={on} />
      <span>{on ? "Compare on" : "Compare"}</span>
    </button>
  );
}

function HelpButton({ onClick, active }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label="Show keyboard shortcuts"
      className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-white/15 text-textp/75 hover:bg-white/5 transition-colors"
      title="Keyboard shortcuts"
    >
      <span className="font-serif italic text-base leading-none">?</span>
    </button>
  );
}

function HelpPopover({ onClose, accent }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE }}
      className="fixed inset-0 z-[1100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 12, opacity: 0 }}
        transition={{ duration: 0.25, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
        className="bg-bgcard border border-white/10 rounded-2xl p-7 max-w-md w-full"
      >
        <div className="flex items-center justify-between mb-5">
          <span
            className="uppercase tracking-widest3 text-xs"
            style={{ color: accent }}
          >
            Keyboard shortcuts
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="text-textp/60 hover:text-textp transition-colors"
          >
            ×
          </button>
        </div>
        <ul className="grid grid-cols-1 gap-3 text-sm">
          {[
            ["Cmd / Ctrl + Enter", "Regenerate the current expression"],
            ["Cmd / Ctrl + R", "Reset everything"],
            ["Cmd / Ctrl + D", "Download the tree as SVG"],
            ["Esc", "Deselect the active node / close this dialog"],
          ].map(([keys, desc]) => (
            <li
              key={keys}
              className="flex items-baseline justify-between gap-4 border-b border-white/5 pb-3"
            >
              <span className="font-mono text-xs text-textp/85">{keys}</span>
              <span className="text-textp/65 text-right text-xs">{desc}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-textp/55 text-xs leading-relaxed">
          Shortcuts only fire when something inside the tool has focus — so
          your browser&apos;s Cmd+R refresh still works once you click outside.
        </p>
      </motion.div>
    </motion.div>
  );
}

function SpeakerIcon({ on }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5L6 9H3v6h3l5 4V5Z" />
      {on ? (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      ) : (
        <path d="M16 9l5 6M21 9l-5 6" />
      )}
    </svg>
  );
}

function CompareIcon({ on }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ opacity: on ? 1 : 0.85 }}
    >
      <rect x="3" y="4" width="8" height="16" rx="1.5" />
      <rect x="13" y="4" width="8" height="16" rx="1.5" />
    </svg>
  );
}

