import { hogwarts } from "@/lib/art/hogwarts.mjs";

export function Castle() {
  const { viewBox, strokes, silhouettes, sign } = hogwarts();
  return (
    <svg
      viewBox={viewBox}
      className="castle"
      role="img"
      aria-label="Hogwarts Castle above the forest, with an owl perched on a Hogwarts sign"
      fill="currentColor"
    >
      <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {strokes.map((d) => <path key={d} d={d} />)}
      </g>
      <text x={sign.x} y={sign.y} textAnchor="middle" textLength={94} lengthAdjust="spacingAndGlyphs"
        fontSize={16} fontWeight={600} letterSpacing={1.5} fontFamily="Georgia, serif">
        {sign.text}
      </text>
      {silhouettes.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
