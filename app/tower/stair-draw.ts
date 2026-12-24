/** A spiral staircase in real perspective, drawn straight into chunky pixels. */
export const PX = 3;
export const RISE = 9;
export const STEP = Math.PI / 6.5;

export type StairInks = { ink: string; top: string; under: string; dim: string; far: string };
type P = [number, number];

function fill(c: CanvasRenderingContext2D, pts: P[], ink: string) {
  c.fillStyle = ink;
  const ys = pts.map((p) => p[1]);
  const y1 = Math.min(c.canvas.height, Math.ceil(Math.max(...ys)));
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= y1; y++) {
    const xs: number[] = [];
    pts.forEach(([ax, ay], i) => {
      const [bx, by] = pts[(i + 1) % pts.length];
      const Y = y + 0.01;
      if ((ay <= Y && by > Y) || (by <= Y && ay > Y)) xs.push(ax + ((Y - ay) / (by - ay)) * (bx - ax));
    });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.round(xs[i]);
      c.fillRect(a, y, Math.max(1, Math.round(xs[i + 1]) - a), 1);
    }
  }
}

function line(c: CanvasRenderingContext2D, [x0, y0]: P, [x1, y1]: P, ink: string) {
  c.fillStyle = ink;
  let x = Math.round(x0);
  let y = Math.round(y0);
  const X = Math.round(x1);
  const Y = Math.round(y1);
  const dx = Math.abs(X - x);
  const dy = -Math.abs(Y - y);
  const sx = x < X ? 1 : -1;
  const sy = y < Y ? 1 : -1;
  let e = dx + dy;
  for (let n = 0; n < 900; n++) {
    c.fillRect(x, y, 1, 1);
    if (x === X && y === Y) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y += sy;
    }
  }
}

export function drawStair(
  c: CanvasRenderingContext2D,
  o: {
    cx: number;
    r: number;
    /** Where step 0 sits, and which way it points. */
    base: number;
    rot: number;
    /** Eye height, and the stretch of the drawing that is on screen. */
    eye: number;
    from: number;
    to: number;
    inks: StairInks;
  },
) {
  const { cx, r, base, rot, eye, inks } = o;
  const H = c.canvas.height;
  const from = Math.max(0, Math.floor(o.from));
  const to = Math.min(H, Math.ceil(o.to));
  c.clearRect(0, 0, c.canvas.width, H);
  const cam = r * 4.6;
  const at = (rad: number, a: number, y: number): P => {
    const s = cam / (cam - Math.sin(a) * rad);
    return [cx + Math.cos(a) * rad * s, eye + (y - eye) * s];
  };
  const TH = r > 30 ? 2 : 1;
  const steps: { y: number; a: number; z: number }[] = [];
  const pad = r * 1.6;
  for (let i = Math.floor((from - pad - base) / RISE); i * RISE + base < to + pad; i++) {
    const y = i * RISE + base;
    if (y < 2 || y > H - 1) continue;
    const a = i * STEP + rot;
    steps.push({ y, a, z: Math.sin(a + STEP / 2) });
  }
  const one = ({ y, a }: (typeof steps)[number], near: boolean) => {
    const b = a + STEP * 0.98;
    const edge = near ? inks.ink : inks.dim;
    const above = y < eye;
    const Y = above ? y + TH : y;
    const slab = (h: number): P[] => [at(1.5, a, h), at(r, a, h), at(r, (a + b) / 2, h), at(r, b, h), at(1.5, b, h)];
    // a solid slab of ink, with the side we can see laid on top of it
    if (near) for (let k = 0; k <= TH; k++) fill(c, slab(y + k), inks.ink);
    const face = slab(Y);
    fill(c, face, near ? (above ? inks.under : inks.top) : inks.far);
    for (let i = 0; i < face.length - 1; i++) line(c, face[i], face[i + 1], edge);
    // baluster and rail
    const lift = 13;
    const m0 = at(r * 0.96, a, y - lift);
    const m1 = at(r * 0.96, a + STEP, y + RISE - lift);
    line(c, at(r * 0.96, a, y), m0, edge);
    line(c, m0, m1, edge);
    if (near) line(c, [m0[0], m0[1] + 1], [m1[0], m1[1] + 1], edge);
  };
  const far = steps.filter((s) => s.z < 0);
  const near = steps.filter((s) => s.z >= 0);
  const order = (p: { y: number; z: number }, q: { y: number; z: number }) =>
    p.z - q.z || Math.abs(q.y - eye) - Math.abs(p.y - eye);
  far.sort(order).forEach((s) => one(s, false));
  c.fillStyle = inks.ink;
  c.fillRect(cx - 2, from, 4, to - from);
  c.fillStyle = inks.top;
  c.fillRect(cx - 1, from, 1, to - from);
  near.sort(order).forEach((s) => one(s, true));
}
