// AST → Graphviz DOT language. The output mirrors what a real Graphviz
// `dot` invocation would render, so a student can paste the result into
// any DOT-aware tool and see the same tree.

const ESCAPE_RE = /[\\"]/g;

function quote(label) {
  return `"${String(label).replace(ESCAPE_RE, "\\$&")}"`;
}

export function astToDot(root) {
  if (!root) return "digraph AST {\n}\n";

  const lines = [
    "digraph AST {",
    "  rankdir=TB;",
    "  node [shape=ellipse, fontname=\"Inter\", fontsize=12];",
  ];

  // d3-hierarchy gives every visualised node a stable id; reuse those so
  // the DOT output cross-references the on-screen tree.
  const visit = (node) => {
    lines.push(`  ${node.id} [label=${quote(node.name)}];`);
    for (const child of node.children ?? []) {
      visit(child);
      lines.push(`  ${node.id} -> ${child.id};`);
    }
  };
  visit(root);

  lines.push("}");
  return lines.join("\n") + "\n";
}
