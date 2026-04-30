import { useCallback, useEffect, useMemo, useState } from "react";
import { simulate, buildTruthTable } from "./cmos/engine/cmos";
import { identifyGate, isComplementary } from "./cmos/engine/gateMatcher";
import { SAMPLES } from "./cmos/engine/samples";
import CMOSCanvas from "./cmos/components/CMOSCanvas";
import CMOSToolbox from "./cmos/components/CMOSToolbox";
import CMOSResults from "./cmos/components/CMOSResults";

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

// Composition root for the CMOS gate-builder tool. Mounts with the canonical
// 4-transistor 2-input NAND so the user sees a meaningful default state on
// first paint, runs the simulator on every edit, and threads ids through
// the canvas / toolbox / results panels.

const INITIAL_INPUTS = ["A", "B"];
const INITIAL_VALUES = { A: 0, B: 0 };

function makeId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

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

function nextInputLabel(existing) {
  const used = new Set(existing);
  for (const code of [65, 66, 67, 68]) {
    const ch = String.fromCharCode(code);
    if (!used.has(ch)) return ch;
  }
  return null;
}

export default function CMOSToolApp({ accent = "#b9a8e6" }) {
  // Default scene: load NAND2 from samples so the analyzer has something to
  // chew on the moment the panel opens.
  const initialSample = SAMPLES.NAND2;
  const [components, setComponents] = useState(initialSample.components);
  const [wires, setWires] = useState(initialSample.wires);
  const [inputValues, setInputValues] = useState(INITIAL_VALUES);
  const [selectedId, setSelectedId] = useState(null);
  const [pendingTerm, setPendingTerm] = useState(null);
  const [hoveredWireId, setHoveredWireId] = useState(null);

  // Inputs as derived state — the canonical list always comes from the
  // INPUT components present in the scene, sorted alphabetically so the
  // truth table column order is stable.
  const inputLabels = useMemo(
    () =>
      components
        .filter((c) => c.type === "INPUT")
        .map((c) => c.label)
        .sort(),
    [components],
  );

  // Live simulation for the current input row.
  const simulation = useMemo(() => {
    const sim = simulate(components, wires, inputValues);
    return { ...sim, wireCount: wires.length };
  }, [components, wires, inputValues]);

  const truthTable = useMemo(
    () => buildTruthTable(components, wires),
    [components, wires],
  );
  const gateId = useMemo(() => identifyGate(truthTable), [truthTable]);
  const isComp = useMemo(
    () => isComplementary(components, wires),
    [components, wires],
  );

  // ──────────────────────────────────────────────────────────────────
  // Component operations
  // ──────────────────────────────────────────────────────────────────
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

  const deleteComponent = useCallback((id) => {
    setComponents((cs) => cs.filter((c) => c.id !== id));
    setWires((ws) =>
      ws.filter((w) => w.fromCompId !== id && w.toCompId !== id),
    );
    setSelectedId(null);
  }, []);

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

  const addInput = useCallback(() => {
    addComponent("INPUT");
  }, [addComponent]);

  const toggleInput = useCallback((label) => {
    setInputValues((v) => ({ ...v, [label]: v[label] ? 0 : 1 }));
  }, []);

  // ──────────────────────────────────────────────────────────────────
  // Wire operations — click two terminals to connect them.
  // ──────────────────────────────────────────────────────────────────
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

  const cancelPending = useCallback(() => setPendingTerm(null), []);
  const deleteWire = useCallback((id) => {
    setWires((ws) => ws.filter((w) => w.id !== id));
    setHoveredWireId(null);
  }, []);

  // ──────────────────────────────────────────────────────────────────
  // Sample loading / clearing
  // ──────────────────────────────────────────────────────────────────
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

  // ──────────────────────────────────────────────────────────────────
  // Exports
  // ──────────────────────────────────────────────────────────────────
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

  // ──────────────────────────────────────────────────────────────────
  // Render
  // ──────────────────────────────────────────────────────────────────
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

// Read-only mobile fallback: shows the result of analysing the canonical
// NAND sample (identified gate, expression, truth table) so phones still
// get useful information, while making it clear the wiring surface needs
// a larger screen.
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
