// Pre-built sample circuits the user can load with one click. Each sample
// is a complete component + wire set with positions chosen so the result
// looks tidy on the 880×680 canvas. Wires use the same {from*, to*} shape
// the live builder produces.
//
// Geometry conventions:
//   • VDD rail at y=40, GND rail at y=640
//   • Inputs spaced down the left edge (x=80)
//   • Output at x=820, mid-height
//   • Pull-up network occupies y=120..280
//   • Pull-down network occupies y=380..560

const w = (id, fromCompId, fromTerm, toCompId, toTerm) => ({
  id,
  fromCompId,
  fromTerm,
  toCompId,
  toTerm,
});

// ---------------------------------------------------------- NOT (inverter)
const NOT = {
  label: "NOT (inverter)",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 80, y: 340 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    { id: "P1", type: "PMOS", x: 420, y: 180 },
    { id: "N1", type: "NMOS", x: 420, y: 460 },
  ],
  wires: [
    w("w1", "vdd", "p", "P1", "s"),
    w("w2", "P1", "d", "N1", "d"),
    w("w3", "N1", "s", "gnd", "g"),
    w("w4", "A", "o", "P1", "g"),
    w("w5", "A", "o", "N1", "g"),
    w("w6", "P1", "d", "Y", "i"),
  ],
};

// ---------------------------------------------------------- 2-input NAND
const NAND2 = {
  label: "NAND (2-input)",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 80, y: 240 },
    { id: "B", type: "INPUT", label: "B", x: 80, y: 440 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    // Pull-up: PA || PB
    { id: "PA", type: "PMOS", x: 360, y: 180 },
    { id: "PB", type: "PMOS", x: 540, y: 180 },
    // Pull-down: NA -- NB (in series)
    { id: "NA", type: "NMOS", x: 460, y: 400 },
    { id: "NB", type: "NMOS", x: 460, y: 520 },
  ],
  wires: [
    // VDD to both PMOS sources
    w("w1", "vdd", "p", "PA", "s"),
    w("w2", "vdd", "p", "PB", "s"),
    // Both PMOS drains tie to Y
    w("w3", "PA", "d", "Y", "i"),
    w("w4", "PB", "d", "Y", "i"),
    // NA drain to Y
    w("w5", "NA", "d", "Y", "i"),
    // NA-NB in series; NB source to GND
    w("w6", "NA", "s", "NB", "d"),
    w("w7", "NB", "s", "gnd", "g"),
    // Gate inputs
    w("w8", "A", "o", "PA", "g"),
    w("w9", "A", "o", "NA", "g"),
    w("w10", "B", "o", "PB", "g"),
    w("w11", "B", "o", "NB", "g"),
  ],
};

// ---------------------------------------------------------- 2-input NOR
const NOR2 = {
  label: "NOR (2-input)",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 80, y: 240 },
    { id: "B", type: "INPUT", label: "B", x: 80, y: 440 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    // Pull-up: PA -- PB in series
    { id: "PA", type: "PMOS", x: 460, y: 140 },
    { id: "PB", type: "PMOS", x: 460, y: 260 },
    // Pull-down: NA || NB
    { id: "NA", type: "NMOS", x: 360, y: 480 },
    { id: "NB", type: "NMOS", x: 540, y: 480 },
  ],
  wires: [
    w("w1", "vdd", "p", "PA", "s"),
    w("w2", "PA", "d", "PB", "s"),
    w("w3", "PB", "d", "Y", "i"),
    w("w4", "Y", "i", "NA", "d"),
    w("w5", "Y", "i", "NB", "d"),
    w("w6", "NA", "s", "gnd", "g"),
    w("w7", "NB", "s", "gnd", "g"),
    w("w8", "A", "o", "PA", "g"),
    w("w9", "A", "o", "NA", "g"),
    w("w10", "B", "o", "PB", "g"),
    w("w11", "B", "o", "NB", "g"),
  ],
};

// ---------------------------------------------------------- 2-input AND
// = NAND followed by inverter. Two stages, with an internal node M.
const AND2 = {
  label: "AND (2-input)",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 60, y: 240 },
    { id: "B", type: "INPUT", label: "B", x: 60, y: 440 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    // Stage 1: NAND
    { id: "PA", type: "PMOS", x: 260, y: 180 },
    { id: "PB", type: "PMOS", x: 380, y: 180 },
    { id: "NA", type: "NMOS", x: 320, y: 400 },
    { id: "NB", type: "NMOS", x: 320, y: 520 },
    // Stage 2: inverter on M → Y
    { id: "PI", type: "PMOS", x: 600, y: 180 },
    { id: "NI", type: "NMOS", x: 600, y: 480 },
  ],
  wires: [
    // NAND stage
    w("w1", "vdd", "p", "PA", "s"),
    w("w2", "vdd", "p", "PB", "s"),
    w("w3", "PA", "d", "PB", "d"), // tie at M
    w("w4", "PA", "d", "NA", "d"),
    w("w5", "NA", "s", "NB", "d"),
    w("w6", "NB", "s", "gnd", "g"),
    w("w7", "A", "o", "PA", "g"),
    w("w8", "A", "o", "NA", "g"),
    w("w9", "B", "o", "PB", "g"),
    w("w10", "B", "o", "NB", "g"),
    // Inverter stage: M = PA.d → drives PI.g and NI.g
    w("w11", "PA", "d", "PI", "g"),
    w("w12", "PA", "d", "NI", "g"),
    w("w13", "vdd", "p", "PI", "s"),
    w("w14", "PI", "d", "NI", "d"),
    w("w15", "NI", "s", "gnd", "g"),
    w("w16", "PI", "d", "Y", "i"),
  ],
};

// ---------------------------------------------------------- 2-input OR
// = NOR followed by inverter.
const OR2 = {
  label: "OR (2-input)",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 60, y: 240 },
    { id: "B", type: "INPUT", label: "B", x: 60, y: 440 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    // Stage 1: NOR
    { id: "PA", type: "PMOS", x: 320, y: 140 },
    { id: "PB", type: "PMOS", x: 320, y: 260 },
    { id: "NA", type: "NMOS", x: 260, y: 480 },
    { id: "NB", type: "NMOS", x: 380, y: 480 },
    // Stage 2: inverter
    { id: "PI", type: "PMOS", x: 600, y: 180 },
    { id: "NI", type: "NMOS", x: 600, y: 480 },
  ],
  wires: [
    w("w1", "vdd", "p", "PA", "s"),
    w("w2", "PA", "d", "PB", "s"),
    w("w3", "PB", "d", "NA", "d"), // M
    w("w4", "PB", "d", "NB", "d"),
    w("w5", "NA", "s", "gnd", "g"),
    w("w6", "NB", "s", "gnd", "g"),
    w("w7", "A", "o", "PA", "g"),
    w("w8", "A", "o", "NA", "g"),
    w("w9", "B", "o", "PB", "g"),
    w("w10", "B", "o", "NB", "g"),
    // Inverter
    w("w11", "PB", "d", "PI", "g"),
    w("w12", "PB", "d", "NI", "g"),
    w("w13", "vdd", "p", "PI", "s"),
    w("w14", "PI", "d", "NI", "d"),
    w("w15", "NI", "s", "gnd", "g"),
    w("w16", "PI", "d", "Y", "i"),
  ],
};

// ---------------------------------------------------------- 2-input XNOR
// 12-transistor static CMOS. The AOI22 pull-down conducts when A=B (either
// both 0 or both 1), pulling M low; the pull-up complements that, pulling M
// high when A≠B. So M = A⊕B = XOR. We then invert M to get Y = ¬XOR = XNOR.
// Internal nodes:
//   ¬A, ¬B   first-stage inverter outputs
//   M       = A⊕B   (AOI22 output)
//   Y       = ¬M = A⊙B  (XNOR)
const XNOR2 = {
  label: "XNOR (2-input)",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 50, y: 200 },
    { id: "B", type: "INPUT", label: "B", x: 50, y: 460 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    // ¬A inverter
    { id: "PIa", type: "PMOS", x: 160, y: 140 },
    { id: "NIa", type: "NMOS", x: 160, y: 540 },
    // ¬B inverter
    { id: "PIb", type: "PMOS", x: 240, y: 140 },
    { id: "NIb", type: "NMOS", x: 240, y: 540 },
    // AOI22 pull-up: (PA·PBbar) || (PAbar·PB)  → series-parallel
    { id: "P1", type: "PMOS", x: 380, y: 130 }, // A
    { id: "P2", type: "PMOS", x: 380, y: 220 }, // ¬B
    { id: "P3", type: "PMOS", x: 500, y: 130 }, // ¬A
    { id: "P4", type: "PMOS", x: 500, y: 220 }, // B
    // AOI22 pull-down: (NA·NB) || (NAbar·NBbar)
    { id: "N1", type: "NMOS", x: 380, y: 430 }, // A
    { id: "N2", type: "NMOS", x: 380, y: 530 }, // B
    { id: "N3", type: "NMOS", x: 500, y: 430 }, // ¬A
    { id: "N4", type: "NMOS", x: 500, y: 530 }, // ¬B
    // Output inverter
    { id: "PO", type: "PMOS", x: 700, y: 180 },
    { id: "NO", type: "NMOS", x: 700, y: 480 },
  ],
  wires: [
    // ¬A
    w("w1", "vdd", "p", "PIa", "s"),
    w("w2", "PIa", "d", "NIa", "d"),
    w("w3", "NIa", "s", "gnd", "g"),
    w("w4", "A", "o", "PIa", "g"),
    w("w5", "A", "o", "NIa", "g"),
    // ¬B
    w("w6", "vdd", "p", "PIb", "s"),
    w("w7", "PIb", "d", "NIb", "d"),
    w("w8", "NIb", "s", "gnd", "g"),
    w("w9", "B", "o", "PIb", "g"),
    w("w10", "B", "o", "NIb", "g"),
    // AOI22 pull-up: (P1.A series P2.¬B) || (P3.¬A series P4.B)  to M
    w("w11", "vdd", "p", "P1", "s"),
    w("w12", "P1", "d", "P2", "s"),
    w("w13", "vdd", "p", "P3", "s"),
    w("w14", "P3", "d", "P4", "s"),
    w("w15", "P2", "d", "P4", "d"), // tie to M
    // AOI22 pull-down: (N1.A series N2.B) || (N3.¬A series N4.¬B) to M
    w("w16", "P2", "d", "N1", "d"),
    w("w17", "N1", "s", "N2", "d"),
    w("w18", "N2", "s", "gnd", "g"),
    w("w19", "P2", "d", "N3", "d"),
    w("w20", "N3", "s", "N4", "d"),
    w("w21", "N4", "s", "gnd", "g"),
    // Gate inputs to AOI22
    w("w22", "A", "o", "P1", "g"),
    w("w23", "A", "o", "N1", "g"),
    w("w24", "PIb", "d", "P2", "g"), // ¬B
    w("w25", "B", "o", "N2", "g"),
    w("w26", "PIa", "d", "P3", "g"), // ¬A
    w("w27", "A", "o", "N3", "g"), // wait — N3 needs ¬A
    w("w28", "B", "o", "P4", "g"),
    w("w29", "PIb", "d", "N4", "g"), // ¬B
    // Output inverter on M
    w("w30", "P2", "d", "PO", "g"),
    w("w31", "P2", "d", "NO", "g"),
    w("w32", "vdd", "p", "PO", "s"),
    w("w33", "PO", "d", "NO", "d"),
    w("w34", "NO", "s", "gnd", "g"),
    w("w35", "PO", "d", "Y", "i"),
  ],
};
// Fix N3's gate which should be ¬A, not A — tweak after the fact so the
// wire list above stays readable.
XNOR2.wires = XNOR2.wires.map((wr) =>
  wr.id === "w27"
    ? { ...wr, fromCompId: "PIa", fromTerm: "d" }
    : wr,
);

// ---------------------------------------------------------- 2-input XOR
// Same AOI22 backbone as XNOR but without the final inverter — Y is taken
// directly from the M node, giving Y = A⊕B.
const XOR2 = {
  ...XNOR2,
  label: "XOR (2-input)",
  components: XNOR2.components.filter(
    (c) => c.id !== "PO" && c.id !== "NO",
  ),
  wires: [
    ...XNOR2.wires.filter(
      (wr) =>
        wr.fromCompId !== "PO" &&
        wr.toCompId !== "PO" &&
        wr.fromCompId !== "NO" &&
        wr.toCompId !== "NO",
    ),
    {
      id: "wY",
      fromCompId: "P2",
      fromTerm: "d",
      toCompId: "Y",
      toTerm: "i",
    },
  ],
};

// ---------------------------------------------------------- 2:1 MUX (CMOS-style)
// Y = S?A:B implemented with a pair of transmission gates and an inverter
// for ¬S. Keeps the visualization compact.
const MUX2 = {
  label: "2:1 MUX (transmission gates)",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 60, y: 200 },
    { id: "B", type: "INPUT", label: "B", x: 60, y: 350 },
    { id: "S", type: "INPUT", label: "S", x: 60, y: 500 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    // ¬S inverter
    { id: "PIs", type: "PMOS", x: 200, y: 180 },
    { id: "NIs", type: "NMOS", x: 200, y: 540 },
    // TG-A: NMOS with gate=S, PMOS with gate=¬S — passes A when S=1
    { id: "NA", type: "NMOS", x: 480, y: 220 },
    { id: "PA", type: "PMOS", x: 480, y: 280 },
    // TG-B: NMOS with gate=¬S, PMOS with gate=S — passes B when S=0
    { id: "NB", type: "NMOS", x: 480, y: 380 },
    { id: "PB", type: "PMOS", x: 480, y: 440 },
  ],
  wires: [
    // ¬S
    w("w1", "vdd", "p", "PIs", "s"),
    w("w2", "PIs", "d", "NIs", "d"),
    w("w3", "NIs", "s", "gnd", "g"),
    w("w4", "S", "o", "PIs", "g"),
    w("w5", "S", "o", "NIs", "g"),
    // TG-A
    w("w6", "A", "o", "NA", "s"),
    w("w7", "A", "o", "PA", "s"),
    w("w8", "NA", "d", "Y", "i"),
    w("w9", "PA", "d", "Y", "i"),
    w("w10", "S", "o", "NA", "g"),
    w("w11", "PIs", "d", "PA", "g"),
    // TG-B
    w("w12", "B", "o", "NB", "s"),
    w("w13", "B", "o", "PB", "s"),
    w("w14", "NB", "d", "Y", "i"),
    w("w15", "PB", "d", "Y", "i"),
    w("w16", "PIs", "d", "NB", "g"),
    w("w17", "S", "o", "PB", "g"),
  ],
};

// ---------------------------------------------------------- Transmission gate
const TGATE = {
  label: "Transmission gate",
  components: [
    { id: "vdd", type: "VDD", x: 460, y: 40 },
    { id: "gnd", type: "GND", x: 460, y: 640 },
    { id: "A", type: "INPUT", label: "A", x: 80, y: 280 },
    { id: "S", type: "INPUT", label: "S", x: 80, y: 500 },
    { id: "Y", type: "OUTPUT", label: "Y", x: 820, y: 340 },
    // ¬S inverter
    { id: "PI", type: "PMOS", x: 240, y: 180 },
    { id: "NI", type: "NMOS", x: 240, y: 540 },
    // TG
    { id: "N", type: "NMOS", x: 500, y: 280 },
    { id: "P", type: "PMOS", x: 500, y: 380 },
  ],
  wires: [
    w("w1", "vdd", "p", "PI", "s"),
    w("w2", "PI", "d", "NI", "d"),
    w("w3", "NI", "s", "gnd", "g"),
    w("w4", "S", "o", "PI", "g"),
    w("w5", "S", "o", "NI", "g"),
    w("w6", "A", "o", "N", "s"),
    w("w7", "A", "o", "P", "s"),
    w("w8", "N", "d", "Y", "i"),
    w("w9", "P", "d", "Y", "i"),
    w("w10", "S", "o", "N", "g"),
    w("w11", "PI", "d", "P", "g"),
  ],
};

export const SAMPLES = {
  NAND2: { ...NAND2, key: "NAND2" },
  NOR2: { ...NOR2, key: "NOR2" },
  NOT: { ...NOT, key: "NOT" },
  AND2: { ...AND2, key: "AND2" },
  OR2: { ...OR2, key: "OR2" },
  XOR2: { ...XOR2, key: "XOR2" },
  XNOR2: { ...XNOR2, key: "XNOR2" },
  MUX2: { ...MUX2, key: "MUX2" },
  TGATE: { ...TGATE, key: "TGATE" },
};
