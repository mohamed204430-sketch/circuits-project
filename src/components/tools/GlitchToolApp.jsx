import { useMemo, useState } from "react";

// Function under test: F = A·B + B'·C
// Static-1 hazard scenario: with A=1, C=1, toggling B from 1 to 0 should
// keep F=1 — but uneven gate delays can produce a transient 0 pulse on F.
// We sample every 100 ps over a 6 ns window. The pulse width equals the
// difference between the two reconvergent paths: |delayPath1 − delayPath2|.

const T_END = 6.0; // ns
const STEP = 0.1; // ns
const WIDTH = 600;
const HEIGHT = 240;
const TRACK_H = 36;

function computeWaveforms({ delayA, delayB, delayC }) {
  // B transitions 1 → 0 at t = 2.0 ns (input); the seen-by-gate copy is
  // delayed by delayB. delayA / delayC delay how long it takes the AND
  // and AND' branches to settle after their inputs change.
  const samples = [];
  for (let t = 0; t <= T_END + 1e-9; t += STEP) {
    samples.push({ t });
  }
  const a = 1; // constant
  const c = 1; // constant
  const tBflip = 2.0;
  const tBflipDelayed = tBflip + delayB;

  for (const s of samples) {
    // raw inputs at the gate inputs (after their wire delays)
    s.A = a;
    s.B = s.t < tBflipDelayed ? 1 : 0;
    s.C = c;
    s.Bprime = 1 - s.B;
    // Path 1: A·B settles delayA after both inputs are stable.
    s.AB = a && (s.t - delayA < tBflipDelayed ? 1 : 0);
    // Path 2: B'·C settles delayC after B flips. B' goes 0→1 at tBflipDelayed.
    s.BpC = s.t - delayC < tBflipDelayed ? 0 : 1;
    s.F = s.AB | s.BpC;
  }

  // Detect glitch window: the period where F = 0 between two regions of F = 1.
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

function plotTrace(samples, key, color, yOffset) {
  // Build a square-wave SVG path from the sample series.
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

export default function GlitchToolApp({ accent }) {
  const [delayA, setDelayA] = useState(0.4);
  const [delayB, setDelayB] = useState(0.6);
  const [delayC, setDelayC] = useState(1.4);

  const { samples, glitchStart, glitchEnd } = useMemo(
    () => computeWaveforms({ delayA, delayB, delayC }),
    [delayA, delayB, delayC],
  );
  const glitchWidth =
    glitchStart != null && glitchEnd != null ? glitchEnd - glitchStart : 0;

  const tracks = [
    { key: "A", label: "A", color: "rgba(240,237,232,0.55)" },
    { key: "B", label: "B (input)", color: "rgba(240,237,232,0.55)" },
    { key: "AB", label: "A·B", color: "rgba(240,237,232,0.7)" },
    { key: "BpC", label: "B'·C", color: "rgba(240,237,232,0.7)" },
    { key: "F", label: "F = A·B + B'·C", color: accent },
  ];

  return (
    <div className="grid md:grid-cols-[260px_1fr] gap-6">
      <div className="space-y-5">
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

      <div className="bg-bgcard rounded-lg p-4 overflow-hidden">
        <svg
          viewBox={`0 0 ${WIDTH + 100} ${HEIGHT + 20}`}
          className="w-full h-auto"
        >
          {/* glitch highlight */}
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
          {tracks.map((tr, i) => {
            const yOff = i * (TRACK_H + 6) + 4;
            return (
              <g key={tr.key}>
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
                {plotTrace(samples, tr.key, tr.color, yOff)}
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
