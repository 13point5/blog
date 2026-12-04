// The stairwell on the blog page, as a place: a square well with a landing in
// each corner at every other floor, walls that are bookcases from top to
// bottom, lanterns, and flights of stairs that swing round from one landing
// to another. This file only says what is where (render3d.ts draws it), and
// imports nothing but that, so it can be drawn and tested outside a browser.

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
  // and a few deeper ones, for books in the shade
  "#3a4f44", "#5a3a52", "#2a3644",
].map(hex);

const hash = (x: number, y: number, seed = 0) => {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + seed * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const WOOD = hex("#8f6248"), NOSING = hex("#c9986f"), RISER = hex("#5c4034"), STRING = hex("#6b4a3a");
const RAIL = hex("#7a4f3a"), POST = hex("#6f4a38"), KNOB = hex("#c98a5e"), SPINDLE = hex("#d6ab84"), UNDER = hex("#4e4038");
const GOLD = hex("#d9b65a");

// mostly the browns, reds and ochres of old bindings, with a few greens and blues among them
const BOOKS = [
  "#7b3a30", "#a2533c", "#5a2a26", "#8b5f47", "#78543f", "#58463c", "#9b6b4f", "#b8923f", "#af886c", "#c4ae9d", "#bd9a7f", "#8a6a2c",
  "#7b3a30", "#a2533c", "#78543f", "#4f6a5a", "#3a4f44", "#34424f", "#3f5560", "#5a3a52",
].map(hex);
const CASE = hex("#8a6248"), SHADOW = hex("#3a2e2a");
const SHELF = 1.4, BOARD = 0.17, BAY = 3.4, UPRIGHT = 0.22, PAIR = 0.58;

/**
 * A wall of bookcases, `w` paces by `h`: a shelf every pace and a half, an
 * upright every few paces, and between them books of every width, height and
 * colour, some with a gilt band, and here and there a gap where one is out.
 */
const bookcase = (w: number, h: number, seed: number): Paint => (u, v, out) => {
  const set = (c: V3, k = 1) => { out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k; return true; };
  const x = u * w, y = v * h;
  const row = Math.floor(y / SHELF), down = y - row * SHELF; // how far below the board above
  const open = SHELF - BOARD;
  if (down > open) return set(CASE, down < open + 0.07 ? 1.3 : 1); // the board the books stand on, its front edge catching the light
  const inBay = x % BAY;
  if (inBay < UPRIGHT) return set(CASE, inBay < 0.07 ? 1.15 : 0.85);
  // books come two to a stretch of shelf, the stretch divided unevenly between them
  const pair = Math.floor(x / PAIR), t = x / PAIR - pair, split = 0.36 + 0.28 * hash(pair, row, seed);
  const book = pair * 2 + (t > split ? 1 : 0);
  const r = (k: number) => hash(book, row * 7 + k, seed + 3);
  const tall = open * (0.6 + 0.36 * r(1));
  if (r(2) < 0.06 || down < open - tall) return set(SHADOW, down < 0.22 ? 0.7 : 1); // a gap, or the dark above a short book
  const across = t > split ? (t - split) / (1 - split) : t / split; // 0 to 1 across the spine
  const up = (open - down) / tall; // 0 at the foot of the book, 1 at its head
  if (r(3) < 0.28 && Math.abs(up - (0.25 + 0.5 * r(4))) < 0.07) return set(GOLD, 0.85); // a gilt band
  return set(BOOKS[Math.floor(r(5) * BOOKS.length)], (0.88 + 0.24 * r(6)) * (across < 0.2 ? 1.16 : across > 0.82 ? 0.7 : 1));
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

/** Everything that stays where it is. */
export function world(): World {
  const fixed: Panel[] = [];
  const lamps: Lamp[] = [];
  let thing = 100;

  // walls: the one ahead and the two at the sides, each with v running down it, and each one bookcase from top to bottom
  const tall = TOP - BOTTOM, deep = FAR - BACK;
  // (They go into the list last: drawn after everything that stands in front of them, only what shows needs painting.)
  // (And each in a few strips from top to bottom, so that no one piece is long in the drawing.)
  const STRIPS = 8;
  const wall = (o: V3, e1: V3, seed: number): Panel[] => {
    const paint = bookcase(Math.hypot(e1[0], e1[2]), tall, seed);
    return Array.from({ length: STRIPS }, (_, i) => ({
      o: add(o, [0, (-tall * i) / STRIPS, 0]), e1, e2: [0, -tall / STRIPS, 0] as V3,
      paint: ((u, v, out) => paint(u, (i + v) / STRIPS, out)) as Paint, thing: 1, fine: 0.2,
    }));
  };
  const walls: Panel[] = [...wall([-HALF, TOP, FAR], [2 * HALF, 0, 0], 1), ...wall([-HALF, TOP, BACK], [0, 0, deep], 2), ...wall([HALF, TOP, BACK], [0, 0, deep], 3)];

  // the floor of the well, a long way down: flagstones
  const flags: Paint = (u, v, o) => {
    const k = (u * 8) % 1 < 0.08 || (v * 8 + (Math.floor(u * 8) % 2) * 0.5) % 1 < 0.08 ? 0.6 : 0.9 + 0.2 * hash(Math.floor(u * 8), Math.floor(v * 8 + (Math.floor(u * 8) % 2) * 0.5), 5);
    o[0] = 0.62 * k; o[1] = 0.56 * k; o[2] = 0.52 * k;
    return true;
  };
  walls.push({ o: [-HALF, BOTTOM, BACK], e1: [2 * HALF, 0, 0], e2: [0, 0, deep], paint: flags, thing: 1 });

  // A wall as a sheet of paper: `a` paces along it and `y` up, and `at` is the point that stands `off` proud of it there.
  type Sheet = { len: number; at: (a: number, y: number, off: number) => V3; along: V3; out: V3 };
  const sheets: Record<"far" | "left" | "right", Sheet> = {
    far: { len: 2 * HALF, at: (a, y, off) => [-HALF + a, y, FAR - off], along: [1, 0, 0], out: [0, 0, -1] },
    left: { len: deep, at: (a, y, off) => [-HALF + off, y, BACK + a], along: [0, 0, 1], out: [1, 0, 0] },
    right: { len: deep, at: (a, y, off) => [HALF - off, y, FAR - a], along: [0, 0, -1], out: [-1, 0, 0] },
  };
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
  }

  fixed.push(...walls);

  const cam = camera(EYE, LOOK, FOV, W, H);
  const gloom = hex("#45454d");
  const day: Light = { ambient: [1, 0.45, 0.66, 0.98, 0.6, 0.84], tint: [1, 1, 1], lamps, gloom, low: -30, high: -4 };
  const night: Light = {
    ambient: [0.66, 0.3, 0.5, 0.66, 0.4, 0.6], tint: [0.88, 0.9, 1.06], gloom: hex("#2a2a35"), low: -26, high: -2,
    lamps: lamps.map((l) => ({ ...l, colour: mul(l.colour, 1.35) as V3, reach: 8.5 })),
  };
  return { cam, fixed, day, night };
}
