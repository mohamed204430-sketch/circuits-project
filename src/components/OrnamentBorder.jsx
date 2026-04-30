export default function OrnamentBorder({ className = "" }) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`}>
      <span className="ornament ornament-tl" />
      <span className="ornament ornament-tr" />
      <span className="ornament ornament-bl" />
      <span className="ornament ornament-br" />
    </div>
  );
}
