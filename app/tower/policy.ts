/**
 * What the owl has learned from you.
 *
 * A softmax policy over six tricks. Every trick leaves a trace that fades over a few seconds, and a
 * click hands out credit in proportion to whatever traces are left. So if you click late, the
 * wrong trick gets the credit, which is the point.
 */
export const TRICKS = ["hop", "spin", "nap", "fly", "steal", "dance"] as const;
export type Trick = (typeof TRICKS)[number];
export const NAMES: Record<Trick, string> = {
  hop: "hopping",
  spin: "turning its head all the way round",
  nap: "napping",
  fly: "flying off",
  steal: "stealing letters",
  dance: "dancing",
};

const zero = () => Object.fromEntries(TRICKS.map((t) => [t, 0])) as Record<Trick, number>;
const FADE = 2600;
const RATE = 1.7;
const KEY = "owl";

export type Mind = { odds: Record<Trick, number>; treats: number; log: Trick[]; says: string; thief: boolean };
const HELLO = "This owl knows nothing. Click it when it does something you like.";
const blank: Mind = {
  odds: Object.fromEntries(TRICKS.map((t) => [t, 1 / TRICKS.length])) as Mind["odds"],
  treats: 0,
  log: [],
  says: HELLO,
  thief: false,
};

let taste = zero();
let trace = zero();
let stamp = 0;
let mind: Mind | null = null;
const subs = new Set<() => void>();

function odds() {
  const m = Math.max(...TRICKS.map((t) => taste[t]));
  const e = TRICKS.map((t) => Math.exp(taste[t] - m));
  const z = e.reduce((a, b) => a + b, 0);
  // it always keeps a little curiosity
  return Object.fromEntries(TRICKS.map((t, i) => [t, 0.02 + 0.88 * (e[i] / z)])) as Mind["odds"];
}

function opinion(o: Mind["odds"]) {
  const top = TRICKS.reduce((a, b) => (o[a] >= o[b] ? a : b));
  const v = o[top];
  if (v < 0.27) return "It isn't sure what that was for.";
  if (v < 0.5) return `It has a hunch that you like ${NAMES[top]}.`;
  if (v < 0.74) return `It's fairly sure you like ${NAMES[top]}.`;
  return `It now believes that life is about ${NAMES[top]}.`;
}

function load(): Mind {
  if (mind) return mind;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s && TRICKS.every((t) => Number.isFinite(s.taste?.[t])) && Array.isArray(s.log)) {
      taste = Object.fromEntries(TRICKS.map((t) => [t, s.taste[t]])) as Record<Trick, number>;
      const log = s.log.filter((t: Trick) => TRICKS.includes(t));
      const o = odds();
      mind = { ...blank, odds: o, log, treats: log.length, says: log.length ? `It remembers you. ${opinion(o)}` : HELLO };
      return mind;
    }
  } catch {}
  mind = blank;
  return mind;
}

function set(next: Partial<Mind>) {
  mind = { ...load(), ...next };
  subs.forEach((f) => f());
}

function fade() {
  const now = performance.now();
  const k = Math.exp(-(now - stamp) / FADE);
  stamp = now;
  for (const t of TRICKS) trace[t] *= k;
}

export const owlMind = {
  subscribe(f: () => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
  get: load,
  server: () => blank,
  say: (says: string) => set({ says }),
  opinion: () => opinion(load().odds),
  did(t: Trick, v = 1) {
    fade();
    trace[t] = Math.min(1, trace[t] + v);
  },
  /** A treat. Returns the trick that got most of the credit. */
  treat(holding: boolean): Trick {
    load();
    fade();
    const p = odds();
    const sum = TRICKS.reduce((a, t) => a + trace[t], 0);
    for (const t of TRICKS) taste[t] += RATE * (trace[t] - sum * p[t]);
    const top = TRICKS.reduce((a, b) => (trace[a] >= trace[b] ? a : b));
    const log = [...load().log, top].slice(-60);
    const o = odds();
    try {
      localStorage.setItem(KEY, JSON.stringify({ taste, log }));
    } catch {}
    set({
      odds: o,
      log,
      treats: load().treats + 1,
      says: holding ? "You were thanking it for the letter. It thinks you liked the stealing." : opinion(o),
    });
    return top;
  },
  pick(ok: (t: Trick) => boolean): Trick {
    load();
    const p = odds();
    const can = TRICKS.filter(ok);
    let r = Math.random() * can.reduce((a, t) => a + p[t], 0);
    for (const t of can) if ((r -= p[t]) < 0) return t;
    return can[0];
  },
  forget() {
    taste = zero();
    trace = zero();
    try {
      localStorage.removeItem(KEY);
    } catch {}
    set({ ...blank, says: "A brand new owl. It knows nothing." });
  },
};
