import { Grid, mix, rng } from "../../pixel/grid.ts";
import type { Room } from "../map.ts";

export const ink = 0x161227;
export const gold = 0xe59952;
export const sun = 0xffd084;

// Stone changes hue as the light falls away. Where two corners meet, leave
// a notch in the bevel instead of drawing continuous grid lines.
const stone = {
  library: [0x30243e, 0x4b3a58, 0x68526a, 0x997780],
  cellar: [0x201d34, 0x3f3550, 0x5c4961, 0x8b6575],
  archive: [0x262440, 0x423a62, 0x675985, 0x9388aa],
};

export function roomShell(g: Grid, room: Room) {
  const [dark,base,face,light] = stone[room];
  const r = rng(589);
  g.rect(0, 0, g.w, g.h, ink);
  for (let y = -2; y < 112; y += 10) {
    for (let x = y % 20 - 21; x < g.w; x += 21) {
      const c = mix(dark, base, .12 + r(7) / 10);
      g.rect(x, y, 20, 9, c);
      g.rect(x + 1, y, 18, 1, mix(c, face, .35));
      if (r(3) === 0) g.rect(x+2, y+2, r(6)+2, 1, mix(c, face, .28));
      g.dot(x + 19, y + 8, ink);
    }
  }
  g.rect(0, 111, g.w, 8, ink);
  g.rect(0, 112, g.w, 3, base);
  g.rect(0, 112, g.w, 1, light);
  g.rect(0, 116, g.w, 2, dark);

  const ground = mix(base, face, room === "cellar" ? .49 : .34);
  g.rect(0, 119, g.w, 140, ground);
  for (let y = 120; y < 258; y += 12) {
    for (let x = (y % 24) - 24; x < g.w; x += 24) {
      const c = mix(ground, r(2) ? face : dark, r(11) / 70);
      g.rect(x, y, 24, 12, c);
      // The paving is worn almost smooth along the most travelled path.
      if (r(3) || Math.abs(x - 190) > 112) {
        g.rect(x+1, y, 5+r(19), 1, mix(c, dark, .26));
        g.rect(x, y, 1, 2+r(10), mix(c, dark, .4));
        g.rect(x+2, y+1, 3+r(9), 1, mix(c, light, .15));
        g.dot(x+1, y+1, dark);
      }
      if (r(5) === 0) {
        g.rect(x+14, y+7, 3, 2, mix(c, dark, .21));
        g.dot(x+11, y+8, mix(c, dark, .35));
        g.rect(x+15, y+9, 2, 1, mix(c, light, .22));
      }
    }
  }
  for (let i=0; i<14; i++) {
    let x = 20 + r(338), y = 124 + r(118);
    for (let t = 0; t < 7; t++) {
      g.dot(x+1, y, mix(g.at(x,y), light, .28));
      g.dot(x, y, mix(g.at(x,y), dark, .67));
      x += r(3) - 1;
      y++;
    }
  }
  for (let y=119; y < 256; y++) {
    for (let x=0; x<g.w; x++) {
      const side = Math.max(0, (Math.abs(192-x)-108) / 88);
      const shadow = Math.max(0, (131-y)/17, (y-224)/60);
      if (side || shadow) g.dot(x, y, mix(g.at(x, y), ink, Math.max(shadow, side * .88)));
    }
  }
}

// Draw a pointed arch by narrowing the two circular shoulders, row by row.
// The interior can be filled with a different colour at every height.
export function arch(g: Grid, x: number, top: number, half: number, bottom: number,
  color: number | ((row: number) => number)) {
  const h = Math.round(half * 1.25);
  for (let y = top; y <= bottom; y++) {
    const t = Math.max(0, 1 - (y - top) / h);
    const w = Math.round(half * (Math.sqrt(2.25 - t*t*2) - .5));
    g.rect(x - w, y, 2*w+1, 1, typeof color === "number" ? color : color(y));
  }
}

export function column(g: Grid, x: number, top: number, y: number, w = 10) {
  const l = x - (w>>1);
  g.rect(l, top, w, y-top, ink);
  for (let j = y-10; j >= top-10; j -= 10) {
    const upper = Math.max(j, top);
    const h = j+9-upper;
    g.rect(l+1, upper, w-2, h, 0x37304b);
    g.rect(l+2, upper, w-5, h, 0x66536b);
    g.rect(l+1, upper, 1, h, 0x9a7a81);
    g.rect(l+2, upper, w-4, 1, 0x826778);
  }
  for (const base of [top+2, y-6]) {
    g.rect(l-2, base-1, w+4, 7, ink);
    g.rect(l-1, base, w+2, 5, 0x40344d);
    g.rect(l-1, base, w-1, 3, 0x756078);
    g.rect(l-1, base, w+1, 1, 0xba8c83);
    g.rect(l+1, base+4, w-4, 1, 0x8e6967);
  }
}

export function rug(g: Grid, x: number, y: number, w: number, h: number, purple = false) {
  const c = purple ? 0x443474 : 0x872943;
  const shade = purple ? 0x2a214f : 0x591d3b;
  const edge = purple ? 0x9381b8 : 0xd97e4f;
  g.rect(x-1, y-1, w+2, h+3, 0x26162e);
  g.rect(x, y, w, h, shade);
  g.rect(x+2, y, w-4, h-2, c);
  for (const side of [x+3, x+w-7]) {
    g.rect(side, y+1, 4, h-3, shade);
    g.rect(side+1, y+1, 1, h-3, edge);
    for (let i=y+4; i<y+h-3; i+=8) {
      g.rect(side, i, 4, 1, edge);
      g.rect(side+2, i-1, 1, 3, edge);
      g.dot(side+1, i, sun);
    }
  }
  for (let i=x+1; i<x+w-1; i+=2) {
    g.rect(i, y+h, 1, 2+i%3, edge);
    g.dot(i, y+h-2, gold);
  }
  g.rect(x+3, y+2, w-6, 1, edge);
  g.rect(x+3, y+h-3, w-6, 1, edge);
  const random = rng(2786);
  for (let i = 0; i < w*h/64; i++) {
    const dx = x+8+random(w-18), dy = y+4+random(h-9);
    g.rect(dx, dy, random(3)+1, 1, mix(c, random(3) ? shade : edge, .34));
  }
}

export function star(g: Grid, x: number, y: number, r: number, color: number) {
  g.rect(x-r, y, 2*r+1, 1, color);
  g.rect(x, y-r, 1, 2*r+1, color);
  if (r >= 3) g.rect(x-1, y-1, 3, 3, color);
  g.dot(x, y, 0xfffce2);
}

export function banner(g: Grid, x: number, top: number, h: number, purple = false) {
  const body = purple ? 0x66428b : 0x8f2c4a;
  const fold = purple ? 0x3c245b : 0x561d3c;
  g.rect(x-12, top-2, 25, 3, ink);
  g.rect(x-11, top-1, 23, 1, gold);
  g.rect(x-13, top-2, 2, 2, sun);
  g.rect(x+12, top-2, 2, 2, sun);
  for (let i=-9; i<=9; i++) {
    const a = Math.abs(i), length = h + Math.floor(a * .79);
    g.rect(x+i, top, 1, length+2, ink);
    if (a < 9) {
      g.rect(x+i, top, 1, length, a === 7 ? gold : (a<4 ? body : fold));
      g.dot(x+i, top+length-1, gold);
      g.dot(x+i, top, 0xd85c58);
    }
  }
  const y = top + h - 12;
  g.line(x-5,y,x,y+7,gold); g.line(x,y+7,x+5,y,gold);
  g.line(x-5,y,x,y-7,gold); g.line(x,y-7,x+5,y,gold);
  star(g,x,y,3,sun);
}

export function vignette(g: Grid) {
  for (let y=0; y < g.h; y++) {
    for (let x=0; x < g.w; x++) {
      const v = Math.max(0, (29-y)/54, (y-226)/72, (Math.abs(192-x)-160)/64);
      if (v > 0) g.dot(x,y,mix(g.at(x,y), 0x0c0c20, v));
    }
  }
}
