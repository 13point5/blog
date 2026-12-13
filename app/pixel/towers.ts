import { Grid, rng, type Point } from "./grid.ts";

// Front elevation, looking across the lake. All locations are measured
// from the middle of the scene. The sun strikes the left side of each wall.
export const pinnacle = -15;
export const lit = 0xffd16d;

export function school(g: Grid, night: boolean, windows: Point[]) {
  const c = g.w >> 1;
  const random = rng(396);
  const [ink, shade, gray, stone, sun, edge, slate, blue, glint, glass, lead] = night
    ? [0x151429, 0x272441, 0x373252, 0x504365, 0x756286, 0xa28bac, 0x1b1c38, 0x323261, 0x54558b, 0xffac53, 0x121628]
    : [0x302937, 0x514354, 0x87707a, 0xb69a89, 0xe0bd90, 0xffe3ac, 0x343953, 0x565978, 0x8893b0, 0xffc064, 0x352e45];
  const pixel = (x: number, y: number, col: number) => g.dot(c + x, y, col);
  const box = (x: number, y: number, w: number, h: number, col: number) => g.rect(c + x, y, w, h, col);
  const line = (x: number, y: number, u: number, v: number, col: number) => g.line(c + x, y, c + u, v, col);

  function lancet(x: number, y: number, height = 3) {
    box(x, y, 1, height + 1, lead);
    if (random(10) < (night ? 8 : 3)) {
      box(x, y + 1, 1, height, glass);
      pixel(x, y + height, night ? lit : edge);
      windows.push([c + x, y + height]);
    }
  }

  function masonry(x: number, y: number, w: number, h: number, round = false) {
    box(x, y, w, h, ink);
    box(x + 1, y, w - 2, h, shade);
    const face = Math.ceil(w * .6);
    box(x + 1, y, face, h, gray);
    box(x + 1, y, round ? Math.floor(w * .37) : face - 1, h, stone);
    box(x + 1, y, Math.max(1, Math.floor(w * .2)), h, sun);
    for (let i = 0; i < w * h / 13; i++) {
      const dx = 1 + random(w - 2);
      pixel(x + dx, y + random(h), dx > face ? gray : dx < face / 2 ? edge : gray);
    }
    box(x, y, w, 1, ink);
    box(x + 1, y + 1, w - 2, 1, gray);
    box(x + 1, y + 1, face, 1, edge);
    for (let row = y + 4; row < y + h - 2; row += 7) {
      for (let i = 2; i < w - 1; i += w > 12 ? 4 : 3) lancet(x + i, row, 2);
    }
  }

  // Slightly flared eaves and a separate bright seam on the left facet.
  function spire(x: number, top: number, base: number, radius: number) {
    const h = base - top;
    for (let y = 0; y < h; y++) {
      const half = Math.floor(radius * (y / h) ** 1.28);
      box(x - half, y + top, half * 2 + 1, 1, ink);
      if (!half) continue;
      box(x - half + 1, y + top, half * 2 - 1, 1, slate);
      box(x - half, y + top, Math.ceil(half * .8), 1, blue);
      if (y % 4 !== 1) pixel(x - half, y + top, glint);
      if (half > 3 && y % 3 === 0) pixel(x - 1 + random(half), y + top, blue);
    }
    box(x - radius, base - 1, radius * 2 + 1, 2, ink);
    box(x - radius, base - 1, radius, 1, glint);
    box(x, top - 2, 1, 3, ink);
    if (radius > 3) {
      pixel(x, top - 2, night ? lit : 0xb17445);
      box(x - 1, top + 3, 3, 1, slate);
    }
  }

  function tower(x: number, top: number, eave: number, r: number, bottom: number) {
    masonry(x - r, eave, r * 2 + 1, bottom - eave, true);
    spire(x, top, eave, r + 1);
    box(x - r - 1, eave + 2, r * 2 + 3, 1, shade);
    box(x - r, eave + 2, r + 1, 1, sun);
    if (r > 4) {
      for (let y = eave + 8; y < bottom - 1; y += 14) {
        box(x - r - 1, y, r * 2 + 3, 1, shade);
        box(x - r, y, r, 1, sun);
      }
    }
  }

  function roof(x: number, y: number, w: number, h: number) {
    g.poly(ink, [c + x - 2, y], [c + x + 3, y - h], [c + x + w - 3, y - h], [c + x + w, y]);
    for (let i = 1; i < h; i++) {
      const inset = Math.floor(4 * i / h);
      box(x - 1 + inset, y - i, w - 2 * inset + 1, 1, i % 4 === 0 ? slate : blue);
      if (i % 2) pixel(x - 1 + inset, y - i, glint);
    }
    for (let k = x + 5; k < x + w - 3; k += 6) {
      box(k, y - 4, 3, 3, shade);
      pixel(k + 1, y - 5, ink);
      pixel(k + 1, y - 3, sun);
    }
  }

  // The high rear court and the observatory.
  tower(3, 28, 47, 4, 70);
  tower(40, 29, 48, 4, 69);
  masonry(11, 38, 20, 34);
  roof(11, 38, 20, 13);
  masonry(17, 25, 9, 16);
  spire(21, 13, 25, 5);
  tower(14, 17, 32, 2, 51);
  tower(29, 22, 36, 3, 59);
  tower(35, 39, 54, 2, 72);
  masonry(2, 54, 31, 19);
  roof(2, 54, 31, 9);

  // The broad staircase tower and its satellite stair turrets.
  tower(-36, 29, 49, 4, 67);
  tower(pinnacle, 6, 32, 9, 72);
  tower(-25, 23, 40, 3, 62);
  tower(-6, 17, 36, 3, 62);
  tower(-13, 28, 43, 3, 67);
  tower(-1, 35, 49, 3, 68);

  // Arched viaduct. Draw the piers and the pointed intrados separately,
  // leaving the distant hills visible through the openings.
  for (let x = 48; x < 126; x += 13) {
    box(x, 64, 4, 35, shade);
    box(x + 1, 65, 1, 33, stone);
    for (let i = 0; i < 5; i++) {
      const h = [10, 7, 5, 4, 3][i];
      box(x + 4 + i, 63, 1, h, shade);
      box(x + 12 - i, 63, 1, h, ink);
      pixel(x + 4 + i, 62 + h, gray);
      pixel(x + 12 - i, 62 + h, gray);
    }
    box(x - 1, 62, 5, 6, gray);
    box(x - 1, 62, 2, 5, stone);
    box(x - 1, 61, 5, 1, ink);
    box(x, 59, 3, 2, shade);
    pixel(x, 59, edge);
  }
  box(44, 61, 86, 3, shade);
  box(44, 61, 86, 1, sun);
  box(44, 63, 86, 1, gray);
  masonry(113, 54, 12, 17);
  roof(113, 54, 12, 7);
  tower(111, 40, 56, 2, 71);
  tower(126, 41, 55, 2, 71);

  // The long hall: steep ridge, buttresses, a gable and a traceried window.
  masonry(-61, 61, 43, 16);
  roof(-61, 61, 43, 12);
  tower(-38, 36, 49, 2, 55);
  for (let x = -57; x < -18; x += 5) {
    box(x, 61, 2, 14, gray);
    box(x, 62, 1, 11, edge);
    lancet(x + 2, 63, 6);
  }
  for (let j = 0; j <= 11; j++) {
    line(-59 + j, 49 + j, -59 + j, 74, j < 9 ? sun : gray);
    line(-59 - j, 49 + j, -59 - j, 74, j < 10 ? stone : shade);
    pixel(-59 + j, 49 + j, ink);
    pixel(-59 - j, 49 + j, ink);
    pixel(-59 - j, 50 + j, edge);
  }
  for (let dx = -5; dx <= 5; dx++) {
    const top = 54 + Math.abs(dx);
    box(-59 + dx, top, 1, 71 - top, shade);
    if (dx % 2 === 0) {
      box(-59 + dx, top + 1, 1, 69 - top, night ? glass : lead);
      if (night) box(-59 + dx, top + 3, 1, 2, lit);
      pixel(-59 + dx, 63, stone);
    }
  }
  for (const x of [-68, -50]) {
    box(x - 1, 56, 3, 20, shade);
    box(x - 1, 56, 1, 18, edge);
    spire(x, 48, 57, 2);
  }
  spire(-59, 41, 50, 2);

  // Near courtyard, gatehouse and battlements.
  masonry(-15, 61, 51, 15);
  roof(-14, 61, 49, 6);
  for (let x = -12; x < 34; x += 4) {
    box(x, 65, 2, 7, shade);
    box(x, 66, 2, 6, ink);
    pixel(x, 65, glass);
  }
  tower(-17, 37, 57, 4, 75);
  tower(8, 29, 53, 4, 75);
  tower(29, 42, 57, 3, 75);
  masonry(32, 59, 16, 17);
  roof(32, 59, 16, 8);
  tower(46, 36, 53, 4, 73);
  tower(54, 45, 58, 3, 74);
  box(37, 63, 5, 9, ink);
  box(38, 62, 3, 2, ink);
  box(39, 65, 2, 6, glass);
  for (let x = -70; x < 55; x += 3) {
    box(x, 72, 2, 2, sun);
    box(x, 73, 3, 3, shade);
    box(x, 74, 1, 1, stone);
  }
}
