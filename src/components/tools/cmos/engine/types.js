// JSDoc type contracts for the CMOS simulator. Pure documentation — no
// runtime behaviour. Kept in its own file to mirror the STA reference.

/**
 * @typedef {"PMOS"|"NMOS"|"VDD"|"GND"|"INPUT"|"OUTPUT"} ComponentType
 *
 * @typedef {object} BaseComponent
 * @property {string} id
 * @property {ComponentType} type
 * @property {number} x
 * @property {number} y
 *
 * @typedef {BaseComponent & {label: string, value?: 0|1}} InputComponent
 * @typedef {BaseComponent & {label: string}} OutputComponent
 * @typedef {BaseComponent} Transistor
 *
 * @typedef {InputComponent|OutputComponent|Transistor|BaseComponent} Component
 *
 * Wire endpoints reference a (componentId, terminalKey) pair. Terminal keys:
 *   PMOS / NMOS:  "g" (gate), "s" (source), "d" (drain)
 *   VDD:          "p"
 *   GND:          "g"
 *   INPUT:        "o" (output of the input pin)
 *   OUTPUT:       "i" (input of the output pin)
 *
 * @typedef {object} Wire
 * @property {string} id
 * @property {string} fromCompId
 * @property {string} fromTerm
 * @property {string} toCompId
 * @property {string} toTerm
 *
 * @typedef {"HIGH"|"LOW"|"SHORT"|"FLOAT"} NetState
 *
 * @typedef {object} SimResult
 * @property {Record<string, 0|1>} inputs
 * @property {0|1|"X"|"Z"} output     0/1 are ordinary; "X" = short circuit,
 *                                    "Z" = floating
 * @property {string[]} shortNets     net ids that were both pulled HIGH and LOW
 * @property {string[]} floatingNets  output net ids with no driver
 * @property {Set<string>} highNets   nets reached from VDD via active PMOS
 * @property {Set<string>} lowNets    nets reached from GND via active NMOS
 * @property {Map<string, string>} netOf   ("compId.term") → netId
 * @property {Map<string, "PMOS"|"NMOS"|"OFF">} transistorState
 *
 * @typedef {object} TruthTableRow
 * @property {Record<string, 0|1>} inputs
 * @property {0|1|"X"|"Z"} output
 *
 * @typedef {object} TruthTable
 * @property {string[]} inputLabels   ordered list e.g. ["A","B"]
 * @property {string} outputLabel
 * @property {TruthTableRow[]} rows
 */

export {};
