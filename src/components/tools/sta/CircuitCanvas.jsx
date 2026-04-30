import { useRef, useState, useMemo } from "react";

// Hand-rolled interactive SVG circuit canvas — ported from the reference.
// All interactions (drag, click, connect-by-clicking) are wired through
// pointer events on the SVG itself; no graph or layout libraries are used.
//
// Visual design tokens (kept close to the reference but mapped to the host
// site's palette so it sits cleanly alongside the rest of the page):
//   bg          — deep blue-black, distinct from the page bg so the canvas
//                 reads as a "tool surface"
//   muted       — rgba whites for default node strokes/wires
//   accent      — passed in by parent; drives critical-path glow + arrow
//   selected    — fixed amber so selection is unambiguous regardless of
//                 which tool's accent is in play
//
// Geometry constants are deliberately the reference's so the layout
// physics (pin offsets, bezier curve, drag arithmetic) match exactly.

const CANVAS_W = 880;
const CANVAS_H = 680;
const GATE_W = 92;
const GATE_H = 56;

export default function CircuitCanvas({
  gates,
  connections,
  result,
  selectedId,
  onSelect,
  onMoveGate,
  onChangeDelay,
  onDeleteGate,
  connectFromId,
  onStartConnect,
  onFinishConnect,
  onCancelConnect,
  accent,
}) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  // Critical-path edge / node sets for fast lookup during render.
  const critEdges = useMemo(() => {
    const s = new Set();
    for (let i = 0; i < result.criticalPath.length - 1; i++) {
      s.add(`${result.criticalPath[i]}->${result.criticalPath[i + 1]}`);
    }
    return s;
  }, [result.criticalPath]);

  const critNodes = useMemo(
    () => new Set(result.criticalPath),
    [result.criticalPath],
  );

  const gateById = useMemo(() => {
    const m = new Map();
    gates.forEach((g) => m.set(g.id, g));
    return m;
  }, [gates]);

  // Convert a DOM mouse event into SVG user-space coordinates so drag math
  // is independent of viewport scale and the canvas's CSS size.
  const toSvgCoords = (e) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const res = pt.matrixTransform(ctm.inverse());
    return { x: res.x, y: res.y };
  };

  const onSvgMouseMove = (e) => {
    const p = toSvgCoords(e);
    setMouse(p);
    if (drag) {
      onMoveGate(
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
    if (connectFromId) onCancelConnect();
    onSelect(null);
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
            id="canvas-grid"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="0" cy="0" r="1" fill="rgba(240,237,232,0.07)" />
          </pattern>
          <marker
            id="arrow-muted"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" fill="rgba(240,237,232,0.45)" />
          </marker>
          <marker
            id="arrow-crit"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" fill={accent} />
          </marker>
        </defs>

        <rect
          width={CANVAS_W}
          height={CANVAS_H}
          fill="url(#canvas-grid)"
          onClick={onBackgroundClick}
        />

        {/* Permanent connections */}
        {connections.map((c) => {
          const from = gateById.get(c.fromGateId);
          const to = gateById.get(c.toGateId);
          if (!from || !to) return null;
          const start = anchorOut(from);
          const end = anchorIn(to);
          const isCrit = critEdges.has(`${c.fromGateId}->${c.toGateId}`);
          const path = bezier(start, end);
          return (
            <path
              key={c.id}
              d={path}
              stroke={isCrit ? accent : "rgba(240,237,232,0.32)"}
              strokeWidth={isCrit ? 2.5 : 1.4}
              fill="none"
              markerEnd={isCrit ? "url(#arrow-crit)" : "url(#arrow-muted)"}
              opacity={isCrit ? 1 : 0.7}
            />
          );
        })}

        {/* Pending connection — dashed line that follows the cursor while
            the user is in connect mode. */}
        {connectFromId &&
          (() => {
            const from = gateById.get(connectFromId);
            if (!from) return null;
            const start = anchorOut(from);
            return (
              <path
                d={bezier(start, mouse)}
                stroke="#c9a84c"
                strokeWidth={1.8}
                fill="none"
                strokeDasharray="4 4"
              />
            );
          })()}

        {/* Gate nodes */}
        {gates.map((g) => (
          <GateNode
            key={g.id}
            gate={g}
            selected={selectedId === g.id}
            isCrit={critNodes.has(g.id)}
            arrival={result.arrivalTimes[g.id] ?? 0}
            slack={result.slack[g.id] ?? 0}
            accent={accent}
            onMouseDown={(e) => {
              e.stopPropagation();
              const p = toSvgCoords(e);
              setDrag({ id: g.id, offX: p.x - g.x, offY: p.y - g.y });
              onSelect(g.id);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (connectFromId && connectFromId !== g.id) {
                onFinishConnect(g.id);
              } else {
                onSelect(g.id);
              }
            }}
          />
        ))}
      </svg>

      {selectedId && (
        <GateInspector
          gate={gateById.get(selectedId)}
          arrival={result.arrivalTimes[selectedId] ?? 0}
          slack={result.slack[selectedId] ?? 0}
          isCrit={critNodes.has(selectedId)}
          accent={accent}
          onChangeDelay={(v) => onChangeDelay(selectedId, v)}
          onDelete={() => onDeleteGate(selectedId)}
          onStartConnect={() => onStartConnect(selectedId)}
          connectingFrom={connectFromId === selectedId}
          onClose={() => onSelect(null)}
        />
      )}
    </div>
  );
}

function GateNode({
  gate,
  selected,
  isCrit,
  arrival,
  accent,
  onMouseDown,
  onClick,
}) {
  const isIO = gate.type === "INPUT" || gate.type === "OUTPUT";
  const fill = isIO ? "#0d0f14" : "#13161d";
  const strokeColor = selected
    ? "#c9a84c"
    : isCrit
    ? accent
    : gate.type === "INPUT"
    ? accent
    : gate.type === "OUTPUT"
    ? "rgba(240,237,232,0.85)"
    : "rgba(240,237,232,0.25)";

  return (
    <g
      transform={`translate(${gate.x}, ${gate.y})`}
      onMouseDown={onMouseDown}
      onClick={onClick}
      style={{ cursor: "grab" }}
    >
      {/* Outer glow halo on the critical path */}
      {isCrit && (
        <rect
          x={-4}
          y={-4}
          width={GATE_W + 8}
          height={GATE_H + 8}
          rx={10}
          fill="none"
          stroke={accent}
          strokeWidth={0.8}
          opacity={0.35}
        />
      )}

      <rect
        width={GATE_W}
        height={GATE_H}
        rx={6}
        fill={fill}
        stroke={strokeColor}
        strokeWidth={selected ? 2 : 1.2}
      />

      <line
        x1={-8}
        y1={GATE_H / 2}
        x2={0}
        y2={GATE_H / 2}
        stroke="rgba(240,237,232,0.4)"
        strokeWidth={1.2}
      />
      <line
        x1={GATE_W}
        y1={GATE_H / 2}
        x2={GATE_W + 8}
        y2={GATE_H / 2}
        stroke="rgba(240,237,232,0.4)"
        strokeWidth={1.2}
      />

      <text
        x={GATE_W / 2}
        y={22}
        textAnchor="middle"
        fill="#f0ede8"
        fontSize="13"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
        fontWeight="500"
      >
        {gate.label}
      </text>
      <text
        x={GATE_W / 2}
        y={40}
        textAnchor="middle"
        fill={isCrit ? accent : "rgba(240,237,232,0.5)"}
        fontSize="10"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
        letterSpacing="1"
      >
        {gate.type}
      </text>

      <text
        x={GATE_W / 2}
        y={-8}
        textAnchor="middle"
        fill={isCrit ? accent : "rgba(240,237,232,0.55)"}
        fontSize="10"
        fontFamily="ui-monospace, Menlo, Consolas, monospace"
      >
        {arrival.toFixed(1)}ns
      </text>

      {!isIO && (
        <text
          x={GATE_W / 2}
          y={GATE_H + 16}
          textAnchor="middle"
          fill="rgba(240,237,232,0.35)"
          fontSize="10"
          fontFamily="ui-monospace, Menlo, Consolas, monospace"
        >
          δ{gate.delay}ns
        </text>
      )}
    </g>
  );
}

function GateInspector({
  gate,
  arrival,
  slack,
  isCrit,
  accent,
  onChangeDelay,
  onDelete,
  onStartConnect,
  connectingFrom,
  onClose,
}) {
  const isIO = gate.type === "INPUT" || gate.type === "OUTPUT";
  return (
    <div className="absolute top-4 right-4 w-[240px] bg-bgcard/95 backdrop-blur border border-white/10 p-4 shadow-xl rounded">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
          gate
        </div>
        <button
          onClick={onClose}
          className="text-textp/55 hover:text-textp text-xs"
        >
          ✕
        </button>
      </div>

      <div className="font-mono text-[20px] text-textp mb-1">{gate.label}</div>
      <div className="font-mono text-[11px] text-textp/55 tracking-widest mb-4">
        {gate.type}
      </div>

      {!isIO && (
        <div className="mb-4">
          <div className="text-[10px] uppercase tracking-widest3 text-textp/55 mb-1">
            delay (ns)
          </div>
          <input
            className="w-full font-mono text-sm bg-bgdark border border-white/10 px-2 py-1.5 rounded focus:outline-none focus:border-white/30"
            type="number"
            min={0}
            step={0.1}
            value={gate.delay}
            onChange={(e) => onChangeDelay(parseFloat(e.target.value) || 0)}
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 mb-4 text-[11px]">
        <div>
          <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
            arrival
          </div>
          <div
            className="font-mono text-[14px]"
            style={{ color: isCrit ? accent : "#f0ede8" }}
          >
            {arrival.toFixed(2)}ns
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
            slack
          </div>
          <div
            className="font-mono text-[14px]"
            style={{
              color: slack === 0 ? accent : slack < 0 ? "#e36b6b" : "#a8d5a2",
            }}
          >
            {slack.toFixed(2)}ns
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          onClick={onStartConnect}
          disabled={gate.type === "OUTPUT"}
          className="text-[12px] tracking-wide text-left py-2 px-3 border transition-colors rounded"
          style={
            connectingFrom
              ? { color: "#c9a84c", borderColor: "#c9a84c" }
              : gate.type === "OUTPUT"
              ? {
                  color: "rgba(240,237,232,0.25)",
                  borderColor: "rgba(255,255,255,0.06)",
                  cursor: "not-allowed",
                }
              : {
                  color: "rgba(240,237,232,0.6)",
                  borderColor: "rgba(255,255,255,0.12)",
                }
          }
        >
          {connectingFrom ? "click target gate…" : "connect →"}
        </button>
        <button
          onClick={onDelete}
          className="text-[12px] tracking-wide text-left py-2 px-3 border border-white/10 text-textp/55 hover:border-white/30 hover:text-textp transition-colors rounded"
        >
          delete
        </button>
      </div>
    </div>
  );
}

function anchorIn(g) {
  return { x: g.x - 8, y: g.y + GATE_H / 2 };
}
function anchorOut(g) {
  return { x: g.x + GATE_W + 8, y: g.y + GATE_H / 2 };
}
function bezier(a, b) {
  const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
  return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
}
