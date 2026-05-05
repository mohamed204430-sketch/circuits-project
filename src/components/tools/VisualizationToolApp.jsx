// PLACEHOLDER — the actual lex/parse/render pipeline lands later.
// For now this component stubs out the layout the real tool will inhabit:
// a single-line expression input on the left and a tree-render area on
// the right. Wired into the registry in ToolDetail.jsx as toolKey="visualization".

import { useState } from "react";

export default function VisualizationToolApp({ accent = "#c9a84c" }) {
  const [expression, setExpression] = useState("2 + 3 * 4");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,360px)_1fr] gap-6">
      {/* Left — expression input */}
      <div className="bg-bgcard rounded-xl p-6 flex flex-col gap-4">
        <label
          htmlFor="ast-expression"
          className="uppercase tracking-widest3 text-xs"
          style={{ color: accent }}
        >
          Expression
        </label>
        <input
          id="ast-expression"
          type="text"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          className="w-full bg-bgdark/40 border border-white/10 rounded-md px-4 py-3 font-mono text-base text-textp outline-none focus:border-white/30 transition-colors"
          placeholder="2 + 3 * 4"
        />

        <p className="text-textp/60 text-sm leading-relaxed">
          Type any infix arithmetic expression. The parser will tokenise it,
          fold it into an AST, hand the tree to Graphviz, and render the SVG
          in the panel on the right.
        </p>

        <div className="mt-2 rounded-md border border-dashed border-white/15 bg-bgdark/40 p-4 text-textp/55 text-xs leading-relaxed">
          <span className="block uppercase tracking-widest3 mb-2 text-textp/70">
            Placeholder
          </span>
          The lex/parse/render pipeline will be wired up here. Keep the
          interface — input + tree pane — and replace the right-hand stub
          with the live Graphviz render once the parser lands.
        </div>
      </div>

      {/* Right — tree render area (stub) */}
      <div className="relative bg-bgcard rounded-xl min-h-[420px] flex flex-col items-center justify-center p-8 overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 0%, rgba(255,255,255,0.04) 0%, transparent 60%)",
          }}
        />
        <div className="relative flex flex-col items-center gap-4 text-center">
          <span
            className="font-mono text-xs uppercase tracking-widest3"
            style={{ color: accent }}
          >
            AST Preview
          </span>
          <p
            className="font-serif italic font-normal text-2xl md:text-3xl text-textp/85 tracking-[-0.01em] max-w-md"
          >
            The tree for{" "}
            <span className="font-mono text-base not-italic">
              {expression || "<empty>"}
            </span>{" "}
            will appear here.
          </p>
          <p className="text-textp/55 text-sm max-w-sm">
            Graphviz output will mount in this panel once the parser pipeline
            is connected.
          </p>
        </div>
      </div>
    </div>
  );
}
