import { useMemo, useState } from "react";

// ============================================================
// #SECTION 1 — CONSTANTS / GRID LAYOUT
// This section defines how the K-Map grid is arranged.
// Gray-code ordering makes adjacent cells differ by one bit.
// ============================================================
const ROW_GRAY = [0, 1, 3, 2]; // AB rows
const COL_GRAY = [0, 1, 3, 2]; // CD columns

// #HELPER — converts a (row, col) position into a minterm index 0..15
function minterm(r, c) {
  return (ROW_GRAY[r] << 2) | COL_GRAY[c];
}

// #HELPER — counts how many bits are set in a number (used by Quine–McCluskey)
const popcount = (x) => {
  let c = 0;
  while (x) {
    c += x & 1;
    x >>= 1;
  }
  return c;
};

// ============================================================
// #SECTION 2 — THE CORE LOGIC (THE BRAIN)
// This is the section that actually solves the K-Map.
// Input  : list of minterms that equal 1
// Output : { primes, cover, expression } — the simplified formula
// Algorithm: Quine–McCluskey + essential-prime + greedy cover
// ============================================================
function minimize(onSet) {
  // #EDGE-CASES — empty grid → F = 0 ; full grid → F = 1
  if (onSet.length === 0) return { primes: [], cover: [], expression: "0" };
  if (onSet.length === 16) return { primes: [], cover: [], expression: "1" };

  // #STEP A — start with each minterm as its own term (no don't-cares)
  let current = onSet.map((m) => ({ val: m, mask: 0, covers: new Set([m]) }));
  const primes = [];

  // #STEP B — repeatedly merge pairs that differ by exactly one bit
  //           until nothing more can be merged → those are PRIME IMPLICANTS
  while (true) {
    const used = new Set();
    const next = [];
    for (let i = 0; i < current.length; i++) {
      for (let j = i + 1; j < current.length; j++) {
        if (current[i].mask !== current[j].mask) continue;
        const xor = current[i].val ^ current[j].val;
        if (popcount(xor) !== 1) continue;
        used.add(i);
        used.add(j);
        const merged = {
          val: current[i].val & current[j].val,
          mask: current[i].mask | xor,
          covers: new Set([...current[i].covers, ...current[j].covers]),
        };
        const dupe = next.find(
          (t) => t.val === merged.val && t.mask === merged.mask,
        );
        if (!dupe) next.push(merged);
      }
    }
    for (let i = 0; i < current.length; i++) {
      if (!used.has(i)) {
        const dupe = primes.find(
          (t) => t.val === current[i].val && t.mask === current[i].mask,
        );
        if (!dupe) primes.push(current[i]);
      }
    }
    if (next.length === 0) break;
    current = next;
  }

  // #STEP C — pick the minimum subset of primes that covers every minterm
  //           (essentials first, then greedy for what's left)
  const cover = [];
  const remaining = new Set(onSet);

  // #STEP C1 — ESSENTIAL PRIMES: any minterm covered by only one prime
  //            forces that prime into the final answer
  for (const m of onSet) {
    const covering = primes.filter((p) => p.covers.has(m));
    if (covering.length === 1) {
      const p = covering[0];
      if (!cover.includes(p)) cover.push(p);
      for (const x of p.covers) remaining.delete(x);
    }
  }
  // #STEP C2 — GREEDY: keep picking the prime that covers the most leftovers
  while (remaining.size > 0) {
    let best = null;
    let bestCount = -1;
    for (const p of primes) {
      if (cover.includes(p)) continue;
      let c = 0;
      for (const m of p.covers) if (remaining.has(m)) c++;
      if (c > bestCount) {
        best = p;
        bestCount = c;
      }
    }
    if (!best) break;
    cover.push(best);
    for (const x of best.covers) remaining.delete(x);
  }

  // #STEP D — turn each chosen prime into a readable term like "AB'C"
  const VARS = ["A", "B", "C", "D"];
  const renderTerm = (t) => {
    if (t.mask === 0b1111) return "1";
    let s = "";
    for (let i = 0; i < 4; i++) {
      const bit = 1 << (3 - i);
      if (t.mask & bit) continue;
      s += t.val & bit ? VARS[i] : VARS[i] + "'";
    }
    return s;
  };
  // #STEP E — join all the terms with "+" → the final Sum-of-Products
  const expression = cover.map(renderTerm).join(" + ") || "0";
  return { primes, cover, expression };
}

// ============================================================
// #SECTION 3 — PRESETS (READY-MADE INPUTS)
// Quick examples the user can pick from instead of clicking cells.
// ============================================================
const PRESETS = {
  custom: { label: "Custom", set: [] },
  xor4: {
    label: "XOR ⊕",
    set: [1, 2, 4, 7, 8, 11, 13, 14],
  },
  majority: {
    label: "Majority of 4",
    set: [7, 11, 13, 14, 15],
  },
  parity: {
    label: "Even parity",
    set: [0, 3, 5, 6, 9, 10, 12, 15],
  },
};

// ============================================================
// #SECTION 4 — THE COMPONENT (the whole UI lives here)
// ============================================================
export default function KMapToolApp({ accent }) {
  // #STATE — what the user is currently doing
  const [presetKey, setPresetKey] = useState("xor4");
  const [grid, setGrid] = useState(() => {
    const init = Array.from({ length: 4 }, () => Array(4).fill(0));
    for (const m of PRESETS.xor4.set) {
      const r = ROW_GRAY.indexOf(m >> 2);
      const c = COL_GRAY.indexOf(m & 0b11);
      init[r][c] = 1;
    }
    return init;
  });

  // ============================================================
  // #SECTION 4A — INPUT PROCESSING
  // Reads the grid the user clicked on and turns it into a list
  // of minterms (the "1" cells) ready for the solver.
  // ============================================================
  const onSet = useMemo(() => {
    const list = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c]) list.push(minterm(r, c));
      }
    }
    return list;
  }, [grid]);

  // ============================================================
  // #SECTION 4B — RUNNING THE SOLVER
  // Sends the input to minimize() and gets back the final answer.
  // ============================================================
  const { cover, expression } = useMemo(() => minimize(onSet), [onSet]);

  // ============================================================
  // #SECTION 4C — USER ACTIONS (event handlers)
  // toggle()      → flip a cell 0↔1 when the user clicks it
  // applyPreset() → load one of the ready-made examples
  // ============================================================
  const toggle = (r, c) => {
    setGrid((g) => g.map((row, rr) =>
      row.map((v, cc) => (rr === r && cc === c ? (v ? 0 : 1) : v)),
    ));
    setPresetKey("custom");
  };

  const applyPreset = (key) => {
    setPresetKey(key);
    const next = Array.from({ length: 4 }, () => Array(4).fill(0));
    for (const m of PRESETS[key].set) {
      const r = ROW_GRAY.indexOf(m >> 2);
      const c = COL_GRAY.indexOf(m & 0b11);
      next[r][c] = 1;
    }
    setGrid(next);
  };

  const cellSize = 56;
  const labelOff = 24;

  // ============================================================
  // #SECTION 4D — RENDERING (THE UI)
  // Layout: [ left panel = controls + output ] [ right panel = the K-Map drawing ]
  // ============================================================
  return (
    <div className="grid md:grid-cols-[260px_1fr] gap-6">
      {/* #LEFT PANEL — controls + output text */}
      <div className="space-y-4">
        {/* #INPUT — preset buttons (XOR, Majority, Parity, Custom) */}
        <div>
          <label className="block text-[10px] uppercase tracking-widest3 text-textp/60 mb-2">
            Preset
          </label>
          <div className="grid grid-cols-2 gap-1">
            {Object.entries(PRESETS).map(([key, p]) => (
              <button
                key={key}
                onClick={() => applyPreset(key)}
                className="px-2 py-2 rounded text-[11px] uppercase tracking-widest2 border"
                style={
                  key === presetKey
                    ? { color: accent, borderColor: accent }
                    : {
                        color: "rgba(240,237,232,0.6)",
                        borderColor: "rgba(255,255,255,0.12)",
                      }
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* #OUTPUT — counters + the simplified Boolean expression F(A,B,C,D) */}
        <div className="pt-3 border-t border-white/10 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-textp/60">Minterms</span>
            <span className="font-mono" style={{ color: accent }}>
              {onSet.length}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-textp/60">Implicants</span>
            <span className="font-mono" style={{ color: accent }}>
              {cover.length}
            </span>
          </div>
          <div className="pt-2">
            <div className="text-[10px] uppercase tracking-widest3 text-textp/60 mb-1">
              F(A,B,C,D) =
            </div>
            <div
              className="font-serif italic text-base break-words"
              style={{ color: accent }}
            >
              {expression}
            </div>
          </div>
        </div>
      </div>

      {/* #RIGHT PANEL — the K-Map itself, drawn as one big SVG */}
      <div className="bg-bgcard rounded-lg p-4 overflow-hidden flex justify-center">
        <svg
          viewBox={`0 0 ${labelOff + cellSize * 4 + 20} ${labelOff + cellSize * 4 + 30}`}
          className="w-full max-w-md h-auto"
        >
          {/* #DRAWING — top label "CD →" */}
          <text
            x={labelOff + cellSize * 2}
            y={14}
            textAnchor="middle"
            fontSize="10"
            fill="rgba(240,237,232,0.6)"
            fontFamily="ui-monospace, Menlo, Consolas, monospace"
          >
            CD →
          </text>
          {/* #DRAWING — column headers (CD bits in Gray code) */}
          {COL_GRAY.map((g, c) => (
            <text
              key={c}
              x={labelOff + c * cellSize + cellSize / 2}
              y={labelOff - 4}
              textAnchor="middle"
              fontSize="10"
              fill="rgba(240,237,232,0.7)"
              fontFamily="ui-monospace, Menlo, Consolas, monospace"
            >
              {g.toString(2).padStart(2, "0")}
            </text>
          ))}
          {/* #DRAWING — left label "AB ↓" (rotated -90°) */}
          <text
            x={10}
            y={labelOff + cellSize * 2}
            textAnchor="middle"
            fontSize="10"
            fill="rgba(240,237,232,0.6)"
            fontFamily="ui-monospace, Menlo, Consolas, monospace"
            transform={`rotate(-90 10 ${labelOff + cellSize * 2})`}
          >
            AB ↓
          </text>
          {/* #DRAWING — row headers (AB bits in Gray code) */}
          {ROW_GRAY.map((g, r) => (
            <text
              key={r}
              x={labelOff - 6}
              y={labelOff + r * cellSize + cellSize / 2 + 4}
              textAnchor="end"
              fontSize="10"
              fill="rgba(240,237,232,0.7)"
              fontFamily="ui-monospace, Menlo, Consolas, monospace"
            >
              {g.toString(2).padStart(2, "0")}
            </text>
          ))}
          {/* ============================================================
              #DRAWING — THE 16 CELLS (this is the actual K-Map)
              For every cell:
              - draw a rectangle (highlighted if it's part of the answer)
              - draw the value 0 or 1 in the middle
              - draw a tiny "m{index}" tag in the corner
              - clicking the cell flips it (calls toggle)
              ============================================================ */}
          {grid.map((row, r) =>
            row.map((v, c) => {
              const m = minterm(r, c);
              const inCover = cover.some((p) => p.covers.has(m));
              return (
                <g key={`${r}-${c}`}>
                  {/* #INPUT — clickable rectangle (the user toggles cells here) */}
                  <rect
                    x={labelOff + c * cellSize}
                    y={labelOff + r * cellSize}
                    width={cellSize}
                    height={cellSize}
                    fill={v && inCover ? accent : "transparent"}
                    fillOpacity={v && inCover ? 0.22 : 0}
                    stroke="rgba(240,237,232,0.18)"
                    strokeWidth={1}
                    onClick={() => toggle(r, c)}
                    style={{ cursor: "pointer" }}
                  />
                  {/* #DRAWING — the big 0/1 in the middle of the cell */}
                  <text
                    x={labelOff + c * cellSize + cellSize / 2}
                    y={labelOff + r * cellSize + cellSize / 2 + 6}
                    textAnchor="middle"
                    fontSize="16"
                    fontFamily="ui-monospace, Menlo, Consolas, monospace"
                    fill={v ? accent : "rgba(240,237,232,0.4)"}
                    pointerEvents="none"
                  >
                    {v}
                  </text>
                  {/* #DRAWING — small minterm index "m0..m15" in the corner */}
                  <text
                    x={labelOff + c * cellSize + 4}
                    y={labelOff + r * cellSize + 12}
                    fontSize="8"
                    fontFamily="ui-monospace, Menlo, Consolas, monospace"
                    fill="rgba(240,237,232,0.35)"
                    pointerEvents="none"
                  >
                    m{m}
                  </text>
                </g>
              );
            }),
          )}
        </svg>
      </div>
    </div>
  );
}
