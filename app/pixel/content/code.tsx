"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { useCalm } from "../store";
import { Sprite } from "../sprite";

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
      <div className="codeplay-foot">
        <p className="grow" role="status">
          {steps[i].text}
        </p>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" className="px-btn" disabled={i === 0} onClick={() => setI(i - 1)}>
            Back
          </button>
          <span className="tabular-nums text-sm text-foreground-muted px-2">
            {i + 1}/{steps.length}
          </span>
          <button type="button" className="px-btn" disabled={i === steps.length - 1} onClick={() => setI(i + 1)}>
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
      className="codeplay bughunt"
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
      <p className="font-heading text-lg leading-snug flex items-center gap-3 !mb-3">
        <Sprite sheet="chest" frame={found ? 3 : over ? 2 : 1} scale={2} />
        <span>{question}</span>
      </p>
      {children}
      <div className="codeplay-foot">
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
            className="px-btn shrink-0"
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
          c === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={full ? "var(--ember)" : "var(--border)"} /> : null,
        ),
      )}
    </svg>
  );
}

/** Several code blocks behind tabs. */
export function CodeTabs({ names, children }: { names: string[]; children: ReactNode }) {
  const [i, setI] = useState(0);
  const blocks = Children.toArray(children).filter((c) => typeof c !== "string");
  return (
    <div className="codeplay">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Choose a version">
        {names.map((n, k) => (
          <button key={n} type="button" className="px-btn !text-sm" aria-pressed={i === k} onClick={() => setI(k)}>
            {n}
          </button>
        ))}
      </div>
      {blocks.map((b, k) => (
        <div key={k} hidden={k !== i} className="[&>figure]:!mt-4">
          {b}
        </div>
      ))}
    </div>
  );
}

/** A terminal that types its commands when it comes into view. */
export function Terminal({ title = "terminal", lines }: { title?: string; lines: { cmd?: string; out?: string }[] }) {
  const calm = useCalm();
  const root = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const total = lines.reduce((n, l) => n + (l.cmd ? l.cmd.length + 8 : 0) + (l.out ? 10 : 0), 0);
  const [typed, setTyped] = useState(0);
  const at = calm ? total : typed;

  useEffect(() => {
    if (calm || !root.current) return;
    let id = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        id = window.setInterval(() => setTyped((t) => (t >= total ? (window.clearInterval(id), t) : t + 1)), 28);
      },
      { threshold: 0.4 },
    );
    io.observe(root.current);
    return () => {
      io.disconnect();
      window.clearInterval(id);
    };
  }, [calm, run, total]);

  const starts = lines.map((_, i) =>
    lines.slice(0, i).reduce((n, l) => n + (l.cmd ? l.cmd.length + 8 : 0) + (l.out ? 10 : 0), 0),
  );
  const done = at >= total;
  return (
    <div ref={root} className="term px-box">
      <div className="term-bar">
        <span className="flex gap-1.5" aria-hidden="true">
          <i style={{ background: "#e0604a" }} />
          <i style={{ background: "#f0a53c" }} />
          <i style={{ background: "#7cb35c" }} />
        </span>
        <code>{title}</code>
        <button
          type="button"
          className="ml-auto underline underline-offset-4 cursor-pointer disabled:opacity-40"
          disabled={!done || calm}
          onClick={() => {
            setTyped(0);
            setRun(run + 1);
          }}
        >
          Replay
        </button>
      </div>
      <pre>
        <span className="sr-only">{lines.map((l) => [l.cmd && `$ ${l.cmd}`, l.out].filter(Boolean).join("\n")).join("\n")}</span>
        <span aria-hidden="true">
          {lines.map((l, i) => {
            const n = at - starts[i];
            const cmdLen = l.cmd ? l.cmd.length + 8 : 0;
            return (
              <span key={i} className="block" style={{ visibility: n > 0 ? "visible" : "hidden" }}>
                {l.cmd && (
                  <span className="block">
                    <span className="term-ps">$ </span>
                    {l.cmd.slice(0, Math.max(0, n))}
                    <span className="term-cur" style={{ visibility: n > 0 && n < cmdLen ? "visible" : "hidden" }} />
                    <span style={{ visibility: "hidden" }}>{l.cmd.slice(Math.max(0, n))}</span>
                  </span>
                )}
                {l.out && (
                  <span className="block term-out" style={{ visibility: n > cmdLen ? "visible" : "hidden" }}>
                    {l.out}
                  </span>
                )}
              </span>
            );
          })}
        </span>
      </pre>
    </div>
  );
}
