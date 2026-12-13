import { Grid, mix, rng } from "../../pixel/grid.ts";
import { arch, gold, ink, rug, sun } from "./stone.ts";

export function candle(g: Grid, x: number, y: number, height = 6) {
  g.rect(x-2,y-1,5,2,ink);
  g.rect(x-1,y-1,3,1,gold);
  g.rect(x-1,y-height-1,3,height,0xaf6339);
  g.rect(x-1,y-height-1,2,height-1,0xffdd91);
  g.dot(x,y-height-2,ink);
  g.light(x,y-height-4,18,0xff9138,.74);
  g.rect(x-1,y-height-5,3,3,0xff9b31);
  g.rect(x,y-height-6,1,4,0xfffbc5);
}

export function flame(g: Grid, x: number, y: number, frame: number, scale = 1) {
  const dx = Math.round(Math.sin(frame*3+x+y));
  g.rect(x-2*scale,y-4*scale,5*scale,4*scale,0xce3e36);
  g.rect(x+dx*scale-scale,y-(6+dx)*scale,3*scale,(5+dx)*scale,0xff7742);
  g.rect(x,y-4*scale,2*scale,3*scale,0xffbd41);
  g.rect(x-dx,y-3*scale,scale,3*scale,0xfffeac);
  g.dot(x+dx*scale,y-8*scale,0xfda546);
  if (dx===1) g.dot(x+3*scale,y-10*scale,0xffec79);
}

export function sconce(g: Grid,x: number,y: number) {
  g.rect(x-3,y+2,7,7,ink);
  g.rect(x-2,y+3,5,5,0x6f4052);
  g.rect(x-1,y+1,3,6,ink);
  g.rect(x-4,y,9,3,ink);
  g.rect(x-3,y,7,2,0x9a4d39);
  g.rect(x-2,y,4,1,gold);
  g.rect(x-1,y+4,1,2,0xea7948);
  g.light(x, y-3, 30, 0xff7139, .45);
}

export function stack(g: Grid,x: number,y: number,count: number) {
  const c = [0x8a3447,0x4f4262,0x42645b];
  for (let i=0;i<count;i++) {
    const dx = x + i*5 % 3, top=y-4-i*4;
    g.rect(dx-1,top,14,5,ink);
    g.rect(dx,top,12,4,c[i%3]);
    g.rect(dx,top,12,1,mix(c[i%3],gold,.45));
    g.rect(dx+3,top+1,8,2,0xffc689);
    g.rect(dx+3,top+2,6,1,0xba7757);
  }
}

export function plant(g: Grid,x: number,y: number,flowers = false) {
  const r=rng(x*811+y);
  g.oval(x,y-1,10,3,0x21182f);
  g.oval(x,y-7,7,8,ink);
  g.oval(x,y-7,6,7,0x884451);
  g.oval(x-1,y-7,4,6,0xc4644c);
  g.rect(x-7,y-13,15,5,ink);
  g.rect(x-6,y-12,13,3,0xab5145);
  g.rect(x-6,y-12,10,1,0xff9363);
  g.rect(x-4,y-5,9,1,gold);
  g.dot(x-3,y-6,sun);
  for(let i=0;i<15;i++) {
    const left = i%2 === 1;
    const dx=x+(left ? 1 : -1)*(r(14)+1), dy=y-14-r(18);
    g.line(x,y-13,dx,dy,0x1b3941);
    g.oval(dx,dy+2,3,4,ink);
    g.oval(dx,dy+1,3,3,0x25514e);
    g.oval(dx+1,dy,2,2,0x3a765a);
    g.rect(dx,dy-2,2,1,0x7eb85f);
    g.dot(dx-1,dy-1,0x98b559);
    if (flowers && i%3===0) {
      g.oval(dx,dy-2,3,2,0x9c315b);
      g.oval(dx,dy-3,2,2,0xf26686);
      g.dot(dx-1,dy-4,0xffbf98);
    }
  }
}

export function desk(g: Grid,x: number,y: number,w: number) {
  for(const dx of [x+2,x+w-10]) {
    g.rect(dx,y+17,8,18,ink);
    g.rect(dx+1,y+20,5,12,0x603042);
    g.rect(dx+1,y+23,1,9,0xa45d4d);
    g.rect(dx+1,y+30,5,1,gold);
  }
  g.rect(x+1,y+14,w-2,11,ink);
  for(let dx=x+3; dx<x+w-11; dx+=13) {
    g.rect(dx,y+19,12,5,0x653044);
    g.rect(dx+1,y+20,10,3,0x87404a);
    g.rect(dx+5,y+21,3,2,0x472338);
    g.rect(dx+5,y+21,3,1,gold);
  }
  g.rect(x-1,y-1,w+2,20,ink);
  g.rect(x,y,w,17,0x52243a);
  for(let i=0; i<4; i++) {
    g.rect(x,y+4*i,w,3,i%2 ? 0x985043 : 0x894043);
    g.rect(x+2+(i%2)*24,y+4*i,12,1,0xa8594b);
  }
  g.rect(x,y+15,w,1,0xcb7153);
  g.rect(x+1,y+16,w-2,1,0x874039);
}

export function writingDesk(g: Grid,x: number,y: number) {
  g.oval(x+29,y+31,36,7,0x2b1e34);
  desk(g,x,y,62);
  stack(g,x+3,y+11,3);
  candle(g,x+19,y+11,10);
  candle(g,x+55,y+4);
  // Open book.
  g.rect(x+25,y+1,22,13,ink);
  for(const dx of [x+26,x+36]) {
    g.rect(dx,y,10,12,0xb97958);
    g.rect(dx,y,9,11,0xf6be7c);
    g.rect(dx+1,y-1,7,11,0xffdf92);
    for (let i=0;i<3;i++) g.rect(dx+2,y+2+i*2,3+(i%2)*2,1,0xba7350);
  }
  // Quill in a bottle.
  x += 51;
  g.rect(x-4,y+6,8,7,ink);
  g.rect(x-3,y+7,6,5,0x273059);
  g.rect(x-2,y+7,2,2,0xa7bbf7);
  g.rect(x-2,y+4,4,2,0x532940);
  g.rect(x-2,y+4,4,1,gold);
  for(let i=0;i<=17;i++) {
    const j=x+Math.round(i*.55);
    if(i>4&&i<17) {
      g.rect(j-2,y+5-i,4,1,0x937793);
      g.rect(j-2,y+5-i,2,1,i%4 ? 0xffecd6 : 0xffc68c);
    }
    g.dot(j,y+5-i,0xffecd6);
  }
  chair(g,x-20,y+26);
}

function chair(g: Grid,x: number,y: number) {
  for (const dx of [x-6,x+4]) {
    g.rect(dx,y+1,3,12,ink);
    g.rect(dx,y+1,1,11,0xac6049);
  }
  g.rect(x-9,y-2,19,8,ink);
  g.rect(x-8,y-1,17,6,0xb4624f);
  arch(g,x,y-11,7,y+7,ink);
  arch(g,x,y-10,6,y+5,0xd37c46);
  arch(g,x,y-8,5,y+5,0x692143);
  arch(g,x,y-7,4,y+4,0x9a2945);
  g.rect(x-1,y-3,3,3,0xc24146);
  g.dot(x,y-2,gold);
}

export function firePlace(g: Grid, x: number, y: number) {
  rug(g,x-35,y+40,62,24);
  g.rect(x-23,y-44,47,90,ink);
  for (let i=-5;i<5;i++) {
    g.rect(x-22,y+9*i+1,45,8,0x4a3346);
    for (const dx of [x-21, x-6,x+9]) {
      g.rect(dx,y+9*i+1,14,7,0x73505a);
      g.rect(dx,y+9*i+1,14,1,0x96636b);
    }
  }
  for (const dy of [y-4,y+38]) {
    g.rect(x-26,dy,53,7,ink);
    g.rect(x-25,dy+1,51,5,0x80515c);
    g.rect(x-25,dy+1,51,1,0xd68765);
  }
  arch(g,x,y+3,16,y+37,0xc37c68);
  arch(g,x,y+5,14,y+37,ink);
  arch(g,x,y+8,12,y+37,0x320f21);
  g.light(x,y+28,59,0xf85a35,.86);
  g.light(x,y+31,27,0xff942f,.75);
  for(const dx of [x-9,x-1,x+4]) {
    g.rect(dx,y+31,9,5,ink);
    g.rect(dx+1,y+32,7,2,0xbc4739);
  }
  for(const dx of [x-16,x-12,x+18]) candle(g,dx,y-4,dx===x-16?9:5);
  chair(g,x-24,y+58);
  stack(g,x+7,y+58,3);
  plant(g,x+10,y+88);
  stack(g,x-10,y+84,2);
}
