// Long-form editorial copy for the article-style StoryPanel. Keyed by id.
// Currently scoped to the four project-angle cards (problem / grammar /
// parser / result). Card 4 (visualization) is the interactive tool and
// does not appear here. The earlier "Stories of Interest" entries
// (vscode / formatter / copilot / babel / sql) were removed when that
// section was replaced by the cosmos closer.

export const storiesContent = {
  // ------------------------------------------------------------------
  // PROJECT ANGLES — cards 1, 2, 3, 5 of the magazine stack
  // ------------------------------------------------------------------

  problem: {
    date: "05 May 2026",
    author: "Parsed Editorial",
    pullQuote:
      "An Abstract Syntax Tree is the first idea in compilers that the student is asked to manipulate without ever being shown.",
    paragraphs: [
      "The Abstract Syntax Tree is one of the most important data structures in computer science, and one of the most quietly punishing to learn. A first-year compilers student is told that the parser turns source code into a tree, that the tree captures the program’s structure rather than its surface text, that operator precedence and associativity are properties of the tree rather than of the input string. Every one of these statements is true. None of them produce a picture in the listener’s head. The tree is asked to do work the student cannot yet see.",
      "Look at how the textbook usually presents it. A small grid of grammar productions, a derivation written sideways across two pages, and a footnote that says the resulting parse tree is left as an exercise. The exercise is not, in practice, a small one — drawing a parse tree by hand for an expression with five operators and a pair of parentheses takes most students twenty minutes the first time and leaves them with a blurry, redrawn-twice diagram they cannot really read. The mental image they carry away is of the work, not of the structure.",
      "The Visual AST Generator was built to break that loop. The student types an expression — any expression the grammar accepts — and the tree is drawn in front of them, immediately, by the same algorithms that drive a real compiler. Type `2 + 3 * 4` and the multiplication node sinks below the addition node; flip it to `(2 + 3) * 4` and the tree visibly inverts. The two minutes a student spends watching that inversion teach more about precedence than the previous two weeks of derivations.",
      "This is the pedagogical claim the rest of the project rests on. Compiler theory is not abstract because the ideas are difficult; it is abstract because the ideas are invisible. Make the tree visible, and the rest of the curriculum — semantic analysis, IR generation, optimization passes — has somewhere to stand. The Visual AST Generator is the smallest possible tool that makes the rest of the field tangible.",
    ],
  },

  grammar: {
    date: "05 May 2026",
    author: "Parsed Editorial",
    pullQuote:
      "A grammar is a contract between the language designer and the parser. Every ambiguity in the contract is a bug the parser will eventually have to invent a rule for.",
    paragraphs: [
      "Backus–Naur Form is the most economical notation ever devised for describing a programming language. Each production rule names a non-terminal, points it at one or more alternatives, and in three or four lines describes the entire shape of expressions that can appear in the language. The Visual AST Generator’s grammar fits on a single screen — and that screen has to settle every possible question the parser will ever be asked.",
      "The hardest question is precedence. Naive grammars treat every operator as equal, and the resulting parse trees are ambiguous: `2 + 3 * 4` could just as easily mean `(2 + 3) * 4` as `2 + (3 * 4)`. The conventional answer is to stratify the grammar — introduce a `term` rule for multiplication and division, an `expr` rule for addition and subtraction, and a `factor` rule for parentheses and literals. Multiplication binds tighter than addition because it sits closer to the leaves of the derivation, not because the parser has been told to favour it.",
      "Associativity is the second hidden constraint. Subtraction is left-associative — `10 - 3 - 2` means `(10 - 3) - 2`, not `10 - (3 - 2)` — and the grammar encodes that by recursing on the left. A right-recursive rule would silently produce the second answer and the bug would not surface until a student typed an expression where it mattered. The grammar is not just a description of what the parser will accept; it is a precise specification of every tree the parser can ever produce.",
      "Once written, the grammar becomes the rulebook. Add a unary minus and the production for `factor` grows one alternative; add exponentiation and a new precedence stratum slides in between `term` and `factor`. The grammar is small enough to keep in a single file and rigorous enough that any change to it has a deterministic, visible effect on the trees the parser draws. The student edits the rulebook and watches the consequence on the next expression they type.",
    ],
  },

  parser: {
    date: "05 May 2026",
    author: "Parsed Editorial",
    pullQuote:
      "Lexing breaks the text into atoms; parsing decides how the atoms fit together. The two stages are independent, and that independence is the engineering trick that makes the whole pipeline tractable.",
    paragraphs: [
      "The parser pipeline runs in three stages, each cleanly separable from the next. The lexer reads the raw source text one character at a time and emits a stream of tokens — `NUMBER 2`, `PLUS`, `NUMBER 3`, `STAR`, `NUMBER 4`, `EOF`. Whitespace and comments are absorbed and never appear in the stream. Every later stage of the compiler will treat the lexer’s output as the new source of truth; the original text is, from this point on, an artifact of history.",
      "PLY and Lark are the two most common parser-generator toolkits in the Python ecosystem, and either one is a fine fit for the Visual AST Generator. PLY is a faithful reimplementation of yacc/Bison: token rules are functions decorated with regular expressions, grammar rules are functions decorated with BNF-like docstrings, and an LALR(1) table is generated at module load. Lark is more modern and more declarative — the entire grammar lives in a string, and the toolkit selects between Earley and LALR parsing on demand. The trade-off is the usual one: PLY is faster and stricter, Lark is more forgiving and slightly slower.",
      "In a C-language course the same project usually pairs Flex and Bison. Flex consumes a `.l` file of regular expressions and emits a high-performance C lexer; Bison consumes a `.y` file of grammar rules and emits a matching LALR parser. The two generated files are linked into a single executable that reads expressions on standard input and prints the AST on standard output. The pedagogical advantage of the C version is that the student sees, in the generated source, exactly which states the parser passes through — there is no magic, only a state machine.",
      "Whichever toolkit the implementation uses, the output is the same: a tree. Each interior node is an operator with one or two children; each leaf is a numeric literal. The tree is not yet drawn, not yet optimised, not yet evaluated — it is the canonical structural representation of the input expression, and every later stage of the project consumes it. Tokenisation, lexing, and parsing are the three stages that turn text into meaning, and the meaning, finally, is shaped like a tree.",
    ],
  },

  result: {
    date: "05 May 2026",
    author: "Parsed Editorial",
    pullQuote:
      "The most useful debugging tool in a parser is a picture. A grammar bug is invisible in the grammar; it is glaring in the tree the grammar produced.",
    paragraphs: [
      "The simplest gallery entry is also the most illustrative. Type `2 + 3` and the generator returns a tree of three nodes — a `+` at the root, a `2` on its left, a `3` on its right. Looking at it for the first time, the student sees the abstract syntax tree as a literal physical object: a structure they can point to, count the nodes of, and re-arrange in their head. Every more complicated expression is a generalisation of this picture, and the picture is the anchor.",
      "Move up one rung. `2 + 3 * 4` produces a four-node tree in which `*` sits below `+`, exactly because the grammar made multiplication bind tighter than addition. The tree’s shape is a direct visual readout of the grammar’s precedence rules — flatten the grammar by a single production and the tree changes shape. The student does not have to be told this; they see it on the screen as they edit. Two minutes of typing produces more intuition about precedence than two lectures.",
      "Deeply nested expressions are where the visualisation earns its keep. `((a + b) * (c - d)) / (e + f * g)` produces a tree fifteen nodes wide and four levels deep that no human can hold in their head and no debugger can pretty-print legibly. Drawn by Graphviz, it fits on a single screen, every parenthesis becomes a subtree, every operator finds its precedence-determined level, and the student can trace the evaluation order with their finger. The visual is not a nice-to-have; for any expression past the trivial, it is the only readable representation.",
      "The trick, once the student notices it, is the most useful debugging instrument in the whole compilers course. When the grammar handles precedence wrongly, the tree is wrong in a visible, specific way — the `+` ends up below the `*` instead of above it, or a left-associative subtraction produces a right-leaning tree. The bug is not in the input, not in the lexer, not in the parser — it is in the grammar, and the tree is pointing at the offending production. A picture in this domain is worth approximately a thousand stack-trace lines.",
    ],
  },

};
