// Results column: total delay headline, critical-path chip strip, and a
// per-gate timing table sorted by arrival descending. Ported from the
// reference; restyled to use the host site's tokens and the tool's accent.

export default function ResultsPanel({ gates, result, accent }) {
  const gateById = new Map(gates.map((g) => [g.id, g]));
  const critSet = new Set(result.criticalPath);

  const sorted = [...gates].sort(
    (a, b) =>
      (result.arrivalTimes[b.id] ?? 0) - (result.arrivalTimes[a.id] ?? 0),
  );

  return (
    <aside
      className="w-[280px] shrink-0 bg-bgcard border-l border-white/10 flex flex-col"
      style={{ height: 680 }}
    >
      {/* Total delay headline */}
      <div className="px-5 pt-6 pb-5 border-b border-white/10">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
          total delay
        </div>
        <div className="flex items-baseline gap-1 mt-2">
          <span
            className="font-mono text-[32px] font-light"
            style={{ color: accent }}
          >
            {result.totalDelay.toFixed(2)}
          </span>
          <span className="font-mono text-textp/55 text-[13px]">ns</span>
        </div>
        <div className="mt-2 text-[11px] text-textp/55 leading-[1.5]">
          worst-case propagation through the circuit.
        </div>
      </div>

      {/* Critical path chip strip */}
      <div className="px-5 py-5 border-b border-white/10">
        <div
          className="text-[10px] uppercase tracking-widest3 mb-3"
          style={{ color: accent }}
        >
          critical path
        </div>
        {result.criticalPath.length === 0 ? (
          <div className="text-[12px] text-textp/55">—</div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
            {result.criticalPath.map((id, i) => {
              const g = gateById.get(id);
              if (!g) return null;
              return (
                <span key={id} className="flex items-center gap-1">
                  <span
                    className="font-mono text-[12px] bg-bgdark border border-white/10 px-2 py-0.5"
                    style={{ color: accent }}
                  >
                    {g.label}
                  </span>
                  {i < result.criticalPath.length - 1 && (
                    <span
                      className="text-[11px]"
                      style={{ color: accent }}
                    >
                      →
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-gate table */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-5 pt-5 pb-2 sticky top-0 bg-bgcard">
          <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
            per-gate analysis
          </div>
          <div className="mt-3 grid grid-cols-[1fr_60px_60px] text-[10px] text-textp/55 uppercase tracking-wider pb-2 border-b border-white/10">
            <span>gate</span>
            <span className="text-right">arrival</span>
            <span className="text-right">slack</span>
          </div>
        </div>

        <div className="px-5 pb-5">
          {sorted.map((g) => {
            const arr = result.arrivalTimes[g.id] ?? 0;
            const slk = result.slack[g.id] ?? 0;
            const isCrit = critSet.has(g.id);
            return (
              <div
                key={g.id}
                className="grid grid-cols-[1fr_60px_60px] py-2 text-[12px] border-b border-white/5"
                style={{ color: isCrit ? accent : "rgba(240,237,232,0.65)" }}
              >
                <span className="font-mono flex items-center gap-2">
                  {isCrit && <span style={{ color: accent }}>●</span>}
                  <span>{g.label}</span>
                  <span className="text-[10px] text-textp/45">{g.type}</span>
                </span>
                <span className="font-mono text-right">{arr.toFixed(2)}</span>
                <span
                  className="font-mono text-right"
                  style={{
                    color:
                      slk === 0 && isCrit
                        ? accent
                        : slk < 0
                        ? "#e36b6b"
                        : "#a8d5a2",
                  }}
                >
                  {slk.toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-5 py-3 border-t border-white/10 text-[10px] text-textp/55 leading-[1.5]">
        click any gate to inspect or edit its delay.
      </div>
    </aside>
  );
}
