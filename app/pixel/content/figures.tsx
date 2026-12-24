"use client";

import { useEffect, useRef, useState } from "react";
import { useCalm } from "../store";

/** Published partial scores on the public GDPx legal task. */
const SCORES = [
  ["Opus 5.5", 44],
  ["GPT-6 Astra", 25],
  ["Gemini 4 Argon", 2],
  ["GLM 5.3", 0.5],
] as const;

export function PartialScores() {
  const [binary, setBinary] = useState(true);
  return (
    <figure className="fig px-box p-4 sm:p-5">
      <figcaption className="font-heading text-lg leading-snug mb-3">
        Average score on the public legal task, five runs per model
      </figcaption>
      <div className="flex flex-wrap gap-1 mb-4" role="group" aria-label="How to score">
        <button type="button" className="px-btn" aria-pressed={binary} onClick={() => setBinary(true)}>
          Usable or not
        </button>
        <button type="button" className="px-btn" aria-pressed={!binary} onClick={() => setBinary(false)}>
          Partial credit
        </button>
      </div>
      <table className="scores">
        <thead className="sr-only">
          <tr>
            <th>Model</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody>
          {SCORES.map(([name, v]) => {
            const x = binary ? 0 : v;
            return (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>
                  <span className="scores-bar" style={{ width: `${x * 1.7}%` }} />
                  <span className="tabular-nums">{x}%</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="!mb-0 mt-3 text-sm text-foreground-muted" role="status">
        {binary
          ? "Not one of the 20 redlines could be sent to the other side, so everyone gets zero."
          : "The same 20 redlines. Now you can see which models were getting somewhere."}
      </p>
    </figure>
  );
}

function Step({ v, set, label }: { v: number; set: (n: number) => void; label: string }) {
  return (
  <span className="inline-flex items-center gap-1" role="group" aria-label={label}>
    <button type="button" className="px-btn !px-3" aria-label="Less" disabled={v <= 0} onClick={() => set(v - 1)}>
      −
    </button>
    <span className="font-sans font-medium text-2xl w-8 text-center tabular-nums">{v}</span>
    <button type="button" className="px-btn !px-3" aria-label="More" disabled={v >= 9} onClick={() => set(v + 1)}>
      +
    </button>
  </span>
);
}

type Op = "÷" | "−" | "√";
export function LeanCalculator() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [op, setOp] = useState<Op>("÷");
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : `about ${v.toFixed(3)}`);
  let school: string;
  let lean: string;
  let code: string;
  if (op === "÷") {
    school = b === 0 ? "undefined" : fmt(a / b);
    lean = b === 0 ? "0" : fmt(a / b);
    code = `(${a} : ℝ) / ${b}`;
  } else if (op === "−") {
    school = a - b < 0 ? "not a natural number" : String(a - b);
    lean = String(Math.max(0, a - b));
    code = `(${a} : ℕ) - ${b}`;
  } else {
    school = a === 0 ? "0" : "not a real number";
    lean = "0";
    code = `Real.sqrt (-${a})`;
  }
  const differ = school !== lean;
  return (
    <figure className="fig px-box p-4 sm:p-5">
      <figcaption className="font-heading text-lg leading-snug mb-3">A calculator that never says no</figcaption>
      <div className="flex flex-wrap gap-1 mb-3" role="group" aria-label="Operation">
        {([["÷", "Divide"], ["−", "Subtract"], ["√", "Root of a negative"]] as const).map(([o, name]) => (
          <button key={o} type="button" className="px-btn" aria-pressed={op === o} onClick={() => setOp(o)}>
            {name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 my-4">
        {op === "√" && <span className="font-heading text-2xl">√ −</span>}
        <Step v={a} set={setA} label="First number" />
        {op !== "√" && (
          <>
            <span className="font-heading text-2xl">{op}</span>
            <Step v={b} set={setB} label="Second number" />
          </>
        )}
      </div>
      <div className="grid sm:grid-cols-2 gap-3" role="status">
        <div className="px-box p-3">
          <span className="text-sm text-foreground-muted">In school</span>
          <span className="block font-sans font-medium text-2xl">{school}</span>
        </div>
        <div className="px-box p-3" style={{ "--edge": differ ? "var(--cloak)" : "var(--border)" } as React.CSSProperties}>
          <span className="text-sm text-foreground-muted">
            In Lean, <code>{code}</code>
          </span>
          <span className="block font-sans font-medium text-2xl">{lean}</span>
        </div>
      </div>
    </figure>
  );
}

const DOOR = ["Left", "Middle", "Right"];
const N = 240;
type Agent = { q: number[]; n: number[]; hits: number[] };
const fresh = (): Agent => ({ q: [0.33, 0.33, 0.33], n: [0, 0, 0], hits: [] });

/** Two learners on the same moving staircase. One averages everything, one trusts recent trips more. */
export function StairLearner() {
  const cv = useRef<HTMLCanvasElement>(null);
  const good = useRef(0);
  const avg = useRef<Agent>(fresh());
  const rec = useRef<Agent>(fresh());
  const moves = useRef<number[]>([]);
  const trips = useRef(0);
  const [on, setOn] = useState(false);
  const [view, setView] = useState({ good: 0, a: 0, r: 0, trips: 0, qa: [0.33, 0.33, 0.33], qr: [0.33, 0.33, 0.33] });
  const calm = useCalm();

  const step = (k: number) => {
    const go = (ag: Agent, recent: boolean) => {
      const c = Math.random() < 0.1 ? Math.floor(Math.random() * 3) : ag.q.indexOf(Math.max(...ag.q));
      const r = Math.random() < (c === good.current ? 0.9 : 0.1) ? 1 : 0;
      ag.n[c]++;
      ag.q[c] += (r - ag.q[c]) * (recent ? 0.15 : 1 / ag.n[c]);
      ag.hits.push(r);
      if (ag.hits.length > N + 30) ag.hits.shift();
    };
    for (let i = 0; i < k; i++) {
      go(avg.current, false);
      go(rec.current, true);
      trips.current++;
    }
    const rate = (h: number[]) => {
      const t = h.slice(-30);
      return t.length ? Math.round((t.reduce((a, b) => a + b, 0) / t.length) * 100) : 0;
    };
    setView({
      good: good.current,
      a: rate(avg.current.hits),
      r: rate(rec.current.hits),
      trips: trips.current,
      qa: [...avg.current.q],
      qr: [...rec.current.q],
    });
  };

  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => step(calm ? 10 : 2), calm ? 600 : 90);
    return () => window.clearInterval(id);
  }, [on, calm]);

  useEffect(() => {
    const c = cv.current?.getContext("2d");
    if (!c) return;
    const css = getComputedStyle(c.canvas);
    const W = 240;
    const H = 72;
    c.clearRect(0, 0, W, H);
    c.fillStyle = css.getPropertyValue("--border");
    for (const g of [0, 0.5, 1]) c.fillRect(0, Math.round(4 + (1 - g) * (H - 9)), W, 1);
    const first = Math.max(0, view.trips - N);
    c.fillStyle = css.getPropertyValue("--foreground-muted");
    for (const m of moves.current) if (m > first) for (let y = 4; y < H - 4; y += 6) c.fillRect(m - first, y, 1, 3);
    const plot = (h: number[], col: string) => {
      const from = Math.max(0, h.length - N);
      c.fillStyle = col;
      let prev = -1;
      for (let i = from; i < h.length; i++) {
        const s = h.slice(Math.max(0, i - 29), i + 1);
        const v = s.reduce((a, b) => a + b, 0) / s.length;
        const y = Math.round(4 + (1 - v) * (H - 9));
        const x = i - from;
        const y0 = prev < 0 ? y : Math.min(prev, y);
        c.fillRect(x, y0, 1, (prev < 0 ? 0 : Math.abs(prev - y)) + 2);
        prev = y;
      }
    };
    plot(avg.current.hits, css.getPropertyValue("--cloak"));
    plot(rec.current.hits, css.getPropertyValue("--chart-warm"));
  }, [view]);

  const move = () => {
    good.current = (good.current + 1 + Math.floor(Math.random() * 2)) % 3;
    moves.current.push(trips.current);
    setView((v) => ({ ...v, good: good.current }));
  };
  const reset = () => {
    avg.current = fresh();
    rec.current = fresh();
    moves.current = [];
    trips.current = 0;
    setOn(false);
    setView({ good: good.current, a: 0, r: 0, trips: 0, qa: [0.33, 0.33, 0.33], qr: [0.33, 0.33, 0.33] });
  };

  return (
    <figure className="fig px-box p-4 sm:p-5">
      <figcaption className="font-heading text-lg leading-snug mb-1">Two students, one moving staircase</figcaption>
      <p className="text-sm text-foreground-muted !mb-3">
        A simulation running in your browser. The class is behind one door. Let them learn for a bit, then move the stairs.
      </p>
      <div className="flex flex-wrap gap-1 mb-4">
        <button type="button" className="px-btn" onClick={() => setOn(!on)}>
          {on ? "Pause" : view.trips ? "Carry on" : "Start term"}
        </button>
        <button type="button" className="px-btn" onClick={move} disabled={!view.trips}>
          Move the stairs
        </button>
        <button type="button" className="px-btn" onClick={reset} disabled={!view.trips}>
          Reset
        </button>
      </div>
      <p className="text-sm !mb-2">
        Trip {view.trips}. The stairs lead to the <strong>{DOOR[view.good].toLowerCase()}</strong> door.
      </p>
      <canvas ref={cv} width={240} height={72} className="px block w-full" role="img" aria-label={`Recent success rate: averages everything ${view.a}%, trusts recent trips ${view.r}%`} />
      <p className="text-sm text-foreground-muted !mb-3 mt-1">
        Share of the last 30 trips that reached class, 0 to 100%. Dotted lines are when the stairs moved.
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        {(
          [
            ["Averages every trip", "cloak", view.a, view.qa],
            ["Trusts recent trips more", "chart-warm", view.r, view.qr],
          ] as const
        ).map(([name, tone, rate, q]) => (
          <div key={name} className="px-box p-3">
            <span className="flex items-center gap-2 text-sm">
              <i className="inline-block w-3 h-3" style={{ background: `var(--${tone})` }} />
              {name}
            </span>
            <span className="block font-sans font-medium text-2xl tabular-nums">{rate}%</span>
            <span className="block text-sm text-foreground-muted">
              Thinks the class is behind the {DOOR[q.indexOf(Math.max(...q))].toLowerCase()} door
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}
