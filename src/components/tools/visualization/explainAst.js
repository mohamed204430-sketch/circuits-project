// Pattern-detector that turns an AST into a one- or two-sentence
// human explanation of why the tree has the shape it does. The result
// names actual operands by source substring whenever possible — so
// `2 + 3 * 4` produces "…so 3 * 4 forms its own subtree first…" rather
// than "…so the right-hand subtree forms first…".
//
// Operates on the parser's internal AST shape (kind / op / left /
// right / start / end). The optional `source` argument supplies the
// expression text used for substringing; without it we fall back to
// reconstructing operand text from the AST itself.

const isAddSub = (op) => op === "+" || op === "-";
const isMulDiv = (op) => op === "*" || op === "/";

const opNoun = (op) =>
  ({ "+": "addition", "-": "subtraction", "*": "multiplication", "/": "division" }[
    op
  ]);

function isSameOpLeftChain(node, op, depth = 0) {
  if (node.kind !== "binop" || node.op !== op) return depth;
  if (node.right.kind === "binop" && node.right.op === op) return 0;
  return isSameOpLeftChain(node.left, op, depth + 1);
}

function allOpsMatch(node, predicate) {
  if (!node || node.kind !== "binop") return true;
  if (!predicate(node.op)) return false;
  return allOpsMatch(node.left, predicate) && allOpsMatch(node.right, predicate);
}

function countAllVariables(node) {
  if (!node) return 0;
  if (node.kind === "variable") return 1;
  if (node.kind === "number") return 0;
  return countAllVariables(node.left) + countAllVariables(node.right);
}

function countAllNumbers(node) {
  if (!node) return 0;
  if (node.kind === "number") return 1;
  if (node.kind === "variable") return 0;
  return countAllNumbers(node.left) + countAllNumbers(node.right);
}

// Render an AST back to a flat operand string, using the original source
// when possible. Falls back to a structural render if `source` is null.
function renderNode(node, source) {
  if (source && node.start != null && node.end != null) {
    // Strip outer parens that we extended onto the node — `(2 + 3)` should
    // come out as `2 + 3` for inline mention; the surrounding sentence will
    // add parens itself when needed.
    let s = source.slice(node.start, node.end).trim();
    if (s.startsWith("(") && s.endsWith(")")) {
      // Only strip if the matched parens are the outermost — e.g. `(2+3)`
      // should strip, but `(2)+(3)` should not because the leading `(` does
      // not pair with the trailing `)`.
      let depth = 0;
      let outermost = true;
      for (let i = 0; i < s.length; i++) {
        if (s[i] === "(") depth++;
        else if (s[i] === ")") depth--;
        if (depth === 0 && i < s.length - 1) {
          outermost = false;
          break;
        }
      }
      if (outermost) s = s.slice(1, -1).trim();
    }
    return s;
  }
  if (node.kind === "binop") {
    return `${renderNode(node.left, source)} ${node.op} ${renderNode(
      node.right,
      source,
    )}`;
  }
  if (node.kind === "number") return node.lexeme;
  return node.name;
}

// Replace every variable in the AST with a fresh small integer to produce
// a "numeric equivalent" the explanation can quote when the user types a
// purely-symbolic expression. `a + b * c` → `2 + 3 * 4`.
function numericEquivalent(node) {
  let counter = 2;
  const walk = (n) => {
    if (n.kind === "binop") return `${walk(n.left)} ${n.op} ${walk(n.right)}`;
    if (n.kind === "number") return n.lexeme;
    return String(counter++);
  };
  return walk(node);
}

// True when the AST is the canonical precedence-flip shape:
// op1(leaf, op2(leaf, leaf)) where op1 is +/- and op2 is */, OR mirror.
function isCanonicalPrecedenceFlip(ast) {
  if (ast.kind !== "binop" || !isAddSub(ast.op)) return false;
  const checkRight =
    ast.left.kind !== "binop" &&
    ast.right.kind === "binop" &&
    isMulDiv(ast.right.op) &&
    ast.right.left.kind !== "binop" &&
    ast.right.right.kind !== "binop";
  const checkLeft =
    ast.right.kind !== "binop" &&
    ast.left.kind === "binop" &&
    isMulDiv(ast.left.op) &&
    ast.left.left.kind !== "binop" &&
    ast.left.right.kind !== "binop";
  return checkLeft || checkRight;
}

// True when the entire AST contains zero number literals (variables only).
function isVariablesOnly(ast) {
  return countAllVariables(ast) > 0 && countAllNumbers(ast) === 0;
}

// Build the explicit left-associative grouping for a chain of N leaves
// joined by the same operator. Used to render "(1 + 2) + 3" vs the
// counter-example "1 + (2 + 3)" for chain explanations.
function leftGrouping(leaves, op) {
  let s = leaves[0];
  for (let i = 1; i < leaves.length; i++) {
    s = `(${s} ${op} ${leaves[i]})`;
  }
  // Drop the outermost parens; the explanation reads better without them.
  return s.startsWith("(") && s.endsWith(")") ? s.slice(1, -1) : s;
}

function rightGrouping(leaves, op) {
  let s = leaves[leaves.length - 1];
  for (let i = leaves.length - 2; i >= 0; i--) {
    s = `(${leaves[i]} ${op} ${s})`;
  }
  return s.startsWith("(") && s.endsWith(")") ? s.slice(1, -1) : s;
}

// Walk a left-associative chain to extract the leaf operands in source
// order. `1 + 2 + 3 + 4` parses as +(+(+(1,2),3),4) → returns [1,2,3,4].
function chainLeaves(node, op, source) {
  const out = [];
  function walk(n) {
    if (n.kind === "binop" && n.op === op) {
      walk(n.left);
      out.push(renderNode(n.right, source));
    } else {
      out.push(renderNode(n, source));
    }
  }
  walk(node);
  return out;
}

export function explainAst(ast, source = null) {
  if (!ast) return null;

  if (ast.kind === "number") {
    return "A single number — no operators to resolve, so the tree is a single leaf.";
  }
  if (ast.kind === "variable") {
    return "A single variable — the parser treats it as a leaf, identical to a number.";
  }

  const leftIsBinop = ast.left.kind === "binop";
  const rightIsBinop = ast.right.kind === "binop";
  const leftOp = leftIsBinop ? ast.left.op : null;
  const rightOp = rightIsBinop ? ast.right.op : null;

  // Pattern A — single binop with two leaves.
  if (!leftIsBinop && !rightIsBinop) {
    const leftSrc = renderNode(ast.left, source);
    const rightSrc = renderNode(ast.right, source);
    return `A single ${opNoun(
      ast.op,
    )}. The tree is just the operator above its two operands — ${leftSrc} on the left, ${rightSrc} on the right.`;
  }

  // Pattern A.5 — variables-only canonical precedence flip → reference the
  // numeric equivalent so the user sees that variables and numbers are
  // structurally identical to the parser.
  if (isCanonicalPrecedenceFlip(ast) && isVariablesOnly(ast)) {
    return `Same shape as ${numericEquivalent(
      ast,
    )} — the parser treats variables identically to numbers when building structure. Multiplication still binds tighter than addition.`;
  }

  // Pattern B — root is +/- and a child is */ (precedence flip).
  if (isAddSub(ast.op) && (isMulDiv(leftOp) || isMulDiv(rightOp))) {
    const tightChild = isMulDiv(rightOp) ? ast.right : ast.left;
    const otherChild = isMulDiv(rightOp) ? ast.left : ast.right;
    const tightSrc = renderNode(tightChild, source);
    const otherSrc = renderNode(otherChild, source);
    const looseNoun = opNoun(ast.op);
    const tightNoun = opNoun(tightChild.op);
    return `${capitalise(
      tightNoun,
    )} binds tighter than ${looseNoun}, so ${tightSrc} forms its own subtree first. The ${
      ast.op
    } then takes ${otherSrc} and the (${tightSrc}) subtree as its children.`;
  }

  // Pattern C — root is */ and a child is +/- (parens were used).
  if (isMulDiv(ast.op) && (isAddSub(leftOp) || isAddSub(rightOp))) {
    const forced = isAddSub(leftOp) ? ast.left : ast.right;
    return `Parentheses force the ${forced.op} to evaluate first, becoming a child of the ${ast.op}. The parser respects parens before applying its normal precedence rules.`;
  }

  // Pattern D — pure left-associative chain of identical operators.
  const chainLen = isSameOpLeftChain(ast, ast.op);
  if (chainLen >= 2) {
    const leaves = chainLeaves(ast, ast.op, source);
    const left = leftGrouping(leaves, ast.op);
    const right = rightGrouping(leaves, ast.op);
    return `With operators of equal precedence, the parser groups left-to-right: ${left}, not ${right}.`;
  }

  // Pattern E — every operator in the entire tree is in the same
  // precedence class.
  const allAddSub = allOpsMatch(ast, isAddSub);
  const allMulDiv = allOpsMatch(ast, isMulDiv);
  if (allAddSub || allMulDiv) {
    return `Every operator here is in the same precedence class, so the tree is grouped purely by left-to-right order — no precedence rule is breaking ties.`;
  }

  // Pattern F — variables/numbers mix without precedence interest.
  const numVars = countAllVariables(ast);
  const numNums = countAllNumbers(ast);
  if (numVars > 0 && numNums > 0) {
    return "The parser builds the tree bottom-up, with operators that bind tightest forming the deepest subtrees. Variables and numbers are treated identically — only operators and parentheses shape the result.";
  }

  // Generic fallback.
  return "The parser builds the tree bottom-up, with operators that bind tightest forming the deepest subtrees.";
}

function capitalise(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
