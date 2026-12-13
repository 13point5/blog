import { Grid, mix, rng } from "../../pixel/grid.ts";
import { arch, banner, column, ink, gold, rug, sun } from "./stone.ts";
import { candle, desk, flame, plant, stack } from "./objects.ts";
import { ivy } from "./library.ts";

const glass = [0x45c3bb, 0xe7698a, 0xea9845, 0x9571de, 0x86b458, 0x539beb];

function bottle(g: Grid, x: number, y: number, c: number, size: number) {
  const b = y-size-1;
  g.oval(x,b,size+1,size+1,ink);
  g.oval(x,b,size,size,mix(c,0x221d3b,.7));
  g.rect(x-2,b-size-3,5,4,ink);
  g.rect(x-1,b-size-2,3,3,0x806486);
  g.rect(x-1,b-size-3,3,2,0xc7804b);
  g.rect(x-size+1,b,2*size-1,size,c);
  g.rect(x-size+1,b,2*size-1,1,mix(c,0xffe6b1,.45));
  g.rect(x-size+1,b-1,1,2,0xffeab8);
  g.dot(x+1,b+size,mix(c,ink,.3));
}

function apothecary(g: Grid,x: number,y: number) {
  const r=rng(x);
  g.rect(x-2,y-4,80,72,ink);
  g.rect(x,y,76,65,0x48283b);
  for(let i=0; i<3; i++) {
    const a=y+i*17;
    g.rect(x+2,a,72,15,0x291831);
    for(let j=0;j<6;j++) {
      const dx=x+8+j*12;
      const c=glass[r(6)];
      if(!r(9)) stack(g,dx-5,a+14,2);
      else bottle(g,dx,a+14,c,2+r(3));
    }
    g.rect(x,a+15,76,1,0xa8624d);
  }
  for(let i=0;i<5;i++) {
    const a=x+2+i*15;
    g.rect(a,y+52,13,12,ink);
    g.rect(a+1,y+53,11,10,0x613247);
    g.rect(a+1,y+53,11,1,0xa35c46);
    g.rect(a+4,y+57,5,3,ink);
    g.rect(a+5,y+57,3,1,gold);
  }
  g.rect(x-2,y-4,80,2,0xc5774f);
  g.rect(x,y-2,76,1,0x824448);
}

function grate(g: Grid,x: number,y: number) {
  g.rect(x-1,y-1,37,25,ink);
  g.rect(x,y,35,23,0x302a47);
  g.rect(x,y,35,1,0x685170);
  g.rect(x+2,y+2,31,18,0x615171);
  for(let i=0;i<6;i++) for(let j=0;j<4;j++) {
    const a=x+3+i*5, b=y+3+j*4;
    g.rect(a,b,4,4,0x352e48);
    g.rect(a,b,3,3,0x151126);
  }
  for(const dx of [x+1,x+32]) for(const dy of [y+1,y+20]) g.dot(dx,dy,0x937788);
}

function crystal(g: Grid, x: number, y: number, h: number, tilt: number) {
  const tip = x+tilt;
  g.poly(ink,[x-6,y],[tip-6,y-h+8],[tip,y-h-1],[tip+6,y-h+7],[x+6,y]);
  g.poly(0x4244ac,[x-4,y-1],[tip-4,y-h+8],[tip,y-h+2],[tip+4,y-h+8],[x+4,y-1]);
  g.poly(0x739dfa,[x-2,y-4],[tip-4,y-h+8],[tip,y-h+3],[tip+1,y-h+12]);
  g.line(tip,y-h+3,tip+3,y-h+9,0xa2f6ff);
  g.line(tip-3,y-h+8,x-4,y-2,0xa5d8ff);
  g.dot(tip-1,y-h+6,0xfbffff);
}

function chain(g: Grid,x: number,length: number) {
  for(let y=-3;y<length;y+=7) {
    g.rect(x-2,y,5,6,ink);
    g.rect(x-1,y+1,3,4,0x785674);
    g.rect(x,y+2,1,2,0x241f38);
    g.rect(x-1,y+5,2,3,0x2b1d36);
    g.dot(x-1,y+1,0xbe9395);
  }
}

export function cellar(g: Grid) {
  for(const x of [8,84,140,244,300,376]) column(g,x,0,119,11);
  for (const x of [112,272]) {
    banner(g,x,38,34);
    g.rect(x-18,116,37,7,0x271c37);
  }
  arch(g,192,11,40,119,ink);
  arch(g,192,14,38,118,0x7d566b);
  arch(g,192,15,37,117,0x443148);
  arch(g,192,20,33,115,ink);
  arch(g,192,26,30,114,y=>mix(0x11162a,0x296466,Math.max(0,y-42)/76));
  for(let i=-3;i<=3;i++) {
    const x=192+i*8, y=29+Math.abs(i)*7;
    g.rect(x-2,y,4,97-y,ink);
    g.rect(x-2,y,1,90-y,0x483a54);
  }
  g.rect(162,68,61,4,ink);
  g.rect(162,68,61,1,0x695571);
  for(const [x,h] of [[29,33],[146,46],[152,30],[213,57],[229,32],[328,32]]) chain(g,x,h);
  for(const [x,h] of [[60,41],[188,34],[169,58],[243,42],[309,32],[315,55],[365,36]]) ivy(g,x,3,h);
  apothecary(g,25,55);
  apothecary(g,283,55);
  for(const x of [45,81,290,337]) candle(g,x,51,6);
  for(const x of [92,257]) grate(g,x,171);
  rug(g,174,135,37,91);
  // Worn holes in the runner, tufts of moss and weeds in the damp corners.
  const r=rng(57);
  for (let i=0;i<13;i++) {
    const x=177+r(31), y=138+r(84);
    g.rect(x,y,r(3)+1,r(4)+1,0x59223c);
    g.rect(x-1,y+2,r(4)+1,1,0x321931);
  }
  for (let i=0; i<49; i++) {
    const x=r(2) ? 15+r(90) : 292+r(90), y=114+r(135);
    for (let t=0;t<5;t++) {
      const a=x+r(12),b=y+r(6);
      g.rect(a,b,3,2,0x263039);
      g.rect(a,b,1,2,0x427064);
      if (r(3)===0) g.dot(a,b-1,0x839962);
    }
  }
  // The moon crystal on the left, the potted starflower on the right.
  g.oval(31,151,32,8,0x1c1934);
  for(const [x,y,h,s] of [[18,145,30,-11],[31,147,47,1],[39,148,26,12],[24,151,22,-5],[37,154,14,2]]) {
    crystal(g,x,y,h,s);
  }
  g.light(27,126,53,0x477bff,.53);
  desk(g,306,115,67);
  stack(g,310,119,2);
  bottle(g,330,123,glass[1],4);
  bottle(g,320,125,glass[5],2);
  plant(g,354,121,true);
  plant(g,330,158);
  g.light(354,101,41,0xe33660,.29);
  for (let i=0; i<5; i++) {
    const x = 354 + Math.round(Math.sin(i*1.2566)*5);
    const y = 99 - Math.round(Math.cos(i*1.2566)*5);
    g.oval(x,y,4,4,0x501941);
    g.oval(x,y,3,3,0xce386f);
    g.oval(x,y-1,2,2,0xfc7090);
    g.dot(x-1,y-2,0xffd0b5);
  }
  g.oval(354,99,3,3,0x99254d);
  g.oval(354,99,2,2,gold);
  g.dot(353,98,sun);
  for(const x of [15,346]) {
    plant(g,x,235);
    bottle(g,x+6,239,glass[x%6],4);
    bottle(g,x+13,238,glass[(x+1)%6],3);
  }
  // Iron cauldron with a wide oval mouth and a pair of lifting rings.
  const x=192;
  g.oval(x,121,31,6,ink);
  for(const side of [-1,1]) {
    g.rect(x+side*14-2,113,5,8,ink);
    g.oval(x+side*24,97,6,7,ink);
    g.oval(x+side*24,97,4,5,0x8a535d);
    g.oval(x+side*24,97,3,4,0x1e182d);
    candle(g,x+side*39,125);
    bottle(g,x+side*32,122,glass[side+1],3);
  }
  g.oval(x,102,24,18,0x100d21);
  g.oval(x,102,22,16,0x29213b);
  g.oval(x-4,100,18,14,0x40304f);
  g.oval(x-16,102,3,6,0x74506a);
  g.oval(x,91,25,11,0x120e21);
  g.oval(x,90,24,9,0x77516c);
  g.oval(x,89,22,8,0x211b34);
  g.oval(x,91,20,6,0x20ba97);
  g.oval(x-2,91,17,4,0x54efd3);
  g.rect(x-15,94,3,9,0x36dca6);
  g.rect(x-14,96,1,5,0xb2ffd7);
  g.rect(x+4,96,4,5,0x50edaf);
  g.dot(x+5,98,0xebffd9);
  g.light(x,89,60,0x24ffc2,.52);
  g.light(x,124,27,0xff6633,.3);
}

export function bubbles(g: Grid, t: number) {
  const frame=Math.floor(t*7);
  for(let i=-2;i<=2;i++) flame(g,192+i*4,123,frame+i);
  g.light(192,120,12,0xff7f35,.48);
  g.light(192,89,36,0x40ffbc,.23+.12*Math.sin(t*2));
  for(let i=0;i<10;i++) {
    const h = (i*11+frame) % 41, y = 92-h;
    const x = 178 + i*13%27 + Math.round(Math.sin(i+t*2)*2);
    if (h>34) { g.dot(x,y,0x94ffd2); continue; }
    const r = i%3===0 ? 2 : 1;
    g.oval(x,y,r,r,0x27c69b);
    g.dot(x,y-r,0xf7ffb7);
    g.dot(x-1,y,0xcaffc7);
  }
  g.dot(177,104+frame%8,sun);
  g.dot(198,110+frame%5,0x4addac);
}
