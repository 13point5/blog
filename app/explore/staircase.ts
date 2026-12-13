import type { Point } from "./map.ts";
import { Grid, type Point as Pixel } from "../pixel/grid.ts";
import { ink, gold, sun } from "./art/stone.ts";

const count = 16;
export const landing = { x: 768, y: 683 };

// Rotate the flight about the bottom landing in the floor plane. Foreshorten
// its width and the visible tread depth as it swings sideways.
export function step(turn: number, index: number, side = 0): Point {
  const angle = turn * 0.99;
  const along = index / count;
  const width = side * (1 - along * 0.2);
  return {
    x: landing.x + 379 * Math.sin(angle) * along + Math.cos(angle) * width,
    y: landing.y - (142 + 189 * Math.cos(angle)) * along + 0.48 * Math.sin(angle) * width,
  };
}

// Keep the near banister in front of a climbing character. The far banister
// and the backs of the treads disappear behind the steps as the flight turns.
export function stairs(g: Grid, turn: number, climber?: () => void) {
  const far = turn > 0 ? -1 : 1;
  function point(i: number, offset: number, height = 0): Pixel {
    const p = step(turn, i, offset * 4);
    return [Math.round(p.x / 4), Math.round(p.y / 4) - height];
  }
  const line = (start: Pixel, end: Pixel, c: number) => g.line(...start, ...end, c);

  function rail(side: number) {
    const span = (height: number, color: number) =>
      line(point(0, side, height), point(count, side, height), color);
    span(-2,ink); span(-1,0x4c2836); span(0,0xab6041); span(1,gold);
    for (let i=count; i>=0; i-=2) {
      const [x,y] = point(i,side);
      const big = i===0 || i===count;
      const w = big ? 3 : 1;
      g.rect(x-w, y-12, w*2+1, 13, ink);
      g.rect(x-w+1,y-11,w,11,0x935354);
      g.rect(x-w+1,y-11,1,10,0xf0ad67);
      if (big) {
        g.rect(x+1,y-11,1,11,0x5f3f59);
        g.rect(x-3,y-1,7,1,0xca7e49);
      }
      for (const d of [3,9]) {
        g.rect(x-w,y-d,w*2+1,2,ink);
        g.rect(x-w,y-d,w*2,1,gold);
      }
    }
    span(11,ink); span(12,0x894532); span(13,0xffc164); span(14,ink);
    for (const i of [0,count]) {
      const [x,y] = point(i,side,16);
      g.rect(x-4,y-4,9,9,ink);
      g.rect(x-3,y-5,7,2,ink);
      g.rect(x-1,y-7,3,2,ink);
      g.rect(x-3,y-4,7,1,gold);
      g.rect(x-2,y-2,5,5,0xff9725);
      g.light(x, y, 14,0xff902a,.65);
      g.rect(x-1,y-2,3,5,0xfffcb0);
      g.dot(x,y-6,0xffca60);
      g.rect(x-4,y+3,8,1,0x8c432b);
    }
  }

  // Shadow, frame, and metal rivets below the carpet.
  g.oval(192,171,34,14,0x211831);
  g.oval(192,170,32,13,0x9d5863);
  g.oval(192,169,31,12,0x5a364d);
  g.oval(192,169,28,10,0x351e34);
  g.oval(192,169,26,9,0x832947);
  for (let i=0; i<18; i++) {
    const t = i*Math.PI/9;
    g.rect(191+29*Math.cos(t),169+11*Math.sin(t),2,1,gold);
  }
  for (const side of [-26,26]) {
    g.poly(ink,point(0,side,1),point(0,side,-3),point(count,side,-9),point(count,side,1));
    for (let j=2;j<=5;j++) line(point(0,side,-1), point(count,side,-j-2), j===4 ? 0x965059 : 0x512c43);
    for (let i=6; i<count; i+=2) g.rect(...point(i,side,-4),2,1,gold);
  }
  rail(25*far);
  for (let i=count-1;i>=0;i--) {
    const strip = (w: number, side: number, top: number) => {
      g.poly(side,point(i,-w),point(i,w),point(i,w,2),point(i,-w,2));
      g.poly(top,point(i,-w,2),point(i,w,2),point(i+1,w),point(i+1,-w));
    };
    strip(26,0x513c55,i%2 ? 0xad8186 : 0x956f80);
    strip(19,0x844033,gold);
    strip(17,0x471432,i%2 ? 0xa63049 : 0x9a304a);
    line(point(i,-17,2),point(i,17,2),0xc5444d);
    for (const s of [-1,1]) {
      line(point(i,s*20,2),point(i,s*24,2),0xf8c783);
      line(point(i,s*12,2),point(i,s*14,2),0xe88848);
    }
    if (i===3 || i===8 || i===13) {
      const [x,y] = point(i,0,2);
      g.rect(x-2,y,5,1,gold);
      g.rect(x,y-2,1,5,gold);
      g.dot(x,y,sun);
    }
  }
  climber?.();
  rail(-25*far);
}
