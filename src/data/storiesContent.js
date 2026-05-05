// Long-form editorial copy for the article-style StoryPanel. Keyed by id —
// shared by both the four "project angle" cards (problem / grammar / parser
// / result) AND the five "Stories of Interest" cards (vscode / formatter /
// copilot / babel / sql). Card 4 (visualization) is the interactive tool
// and does not appear here.

export const storiesContent = {
  // ------------------------------------------------------------------
  // PROJECT ANGLES — cards 1, 2, 3, 5 of the magazine stack
  // ------------------------------------------------------------------

  problem: {
    date: "05 May 2026",
    author: "Circuits Editorial",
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
    author: "Circuits Editorial",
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
    author: "Circuits Editorial",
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
    author: "Circuits Editorial",
    pullQuote:
      "The most useful debugging tool in a parser is a picture. A grammar bug is invisible in the grammar; it is glaring in the tree the grammar produced.",
    paragraphs: [
      "The simplest gallery entry is also the most illustrative. Type `2 + 3` and the generator returns a tree of three nodes — a `+` at the root, a `2` on its left, a `3` on its right. Looking at it for the first time, the student sees the abstract syntax tree as a literal physical object: a structure they can point to, count the nodes of, and re-arrange in their head. Every more complicated expression is a generalisation of this picture, and the picture is the anchor.",
      "Move up one rung. `2 + 3 * 4` produces a four-node tree in which `*` sits below `+`, exactly because the grammar made multiplication bind tighter than addition. The tree’s shape is a direct visual readout of the grammar’s precedence rules — flatten the grammar by a single production and the tree changes shape. The student does not have to be told this; they see it on the screen as they edit. Two minutes of typing produces more intuition about precedence than two lectures.",
      "Deeply nested expressions are where the visualisation earns its keep. `((a + b) * (c - d)) / (e + f * g)` produces a tree fifteen nodes wide and four levels deep that no human can hold in their head and no debugger can pretty-print legibly. Drawn by Graphviz, it fits on a single screen, every parenthesis becomes a subtree, every operator finds its precedence-determined level, and the student can trace the evaluation order with their finger. The visual is not a nice-to-have; for any expression past the trivial, it is the only readable representation.",
      "The trick, once the student notices it, is the most useful debugging instrument in the whole compilers course. When the grammar handles precedence wrongly, the tree is wrong in a visible, specific way — the `+` ends up below the `*` instead of above it, or a left-associative subtraction produces a right-leaning tree. The bug is not in the input, not in the lexer, not in the parser — it is in the grammar, and the tree is pointing at the offending production. A picture in this domain is worth approximately a thousand stack-trace lines.",
    ],
  },

  // ------------------------------------------------------------------
  // STORIES OF INTEREST — five places ASTs hide in daily life
  // ------------------------------------------------------------------

  vscode: {
    date: "05 May 2026",
    author: "Circuits Editorial",
    pullQuote:
      "The red squiggle under your typo is the visible end of an Abstract Syntax Tree the editor rebuilt while you were still reaching for the next key.",
    paragraphs: [
      "VS Code looks like a text editor, and at the surface it is one. Underneath, every keystroke runs through a language-service process that maintains a live AST of the file you are editing. Type a function declaration and the tree gains a `FunctionDeclaration` node before your finger lifts off the closing brace; rename a variable and every binding that referred to it is updated in the same parse, in the same millisecond. The illusion of a smart editor is, in practice, the illusion of an always-fresh tree.",
      "TypeScript’s language server is the canonical example. Its parser is incremental: it does not rebuild the whole tree on every keystroke, it edits the previous tree in place, replacing only the subtree the change touched. A thousand-line file remains responsive to keystrokes because the parser is only ever asked to re-parse a single statement at a time. The data structure is the optimisation; the editor is fast because the AST is cheap to keep current.",
      "All the features you take for granted ride on top of this tree. Go-to-definition is a tree walk from a reference back to its declaration. Find-all-references is the same walk in reverse. Rename refactoring is a tree edit that updates every node sharing a binding, not a text replace. Even something as small as the squiggle under a typo is a node the parser flagged with a diagnostic and the editor rendered with a coloured underline. None of these features can be implemented on raw text; all of them are nearly free once the AST exists.",
      "The pattern generalises. JetBrains’ IntelliJ engine, Eclipse’s JDT, the Roslyn compiler that powers Visual Studio — every modern editor is in fact a UI bolted onto a compiler, and the compiler’s job is to keep an AST in step with what the user has typed. The day you stop seeing the editor as a typewriter and start seeing it as a parser with a cursor is the day half of its features stop feeling magical.",
    ],
  },

  formatter: {
    date: "05 May 2026",
    author: "Circuits Editorial",
    pullQuote:
      "Prettier does not edit your code. It parses your code, throws every formatting choice away, and prints the AST back out by its own rules.",
    paragraphs: [
      "A code formatter sounds like a tool that shuffles whitespace. The good ones do not. Prettier, the most influential formatter of the last decade, parses your source into an AST, discards every original choice about line breaks, indentation, and trailing commas, and then prints the AST back out using a single canonical algorithm. The output is, by construction, your code; it is also, by construction, formatted exactly the way Prettier wants. The original layout is not edited — it is replaced.",
      "The trick is in the printer. Prettier’s printer walks the AST and emits a `Doc` — an intermediate tree of ‘soft breaks’ and groups, each tagged with the maximum line width it would prefer. A second pass takes the `Doc` and the configured line width and decides, group by group, whether each group can fit on one line or must break across several. The decision is local, deterministic, and complete: every input that parses to the same AST produces the same formatted output, regardless of how the input was originally laid out.",
      "ESLint is a different beast that lives on the same foundation. Where Prettier rewrites the entire file, ESLint runs a configurable set of rules over the same AST and reports — or, with `--fix`, rewrites — only the specific nodes that violate a rule. A rule like `no-unused-vars` is, in implementation, a tree walk that flags every `Identifier` in a binding position whose name never appears in a reference position downstream. The rule is twenty lines of code, and the AST does ninety percent of the work.",
      "Both tools share an architectural insight that took the industry a surprisingly long time to absorb. Trying to format or lint code at the text level produces tools that are fragile, line-oriented, and confused by anything more complex than a single statement. Building those same tools on top of an AST produces tools that are precise, structure-aware, and trivial to reason about. The tree is the substrate that makes the rest of the pipeline obvious.",
    ],
  },

  copilot: {
    date: "05 May 2026",
    author: "Circuits Editorial",
    pullQuote:
      "Token-level suggestions look magical for a few seconds. Structure-level suggestions look magical for a career.",
    paragraphs: [
      "AI coding assistants, in their first generation, were token completers. They guessed the next few characters from the previous few thousand, with no model of what those characters meant. The results were impressive on the surface and brittle underneath: a suggestion would close the wrong brace, name a variable that did not exist, call a method on the wrong type. The model could see what code looked like and not what code was.",
      "The second generation took the obvious step. Before the model is asked for a suggestion, the editor parses the file into an AST and feeds the model a structural summary alongside the raw text — the surrounding function, its parameter types, the names in scope, the imports the file declares. The model still emits text, but the text is conditioned on a tree, and the suggestions become startlingly more accurate. ‘Complete this function body’ stops being a guess and becomes an inference grounded in the function’s signature.",
      "The hand-off in both directions is what matters. Copilot’s best behaviour — refactoring across files, suggesting an import that the cursor’s file does not yet contain, naming a variable consistently with the codebase’s conventions — is impossible without a structural view of the project. The view is, in implementation, a graph of ASTs: one tree per file, edges between trees through imports and references, a single pass over the whole graph to surface the names and types the model needs to see.",
      "The pattern is the same one the formatter and the editor follow. The machine looks at code and the machine wants meaning, but text alone is too noisy and too positional to be a good carrier of meaning. The AST is the carrier. The AI coding tools that get treated as magical by their users are, in their internals, no more than tools that took the AST seriously a year before their competitors did.",
    ],
  },

  babel: {
    date: "05 May 2026",
    author: "Circuits Editorial",
    pullQuote:
      "Babel does not translate JavaScript. It parses the new JavaScript into a tree, lowers the tree until every node a 2015 browser does not understand is gone, and prints the result.",
    paragraphs: [
      "Babel sits at the centre of every modern JavaScript build, and almost nobody who relies on it could describe what it actually does. The casual mental model is that Babel is a translator: in goes 2026 JavaScript, out comes 2015 JavaScript. The mental model is half right and half misleading. What actually happens is that Babel parses the input into an AST, runs a long sequence of small tree transforms — one per language feature it has been asked to lower — and finally prints the transformed tree back out as JavaScript.",
      "Each plugin is a tree visitor. The arrow-function plugin walks the AST looking for `ArrowFunctionExpression` nodes and rewrites each one as a `FunctionExpression` with the correct `this` binding. The optional-chaining plugin walks looking for `OptionalMemberExpression` nodes and lowers each into a sequence of `LogicalExpression` short-circuits. None of the plugins know anything about the others, and none of them work on text. The plugin author writes a function that takes a tree, returns a tree, and trusts the rest of the pipeline.",
      "The architectural payoff is that Babel’s feature set composes. Adding support for a new ECMAScript proposal is, in the typical case, the work of writing one more visitor function and registering it with the pipeline. Adding the same feature to a text-level translator would require teaching every other rule to recognise the new syntax. The AST is the integration boundary, and the integration boundary is where the engineering leverage lives.",
      "The same insight scales beyond JavaScript. SWC, the Rust-based reimplementation of Babel, kept Babel’s plugin model verbatim and only swapped out the parser and printer for faster equivalents. TypeScript’s emit pipeline is recognisably the same shape: parse, transform, print. The lesson the JavaScript ecosystem absorbed over a decade is the lesson the rest of the compilers literature has known for sixty years — once the AST exists, every transformation is local, every transformation is composable, and the build tool is shorter than its README.",
    ],
  },

  sql: {
    date: "05 May 2026",
    author: "Circuits Editorial",
    pullQuote:
      "Writing SQL is writing a wish. Executing SQL is the optimiser quietly rewriting your wish into the fastest plan it can prove correct.",
    paragraphs: [
      "A SQL query is a declarative statement: it describes the result the user wants, not the steps the engine must take to produce it. The gap between those two — between the wish and the procedure — is the single most important piece of work the database performs, and it is performed on a tree. Every commercial SQL engine, from PostgreSQL to Oracle to SQL Server, parses the input query into an AST and then transforms that tree dozens of times before any data is read from disk.",
      "The first pass converts the AST into a logical plan: a tree of relational-algebra operators — scans, joins, projections, filters — that is mathematically equivalent to the SQL but agnostic to physical execution. The second pass rewrites the logical plan, exploiting algebraic identities the optimiser knows about: filters can usually be pushed below joins, joins can be reordered, common subexpressions can be hoisted. None of these rewrites change the result; all of them change how expensive the result is to compute.",
      "The third pass turns the logical plan into a physical plan. A logical join can be implemented as a hash join, a merge join, or a nested-loop join, and the optimiser chooses based on cost estimates drawn from table statistics. Each choice yields a different tree, and the optimiser explores a small set of alternative trees and picks the one with the lowest estimated cost. The exploration is bounded — the search space is exponential in the number of joins — but within its bound it is exhaustive.",
      "The query the engine ultimately runs is, more often than not, unrecognisable next to the query the user typed. Constants have been folded, redundant filters have been removed, joins have been rotated, subqueries have been unrolled into joins or, occasionally, the other way round. The user will never see this rewriting. They will, however, feel its absence: the difference between a query that returns in fifty milliseconds and one that times out at five minutes is, in almost every case, the difference between a tree the optimiser was able to rewrite well and one it was not.",
    ],
  },
};
