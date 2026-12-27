import { hogwarts } from "@/lib/art/hogwarts.mjs";

export function Castle({ decorative = false }: { decorative?: boolean }) {
  const { viewBox, strokes } = hogwarts();
  return (
    <svg
      viewBox={viewBox}
      className="castle"
      role="img"
      aria-hidden={decorative}
      aria-label={decorative ? undefined : "Hogwarts Castle under a crescent moon"}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {strokes.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
