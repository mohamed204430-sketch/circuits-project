import { makeDSU } from "./unionFind.js";

// CMOS circuit simulator.
//
// The model is intentionally a *digital* CMOS abstraction: every net is in
// one of {HIGH, LOW, SHORT, FLOAT}. We don't model finite drive strength,
// transition times, or analog behaviour — the goal is to match what an
// undergraduate textbook says a CMOS gate computes for each input row.
//
// Pipeline per evaluation (one input combo):
//   1. Union-find every wired terminal into electrical "nets".
//   2. Seed: VDD-net = HIGH, GND-net = LOW, each INPUT-net = its bit.
//   3. Iteratively decide which transistors conduct. PMOS conducts when
//      its gate-net is LOW; NMOS conducts when its gate-net is HIGH.
//   4. BFS from VDD over conducting-PMOS source-drain edges → HIGH-driven
//      net set. BFS from GND over conducting-NMOS edges → LOW-driven.
//   5. Newly-driven nets feed back into transistor gate evaluations on
//      the next iteration; repeat until a fixed point (or hit a guard).
//   6. The OUTPUT net's classification:
//        in HIGH set only            → 1
//        in LOW set only             → 0
//        in both                     → SHORT (overlap is a real drive
//                                       contention — flagged "X")
//        in neither                  → FLOATING ("Z")

const TERM_VDD = "p";
const TERM_GND = "g";
const TERM_INPUT = "o";
const TERM_OUTPUT = "i";

const term = (id, t) => `${id}.${t}`;

// Build nets from the component+wire graph. Returns {netOf, netsByComp}.
//   netOf: Map("compId.term") → netId (string, the DSU representative)
//   netsByComp: Map(netId) → Set("compId.term")
export function buildNets(components, wires) {
  const dsu = makeDSU();
  for (const c of components) {
    if (c.type === "VDD") dsu.ensure(term(c.id, TERM_VDD));
    else if (c.type === "GND") dsu.ensure(term(c.id, TERM_GND));
    else if (c.type === "INPUT") dsu.ensure(term(c.id, TERM_INPUT));
    else if (c.type === "OUTPUT") dsu.ensure(term(c.id, TERM_OUTPUT));
    else if (c.type === "PMOS" || c.type === "NMOS") {
      dsu.ensure(term(c.id, "g"));
      dsu.ensure(term(c.id, "s"));
      dsu.ensure(term(c.id, "d"));
    }
  }
  for (const w of wires) {
    dsu.union(term(w.fromCompId, w.fromTerm), term(w.toCompId, w.toTerm));
  }
  const netOf = new Map();
  const netsByComp = new Map();
  for (const c of components) {
    const terms =
      c.type === "PMOS" || c.type === "NMOS"
        ? ["g", "s", "d"]
        : c.type === "VDD"
        ? [TERM_VDD]
        : c.type === "GND"
        ? [TERM_GND]
        : c.type === "INPUT"
        ? [TERM_INPUT]
        : c.type === "OUTPUT"
        ? [TERM_OUTPUT]
        : [];
    for (const t of terms) {
      const tk = term(c.id, t);
      const nid = dsu.find(tk);
      netOf.set(tk, nid);
      if (!netsByComp.has(nid)) netsByComp.set(nid, new Set());
      netsByComp.get(nid).add(tk);
    }
  }
  return { netOf, netsByComp };
}

// Single-input evaluation. Returns SimResult.
export function simulate(components, wires, inputBits) {
  const { netOf, netsByComp } = buildNets(components, wires);

  // Seeded nets and their driven-state sets.
  const highNets = new Set();
  const lowNets = new Set();
  // Net values: HIGH/LOW where known; missing = unresolved.
  const value = new Map();

  for (const c of components) {
    if (c.type === "VDD") {
      const n = netOf.get(term(c.id, TERM_VDD));
      highNets.add(n);
      value.set(n, "HIGH");
    } else if (c.type === "GND") {
      const n = netOf.get(term(c.id, TERM_GND));
      lowNets.add(n);
      value.set(n, "LOW");
    } else if (c.type === "INPUT") {
      const n = netOf.get(term(c.id, TERM_INPUT));
      const bit = inputBits[c.label];
      if (bit === 1) {
        highNets.add(n);
        value.set(n, "HIGH");
      } else if (bit === 0) {
        lowNets.add(n);
        value.set(n, "LOW");
      }
    }
  }

  const transistors = components.filter(
    (c) => c.type === "PMOS" || c.type === "NMOS",
  );

  const transistorState = new Map();
  // Iterative propagation. Each iteration:
  //   - decides each transistor's conduction state from current gate-net value
  //   - rebuilds the conduction adjacency for HIGH and LOW propagation
  //   - BFS from existing HIGH-set / LOW-set; any net first reached this round
  //     becomes a new known value (and can feed back into next iteration's
  //     gate-conduction decisions for transistors whose gates point here).
  let changed = true;
  let guard = 0;
  while (changed && guard < transistors.length + 4) {
    changed = false;
    guard++;

    // Conducting edges, derived from the latest known net values.
    const highEdges = new Map(); // netId → Set<netId>  (PMOS source-drain)
    const lowEdges = new Map(); // netId → Set<netId>  (NMOS source-drain)
    const addEdge = (m, a, b) => {
      if (!m.has(a)) m.set(a, new Set());
      if (!m.has(b)) m.set(b, new Set());
      m.get(a).add(b);
      m.get(b).add(a);
    };

    for (const t of transistors) {
      const gNet = netOf.get(term(t.id, "g"));
      const sNet = netOf.get(term(t.id, "s"));
      const dNet = netOf.get(term(t.id, "d"));
      const gVal = value.get(gNet);
      let conducts = false;
      if (t.type === "PMOS" && gVal === "LOW") conducts = true;
      if (t.type === "NMOS" && gVal === "HIGH") conducts = true;
      transistorState.set(t.id, conducts ? t.type : "OFF");
      if (!conducts) continue;
      if (t.type === "PMOS") addEdge(highEdges, sNet, dNet);
      else addEdge(lowEdges, sNet, dNet);
    }

    // BFS extension of HIGH set.
    const expand = (seedSet, edges) => {
      const queue = [...seedSet];
      const seen = new Set(seedSet);
      while (queue.length) {
        const cur = queue.shift();
        for (const nxt of edges.get(cur) ?? []) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            queue.push(nxt);
          }
        }
      }
      return seen;
    };

    const newHigh = expand(highNets, highEdges);
    const newLow = expand(lowNets, lowEdges);

    for (const n of newHigh) {
      if (!highNets.has(n)) {
        highNets.add(n);
        if (!value.has(n)) {
          value.set(n, "HIGH");
          changed = true;
        }
      }
    }
    for (const n of newLow) {
      if (!lowNets.has(n)) {
        lowNets.add(n);
        if (!value.has(n)) {
          value.set(n, "LOW");
          changed = true;
        }
      }
    }
  }

  // Find shorts: any net in both sets.
  const shortNets = [];
  for (const n of highNets) if (lowNets.has(n)) shortNets.push(n);

  // Output evaluation.
  const outputComps = components.filter((c) => c.type === "OUTPUT");
  let outVal = "Z";
  const floatingNets = [];
  for (const o of outputComps) {
    const n = netOf.get(term(o.id, TERM_OUTPUT));
    const isH = highNets.has(n);
    const isL = lowNets.has(n);
    if (isH && isL) outVal = "X";
    else if (isH) outVal = outVal === "Z" ? 1 : outVal;
    else if (isL) outVal = outVal === "Z" ? 0 : outVal;
    else floatingNets.push(n);
    // first OUTPUT wins for the headline value
    break;
  }
  // If first output is floating but not short, leave as "Z"
  if (outputComps.length > 0) {
    const n0 = netOf.get(term(outputComps[0].id, TERM_OUTPUT));
    if (highNets.has(n0) && lowNets.has(n0)) outVal = "X";
    else if (highNets.has(n0)) outVal = 1;
    else if (lowNets.has(n0)) outVal = 0;
    else outVal = "Z";
  }

  return {
    inputs: { ...inputBits },
    output: outVal,
    shortNets,
    floatingNets,
    highNets,
    lowNets,
    netOf,
    netsByComp,
    transistorState,
  };
}

// Generate a full truth table by simulating every 2^n input combo. Returns
// the table sorted by canonical binary order of the input vector.
export function buildTruthTable(components, wires) {
  const inputs = components
    .filter((c) => c.type === "INPUT")
    .sort((a, b) => a.label.localeCompare(b.label));
  const labels = inputs.map((i) => i.label);
  const n = labels.length;
  const rows = [];
  const outputLabel =
    components.find((c) => c.type === "OUTPUT")?.label ?? "Y";
  if (n === 0) return { inputLabels: labels, outputLabel, rows };
  for (let mask = 0; mask < 1 << n; mask++) {
    const bits = {};
    for (let i = 0; i < n; i++) {
      // Most-significant bit corresponds to first input alphabetically so
      // the row order matches a textbook truth table.
      bits[labels[i]] = (mask >> (n - 1 - i)) & 1;
    }
    const sim = simulate(components, wires, bits);
    rows.push({ inputs: bits, output: sim.output });
  }
  return { inputLabels: labels, outputLabel, rows };
}
