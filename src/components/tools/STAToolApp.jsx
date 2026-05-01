import { useCallback, useEffect, useMemo, useState } from "react";
// ============================================================
// #IMPORTS — STA tool's own pieces
//   runSTA         → the brain (timing analysis algorithm)
//   CircuitCanvas  → the drawing surface (gates + wires)
//   GateToolbox    → the side panel for adding gates / exporting
//   ResultsPanel   → the side panel that shows the timing report
// ============================================================
import { runSTA } from "./sta/engine";
import CircuitCanvas from "./sta/CircuitCanvas";
import GateToolbox from "./sta/GateToolbox";
import ResultsPanel from "./sta/ResultsPanel";

// ============================================================
// #SECTION 1 — SCREEN-SIZE HELPER
// Tells us if the screen is big enough for the full canvas UI;
// otherwise we render the read-only mobile fallback below.
// ============================================================ The interactive STA / CMOS surfaces both rely on drag-and-drop of
// 60-80px transistor nodes plus side panels — they're unusable below this
// threshold, where we show a static report instead.
function useIsLargeScreen(min = 900) {
  const get = () =>
    typeof window !== "undefined" ? window.innerWidth >= min : true;
  const [ok, setOk] = useState(get);
  useEffect(() => {
    const onResize = () => setOk(window.innerWidth >= min);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [min]);
  return ok;
}

// ============================================================
// #SECTION 2 — DEFAULT INPUT (the example circuit shown on first load)
// 10 gates: 3 inputs → 2 layers of logic → 1 output.
// Each gate has a position (x,y) and a propagation delay (ns).
// ============================================================
const SAMPLE_GATES = [
  { id: "A",  type: "INPUT",  label: "A",  delay: 0, x: 60,  y: 80 },
  { id: "B",  type: "INPUT",  label: "B",  delay: 0, x: 60,  y: 200 },
  { id: "C",  type: "INPUT",  label: "C",  delay: 0, x: 60,  y: 320 },
  { id: "G1", type: "AND",    label: "G1", delay: 2, x: 220, y: 80 },
  { id: "G2", type: "OR",     label: "G2", delay: 3, x: 220, y: 220 },
  { id: "G3", type: "NOT",    label: "G3", delay: 1, x: 220, y: 330 },
  { id: "G4", type: "XOR",    label: "G4", delay: 4, x: 400, y: 140 },
  { id: "G5", type: "NAND",   label: "G5", delay: 2, x: 400, y: 280 },
  { id: "G6", type: "AND",    label: "G6", delay: 3, x: 580, y: 200 },
  { id: "Z",  type: "OUTPUT", label: "Z",  delay: 0, x: 740, y: 200 },
];

// #SECTION 2B — the wires for the example circuit (which gate feeds which)
const SAMPLE_CONNECTIONS = [
  ["A", "G1"], ["A", "G2"],
  ["B", "G1"], ["B", "G5"],
  ["C", "G2"], ["C", "G3"],
  ["G1", "G4"], ["G2", "G4"], ["G2", "G5"], ["G3", "G5"],
  ["G4", "G6"], ["G5", "G6"],
  ["G6", "Z"],
].map(([f, t], i) => ({ id: `c${i}`, fromGateId: f, toGateId: t }));

// ============================================================
// #SECTION 3 — HELPERS
// Default delay per gate type, ID generator, file-download helper.
// ============================================================
const DEFAULT_DELAY = {
  INPUT: 0,
  OUTPUT: 0,
  NOT: 1,
  XOR: 4,
};

function defaultDelayFor(type) {
  return DEFAULT_DELAY[type] ?? 2;
}

function makeId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

// #HELPER — builds a temporary <a> tag and clicks it to download a file
function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================
// #SECTION 4 — THE MAIN COMPONENT
// All the user-facing logic of the STA tool lives here.
// ============================================================
export default function STAToolApp({ accent = "#a8d5a2" }) {
  // ============================================================
  // #SECTION 4A — STATE (what the user is currently doing)
  // ============================================================
  const [gates, setGates] = useState(SAMPLE_GATES);                 // all gates on the canvas
  const [connections, setConnections] = useState(SAMPLE_CONNECTIONS); // all wires
  const [selectedId, setSelectedId] = useState(null);               // which gate is highlighted
  const [connectFromId, setConnectFromId] = useState(null);         // first endpoint when wiring
  const isLargeScreen = useIsLargeScreen();

  // ============================================================
  // #SECTION 4B — RUN THE TIMING ANALYSIS
  // Re-runs automatically every time gates/connections change.
  // The brain (runSTA) lives in ./sta/engine.js
  // ============================================================
  const result = useMemo(() => runSTA(gates, connections), [gates, connections]);

  // ============================================================
  // #SECTION 4C — USER ACTIONS (event handlers)
  // Each function here is one thing the user can do on the canvas.
  // ============================================================

  // #ACTION — add a fresh gate from the toolbox
  const addGate = useCallback(
    (type) => {
      const prefix = type === "INPUT" ? "I" : type === "OUTPUT" ? "O" : "G";
      let n = gates.filter((g) => g.type === type).length + 1;
      while (gates.some((g) => g.label === `${prefix}${n}`)) n++;
      const newGate = {
        id: makeId("n"),
        type,
        label: `${prefix}${n}`,
        delay: defaultDelayFor(type),
        x: 120 + Math.random() * 200,
        y: 120 + Math.random() * 300,
      };
      setGates((gs) => [...gs, newGate]);
      setSelectedId(newGate.id);
    },
    [gates],
  );

  // #ACTION — drag a gate to a new (x,y) position on the canvas
  const moveGate = useCallback((id, x, y) => {
    setGates((gs) =>
      gs.map((g) =>
        g.id === id
          ? {
              ...g,
              x: Math.max(0, Math.min(800, x)),
              y: Math.max(0, Math.min(610, y)),
            }
          : g,
      ),
    );
  }, []);

  // #ACTION — edit a gate's propagation delay (in ns)
  const changeDelay = useCallback((id, delay) => {
    setGates((gs) =>
      gs.map((g) => (g.id === id ? { ...g, delay: Math.max(0, delay) } : g)),
    );
  }, []);

  // #ACTION — delete a gate (and any wire that touched it)
  const deleteGate = useCallback((id) => {
    setGates((gs) => gs.filter((g) => g.id !== id));
    setConnections((cs) =>
      cs.filter((c) => c.fromGateId !== id && c.toGateId !== id),
    );
    setSelectedId(null);
  }, []);

  // #ACTION — first click of a wire: remember the source gate
  const startConnect = useCallback((id) => {
    setConnectFromId(id);
  }, []);

  // #ACTION — second click of a wire: try to draw it.
  //           A speculative re-run rejects edges that would create cycles.
  const finishConnect = useCallback(
    (toId) => {
      if (!connectFromId) return;
      if (connectFromId === toId) {
        setConnectFromId(null);
        return;
      }
      const exists = connections.some(
        (c) => c.fromGateId === connectFromId && c.toGateId === toId,
      );
      if (!exists) {
        const newConn = {
          id: makeId("c"),
          fromGateId: connectFromId,
          toGateId: toId,
        };
        // Speculative cycle check: run STA on the proposed graph; if the
        // engine couldn't visit every node it means the new edge created
        // a cycle, so we silently roll back.
        const trial = runSTA(gates, [...connections, newConn]);
        if (Object.keys(trial.arrivalTimes).length === gates.length) {
          setConnections((cs) => [...cs, newConn]);
        }
      }
      setConnectFromId(null);
    },
    [connectFromId, connections, gates],
  );

  // #ACTION — abort a pending wire (e.g. user clicked elsewhere)
  const cancelConnect = useCallback(() => setConnectFromId(null), []);

  // #ACTION — reload the built-in example circuit
  const resetSample = useCallback(() => {
    setGates(SAMPLE_GATES);
    setConnections(SAMPLE_CONNECTIONS);
    setSelectedId(null);
    setConnectFromId(null);
  }, []);

  // #ACTION — wipe the canvas to start from scratch
  const clearCanvas = useCallback(() => {
    setGates([]);
    setConnections([]);
    setSelectedId(null);
    setConnectFromId(null);
  }, []);

  // ============================================================
  // #SECTION 4D — OUTPUT (download the design + analysis)
  // ============================================================

  // #OUTPUT — save the whole circuit + analysis result as a .json file
  const exportJSON = useCallback(() => {
    const payload = {
      meta: {
        tool: "STA Tool",
        exported_at: new Date().toISOString(),
      },
      gates,
      connections,
      analysis: result,
    };
    download(
      `circuit-${Date.now()}.json`,
      JSON.stringify(payload, null, 2),
      "application/json",
    );
  }, [gates, connections, result]);

  // #OUTPUT — save a formatted human-readable timing report as a .txt file
  const exportTXT = useCallback(() => {
    const gateById = new Map(gates.map((g) => [g.id, g]));
    const lines = [];
    lines.push("STATIC TIMING ANALYSIS REPORT");
    lines.push("=".repeat(60));
    lines.push(`Generated: ${new Date().toISOString()}`);
    lines.push(`Gates:        ${gates.length}`);
    lines.push(`Connections:  ${connections.length}`);
    lines.push(`Total delay:  ${result.totalDelay.toFixed(3)} ns`);
    lines.push("");
    lines.push("CRITICAL PATH");
    lines.push("-".repeat(60));
    lines.push(
      result.criticalPath
        .map((id) => {
          const g = gateById.get(id);
          return g ? `${g.label}(${g.type}, δ=${g.delay}ns)` : id;
        })
        .join("  →  "),
    );
    lines.push("");
    lines.push("PER-GATE TIMING");
    lines.push("-".repeat(60));
    lines.push(
      "label".padEnd(8) +
        "type".padEnd(10) +
        "delay".padStart(8) +
        "arrival".padStart(12) +
        "slack".padStart(10),
    );
    const sorted = [...gates].sort(
      (a, b) =>
        (result.arrivalTimes[b.id] ?? 0) - (result.arrivalTimes[a.id] ?? 0),
    );
    for (const g of sorted) {
      const a = result.arrivalTimes[g.id] ?? 0;
      const s = result.slack[g.id] ?? 0;
      lines.push(
        g.label.padEnd(8) +
          g.type.padEnd(10) +
          `${g.delay.toFixed(2)}ns`.padStart(8) +
          `${a.toFixed(2)}ns`.padStart(12) +
          `${s.toFixed(2)}ns`.padStart(10),
      );
    }
    download(
      `sta-report-${Date.now()}.txt`,
      lines.join("\n"),
      "text/plain",
    );
  }, [gates, connections, result]);

  // #SECTION 4E — small screens: show the read-only fallback instead
  if (!isLargeScreen) {
    return (
      <MobileSTAFallback
        result={result}
        gates={gates}
        accent={accent}
      />
    );
  }

  // ============================================================
  // #SECTION 4F — RENDERING (THE UI)
  // 3 columns: [INPUT toolbox] [DRAWING canvas] [OUTPUT results]
  // ============================================================
  return (
    <div className="space-y-3">
      <div className="flex flex-col lg:flex-row w-full border border-white/10 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] overflow-hidden rounded-md">
        {/* #INPUT — toolbox: add gates / reset / clear / export */}
        <GateToolbox
          onAdd={addGate}
          onReset={resetSample}
          onClear={clearCanvas}
          onExportJSON={exportJSON}
          onExportTXT={exportTXT}
          accent={accent}
        />
        {/* #DRAWING — the canvas where gates and wires are drawn */}
        <div className="flex-1 min-w-0" style={{ height: 680 }}>
          <CircuitCanvas
            gates={gates}
            connections={connections}
            result={result}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onMoveGate={moveGate}
            onChangeDelay={changeDelay}
            onDeleteGate={deleteGate}
            connectFromId={connectFromId}
            onStartConnect={startConnect}
            onFinishConnect={finishConnect}
            onCancelConnect={cancelConnect}
            accent={accent}
          />
        </div>
        {/* #OUTPUT — results panel: critical path, total delay, slack */}
        <ResultsPanel gates={gates} result={result} accent={accent} />
      </div>
      <p className="text-[12px] text-textp/55 tracking-wide text-center">
        drag gates to reposition · click a gate to inspect or edit delay ·
        use{" "}
        <span style={{ color: "#c9a84c" }}>connect →</span> to wire gates
        together
      </p>
    </div>
  );
}

// ============================================================
// #SECTION 5 — MOBILE FALLBACK (read-only view for small screens)
// Same brain (runSTA) — only the editing UI is hidden.
// Shows: total delay, critical path, slowest gates.
// ============================================================
function MobileSTAFallback({ result, gates, accent }) {
  const gateById = new Map(gates.map((g) => [g.id, g]));
  const sortedTop = [...gates]
    .filter((g) => g.type !== "INPUT")
    .sort(
      (a, b) =>
        (result.arrivalTimes[b.id] ?? 0) - (result.arrivalTimes[a.id] ?? 0),
    )
    .slice(0, 6);
  return (
    <div className="space-y-4">
      <div className="bg-bgcard border border-white/10 rounded-md p-5">
        <p className="uppercase tracking-widest3 text-[10px] text-mint mb-2">
          desktop tool
        </p>
        <h3 className="font-serif italic text-xl text-textp leading-snug mb-2">
          The interactive STA canvas is best on a larger screen.
        </h3>
        <p className="text-textp/70 text-sm leading-relaxed">
          Drag-and-drop wiring of bezier connections needs at least a tablet
          to feel right. Open this page on a screen ≥ 900&nbsp;px wide for
          the full builder. In the meantime, here's the analysis of the
          built-in sample circuit.
        </p>
      </div>
      <div className="bg-bgcard border border-white/10 rounded-md p-5">
        <p className="uppercase tracking-widest3 text-[10px] text-textp/55 mb-1">
          total delay
        </p>
        <div className="flex items-baseline gap-1 mb-4">
          <span
            className="font-mono text-3xl font-light"
            style={{ color: accent }}
          >
            {result.totalDelay.toFixed(2)}
          </span>
          <span className="font-mono text-textp/55 text-sm">ns</span>
        </div>
        <p className="uppercase tracking-widest3 text-[10px] text-textp/55 mb-2">
          critical path
        </p>
        <div className="flex flex-wrap items-center gap-x-1 gap-y-2 mb-4">
          {result.criticalPath.map((id, i) => {
            const g = gateById.get(id);
            if (!g) return null;
            return (
              <span key={id} className="flex items-center gap-1">
                <span
                  className="font-mono text-[12px] bg-bgdark border border-white/10 px-2 py-0.5 rounded"
                  style={{ color: accent }}
                >
                  {g.label}
                </span>
                {i < result.criticalPath.length - 1 && (
                  <span className="text-[11px]" style={{ color: accent }}>
                    →
                  </span>
                )}
              </span>
            );
          })}
        </div>
        <p className="uppercase tracking-widest3 text-[10px] text-textp/55 mb-2">
          slowest gates
        </p>
        <div className="space-y-1">
          {sortedTop.map((g) => (
            <div
              key={g.id}
              className="flex justify-between text-[12px] py-1 border-b border-white/5"
            >
              <span className="font-mono text-textp/85">
                {g.label}{" "}
                <span className="text-textp/40 ml-1">{g.type}</span>
              </span>
              <span
                className="font-mono"
                style={{ color: accent }}
              >
                {(result.arrivalTimes[g.id] ?? 0).toFixed(2)} ns
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
