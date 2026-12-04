// The stairwell on the blog page, as a place: a square well with a landing in
// each corner at every other floor, walls hung with pictures, lanterns, and
// flights of stairs that swing round from one landing to another. This file
// only says what is where (render3d.ts draws it), and imports nothing but
// that, so it can be drawn and tested outside a browser.

import { add, box, camera, flat, hex, mul, type Camera, type Lamp, type Light, type Paint, type Panel, type V3 } from "./render3d";

export const W = 240;
export const H = 176;

// The well, in paces. x runs left to right, y up, z away from the eye.
const HALF = 8; // the side walls are at x = -8 and x = 8
const NEAR = 1, FAR = 17; // where the well begins, and the wall ahead
const BACK = -12; // the side walls run on past the eye
const TOP = 20, BOTTOM = -27;
export const PAD = 3.6; // a landing is this many paces square
export const LENGTH = 2 * HALF - 2 * PAD, RISE = 5; // every flight: from one landing to the next, and five paces up
const STEPS = 14;
export const WIDTH = 3;

type Corner = "FL" | "FR" | "NL" | "NR";
/** The middle of the landing in each corner. */
export const AT: Record<Corner, [number, number]> = {
  FL: [-HALF + PAD / 2, FAR - PAD / 2], FR: [HALF - PAD / 2, FAR - PAD / 2],
  NL: [-HALF + PAD / 2, NEAR + PAD / 2], NR: [HALF - PAD / 2, NEAR + PAD / 2],
};
/** The two ways a flight can lead off a corner landing, as angles: 0 is toward +x, a quarter turn is toward +z. */
const WAYS: Record<Corner, [number, number]> = {
  FL: [0, -Math.PI / 2], FR: [Math.PI, (3 * Math.PI) / 2], NL: [0, Math.PI / 2], NR: [Math.PI, Math.PI / 2],
};

export type Flight = {
  /** the landing it turns on */
  corner: Corner;
  /** that landing's height */
  y: number;
  /** five paces up from there, or five down */
  rise: number;
  /** which way it points at each of its two berths */
  berths: [number, number];
};

/** The flights that swing, from the top of the well down. */
export const FLIGHTS: Flight[] = [
  { corner: "FR", y: 5, rise: -RISE },
  { corner: "NL", y: -5, rise: RISE },
  { corner: "FR", y: -10, rise: RISE },
  { corner: "NL", y: -15, rise: RISE },
  { corner: "FR", y: -20, rise: RISE },
].map((f) => ({ ...(f as Omit<Flight, "berths">), berths: WAYS[f.corner as Corner] }));

/** Which berth each flight starts at: a mixture, so that some are seen from the side and some from above. */
export const START = [0, 1, 0, 0, 1];

/** Every landing a flight can reach, so that none of them ever leads nowhere. */
export function landings(): { corner: Corner; y: number }[] {
  const seen = new Map<string, { corner: Corner; y: number }>();
  const put = (corner: Corner, y: number) => seen.set(corner + y, { corner, y });
  const ACROSS: Record<Corner, [Corner, Corner]> = { FL: ["FR", "NL"], FR: ["FL", "NR"], NL: ["NR", "FL"], NR: ["NL", "FR"] };
  for (const f of FLIGHTS) { put(f.corner, f.y); for (const c of ACROSS[f.corner]) put(c, f.y + f.rise); }
  return [...seen.values()];
}

/* ------------------------------------------------------------------ */
/* colours: taken from the painting this is drawn after                */
/* ------------------------------------------------------------------ */

export const PALETTE = [
  "#231d1c", "#2f2826", "#403b39", "#4a4445", "#584b47", "#5b5352", "#695b58", "#77655f", "#86746c", "#9b8c81", "#c4ae9d",
  "#4e4038", "#58463c", "#664c3d", "#6a544a", "#78543f", "#795e4e", "#886a58", "#8b5f47", "#987a66", "#9b6b4f", "#a87859",
  "#af886c", "#bd9a7f", "#be7f57", "#cf9465", "#deaa77", "#e9c497", "#efdabe", "#fff3cf",
  "#667274", "#3f5560", "#34424f", "#4f6a5a", "#7b3a30", "#a2533c", "#b8923f", "#d9b65a", "#8a6a2c", "#d2a183",
].map(hex);

const hash = (x: number, y: number, seed = 0) => {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + seed * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** Soft blotches, like a wash of paint: 0 to 1. */
const blotch = (x: number, y: number, seed: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};

const PLASTER = hex("#dba873"), WOOD = hex("#8f6248"), NOSING = hex("#c9986f"), RISER = hex("#5c4034"), STRING = hex("#6b4a3a");
const RAIL = hex("#7a4f3a"), POST = hex("#6f4a38"), KNOB = hex("#c98a5e"), SPINDLE = hex("#d6ab84"), UNDER = hex("#4e4038");
const GOLD = hex("#d9b65a"), GOLD_DARK = hex("#8a6a2c"), GOLD_MID = hex("#b8923f");

/** A plastered wall `w` paces by `h`, washed unevenly, darker toward the skirting of each floor. */
const plaster = (w: number, h: number, seed: number): Paint => (u, v, out) => {
  const k = 0.9 + 0.2 * (blotch(u * w * 0.45, v * h * 0.45, seed) * 0.65 + blotch(u * w * 1.4, v * h * 1.4, seed + 7) * 0.35);
  out[0] = PLASTER[0] * k; out[1] = PLASTER[1] * k; out[2] = PLASTER[2] * k;
  return true;
};

/** Floorboards, running along u. */
const boards = (n: number): Paint => (u, v, out) => {
  const k = ((v * n) % 1 < 0.14 ? 0.78 : 1) * (u < 0.06 || u > 0.94 || v < 0.06 || v > 0.94 ? 1.12 : 1);
  out[0] = WOOD[0] * k; out[1] = WOOD[1] * k; out[2] = WOOD[2] * k;
  return true;
};

/** A doorway with a round head: dark inside, stone round it. Anything outside the stone is a hole. */
const doorway = (w: number, h: number): Paint => (u, v, out) => {
  const x = (u - 0.5) * w, y = v * h, r = w / 2;
  const inside = (edge: number) => Math.abs(x) < r - edge && (y > r ? true : Math.hypot(x, y - r) < r - edge);
  if (!inside(0)) return false;
  if (inside(0.3)) { const k = 0.5 + 0.5 * v; out[0] = 0.2 * k; out[1] = 0.16 * k; out[2] = 0.15 * k; }
  else { out[0] = 0.62; out[1] = 0.5; out[2] = 0.42; }
  return true;
};

const SKIES = ["#667274", "#3f5560", "#34424f", "#4f6a5a", "#58463c", "#7b3a30", "#4a4445"].map(hex);
const ROBES = ["#7b3a30", "#34424f", "#4f6a5a", "#a2533c", "#3f5560", "#c4ae9d", "#b8923f"].map(hex);
const SKINS = ["#d2a183", "#be7f57", "#8b5f47", "#e9c497", "#9b6b4f"].map(hex);

/** A picture in a gilt frame, `w` paces by `h`: somebody's portrait, or a landscape. */
function picture(w: number, h: number, seed: number): Paint {
  const r = (k: number) => hash(seed, k, 11);
  const edge = Math.min(0.26, Math.min(w, h) * 0.16);
  const ground = SKIES[Math.floor(r(1) * SKIES.length)], robe = ROBES[Math.floor(r(2) * ROBES.length)], skin = SKINS[Math.floor(r(3) * SKINS.length)];
  const kind = w > h * 1.15 || r(4) < 0.3 ? "land" : r(5) < 0.3 ? "hat" : "head";
  const lean = (r(6) - 0.5) * 0.12, horizon = 0.5 + r(7) * 0.2;
  const set = (out: Float32Array, c: V3, k = 1) => { out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k; return true; };
  return (u, v, out) => {
    const x = u * w, y = v * h;
    const d = Math.min(x, y, w - x, h - y);
    if (d < edge) return set(out, d > edge * 0.62 ? GOLD_DARK : y < edge || x < edge ? GOLD : GOLD_MID);
    const s = (x - edge) / (w - 2 * edge), t = (y - edge) / (h - 2 * edge);
    if (kind === "land") {
      if (t > horizon + 0.08 * Math.sin(s * 9 + seed)) return set(out, robe, 0.75);
      if (t > horizon - 0.2 && Math.abs(s - 0.5 - lean * 3) < 0.1 * (1 - (horizon - t) / 0.2)) return set(out, skin, 0.7); // something on the skyline
      return set(out, ground, 1.15 - 0.3 * (1 - t / horizon));
    }
    const hx = (s - 0.5 - lean) / 0.19, hy = (t - 0.4) / 0.2;
    if (kind === "hat" && t < 0.34 && Math.abs(s - 0.5 - lean) < 0.05 + (t - 0.04) * 0.75 && t > 0.04) return set(out, robe, 0.6);
    if (hx * hx + hy * hy < 1) return set(out, skin);
    if (t > 0.6 && Math.abs(s - 0.5 - lean) < 0.16 + (t - 0.6) * 0.75) return set(out, robe);
    return set(out, ground, 0.8 + 0.25 * t);
  };
}

/* ------------------------------------------------------------------ */
/* the parts                                                           */
/* ------------------------------------------------------------------ */

const Y: V3 = [0, 1, 0];

/**
 * How a flight lies when it points along `angle` from the landing it turns
 * on: the middle of its bottom edge, the way it climbs from there (it goes
 * LENGTH that way and RISE up), and the direction across it.
 */
export function lie(f: Flight, angle: number): { foot: V3; dir: V3; across: V3 } {
  const [cx, cz] = AT[f.corner];
  const out: V3 = [Math.cos(angle), 0, Math.sin(angle)], across: V3 = [-out[2], 0, out[0]];
  if (f.rise > 0) return { foot: add([cx, f.y, cz], mul(out, PAD / 2)), dir: out, across };
  return { foot: add([cx, f.y + f.rise, cz], mul(out, PAD / 2 + LENGTH)), dir: mul(out, -1), across };
}

/**
 * A flight of stairs, pointing along `angle` from the landing it turns on.
 * `thing` numbers it for the ink line, and the four numbers after it are its
 * boards, its two handrails and its posts.
 */
export function flightPanels(f: Flight, angle: number, thing: number): Panel[] {
  const { foot, dir, across: n } = lie(f, angle);
  const run = LENGTH / STEPS, rise = RISE / STEPS;
  const slope = add(mul(dir, LENGTH), [0, RISE, 0]);
  const tread: Paint = (u, _v, o) => { const c = u < 0.3 ? NOSING : WOOD; o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; return true; };
  const panels: Panel[] = [];
  for (let i = 0; i < STEPS; i++) {
    const at = add(foot, add(mul(dir, i * run), mul(n, -WIDTH / 2)));
    panels.push({ o: add(at, [0, (i + 1) * rise, 0]), e1: mul(dir, run), e2: mul(n, WIDTH), paint: tread, thing, n: Y });
    panels.push({ o: add(at, [0, i * rise, 0]), e1: mul(n, WIDTH), e2: [0, rise, 0], paint: flat(RISER), thing });
  }
  const DEEP = 0.55, LIP = 0.2, TALL = 0.8;
  panels.push({ o: add(foot, add(mul(n, -WIDTH / 2), [0, -DEEP, 0])), e1: slope, e2: mul(n, WIDTH), paint: flat(UNDER), thing: thing + 1 });
  const spindles: Paint = (u, v, o) => {
    const k = (u * STEPS * 1.0001) % 1;
    if (k < 0.3 || k > 0.64) return false;
    const c = v > 0.35 && v < 0.6 ? 1.12 : 0.95;
    o[0] = SPINDLE[0] * c; o[1] = SPINDLE[1] * c; o[2] = SPINDLE[2] * c;
    return true;
  };
  const board: Paint = (_u, v, o) => { const k = v > 0.82 ? 1.25 : 1; o[0] = STRING[0] * k; o[1] = STRING[1] * k; o[2] = STRING[2] * k; return true; };
  for (const side of [-1, 1]) {
    const edge = add(foot, mul(n, (side * WIDTH) / 2));
    panels.push({ o: add(edge, [0, -DEEP, 0]), e1: slope, e2: [0, DEEP + rise + LIP, 0], paint: board, thing: thing + 1 });
    panels.push({ o: add(edge, [0, rise + LIP, 0]), e1: slope, e2: [0, TALL, 0], paint: spindles, thing });
    panels.push(...box(add(edge, add(mul(n, -0.18), [0, rise + LIP + TALL, 0])), slope, [0, 0.24, 0], mul(n, 0.36), flat(RAIL), thing + (side < 0 ? 2 : 3), {}, true));
    for (const [along, up] of [[-0.24, 0], [LENGTH - 0.2, RISE]]) {
      const base = add(edge, add(mul(dir, along), add(mul(n, -0.22), [0, up - DEEP, 0])));
      const tall = DEEP + rise + LIP + TALL + 0.55;
      panels.push(...box(base, mul(dir, 0.44), [0, tall, 0], mul(n, 0.44), flat(POST), thing + 4));
      panels.push(...box(add(base, add(mul(dir, 0.07), add(mul(n, 0.07), [0, tall, 0]))), mul(dir, 0.3), [0, 0.3, 0], mul(n, 0.3), flat(KNOB), thing + 4));
    }
  }
  return panels;
}

export const VIEW = { eye: [0.5, 19, -8.5] as V3, look: [0, 1.2, 9.5] as V3, fov: 50 };
const { eye: EYE, look: LOOK, fov: FOV } = VIEW;

export type World = { cam: Camera; fixed: Panel[]; day: Light; night: Light };

/** Everything that stays where it is. `rnd` hangs the pictures. */
export function world(rnd: () => number): World {
  const fixed: Panel[] = [];
  const lamps: Lamp[] = [];
  let thing = 100;

  // walls: the one ahead and the two at the sides, each with v running down it
  const tall = TOP - BOTTOM, deep = FAR - BACK;
  // (They go into the list last: drawn after everything that hangs on them, only the bare parts need painting.)
  const walls: Panel[] = [
    { o: [-HALF, TOP, FAR], e1: [2 * HALF, 0, 0], e2: [0, -tall, 0], paint: plaster(2 * HALF, tall, 1), thing: 1 },
    { o: [-HALF, TOP, BACK], e1: [0, 0, deep], e2: [0, -tall, 0], paint: plaster(deep, tall, 2), thing: 1 },
    { o: [HALF, TOP, BACK], e1: [0, 0, deep], e2: [0, -tall, 0], paint: plaster(deep, tall, 3), thing: 1 },
  ];

  // the floor of the well, a long way down: flagstones
  const flags: Paint = (u, v, o) => {
    const k = (u * 8) % 1 < 0.08 || (v * 8 + (Math.floor(u * 8) % 2) * 0.5) % 1 < 0.08 ? 0.6 : 0.9 + 0.2 * hash(Math.floor(u * 8), Math.floor(v * 8 + (Math.floor(u * 8) % 2) * 0.5), 5);
    o[0] = 0.62 * k; o[1] = 0.56 * k; o[2] = 0.52 * k;
    return true;
  };
  walls.push({ o: [-HALF, BOTTOM, BACK], e1: [2 * HALF, 0, 0], e2: [0, 0, deep], paint: flags, thing: 1 });

  // A wall as a sheet of paper: `a` paces along it and `y` up. `put` turns a rectangle on it into a panel standing `off` proud of it.
  type Sheet = { len: number; taken: number[][]; at: (a: number, y: number, off: number) => V3; along: V3; out: V3 };
  const sheets: Record<"far" | "left" | "right", Sheet> = {
    far: { len: 2 * HALF, taken: [], at: (a, y, off) => [-HALF + a, y, FAR - off], along: [1, 0, 0], out: [0, 0, -1] },
    left: { len: deep, taken: [], at: (a, y, off) => [-HALF + off, y, BACK + a], along: [0, 0, 1], out: [1, 0, 0] },
    right: { len: deep, taken: [], at: (a, y, off) => [HALF - off, y, FAR - a], along: [0, 0, -1], out: [-1, 0, 0] },
  };
  const free = (s: Sheet, a: number, y: number, w: number, h: number, gap: number) =>
    a > 0.4 && a + w < s.len - 0.4 && s.taken.every(([ta, ty, tw, th]) => a + w + gap < ta || ta + tw + gap < a || y + h + gap < ty || ty + th + gap < y);

  // landings, each with a doorway behind it and a lantern beside the door
  for (const { corner, y } of landings()) {
    const [cx, cz] = AT[corner];
    const id = thing++;
    fixed.push(...box([cx - PAD / 2, y - 0.6, cz - PAD / 2], [PAD, 0, 0], [0, 0.6, 0], [0, 0, PAD], boards(5), id, {}, true));
    // the doorway is in the side wall for the near landings, and in the wall ahead for the far ones
    const far = corner[0] === "F", leftSide = corner[1] === "L";
    const s = far ? sheets.far : leftSide ? sheets.left : sheets.right;
    const a = far ? (leftSide ? (PAD - 2.1) / 2 : s.len - (PAD + 2.1) / 2) : leftSide ? NEAR + (PAD - 2.1) / 2 - BACK : FAR - NEAR - (PAD + 2.1) / 2;
    fixed.push({ o: s.at(a, y + 3.3, 0.03), e1: mul(s.along, 2.1), e2: [0, -3.3, 0], paint: doorway(2.1, 3.3), thing: 1 });
    s.taken.push([a - 0.2, y - 0.8, 2.5, 4.4]);
    // the far landings also touch a side wall: hang the lantern there, and by the door for the near ones
    const t = far ? (leftSide ? sheets.left : sheets.right) : s;
    const la = far ? (leftSide ? t.len - PAD / 2 : PAD / 2) : leftSide ? NEAR + PAD + 0.8 - BACK : FAR - NEAR - PAD - 0.8;
    lantern(t, la, y + 3.2);
  }

  function lantern(s: Sheet, a: number, y: number) {
    const id = thing++;
    const p = s.at(a, y, 0.55);
    const glass: Paint = (u, v, o) => { const k = Math.abs(u - 0.5) < 0.3 && v > 0.15 ? 1 : 0.86; o[0] = k; o[1] = 0.95 * k; o[2] = 0.72 * k; return true; };
    fixed.push(...box([p[0] - 0.2, p[1] - 0.3, p[2] - 0.2], [0.4, 0, 0], [0, 0.6, 0], [0, 0, 0.4], glass, id, { glows: true }, true));
    fixed.push(...box([p[0] - 0.27, p[1] + 0.3, p[2] - 0.27], [0.54, 0, 0], [0, 0.16, 0], [0, 0, 0.54], flat(hex("#3a2c26")), id));
    fixed.push(...box(add(s.at(a, y + 0.42, 0), mul(s.along, -0.06)), mul(s.along, 0.12), [0, 0.1, 0], mul(s.out, 0.6), flat(hex("#3a2c26")), id));
    lamps.push({ at: s.at(a, y - 0.1, 0.9), colour: [0.62, 0.42, 0.18], reach: 6.5 });
    s.taken.push([a - 0.7, y - 0.9, 1.4, 2]);
  }

  // pictures, wherever there is room for one
  for (const s of Object.values(sheets)) {
    for (let tries = 0; tries < 1200; tries++) {
      const big = rnd() < 0.25;
      const w = big ? 2.2 + rnd() * 1.4 : 1.1 + rnd() * 1.1, h = big ? 2.6 + rnd() * 1.6 : 1.3 + rnd() * 1.5;
      const a = rnd() * s.len, y = -26 + rnd() * 44;
      if (!free(s, a, y, w, h, 0.45)) continue;
      s.taken.push([a, y, w, h]);
      const id = thing++;
      const paint = picture(w, h, Math.floor(rnd() * 1e6));
      // a shallow box: the picture on its face, gilt round its edge
      fixed.push({ o: s.at(a, y + h, 0.16), e1: mul(s.along, w), e2: [0, -h, 0], paint, thing: id });
      fixed.push(...box(s.at(a, y, 0), mul(s.along, w), [0, h, 0], mul(s.out, 0.16), flat(GOLD_DARK), id).filter((_p, i) => i !== 1 && i !== 3));
    }
  }

  fixed.push(...walls);

  const cam = camera(EYE, LOOK, FOV, W, H);
  const gloom = hex("#45454d");
  const day: Light = { ambient: [1, 0.45, 0.66, 0.98, 0.6, 0.84], tint: [1, 1, 1], lamps, gloom, low: -30, high: -4 };
  const night: Light = {
    ambient: [0.62, 0.3, 0.42, 0.6, 0.38, 0.52], tint: [0.86, 0.88, 1.08], gloom: hex("#2a2a35"), low: -26, high: -2,
    lamps: lamps.map((l) => ({ ...l, colour: mul(l.colour, 1.35) as V3, reach: 8.5 })),
  };
  return { cam, fixed, day, night };
}
