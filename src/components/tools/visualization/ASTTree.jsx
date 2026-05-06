import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import { hierarchy, tree as d3tree } from "d3-hierarchy";
import { playTick, playWhoosh } from "./audioCues";

// S-curve edge generator: leaves the parent going straight down for ~30%
// of the vertical distance, smoothly curves to align with the child, then
// enters the child going straight down for ~20%. Reads more like organic
// branch growth than d3-shape's default linkVertical(), which curves the
// whole way.
function sCurvePath(sx, sy, tx, ty) {
  const dy = ty - sy;
  const yA = sy + 0.3 * dy;          // end of parent-side straight
  const yB = ty - 0.2 * dy;          // start of child-side straight
  // Cubic with both control points on the X of their endpoint, so the
  // curve enters and exits vertically — gives the organic-bend feel.
  const c1y = sy + 0.55 * dy;
  const c2y = ty - 0.55 * dy;
  return `M ${sx} ${sy} L ${sx} ${yA} C ${sx} ${c1y}, ${tx} ${c2y}, ${tx} ${yB} L ${tx} ${ty}`;
}

// ────────────────────────────────────────────────────────────────────────────
// Geometry
// ────────────────────────────────────────────────────────────────────────────

const PAD = 56; // viewBox padding around the tree
const NODE_GAP_X = 110;
const NODE_GAP_Y = 130;

const NODE_W = 92;
const NODE_H = 52;
const NODE_RX = 14;

// ────────────────────────────────────────────────────────────────────────────
// Animation timing — exact times per the spec
// ────────────────────────────────────────────────────────────────────────────

const PULSE_MS = 200;          // Stage 1: canvas brighten
const ROOT_MS = 300;           // Stage 2: root scale-in
const EDGE_MS = 250;           // Stage 3a: per-level edge draw-in
const NODE_MS = 250;           // Stage 3b: per-level node pop-in
const SETTLE_MS = 600;         // Stage 4: post-build pulse
const EASE = [0.16, 1, 0.3, 1];

// Per-level start (in ms): edges begin first, nodes follow.
// depth 0 (root) → starts at PULSE_MS, completes at PULSE_MS + ROOT_MS.
// depth d ≥ 1   → edges at  PULSE_MS + ROOT_MS + (d-1) * (EDGE_MS + NODE_MS)
//                 nodes at  + EDGE_MS afterwards.
function levelTimings(depth) {
  if (depth === 0) {
    return { edgeStart: 0, nodeStart: PULSE_MS, nodeDuration: ROOT_MS };
  }
  const base = PULSE_MS + ROOT_MS + (depth - 1) * (EDGE_MS + NODE_MS);
  return {
    edgeStart: base,
    edgeDuration: EDGE_MS,
    nodeStart: base + EDGE_MS,
    nodeDuration: NODE_MS,
  };
}

function totalBuildMs(maxDepth) {
  if (maxDepth === 0) return PULSE_MS + ROOT_MS;
  return PULSE_MS + ROOT_MS + maxDepth * (EDGE_MS + NODE_MS);
}

// ────────────────────────────────────────────────────────────────────────────
// Palette — pulled from the site's existing tool accents
// ────────────────────────────────────────────────────────────────────────────

const TYPE_COLORS = {
  operator: "#c9a84c", // gold
  number: "#a8d5a2",   // mint
  variable: "#b9a8e6", // lavender
};

const TYPE_LABELS = {
  operator: "Operator",
  number: "Number",
  variable: "Variable",
};

// Build a path between two nodes using the S-curve generator.
const linkPath = (link) =>
  sCurvePath(link.source.x, link.source.y, link.target.x, link.target.y);

// ────────────────────────────────────────────────────────────────────────────
// Hash a node id to a stable phase 0..1 so per-node breathing doesn't sync
// across the tree. Same id always gets the same phase (no jitter).
// ────────────────────────────────────────────────────────────────────────────

function phaseFromId(id) {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = ((h << 5) + h + id.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}

// ────────────────────────────────────────────────────────────────────────────
// Pan / zoom motion controller (mouse + touch + wheel)
// ────────────────────────────────────────────────────────────────────────────

function usePanZoom() {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const k = useMotionValue(1);

  // Pointer state for drag and pinch.
  const pointers = useRef(new Map());
  const dragStart = useRef(null);
  const pinchStart = useRef(null);

  // Track moved-since-default so the parent can show a Recenter button.
  const [hasMoved, setHasMoved] = useState(false);
  const markMoved = useCallback(() => setHasMoved(true), []);

  const recenter = useCallback(() => {
    const opts = { duration: 0.6, ease: EASE };
    animate(x, 0, opts);
    animate(y, 0, opts);
    animate(k, 1, opts);
    setHasMoved(false);
  }, [x, y, k]);

  const onPointerDown = useCallback(
    (e) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.current.size === 1) {
        dragStart.current = {
          startClientX: e.clientX,
          startClientY: e.clientY,
          startX: x.get(),
          startY: y.get(),
        };
        pinchStart.current = null;
      } else if (pointers.current.size === 2) {
        const [a, b] = Array.from(pointers.current.values());
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        pinchStart.current = {
          dist: Math.hypot(dx, dy),
          centerX: (a.x + b.x) / 2,
          centerY: (a.y + b.y) / 2,
          startK: k.get(),
          startX: x.get(),
          startY: y.get(),
        };
        dragStart.current = null;
      }
    },
    [x, y, k],
  );

  const onPointerMove = useCallback(
    (e) => {
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.current.size === 1 && dragStart.current) {
        const dx = e.clientX - dragStart.current.startClientX;
        const dy = e.clientY - dragStart.current.startClientY;
        x.set(dragStart.current.startX + dx);
        y.set(dragStart.current.startY + dy);
        if (Math.abs(dx) + Math.abs(dy) > 4) markMoved();
      } else if (pointers.current.size === 2 && pinchStart.current) {
        const [a, b] = Array.from(pointers.current.values());
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / pinchStart.current.dist;
        const newK = Math.max(0.4, Math.min(2.6, pinchStart.current.startK * ratio));
        k.set(newK);
        markMoved();
      }
    },
    [x, y, k, markMoved],
  );

  const onPointerUp = useCallback((e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size < 1) dragStart.current = null;
  }, []);

  return {
    x,
    y,
    k,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    recenter,
    hasMoved,
    markMoved,
  };
}

// ────────────────────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────────────────────

const ASTTree = forwardRef(function ASTTree(
  {
    data,
    audioOn = false,
    onBuildStart,
    onBuildEnd,
    onSelectNode,
    selectedId = null,
    differingIds = null,
  },
  externalRef,
) {
  const reduceMotion = useReducedMotion();
  const svgRef = useRef(null);
  const pz = usePanZoom();

  // Initialise to the right phase up front so we never call setState
  // synchronously inside the effect below. Parent re-mounts via
  // `key={generation}` so this initialiser re-fires on each rebuild.
  const [phase, setPhase] = useState(() => (reduceMotion ? "idle" : "building"));
  const [hovered, setHovered] = useState(null);

  // Recompute layout when the data changes.
  const layout = useMemo(() => {
    if (!data) return null;

    const root = hierarchy(data);
    d3tree().nodeSize([NODE_GAP_X, NODE_GAP_Y])(root);

    const nodes = root.descendants();
    const links = root.links();

    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    for (const n of nodes) {
      if (n.x < xMin) xMin = n.x;
      if (n.x > xMax) xMax = n.x;
      if (n.y < yMin) yMin = n.y;
      if (n.y > yMax) yMax = n.y;
    }

    const halfW = NODE_W / 2 + PAD;
    const halfH = NODE_H / 2 + PAD;
    const vbX = xMin - halfW;
    const vbY = yMin - halfH;
    const vbW = xMax - xMin + halfW * 2;
    const vbH = yMax - yMin + halfH * 2;
    const maxDepth = root.height;

    return { root, nodes, links, vbX, vbY, vbW, vbH, maxDepth };
  }, [data]);

  // Drive the build → idle state machine. Phase starts at "building"
  // (or "idle" under reduce-motion) via the useState initialiser; we
  // never setState synchronously here. Parent re-keys on `generation`
  // so a new build starts a fresh component mount.
  useEffect(() => {
    if (!layout) return;
    onBuildStart?.();

    if (reduceMotion) {
      onBuildEnd?.();
      return;
    }

    // Schedule per-node "tick" sounds at the moment each one arrives.
    const timers = [];
    if (audioOn) {
      for (const n of layout.nodes) {
        const t = levelTimings(n.depth);
        const fireAt = t.nodeStart + (t.nodeDuration ?? ROOT_MS) * 0.4;
        timers.push(setTimeout(() => playTick(n.depth), fireAt));
      }
    }

    const total = totalBuildMs(layout.maxDepth);
    const finishAt = total + SETTLE_MS;
    const finishTimer = setTimeout(() => {
      setPhase("idle");
      onBuildEnd?.();
      if (audioOn) playWhoosh();
    }, finishAt);
    timers.push(finishTimer);

    return () => {
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, reduceMotion, audioOn]);

  // Zoom toward the canvas centre by `factor`. The viewport-pixel centre is
  // the anchor: after scaling, the same screen point still maps to the same
  // viewBox point, so zooming feels like it's pivoting on the middle of the
  // visible canvas rather than jumping the tree around.
  const zoomBy = useCallback(
    (factor) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const k0 = pz.k.get();
      const k1 = Math.max(0.4, Math.min(2.6, k0 * factor));
      if (k1 === k0) return;
      const ratio = k1 / k0;
      const opts = { duration: 0.25, ease: EASE };
      animate(pz.x, cx - (cx - pz.x.get()) * ratio, opts);
      animate(pz.y, cy - (cy - pz.y.get()) * ratio, opts);
      animate(pz.k, k1, opts);
      pz.markMoved();
    },
    [pz],
  );

  // Expose recenter / svg-node / zoom imperatively (parent wires "Recenter",
  // SVG download, and the explicit "+/−" buttons).
  useImperativeHandle(externalRef, () => ({
    recenter: pz.recenter,
    hasMoved: () => pz.hasMoved,
    getSvgElement: () => svgRef.current,
    zoomIn: () => zoomBy(1.25),
    zoomOut: () => zoomBy(0.8),
  }));

  // Click on empty canvas (not on a node) → clear selection. Pan moves are
  // ignored thanks to the same downRef-threshold trick used inside NodeShape.
  // Declared before the early return so hooks stay in stable order.
  const canvasDownRef = useRef(null);

  if (!layout) return null;

  const { nodes, links, vbX, vbY, vbW, vbH, root } = layout;
  const rootNode = root; // for the soft glow aura behind the root

  const handleCanvasPointerDown = (e) => {
    pz.onPointerDown(e);
    canvasDownRef.current = { x: e.clientX, y: e.clientY };
  };
  const handleCanvasClick = (e) => {
    // Only fire when the click landed on the <svg> itself or the pan-zoom
    // wrapper <g> — never when a node element is the target.
    const tag = e.target.tagName;
    if (tag !== "svg" && tag !== "g") return;
    if (!canvasDownRef.current) return;
    const dx = Math.abs(e.clientX - canvasDownRef.current.x);
    const dy = Math.abs(e.clientY - canvasDownRef.current.y);
    if (dx + dy < 4 && selectedId) onSelectNode?.(null);
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      role="img"
      aria-label="Abstract syntax tree"
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={pz.onPointerMove}
      onPointerUp={pz.onPointerUp}
      onPointerCancel={pz.onPointerUp}
      onClick={handleCanvasClick}
      style={{
        width: "100%",
        height: "100%",
        cursor: "grab",
        // touchAction "none" disables browser-native pan/pinch on the canvas
        // so our pointer-event-driven pan + pinch can capture them. Mouse
        // wheel is left to the page (no onWheel handler) — page scroll is
        // never hijacked by the canvas.
        touchAction: "none",
        userSelect: "none",
      }}
    >
      <defs>
        {/* One glow filter per node type. Larger stdDeviation gives a
            broader halo; we duplicate-merge so the highlight overpowers
            the source slightly without blowing it out. */}
        {Object.entries(TYPE_COLORS).map(([type, color]) => (
          <filter
            key={`glow-${type}`}
            id={`glow-${type}`}
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
          >
            <feGaussianBlur stdDeviation="6" result="b1" />
            <feFlood floodColor={color} floodOpacity="0.55" result="c1" />
            <feComposite in="c1" in2="b1" operator="in" result="g1" />
            <feMerge>
              <feMergeNode in="g1" />
              <feMergeNode in="g1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        ))}

        {/* Stronger glow used while hover'd / for the root aura */}
        {Object.entries(TYPE_COLORS).map(([type, color]) => (
          <filter
            key={`glow-strong-${type}`}
            id={`glow-strong-${type}`}
            x="-80%"
            y="-80%"
            width="260%"
            height="260%"
          >
            <feGaussianBlur stdDeviation="11" result="b1" />
            <feFlood floodColor={color} floodOpacity="0.85" result="c1" />
            <feComposite in="c1" in2="b1" operator="in" result="g1" />
            <feMerge>
              <feMergeNode in="g1" />
              <feMergeNode in="g1" />
              <feMergeNode in="g1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        ))}

        {/* Per-edge linear gradients: parent colour → child colour. Each
            gradient is positioned along the path's bounding box so the
            transition aligns with the edge geometry. */}
        {links.map((link) => {
          const id = `edge-grad-${link.source.data.id}-${link.target.data.id}`;
          const parent = TYPE_COLORS[link.source.data.type];
          const child = TYPE_COLORS[link.target.data.type];
          return (
            <linearGradient
              key={id}
              id={id}
              gradientUnits="userSpaceOnUse"
              x1={link.source.x}
              y1={link.source.y}
              x2={link.target.x}
              y2={link.target.y}
            >
              <stop offset="0%" stopColor={parent} stopOpacity="0.85" />
              <stop offset="100%" stopColor={child} stopOpacity="0.85" />
            </linearGradient>
          );
        })}
      </defs>

      {/* Pan/zoom container */}
      <motion.g style={{ x: pz.x, y: pz.y, scale: pz.k, transformOrigin: "0 0" }}>
        {/* Idle tree-wide breath (1.0 → 1.005 → 1.0). Nested inside the
            pan/zoom group so it scales with user interaction. */}
        <motion.g
          animate={
            phase === "idle" && !reduceMotion
              ? { scale: [1, 1.005, 1] }
              : { scale: 1 }
          }
          transition={
            phase === "idle" && !reduceMotion
              ? { duration: 4, ease: "easeInOut", repeat: Infinity }
              : { duration: 0 }
          }
          style={{ transformOrigin: `${rootNode.x}px ${rootNode.y}px` }}
        >
          {/* Root-node aura — a soft radial glow that lives behind the rest */}
          <RootAura node={rootNode} phase={phase} reduceMotion={reduceMotion} />

          {/* Edges */}
          <g fill="none">
            {links.map((link) => {
              const t = levelTimings(link.target.depth);
              return (
                <EdgePair
                  key={`${link.source.data.id}-${link.target.data.id}`}
                  link={link}
                  startMs={t.edgeStart}
                  durationMs={t.edgeDuration}
                  phase={phase}
                  reduceMotion={reduceMotion}
                />
              );
            })}
          </g>

          {/* Nodes */}
          <g>
            {nodes.map((n) => {
              const t = levelTimings(n.depth);
              const phase01 = phaseFromId(n.data.id);
              const isDifferent = differingIds?.has?.(n.data.id);
              const isSelected = selectedId === n.data.id;
              return (
                <NodeShape
                  key={n.data.id}
                  node={n}
                  startMs={t.nodeStart}
                  durationMs={t.nodeDuration ?? ROOT_MS}
                  phase={phase}
                  isRoot={n.depth === 0}
                  isHovered={hovered === n.data.id}
                  isSelected={isSelected}
                  isDifferent={isDifferent}
                  onHover={(on) => setHovered(on ? n.data.id : null)}
                  onSelect={() => onSelectNode?.(n.data)}
                  breathPhase={phase01}
                  reduceMotion={reduceMotion}
                />
              );
            })}
          </g>
        </motion.g>
      </motion.g>

      {/* Hover tooltip — positioned in viewBox space, follows the hovered node */}
      <AnimatePresence>
        {hovered &&
          (() => {
            const n = nodes.find((node) => node.data.id === hovered);
            if (!n) return null;
            const label = TYPE_LABELS[n.data.type] ?? "Node";
            return (
              <Tooltip
                key={`tip-${hovered}`}
                x={n.x}
                y={n.y - NODE_H / 2 - 14}
                color={TYPE_COLORS[n.data.type]}
                label={label}
              />
            );
          })()}
      </AnimatePresence>
    </svg>
  );
});

export default ASTTree;

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function RootAura({ node, phase, reduceMotion }) {
  const color = TYPE_COLORS[node.data.type];
  // Aura strength swells slightly during build, then settles to a steady glow.
  return (
    <motion.circle
      cx={node.x}
      cy={node.y}
      r={68}
      fill={color}
      filter={`url(#glow-strong-${node.data.type})`}
      initial={{ opacity: 0 }}
      animate={
        reduceMotion
          ? { opacity: 0.18 }
          : phase === "idle"
          ? { opacity: [0.18, 0.24, 0.18] }
          : { opacity: 0.22 }
      }
      transition={
        reduceMotion
          ? { duration: 0 }
          : phase === "idle"
          ? { duration: 5, ease: "easeInOut", repeat: Infinity }
          : { delay: PULSE_MS / 1000, duration: 0.6, ease: EASE }
      }
      pointerEvents="none"
    />
  );
}

function EdgePair({ link, startMs, durationMs = EDGE_MS, phase, reduceMotion }) {
  const d = linkPath(link);
  const dx = link.target.x - link.source.x;
  const dy = link.target.y - link.source.y;
  // Rough length is enough for the dasharray (the path is monotonic-y
  // with a smooth Bézier — no wild detours). 1.15× compensates for curve.
  const len = Math.hypot(dx, dy) * 1.15 + 12;
  const gradId = `edge-grad-${link.source.data.id}-${link.target.data.id}`;

  // Idle "light pulse" travels parent → child every 7s. Implemented as a
  // short overlay dash that slides along the same path.
  const PULSE_GAP = 7;
  const pulseLen = 24;

  return (
    <>
      {/* Main edge — gradient stroke, draws in via stroke-dashoffset */}
      <motion.path
        d={d}
        stroke={`url(#${gradId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray={len}
        initial={
          reduceMotion
            ? { strokeDashoffset: 0, opacity: 1 }
            : { strokeDashoffset: len, opacity: 0 }
        }
        animate={{ strokeDashoffset: 0, opacity: 1 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                duration: durationMs / 1000,
                ease: EASE,
                delay: startMs / 1000,
                opacity: { duration: 0.18, delay: startMs / 1000 },
              }
        }
      />

      {/* Idle traveling pulse — only after build, only if motion enabled */}
      {phase === "idle" && !reduceMotion && (
        <motion.path
          d={d}
          stroke={`url(#${gradId})`}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${pulseLen} ${len + pulseLen}`}
          opacity="0.55"
          initial={{ strokeDashoffset: len + pulseLen }}
          animate={{ strokeDashoffset: -pulseLen }}
          transition={{
            duration: 2.4,
            ease: "easeInOut",
            repeat: Infinity,
            repeatDelay: PULSE_GAP - 2.4,
            // Stagger so different edges pulse on different cycles.
            delay: (Math.abs(link.target.x + link.target.y) % 100) / 25,
          }}
          style={{ pointerEvents: "none" }}
        />
      )}
    </>
  );
}

function NodeShape({
  node,
  startMs,
  durationMs,
  phase,
  isRoot,
  isHovered,
  isSelected,
  isDifferent,
  onHover,
  onSelect,
  breathPhase,
  reduceMotion,
}) {
  const color = TYPE_COLORS[node.data.type];
  const filterId = `glow-${node.data.type}`;
  const strongFilterId = `glow-strong-${node.data.type}`;

  const startSec = startMs / 1000;
  const durSec = durationMs / 1000;

  // Scale animation: pop-in from 0.6, settle pulse, then breathing.
  // We compose the scale separately for build and idle phases via the
  // animate prop key.
  const buildScale = isRoot ? [0.55, 1.08, 1] : [0.6, 1.06, 1];

  const scaleAnim =
    phase === "building" && !reduceMotion
      ? {
          opacity: [0, 1, 1],
          scale: buildScale,
        }
      : {
          opacity: 1,
          scale: 1,
        };

  // Per-node idle breath — opacity 0.95↔1.0 every ~4-6s, phase-shifted by id.
  const breathAnim =
    phase === "idle" && !reduceMotion
      ? {
          opacity: [1, 0.95, 1],
        }
      : { opacity: 1 };

  // Click handler — guard against firing when the user actually meant to
  // pan. The pan threshold is checked via pointer-down coords; we only
  // fire onSelect on a clean click (no movement > 4px).
  const downRef = useRef(null);
  const handlePointerDown = (e) => {
    downRef.current = { x: e.clientX, y: e.clientY };
  };
  const handleClick = (e) => {
    if (!downRef.current) return onSelect?.(e);
    const dx = Math.abs(e.clientX - downRef.current.x);
    const dy = Math.abs(e.clientY - downRef.current.y);
    if (dx + dy < 4) onSelect?.(e);
  };

  // Hover scales largest, selected sits between hover and resting size,
  // resting is 1.0. Reduced-motion users skip the pop entirely.
  const targetScale = reduceMotion
    ? 1
    : isHovered
    ? 1.1
    : isSelected
    ? 1.05
    : 1;

  return (
    <motion.g
      style={{
        transformOrigin: `${node.x}px ${node.y}px`,
        cursor: "pointer",
      }}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        // Stop propagation so the canvas-empty handler doesn't think this
        // was an empty-canvas click.
        e.stopPropagation();
        handleClick(e);
      }}
      animate={{ scale: targetScale }}
      transition={{ duration: 0.25, ease: EASE }}
    >
      {/* Build entrance — opacity + scale together */}
      <motion.g
        style={{ transformOrigin: `${node.x}px ${node.y}px` }}
        initial={
          reduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }
        }
        animate={scaleAnim}
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                duration: durSec,
                delay: startSec,
                ease: EASE,
                times: [0, 0.6, 1],
              }
        }
      >
        {/* Idle breath — pure opacity loop, separate g so it composes
            with the entrance group above */}
        <motion.g
          animate={breathAnim}
          transition={
            phase === "idle" && !reduceMotion
              ? {
                  duration: 4 + breathPhase * 2.5,
                  ease: "easeInOut",
                  repeat: Infinity,
                  delay: breathPhase * 1.5,
                }
              : { duration: 0 }
          }
        >
          {/* Drop-shadow base layer — gives the rectangle weight */}
          <rect
            x={node.x - NODE_W / 2}
            y={node.y - NODE_H / 2 + 2}
            width={NODE_W}
            height={NODE_H}
            rx={NODE_RX}
            ry={NODE_RX}
            fill="rgba(0,0,0,0.45)"
            opacity="0.55"
          />
          {/* Glow body */}
          <rect
            x={node.x - NODE_W / 2}
            y={node.y - NODE_H / 2}
            width={NODE_W}
            height={NODE_H}
            rx={NODE_RX}
            ry={NODE_RX}
            fill="rgba(15, 17, 21, 0.9)"
            stroke={color}
            strokeWidth={isHovered ? 2.4 : 1.8}
            filter={`url(#${isHovered ? strongFilterId : filterId})`}
          />
          {/* Inner highlight rim — subtle inner shadow effect */}
          <rect
            x={node.x - NODE_W / 2 + 1}
            y={node.y - NODE_H / 2 + 1}
            width={NODE_W - 2}
            height={NODE_H - 2}
            rx={NODE_RX - 1}
            ry={NODE_RX - 1}
            fill="none"
            stroke={color}
            strokeOpacity="0.18"
            strokeWidth="1"
          />

          {/* Selection ring — appears when this node is the active selection */}
          {isSelected && (
            <rect
              x={node.x - NODE_W / 2 - 6}
              y={node.y - NODE_H / 2 - 6}
              width={NODE_W + 12}
              height={NODE_H + 12}
              rx={NODE_RX + 6}
              ry={NODE_RX + 6}
              fill="none"
              stroke={color}
              strokeWidth="1.6"
              strokeOpacity="0.85"
              strokeDasharray="4 3"
            />
          )}

          {/* Diff-pulse ring — subtle attention loop for compare mode */}
          {isDifferent && (
            <motion.rect
              x={node.x - NODE_W / 2 - 5}
              y={node.y - NODE_H / 2 - 5}
              width={NODE_W + 10}
              height={NODE_H + 10}
              rx={NODE_RX + 5}
              ry={NODE_RX + 5}
              fill="none"
              stroke={color}
              strokeWidth="1.4"
              animate={
                reduceMotion
                  ? { strokeOpacity: 0.6 }
                  : { strokeOpacity: [0.35, 0.85, 0.35] }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 2, ease: "easeInOut", repeat: Infinity }
              }
            />
          )}

          {/* Label */}
          <text
            x={node.x}
            y={node.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill={color}
            fontFamily="'JetBrains Mono', ui-monospace, monospace"
            fontSize="22"
            fontWeight="600"
            style={{ userSelect: "none", pointerEvents: "none" }}
          >
            {node.data.name}
          </text>
        </motion.g>
      </motion.g>
    </motion.g>
  );
}

function Tooltip({ x, y, color, label }) {
  // Tiny floating chip sized for the viewBox. Uses foreignObject so the
  // chip pill respects font metrics correctly across browsers.
  const w = 96;
  const h = 28;
  return (
    <motion.g
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: 0.18, ease: EASE }}
      pointerEvents="none"
    >
      <rect
        x={x - w / 2}
        y={y - h}
        width={w}
        height={h}
        rx={h / 2}
        ry={h / 2}
        fill="rgba(15,17,21,0.95)"
        stroke={color}
        strokeOpacity="0.5"
        strokeWidth="1"
      />
      <text
        x={x}
        y={y - h / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fill={color}
        fontFamily="'Inter', sans-serif"
        fontSize="11"
        fontWeight="600"
        letterSpacing="0.18em"
        style={{ textTransform: "uppercase" }}
      >
        {label}
      </text>
    </motion.g>
  );
}
