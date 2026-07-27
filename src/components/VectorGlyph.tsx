"use client";

/**
 * Renders the first N dimensions of an embedding as a barcode.
 * Bar height = magnitude, color = sign. This is the literal content of
 * "an embedding" - not a metaphor, an actual slice of the real vector -
 * which is the point: it should look almost, but not quite, random.
 */
export default function VectorGlyph({
  vector,
  dims = 48,
  className = "",
}: {
  vector: number[];
  dims?: number;
  className?: string;
}) {
  const slice = vector.slice(0, dims);
  const max = Math.max(...slice.map((v) => Math.abs(v)), 0.0001);

  return (
    <div
      className={`flex items-end gap-[1.5px] h-6 ${className}`}
      aria-hidden="true"
      title={`first ${dims} of ${vector.length} dimensions`}
    >
      {slice.map((v, i) => {
        const h = Math.max(2, Math.round((Math.abs(v) / max) * 24));
        const positive = v >= 0;
        return (
          <span
            key={i}
            style={{
              height: `${h}px`,
              width: "2px",
              background: positive ? "var(--signal)" : "var(--drift)",
              opacity: 0.4 + (Math.abs(v) / max) * 0.6,
            }}
          />
        );
      })}
    </div>
  );
}
