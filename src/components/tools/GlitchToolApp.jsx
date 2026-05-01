import { useMemo, useState } from "react";

// ============================================================
// #SECTION 1 — CONSTANTS (the simulation settings)
// We test the function F = A·B + B'·C.
// With A=1, C=1, flipping B should keep F=1, but uneven gate
// delays can cause a tiny 0-pulse (a "glitch") on F.
// ============================================================
const T_END = 6.0; // total time in nanoseconds
const STEP = 0.1; // sample every 100 ps
const WIDTH = 600; // SVG width
const HEIGHT = 240; // SVG height
const TRACK_H = 36; // height of each waveform row

// ============================================================
// #SECTION 2 — THE SIMULATOR (THE BRAIN)
// Input  : the 3 delays the user set with the sliders
// Output : list of samples (one per 100 ps) + glitch start/end
// ============================================================
function computeWaveforms({ delayA, delayB, delayC }) {
  // #STEP A — build an empty time axis from t=0 to t=6ns, every 100ps
  const samples = [];
  for (let t = 0; t <= T_END + 1e-9; t += STEP) {
    samples.push({ t });
  }
  const a = 1; // A is held HIGH the whole time
  const c = 1; // C is held HIGH the whole time
  const tBflip = 2.0; // B flips 1→0 at t = 2 ns
  const tBflipDelayed = tBflip + delayB;

  // #STEP B — for every time point, work out the value of every signal
  for (const s of samples) {
    s.A = a;
    s.B = s.t < tBflipDelayed ? 1 : 0;
    s.C = c;
    s.Bprime = 1 - s.B;
    // Path 1 (A·B branch) — settles delayA after the inputs change
    s.AB = a && (s.t - delayA < tBflipDelayed ? 1 : 0);
    // Path 2 (B'·C branch) — settles delayC after B flips
    s.BpC = s.t - delayC < tBflipDelayed ? 0 : 1;
    // Final output: F = (A·B) OR (B'·C)
    s.F = s.AB | s.BpC;
  }

  // #STEP C — scan for a glitch (a moment where F drops to 0 then comes back to 1)
  let glitchStart = null;
  let glitchEnd = null;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i].F === 0 && i > 0 && samples[i - 1].F === 1) {
      glitchStart = samples[i].t;
    }
    if (
      glitchStart !== null &&
      glitchEnd === null &&
      samples[i].F === 1 &&
      i > 0 &&
      samples[i - 1].F === 0
    ) {
      glitchEnd = samples[i].t;
    }
  }
  return { samples, glitchStart, glitchEnd };
}

// ============================================================
// #SECTION 3 — DRAWING HELPER
// Turns a list of samples into one SVG square-wave path
// (the digital "step" line on each row of the chart).
// ============================================================
function plotTrace(samples, key, color, yOffset) {
  let d = "";
  let prev = null;
  for (const s of samples) {
    const x = (s.t / T_END) * WIDTH;
    const y = yOffset + (s[key] ? 0 : TRACK_H - 6);
    if (prev === null) {
      d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
    } else {
      d += ` L${x.toFixed(1)} ${prev.toFixed(1)} L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    prev = y;
  }
  return <path d={d} stroke={color} strokeWidth={1.6} fill="none" />;
}

// ============================================================
// #SECTION 4 — THE COMPONENT (the whole UI lives here)
// ============================================================
export default function GlitchToolApp({ accent }) {
  // #STATE — the 3 delays the user is dragging with the sliders
  const [delayA, setDelayA] = useState(0.4);
  const [delayB, setDelayB] = useState(0.6);
  const [delayC, setDelayC] = useState(1.4);

  // #SECTION 4A — RUN THE SIMULATOR every time a delay changes
  const { samples, glitchStart, glitchEnd } = useMemo(
    () => computeWaveforms({ delayA, delayB, delayC }),
    [delayA, delayB, delayC],
  );
  const glitchWidth =
    glitchStart != null && glitchEnd != null ? glitchEnd - glitchStart : 0;

  // #SECTION 4B — list of waveform rows we want to draw on the chart
  const tracks = [
    { key: "A", label: "A", color: "rgba(240,237,232,0.55)" },
    { key: "B", label: "B (input)", color: "rgba(240,237,232,0.55)" },
    { key: "AB", label: "A·B", color: "rgba(240,237,232,0.7)" },
    { key: "BpC", label: "B'·C", color: "rgba(240,237,232,0.7)" },
    { key: "F", label: "F = A·B + B'·C", color: accent },
  ];

  // ============================================================
  // #SECTION 4C — RENDERING (THE UI)
  // Layout: [ left = sliders + glitch info ] [ right = waveform chart ]
  // ============================================================
  return (
    <div className="grid md:grid-cols-[260px_1fr] gap-6">
      {/* #LEFT PANEL — controls + output info */}
      <div className="space-y-5">
        {/* #INPUT — three delay sliders the user can drag */}
        {[
          ["Delay A·B path", delayA, setDelayA],
          ["Delay B fanout", delayB, setDelayB],
          ["Delay B'·C path", delayC, setDelayC],
        ].map(([label, val, set]) => (
          <div key={label}>
            <div className="flex justify-between text-[10px] uppercase tracking-widest3 text-textp/60 mb-1">
              <span>{label}</span>
              <span className="font-mono" style={{ color: accent }}>
                {val.toFixed(2)} ns
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="2.5"
              step="0.1"
              value={val}
              onChange={(e) => set(parseFloat(e.target.value))}
              className="w-full"
              style={{ accentColor: accent }}
            />
          </div>
        ))}

        {/* #OUTPUT — did we find a glitch? if yes, how wide is the pulse? */}
        <div className="pt-3 border-t border-white/10 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-textp/60">Glitch detected</span>
            <span
              className="font-mono"
              style={{ color: glitchWidth > 0 ? "#e36b6b" : accent }}
            >
              {glitchWidth > 0 ? "yes" : "no"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-textp/60">Pulse width</span>
            <span className="font-mono" style={{ color: accent }}>
              {glitchWidth > 0 ? `${(glitchWidth * 1000).toFixed(0)} ps` : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* #RIGHT PANEL — the waveform chart drawn as one big SVG */}
      <div className="bg-bgcard rounded-lg p-4 overflow-hidden">
        <svg
          viewBox={`0 0 ${WIDTH + 100} ${HEIGHT + 20}`}
          className="w-full h-auto"
        >
          {/* #DRAWING — red box that highlights where the glitch lives */}
          {glitchStart != null && glitchEnd != null && (
            <rect
              x={(glitchStart / T_END) * WIDTH}
              y={0}
              width={((glitchEnd - glitchStart) / T_END) * WIDTH}
              height={HEIGHT}
              fill="#e36b6b"
              fillOpacity={0.18}
            />
          )}
          {/* #DRAWING — one row for each signal (A, B, A·B, B'·C, F) */}
          {tracks.map((tr, i) => {
            const yOff = i * (TRACK_H + 6) + 4;
            return (
              <g key={tr.key}>
                {/* baseline + top guide lines for this row */}
                <line
                  x1={0}
                  y1={yOff + TRACK_H - 6}
                  x2={WIDTH}
                  y2={yOff + TRACK_H - 6}
                  stroke="rgba(240,237,232,0.08)"
                  strokeWidth={1}
                />
                <line
                  x1={0}
                  y1={yOff}
                  x2={WIDTH}
                  y2={yOff}
                  stroke="rgba(240,237,232,0.08)"
                  strokeWidth={1}
                />
                {/* the actual square-wave for this signal */}
                {plotTrace(samples, tr.key, tr.color, yOff)}
                {/* the row's label on the right side */}
                <text
                  x={WIDTH + 10}
                  y={yOff + TRACK_H / 2 + 3}
                  fontSize="10"
                  fontFamily="ui-monospace, Menlo, Consolas, monospace"
                  fill={tr.color}
                >
                  {tr.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
