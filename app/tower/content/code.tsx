"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const parse = (spec: string) =>
  spec.split(",").flatMap((part) => {
    const [a, b = a] = part.split("-").map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
const linesOf = (el: HTMLElement | null) => Array.from(el?.querySelectorAll<HTMLElement>("[data-line]") ?? []);

/** Walk through a code block a few lines at a time. */
export function CodeSteps({ steps, children }: { steps: { lines: string; text: string }[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);

  useEffect(() => {
    const on = new Set(parse(steps[i].lines));
    linesOf(root.current).forEach((l, n) => (l.dataset.dim = String(!on.has(n + 1))));
  }, [i, steps]);

  return (
    <div ref={root} className="codeplay">
      {children}
      <div className="bughunt-foot">
        <p className="grow" role="status">
          {steps[i].text}
        </p>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>
            Back
          </button>
          <span className="tabular-nums text-sm text-foreground-muted px-2">
            {i + 1}/{steps.length}
          </span>
          <button type="button" className="btn" disabled={i === steps.length - 1} onClick={() => setI(i + 1)}>
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

/** Find the bad line in a code block. Three hearts. */
export function BugHunt({
  bug,
  question,
  hint,
  children,
  why,
}: {
  bug: string;
  question: string;
  hint: string;
  why: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [wrong, setWrong] = useState<number[]>([]);
  const [found, setFound] = useState(false);
  const over = found || wrong.length >= 3;

  useEffect(() => {
    const bad = new Set(parse(bug));
    linesOf(root.current).forEach((l, i) => {
      const n = i + 1;
      l.dataset.state = over && bad.has(n) ? "bug" : wrong.includes(n) ? "wrong" : "";
      if (over || !l.textContent?.trim()) {
        l.removeAttribute("tabindex");
        l.removeAttribute("role");
      } else {
        l.tabIndex = 0;
        l.setAttribute("role", "button");
      }
    });
  }, [bug, over, wrong]);

  const pick = (target: EventTarget) => {
    if (over) return;
    const line = (target as HTMLElement).closest<HTMLElement>("[data-line]");
    if (!line?.textContent?.trim()) return;
    const n = linesOf(root.current).indexOf(line) + 1;
    if (parse(bug).includes(n)) setFound(true);
    else if (!wrong.includes(n)) setWrong([...wrong, n]);
  };

  return (
    <div
      ref={root}
      className="fig bughunt"
      data-over={over}
      onClick={(e) => pick(e.target)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (!(e.target as HTMLElement).matches("[data-line]")) return;
          e.preventDefault();
          pick(e.target);
        }
      }}
    >
      <p className="font-heading fig-title">{question}</p>
      {children}
      <div className="bughunt-foot">
        <span className="flex gap-1.5 shrink-0" role="img" aria-label={`${3 - wrong.length} of 3 hearts left`}>
          {[0, 1, 2].map((h) => (
            <Heart key={h} full={h < 3 - wrong.length} />
          ))}
        </span>
        <p className="grow" role="status">
          {found ? `Got it! ${why}` : over ? `Out of hearts. ${why}` : wrong.length ? `Not that one. ${hint}` : "Pick the line you'd send back."}
        </p>
        {over && (
          <button
            type="button"
            className="btn shrink-0"
            onClick={() => {
              setWrong([]);
              setFound(false);
            }}
          >
            Again
          </button>
        )}
      </div>
    </div>
  );
}

function Heart({ full }: { full: boolean }) {
  const rows = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
  return (
    <svg width="21" height="18" viewBox="0 0 7 6" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((r, y) =>
        [...r].map((c, x) =>
          c === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={full ? "var(--foreground)" : "var(--tread-dim)"} /> : null,
        ),
      )}
    </svg>
  );
}
