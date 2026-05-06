// Tiny recursive-descent parser for arithmetic expressions. Grammar:
//
//   expr   := term   (('+' | '-') term)*
//   term   := factor (('*' | '/') factor)*
//   factor := NUMBER | IDENT | '(' expr ')'
//
// Both binary operators are left-associative; * and / bind tighter than
// + and - because they're parsed inside `term`, which sits below `expr`.
// Identifiers are restricted to a single ASCII letter so parser ambiguity
// with implicit multiplication never has to be considered.
//
// Every AST node carries `start` / `end` source-string indices so the
// UI can highlight the substring an operator covers when its node is
// clicked. For parenthesised subexpressions we extend the inner node's
// range to include the parens — clicking the + node in `(2 + 3) * 4`
// lights up `(2 + 3)`, which is what the user expects to see.

export class ParseError extends Error {
  constructor(message, position) {
    super(message);
    this.name = "ParseError";
    this.position = position;
  }
}

const DIGIT = /[0-9]/;
const LETTER = /[a-zA-Z]/;

function tokenize(source) {
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];

    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }

    if (DIGIT.test(ch) || (ch === "." && DIGIT.test(source[i + 1] ?? ""))) {
      const start = i;
      let seenDot = false;
      while (i < source.length) {
        const c = source[i];
        if (DIGIT.test(c)) {
          i += 1;
          continue;
        }
        if (c === "." && !seenDot) {
          seenDot = true;
          i += 1;
          continue;
        }
        break;
      }
      const lexeme = source.slice(start, i);
      const value = Number(lexeme);
      if (Number.isNaN(value)) {
        throw new ParseError(`Invalid number "${lexeme}".`, start);
      }
      tokens.push({ type: "NUMBER", value, lexeme, pos: start });
      continue;
    }

    if (LETTER.test(ch)) {
      tokens.push({ type: "IDENT", value: ch, lexeme: ch, pos: i });
      i += 1;
      if (i < source.length && LETTER.test(source[i])) {
        throw new ParseError(
          `Variables must be a single letter — "${ch}${source[i]}…" is too long.`,
          i,
        );
      }
      continue;
    }

    const single = {
      "+": "PLUS",
      "-": "MINUS",
      "*": "STAR",
      "/": "SLASH",
      "(": "LPAREN",
      ")": "RPAREN",
    }[ch];

    if (single) {
      tokens.push({ type: single, value: ch, lexeme: ch, pos: i });
      i += 1;
      continue;
    }

    throw new ParseError(`Unexpected character "${ch}".`, i);
  }

  tokens.push({ type: "EOF", value: null, lexeme: "", pos: source.length });
  return tokens;
}

const OP_FOR_TOKEN = {
  PLUS: "+",
  MINUS: "-",
  STAR: "*",
  SLASH: "/",
};

function makeBinop(op, left, right) {
  return {
    kind: "binop",
    op,
    left,
    right,
    start: left.start,
    end: right.end,
  };
}

class Cursor {
  constructor(tokens) {
    this.tokens = tokens;
    this.i = 0;
  }
  peek() {
    return this.tokens[this.i];
  }
  advance() {
    return this.tokens[this.i++];
  }
  match(...types) {
    if (types.includes(this.peek().type)) return this.advance();
    return null;
  }
}

function parseExpr(cursor) {
  let node = parseTerm(cursor);
  while (true) {
    const tok = cursor.match("PLUS", "MINUS");
    if (!tok) return node;
    const right = parseTerm(cursor);
    node = makeBinop(OP_FOR_TOKEN[tok.type], node, right);
  }
}

function parseTerm(cursor) {
  let node = parseFactor(cursor);
  while (true) {
    const tok = cursor.match("STAR", "SLASH");
    if (!tok) return node;
    const right = parseFactor(cursor);
    node = makeBinop(OP_FOR_TOKEN[tok.type], node, right);
  }
}

function parseFactor(cursor) {
  const tok = cursor.peek();

  if (tok.type === "NUMBER") {
    cursor.advance();
    return {
      kind: "number",
      value: tok.value,
      lexeme: tok.lexeme,
      start: tok.pos,
      end: tok.pos + tok.lexeme.length,
    };
  }

  if (tok.type === "IDENT") {
    cursor.advance();
    return {
      kind: "variable",
      name: tok.value,
      start: tok.pos,
      end: tok.pos + 1,
    };
  }

  if (tok.type === "LPAREN") {
    const lparen = cursor.advance();
    const inner = parseExpr(cursor);
    if (cursor.peek().type !== "RPAREN") {
      throw new ParseError(
        "Missing closing parenthesis.",
        cursor.peek().pos,
      );
    }
    const rparen = cursor.advance();
    // Extend the inner node's range to include the parens. This makes
    // click-to-highlight feel right: clicking the inner operator selects
    // its full bracketed clause, not just the bare operands.
    inner.start = lparen.pos;
    inner.end = rparen.pos + 1;
    return inner;
  }

  if (tok.type === "EOF") {
    throw new ParseError(
      "Expression ended unexpectedly — were you mid-typing?",
      tok.pos,
    );
  }

  throw new ParseError(`Unexpected token "${tok.lexeme}".`, tok.pos);
}

export function parseExpression(source) {
  const trimmed = source.trim();
  if (!trimmed) {
    throw new ParseError("Type a math expression to draw a tree.", 0);
  }
  const tokens = tokenize(trimmed);
  const cursor = new Cursor(tokens);
  const ast = parseExpr(cursor);
  if (cursor.peek().type !== "EOF") {
    const t = cursor.peek();
    throw new ParseError(
      `Unexpected token "${t.lexeme}" after a complete expression.`,
      t.pos,
    );
  }
  return ast;
}

// Convert the parser's compact AST into the {name, type, children, start,
// end} shape d3-hierarchy expects. Stable ids let React diff cleanly when
// the tree is rebuilt for a new expression.
export function astToHierarchy(ast) {
  let nextId = 0;
  const walk = (node) => {
    const id = `n${nextId++}`;
    if (node.kind === "binop") {
      return {
        id,
        name: node.op,
        type: "operator",
        start: node.start,
        end: node.end,
        children: [walk(node.left), walk(node.right)],
      };
    }
    if (node.kind === "number") {
      return {
        id,
        name: node.lexeme,
        type: "number",
        start: node.start,
        end: node.end,
        children: [],
      };
    }
    return {
      id,
      name: node.name,
      type: "variable",
      start: node.start,
      end: node.end,
      children: [],
    };
  };
  return walk(ast);
}

// Tiny helpers for tree-shape stats — used by the on-canvas badge.
export function treeStats(root) {
  let nodes = 0;
  let operators = 0;
  let depth = 0;
  const walk = (n, d) => {
    nodes += 1;
    if (n.type === "operator") operators += 1;
    if (d > depth) depth = d;
    (n.children ?? []).forEach((c) => walk(c, d + 1));
  };
  if (root) walk(root, 0);
  return { nodes, operators, depth };
}
