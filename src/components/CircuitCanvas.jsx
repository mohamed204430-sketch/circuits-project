import { useEffect, useRef } from "react";

// Live PCB-style canvas: faint mint trace lines on a grid with random gaps,
// pulsing nodes at intersections, and bright signal dots that travel along
// the traces and gravitate toward the cursor.
const NUM_SIGNALS = 18;

export default function CircuitCanvas() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let W = 0;
    let H = 0;
    let traces = [];
    let nodes = [];
    let signals = [];
    let mouseX = -10000;
    let mouseY = -10000;

    const rng = (a, b) => a + Math.random() * (b - a);

    function spawnSignal() {
      if (!traces.length) return null;
      const t = traces[Math.floor(Math.random() * traces.length)];
      const speed = rng(1, 3);
      const fwd = Math.random() < 0.5;
      if (t.orient === "h") {
        return {
          orient: "h",
          x: fwd ? t.x1 : t.x2,
          y: t.y,
          vx: (fwd ? 1 : -1) * speed,
          vy: 0,
          x1: t.x1,
          x2: t.x2,
        };
      }
      return {
        orient: "v",
        x: t.x,
        y: fwd ? t.y1 : t.y2,
        vx: 0,
        vy: (fwd ? 1 : -1) * speed,
        y1: t.y1,
        y2: t.y2,
      };
    }

    function buildLayout() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      traces = [];
      nodes = [];

      const grid = Math.max(70, Math.floor(W / 18));
      const yLines = [];
      const xLines = [];

      for (let y = grid / 2; y < H; y += grid) {
        yLines.push(y);
        let x = 0;
        while (x < W) {
          const segW = rng(80, 360);
          const gap = rng(30, 90);
          const x1 = x;
          const x2 = Math.min(x + segW, W);
          if (x2 - x1 > 24) traces.push({ orient: "h", x1, x2, y });
          x = x2 + gap;
        }
      }

      for (let x = grid / 2; x < W; x += grid) {
        xLines.push(x);
        let y = 0;
        while (y < H) {
          const segH = rng(80, 360);
          const gap = rng(30, 90);
          const y1 = y;
          const y2 = Math.min(y + segH, H);
          if (y2 - y1 > 24) traces.push({ orient: "v", x, y1, y2 });
          y = y2 + gap;
        }
      }

      for (const yL of yLines) {
        for (const xL of xLines) {
          const hasH = traces.some(
            (t) =>
              t.orient === "h" &&
              t.y === yL &&
              xL >= t.x1 &&
              xL <= t.x2,
          );
          const hasV = traces.some(
            (t) =>
              t.orient === "v" &&
              t.x === xL &&
              yL >= t.y1 &&
              yL <= t.y2,
          );
          if (hasH && hasV) {
            nodes.push({
              x: xL,
              y: yL,
              phase: Math.random() * Math.PI * 2,
            });
          }
        }
      }

      signals = [];
      for (let i = 0; i < NUM_SIGNALS; i++) {
        const s = spawnSignal();
        if (s) signals.push(s);
      }
    }

    buildLayout();

    const onResize = () => buildLayout();
    const onMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    const onLeave = () => {
      mouseX = -10000;
      mouseY = -10000;
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);

    let raf;
    const loop = (t) => {
      ctx.clearRect(0, 0, W, H);

      // 1) trace lines
      ctx.strokeStyle = "rgba(168, 213, 162, 0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const tr of traces) {
        if (tr.orient === "h") {
          ctx.moveTo(tr.x1, tr.y);
          ctx.lineTo(tr.x2, tr.y);
        } else {
          ctx.moveTo(tr.x, tr.y1);
          ctx.lineTo(tr.x, tr.y2);
        }
      }
      ctx.stroke();

      // 2) pulsing nodes
      for (const n of nodes) {
        const pulse = (Math.sin(t * 0.001 + n.phase) + 1) / 2;
        ctx.fillStyle = `rgba(168, 213, 162, ${0.25 + pulse * 0.45})`;
        ctx.shadowColor = "rgba(168, 213, 162, 0.7)";
        ctx.shadowBlur = 4 + pulse * 8;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 1.8 + pulse * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // 3) traveling signals
      for (let i = 0; i < signals.length; i++) {
        const s = signals[i];
        if (!s) {
          signals[i] = spawnSignal();
          continue;
        }

        // Cursor proximity → speed up within 150px
        const dx = mouseX - s.x;
        const dy = mouseY - s.y;
        const distSq = dx * dx + dy * dy;
        let mul = 1;
        if (distSq < 22500) {
          const dist = Math.sqrt(distSq);
          mul = 1 + (1 - dist / 150) * 1.5;
        }

        s.x += s.vx * mul;
        s.y += s.vy * mul;

        const off =
          s.orient === "h"
            ? s.x < s.x1 - 6 || s.x > s.x2 + 6
            : s.y < s.y1 - 6 || s.y > s.y2 + 6;
        if (off) {
          signals[i] = spawnSignal();
          continue;
        }

        // Draw with glow + small trailing dot
        ctx.shadowColor = "#a8d5a2";
        ctx.shadowBlur = 15;
        ctx.fillStyle = "#a8d5a2";
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 8;
        ctx.fillStyle = "rgba(168, 213, 162, 0.45)";
        ctx.beginPath();
        ctx.arc(s.x - s.vx * 4, s.y - s.vy * 4, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="absolute inset-0 w-full h-full"
    />
  );
}
