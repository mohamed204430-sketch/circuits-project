import { useMemo, useRef, useState } from "react";

// Geometry constants. Picked so the canvas fits an 880×680 viewBox the
// same way the STA tool does, leaving the same total bounding box for the
// shared three-panel layout.
const CANVAS_W = 880;
const CANVAS_H = 680;
const RAIL_VDD_Y = 40;
const RAIL_GND_Y = 640;
const TRANSISTOR_W = 70;
const TRANSISTOR_H = 80;
const PIN_R = 5;

// Per-component terminal layouts in local coordinates. Wires anchor on
// these; we read them off when drawing connections and when clicking a
// terminal to start a wire.
const TERMINAL_OFFSETS = {
  PMOS: {
    g: { x: -16, y: TRANSISTOR_H / 2 },
    s: { x: TRANSISTOR_W / 2, y: 0 },
    d: { x: TRANSISTOR_W / 2, y: TRANSISTOR_H },
  },
  NMOS: {
    g: { x: -16, y: TRANSISTOR_H / 2 },
    s: { x: TRANSISTOR_W / 2, y: TRANSISTOR_H },
    d: { x: TRANSISTOR_W / 2, y: 0 },
  },
  VDD: { p: { x: 0, y: 0 } },
  GND: { g: { x: 0, y: 0 } },
  INPUT: { o: { x: 22, y: 0 } },
  OUTPUT: { i: { x: -22, y: 0 } },
};

// Resolve a (component, terminalKey) into its absolute SVG position.
export function terminalPos(c, term) {
  const off = TERMINAL_OFFSETS[c.type]?.[term];
  if (!off) return { x: c.x, y: c.y };
  return { x: c.x + off.x, y: c.y + off.y };
}

function bezier(a, b) {
  // Path-style depends on the shape of the gap between endpoints — for
  // mostly-horizontal runs we add lateral curvature, for mostly-vertical
  // runs we add vertical curvature, so wires don't overlap with their
  // own endpoints.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    const off = Math.max(40, Math.abs(dx) * 0.5);
    return `M ${a.x} ${a.y} C ${a.x + off} ${a.y}, ${b.x - off} ${b.y}, ${b.x} ${b.y}`;
  }
  const off = Math.max(40, Math.abs(dy) * 0.5);
  return `M ${a.x} ${a.y} C ${a.x} ${a.y + off}, ${b.x} ${b.y - off}, ${b.x} ${b.y}`;
}

export default function CMOSCanvas({
  components,
  wires,
  simulation,
  selectedId,
  inputValues,
  hoveredWireId,
  pendingTerm,
  accent,
  onSelect,
  onMoveComponent,
  onDeleteComponent,
  onToggleInput,
  onTerminalClick,
  onCancelPending,
  onWireHover,
  onDeleteWire,
}) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  const compById = useMemo(() => {
    const m = new Map();
    components.forEach((c) => m.set(c.id, c));
    return m;
  }, [components]);

  // Per-net colour: HIGH = mint, LOW = a softer dark blue, SHORT = red,
  // FLOAT = amber. Uncoloured nets render in muted grey. The lookup goes
  // (compId, term) → netId → colour.
  const netColor = useMemo(() => {
    if (!simulation) return new Map();
    const m = new Map();
    for (const [k, n] of simulation.netOf) {
      const isShort = simulation.shortNets.includes(n);
      const isHi = simulation.highNets.has(n);
      const isLo = simulation.lowNets.has(n);
      let c = "rgba(240,237,232,0.32)";
      if (isShort) c = "#e36b6b";
      else if (isHi && isLo) c = "#e36b6b";
      else if (isHi) c = accent;
      else if (isLo) c = "#7cc8d8";
      m.set(k, c);
    }
    return m;
  }, [simulation, accent]);

  const toSvgCoords = (e) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const r = pt.matrixTransform(ctm.inverse());
    return { x: r.x, y: r.y };
  };

  const onSvgMouseMove = (e) => {
    const p = toSvgCoords(e);
    setMouse(p);
    if (drag) {
      onMoveComponent(
        drag.id,
        Math.round(p.x - drag.offX),
        Math.round(p.y - drag.offY),
      );
    }
  };

  const onSvgMouseUp = () => {
    if (drag) setDrag(null);
  };

  const onBackgroundClick = () => {
    if (pendingTerm) onCancelPending();
    onSelect(null);
  };

  // Compute current wire colour from the source-terminal's net (since both
  // ends share the same net the choice is symmetric, but using the "from"
  // end keeps things deterministic).
  const wireColor = (w) => {
    const k = `${w.fromCompId}.${w.fromTerm}`;
    return netColor.get(k) || "rgba(240,237,232,0.32)";
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{ background: "#0a0d14" }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
        onMouseMove={onSvgMouseMove}
        onMouseUp={onSvgMouseUp}
        onMouseLeave={onSvgMouseUp}
      >
        <defs>
          <pattern
            id="cmos-grid"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="0" cy="0" r="1" fill="rgba(240,237,232,0.07)" />
          </pattern>
        </defs>

        <rect
          width={CANVAS_W}
          height={CANVAS_H}
          fill="url(#cmos-grid)"
          onClick={onBackgroundClick}
        />

        {/* VDD rail */}
        <line
          x1={0}
          y1={RAIL_VDD_Y}
          x2={CANVAS_W}
          y2={RAIL_VDD_Y}
          stroke={accent}
          strokeWidth={2}
          opacity={0.7}
        />
        <text
          x={20}
          y={RAIL_VDD_Y - 8}
          fill={accent}
          fontSize="11"
          fontFamily="ui-monospace, Menlo, Consolas, monospace"
          letterSpacing="0.18em"
        >
          VDD
        </text>

        {/* GND rail */}
        <line
          x1={0}
          y1={RAIL_GND_Y}
          x2={CANVAS_W}
          y2={RAIL_GND_Y}
          stroke="rgba(240,237,232,0.45)"
          strokeWidth={2}
        />
        <text
          x={20}
          y={RAIL_GND_Y + 18}
          fill="rgba(240,237,232,0.55)"
          fontSize="11"
          fontFamily="ui-monospace, Menlo, Consolas, monospace"
          letterSpacing="0.18em"
        >
          GND
        </text>

        {/* Wires */}
        {wires.map((w) => {
          const a = compById.get(w.fromCompId);
          const b = compById.get(w.toCompId);
          if (!a || !b) return null;
          const p1 = terminalPos(a, w.fromTerm);
          const p2 = terminalPos(b, w.toTerm);
          const isHover = hoveredWireId === w.id;
          return (
            <g key={w.id}>
              {/* Hit area: an invisible thick stroke makes the wire
                  comfortable to hover/click without making the visible line
                  feel chunky. */}
              <path
                d={bezier(p1, p2)}
                stroke="transparent"
                strokeWidth={14}
                fill="none"
                style={{ cursor: "pointer" }}
                onMouseEnter={() => onWireHover(w.id)}
                onMouseLeave={() => onWireHover(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteWire(w.id);
                }}
              />
              <path
                d={bezier(p1, p2)}
                stroke={wireColor(w)}
                strokeWidth={isHover ? 3 : 2}
                fill="none"
                style={{ pointerEvents: "none" }}
              />
            </g>
          );
        })}

        {/* Pending wire while user is in connect mode */}
        {pendingTerm &&
          (() => {
            const c = compById.get(pendingTerm.compId);
            if (!c) return null;
            const p = terminalPos(c, pendingTerm.term);
            return (
              <path
                d={bezier(p, mouse)}
                stroke="#c9a84c"
                strokeWidth={1.8}
                strokeDasharray="4 4"
                fill="none"
                style={{ pointerEvents: "none" }}
              />
            );
          })()}

        {/* Components */}
        {components.map((c) => (
          <ComponentNode
            key={c.id}
            c={c}
            simulation={simulation}
            inputValue={c.type === "INPUT" ? inputValues[c.label] ?? 0 : null}
            selected={selectedId === c.id}
            accent={accent}
            netColor={netColor}
            pendingTerm={pendingTerm}
            onSelect={() => onSelect(c.id)}
            onStartDrag={(e) => {
              e.stopPropagation();
              if (c.type === "VDD" || c.type === "GND") return;
              const p = toSvgCoords(e);
              setDrag({ id: c.id, offX: p.x - c.x, offY: p.y - c.y });
              onSelect(c.id);
            }}
            onTerminalClick={(term) => onTerminalClick(c.id, term)}
            onToggleInput={() => onToggleInput(c.label)}
          />
        ))}
      </svg>

      {selectedId && compById.get(selectedId) && (
        <ComponentInspector
          c={compById.get(selectedId)}
          simulation={simulation}
          accent={accent}
          onDelete={() => onDeleteComponent(selectedId)}
          onClose={() => onSelect(null)}
        />
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Component renderers
// ────────────────────────────────────────────────────────────────────
function ComponentNode({
  c,
  simulation,
  inputValue,
  selected,
  accent,
  netColor,
  pendingTerm,
  onSelect,
  onStartDrag,
  onTerminalClick,
  onToggleInput,
}) {
  if (c.type === "VDD") return <RailMarker c={c} accent={accent} />;
  if (c.type === "GND") return <RailMarker c={c} accent="rgba(240,237,232,0.55)" />;
  if (c.type === "INPUT") {
    return (
      <InputNode
        c={c}
        value={inputValue}
        selected={selected}
        accent={accent}
        netColor={netColor}
        pendingTerm={pendingTerm}
        onSelect={onSelect}
        onStartDrag={onStartDrag}
        onToggle={onToggleInput}
        onTerminalClick={onTerminalClick}
      />
    );
  }
  if (c.type === "OUTPUT") {
    const valueAtNet =
      simulation && simulation.netOf.get(`${c.id}.i`)
        ? simulation.highNets.has(simulation.netOf.get(`${c.id}.i`)) &&
          simulation.lowNets.has(simulation.netOf.get(`${c.id}.i`))
          ? "X"
          : simulation.highNets.has(simulation.netOf.get(`${c.id}.i`))
          ? 1
          : simulation.lowNets.has(simulation.netOf.get(`${c.id}.i`))
          ? 0
          : "Z"
        : null;
    return (
      <OutputNode
        c={c}
        value={valueAtNet}
        selected={selected}
        accent={accent}
        netColor={netColor}
        pendingTerm={pendingTerm}
        onSelect={onSelect}
        onStartDrag={onStartDrag}
        onTerminalClick={onTerminalClick}
      />
    );
  }
  return (
    <Transistor
      c={c}
      simulation={simulation}
      selected={selected}
      accent={accent}
      netColor={netColor}
      pendingTerm={pendingTerm}
      onSelect={onSelect}
      onStartDrag={onStartDrag}
      onTerminalClick={onTerminalClick}
    />
  );
}

// VDD/GND aren't really draggable — their job is just to mark where the
// rail connects. They render as a small tab above/below the rail.
function RailMarker({ c, accent }) {
  return (
    <g transform={`translate(${c.x}, ${c.y})`}>
      <rect
        x={-10}
        y={-6}
        width={20}
        height={12}
        rx={2}
        fill="#13161d"
        stroke={accent}
        strokeWidth={1.2}
      />
    </g>
  );
}

function InputNode({
  c,
  value,
  selected,
  accent,
  netColor,
  pendingTerm,
  onSelect,
  onStartDrag,
  onToggle,
  onTerminalClick,
}) {
  const c1 = netColor.get(`${c.id}.o`) || "rgba(240,237,232,0.32)";
  const isPending = pendingTerm?.compId === c.id && pendingTerm?.term === "o";
  return (
    <g
      transform={`translate(${c.x}, ${c.y})`}
      onMouseDown={onStartDrag}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{ cursor: "grab" }}
    >
      <rect
        x={-22}
        y={-22}
        width={44}
        height={44}
        rx={6}
        fill={value ? `${accent}22` : "#0d0f14"}
        stroke={selected ? "#c9a84c" : value ? accent : "rgba(240,237,232,0.45)"}
        strokeWidth={selected ? 2 : 1.4}
      />
      <text
        x={0}
        y={-2}
        textAnchor="middle"
        fill={value ? accent : "rgba(240,237,232,0.85)"}
        fontSize="14"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
        fontWeight="600"
      >
        {c.label}
      </text>
      <text
        x={0}
        y={14}
        textAnchor="middle"
        fill={value ? accent : "rgba(240,237,232,0.55)"}
        fontSize="13"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        style={{ cursor: "pointer" }}
      >
        ={value}
      </text>
      <line x1={22} y1={0} x2={28} y2={0} stroke={c1} strokeWidth={1.5} />
      <Pin
        x={28}
        y={0}
        stroke={c1}
        active={isPending}
        onClick={(e) => {
          e.stopPropagation();
          onTerminalClick("o");
        }}
      />
    </g>
  );
}

function OutputNode({
  c,
  value,
  selected,
  accent,
  netColor,
  pendingTerm,
  onSelect,
  onStartDrag,
  onTerminalClick,
}) {
  const c1 = netColor.get(`${c.id}.i`) || "rgba(240,237,232,0.32)";
  const isPending = pendingTerm?.compId === c.id && pendingTerm?.term === "i";
  const valueColor =
    value === 1
      ? accent
      : value === 0
      ? "#7cc8d8"
      : value === "X"
      ? "#e36b6b"
      : "rgba(240,237,232,0.5)";
  return (
    <g
      transform={`translate(${c.x}, ${c.y})`}
      onMouseDown={onStartDrag}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{ cursor: "grab" }}
    >
      <rect
        x={-22}
        y={-22}
        width={44}
        height={44}
        rx={6}
        fill="#0d0f14"
        stroke={selected ? "#c9a84c" : valueColor}
        strokeWidth={selected ? 2 : 1.4}
      />
      <text
        x={0}
        y={-2}
        textAnchor="middle"
        fill="rgba(240,237,232,0.85)"
        fontSize="14"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
        fontWeight="600"
      >
        {c.label}
      </text>
      <text
        x={0}
        y={16}
        textAnchor="middle"
        fill={valueColor}
        fontSize="13"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
      >
        ={value ?? "—"}
      </text>
      <line x1={-22} y1={0} x2={-28} y2={0} stroke={c1} strokeWidth={1.5} />
      <Pin
        x={-28}
        y={0}
        stroke={c1}
        active={isPending}
        onClick={(e) => {
          e.stopPropagation();
          onTerminalClick("i");
        }}
      />
    </g>
  );
}

function Transistor({
  c,
  simulation,
  selected,
  accent,
  netColor,
  pendingTerm,
  onSelect,
  onStartDrag,
  onTerminalClick,
}) {
  const isPMOS = c.type === "PMOS";
  const conducting = simulation?.transistorState.get(c.id) !== "OFF";
  const stroke = selected
    ? "#c9a84c"
    : conducting
    ? accent
    : "rgba(240,237,232,0.4)";

  // PMOS gate has a bubble (negative-logic indicator).
  // PMOS top terminal = source (toward VDD); NMOS top terminal = drain (toward output).
  const cG = netColor.get(`${c.id}.g`) || "rgba(240,237,232,0.32)";
  const cS = netColor.get(`${c.id}.s`) || "rgba(240,237,232,0.32)";
  const cD = netColor.get(`${c.id}.d`) || "rgba(240,237,232,0.32)";
  const isPending = (term) =>
    pendingTerm?.compId === c.id && pendingTerm?.term === term;

  return (
    <g
      transform={`translate(${c.x}, ${c.y})`}
      onMouseDown={onStartDrag}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{ cursor: "grab" }}
    >
      {conducting && (
        <rect
          x={-4}
          y={-4}
          width={TRANSISTOR_W + 8}
          height={TRANSISTOR_H + 8}
          rx={10}
          fill="none"
          stroke={accent}
          strokeOpacity={0.3}
          strokeWidth={1}
        />
      )}
      <rect
        width={TRANSISTOR_W}
        height={TRANSISTOR_H}
        rx={6}
        fill={conducting ? `${accent}1a` : "#13161d"}
        stroke={stroke}
        strokeWidth={selected ? 2 : 1.3}
      />
      {/* type label */}
      <text
        x={TRANSISTOR_W / 2}
        y={28}
        textAnchor="middle"
        fill={conducting ? accent : "rgba(240,237,232,0.65)"}
        fontSize="11"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
        letterSpacing="0.1em"
      >
        {c.type}
      </text>
      {/* id */}
      <text
        x={TRANSISTOR_W / 2}
        y={48}
        textAnchor="middle"
        fill="rgba(240,237,232,0.4)"
        fontSize="9"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
      >
        {c.id}
      </text>
      {/* on-state pill */}
      <text
        x={TRANSISTOR_W / 2}
        y={64}
        textAnchor="middle"
        fill={conducting ? accent : "rgba(240,237,232,0.3)"}
        fontSize="9"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
      >
        {conducting ? "ON" : "OFF"}
      </text>

      {/* Top terminal pin */}
      <line
        x1={TRANSISTOR_W / 2}
        y1={0}
        x2={TRANSISTOR_W / 2}
        y2={-6}
        stroke={isPMOS ? cS : cD}
        strokeWidth={1.5}
      />
      <Pin
        x={TRANSISTOR_W / 2}
        y={-6}
        stroke={isPMOS ? cS : cD}
        active={isPending(isPMOS ? "s" : "d")}
        onClick={(e) => {
          e.stopPropagation();
          onTerminalClick(isPMOS ? "s" : "d");
        }}
      />

      {/* Bottom terminal pin */}
      <line
        x1={TRANSISTOR_W / 2}
        y1={TRANSISTOR_H}
        x2={TRANSISTOR_W / 2}
        y2={TRANSISTOR_H + 6}
        stroke={isPMOS ? cD : cS}
        strokeWidth={1.5}
      />
      <Pin
        x={TRANSISTOR_W / 2}
        y={TRANSISTOR_H + 6}
        stroke={isPMOS ? cD : cS}
        active={isPending(isPMOS ? "d" : "s")}
        onClick={(e) => {
          e.stopPropagation();
          onTerminalClick(isPMOS ? "d" : "s");
        }}
      />

      {/* Gate terminal — drawn from the left side. PMOS gets a bubble. */}
      <line
        x1={0}
        y1={TRANSISTOR_H / 2}
        x2={-10}
        y2={TRANSISTOR_H / 2}
        stroke={cG}
        strokeWidth={1.5}
      />
      {isPMOS && (
        <circle
          cx={-13}
          cy={TRANSISTOR_H / 2}
          r={3}
          fill="#13161d"
          stroke={cG}
          strokeWidth={1.2}
        />
      )}
      <Pin
        x={-16}
        y={TRANSISTOR_H / 2}
        stroke={cG}
        active={isPending("g")}
        onClick={(e) => {
          e.stopPropagation();
          onTerminalClick("g");
        }}
      />
    </g>
  );
}

function Pin({ x, y, stroke, active, onClick }) {
  return (
    <circle
      cx={x}
      cy={y}
      r={active ? PIN_R + 2 : PIN_R}
      fill={active ? "#c9a84c" : "#0d0f14"}
      stroke={stroke}
      strokeWidth={1.4}
      onClick={onClick}
      style={{ cursor: "pointer" }}
    />
  );
}

// ────────────────────────────────────────────────────────────────────
// Inspector
// ────────────────────────────────────────────────────────────────────
function ComponentInspector({ c, simulation, accent, onDelete, onClose }) {
  const isTransistor = c.type === "PMOS" || c.type === "NMOS";
  const conducting =
    simulation && isTransistor
      ? simulation.transistorState.get(c.id) !== "OFF"
      : null;
  return (
    <div className="absolute top-4 right-4 w-[240px] bg-bgcard/95 backdrop-blur border border-white/10 p-4 shadow-xl rounded">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
          component
        </div>
        <button
          onClick={onClose}
          className="text-textp/55 hover:text-textp text-xs"
        >
          ✕
        </button>
      </div>
      <div className="font-mono text-[20px] text-textp mb-1">
        {c.label || c.id}
      </div>
      <div className="font-mono text-[11px] text-textp/55 tracking-widest mb-4">
        {c.type}
      </div>
      {isTransistor && (
        <div className="grid grid-cols-2 gap-2 mb-4 text-[11px]">
          <div>
            <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
              state
            </div>
            <div
              className="font-mono text-[14px]"
              style={{ color: conducting ? accent : "rgba(240,237,232,0.65)" }}
            >
              {conducting ? "conducting" : "off"}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
              type
            </div>
            <div className="font-mono text-[14px] text-textp">{c.type}</div>
          </div>
        </div>
      )}
      <button
        onClick={onDelete}
        className="w-full text-[12px] tracking-wide text-left py-2 px-3 border border-white/10 text-textp/55 hover:border-white/30 hover:text-textp transition-colors rounded"
      >
        delete
      </button>
    </div>
  );
}
