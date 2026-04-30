// Disjoint-set / union-find used by the net builder. Keys are arbitrary
// strings (we use `${componentId}.${terminalKey}`). Path compression on
// find, union-by-rank for amortized near-constant lookups.

export function makeDSU() {
  const parent = new Map();
  const rank = new Map();

  const ensure = (k) => {
    if (!parent.has(k)) {
      parent.set(k, k);
      rank.set(k, 0);
    }
  };

  const find = (k) => {
    ensure(k);
    let cur = k;
    while (parent.get(cur) !== cur) cur = parent.get(cur);
    let walk = k;
    while (parent.get(walk) !== cur) {
      const nxt = parent.get(walk);
      parent.set(walk, cur);
      walk = nxt;
    }
    return cur;
  };

  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return ra;
    const rkA = rank.get(ra);
    const rkB = rank.get(rb);
    if (rkA < rkB) {
      parent.set(ra, rb);
      return rb;
    }
    if (rkB < rkA) {
      parent.set(rb, ra);
      return ra;
    }
    parent.set(rb, ra);
    rank.set(ra, rkA + 1);
    return ra;
  };

  return { find, union, ensure, parent };
}
