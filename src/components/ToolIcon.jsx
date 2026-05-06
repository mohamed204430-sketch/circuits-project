// Decorative AST-tree icons. Each tool slot picks a different shape so the
// magazine's visual rhythm doesn't repeat — full balanced, left-heavy,
// right-heavy, depth-chain, and a shallow minimal variant. All five share
// the same viewBox, stroke style, and node radius so the visual weight is
// consistent across cards regardless of which one renders.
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
    // Full balanced binary tree, depth 2 — root + 2 + 4 = 7 nodes.
    case "tree-full":
      return (
        <svg {...common}>
          <path d="M32 12L20 32M32 12L44 32M20 32L12 52M20 32L28 52M44 32L36 52M44 32L52 52" />
          <circle cx="32" cy="12" r="3" fill={stroke} />
          <circle cx="20" cy="32" r="3" fill={stroke} />
          <circle cx="44" cy="32" r="3" fill={stroke} />
          <circle cx="12" cy="52" r="3" fill={stroke} />
          <circle cx="28" cy="52" r="3" fill={stroke} />
          <circle cx="36" cy="52" r="3" fill={stroke} />
          <circle cx="52" cy="52" r="3" fill={stroke} />
        </svg>
      );

    // Left-heavy: left subtree has two children, right has one — 6 nodes.
    case "tree-left":
      return (
        <svg {...common}>
          <path d="M32 12L20 32M32 12L46 32M20 32L10 52M20 32L28 52M46 32L46 52" />
          <circle cx="32" cy="12" r="3" fill={stroke} />
          <circle cx="20" cy="32" r="3" fill={stroke} />
          <circle cx="46" cy="32" r="3" fill={stroke} />
          <circle cx="10" cy="52" r="3" fill={stroke} />
          <circle cx="28" cy="52" r="3" fill={stroke} />
          <circle cx="46" cy="52" r="3" fill={stroke} />
        </svg>
      );

    // Right-heavy mirror of the above — 6 nodes.
    case "tree-right":
      return (
        <svg {...common}>
          <path d="M32 12L18 32M32 12L44 32M18 32L18 52M44 32L36 52M44 32L54 52" />
          <circle cx="32" cy="12" r="3" fill={stroke} />
          <circle cx="18" cy="32" r="3" fill={stroke} />
          <circle cx="44" cy="32" r="3" fill={stroke} />
          <circle cx="18" cy="52" r="3" fill={stroke} />
          <circle cx="36" cy="52" r="3" fill={stroke} />
          <circle cx="54" cy="52" r="3" fill={stroke} />
        </svg>
      );

    // Depth chain — 3 levels with one chain extending to depth 3, 6 nodes.
    case "tree-deep":
      return (
        <svg {...common}>
          <path d="M32 10L22 26M32 10L46 26M22 26L14 42M22 26L30 42M14 42L14 58" />
          <circle cx="32" cy="10" r="3" fill={stroke} />
          <circle cx="22" cy="26" r="3" fill={stroke} />
          <circle cx="46" cy="26" r="3" fill={stroke} />
          <circle cx="14" cy="42" r="3" fill={stroke} />
          <circle cx="30" cy="42" r="3" fill={stroke} />
          <circle cx="14" cy="58" r="3" fill={stroke} />
        </svg>
      );

    // Minimal shallow tree — root + 3 direct children + 1 grandchild, 5 nodes.
    case "tree-min":
      return (
        <svg {...common}>
          <path d="M32 14L14 36M32 14L32 36M32 14L50 36M32 36L32 56" />
          <circle cx="32" cy="14" r="3" fill={stroke} />
          <circle cx="14" cy="36" r="3" fill={stroke} />
          <circle cx="32" cy="36" r="3" fill={stroke} />
          <circle cx="50" cy="36" r="3" fill={stroke} />
          <circle cx="32" cy="56" r="3" fill={stroke} />
        </svg>
      );

    default:
      return null;
  }
}
