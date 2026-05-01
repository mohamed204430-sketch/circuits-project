import { useCallback, useEffect, useMemo, useState } from "react";
// ============================================================
// #IMPORTS — the CMOS tool's own pieces
//   simulate, buildTruthTable → the brain (transistor-level simulator)
//   identifyGate              → guesses the gate name (NAND, NOR, …) from the truth table
//   SAMPLES                   → ready-made circuits (NAND, NOR, INV, …)
//   CMOSCanvas                → the drawing surface (transistors + wires)
//   CMOSToolbox               → the side panel (add components, load sample, export)
//   CMOSResults               → the side panel (truth table + identified gate)
// ============================================================
import { simulate, buildTruthTable } from "./cmos/engine/cmos";
import { identifyGate, isComplementary } from "./cmos/engine/gateMatcher";
import { SAMPLES } from "./cmos/engine/samples";
import CMOSCanvas from "./cmos/components/CMOSCanvas";
import CMOSToolbox from "./cmos/components/CMOSToolbox";
import CMOSResults from "./cmos/components/CMOSResults";

// #SECTION 1 — SCREEN-SIZE HELPER (same idea as in STA)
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
// #SECTION 2 — DEFAULTS + HELPERS
// The tool starts with two inputs A and B (both = 0).
// makeId / download / nextInputLabel are tiny utilities.
// ============================================================
const INITIAL_INPUTS = ["A", "B"];
const INITIAL_VALUES = { A: 0, B: 0 };

// #HELPER — generates a unique id like "c_xyz"
function makeId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

// #HELPER — triggers a browser download for any text content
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

// #HELPER — picks the next free input label (A → B → C → D, max 4)
function nextInputLabel(existing) {
  const used = new Set(existing);
  for (const code of [65, 66, 67, 68]) {
    const ch = String.fromCharCode(code);
    if (!used.has(ch)) return ch;
  }
  return null;
}

// ============================================================
// #SECTION 3 — THE MAIN COMPONENT
// All the user-facing logic of the CMOS tool lives here.
// ============================================================
export default function CMOSToolApp({ accent = "#b9a8e6" }) {
  // ============================================================
  // #SECTION 3A — STATE (what's on the canvas + what the user is doing)
  // ============================================================
  const initialSample = SAMPLES.NAND2;
  const [components, setComponents] = useState(initialSample.components); // PMOS/NMOS/INPUT/OUTPUT/VDD/GND
  const [wires, setWires] = useState(initialSample.wires);                // every wire
  const [inputValues, setInputValues] = useState(INITIAL_VALUES);          // current input row (0/1)
  const [selectedId, setSelectedId] = useState(null);                      // highlighted component
  const [pendingTerm, setPendingTerm] = useState(null);                    // first endpoint when wiring
  const [hoveredWireId, setHoveredWireId] = useState(null);                // wire under the cursor

  // ============================================================
  // #SECTION 3B — DERIVED DATA (computed from state — not stored)
  // ============================================================

  // #DERIVED — list of input labels currently on the canvas (sorted)
  const inputLabels = useMemo(
    () =>
      components
        .filter((c) => c.type === "INPUT")
        .map((c) => c.label)
        .sort(),
    [components],
  );

  // #DERIVED — run the simulator for the CURRENT input row
  //            (decides which transistors conduct, BFS from VDD/GND)
  const simulation = useMemo(() => {
    const sim = simulate(components, wires, inputValues);
    return { ...sim, wireCount: wires.length };
  }, [components, wires, inputValues]);

  // #DERIVED — full 2ⁿ truth table by sweeping every input combination
  const truthTable = useMemo(
    () => buildTruthTable(components, wires),
    [components, wires],
  );
  // #DERIVED — guess the gate name (NAND/NOR/XOR/...) from the truth table
  const gateId = useMemo(() => identifyGate(truthTable), [truthTable]);
  // #DERIVED — checks if the design is properly complementary (PMOS up + NMOS down)
  const isComp = useMemo(
    () => isComplementary(components, wires),
    [components, wires],
  );

  // ============================================================
  // #SECTION 3C — USER ACTIONS: components (add / move / delete)
  // ============================================================

  // #ACTION — add a transistor / input / output to the canvas
  const addComponent = useCallback(
    (type) => {
      if (type === "INPUT") {
        const lbl = nextInputLabel(inputLabels);
        if (!lbl) return; // hit cap of 4 inputs
        const c = {
          id: makeId("c"),
          type,
          label: lbl,
          x: 80,
          y: 200 + inputLabels.length * 90,
        };
        setComponents((cs) => [...cs, c]);
        setInputValues((v) => ({ ...v, [lbl]: 0 }));
        return;
      }
      if (type === "OUTPUT") {
        const c = {
          id: makeId("c"),
          type,
          label: "Y",
          x: 760,
          y: 340,
        };
        setComponents((cs) => [...cs, c]);
        return;
      }
      // Transistor
      const c = {
        id: makeId(type === "PMOS" ? "P" : "N"),
        type,
        x: 350 + Math.random() * 200,
        y: type === "PMOS" ? 160 : 460,
      };
      setComponents((cs) => [...cs, c]);
      setSelectedId(c.id);
    },
    [inputLabels],
  );

  // #ACTION — drag a component to a new position
  const moveComponent = useCallback((id, x, y) => {
    setComponents((cs) =>
      cs.map((c) =>
        c.id === id
          ? {
              ...c,
              x: Math.max(0, Math.min(840, x)),
              y: Math.max(60, Math.min(620, y)),
            }
          : c,
      ),
    );
  }, []);

  // #ACTION — delete a component (and any wire that touched it)
  const deleteComponent = useCallback((id) => {
    setComponents((cs) => cs.filter((c) => c.id !== id));
    setWires((ws) =>
      ws.filter((w) => w.fromCompId !== id && w.toCompId !== id),
    );
    setSelectedId(null);
  }, []);

  // #ACTION — remove an input by its label (e.g. "B")
  const removeInput = useCallback(
    (label) => {
      const target = components.find(
        (c) => c.type === "INPUT" && c.label === label,
      );
      if (!target) return;
      deleteComponent(target.id);
      setInputValues((v) => {
        const cp = { ...v };
        delete cp[label];
        return cp;
      });
    },
    [components, deleteComponent],
  );

  // #ACTION — add a new INPUT (next free letter A–D)
  const addInput = useCallback(() => {
    addComponent("INPUT");
  }, [addComponent]);

  // #ACTION — flip an input 0 ↔ 1 (this re-runs the simulator)
  const toggleInput = useCallback((label) => {
    setInputValues((v) => ({ ...v, [label]: v[label] ? 0 : 1 }));
  }, []);

  // ============================================================
  // #SECTION 3D — USER ACTIONS: wires (click two terminals to connect)
  // ============================================================

  // #ACTION — clicking a terminal: 1st click → store it, 2nd click → make a wire
  const onTerminalClick = useCallback(
    (compId, term) => {
      if (!pendingTerm) {
        setPendingTerm({ compId, term });
        return;
      }
      // Ignore if the user clicks the same terminal twice.
      if (pendingTerm.compId === compId && pendingTerm.term === term) {
        setPendingTerm(null);
        return;
      }
      // Reject duplicate wires.
      const exists = wires.some(
        (w) =>
          (w.fromCompId === pendingTerm.compId &&
            w.fromTerm === pendingTerm.term &&
            w.toCompId === compId &&
            w.toTerm === term) ||
          (w.fromCompId === compId &&
            w.fromTerm === term &&
            w.toCompId === pendingTerm.compId &&
            w.toTerm === pendingTerm.term),
      );
      if (!exists) {
        const w = {
          id: makeId("w"),
          fromCompId: pendingTerm.compId,
          fromTerm: pendingTerm.term,
          toCompId: compId,
          toTerm: term,
        };
        setWires((ws) => [...ws, w]);
      }
      setPendingTerm(null);
    },
    [pendingTerm, wires],
  );

  // #ACTION — abort a pending wire (user clicked elsewhere)
  const cancelPending = useCallback(() => setPendingTerm(null), []);

  // #ACTION — delete a wire by clicking on it
  const deleteWire = useCallback((id) => {
    setWires((ws) => ws.filter((w) => w.id !== id));
    setHoveredWireId(null);
  }, []);

  // ============================================================
  // #SECTION 3E — USER ACTIONS: presets (load sample / clear)
  // ============================================================

  // #ACTION — load a built-in design (NAND2 / NOR2 / INV / …)
  const loadSample = useCallback((key) => {
    const s = SAMPLES[key];
    if (!s) return;
    setComponents(s.components.map((c) => ({ ...c })));
    setWires(s.wires.map((w) => ({ ...w })));
    setSelectedId(null);
    setPendingTerm(null);
    // Initialise input values: any new label gets 0, drop labels that no
    // longer exist in the loaded sample.
    setInputValues(() => {
      const labels = s.components
        .filter((c) => c.type === "INPUT")
        .map((c) => c.label);
      const v = {};
      for (const l of labels) v[l] = 0;
      return v;
    });
  }, []);

  // #ACTION — clear all transistors and wires (keep VDD/GND/IO)
  const clearCanvas = useCallback(() => {
    // Keep VDD, GND, and the inputs the user set up — clearing transistors
    // and wires lets you start a fresh design without re-toggling rails.
    setComponents((cs) =>
      cs.filter(
        (c) =>
          c.type === "VDD" ||
          c.type === "GND" ||
          c.type === "INPUT" ||
          c.type === "OUTPUT",
      ),
    );
    setWires([]);
    setSelectedId(null);
    setPendingTerm(null);
  }, []);

  // ============================================================
  // #SECTION 3F — OUTPUT (download the design + truth table)
  // ============================================================

  // #OUTPUT — save the whole circuit + analysis as a .json file
  const exportJSON = useCallback(() => {
    const payload = {
      meta: {
        tool: "CMOS Gate Builder",
        exported_at: new Date().toISOString(),
        identified_gate: gateId.name,
        expression: gateId.expression,
        complementary: isComp,
      },
      components,
      wires,
      input_values: inputValues,
      truth_table: truthTable,
    };
    download(
      `cmos-circuit-${Date.now()}.json`,
      JSON.stringify(payload, null, 2),
      "application/json",
    );
  }, [components, wires, inputValues, truthTable, gateId, isComp]);

  // #OUTPUT — save the truth table as a .csv file (open it in Excel)
  const exportCSV = useCallback(() => {
    const lines = [];
    lines.push(`# CMOS Gate Builder — truth table export`);
    lines.push(`# Generated: ${new Date().toISOString()}`);
    lines.push(`# Identified gate: ${gateId.name}`);
    lines.push(`# Expression: ${gateId.expression}`);
    lines.push("");
    lines.push(
      [...truthTable.inputLabels, truthTable.outputLabel].join(","),
    );
    for (const r of truthTable.rows) {
      const cells = truthTable.inputLabels.map((l) => r.inputs[l]);
      cells.push(r.output);
      lines.push(cells.join(","));
    }
    download(
      `cmos-truth-table-${Date.now()}.csv`,
      lines.join("\n"),
      "text/csv",
    );
  }, [truthTable, gateId]);

  const isLargeScreen = useIsLargeScreen();

  // ============================================================
  // #SECTION 3G — RENDERING (THE UI)
  // 3 columns: [INPUT toolbox] [DRAWING canvas] [OUTPUT results]
  // Small screens get the read-only fallback below.
  // ============================================================
  if (!isLargeScreen) {
    return (
      <MobileCMOSFallback
        truthTable={truthTable}
        gateId={gateId}
        accent={accent}
        components={components}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col lg:flex-row w-full border border-white/10 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] overflow-hidden rounded-md">
        {/* #INPUT — toolbox: add PMOS/NMOS, load sample, toggle inputs, export */}
        <CMOSToolbox
          inputs={inputLabels}
          inputValues={inputValues}
          accent={accent}
          onAdd={addComponent}
          onLoadSample={loadSample}
          onClear={clearCanvas}
          onExportJSON={exportJSON}
          onExportCSV={exportCSV}
          onToggleInput={toggleInput}
          onAddInput={addInput}
          onRemoveInput={removeInput}
        />
        {/* #DRAWING — the canvas where transistors and wires live */}
        <div className="flex-1 min-w-0" style={{ height: 680 }}>
          <CMOSCanvas
            components={components}
            wires={wires}
            simulation={simulation}
            selectedId={selectedId}
            inputValues={inputValues}
            hoveredWireId={hoveredWireId}
            pendingTerm={pendingTerm}
            accent={accent}
            onSelect={setSelectedId}
            onMoveComponent={moveComponent}
            onDeleteComponent={deleteComponent}
            onToggleInput={toggleInput}
            onTerminalClick={onTerminalClick}
            onCancelPending={cancelPending}
            onWireHover={setHoveredWireId}
            onDeleteWire={deleteWire}
          />
        </div>
        {/* #OUTPUT — results panel: identified gate name + truth table + diagnostics */}
        <CMOSResults
          gateId={gateId}
          truthTable={truthTable}
          currentInputs={inputValues}
          simulation={simulation}
          components={components}
          isComplementary={isComp}
          accent={accent}
        />
      </div>
      <p className="text-[12px] text-textp/55 tracking-wide text-center">
        click a terminal to start a wire · click another terminal to close it
        · click a wire to delete · drag transistors to reposition
      </p>
    </div>
  );
}

// ============================================================
// #SECTION 4 — MOBILE FALLBACK (read-only view for small screens)
// Same brain — only the editing UI is hidden.
// Shows: identified gate, expression, transistor counts, truth table.
// ============================================================
function MobileCMOSFallback({ truthTable, gateId, accent, components }) {
  const pCount = components.filter((c) => c.type === "PMOS").length;
  const nCount = components.filter((c) => c.type === "NMOS").length;
  return (
    <div className="space-y-4">
      <div className="bg-bgcard border border-white/10 rounded-md p-5">
        <p className="uppercase tracking-widest3 text-[10px] text-mint mb-2">
          desktop tool
        </p>
        <h3 className="font-serif italic text-xl text-textp leading-snug mb-2">
          The CMOS gate builder is best on a larger screen.
        </h3>
        <p className="text-textp/70 text-sm leading-relaxed">
          Wiring three-terminal transistors between rails needs at least a
          tablet to be tappable. Open this page on a screen ≥
          900&nbsp;px wide for the full builder. Below is the analysis of
          the canonical NAND sample.
        </p>
      </div>
      <div className="bg-bgcard border border-white/10 rounded-md p-5">
        <p className="uppercase tracking-widest3 text-[10px] text-textp/55 mb-1">
          identified gate
        </p>
        <div
          className="font-serif italic text-xl mb-1"
          style={{ color: accent }}
        >
          {gateId.name}
        </div>
        <div className="font-mono text-[12px] text-textp/75 mb-4">
          {gateId.expression}
        </div>
        <div className="grid grid-cols-2 gap-2 mb-4 text-[12px]">
          <div className="flex justify-between">
            <span className="text-textp/55">PMOS</span>
            <span className="font-mono text-textp">{pCount}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-textp/55">NMOS</span>
            <span className="font-mono text-textp">{nCount}</span>
          </div>
        </div>
        {truthTable.inputLabels.length > 0 && (
          <>
            <p className="uppercase tracking-widest3 text-[10px] text-textp/55 mb-2">
              truth table
            </p>
            <table className="w-full text-[12px]">
              <thead>
                <tr className="text-textp/55 uppercase tracking-widest text-[10px]">
                  {truthTable.inputLabels.map((l) => (
                    <th
                      key={l}
                      className="text-center font-mono py-1 border-b border-white/10"
                    >
                      {l}
                    </th>
                  ))}
                  <th
                    className="text-center font-mono py-1 border-b border-white/10"
                    style={{ color: accent }}
                  >
                    {truthTable.outputLabel}
                  </th>
                </tr>
              </thead>
              <tbody>
                {truthTable.rows.map((r, i) => (
                  <tr key={i}>
                    {truthTable.inputLabels.map((l) => (
                      <td
                        key={l}
                        className="text-center font-mono py-1.5"
                      >
                        {r.inputs[l]}
                      </td>
                    ))}
                    <td
                      className="text-center font-mono py-1.5"
                      style={{
                        color:
                          r.output === 1
                            ? accent
                            : r.output === 0
                            ? "rgba(240,237,232,0.85)"
                            : "rgba(240,237,232,0.45)",
                      }}
                    >
                      {r.output}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
