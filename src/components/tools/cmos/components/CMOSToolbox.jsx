// Left-side toolbox — adds components, lists samples, exposes input
// toggles, and houses the canvas-level destructive actions.

import { SAMPLES } from "../engine/samples";

const COMPONENT_BUTTONS = [
  { type: "PMOS", label: "PMOS", Icon: IconPMOS },
  { type: "NMOS", label: "NMOS", Icon: IconNMOS },
  { type: "INPUT", label: "Input", Icon: IconInput },
  { type: "OUTPUT", label: "Output", Icon: IconOutput },
];

export default function CMOSToolbox({
  onAdd,
  onLoadSample,
  onClear,
  onExportJSON,
  onExportCSV,
  inputs,
  inputValues,
  onToggleInput,
  onAddInput,
  onRemoveInput,
  accent,
}) {
  return (
    <aside
      className="w-[220px] shrink-0 bg-bgcard border-r border-white/10 flex flex-col"
      style={{ height: 680 }}
    >
      <div className="px-5 pt-6 pb-3">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55 mb-1">
          add component
        </div>
      </div>
      <div className="px-2 mb-3">
        {COMPONENT_BUTTONS.map(({ type, label, Icon }) => (
          <button
            key={type}
            onClick={() => onAdd(type)}
            className="w-full flex items-center gap-3 px-3 py-2 text-left text-[13px] text-textp/65 hover:bg-white/5 hover:text-textp transition-colors rounded-sm"
          >
            <span
              className="w-6 h-6 flex items-center justify-center"
              style={{ color: accent }}
            >
              <Icon />
            </span>
            <span className="font-mono tracking-wide">{label}</span>
          </button>
        ))}
      </div>

      <div className="border-t border-white/10 px-5 pt-4 pb-2">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55 mb-2">
          inputs
        </div>
      </div>
      <div className="px-3 space-y-1">
        {inputs.map((label) => (
          <div
            key={label}
            className="flex items-center justify-between px-2 py-1.5 hover:bg-white/5 rounded-sm"
          >
            <span className="font-mono text-textp/85 text-sm">{label}</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onToggleInput(label)}
                className="px-2 py-0.5 text-[11px] font-mono border rounded"
                style={{
                  color: inputValues[label] ? accent : "rgba(240,237,232,0.55)",
                  borderColor: inputValues[label]
                    ? accent
                    : "rgba(255,255,255,0.12)",
                }}
              >
                {inputValues[label] ?? 0}
              </button>
              {inputs.length > 1 && (
                <button
                  onClick={() => onRemoveInput(label)}
                  className="text-textp/40 hover:text-textp/85 text-xs px-1"
                  title={`Remove ${label}`}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        ))}
        {inputs.length < 4 && (
          <button
            onClick={onAddInput}
            className="w-full text-left px-2 py-1.5 text-[11px] uppercase tracking-widest3 text-textp/55 hover:text-textp"
          >
            + add input
          </button>
        )}
      </div>

      <div className="border-t border-white/10 px-5 pt-4 pb-2 mt-3">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55 mb-2">
          samples
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-2">
        {Object.values(SAMPLES).map((s) => (
          <button
            key={s.key}
            onClick={() => onLoadSample(s.key)}
            className="w-full text-left px-3 py-1.5 text-[12px] text-textp/65 hover:bg-white/5 hover:text-textp transition-colors rounded-sm"
          >
            <span className="font-mono tracking-wide">{s.label}</span>
          </button>
        ))}
      </div>

      <div className="border-t border-white/10 px-2 py-3">
        <div className="px-3 pb-2 text-[10px] uppercase tracking-widest3 text-textp/55">
          actions
        </div>
        <ToolbarButton label="Clear canvas" onClick={onClear} />
        <ToolbarButton label="Export JSON" onClick={onExportJSON} />
        <ToolbarButton label="Export truth table CSV" onClick={onExportCSV} />
      </div>
    </aside>
  );
}

function ToolbarButton({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left px-3 py-2 text-[12px] text-textp/55 hover:text-textp hover:bg-white/5 transition-colors rounded-sm"
    >
      {label}
    </button>
  );
}

function IconPMOS() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="6" y="3" width="4" height="10" stroke="currentColor" strokeWidth="1.2" />
      <line x1="0" y1="8" x2="4" y2="8" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="5" cy="8" r="1.2" stroke="currentColor" strokeWidth="1.2" />
      <line x1="8" y1="0" x2="8" y2="2" stroke="currentColor" strokeWidth="1.2" />
      <line x1="8" y1="14" x2="8" y2="16" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
function IconNMOS() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="6" y="3" width="4" height="10" stroke="currentColor" strokeWidth="1.2" />
      <line x1="0" y1="8" x2="6" y2="8" stroke="currentColor" strokeWidth="1.2" />
      <line x1="8" y1="0" x2="8" y2="2" stroke="currentColor" strokeWidth="1.2" />
      <line x1="8" y1="14" x2="8" y2="16" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
function IconInput() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="6" cy="8" r="4" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10 8h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
function IconOutput() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="6" y="4" width="8" height="8" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2 8h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
