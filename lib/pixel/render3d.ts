// A very small 3D renderer for pixel art: flat panels seen in perspective, a
// depth buffer, an ink line round whatever stands in front of something else,
// and a fixed palette with an ordered dither. It imports nothing, so a scene
// built on it can be rendered and tested outside a browser.
//
// Everything is made of parallelograms ("panels"). A panel has a corner and two
// edges; a point on it is corner + u * edge1 + v * edge2, with u and v from 0
// to 1, and its colour is whatever its `paint` says for that u and v.

export type V3 = [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));

/** The colour of a panel at (u, v), written into `out` as red, green, blue from 0 to 1. Return false for a hole. */
export type Paint = (u: number, v: number, out: Float32Array) => boolean;

export type Panel = {
  o: V3; e1: V3; e2: V3;
  paint: Paint;
  /** Panels of one thing share a number; the ink line is drawn where a nearer thing meets a farther one. */
  thing: number;
  /** Gives its own light: drawn as painted, whatever the lamps are doing. */
  glows?: boolean;
  /** Which way it faces. Worked out from the edges if not given (and turned toward the eye either way). */
  n?: V3;
  /**
   * The width, along the first edge, of the finest thing painted on it. Where
   * the panel is seen so nearly edge-on that one pixel takes in several of
   * them, the pixel is given the average of what it covers, not whichever one
   * its middle lands on (which would come out as confetti).
   */
  fine?: number;
};

export type Lamp = { at: V3; colour: V3; reach: number };

export type Light = {
  /** Light that is everywhere, by which way a surface faces: [up, down, toward +x, toward -x, toward +z, toward -z]. */
  ambient: [number, number, number, number, number, number];
  tint: V3;
  lamps: Lamp[];
  /** What everything fades into, and between which heights (fully faded at `low`). */
  gloom: V3; low: number; high: number;
};

export type Camera = { eye: V3; right: V3; up: V3; fwd: V3; focal: number; w: number; h: number };

export function camera(eye: V3, target: V3, fov: number, w: number, h: number): Camera {
  const fwd = unit(sub(target, eye));
  const right = unit(cross([0, 1, 0], fwd));
  return { eye, right, up: cross(fwd, right), fwd, focal: h / 2 / Math.tan((fov * Math.PI) / 360), w, h };
}

/** Where a point lands on the picture (and how far off it is). */
export function project(cam: Camera, p: V3): { x: number; y: number; z: number } {
  const d = sub(p, cam.eye), z = dot(d, cam.fwd);
  return { x: cam.w / 2 + (cam.focal * dot(d, cam.right)) / z, y: cam.h / 2 - (cam.focal * dot(d, cam.up)) / z, z };
}

/** A picture in the making: colour, depth and which thing is at each pixel. */
export type Frame = { w: number; h: number; rgb: Float32Array; depth: Float32Array; thing: Int16Array };

export function frame(w: number, h: number): Frame {
  return { w, h, rgb: new Float32Array(w * h * 3), depth: new Float32Array(w * h).fill(Infinity), thing: new Int16Array(w * h) };
}

export function copyFrame(from: Frame, to: Frame) {
  to.rgb.set(from.rgb); to.depth.set(from.depth); to.thing.set(from.thing);
}

const NEAR = 0.3;
const tmp = new Float32Array(3);

/** Draw some panels into a frame, lit. */
export function draw(fr: Frame, cam: Camera, light: Light, panels: Panel[]) {
  for (const p of panels) drawPanel(fr, cam, light, p);
}

// (One panel at a time, in a function of its own: called a thousand times over, it is soon running at full speed.)
function drawPanel(fr: Frame, cam: Camera, light: Light, p: Panel) {
  const { w, h, rgb, depth, thing } = fr;
  const { eye, right, up, fwd, focal } = cam;
  const cx = w / 2, cy = h / 2;
  {
    // the four corners as the eye sees them: across, up, away, and the (u, v) of each
    let poly: number[][] = [];
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = p.o[0] + p.e1[0] * u + p.e2[0] * v - eye[0], y = p.o[1] + p.e1[1] * u + p.e2[1] * v - eye[1], z = p.o[2] + p.e1[2] * u + p.e2[2] * v - eye[2];
      poly.push([x * right[0] + y * right[1] + z * right[2], x * up[0] + y * up[1] + z * up[2], x * fwd[0] + y * fwd[1] + z * fwd[2], u, v]);
    }
    // cut off whatever is behind the eye
    if (poly.some((q) => q[2] < NEAR)) {
      const cut: number[][] = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        if (a[2] >= NEAR) cut.push(a);
        if (a[2] >= NEAR !== b[2] >= NEAR) { const t = (NEAR - a[2]) / (b[2] - a[2]); cut.push(a.map((s, k) => s + (b[k] - s) * t)); }
      }
      poly = cut;
      if (poly.length < 3) return;
    }
    // onto the picture: x, y, 1/z, u/z, v/z
    const pts = poly.map((q) => [cx + (focal * q[0]) / q[2], cy - (focal * q[1]) / q[2], 1 / q[2], q[3] / q[2], q[4] / q[2]]);

    // how the light falls on it: the same all over, apart from the lamps
    let n = p.n ?? unit(cross(p.e1, p.e2));
    const mid = add(p.o, add(mul(p.e1, 0.5), mul(p.e2, 0.5)));
    if (dot(n, sub(eye, mid)) < 0) n = mul(n, -1);
    // only the lamps near enough to reach some part of it
    const size = (Math.hypot(p.e1[0], p.e1[1], p.e1[2]) + Math.hypot(p.e2[0], p.e2[1], p.e2[2])) / 2;
    const lamps = light.lamps.filter((l) => Math.hypot(l.at[0] - mid[0], l.at[1] - mid[1], l.at[2] - mid[2]) < l.reach + size);
    const a = light.ambient;
    const amb = (n[1] > 0 ? a[0] * n[1] * n[1] : a[1] * n[1] * n[1]) + (n[0] > 0 ? a[2] : a[3]) * n[0] * n[0] + (n[2] > 0 ? a[4] : a[5]) * n[2] * n[2];

    // 1/z, u/z and v/z each change evenly across the picture: find how, from the three corners that are furthest apart
    let B = pts[1], C = pts[2], area = 0;
    const A = pts[0];
    for (let t = 1; t < pts.length - 1; t++) {
      const ar = (pts[t][0] - A[0]) * (pts[t + 1][1] - A[1]) - (pts[t][1] - A[1]) * (pts[t + 1][0] - A[0]);
      if (Math.abs(ar) > Math.abs(area)) { area = ar; B = pts[t]; C = pts[t + 1]; }
    }
    if (Math.abs(area) < 1e-6) return;
    const grad = (k: number) => {
      const gx = ((B[k] - A[k]) * (C[1] - A[1]) - (C[k] - A[k]) * (B[1] - A[1])) / area;
      const gy = ((C[k] - A[k]) * (B[0] - A[0]) - (B[k] - A[k]) * (C[0] - A[0])) / area;
      return [gx, gy, A[k] - gx * A[0] - gy * A[1]];
    };
    const [zx, zy, z0] = grad(2), [ux, uy, u0] = grad(3), [vx, vy, v0] = grad(4);

    const fine = p.fine ?? 0, wide = Math.hypot(p.e1[0], p.e1[1], p.e1[2]);
    let top = Infinity, bottom = -Infinity;
    for (const q of pts) { if (q[1] < top) top = q[1]; if (q[1] > bottom) bottom = q[1]; }
    const yFrom = Math.max(0, Math.ceil(top - 0.5)), yTo = Math.min(h - 1, Math.ceil(bottom - 0.5) - 1);
    for (let y = yFrom; y <= yTo; y++) {
      // the stretch of this row that the panel covers
      const py = y + 0.5;
      let from = Infinity, to = -Infinity;
      for (let k = 0; k < pts.length; k++) {
        const p0 = pts[k], p1 = pts[(k + 1) % pts.length];
        if (p0[1] <= py === p1[1] <= py) continue;
        const xx = p0[0] + ((py - p0[1]) * (p1[0] - p0[0])) / (p1[1] - p0[1]);
        if (xx < from) from = xx;
        if (xx > to) to = xx;
      }
      const xFrom = Math.max(0, Math.ceil(from - 0.5)), xTo = Math.min(w - 1, Math.ceil(to - 0.5) - 1);
      for (let x = xFrom; x <= xTo; x++) {
        const px = x + 0.5, i = y * w + x;
        const z = 1 / (zx * px + zy * py + z0);
        if (z >= depth[i]) continue;
        const u = Math.min(1, Math.max(0, (ux * px + uy * py + u0) * z)), v = Math.min(1, Math.max(0, (vx * px + vy * py + v0) * z));
        if (!p.paint(u, v, tmp)) continue;
        if (fine) {
          const ua = (ux * (px - 0.5) + uy * py + u0) / (zx * (px - 0.5) + zy * py + z0), ub = (ux * (px + 0.5) + uy * py + u0) / (zx * (px + 0.5) + zy * py + z0);
          const n = Math.min(7, Math.ceil((Math.abs(ub - ua) * wide) / fine));
          if (n > 1) {
            let r = 0, g = 0, b = 0;
            for (let k = 0; k < n; k++) {
              p.paint(Math.min(1, Math.max(0, ua + ((ub - ua) * (k + 0.5)) / n)), v, tmp);
              r += tmp[0]; g += tmp[1]; b += tmp[2];
            }
            tmp[0] = r / n; tmp[1] = g / n; tmp[2] = b / n;
          }
        }
        depth[i] = z; thing[i] = p.thing;
        if (p.glows) { rgb[i * 3] = tmp[0]; rgb[i * 3 + 1] = tmp[1]; rgb[i * 3 + 2] = tmp[2]; continue; }
        const wx = p.o[0] + p.e1[0] * u + p.e2[0] * v, wy = p.o[1] + p.e1[1] * u + p.e2[1] * v, wz = p.o[2] + p.e1[2] * u + p.e2[2] * v;
        let lr = amb * light.tint[0], lg = amb * light.tint[1], lb = amb * light.tint[2];
        for (const l of lamps) {
          const dx = l.at[0] - wx, dy = l.at[1] - wy, dz = l.at[2] - wz, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= l.reach * l.reach) continue;
          const d = Math.sqrt(d2);
          const facing = Math.max(0, (dx * n[0] + dy * n[1] + dz * n[2]) / (d || 1));
          const k = (1 - d / l.reach) ** 2 * (0.3 + 0.7 * facing);
          lr += l.colour[0] * k; lg += l.colour[1] * k; lb += l.colour[2] * k;
        }
        // down in the well everything sinks into the gloom
        const g = Math.min(1, Math.max(0, (light.high - wy) / (light.high - light.low)));
        const keep = 1 - g * g * (3 - 2 * g);
        rgb[i * 3] = light.gloom[0] + (tmp[0] * lr - light.gloom[0]) * keep;
        rgb[i * 3 + 1] = light.gloom[1] + (tmp[1] * lg - light.gloom[1]) * keep;
        rgb[i * 3 + 2] = light.gloom[2] + (tmp[2] * lb - light.gloom[2]) * keep;
      }
    }
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The nearest colour of a palette to any colour, looked up rather than searched for: 32 steps of red, green and blue. */
export type Lookup = { palette: number[][]; nearest: Int16Array };
export const lookup = (palette: number[][]): Lookup => ({ palette, nearest: new Int16Array(32768).fill(-1) });

function nearest(lu: Lookup, r: number, g: number, b: number) {
  const ri = r <= 0 ? 0 : r >= 1 ? 31 : (r * 31 + 0.5) | 0, gi = g <= 0 ? 0 : g >= 1 ? 31 : (g * 31 + 0.5) | 0, bi = b <= 0 ? 0 : b >= 1 ? 31 : (b * 31 + 0.5) | 0;
  const key = (ri << 10) | (gi << 5) | bi;
  let best = lu.nearest[key];
  if (best < 0) {
    let bestD = Infinity;
    for (let k = 0; k < lu.palette.length; k++) {
      const c = lu.palette[k], dr = c[0] - ri / 31, dg = c[1] - gi / 31, db = c[2] - bi / 31, dd = dr * dr * 0.9 + dg * dg * 1.2 + db * db * 0.7;
      if (dd < bestD) { bestD = dd; best = k; }
    }
    lu.nearest[key] = best;
  }
  return lu.palette[best];
}

/**
 * Turn a frame into pixels (red, green, blue, alpha bytes): an ink line on
 * whatever lies just behind the edge of something nearer, then each pixel
 * moved to the nearest colour of the palette, dithered a little where two
 * colours meet. Things with a negative number cast no line.
 */
export function develop(fr: Frame, lu: Lookup, out: Uint8ClampedArray, ink = 0.42, grain = 0.03) {
  const { w, h, rgb, depth, thing } = fr;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const d = depth[i] - 0.04, t = Math.abs(thing[i]);
    if (
      (x > 0 && thing[i - 1] > 0 && thing[i - 1] !== t && depth[i - 1] < d) || (x < w - 1 && thing[i + 1] > 0 && thing[i + 1] !== t && depth[i + 1] < d) ||
      (y > 0 && thing[i - w] > 0 && thing[i - w] !== t && depth[i - w] < d) || (y < h - 1 && thing[i + w] > 0 && thing[i + w] !== t && depth[i + w] < d)
    ) { r *= ink; g *= ink; b *= ink; }
    const j = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * grain;
    const c = nearest(lu, r + j, g + j, b + j);
    out[i * 4] = c[0] * 255; out[i * 4 + 1] = c[1] * 255; out[i * 4 + 2] = c[2] * 255; out[i * 4 + 3] = 255;
  }
}

export const hex = (s: string): V3 => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];

/** One flat colour. */
export const flat = (c: V3): Paint => (_u, _v, out) => { out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return true; };

/** A box with its sides along three given directions; no underside unless asked. */
export function box(o: V3, ax: V3, ay: V3, az: V3, paint: Paint, thing: number, extra: Partial<Panel> = {}, under = false): Panel[] {
  const far = add(o, add(ax, add(ay, az)));
  const out: Panel[] = [
    { o: add(o, ay), e1: ax, e2: az, paint, thing, ...extra }, // top
    { o, e1: ax, e2: ay, paint, thing, ...extra },
    { o, e1: az, e2: ay, paint, thing, ...extra },
    { o: far, e1: mul(ax, -1), e2: mul(ay, -1), paint, thing, ...extra },
    { o: far, e1: mul(az, -1), e2: mul(ay, -1), paint, thing, ...extra },
  ];
  if (under) out.push({ o, e1: ax, e2: az, paint, thing, ...extra });
  return out;
}
