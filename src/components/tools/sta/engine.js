/**
 * Static Timing Analysis engine — ported from the reference TypeScript
 * implementation to JavaScript. Pure functions, no React, no DOM.
 *
 * Pipeline:
 *   1. Build adjacency lists (forward + reverse) and in-degree map.
 *   2. Kahn's algorithm → topological order (or bail on cycle).
 *   3. Forward traversal → arrival time per gate, recording the
 *      predecessor that dictated the max-arrival.
 *   4. Find the latest-arriving OUTPUT (or any gate if no OUTPUTs)
 *      → totalDelay = critical-path length.
 *   5. Backward traceback through `maxPred` → critical path node list.
 *   6. Slack[g] = totalDelay − arrivalTime[g]. Slack=0 ↔ on critical path.
 *
 * @typedef {"AND"|"OR"|"NOT"|"XOR"|"NAND"|"NOR"|"INPUT"|"OUTPUT"} GateType
 *
 * @typedef {object} Gate
 * @property {string} id
 * @property {GateType} type
 * @property {string} label
 * @property {number} delay   nanoseconds
 * @property {number} x
 * @property {number} y
 *
 * @typedef {object} Connection
 * @property {string} id
 * @property {string} fromGateId
 * @property {string} toGateId
 *
 * @typedef {object} STAResult
 * @property {Record<string, number>} arrivalTimes
 * @property {Record<string, number>} slack
 * @property {string[]} criticalPath
 * @property {number} totalDelay
 *
 * @param {Gate[]} gates
 * @param {Connection[]} connections
 * @returns {STAResult}
 */
export function runSTA(gates, connections) {
  const gateById = new Map();
  gates.forEach((g) => gateById.set(g.id, g));

  const adj = new Map(); // fromId -> [toId]
  const rev = new Map(); // toId   -> [fromId]
  const inDegree = new Map();

  gates.forEach((g) => {
    adj.set(g.id, []);
    rev.set(g.id, []);
    inDegree.set(g.id, 0);
  });

  connections.forEach((c) => {
    if (!gateById.has(c.fromGateId) || !gateById.has(c.toGateId)) return;
    adj.get(c.fromGateId).push(c.toGateId);
    rev.get(c.toGateId).push(c.fromGateId);
    inDegree.set(c.toGateId, (inDegree.get(c.toGateId) ?? 0) + 1);
  });

  // Kahn's topological sort.
  const queue = [];
  inDegree.forEach((deg, id) => {
    if (deg === 0) queue.push(id);
  });

  const topo = [];
  while (queue.length > 0) {
    const id = queue.shift();
    topo.push(id);
    for (const nxt of adj.get(id) ?? []) {
      const d = (inDegree.get(nxt) ?? 0) - 1;
      inDegree.set(nxt, d);
      if (d === 0) queue.push(nxt);
    }
  }

  // Cycle detected → bail with empty result so the UI can show no path.
  if (topo.length !== gates.length) {
    return {
      arrivalTimes: {},
      slack: {},
      criticalPath: [],
      totalDelay: 0,
    };
  }

  // Forward arrival-time DP.
  const arrivalTimes = {};
  const maxPred = {};

  topo.forEach((id) => {
    const gate = gateById.get(id);
    const preds = rev.get(id) ?? [];
    if (preds.length === 0) {
      arrivalTimes[id] = gate.delay;
      maxPred[id] = null;
    } else {
      let best = -Infinity;
      let bestPred = null;
      for (const p of preds) {
        const t = arrivalTimes[p] ?? 0;
        if (t > best) {
          best = t;
          bestPred = p;
        }
      }
      arrivalTimes[id] = best + gate.delay;
      maxPred[id] = bestPred;
    }
  });

  // Pick the latest OUTPUT (or any gate if no OUTPUTs are placed).
  const outputs = gates.filter((g) => g.type === "OUTPUT");
  let totalDelay = 0;
  let sinkId = null;

  const pool = outputs.length > 0 ? outputs : gates;
  for (const g of pool) {
    const t = arrivalTimes[g.id] ?? 0;
    if (t > totalDelay) {
      totalDelay = t;
      sinkId = g.id;
    }
  }

  // Backward traceback.
  const criticalPath = [];
  let cur = sinkId;
  const guard = new Set();
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    criticalPath.unshift(cur);
    cur = maxPred[cur] ?? null;
  }

  // Slack per gate.
  const slack = {};
  gates.forEach((g) => {
    slack[g.id] = totalDelay - (arrivalTimes[g.id] ?? 0);
  });

  return { arrivalTimes, slack, criticalPath, totalDelay };
}
