import { Grid, mix, rng, type Point } from "./grid.ts";
import { school, lit, pinnacle } from "./towers.ts";

export const height = 120;
const water = 100;

function sky(g: Grid, night: boolean) {
  const c = g.w >> 1;
  const [paper, haze, horizon, shade, light] = night
    ? [0x181927, 0x353259, 0xb26883, 0x47406b, 0x815481]
    : [0xfcfaf4, 0xffecd0, 0xf29d77, 0xf9b28c, 0xffdea8];
  for (let y = 0; y < water; y++) {
    const tone = y < 40 ? mix(paper, haze, (y / 40) ** 1.7) : mix(haze, horizon, (y - 40) / 40);
    g.rect(0, y, g.w, 1, tone);
  }
  const random = rng(316);
  const sun = c - 88;
  const radius = night ? 10 : 14;
  const y = night ? 34 : 54;
  g.light(sun, y, 44, night ? 0x8ca9ff : 0xffd273, .42);
  for (let h = -radius; h <= radius; h++) {
    for (let k = -radius; k <= radius; k++) {
      if (k * k + h * h > radius * radius + 2) continue;
      if (night && (k - 5) ** 2 + (h + 4) ** 2 <= 96) continue;
      g.dot(sun + k, y + h, night ? 0xffedbd : 0xfffbe2);
    }
  }

  // Flat, stepped cloud banks. Keep a quiet, paper-coloured margin above them.
  const cloud = (x: number, y: number, w: number) => {
    const level = Math.min(1, (y - 18) / 37);
    const body = mix(g.at(0, y), shade, level * .8);
    const lining = mix(g.at(0, y), light, level);
    g.rect(x - w, y, 2 * w, 2, body);
    for (let i = -w + 6; i < w; i += 6) {
      const r = 2 + Math.floor((1 - Math.abs(i / w)) * (3 + random(8)));
      g.oval(x + i, y, r + 4, r, lining);
      g.oval(x + i + 2, y + 2, r + 3, r, body);
    }
    for (let i = 0; i < 8; i++) {
      g.rect(x + random(2 * w + 22) - w - 11, y + random(9) - 2, 6 + random(23), 1, i % 3 ? body : lining);
    }
  };
  for (const side of [1, -1]) {
    for (let dx = 104; dx < c + 70; dx += 80 + random(45)) {
      cloud(c + side * dx, 41 + random(11), 33 + random(32));
      cloud(c + side * (dx + 28), 28 + random(10), 12 + random(24));
    }
  }
}

function pine(g: Grid, x: number, y: number, h: number, dark: number, face: number, tip: number) {
  const random = rng(1 + Math.abs(h * y + x));
  g.rect(x, y - h, 1, h, dark);
  for (let j = 3; j < h - 1; j += 2 + random(3)) {
    const spread = 1 + Math.floor(j / 4);
    const top = y - h + j;
    for (let dx = -spread; dx <= spread; dx++) {
      const depth = Math.abs(dx);
      g.rect(x + dx, top + Math.floor(depth * .6) - 2, 1, 2 + random(3), dark);
      if (dx < 0 || !random(4)) {
        g.dot(x + dx, top + Math.floor(depth * .6) - 2, dx === -spread ? tip : face);
        if (!random(2)) g.dot(x + dx, top + Math.floor(depth * .6) - 1, face);
      }
    }
  }
}

function highlands(g: Grid, night: boolean) {
  const c = g.w >> 1;
  const random = rng(762);
  const layers = night
    ? [0x70527c, 0x514674, 0x37385f, 0x252e52, 0x1d2545]
    : [0xd6abab, 0xa49ab0, 0x76859b, 0x556d80, 0x384e61];
  layers.forEach((color, i) => {
    for (let x = 0; x < g.w; x++) {
      const dx = x - c;
      const y = Math.floor(
        60 + 8 * i + 7 * Math.cos(dx / (31 + i) + i * 2) + 5 * Math.cos(dx / (13 + i * 2) - i * 4)
        + 1.8 * Math.cos(dx / 4 + i) + (i === 0 ? 6 : 3) * Math.sin(dx / 65) + random(2)
      );
      g.rect(x, y, 1, water + 1 - y, color);
      if (i < 3 && x % 3 === 0) {
        for (let k = 1; k < 4 + random(10); k++) {
          if (random(6) > k / 2) g.dot(x - k, y + k, mix(color, layers[i + 1], .25));
        }
      }
      if (i > 1 && x % 2 === 0 && y < 96) {
        const h = random(6) + 1;
        g.rect(x, y - h, 1, h + 1, color);
        if (h > 3) g.rect(x - 1, y - 2, 3, 4, color);
      }
    }
  });
  // Island across the far end of the viaduct.
  for (let dx = 90; dx < c; dx++) {
    const y = Math.round(68 + Math.max(0, 113 - dx) * .8 + 5 * Math.sin(dx / 11) + 4 * Math.sin(dx / 29));
    g.rect(c + dx, y, 1, 98 - y, layers[3]);
    g.rect(c + dx, y, 1, 1 + random(6), layers[4]);
    if (dx % 3 === 2) pine(g, c + dx, y + 1, 4 + random(10), layers[4], layers[3], layers[2]);
  }
}

function cliffs(g: Grid, night: boolean) {
  const c = g.w >> 1;
  const random = rng(126);
  const [black, blue, violet, rock, moss, leaf, rim] = night
    ? [0x10142a, 0x1c1d3c, 0x2a2b50, 0x4b4061, 0x1a2741, 0x254254, 0x466176]
    : [0x212c3d, 0x384357, 0x59607a, 0xb38678, 0x263f43, 0x486453, 0x9fa65e];
  const heights = [-98, -90, -81, -75, -69, -58, -36, -10, 12, 28, 47, 55, 65, 72, 78, 91, 98];
  const levels = [100, 92, 91, 82, 74, 73, 72, 73, 73, 72, 68, 69, 78, 81, 94, 97, 100];
  for (let j = 1; j < levels.length; j++) {
    const a = heights[j-1], b = heights[j];
    for (let x = a; x < b; x++) {
      const top = Math.round(levels[j-1] + (levels[j] - levels[j-1]) * (x - a) / (b - a)) + random(3);
      g.rect(c + x, top, 1, water - top, blue);
      const angle = x < -34 ? -1 : 1;
      const h = water - top;
      if (random(4) === 1) {
        const depth = Math.min(h, 7 + random(18));
        const u = x + angle * Math.round(depth / 3);
        g.poly(black, [c + x - 5, top + 1], [c + x, top], [c + u, top + depth]);
        g.line(c + x - 5, top + 1, c + u - 1, top + depth, violet);
      }
      if (x % 4 === 0) {
        g.line(c + x - 4, top + 2, c + x - 5, top + random(h), random(3) ? violet : rock);
      }
      g.rect(c + x, top, 1, 2 + random(4), moss);
      g.dot(c + x, top, leaf);
      if (!random(3)) g.rect(c + x, top - 1, 1 + random(3), 1, rim);
      if (x % 3 === 1) pine(g, c + x, top + 3, 5 + random(10), moss, leaf, rim);
    }
  }

  // Tiny boathouse and the long path descending from the hall.
  const cream = night ? 0xb69287 : 0xffd294;
  g.line(c - 54, 76, c - 31, 97, black);
  for (let i = 0; i < 20; i++) {
    g.rect(c - 54 + i, 76 + i, 3, 1, i % 3 === 0 ? cream : rock);
    if (i % 5 === 0) {
      g.rect(c - 54 + i, 73 + i, 1, 4, black);
      g.dot(c - 54 + i, 73 + i, lit);
    }
  }
  g.rect(c - 39, 93, 15, 8, black);
  g.rect(c - 38, 94, 12, 5, rock);
  g.rect(c - 35, 95, 3, 4, lit);
  g.rect(c - 30, 95, 2, 4, black);
  g.poly(black, [c - 41, 94], [c - 36, 88], [c - 28, 88], [c - 23, 94]);
  g.line(c - 41, 94, c - 36, 88, cream);
  g.line(c - 36, 88, c - 31, 93, violet);
  g.rect(c - 43, 99, 28, 1, black);
  g.rect(c - 23, 97, 1, 3, black);
  g.rect(c - 16, 97, 1, 3, black);
  for (let i = 0; i < 28; i++) {
    const x = random(75);
    pine(g, c + x, 100, 7 + random(14), black, moss, leaf);
  }
}

function shore(g: Grid, night: boolean) {
  const c = g.w >> 1;
  const random = rng(879);
  const [b, m, l, h, gold] = night
    ? [0x0d1024, 0x171b31, 0x213148, 0x355269, 0x8f7da0]
    : [0x192433, 0x193840, 0x295451, 0x638057, 0xd5b765];
  for (const side of [-1, 1]) {
    for (let dx = 85; dx <= c + 1; dx++) {
      const x = c + dx * side;
      const distance = dx - 85;
      const y = Math.min(120, Math.round(120 - Math.min(26, distance * .24)
        + Math.sin(x / 16) * 3 + Math.cos(x / 28) * 5) + random(2));
      g.rect(x, y, 1, 120 - y, b);
      if (dx % 3 === 0 && dx > 106) {
        const high = 17 + Math.min(43, (dx - 105) * .51);
        pine(g, x, y + 1, 7 + random(high), m, l, h);
      }
      if (dx % 4 === 0 && dx > 125) {
        pine(g, x, y + 8, 12 + random(48), b, m, l);
      }
    }
    for (let dx = 80; dx < c + 3; dx++) {
      const x = c + dx * side;
      const y = Math.round(119 - Math.min((dx - 80) * .14, 13) + 3 * Math.cos(x / 14)) + random(4);
      g.rect(x, y, 1, 120 - y, b);
      for (let j = 0; j < 6; j++) {
        g.rect(x + random(5) - 2, y + random(9) - 3, random(4), 1, [b, m, m, l, h, b][random(6)]);
      }
      if (random(21) === 1) g.dot(x, y + 1, gold);
    }
  }
}

export function landscape(width: number, night: boolean) {
  const ground = new Grid(width, height);
  const windows: Point[] = [];
  sky(ground, night);
  highlands(ground, night);
  school(ground, night, windows);
  cliffs(ground, night);
  const c = width >> 1;
  const random = rng(85);
  const [lake, ripple, glint] = night
    ? [0x262c53, 0x49587f, 0xffc276] : [0x66909e, 0xffccb0, 0xffedbb];
  for (let y = water; y < height; y++) {
    const offset = y - water;
    for (let x = 0; x < width; x++) {
      const xx = Math.max(0, Math.min(width - 1, x + random(5) - 2));
      const reflected = ground.at(xx, 98 - offset * 3 + random(2));
      const isBright = Math.abs(x - c + 85) < 11 + random(15);
      const base = mix(reflected, lake, .33 + offset * .02);
      ground.dot(x, y, isBright ? mix(base, ripple, .35) : base);
    }
    for (let i = 0; i < width / 12; i++) {
      const x = random(width);
      const color = Math.abs(c - 85 - x) < 16 ? glint : ripple;
      ground.rect(x, y, 2 + random(7), 1, mix(ground.at(x, y), color, .48));
    }
  }
  shore(ground, night);
  return { ground, windows, night };
}

export function animateLake(scene: ReturnType<typeof landscape>, g: Grid, t: number, spell = -1) {
  const { ground, night, windows } = scene;
  const c = g.w >> 1;
  g.pixels.set(ground.pixels);
  const sparkle = (x: number, y: number, r: number, col: number) => {
    g.rect(x - r, y, 1 + r * 2, 1, col);
    g.rect(x, y - r, 1, 1 + r * 2, col);
  };

  if (night) {
    const random = rng(428);
    for (let i = 0; i < g.w / 4; i++) {
      const x = random(g.w), y = random(40) + 3;
      if (Math.abs(x - c) < 45 && y > 12) continue;
      const pulse = Math.sin(i * 3.4 + t * .86);
      sparkle(x, y, i % 7 === 0 && pulse > .84 ? 1 : 0, pulse > .55 ? 0xffddab : 0x7d779c);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = c + 79 + ((t * 4 + i * 23 + 6) % 107) - 60;
    const y = 22 - Math.sin(t * .4 + i) * 4 + (i % 3) * 4;
    if (x < c + 38) continue;
    const wing = Math.round(Math.cos(t * 5 + i * 4));
    g.dot(x, y, 0x322d42);
    for (const side of [-1, 1]) {
      g.dot(x + side, y - 1, 0x322d42);
      g.dot(x + side * 2, y - 1 - wing, 0x322d42);
    }
  }

  for (const [i, [x, y]] of windows.entries()) {
    if (Math.sin(t * .8 + i * 31) > .89 && g.at(x, y) !== 0x212c3d) {
      g.dot(x, y, 0xfff3a6);
      if (night) g.light(x, y, 4, lit, .25);
    }
  }
  for (let i = 0; i < 42; i++) {
    const x = c - 122 + i * 73 % 239 + 3 * Math.sin(i + .65 * t);
    const y = water + 1 + i * 31 % 18;
    if (Math.sin(t * 2 + i * 71) < -.1) continue;
    const bright = Math.abs(x - c + 84) < 17;
    g.rect(x, y, 2 + i % 4, 1, bright ? (night ? 0xc1aeaf : 0xffefbc) : (night ? 0x506288 : 0x9bb5b5));
  }
  // A tiny lantern rocking on a boat on the lake.
  const x = c + 52 + Math.round(13 * Math.sin(t / 13));
  const y = 108 + Math.round(.6 * Math.sin(t * 2));
  g.rect(x, y, 10, 2, 0x231e32);
  g.rect(x - 1, y - 1, 12, 1, 0x643d41);
  g.rect(x + 2, y - 6, 1, 6, 0x332638);
  g.rect(x + 3, y - 5, 2, 2, lit);
  g.rect(x + 4, y + 3, 2, 1, 0xe7965c);
  if (night) g.light(x + 4, y - 4, 10, lit, .5);
  if (spell >= 0 && spell < 3.2) {
    const rand = rng(984);
    const width = Math.min(230, g.w - 12);
    for (let i = 0; i < 46; i++) {
      const dx = rand(width) - width / 2 - pinnacle, dy = 26 + rand(68);
      const u = (spell - i * .014) / 2.55;
      if (u < 0 || u > 1) continue;
      // Fan out from the spire, then fall and dim above the lake.
      const x = c + pinnacle + dx * (1 - (1 - u) ** 2);
      const y = 6 + u * (.5 + u * .5) * dy - Math.sin(u * Math.PI) * (i % 8);
      const glow = Math.min(1, (1 - u) * 4);
      const r = glow < .4 ? 0 : i % 3 ? 1 : 2;
      const base = g.at(x, y);
      g.light(x, y, 6, 0xffc35a, .65 * glow);
      sparkle(x, y, r, mix(base, i % 2 ? 0xffa42e : 0xfff4ae, glow));
      g.dot(x, y, mix(base, 0xffffec, glow));
    }
  }
}
