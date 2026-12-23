export type Pt = [number, number];
export type Poly = Pt[];

const CELL = 4;
const COLS = 80;
const ROWS = 45;

function inside(poly: Poly, x: number, y: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Walkable ground of one room, made from overlapping polygons. */
export class Ground {
  private open = new Uint8Array(COLS * ROWS);

  constructor(private polys: Poly[]) {
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        this.open[r * COLS + c] = this.has((c + 0.5) * CELL, (r + 0.5) * CELL) ? 1 : 0;
  }

  has(x: number, y: number) {
    return this.polys.some((p) => inside(p, x, y));
  }

  /** Closest walkable cell centre to a point. */
  nearest(x: number, y: number): Pt {
    if (this.has(x, y)) return [x, y];
    let best: Pt = [160, 120];
    let d = Infinity;
    for (let i = 0; i < this.open.length; i++) {
      if (!this.open[i]) continue;
      const cx = ((i % COLS) + 0.5) * CELL;
      const cy = (Math.floor(i / COLS) + 0.5) * CELL;
      const dd = (cx - x) ** 2 + (cy - y) ** 2;
      if (dd < d) {
        d = dd;
        best = [cx, cy];
      }
    }
    return best;
  }

  private clear(a: Pt, b: Pt) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    for (let i = 1; i < n; i++) if (!this.has(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  }

  /** Waypoints from one point to another, or [] when there is no way. */
  route(from: Pt, to: Pt): Pt[] {
    const goal = this.nearest(...to);
    const start = this.nearest(...from);
    if (this.clear(start, goal)) return [goal];
    const id = (p: Pt) => Math.floor(p[1] / CELL) * COLS + Math.floor(p[0] / CELL);
    const s = this.snap(id(start), start);
    const g = this.snap(id(goal), goal);
    const prev = new Int32Array(COLS * ROWS).fill(-1);
    const cost = new Float32Array(COLS * ROWS).fill(Infinity);
    cost[s] = 0;
    const queue = [s];
    while (queue.length) {
      let k = 0;
      for (let i = 1; i < queue.length; i++) if (cost[queue[i]] < cost[queue[k]]) k = i;
      const cur = queue.splice(k, 1)[0];
      if (cur === g) break;
      const c = cur % COLS;
      const r = (cur - c) / COLS;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const nc = c + dc;
          const nr = r + dr;
          if ((!dc && !dr) || nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
          const n = nr * COLS + nc;
          if (!this.open[n]) continue;
          const w = cost[cur] + (dc && dr ? 1.41 : 1);
          if (w < cost[n]) {
            if (cost[n] === Infinity) queue.push(n);
            cost[n] = w;
            prev[n] = cur;
          }
        }
    }
    if (prev[g] < 0) return [];
    const pts: Pt[] = [goal];
    for (let n = g; n !== s && n >= 0; n = prev[n]) pts.push([((n % COLS) + 0.5) * CELL, (Math.floor(n / COLS) + 0.5) * CELL]);
    pts.reverse();
    // Straighten the path wherever there is a clear line.
    const out: Pt[] = [];
    let at = start;
    let i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !this.clear(at, pts[j])) j--;
      out.push(pts[j]);
      at = pts[j];
      i = j + 1;
    }
    return out;
  }

  private snap(i: number, p: Pt) {
    if (this.open[i]) return i;
    let best = i;
    let d = Infinity;
    this.open.forEach((o, k) => {
      if (!o) return;
      const dd = (((k % COLS) + 0.5) * CELL - p[0]) ** 2 + ((Math.floor(k / COLS) + 0.5) * CELL - p[1]) ** 2;
      if (dd < d) {
        d = dd;
        best = k;
      }
    });
    return best;
  }
}
