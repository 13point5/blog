import { Grid, mix, rng } from "../../pixel/grid.ts";
import { arch, banner, column, gold, ink, star, sun } from "./stone.ts";
import { candle, plant, stack } from "./objects.ts";
import { ivy, shelf } from "./library.ts";
import { student } from "./characters.ts";

function telescope(g: Grid) {
  g.oval(56,139,28,5,0x251c37);
  for (let i=-1; i<=1; i++) {
    const x=56+i*17;
    for (let j=-2; j<=2; j++) {
      const c=[ink,0xdb7847,0x935344,0x57334a,ink][j+2];
      g.line(56+j,108,x+j,139+Number(!i)*3,c);
    }
    g.rect(x-3,137,7,3,ink);
    g.rect(x-2,137,5,1,gold);
  }
  for (let i=0; i<=60; i++) {
    const y=78+Math.round(i*.57), x=21+i;
    const ring = i%21 < 4 || i>56;
    const r = 10-3*Math.floor(i/21) + (ring ? 2 : 0);
    g.rect(x,y-r,1,2*r+1,ink);
    if (i===0 || i===60) continue;
    g.rect(x,y-r+1,1,2*r-1,ring ? 0x95453e : 0x35274c);
    g.rect(x,y-r+2,1,r,ring ? gold : 0x675381);
    g.rect(x,y-r+3,1,ring ? 3 : 1,ring ? sun : 0xb79aba);
  }
  g.oval(21,78,4,11,ink);
  g.oval(21,78,3,9,0x2c5995);
  g.oval(21,76,2,6,0x70b5d9);
  g.rect(20,72,1,4,0xe6fcff);
  g.oval(56,104,7,7,ink);
  g.oval(56,104,5,5,gold);
  g.oval(56,104,3,3,0x754153);
  g.dot(55,103,sun);
}

function dial(g: Grid) {
  const x=344, y=99;
  g.oval(x,138,25,5,0x261d3a);
  g.rect(x-5,y+17,11,23,ink);
  g.rect(x-3,y+17,7,22,0x93493e);
  g.rect(x-3,y+17,2,22,gold);
  g.rect(x-14,y+36,29,4,ink);
  g.rect(x-12,y+36,25,1,gold);
  for (const [r,c] of [[25,ink],[23,0xd4874d],[22,0x743943],[20,sun],[19,0x221834],[16,0x3b315f]]) g.oval(x,y,r,r,c);
  for (let i=0; i<16; i++) {
    const a=i*Math.PI/8;
    g.rect(x+Math.round(17*Math.cos(a))-1,y+Math.round(17*Math.sin(a))-1,2,2,i%4?gold:sun);
  }
  g.oval(x-7,y+4,4,4,sun);
  g.oval(x-5,y+2,4,4,0x3b315f);
  star(g,x+7,y+4,4,sun);
  star(g,x,y-8,5,gold);
  g.oval(x,y-8,3,3,0xffad4d);
  g.oval(x,y-8,2,2,sun);
}

export function archive(g: Grid) {
  // The gallery recedes in three tiers, with the last one barely lit.
  for (let x=-10; x<384; x+=28) {
    shelf(g,x,-14,26,9,true);
  }
  for (const x of [-2,47,96,243,292,341]) {
    arch(g,x+22,22,24,120,ink);
    arch(g,x+22,24,22,120,0x544464);
    arch(g,x+22,26,20,120,0x221934);
    shelf(g,x+3,43,39,5,true);
    column(g,x+45,42,122,9);
    for (const dx of [x+6,x+19]) {
      g.rect(dx,43,1,68,0x271d36);
    }
    g.rect(x,78,43,7,ink);
    g.rect(x,79,43,1,0xc98264);
    g.rect(x,80,43,2,0x6a4152);
    for (let j=0;j<6;j++) {
      g.rect(x+j*7,73,3,5,ink);
      g.dot(x+j*7,74,gold);
    }
    g.rect(x,71,43,2,ink);
    g.rect(x,71,43,1,gold);
  }
  for (const x of [66,318]) banner(g,x,15,38,true);
  for (const x of [55,97,134,256,306,321,363]) ivy(g,x,70,12+x%13);
  for (const x of [109,275]) {
    plant(g,x,133);
    stack(g,x-11,142,3);
    candle(g,x+8,141,11);
  }
  // Midnight through the open dome.
  const r=rng(127);
  arch(g,192,-13,54,115,ink);
  arch(g,192,-7,50,113,y=>mix(0x14152f,0x6453a2,y/110));
  for(let i=0;i<95;i++) {
    const x=144+r(95),y=23+r(74);
    if (Math.abs(x-192)>y) continue;
    if(i%9===0) star(g,x,y,1,0xd3bcfc);
    else g.dot(x,y,i%3?0xbd8bdc:0xfff1d4);
  }
  for(const x of [140,244]) column(g,x,18,123,11);
  for(let i=-3;i<=3;i++) {
    const x=192+i*13;
    g.rect(x,105,4,13,ink);
    g.rect(x,105,2,13,0x966589);
  }
  g.rect(142,101,100,5,ink);
  g.rect(142,101,100,1,0xce8850);
  // A compass rose woven into the carpet.
  for (const [a,b,c] of [[88,41,0x271930],[87,40,0x5f4364],[84,38,0xc58463],[83,37,0x492956],
    [77,32,0xa66b62],[76,31,0x452953],[55,22,0x6d455e],[54,21,0x442853]]) g.oval(192,175,a,b,c);
  for(let i=0;i<16;i++) {
    const a=i*Math.PI/8;
    const sx=(t:number,d:number) => 192+Math.cos(t)*d;
    const sy=(t:number,d:number) => 175+Math.sin(t)*d*.42;
    const len = i%2===0 ? 61 : 34;
    g.poly(i%2 ? 0x733f62 : 0x86505a,[192,175],[sx(a-.2,16),sy(a-.2,16)],[sx(a,len),sy(a,len)]);
    g.poly(0x58375b,[192,175],[sx(a+.2,16),sy(a+.2,16)],[sx(a,len),sy(a,len)]);
    star(g,Math.round(sx(a,80)),Math.round(sy(a,80)),1,gold);
  }
  g.light(192,156,87,0x9274ff,.45);

  g.oval(192,122,41,12,ink);
  g.oval(192,120,40,10,0x886073);
  g.oval(192,118,39,9,0x544166);
  // Mirror of Tomorrows. Brass leaves, three stones, a rounded bevel.
  for (const [dx,dy,c] of [[32,43,ink],[30,41,0x955240],[29,40,gold],[28,39,0x713c40],
    [25,36,0xf4b462],[24,35,ink],[22,33,0x77568d],[21,32,0x201932]]) g.oval(192,79,dx,dy,c);
  for (const s of [-1,1]) {
    for(let i=0; i<=4; i++) {
      const x=192+s*(31-i*4), y=66-i*6;
      g.oval(x,y,3,4,ink);
      g.oval(x,y-1,2,3,0xb75b3d);
      g.rect(x-1,y-2,2,2,sun);
    }
    const x=192+s*25;
    g.rect(x-3,94,7,27,ink);
    g.rect(x-2,95,5,24,0xac5744);
    g.rect(x-2,95,2,22,gold);
    g.oval(x,92,5,5,ink);
    g.oval(x,92,4,4,gold);
    g.oval(x,92,3,3,0x593064);
    g.dot(x-1,91,0xfc8abc);
    g.rect(x-6,117,13,4,ink);
    g.rect(x-5,117,11,2,gold);
    candle(g, x+s*14, 122);
  }
  g.oval(192,38,7,7,ink);
  g.oval(192,38,6,6,gold);
  g.oval(192,38,5,5,0x7e3454);
  star(g,192,38,4,sun);
  for (let i=0;i<9;i++) {
    const x=185+r(19),y=63+r(28);
    g.line(x,y,x-9,y+15,i%2?0x3b2953:0x2e2544);
  }
  telescope(g);
  dial(g);
  for (const x of [-13,40,295,348]) {
    shelf(g,x,x===40||x===295?229:195,48,5,true);
    const y=(x===40||x===295?229:195)-1;
    stack(g,x+15,y,4);
    candle(g,x+35,y,8);
  }
}

export function mirror(g: Grid, time: number, awake: boolean) {
  if (awake) {
    g.oval(192,79,21,32,0x6646a7);
    g.oval(192,79,18,30,0x473571);
    g.stamp(183,67,student(0));
    g.light(192,79,34,0x9f82fb,.42);
  }
  g.light(192,79,57,0xc468ff,(awake ? .36 : .17)+.07*Math.sin(time*2));
  for(let i=0;i<11;i++) {
    const x=178+i*18%29, y=Math.round(104-(time*5+i*13)%48);
    if(Math.cos(time*2+i)>.2) star(g,x,y,i%2,0xefa5ff);
  }
}
