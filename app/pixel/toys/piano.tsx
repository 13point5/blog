"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// C4 to E5, in semitones above C4. The letters are the computer keys that play them.
const WHITE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const BLACK = [
  { n: 1, at: 1 }, { n: 3, at: 2 }, { n: 6, at: 4 }, { n: 8, at: 5 }, { n: 10, at: 6 }, { n: 13, at: 8 }, { n: 15, at: 9 },
];
const KEYS: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ";": 16,
};
const LETTER = Object.fromEntries(Object.entries(KEYS).map(([k, n]) => [n, k]));
const NAMES = ["C", "C sharp", "D", "D sharp", "E", "F", "F sharp", "G", "G sharp", "A", "A sharp", "B"];

/** The opening of Beethoven's "Für Elise", which is in the public domain. */
const ELISE = [16, 15, 16, 15, 16, 11, 14, 12, 9, 0, 4, 9, 11, 4, 8, 11, 12, 4, 16, 15, 16, 15, 16, 11, 14, 12, 9, 0, 4, 9, 11, 4, 12, 11, 9];

let ctx: AudioContext | null = null;
function strike(n: number) {
  ctx ??= new AudioContext();
  void ctx.resume();
  const t = ctx.currentTime;
  const f = 261.63 * 2 ** (n / 12);
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.32, t + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
  out.connect(ctx.destination);
  for (const [mult, level, type] of [[1, 1, "triangle"], [2, 0.28, "sine"], [3, 0.1, "sine"]] as const) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = f * mult;
    g.gain.value = level;
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 1.8);
  }
}

export function Piano() {
  const [on, setOn] = useState<number[]>([]);
  const [step, setStep] = useState<number | null>(null);
  const sliding = useRef<number | null>(null);

  const press = useCallback((n: number) => {
    strike(n);
    setOn((v) => (v.includes(n) ? v : [...v, n]));
    setStep((s) => (s !== null && s < ELISE.length && ELISE[s] === n ? s + 1 : s));
  }, []);
  const release = useCallback((n: number) => setOn((v) => v.filter((x) => x !== n)), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const n = KEYS[e.key.toLowerCase()];
      if (n === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
      e.stopPropagation(); // so playing does not cast spells
      if (!e.repeat) press(n);
    };
    const up = (e: KeyboardEvent) => {
      const n = KEYS[e.key.toLowerCase()];
      if (n !== undefined) release(n);
    };
    document.addEventListener("keydown", down);
    document.addEventListener("keyup", up);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("keyup", up);
    };
  }, [press, release]);

  const at = (e: React.PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-n]");
    return el ? Number(el.dataset.n) : null;
  };
  const slide = (n: number | null) => {
    if (n === sliding.current) return;
    if (sliding.current !== null) release(sliding.current);
    sliding.current = n;
    if (n !== null) press(n);
  };

  const next = step !== null && step < ELISE.length ? ELISE[step] : null;
  const keyProps = (n: number) => ({
    type: "button" as const,
    "data-n": n,
    "data-on": on.includes(n),
    "data-next": next === n,
    "aria-label": NAMES[n % 12] + (n >= 12 ? ", high" : ""),
    // Enter and Space on a focused key
    onKeyDown: (e: React.KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
        e.preventDefault();
        press(n);
        window.setTimeout(() => release(n), 180);
      }
    },
  });

  return (
    <div>
      <div
        className="keys"
        onPointerDown={(e) => {
          (e.target as Element).releasePointerCapture?.(e.pointerId);
          slide(at(e));
        }}
        onPointerMove={(e) => sliding.current !== null && slide(at(e) ?? sliding.current)}
        onPointerUp={() => slide(null)}
        onPointerCancel={() => slide(null)}
        onPointerLeave={() => slide(null)}
      >
        {WHITE.map((n) => (
          <button key={n} className="key-w" {...keyProps(n)}>
            <span className="hidden sm:inline" aria-hidden="true">{LETTER[n]}</span>
          </button>
        ))}
        {BLACK.map(({ n, at }) => (
          <button key={n} className="key-b" style={{ left: `${at * 10}%` }} {...keyProps(n)} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        <button type="button" className="px-btn" onClick={() => setStep(step === null ? 0 : null)}>
          {step === null ? "Teach me Für Elise" : "Just let me play"}
        </button>
        <p className="text-sm text-foreground-muted" role="status">
          {step === null
            ? "Click, slide, or use the letters on your keyboard."
            : next === null
              ? "That was the opening of Für Elise. Bravo!"
              : `Play the glowing key. ${step} of ${ELISE.length}`}
        </p>
      </div>
    </div>
  );
}
