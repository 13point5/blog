"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCalm } from "../store";

type V = [number, number, number];
type Sticker = { p: V; n: V; c: number };
type Turn = { axis: 0 | 1 | 2; layer: -1 | 0 | 1; dir: 1 | -1 };

const COLORS: V[] = [
  [205, 62, 52], // right
  [232, 132, 44], // left
  [240, 240, 232], // up
  [246, 205, 70], // down
  [76, 158, 74], // front
  [58, 104, 196], // back
];
const S = 150;

function solved(): Sticker[] {
  const out: Sticker[] = [];
  for (let axis = 0; axis < 3; axis++)
    for (const s of [1, -1])
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) {
          const p: V = [0, 0, 0];
          const n: V = [0, 0, 0];
          p[axis] = s;
          n[axis] = s;
          p[(axis + 1) % 3] = a;
          p[(axis + 2) % 3] = b;
          out.push({ p, n, c: axis * 2 + (s < 0 ? 1 : 0) });
        }
  return out;
}

/** A quarter turn about an axis, on whole numbers. */
function quarter(v: V, axis: number, dir: number): V {
  const a = (axis + 1) % 3;
  const b = (axis + 2) % 3;
  const o: V = [...v];
  o[a] = -dir * v[b] || 0;
  o[b] = dir * v[a] || 0;
  return o;
}
function spin(v: V, axis: number, ang: number): V {
  const a = (axis + 1) % 3;
  const b = (axis + 2) % 3;
  const o: V = [...v];
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  o[a] = v[a] * c - v[b] * s;
  o[b] = v[a] * s + v[b] * c;
  return o;
}
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function isSolved(st: Sticker[]) {
  const face = new Map<string, number>();
  return st.every((s) => {
    const k = s.n.join();
    if (!face.has(k)) face.set(k, s.c);
    return face.get(k) === s.c;
  });
}
export function applyTurn(st: Sticker[], t: Turn): Sticker[] {
  return st.map((s) =>
    s.p[t.axis] === t.layer ? { ...s, p: quarter(s.p, t.axis, t.dir), n: quarter(s.n, t.axis, t.dir) } : s,
  );
}
const inverse = (t: Turn): Turn => ({ ...t, dir: -t.dir as 1 | -1 });

export function Cube({ reward = false, bare = false }: { reward?: boolean; bare?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef<Sticker[]>(solved());
  const queue = useRef<{ t: Turn; fast: boolean; undo?: boolean }[]>([]);
  const now = useRef<{ t: Turn; fast: boolean; undo?: boolean; k: number } | null>(null);
  const past = useRef<Turn[]>([]);
  const view = useRef({ yaw: -0.62, pitch: 0.5 });
  const ids = useRef(new Int16Array(S * S).fill(-1));
  const drag = useRef<{ x: number; y: number; hit: number; done: boolean } | null>(null);
  const dirty = useRef(true);
  const played = useRef(false);
  const calm = useCalm();
  const [moves, setMoves] = useState(0);
  const [done, setDone] = useState(false);
  const [mixed, setMixed] = useState(false);

  const project = useCallback((v: V): V => {
    const { yaw, pitch } = view.current;
    const a = spin(v, 1, yaw);
    const b = spin(a, 0, pitch);
    const z = 9 - b[2];
    return [S / 2 + (b[0] * 275) / z, S / 2 - (b[1] * 275) / z, b[2]];
  }, []);

  const render = useCallback(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    const img = c.createImageData(S, S);
    const id = ids.current.fill(-1);
    const zb = new Float32Array(S * S).fill(-99);
    const t = now.current;
    const ang = t ? (t.k * t.t.dir * Math.PI) / 2 : 0;
    const move = (v: V, p: V): V => (t && p[t.t.axis] === t.t.layer ? spin(v, t.t.axis, ang) : v);

    // one square with a depth buffer, so turning layers never overlap wrongly
    const quad = (ctr: V, n: V, half: number, col: V, tag: number, p: V) => {
      const u: V = [n[1], n[2], n[0]];
      const w = cross(n, u);
      const pt = (i: number, j: number) =>
        project(move([ctr[0] + (u[0] * i + w[0] * j) * half, ctr[1] + (u[1] * i + w[1] * j) * half, ctr[2] + (u[2] * i + w[2] * j) * half], p));
      const q = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
      const area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
      if (area >= 0) return;
      const nn = spin(spin(move(n, p), 1, view.current.yaw), 0, view.current.pitch);
      const light = 0.62 + 0.38 * Math.max(0, nn[1] * 0.75 + nn[2] * 0.55 - nn[0] * 0.2);
      for (const [a, b, d] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
        const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0])));
        const x1 = Math.min(S - 1, Math.ceil(Math.max(a[0], b[0], d[0])));
        const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1])));
        const y1 = Math.min(S - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
        const den = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]);
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const l0 = ((b[1] - d[1]) * (x - d[0]) + (d[0] - b[0]) * (y - d[1])) / den;
            const l1 = ((d[1] - a[1]) * (x - d[0]) + (a[0] - d[0]) * (y - d[1])) / den;
            const l2 = 1 - l0 - l1;
            if (l0 < -0.001 || l1 < -0.001 || l2 < -0.001) continue;
            const z = l0 * a[2] + l1 * b[2] + l2 * d[2];
            const i = y * S + x;
            if (z <= zb[i]) continue;
            zb[i] = z;
            if (tag >= 0) id[i] = tag;
            img.data.set([col[0] * light, col[1] * light, col[2] * light, 255], i * 4);
          }
      }
    };
    // the black gaps around a sticker belong to it, so they can be dragged too
    const tags = new Map(state.current.map((s, i) => [`${s.p}|${s.n}`, i]));
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++)
          for (let a = 0; a < 3; a++)
            for (const s of [1, -1]) {
              const p: V = [x, y, z];
              const n: V = [0, 0, 0];
              n[a] = s;
              quad([x + n[0] / 2, y + n[1] / 2, z + n[2] / 2], n, 0.5, [26, 28, 36], tags.get(`${p}|${n}`) ?? -1, p);
            }
    state.current.forEach((s, i) =>
      quad([s.p[0] + s.n[0] * 0.512, s.p[1] + s.n[1] * 0.512, s.p[2] + s.n[2] * 0.512], s.n, 0.42, COLORS[s.c], i, s.p),
    );
    c.putImageData(img, 0, 0);
  }, [project]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (time: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(50, time - last);
      last = time;
      if (!now.current && queue.current.length) now.current = { ...queue.current.shift()!, k: 0 };
      const n = now.current;
      if (n) {
        n.k += calm ? 1 : dt / (n.fast ? 90 : 190);
        if (n.k >= 1) {
          state.current = applyTurn(state.current, n.t);
          if (n.undo) past.current.pop();
          else past.current.push(n.t);
          now.current = null;
          if (!queue.current.length) {
            const ok = isSolved(state.current);
            if (ok) past.current = [];
            setDone(ok && played.current);
            setMixed(!ok);
          }
        }
        dirty.current = true;
      } else if (!drag.current && !calm && !played.current) {
        view.current.yaw += dt / 6000;
        dirty.current = true;
      }
      if (dirty.current) {
        render();
        dirty.current = false;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [calm, render]);

  const turn = useCallback((t: Turn) => {
    played.current = true;
    queue.current.push({ t, fast: false });
    setMoves((m) => m + 1);
  }, []);

  const scramble = () => {
    played.current = false;
    setDone(false);
    setMixed(true);
    setMoves(0);
    let lastAxis = -1;
    for (let i = 0; i < 20; i++) {
      let axis = Math.floor(Math.random() * 3);
      if (axis === lastAxis) axis = (axis + 1) % 3;
      lastAxis = axis;
      queue.current.push({
        t: { axis: axis as 0 | 1 | 2, layer: Math.random() < 0.5 ? 1 : -1, dir: Math.random() < 0.5 ? 1 : -1 },
        fast: true,
      });
    }
    view.current.pitch = 0.5;
  };
  const rewind = () => {
    if (now.current || queue.current.length) return;
    played.current = false;
    queue.current = [...past.current].reverse().map((t) => ({ t: inverse(t), fast: true, undo: true }));
    setMoves(0);
    setDone(false);
  };

  const at = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * S, y: ((e.clientY - b.top) / b.height) * S };
  };
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    const i = Math.floor(p.y) * S + Math.floor(p.x);
    drag.current = { ...p, hit: now.current ? -1 : (ids.current[i] ?? -1), done: false };
  };
  const moveTo = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    const dx = p.x - d.x;
    const dy = p.y - d.y;
    if (d.hit < 0) {
      view.current.yaw += dx / 45;
      view.current.pitch = Math.max(-1.2, Math.min(1.2, view.current.pitch + dy / 45));
      d.x = p.x;
      d.y = p.y;
      dirty.current = true;
      return;
    }
    if (d.done || Math.hypot(dx, dy) < 7) return;
    d.done = true;
    const s = state.current[d.hit];
    const from = project(s.p);
    let best = { score: 0, t: null as Turn | null };
    for (let a = 0; a < 3; a++) {
      if (s.n[a]) continue;
      for (const sg of [1, -1]) {
        const dir: V = [0, 0, 0];
        dir[a] = sg;
        const to = project([s.p[0] + dir[0], s.p[1] + dir[1], s.p[2] + dir[2]]);
        const vx = to[0] - from[0];
        const vy = to[1] - from[1];
        const score = (vx * dx + vy * dy) / Math.hypot(vx, vy);
        if (score > best.score) {
          const ax = cross(s.n, dir);
          const axis = ax.findIndex((v) => v !== 0) as 0 | 1 | 2;
          best = { score, t: { axis, layer: s.p[axis] as -1 | 0 | 1, dir: ax[axis] > 0 ? 1 : -1 } };
        }
      }
    }
    if (best.t) turn(best.t);
  };

  const FACES: [string, Turn][] = [
    ["Up", { axis: 1, layer: 1, dir: -1 }],
    ["Down", { axis: 1, layer: -1, dir: 1 }],
    ["Left", { axis: 0, layer: -1, dir: 1 }],
    ["Right", { axis: 0, layer: 1, dir: -1 }],
    ["Front", { axis: 2, layer: 1, dir: -1 }],
    ["Back", { axis: 2, layer: -1, dir: 1 }],
  ];

  const canvas = (
      <canvas
        ref={ref}
        width={S}
        height={S}
        className="toy-canvas shrink-0 cursor-grab active:cursor-grabbing"
        style={{ width: 300, height: 300, maxWidth: "100%" }}
        role="img"
        aria-label={mixed ? "A scrambled puzzle cube" : "A solved puzzle cube"}
        onPointerDown={down}
        onPointerMove={moveTo}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
  );
  if (bare) return canvas;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-8">
      {canvas}
      <div>
        <p className="text-foreground-muted mb-3 max-w-[40ch]">
          Drag a sticker to turn its layer. Drag the space around the cube to look at the other side.
        </p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          <button type="button" className="px-btn" onClick={scramble}>
            Scramble
          </button>
          <button type="button" className="px-btn" onClick={rewind} disabled={!mixed}>
            Rewind to solved
          </button>
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Turn a face clockwise">
          {FACES.map(([name, t]) => (
            <button key={name} type="button" className="px-btn !px-2.5 !text-sm" onClick={() => turn(t)}>
              {name}
            </button>
          ))}
        </div>
        <p className="mt-3 tabular-nums" role="status">
          {reward ? (
            <>
              Turns: {moves}. Reward: <strong>{done ? 1 : 0}</strong>
              {done && ". There it is, the only one you get!"}
            </>
          ) : done ? (
            `Solved in ${moves} turns. Go you!`
          ) : (
            `Turns: ${moves}`
          )}
        </p>
      </div>
    </div>
  );
}
