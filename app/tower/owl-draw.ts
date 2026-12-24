/** The owl, drawn pixel by pixel from a few numbers, so it can squash, stretch and turn its head. */
export const OW = 46;
export const OH = 36;

export type Pose = {
  /** Added to the body height. Negative squashes, positive stretches, and the width makes up for it. */
  tall?: number;
  eyes?: "open" | "shut" | "joy" | "wide";
  /** Which way the head points, -12 to 12. Past 10 you only see the back of it. */
  turn?: number;
  /** Head on upside down, as owls do. */
  flip?: boolean;
  lean?: number;
  /** -1 wings down, 1 wings up, undefined folded. */
  wing?: number;
  look?: [number, number];
  /** Holding something in its feet. */
  open?: boolean;
};

const C = {
  line: "#35192b",
  base: "#a4683f",
  hi: "#c08a53",
  lo: "#7d4a35",
  cream: "#f7e3bb",
  creamLo: "#e3bf8d",
  fleck: "#b97f50",
  eye: "#2a1420",
  glint: "#ffffff",
  beak: "#f0912b",
  beakLo: "#cf6a1f",
  blush: "#eb9a7d",
};
type Ink = keyof typeof C;

export function drawOwl(c: CanvasRenderingContext2D, p: Pose = {}) {
  const g: (Ink | undefined)[] = new Array(OW * OH);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= OW || y >= OH ? undefined : g[y * OW + x]);
  const put = (x: number, y: number, k: Ink) => {
    if (x >= 0 && y >= 0 && x < OW && y < OH) g[y * OW + x] = k;
  };
  const tall = p.tall ?? 0;
  const h = 19 + tall;
  const w = 22 - Math.round(tall * 0.6);
  const foot = OH - 3;
  const top = foot - h;
  const mid = OW / 2;
  const lean = (y: number) => Math.round(((foot - y) / h) * (p.lean ?? 0));
  const half = (y: number) => {
    // egg: round on top, fuller at the bottom, flat where it sits
    const t = (y - top + 0.5) / h;
    const k = t < 0.55 ? Math.pow(1 - Math.pow(1 - t / 0.55, 2.6), 1 / 2.6) : Math.pow(1 - Math.pow((t - 0.55) / 0.52, 3.2), 1 / 3.2);
    return (w / 2) * (Number.isFinite(k) ? k : 0);
  };
  const inside = (x: number, y: number) => {
    if (y < top || y >= foot) return false;
    return Math.abs(x + 0.5 - mid - lean(y)) < half(y);
  };

  // wings behind the body
  if (p.wing !== undefined) {
    for (const s of [-1, 1])
      for (let i = 0; i < 13; i++) {
        const y0 = top + 8 - Math.round(p.wing * i * 0.62) + (p.wing > 0 ? 0 : 1);
        const thick = i < 9 ? 6 - Math.floor(i / 5) : 13 - i + 1;
        for (let j = 0; j < thick; j++) {
          const x = s > 0 ? mid + w / 2 - 3 + i : mid - w / 2 + 2 - i;
          put(Math.round(x), y0 + j, j > thick - 3 ? "lo" : j === 0 ? "hi" : "base");
        }
      }
  }

  // body
  for (let y = top; y < foot; y++)
    for (let x = 0; x < OW; x++) {
      if (!inside(x, y)) continue;
      const dx = x + 0.5 - mid - lean(y);
      put(x, y, y < top + 3 && dx < 4 ? "hi" : y > foot - 3 ? "lo" : "base");
    }
  // ear tufts
  for (const s of [-1, 1])
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5 - Math.max(0, 3 - j); i++) {
        const x = s > 0 ? mid + w / 2 - 4 - i + 1 : mid - w / 2 + 2 + i;
        put(Math.round(x) + lean(top), top - 1 + j, j < 2 ? "hi" : "base");
      }

  const turn = p.turn ?? 0;
  const back = Math.abs(turn) > 10;
  // belly
  if (!back || Math.abs(turn) <= 12) {
    const bt = top + Math.round(h * 0.52);
    for (let y = bt; y < foot; y++)
      for (let x = 0; x < OW; x++) {
        const dx = x + 0.5 - mid - lean(y);
        const ry = (y + 0.5 - (foot - 1)) / (foot - bt);
        if (inside(x, y) && (dx / (w * 0.31)) ** 2 + ry ** 2 < 1.02) put(x, y, y > foot - 2 ? "creamLo" : "cream");
      }
    // three rows of flecks
    [
      [foot - 6, [-3, 2]],
      [foot - 4, [-5, 0, 4]],
      [foot - 2, [-3, 2]],
    ].forEach(([y, xs]) =>
      (xs as number[]).forEach((x) => {
        const X = mid + x + lean(y as number);
        if (at(X, y as number)?.startsWith("cream")) put(X, y as number, "fleck");
      }),
    );
  }
  // folded wings
  if (p.wing === undefined)
    for (let y = top + Math.round(h * 0.5); y < foot - 1; y++)
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const x = Math.round(mid + lean(y) + s * (half(y) - i) - (s > 0 ? 1 : 0));
          if (inside(x, y) && i < 4 - (y > foot - 4 ? 1 : 0)) put(x, y, i === 3 ? "line" : "lo");
        }

  // face
  if (!back) {
    const fy = top + 8 + (p.flip ? 1 : 0);
    const fx = mid + turn + lean(fy);
    const on = (x: number, y: number) => inside(x, y) && Math.abs(x + 0.5 - mid - lean(y)) < half(y) - 0.4;
    const spot = (x: number, y: number, k: Ink) => {
      if (on(x, y)) put(x, y, k);
    };
    for (const s of [-1, 1])
      for (let y = -5; y < 5; y++)
        for (let x = -5; x < 5; x++) {
          const d = (x + 0.5) ** 2 + (y + 0.5) ** 2;
          if (d < 25) spot(fx + s * 4.5 + x + (s > 0 ? -0.5 : 0.5), fy + y, "cream");
        }
    // brow dips between the eyes
    for (let y = -5; y < -1; y++) for (let x = -1 - (y < -3 ? 1 : 0); x < 1 + (y < -3 ? 1 : 0); x++) spot(fx + x, fy + y, "base");
    const e = p.eyes ?? "open";
    const [lx, ly] = p.look ?? [0, 0];
    const f = p.flip ? -1 : 1;
    for (const s of [-1, 1]) {
      const ex = fx + (s > 0 ? 3 : -7) + lx;
      const ey = fy - 2 + ly;
      if (e === "open" || e === "wide") {
        const H = e === "wide" ? 6 : 5;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < 4; x++) {
            if ((y === 0 || y === H - 1) && (x === 0 || x === 3)) continue;
            spot(ex + x, ey + y - (e === "wide" ? 1 : 0), "eye");
          }
        spot(ex + 1, ey + (p.flip ? 3 : 1), "glint");
        spot(ex + 0, ey + (p.flip ? 3 : 1), "glint");
        spot(ex + 1, ey + (p.flip ? 2 : 0), "glint");
      } else if (e === "shut") {
        for (let x = 0; x < 4; x++) spot(ex + x, ey + 2 + (x === 0 || x === 3 ? 0 : 1) * f, "eye");
      } else {
        for (let x = 0; x < 4; x++) spot(ex + x, ey + 2 - (x === 0 || x === 3 ? 0 : 1), "eye");
        spot(ex - 1, ey + 3, "eye");
        spot(ex + 4, ey + 3, "eye");
      }
      spot(fx + (s > 0 ? 7 : -9), fy + 3 * f, "blush");
      spot(fx + (s > 0 ? 8 : -8), fy + 3 * f, "blush");
    }
    const by = fy + (p.flip ? -2 : 1);
    for (let y = 0; y < 3; y++)
      for (let x = -1 + (y === 2 ? 0 : 0); x < 1; x++) spot(fx + x, by + (p.flip ? -y : y) + (p.flip ? 1 : 0), y === 2 ? "beakLo" : "beak");
  }

  // one clean outline round everything
  const edge: number[] = [];
  for (let y = 0; y < OH; y++)
    for (let x = 0; x < OW; x++)
      if (!at(x, y) && (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1))) edge.push(y * OW + x);
  edge.forEach((i) => (g[i] = "line"));

  // feet
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      put(mid + (s > 0 ? 2 : -6) + i, foot + 1, i % 2 && !p.open ? "beakLo" : "beak");
      put(mid + (s > 0 ? 2 : -6) + i, foot + 2, i === 1 && !p.open ? "beakLo" : "beak");
    }

  c.clearRect(0, 0, OW, OH);
  g.forEach((k, i) => {
    if (!k) return;
    c.fillStyle = C[k];
    c.fillRect(i % OW, Math.floor(i / OW), 1, 1);
  });
}
