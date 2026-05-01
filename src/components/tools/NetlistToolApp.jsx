import { useMemo, useState } from "react";

// ============================================================
// #SECTION 1 — DEFAULT INPUT
// The example text shown in the textarea when the tool opens.
// ============================================================
const DEFAULT_NETLIST = `# One edge per line: source -> destination
# Comments start with #
A -> X
B -> X
B -> Y
C -> Y
X -> Z
Y -> Z
Z -> OUT`;

// ============================================================
// #SECTION 2 — PARSER (TEXT → GRAPH)
// Reads the user's text line by line and turns it into a graph:
//   adj    : node → list of neighbours
//   inDeg  : how many wires come INTO each node
//   outDeg : how many wires go OUT of each node
//   edges  : the raw list of [from, to] pairs
// ============================================================
function parseNetlist(text) {
  const edges = [];
  const adj = new Map();
  const inDeg = new Map();
  const outDeg = new Map();
  const ensure = (id) => {
    if (!adj.has(id)) {
      adj.set(id, []);
      inDeg.set(id, 0);
      outDeg.set(id, 0);
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z0-9_]+)\s*(?:->|→)\s*([A-Za-z0-9_]+)$/);
    if (!m) continue;
    const [, u, v] = m;
    ensure(u);
    ensure(v);
    adj.get(u).push(v);
    outDeg.set(u, outDeg.get(u) + 1);
    inDeg.set(v, inDeg.get(v) + 1);
    edges.push([u, v]);
  }
  return { adj, inDeg, outDeg, edges };
}

// ============================================================
// #SECTION 3 — LAYOUT (GRAPH → COLUMNS)
// Decides which column each node belongs to, so the drawing
// flows nicely left → right (inputs on the left, outputs on the right).
// Uses a topological sort (Kahn's algorithm).
// ============================================================
function layerize(adj, inDeg) {
  const order = [];
  const indeg = new Map(inDeg);
  const queue = [];
  for (const [k, v] of indeg) if (v === 0) queue.push(k);
  while (queue.length) {
    const id = queue.shift();
    order.push(id);
    for (const v of adj.get(id) || []) {
      indeg.set(v, indeg.get(v) - 1);
      if (indeg.get(v) === 0) queue.push(v);
    }
  }
  const layer = new Map(order.map((id) => [id, 0]));
  for (const id of order) {
    for (const v of adj.get(id) || []) {
      layer.set(v, Math.max(layer.get(v) ?? 0, layer.get(id) + 1));
    }
  }
  // group nodes by layer for vertical distribution
  const groups = new Map();
  for (const [id, l] of layer) {
    if (!groups.has(l)) groups.set(l, []);
    groups.get(l).push(id);
  }
  return { layer, groups };
}

// ============================================================
// #SECTION 4 — THE COMPONENT (the whole UI lives here)
// ============================================================
export default function NetlistToolApp({ accent }) {
  // #STATE — the text the user is typing in the textarea
  const [text, setText] = useState(DEFAULT_NETLIST);

  // ============================================================
  // #SECTION 4A — PIPELINE (input → graph → layout)
  // Re-runs every time the text changes.
  // ============================================================
  const { graph, layout } = useMemo(() => {
    const g = parseNetlist(text);
    const { layer, groups } = layerize(g.adj, g.inDeg);
    return { graph: g, layout: { layer, groups } };
  }, [text]);

  // ============================================================
  // #SECTION 4B — POSITIONS (assign x,y to every node)
  // Spread columns evenly horizontally, nodes evenly vertically.
  // ============================================================
  const cols = layout.groups.size;
  const colW = cols > 1 ? 540 / (cols - 1) : 0;
  const positions = new Map();
  for (const [l, ids] of layout.groups) {
    const sorted = [...ids].sort();
    sorted.forEach((id, i) => {
      const rowH = 220 / Math.max(1, sorted.length);
      positions.set(id, {
        x: 30 + l * colW,
        y: 30 + (i + 0.5) * rowH,
      });
    });
  }

  // ============================================================
  // #SECTION 4C — NODE LIST (combine info into one array for rendering)
  // ============================================================
  const nodes = [...positions.keys()].map((id) => ({
    id,
    fanIn: graph.inDeg.get(id),
    fanOut: graph.outDeg.get(id),
    ...positions.get(id),
  }));

  const maxFanOut = nodes.reduce((m, n) => Math.max(m, n.fanOut), 0);

  // ============================================================
  // #SECTION 4D — RENDERING (THE UI)
  // Layout: [ left = textarea + counters ] [ right = graph drawing ]
  // ============================================================
  return (
    <div className="grid md:grid-cols-[260px_1fr] gap-6">
      {/* #LEFT PANEL — input + output stats */}
      <div className="space-y-4">
        {/* #INPUT — the textarea where the user types the netlist */}
        <div>
          <label className="block text-[10px] uppercase tracking-widest3 text-textp/60 mb-2">
            Netlist
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full h-56 bg-bgcard text-textp/90 font-mono text-xs p-3 rounded border border-white/10 resize-none focus:outline-none focus:border-white/30"
            spellCheck={false}
          />
        </div>

        {/* #OUTPUT — counters showing nodes / edges / max fan-out */}
        <div className="text-sm space-y-1.5 pt-3 border-t border-white/10">
          <div className="flex justify-between">
            <span className="text-textp/60">Nodes</span>
            <span className="font-mono" style={{ color: accent }}>
              {nodes.length}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-textp/60">Edges</span>
            <span className="font-mono" style={{ color: accent }}>
              {graph.edges.length}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-textp/60">Max fan-out</span>
            <span className="font-mono" style={{ color: accent }}>
              {maxFanOut}
            </span>
          </div>
        </div>
      </div>

      {/* #RIGHT PANEL — the graph drawn as SVG */}
      <div className="bg-bgcard rounded-lg p-3 overflow-hidden">
        <svg viewBox="0 0 600 280" className="w-full h-auto">
          {/* #DRAWING — wires (edges) drawn first so nodes sit on top */}
          {graph.edges.map(([u, v], i) => {
            const a = positions.get(u);
            const b = positions.get(v);
            if (!a || !b) return null;
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={accent}
                strokeOpacity={0.5}
                strokeWidth={1.2}
              />
            );
          })}
          {/* #DRAWING — nodes (circles + labels) drawn on top of the wires */}
          {nodes.map((n) => (
            <g key={n.id}>
              <circle
                cx={n.x}
                cy={n.y}
                r={n.fanIn === 0 ? 7 : n.fanOut === 0 ? 7 : 11}
                fill="rgba(13,15,20,0.85)"
                stroke={accent}
                strokeWidth={1.6}
              />
              <text
                x={n.x}
                y={n.y - 18}
                textAnchor="middle"
                fontSize="10"
                fontFamily="ui-monospace, Menlo, Consolas, monospace"
                fill="rgba(240,237,232,0.85)"
              >
                {n.id}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
