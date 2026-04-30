// Hand-drawn SVG icons — one per tool, all share the same stroke style.
const stroke = "currentColor";

export default function ToolIcon({ name, size = 64, className = "" }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 64 64",
    fill: "none",
    stroke,
    strokeWidth: 1.2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
  };

  switch (name) {
    case "clock":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="22" />
          <path d="M32 14v18l12 6" />
          <circle cx="32" cy="32" r="1.6" fill={stroke} />
          <path d="M32 6v4M32 54v4M6 32h4M54 32h4" />
        </svg>
      );
    case "transistor":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="20" />
          <path d="M22 18v28M22 28h12M22 36h12" />
          <path d="M34 22l10-6M34 42l10 6M34 32h12" />
          <path d="M44 14v6M44 50v-6" />
        </svg>
      );
    case "graph":
      return (
        <svg {...common}>
          <circle cx="14" cy="20" r="3" />
          <circle cx="50" cy="14" r="3" />
          <circle cx="32" cy="34" r="3" />
          <circle cx="16" cy="48" r="3" />
          <circle cx="50" cy="48" r="3" />
          <path d="M16 22l14 10M48 16l-14 16M30 36L18 46M34 36l14 10M32 34v-6" />
        </svg>
      );
    case "grid":
      return (
        <svg {...common}>
          <rect x="10" y="10" width="44" height="44" rx="2" />
          <path d="M10 24h44M10 40h44M24 10v44M40 10v44" />
          <rect x="24" y="10" width="16" height="14" fill={stroke} fillOpacity="0.18" />
          <rect x="40" y="24" width="14" height="16" fill={stroke} fillOpacity="0.18" />
        </svg>
      );
    case "wave":
      return (
        <svg {...common}>
          <path d="M4 32h6l4-14 6 28 4-22 6 16 4-10 6 14 4-6 6 0 6 -2" />
          <path d="M4 50h56" strokeOpacity="0.4" />
          <path d="M4 14h56" strokeOpacity="0.2" />
        </svg>
      );
    case "logo":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="14" />
          <path d="M32 18v-8M32 54v-8M18 32h-8M54 32h-8M22 22l-6-6M42 22l6-6M22 42l-6 6M42 42l6 6" />
          <circle cx="32" cy="32" r="3" fill={stroke} />
        </svg>
      );
    default:
      return null;
  }
}
