// Walk two d3-hierarchy AST trees in lockstep, returning the set of node
// ids on each side that differ STRUCTURALLY from the parallel position
// in the other tree. "Structure" here means:
//
//   - Type matters (operator vs number vs variable)
//   - Operator symbol matters (+ vs * is a different shape)
//   - Literal values DON'T matter (2 vs 5 at a leaf position is the
//     same shape; both are number leaves)
//   - Variable names DON'T matter (a vs x at a leaf position is the
//     same shape; both are variable leaves)
//   - Arity / missing children mark every absent node as "different"
//
// This is what makes "2 + 3" vs "5 + 7" a zero-diff comparison and
// "2 + 3 * 4" vs "(2 + 3) * 4" a full-diff comparison.

function isStructurallyEqual(a, b) {
  if (a.type !== b.type) return false;
  if (a.type === "operator") return a.name === b.name;
  // For number / variable leaves, type alone is enough — value is irrelevant.
  return true;
}

export function diffTrees(a, b) {
  const aOut = new Set();
  const bOut = new Set();

  function walk(na, nb) {
    if (!na && !nb) return;
    if (na && !nb) {
      markAll(na, aOut);
      return;
    }
    if (nb && !na) {
      markAll(nb, bOut);
      return;
    }
    if (!isStructurallyEqual(na, nb)) {
      aOut.add(na.id);
      bOut.add(nb.id);
    }
    const ac = na.children ?? [];
    const bc = nb.children ?? [];
    const maxLen = Math.max(ac.length, bc.length);
    for (let i = 0; i < maxLen; i++) {
      walk(ac[i], bc[i]);
    }
  }

  function markAll(n, set) {
    if (!n) return;
    set.add(n.id);
    (n.children ?? []).forEach((c) => markAll(c, set));
  }

  walk(a, b);
  return { a: aOut, b: bOut };
}
