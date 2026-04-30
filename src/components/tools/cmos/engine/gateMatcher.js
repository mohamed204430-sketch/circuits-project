// Pattern-match a generated truth table against the canonical truth tables
// of well-known logic gates. Returns the gate's name + its Boolean
// expression, or "Custom" if no match.
//
// The match key is the output column read in the canonical ordering used
// by buildTruthTable (most-significant input first, ascending mask). We
// build the key as a bit-string like "0001" (NAND-like, last row=0) and
// compare it to a precomputed dictionary of known gates.

const KNOWN = (() => {
  const make = (n, fn) => {
    let s = "";
    for (let mask = 0; mask < 1 << n; mask++) {
      const bits = [];
      for (let i = 0; i < n; i++) bits.push((mask >> (n - 1 - i)) & 1);
      s += fn(bits) ? "1" : "0";
    }
    return s;
  };

  const list = [];
  // 1-input
  list.push({
    n: 1,
    name: "BUFFER",
    expr: (lbls) => `${lbls[0]}`,
    key: make(1, ([a]) => a === 1),
  });
  list.push({
    n: 1,
    name: "NOT",
    expr: (lbls) => `¬${lbls[0]}`,
    key: make(1, ([a]) => a === 0),
  });
  list.push({
    n: 1,
    name: "TIE-0",
    expr: () => `0`,
    key: make(1, () => false),
  });
  list.push({
    n: 1,
    name: "TIE-1",
    expr: () => `1`,
    key: make(1, () => true),
  });

  // 2-input
  list.push({
    n: 2,
    name: "AND",
    expr: (l) => `${l[0]}·${l[1]}`,
    key: make(2, ([a, b]) => a === 1 && b === 1),
  });
  list.push({
    n: 2,
    name: "NAND",
    expr: (l) => `¬(${l[0]}·${l[1]})`,
    key: make(2, ([a, b]) => !(a === 1 && b === 1)),
  });
  list.push({
    n: 2,
    name: "OR",
    expr: (l) => `${l[0]}+${l[1]}`,
    key: make(2, ([a, b]) => a === 1 || b === 1),
  });
  list.push({
    n: 2,
    name: "NOR",
    expr: (l) => `¬(${l[0]}+${l[1]})`,
    key: make(2, ([a, b]) => !(a === 1 || b === 1)),
  });
  list.push({
    n: 2,
    name: "XOR",
    expr: (l) => `${l[0]}⊕${l[1]}`,
    key: make(2, ([a, b]) => a !== b),
  });
  list.push({
    n: 2,
    name: "XNOR",
    expr: (l) => `${l[0]}⊙${l[1]}`,
    key: make(2, ([a, b]) => a === b),
  });

  // 3-input AND/OR/NAND/NOR families
  list.push({
    n: 3,
    name: "AND-3",
    expr: (l) => `${l[0]}·${l[1]}·${l[2]}`,
    key: make(3, (b) => b.every((x) => x === 1)),
  });
  list.push({
    n: 3,
    name: "NAND-3",
    expr: (l) => `¬(${l[0]}·${l[1]}·${l[2]})`,
    key: make(3, (b) => !b.every((x) => x === 1)),
  });
  list.push({
    n: 3,
    name: "OR-3",
    expr: (l) => `${l[0]}+${l[1]}+${l[2]}`,
    key: make(3, (b) => b.some((x) => x === 1)),
  });
  list.push({
    n: 3,
    name: "NOR-3",
    expr: (l) => `¬(${l[0]}+${l[1]}+${l[2]})`,
    key: make(3, (b) => !b.some((x) => x === 1)),
  });
  // 2:1 MUX with select=S, data=A, alternate=B. Convention used by the
  // sample circuit: when S=1 the output follows A; when S=0 it follows B.
  // Inputs are alphabetised (A,B,S) so labels[0]=A, [1]=B, [2]=S → keys
  // (a,b,c) below correspond to (A,B,S) reading MSB first.
  list.push({
    n: 3,
    name: "MUX 2:1",
    expr: (l) => `${l[2]} ? ${l[0]} : ${l[1]}`,
    key: make(3, ([a, b, c]) => (c === 1 ? a === 1 : b === 1)),
  });

  // 4-input AND/OR
  list.push({
    n: 4,
    name: "AND-4",
    expr: (l) => l.join("·"),
    key: make(4, (b) => b.every((x) => x === 1)),
  });
  list.push({
    n: 4,
    name: "NAND-4",
    expr: (l) => `¬(${l.join("·")})`,
    key: make(4, (b) => !b.every((x) => x === 1)),
  });
  list.push({
    n: 4,
    name: "OR-4",
    expr: (l) => l.join("+"),
    key: make(4, (b) => b.some((x) => x === 1)),
  });
  list.push({
    n: 4,
    name: "NOR-4",
    expr: (l) => `¬(${l.join("+")})`,
    key: make(4, (b) => !b.some((x) => x === 1)),
  });

  return list;
})();

// Generate a SOP (sum-of-products) expression as a fallback for circuits
// that don't match any canonical gate. Compact for small input counts.
function sopExpression(table, labels) {
  const ones = table.rows.filter((r) => r.output === 1);
  if (ones.length === 0) return "0";
  if (ones.length === table.rows.length) return "1";
  const terms = ones.map((r) => {
    return labels
      .map((l) => (r.inputs[l] === 1 ? l : `¬${l}`))
      .join("·");
  });
  return terms.join(" + ");
}

export function identifyGate(truthTable) {
  const labels = truthTable.inputLabels;
  const n = labels.length;
  if (n === 0) {
    return {
      name: "—",
      expression: "no inputs",
      isComplementary: false,
      knownPattern: false,
    };
  }
  const hasShort = truthTable.rows.some((r) => r.output === "X");
  const hasFloat = truthTable.rows.some((r) => r.output === "Z");
  if (hasShort) {
    return {
      name: "Invalid",
      expression: "short circuit on at least one input row",
      isComplementary: false,
      knownPattern: false,
    };
  }
  if (hasFloat) {
    // Pass / transmission network: some rows leave the output undriven on
    // purpose. Don't call this "invalid" — describe what it is.
    const driven = truthTable.rows.filter((r) => r.output !== "Z").length;
    return {
      name: "Pass network",
      expression: `output is gated — driven on ${driven} of ${truthTable.rows.length} rows`,
      isComplementary: false,
      knownPattern: false,
    };
  }
  const key = truthTable.rows.map((r) => r.output.toString()).join("");
  for (const g of KNOWN) {
    if (g.n === n && g.key === key) {
      return {
        name: g.name,
        expression: `${truthTable.outputLabel} = ${g.expr(labels)}`,
        isComplementary: true,
        knownPattern: true,
      };
    }
  }
  return {
    name: "Custom function",
    expression: `${truthTable.outputLabel} = ${sopExpression(truthTable, labels)}`,
    isComplementary: false,
    knownPattern: false,
  };
}

import { buildNets } from "./cmos.js";

// "Complementary" sanity check: every PMOS in the pull-up network should be
// mirrored by an NMOS in the pull-down network with the same gate input.
// Very loose check — just compares the multisets of {type, gateInputLabel}.
export function isComplementary(components, wires) {
  const { netOf } = buildNets(components, wires);
  const inputLabelOfNet = new Map();
  for (const c of components) {
    if (c.type === "INPUT") {
      const n = netOf.get(`${c.id}.o`);
      inputLabelOfNet.set(n, c.label);
    }
  }
  const pmosLabels = [];
  const nmosLabels = [];
  for (const c of components) {
    if (c.type === "PMOS" || c.type === "NMOS") {
      const gNet = netOf.get(`${c.id}.g`);
      const lab = inputLabelOfNet.get(gNet);
      if (!lab) continue;
      (c.type === "PMOS" ? pmosLabels : nmosLabels).push(lab);
    }
  }
  pmosLabels.sort();
  nmosLabels.sort();
  if (pmosLabels.length === 0 || nmosLabels.length === 0) return false;
  if (pmosLabels.length !== nmosLabels.length) return false;
  for (let i = 0; i < pmosLabels.length; i++) {
    if (pmosLabels[i] !== nmosLabels[i]) return false;
  }
  return true;
}

