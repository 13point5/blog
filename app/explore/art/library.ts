import { Grid, mix, rng } from "../../pixel/grid.ts";
import { arch, banner, column, ink, gold, sun, star } from "./stone.ts";
import { candle, firePlace, plant, stack, writingDesk } from "./objects.ts";

// A limited set of book cloths. A band of reflected light on the left and a
// dark bottom edge make the books legible even in a two-pixel-wide spine.
const bindings = [0x914453, 0x406479, 0xad6142, 0x336066, 0x604069, 0x874055, 0x756c68, 0x644052];

export function shelf(g: Grid, x: number, y: number, w: number, levels: number, dark = false) {
  const random = rng(701 + 7*x + 13*y);
  const h = levels * 13 + 10;
  const color = (c: number) => dark ? mix(c, ink, .32) : c;
  g.rect(x-1, y-2, w+2, h+3, 0x120d20);
  g.rect(x+1, y+3, w-2, h-6, 0x29152a);
  for (let i=0; i<levels; i++) {
    const bottom = y+15+i*13;
    g.rect(x+2, bottom-10, w-4, 8, 0x1b1023);
    g.rect(x+2, bottom, w-4, 3, color(0x542c38));
    g.rect(x+3, bottom, w-7, 1, color(0xa95e45));
    g.rect(x+3, bottom+2, w-7, 1, 0x351a2c);
    let a=x+4;
    while (a < x+w-5) {
      const c = color(bindings[random(bindings.length)]);
      const light = mix(c, 0xffc87a, .3);
      const bw = random(3) === 0 ? 3 : 2;
      const bh = 6 + random(4);
      if (!random(11) && x+w-a > 14) {
        const height = 1 + random(3);
        for (let j=0; j<height; j++) {
          const b = bottom-3-j*3, left = a + random(3);
          g.rect(left, b, 7, 2, c);
          g.rect(left+2, b, 5, 1, light);
        }
        a += 9;
      } else {
        const lean = !random(10) && a>x+6 ? 2 : 0;
        for (let j=1; j<=bh; j++) {
          const shift = Math.floor(j*lean/bh);
          g.rect(a-shift, bottom-j, bw, 1, j===1 ? mix(c, ink, .45) : c);
          g.dot(a-shift, bottom-j, j===bh ? light : mix(light, c, .45));
        }
        if (random(3)) {
          g.rect(a, bottom-bh+2, bw-1, 1, color(0xe8a95f));
          if (random(2)) g.dot(a, bottom-2, light);
        }
        a += bw + 1;
      }
      if (!random(5)) a += random(3);
    }
  }
  for (const left of [x, x+w-3]) {
    g.rect(left, y+2, 3, h-4, color(0x542d3b));
    g.rect(left, y+2, 1, h-4, color(0x8d5048));
    for (const j of [y+3, y+h-6]) {
      g.rect(left, j, 3, 3, color(0x935041));
      g.dot(left+1,j+1, color(gold));
    }
  }
  for (const j of [y, y+h-4]) {
    g.rect(x-2, j-1, w+4, 5, ink);
    g.rect(x-1, j, w+2, 3, color(0x673544));
    g.rect(x-1, j, w+2, 1, color(0xba7357));
    g.rect(x, j+2, w, 1, color(0x442439));
  }
}

function ladder(g: Grid, x: number, y: number, h: number) {
  for (let j=1; j<h-1; j+=9) {
    const xx = x - Math.round(j/h*10);
    g.rect(xx, y+j, 13, 4, ink);
    g.rect(xx, y+j, 13, 2, 0x834536);
    g.rect(xx, y+j, 13, 1, 0xcb7952);
  }
  for (const dx of [x, x+12]) {
    for (let i=-2; i<=2; i++) {
      const c = [ink, 0xd48855, 0x834337, 0x512840, ink][i+2];
      g.line(dx+i, y, dx-10+i, y+h, c);
    }
    g.rect(dx-1,y,3,3,gold);
    g.rect(dx-11,y+h-4,3,2,gold);
  }
}

export function ivy(g: Grid, x: number, y: number, drop: number) {
  const r = rng(x*27 + y);
  for(let i=0; i<drop; i++) {
    x += r(3)-1;
    y++;
    g.dot(x,y,0x20414a);
    if (r(3)) continue;
    const s = r(2) ? 1 : -1;
    g.rect(x+s-1,y+1,3,3,ink);
    g.rect(x+s*2-1,y,3,2,0x2c5a54);
    g.dot(x+s,y,0x5a9762);
    g.dot(x+s*2,y+1,0x86ae65);
    g.dot(x+s*2,y+3,0x326258);
  }
}

// High blue glass, a distant ridge, and a real opening in the stone.
// The tracery is drawn last so it cuts into the moonlight.
export function windowLight(g: Grid, x: number, bottom: number, wide = false) {
  const w = wide ? 41 : 26;
  const y = bottom - (wide ? 109 : 91);
  arch(g, x, y-7, w+7, bottom+5, ink);
  arch(g, x, y-5, w+5, bottom+3, 0x796080);
  arch(g, x, y-4, w+4, bottom+3, 0x493a60);
  arch(g, x, y-2, w+2, bottom+2, ink);
  arch(g, x, y, w, bottom, row => mix(0x1b214a, wide ? 0xb768a2 : 0x4581b3, (row-y)/(bottom-y)));
  const r = rng(407);
  for (let i=0; i<68; i++) {
    const dx = r(2*w-4)+2-w, dy = bottom-r(67);
    if (dy<y+Math.abs(dx)*1.15) continue;
    g.dot(x+dx,dy,i%2 ? 0x81b1f3 : 0xffebc5);
  }
  const cy = bottom - 45;
  g.light(x,cy,29,0x6fa7f6,.9);
  g.oval(x,cy,10,10,0xaadbf9);
  g.oval(x,cy,9,9,0xfff4cf);
  g.oval(x+3,cy-3,4,4,0xebe2ce);
  g.oval(x-3,cy+4,3,2,0xe3e8de);
  for (let i=-w; i<=w; i++) {
    const height = 16 + 4*Math.sin(i*.2) + 3*Math.sin(i*.55);
    g.rect(x+i,bottom-height,1,height+1,wide ? 0x664783 : 0x39578b);
    const h = 10+3*Math.sin(i*.4)+r(4);
    g.rect(x+i,bottom-h,1,h+1,0x293668);
    if (r(4)===0) g.dot(x+i,bottom-h+6,sun);
  }
  for (const dx of [-15, 15]) {
    const h = dx<0 ? 27 : 21;
    g.rect(x+dx-3,bottom-h,7,h,0x293668);
    g.poly(0x21284e,[x+dx-4,bottom-h],[x+dx,bottom-h-10],[x+dx+4,bottom-h]);
    g.rect(x+dx-2,bottom-h+3,1,3,sun);
    g.rect(x+dx+1,bottom-h+3,1,3,0xd48372);
  }
  for (const sign of [-1,1]) {
    for (const dx of wide ? [14, 30] : [13]) {
      const xx = x+sign*dx;
      const start = y+dx+4;
      g.rect(xx-1,start,3,bottom-start,0x202341);
      g.rect(xx-sign,start,1,bottom-start,0x575987);
      g.line(xx,start,x,y+dx*2+2,0x232947);
      g.line(xx,start+2,x,y+dx*2+4,0x4a507d);
    }
  }
  g.rect(x-w,bottom-22,w*2,2,0x212448);
  g.rect(x-w-6,bottom,w*2+13,6,ink);
  g.rect(x-w-5,bottom,w*2+11,2,0x8379a9);
  g.rect(x-w-1,bottom+2,w*2+4,3,0x494268);
  star(g,x-6,cy-15,2,0xb7e1ff);
  g.light(x,bottom-1,55,0x6598ef,.28);
}

function passage(g: Grid, x: number, cellar: boolean) {
  const top = 51, bottom = 111;
  arch(g,x,top-5,21,bottom+5,ink);
  arch(g,x,top-3,19,bottom+4,0x977382);
  arch(g,x,top-2,18,bottom+4,0x58425d);
  arch(g,x,top+2,15,bottom+4,ink);
  arch(g,x,top+5,13,bottom,0x3e2d4c);
  const color = cellar ? 0x329795 : 0x835acc;
  arch(g,x,top+7,11,bottom, row => mix(0x0e1027, color, ((row-58)/65)**2));
  for (let i=0;i<5;i++) {
    g.rect(x-10-i,bottom-12+3*i,21+i*2,2,0x201c36);
    g.rect(x-10-i,bottom-12+3*i,21+i*2,1,mix(color,ink,.3));
  }
  for(const s of [-1,1]) {
    column(g,x+s*18,76,118,7);
    for(const step of [6,14,22]) {
      const xx=x+s*step*.75;
      g.line(xx,top+step-5,xx-3*s,top+step,0x30243c);
    }
  }
  g.rect(x-2, top-3,5,7,0x342337);
  star(g,x,top,2,0xe4a45a);
  g.light(x,101,23,color,.4);
}

export function library(g: Grid) {
  const w = 384;
  for (const x of [9, 47, 301, 339]) {
    shelf(g, x, -2, 36, 8);
    shelf(g, x, -27, 36, 5, true);
  }
  for (const x of [88, 246]) shelf(g, x, -22, 50, 5, true);
  for (const x of [139,224]) shelf(g, x, 4, 21, 8);
  windowLight(g, 192, 106);
  for (const x of [6,84,160,224,300,378]) column(g,x,-3,120);
  for (const x of [0,235]) {
    g.rect(x,40,149,7,ink);
    g.rect(x,41,149,4,0x734453);
    g.rect(x,41,149,1,0xd48654);
    for(let i=0; i<149; i+=8) {
      g.rect(x+i,33,3,7,ink);
      g.rect(x+i,33,1,7,0xb96f52);
      g.rect(x+i-1,35,4,1,0x76404a);
    }
    g.rect(x,29,149,4,ink);
    g.rect(x,30,149,1,0xc88155);
  }
  passage(g,113,true);
  passage(g,271,false);
  for(const x of [148,236]) banner(g,x,28,45);
  for(const x of [31, 48, 90, 278, 312, 326, 364]) ivy(g,x,29,12+x%27);
  ladder(g,57,41,88);
  for (const x of [1, 82, 142, 242, 302, 382]) {
    g.light(x,82,46,0xf97b46,.24);
  }
  // A pool of moonlight crosses the aisle behind the revolving stair.
  g.light(194,137,90,0x7698ec,.31);
  for (const i of [-1,0,1]) {
    for (let y=120; y<178; y++) {
      const x = Math.round(191-(y-120)*.32+i*(14+(y-120)*.085));
      for(let j=-5; j<=5; j++) g.dot(x+j,y,mix(g.at(x+j,y),0xa9c2ff,(178-y)*.0028));
    }
  }
  plant(g, 309, 129);
  writingDesk(g, 18, 116);
  firePlace(g, 354, 92);
  for (const x of [-7,w-45]) {
    shelf(g,x,210,52,4,true);
    stack(g, x+9,209,4);
    stack(g, x+25,209,2);
    candle(g,x+39,208);
    ivy(g,x+25,210,26);
  }
}
