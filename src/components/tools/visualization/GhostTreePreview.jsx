import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import ASTTree from "./ASTTree";
import { astToHierarchy, parseExpression } from "./parser";

const SAMPLES = [
  "2 + 3 * 4",
  "(1 + 2) * (3 - 4)",
  "a + b * c",
  "((2 + 3) * 4) / 5",
  "x * y + z / 2",
];

// Cycle through the example expressions, parsing each one and feeding it
// to ASTTree at 30% opacity. Used as the canvas's ambient empty state so
// the user sees the tool *being itself* before they type anything.
export default function GhostTreePreview() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduce) return; // Pin on the first sample for reduced-motion users.
    const interval = setInterval(
      () => setIndex((i) => (i + 1) % SAMPLES.length),
      6000,
    );
    return () => clearInterval(interval);
  }, [reduce]);

  const tree = (() => {
    try {
      return astToHierarchy(parseExpression(SAMPLES[index]));
    } catch {
      return null;
    }
  })();

  if (!tree) return null;

  return (
    <div
      aria-hidden
      className="absolute inset-0 pointer-events-none"
      style={{ opacity: 0.3 }}
    >
      <ASTTree key={index} data={tree} generation={index} />
    </div>
  );
}
