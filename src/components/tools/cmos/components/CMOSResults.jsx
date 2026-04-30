// Right-side results panel — gate identification headline, the live truth
// table with the active row highlighted, error/warning lists, and CMOS
// design statistics.

export default function CMOSResults({
  gateId,
  truthTable,
  currentInputs,
  simulation,
  components,
  isComplementary,
  accent,
}) {
  const pCount = components.filter((c) => c.type === "PMOS").length;
  const nCount = components.filter((c) => c.type === "NMOS").length;
  const inputCount = components.filter((c) => c.type === "INPUT").length;
  const outputCount = components.filter((c) => c.type === "OUTPUT").length;
  const wireCount = simulation?.wireCount ?? 0;

  const activeKey = JSON.stringify(currentInputs ?? {});
  const errors = collectErrors(simulation, components);

  return (
    <aside
      className="w-[320px] shrink-0 bg-bgcard border-l border-white/10 flex flex-col"
      style={{ height: 680 }}
    >
      {/* Identification headline */}
      <div className="px-5 pt-6 pb-5 border-b border-white/10">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
          identified gate
        </div>
        <div
          className="mt-2 font-serif italic text-[24px] leading-tight"
          style={{ color: accent }}
        >
          {gateId.name}
        </div>
        <div className="mt-2 font-mono text-[12px] text-textp/75 break-words">
          {gateId.expression}
        </div>
      </div>

      {/* Truth table */}
      <div className="border-b border-white/10">
        <div className="px-5 pt-4 pb-2 sticky top-0 bg-bgcard">
          <div className="text-[10px] uppercase tracking-widest3 text-textp/55">
            truth table
          </div>
        </div>
        <div className="px-5 pb-3 max-h-[210px] overflow-y-auto">
          {truthTable.inputLabels.length === 0 ? (
            <div className="text-[12px] text-textp/55">— no inputs —</div>
          ) : (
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
                {truthTable.rows.map((r, i) => {
                  const rowKey = JSON.stringify(r.inputs);
                  const isActive = rowKey === activeKey;
                  const out = r.output;
                  const outColor =
                    out === 1
                      ? accent
                      : out === 0
                      ? "rgba(240,237,232,0.85)"
                      : out === "X"
                      ? "#e36b6b"
                      : "rgba(240,237,232,0.45)";
                  return (
                    <tr
                      key={i}
                      style={{
                        background: isActive
                          ? "rgba(240,237,232,0.06)"
                          : "transparent",
                      }}
                    >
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
                        style={{ color: outColor }}
                      >
                        {out}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Errors / warnings */}
      <div className="border-b border-white/10 px-5 py-4">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55 mb-2">
          diagnostics
        </div>
        {errors.length === 0 ? (
          <div
            className="text-[12px] font-mono"
            style={{ color: accent }}
          >
            ✓ no faults detected
          </div>
        ) : (
          <ul className="space-y-1">
            {errors.map((e, i) => (
              <li
                key={i}
                className="text-[11px] leading-tight"
                style={{ color: e.kind === "error" ? "#e36b6b" : "#c9a84c" }}
              >
                <span className="font-mono">
                  {e.kind === "error" ? "ERR" : "WRN"}
                </span>
                {"  "}
                <span className="text-textp/85">{e.msg}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Stats */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55 mb-2">
          design stats
        </div>
        <Stat label="PMOS" value={pCount} />
        <Stat label="NMOS" value={nCount} />
        <Stat label="Inputs" value={inputCount} />
        <Stat label="Outputs" value={outputCount} />
        <Stat label="Wires" value={wireCount} />
        <Stat
          label="Complementary"
          value={isComplementary ? "yes" : "no"}
          good={isComplementary}
          accent={accent}
        />
      </div>

      <div className="px-5 py-3 border-t border-white/10 text-[10px] text-textp/55 leading-[1.5]">
        click a terminal to start a wire · click the second terminal to
        close it · click a wire to delete.
      </div>
    </aside>
  );
}

function Stat({ label, value, good, accent }) {
  return (
    <div className="flex items-center justify-between py-1 text-[12px]">
      <span className="text-textp/65">{label}</span>
      <span
        className="font-mono"
        style={{
          color:
            good === undefined
              ? "rgba(240,237,232,0.85)"
              : good
              ? accent
              : "#e36b6b",
        }}
      >
        {value}
      </span>
    </div>
  );
}

function collectErrors(simulation, components) {
  const out = [];
  if (!simulation) return out;
  if (simulation.shortNets.length > 0) {
    out.push({
      kind: "error",
      msg: `Short circuit on ${simulation.shortNets.length} net(s) — VDD and GND drive the same node simultaneously.`,
    });
  }
  if (simulation.output === "Z") {
    out.push({
      kind: "warning",
      msg: "Output is floating — no conducting path from VDD or GND for this input combination.",
    });
  }
  // Unconnected transistor terminals: pin terminals that ended up in a
  // single-terminal net.
  const compTerminals = new Map();
  for (const c of components) {
    if (c.type === "PMOS" || c.type === "NMOS") {
      compTerminals.set(c.id, ["g", "s", "d"]);
    }
  }
  let unconnected = 0;
  for (const [cid, terms] of compTerminals) {
    for (const t of terms) {
      const k = `${cid}.${t}`;
      const nid = simulation.netOf.get(k);
      if (nid && simulation.netsByComp.get(nid)?.size === 1) {
        unconnected++;
      }
    }
  }
  if (unconnected > 0) {
    out.push({
      kind: "warning",
      msg: `${unconnected} transistor terminal(s) are unconnected — wire them up to participate in the network.`,
    });
  }
  return out;
}
