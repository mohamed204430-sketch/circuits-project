// Side toolbox for adding gates and triggering canvas-level actions.
// Ported from the reference; restyled to use the host site's tokens.

const GATE_BUTTONS = [
  { type: "INPUT", label: "Input", Icon: IconInput },
  { type: "OUTPUT", label: "Output", Icon: IconOutput },
  { type: "AND", label: "AND", Icon: IconAnd },
  { type: "OR", label: "OR", Icon: IconOr },
  { type: "NOT", label: "NOT", Icon: IconNot },
  { type: "XOR", label: "XOR", Icon: IconXor },
  { type: "NAND", label: "NAND", Icon: IconNand },
  { type: "NOR", label: "NOR", Icon: IconNor },
];

export default function GateToolbox({
  onAdd,
  onReset,
  onClear,
  onExportJSON,
  onExportTXT,
  accent,
}) {
  return (
    <aside
      className="w-[200px] shrink-0 bg-bgcard border-r border-white/10 flex flex-col"
      style={{ height: 680 }}
    >
      <div className="px-5 pt-6 pb-3">
        <div className="text-[10px] uppercase tracking-widest3 text-textp/55 mb-1">
          add gate
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2">
        {GATE_BUTTONS.map(({ type, label, Icon }) => (
          <button
            key={type}
            onClick={() => onAdd(type)}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-left text-[13px] text-textp/65 hover:bg-white/5 hover:text-textp transition-colors duration-150 rounded-sm"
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

      <div className="border-t border-white/10 px-2 py-3">
        <div className="px-3 pb-2 text-[10px] uppercase tracking-widest3 text-textp/55">
          actions
        </div>
        <ToolbarButton label="Reset sample" onClick={onReset} />
        <ToolbarButton label="Clear canvas" onClick={onClear} />
        <ToolbarButton label="Export JSON" onClick={onExportJSON} />
        <ToolbarButton label="Export TXT" onClick={onExportTXT} />
      </div>
    </aside>
  );
}

function ToolbarButton({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left px-3 py-2 text-[12px] text-textp/55 hover:text-textp hover:bg-white/5 transition-colors duration-150 rounded-sm"
    >
      {label}
    </button>
  );
}

function IconInput() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M11 8h3"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
function IconOutput() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect
        x="4"
        y="3"
        width="10"
        height="10"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M1 8h3"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
function IconAnd() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M3 3h4a5 5 0 010 10H3z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function IconOr() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M2 3c2 2 2 8 0 10 3 0 6 0 10-5-4-5-7-5-10-5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function IconNot() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M3 3l9 5-9 5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="13" cy="8" r="1.4" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
function IconXor() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M3 3c2 2 2 8 0 10 3 0 6 0 10-5-4-5-7-5-10-5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M1 3c2 2 2 8 0 10"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function IconNand() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M3 3h3a5 5 0 010 10H3z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="13" cy="8" r="1.2" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
function IconNor() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M2 3c2 2 2 8 0 10 3 0 5 0 9-5-4-5-6-5-9-5z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="13" cy="8" r="1.2" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
