import { Grid, mix } from "../../pixel/grid.ts";
import type { Point, Room } from "../map.ts";
import { stairs } from "../staircase.ts";
import { library } from "./library.ts";
import { cellar, bubbles } from "./cellar.ts";
import { archive, mirror } from "./archive.ts";
import { pip } from "./characters.ts";
import { flame, sconce } from "./objects.ts";
import { roomShell, rug, star, vignette } from "./stone.ts";

const torches = {
  library: [84,142,242,300],
  cellar: [15,140,244,369],
  archive: [93,140,244,291],
};
const colors = { library: 0xffc94a, cellar: 0x65ffc6, archive: 0xcb8bff };
const surface = () => new Grid(384,256);

export function roomArt(room: Room) {
  const g = surface();
  roomShell(g, room);
  if (room === "library") {
    rug(g,171,161,43,106);
    library(g);
  } else if (room === "cellar") cellar(g);
  else archive(g);
  for (const x of torches[room]) sconce(g,x,84);
  vignette(g);
  return g;
}

// Keep the architecture and the current resting stair angle out of the animation loop.
// Only the visible room needs a backdrop in memory.
export class SceneArt {
  readonly frame = surface();
  private plain = roomArt("library");
  private parked = surface();
  private lastTurn?: number;
  private room: Room = "library";

  paint(room: Room, time: number, turn: number, awake: boolean, climber?: () => void) {
    if (this.room !== room) {
      this.room = room;
      this.plain = roomArt(room);
      this.lastTurn = undefined;
    }
    const g = this.frame;
    if (room === "library" && Math.abs(turn) === 1 && !climber) {
      if (turn !== this.lastTurn) {
        this.parked.pixels.set(this.plain.pixels);
        stairs(this.parked, turn);
        this.lastTurn = turn;
      }
      g.pixels.set(this.parked.pixels);
    } else {
      g.pixels.set(this.plain.pixels);
      if (room === "library") stairs(g,turn,climber);
    }
    const f = Math.floor(time*8);
    for (const x of torches[room]) {
      flame(g,x,84,f);
      g.light(x,80,24,0xffad50,.5+.08*Math.sin(f+x));
    }
    if (room === "cellar") bubbles(g,time);
    if (room === "archive") mirror(g,time,awake);
    if (room === "library") {
      for(let i=-2; i<=2; i++) flame(g,354+i*4,123-Math.abs(i),f,i%2===0 ? 2 : 1);
      g.light(354,118,35,0xff9d2b,.33+.08*Math.sin(f));
      for(let i=0; i<4; i++) {
        const x=342+(i*7)%24;
        g.dot(x,117-(f+i*9)%16,0xffde6a);
      }
    }
    // Floating dust motes glint as they drift through the light.
    for(let i=0;i<46;i++) {
      const x=Math.round(18+i*93%348+4*Math.sin(time*.6+i));
      const y=Math.round(226-(time*3+i*83)%184);
      const glow=Math.max(0,Math.sin(time*2+i));
      if(glow>.05) g.dot(x,y,mix(g.at(x,y),0xffde99,glow*.86));
    }
  }

  actors(y: number, time: number, player: () => void) {
    const owl = this.room === "library";
    if (owl && y>789) pip(this.frame,time);
    player();
    if (owl && y<=789) pip(this.frame,time);
  }

  cast(from: Point, to: Point, t: number, reduced: boolean) {
    const g = this.frame;
    const color = colors[this.room];
    const flight = reduced ? 1 : Math.min(1, t*1.5);
    const burst = reduced ? .4 : Math.max(0, t*3-2);
    const arc = (u: number) => [
      Math.round((from.x+(to.x-from.x)*u)/4),
      Math.round((from.y+(to.y-from.y)*u)/4 - Math.sin(u*Math.PI)*16)
    ];
    const [x,y] = arc(flight);
    g.light(x,y,27,color,1-burst*.9);
    if (!reduced) {
      for(let i=0; i<25*(1-burst); i++) {
        const head = flight-i*.014;
        if (head < 0) break;
        const [a,b] = arc(head);
        const dx=Math.round(a+i*.19*Math.sin(i*8)), dy=Math.round(b+i*.19*Math.cos(i*7));
        if(i%5===0) star(g,dx,dy,1,color);
        else g.dot(dx,dy,i%2?color:0xfffadd);
      }
    }
    for(let i=0; i<20; i++) {
      const radius=(1+i%5)*(1+burst*5);
      const angle=i*2.4+t*3;
      const dx=Math.round(x+radius*Math.sin(angle)),dy=Math.round(y+radius*Math.cos(angle));
      if(burst>.1 && i%4===0) star(g,dx,dy,1,color);
      else g.dot(dx,dy,i%3 ? 0xffffee : color);
    }
    star(g,x,y,Math.round(4*(1-burst)),0xfffee4);
  }
}
