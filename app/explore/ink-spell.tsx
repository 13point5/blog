import { useState } from "preact/hooks";
import type { TargetedPointerEvent } from "preact";
import type { Point } from "./map";

const stars: Point[] = [
  { x: 128, y: 34 },
  { x: 188, y: 202 },
  { x: 34, y: 96 },
  { x: 222, y: 96 },
  { x: 68, y: 202 },
];

function coordinates(points: Point[]) {
  return points.map(({ x, y }) => `${x},${y}`).join(" ");
}

export function InkSpell({ solve }: { solve: () => void }) {
  const [next, setNext] = useState(0);
  const [tip, setTip] = useState<Point>();

  function light(index: number) {
    if (index !== next) return;
    if (index === stars.length - 1) solve();
    else setNext(index + 1);
  }

  function trace(event: TargetedPointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) * 256 / box.width;
    const y = (event.clientY - box.top) * 236 / box.height;
    setTip({ x, y });
    if (Math.hypot(x - stars[next].x, y - stars[next].y) < 30) light(next);
  }

  const ink = stars.slice(0, next);
  if (tip) ink.push(tip);

  return (
    <div
      role="group"
      aria-label="Trace a star"
      className="ink-spell"
      onPointerDown={(event) => {
        if (!event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        trace(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) trace(event);
      }}
      onLostPointerCapture={() => setTip(undefined)}
    >
      <svg viewBox="0 0 256 236" aria-hidden>
        <polygon points={coordinates(stars)} fill="none" stroke="#ecbb72" strokeDasharray="4 5" />
        {ink.length > 1 && <polyline points={coordinates(ink)} fill="none" stroke="#82f8e3" strokeWidth="3" />}
      </svg>
      {stars.map(({ x, y }, i) => (
        <button
          key={i}
          type="button"
          style={{ left: `${x / 256 * 100}%`, top: `${y / 236 * 100}%` }}
          aria-label={`Star ${i + 1}`}
          aria-pressed={i < next}
          aria-current={i === next ? "step" : undefined}
          onClick={() => light(i)}
        >
          {i < next ? "✦" : i + 1}
        </button>
      ))}
      <span className="sr-only" aria-live="polite">Next star {next + 1} of 5</span>
    </div>
  );
}
