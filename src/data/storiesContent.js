// Long-form editorial copy for the "Stories of Interest" extended panel
// and the "Featured Breakdown" sticky-scroll section. Keyed by tool id.
// Each entry supplies a pull-quote and four substantive body paragraphs.

export const storiesContent = {
  sta: {
    date: "03 Apr 2026",
    author: "Circuits Editorial",
    pullQuote:
      "Every digital circuit is a relentless choreography. The clock ticks, signals propagate, and somewhere in the graph there is always a path that is running out of time.",
    paragraphs: [
      "At the heart of every synchronous chip is a contract between flip-flops and the clock. A flip-flop expects its data input to be stable for a brief window before the clock edge — the setup time — and to remain stable for a brief window after — the hold time. When that contract is broken, the flip-flop enters metastability: a state where its output hovers at an undefined voltage between zero and one for an unpredictable duration, neither logic level having won. Downstream gates then sample this nonsense as if it were a real bit, and corruption propagates outward across the entire clock domain in patterns that look, from the outside, like cosmic rays.",
      "Static Timing Analysis attacks the problem combinatorially rather than empirically. The tool first builds a directed acyclic graph in which every gate is a node and every wire is an edge, with each edge annotated by its propagation delay drawn from the technology library. A breadth-first walk forward from each input register computes the latest possible arrival time at every node; a backward walk from each output register computes the latest acceptable required time. Subtract one from the other along every legal traversal and the longest path through the graph — the critical path — falls out. That single number is the design's true maximum frequency.",
      "Slack is the difference between the required time and the arrival time at every endpoint, and it is the single most important number in chip timing. Positive slack means the design has margin and the engineer could have asked the silicon to run faster. Negative slack means the design will simply not work at the target frequency. Modern STA reports rank-order paths by slack, and a designer's working life consists of attacking the most negative path — restructuring logic, resizing gates, inserting buffers, sometimes rewriting the architecture — until every endpoint shows zero slack or better.",
      "A real chip does not run in a single environment. Process variation skews transistor speed by ten or twenty percent across a wafer; voltage drifts within the tolerance band of the regulator; junction temperature spans roughly negative-forty to one-hundred-twenty-five degrees Celsius across automotive parts. STA must therefore prove timing across every relevant corner of this PVT cube — slow-corner pessimistic for setup analysis, fast-corner optimistic for hold analysis — and the design has to pass all of them. A chip that makes timing only at room temperature is not a product; it is a science fair experiment.",
    ],
  },

  cmos: {
    date: "11 Apr 2026",
    author: "Circuits Editorial",
    pullQuote:
      "Every gate on a modern chip is a tiny tug-of-war: two transistors fighting for the right to set a single output, billions of times per second.",
    paragraphs: [
      "A CMOS gate is structured around two networks that are exact topological duals of each other. The PMOS pull-up network sits between the output and the supply rail; the NMOS pull-down network sits between the output and ground. By construction, every input combination that makes the pull-up conduct simultaneously makes the pull-down block, and vice versa — when one network has a path open, the other has every path closed. The output is therefore always pulled cleanly to one rail or the other, never floating, never short-circuited between rails, and the gate dissipates almost no static power.",
      "Each transistor turns on only when its gate-to-source voltage crosses a parameter called the threshold voltage, or Vt. In a perfect world this voltage is a constant of the technology, identical for every transistor on the wafer. In the real world it is a random variable — sometimes Gaussian, sometimes worse — that drifts with channel length, doping concentration, oxide thickness, and ambient temperature. At advanced process nodes this random Vt spread is the dominant source of timing variation across a die, and an entire branch of EDA exists to bound its statistical tail before tape-out.",
      "Walk through what happens inside a CMOS inverter as its input climbs from zero to one. Below threshold, neither device conducts and the output sits where it was. Above threshold, the NMOS opens and begins yanking the output toward ground. Critically, for a brief window in the middle of the transition both devices are partially on at the same time, and a current spikes directly from supply to ground straight through the gate. This crowbar current, multiplied by hundreds of millions of switching events per second across billions of gates, is the principal source of dynamic power consumption in any modern chip.",
      "Modern semiconductor economics make pre-fabrication simulation non-negotiable. A full mask set for a three-nanometer process costs between fifty and one hundred million dollars; a single re-spin to fix a logic or timing error duplicates that bill and adds six to nine months of schedule. By contrast, transistor-level simulation runs on commodity compute and catches the same errors before any silicon is committed. The asymmetry is not subtle: every dollar spent on simulation buys orders of magnitude in saved physical iteration, and the simulator earns its keep on the first error it catches.",
    ],
  },

  netlist: {
    date: "18 Apr 2026",
    author: "Circuits Editorial",
    pullQuote:
      "A netlist is the most honest description of a chip — and the least readable. Tens of thousands of lines that contain everything but resemble nothing.",
    paragraphs: [
      "A netlist is a textual contract between the schematic and the silicon. SPICE netlists use one-line component declarations: a transistor instance names its terminals, its model, and its parameters in fixed columns. Verilog netlists use a structural subset of the language: each gate becomes a module instance, each wire becomes a named net, and the file as a whole is hierarchical, with sub-modules instantiated inside parents. Either format, the file is the chip — every later tool, from simulator to layout, reads it as the source of truth.",
      "The parsing pipeline runs in four stages. A lexer splits the raw text into tokens — keywords, identifiers, numeric literals, punctuation — while collapsing whitespace and comments. A parser then assembles those tokens into a syntax tree according to the language grammar, catching malformed declarations early. A connectivity-extraction pass walks the tree and resolves each port reference to a global net id. Finally, a graph-construction pass produces the canonical representation: nets become nodes and device terminals become directed edges flowing from drivers to loads.",
      "Once the graph is built, several classes of bugs become trivially visible that no human could spot in raw text. Fan-out hotspots — nets that drive hundreds of loads and therefore need buffer trees — become starbursts in the visualization. Floating nets — nets with no driver, usually a typo in a port name — appear as orphaned nodes with edges pointing nowhere. Combinatorial loops — cycles in what should be a directed acyclic graph, indicating a missing flip-flop — show up as closed paths that the layout tool will refuse to route.",
      "The visualizer's most useful output is not a picture but a file. Every parsed netlist exports as a JSON adjacency list — nodes, edges, attributes, hierarchy — that drops directly into the input of every other tool in the Circuits suite. STA walks the same graph to find critical paths; the CMOS simulator instantiates the same transistor models; the K-map solver consumes the same Boolean expressions. The Netlist Parser is therefore not a feature of the toolchain so much as the connective tissue that makes the rest of it possible.",
    ],
  },

  kmap: {
    date: "25 Apr 2026",
    author: "Circuits Editorial",
    pullQuote:
      "Every truth table hides a smaller truth table inside it. The art of digital design is finding it.",
    paragraphs: [
      "Boolean minimization is the practice of reducing the literal count in a logic expression — the total number of variable references, complemented or not, summed across all terms. Fewer literals means fewer transistor-level inputs to evaluate, which in turn means fewer gates, less silicon area, lower switched capacitance, and faster signal propagation. A four-variable function written naively from a truth table can need sixteen product terms with four literals each; the same function, properly minimized, often collapses to two or three terms with a tenth of the gate count.",
      "A K-map is a way of seeing the redundancy. Lay out the truth table as a two-dimensional rectangle in which neighboring cells differ in exactly one input — Gray code on each axis — and any pair of adjacent ones can be combined into a single, smaller term that drops the input that differed. Larger powers-of-two rectangles drop more inputs at once: an eight-cell rectangle in a four-variable map drops three inputs and yields a single-literal term. The minimization problem becomes the visual one of finding the largest possible rectangles of ones and reading the simplified expression directly off the map.",
      "The honest limit of the K-map is six variables. Beyond that, the grid becomes three-dimensional, the human pattern-matching that makes the technique work falls apart, and the technique stops being faster than just enumerating combinations. The Quine-McCluskey algorithm — the same idea expressed as a tabular reduction — scales to dozens of variables and runs in software. SAT-based and BDD-based minimizers extend the reach further still, at the cost of legibility, and dominate every modern logic-synthesis tool.",
      "The economic impact at scale is not subtle. A ten-percent gate-count reduction across a modern system-on-chip with ten billion gates means smaller die area, which means more die per wafer, which means lower unit cost on every chip shipped. Less switched capacitance means lower dynamic power, which means smaller batteries, smaller heat-sinks, and longer battery life. Lower leakage means higher yield as the process shrinks below five nanometers. A single percent of unnecessary gate count, multiplied by tens of millions of chips per quarter, is a real number on a real spreadsheet.",
    ],
  },

  glitch: {
    date: "29 Apr 2026",
    author: "Circuits Editorial",
    pullQuote:
      "A glitch is a bit of bad news the circuit accidentally tells itself. Most of the time, no one is listening.",
    paragraphs: [
      "A glitch is a transient spurious pulse on a wire that should have stayed quiet, caused by unequal propagation delays through two converging paths. Picture a logic gate whose two inputs both transition simultaneously, but with one input arriving a hundred picoseconds later than the other because its trace ran longer through the silicon. For that brief window, the gate sees one new input and one old input, and the output flickers — a sharp, fleeting transition to the wrong value, followed by a sharper transition back. The output truth table is, in steady state, perfectly correct; the path it takes to get there is not.",
      "Hazards are categorized by their visible effect. A static-1 hazard is a momentary zero on a wire whose stable value at both endpoints is one; a static-0 hazard is its mirror. A dynamic hazard is a wire whose endpoints differ but which oscillates back and forth multiple times during the transition, racing through three or more levels of logic. K-map cover terms can suppress static hazards by ensuring that adjacent minterms always share at least one prime implicant. Dynamic hazards generally cannot be suppressed by cover alone; they require either re-timing the design or inserting deliberate buffer chains to align the racing paths.",
      "Even when a glitch never reaches a flip-flop's data input, it remains dangerous. A glitch on a clock-tree wire can fire flip-flops at unintended times, capturing intermediate logic values that the designer never imagined would be sampled. A glitch on a power-domain wake-up signal can briefly enable a power switch and cause an inrush spike that resets the whole region. In safety-critical automotive and aerospace systems, a glitch on a fault-detection line can trigger a watchdog reset of a perfectly healthy controller — and a watchdog reset of an anti-lock braking module on a wet motorway is not an academic concern.",
      "The detector runs an exhaustive two-pass simulation. The first pass uses a zero-delay model in which every gate computes its output instantaneously, capturing what the design intends every wire to carry. The second pass uses a full gate-delay model with realistic per-gate latencies drawn from the technology library, capturing what every wire actually carries. A point-by-point diff of the two waveforms flags every net that diverges between the two — every glitch, by definition. The output is a sortable list, ranked by pulse width, that an engineer can attack one path at a time.",
    ],
  },
};
