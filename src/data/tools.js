// The five angles on the Visual AST Generator project. The shape of each
// entry is identical to what FeaturedTool / ToolDetail / StoryPanel expect,
// so the magazine layout, accents, icons and stack tags stay 1:1 with the
// previous design — only the editorial content changes. Card 4 is the only
// one wired to an interactive tool (see ToolDetail.jsx); cards 1, 2, 3, 5
// open the article-style StoryPanel.

export const tools = [
  {
    id: "problem",
    number: "01",
    title: "The Problem",
    subtitle: "Why ASTs Need a Picture",
    headline: ["Trees", "in the Mind"],
    label: "The Problem",
    tags: ["LEARNING", "VISUALIZATION", "COMPILER THEORY"],
    image: "/images/theproblem.jpg",
    storyImage: "/images/theproblem.jpg",
    storyAlt: "A tangle of branches — the abstract syntax tree as a mental image",
    bgClass: "bg-sta",
    accent: "#a8d5a2",
    iconKey: "tree-full",
    blurb:
      "Why students struggle to visualize Abstract Syntax Trees in their heads, and why visual feedback turns one of compiler theory’s most abstract ideas into something tangible.",
    routeKind: "article",
    stack: ["Pedagogy", "Compiler Theory", "AST"],
  },
  {
    id: "grammar",
    number: "02",
    title: "The Grammar",
    subtitle: "BNF & Operator Precedence",
    headline: ["The", "Rulebook"],
    label: "The Grammar",
    tags: ["BNF", "PRECEDENCE", "LANGUAGE DESIGN"],
    image: "/images/grammar.jpg",
    storyImage: "/images/grammar.jpg",
    storyAlt: "Grammar rules and BNF notation",
    bgClass: "bg-cmos",
    accent: "#b9a8e6",
    iconKey: "tree-left",
    blurb:
      "Writing a formal grammar in BNF. Handling operator precedence so the parser knows that 2 + 3 * 4 means 2 + (3 * 4) and not (2 + 3) * 4 — the rulebook the parser follows.",
    routeKind: "article",
    stack: ["BNF", "EBNF", "Grammar"],
  },
  {
    id: "parser",
    number: "03",
    title: "The Parser",
    subtitle: "Lexing, Tokenizing, Parsing",
    headline: ["From Text", "to Tree"],
    label: "The Parser",
    tags: ["PLY", "LARK", "FLEX/BISON"],
    image: "/images/theparser.jpg",
    storyImage: "/images/theparser.jpg",
    storyAlt: "A stream of source text being broken into tokens",
    bgClass: "bg-netlist",
    accent: "#7cc8d8",
    iconKey: "tree-right",
    blurb:
      "Using PLY or Lark in Python (or Flex / Bison in C) to turn a stream of characters into a structured tree. Tokenization, lexing, and parsing — the three stages that transform text into meaning.",
    routeKind: "article",
    stack: ["Python", "PLY", "Lark", "Flex", "Bison"],
  },
  {
    id: "visualization",
    number: "04",
    title: "The Visualization",
    subtitle: "DOT Language & Graphviz",
    headline: ["Drawing", "the Tree"],
    label: "The Visualization",
    tags: ["GRAPHVIZ", "DOT", "RENDERING"],
    image: "/images/drawing-the-tree.jpg",
    storyImage: "/images/drawing-the-tree.jpg",
    storyAlt: "A single tree with branches reflected on water in monochrome",
    // The new image is light-grey-to-black monochrome, much brighter than
    // the rest of the deck. A custom 3-stop overlay keeps the eyebrow /
    // headline at the top dark enough to read, lets the atmospheric
    // middle of the photograph come through, then darkens the bottom
    // again so the tags and "Read the Story" button stay legible.
    overlay:
      "linear-gradient(180deg, rgba(10,10,12,0.7) 0%, rgba(10,10,12,0.55) 50%, rgba(10,10,12,0.72) 100%)",
    bgClass: "bg-kmap",
    accent: "#c9a84c",
    iconKey: "tree-deep",
    blurb:
      "Generating DOT-language code from the parsed tree, then rendering it with Graphviz into a clean, readable diagram. This is where abstract structure becomes a visible artifact.",
    routeKind: "interactive",
    toolKey: "visualization",
    steps: [
      {
        n: "01",
        h: "Type a math expression",
        p: "Enter any infix arithmetic expression — `2 + 3 * 4`, `(a + b) / (c - d)`, anything the grammar accepts. The lexer breaks it into tokens the moment you stop typing.",
      },
      {
        n: "02",
        h: "Watch the parser build the tree",
        p: "Tokens are folded into an Abstract Syntax Tree according to the grammar’s precedence rules. Higher-precedence operators sink to the leaves; lower-precedence operators sit closer to the root.",
      },
      {
        n: "03",
        h: "See the tree drawn live",
        p: "The tree is serialised to DOT and handed to Graphviz, which lays it out and returns an SVG. Edit the expression to redraw — the diagram updates as fast as you type.",
      },
    ],
    stack: ["Python", "Graphviz", "DOT"],
  },
  {
    id: "result",
    number: "05",
    title: "The Result",
    subtitle: "A Gallery of Trees",
    headline: ["The Gallery", "of Trees"],
    label: "The Result",
    tags: ["GALLERY", "DEBUGGING", "PRECEDENCE"],
    image: "/images/gallery-of-trees.jpg",
    storyImage: "/images/gallery-of-trees.jpg",
    storyAlt: "A foggy forest of bare trees fading into mist",
    // Foggy monochrome — same custom overlay as Card 04 keeps the deck
    // visually coherent and the text crisply readable at the top and bottom.
    overlay:
      "linear-gradient(180deg, rgba(10,10,12,0.7) 0%, rgba(10,10,12,0.55) 50%, rgba(10,10,12,0.72) 100%)",
    bgClass: "bg-glitch",
    accent: "#e6a47a",
    iconKey: "tree-min",
    blurb:
      "A gallery of generated trees, from simple expressions like 2 + 3 to deeply nested ones — and the most useful debugging trick: when a grammar handles precedence wrong, the tree visually shows you exactly where it broke.",
    routeKind: "article",
    stack: ["Graphviz", "DOT", "Python"],
  },
];
