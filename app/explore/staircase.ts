import type { Point } from "./map";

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

// Cache the flight at the same two-pixel scale as the character art. Only a
// rotation changes its geometry. A stationary stair is a single sprite blit.
export class Staircase {
  private layer = document.createElement("canvas");
  private angle?: number;

  constructor() {
    this.layer.width = 500;
    this.layer.height = 300;
    const ctx = this.layer.getContext("2d")!;
    ctx.scale(0.5, 0.5);
    ctx.translate(-268, -200);
  }

  draw(ctx: CanvasRenderingContext2D, turn: number) {
    if (turn !== this.angle) {
      const buffer = this.layer.getContext("2d")!;
      buffer.clearRect(268, 200, 1000, 600);
      drawStairs(buffer, turn);
      this.angle = turn;
    }
    ctx.drawImage(this.layer, 268, 200, 1000, 600);
  }
}

function drawStairs(ctx: CanvasRenderingContext2D, turn: number) {
  const far = turn > 0 ? -1 : 1;
  const tread = (i: number, side: number, height = 0) => {
    const point = step(turn, i, side);
    return { x: Math.round(point.x), y: Math.round(point.y - height) };
  };

  function polygon(fill: string, ...points: Point[]) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach(({ x, y }) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
  }

  function line(color: string, width: number, a: Point, b: Point) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function rail(side: number) {
    for (let i = count; i >= 0; i -= 2) {
      const { x, y } = tread(i, side);
      const large = i === 0 || i === count;
      const width = large ? 12 : 5;
      ctx.fillStyle = "#251b2d";
      ctx.fillRect(x-width, y-56, 2*width, 55);
      ctx.fillStyle = "#685069";
      ctx.fillRect(x-width+2, y-55, width, 52);
      ctx.fillStyle = "#e9b78d";
      ctx.fillRect(x-width+2, y-55, 3, 52);
      if (large) {
        ctx.fillStyle = "#ad8390";
        ctx.fillRect(x-4, y-55, 5, 52);
        ctx.fillStyle = "#351d35";
        ctx.fillRect(x-15, y-8, 30, 12);
        ctx.fillStyle = "#d68d64";
        ctx.fillRect(x-15, y-8, 22, 4);
      }
      for (const offset of [7, 14, 40, 48]) {
        ctx.fillStyle = "#452133";
        ctx.fillRect(x-width-2, y-offset, 2*width+4, 6);
        ctx.fillStyle = "#d69a43";
        ctx.fillRect(x-width-2, y-offset, 2*width+2, 2);
      }
      if (large) {
        ctx.fillStyle = "#23172c";
        ctx.fillRect(x-13, y-82, 26, 26);
        ctx.fillRect(x-17, y-82, 34, 5);
        ctx.fillRect(x-9, y-88, 18, 7);
        ctx.fillRect(x-3, y-94, 6, 7);
        ctx.fillStyle = "#ce7340";
        ctx.fillRect(x-8, y-87, 5, 6);
        ctx.fillRect(x-14, y-81, 26, 2);
        const glow = ctx.createRadialGradient(x, y-67, 1, x, y-67, 39);
        glow.addColorStop(0, "#ffcd49cc");
        glow.addColorStop(1, "#ff9a0000");
        ctx.fillStyle = glow;
        ctx.fillRect(x-38, y-102, 76, 76);
        ctx.fillStyle = "#ff9926";
        ctx.fillRect(x-10, y-76, 20, 18);
        ctx.fillStyle = "#fffac4";
        ctx.fillRect(x-6, y-75, 12, 16);
        ctx.fillStyle = "#773520";
        ctx.fillRect(x+4, y-78, 2, 21);
      }
    }
    const bar = (color: string, thickness: number, h: number) =>
      line(color, thickness, tread(0, side, h), tread(count, side, h));
    bar("#231830", 11, 47);
    bar("#9b532f", 7, 49);
    bar("#f5bf58", 3, 52);
    bar("#864929", 6, 5);
    bar("#f3bd57", 2, 8);
  }

  ctx.save();
  ctx.lineCap = "square";
  polygon("#0f142d88", tread(0, -98), tread(count, -96, -100),
    tread(count, 96, -100), tread(0, 98));
  for (const side of [-106, 106]) {
    polygon("#241932", tread(0, side, -15), tread(count, side, -26),
      tread(count, side), tread(0, side, 4));
    line("#765161", 8, tread(0, side, -9), tread(count, side, -19));
    line("#d9a365", 2, tread(0, side, -11), tread(count, side, -20));
    for (let i = 1; i < count; i += 2) {
      const { x, y } = tread(i, side);
      ctx.fillStyle = "#33213e";
      ctx.fillRect(x-6, y + 8, 12, 12);
      ctx.fillStyle = "#a37961";
      ctx.fillRect(x-3, y + 10, 6, 6);
    }
  }
  rail(96 * far);
  for (let i = count - 1; i >= 0; i--) {
    const strip = (edge: number, face: string, top: string) => {
      polygon(face, tread(i, -edge), tread(i, edge), tread(i, edge, 10), tread(i, -edge, 10));
      polygon(top, tread(i, -edge, 10), tread(i, edge, 10), tread(i+1, edge), tread(i+1, -edge));
    };
    strip(106, "#533245", i % 3 ? "#9c8491" : "#ad98a0");
    strip(75, "#773521", "#e9a449");
    strip(71, "#42132d", i % 2 ? "#791532" : "#831433");
    line("#b55b4d", 2, tread(i, -71, 10), tread(i, 71, 10));
    for (const side of [-1, 1]) {
      line("#fff1b3", 2, tread(i, 76 * side, 10), tread(i, 106 * side, 10));
      line("#d27a35", 2, tread(i, 62 * side, 5), tread(i, 55 * side, 5));
      const a = tread(i + 0.6, 58 * side, 5);
      ctx.fillStyle = "#edb460";
      ctx.fillRect(a.x-4, a.y-2, 8, 4);
      ctx.fillRect(a.x-2, a.y-4, 4, 8);
    }
    if (i % 4 === 1) {
      const { x, y } = tread(i, 0, 10);
      ctx.fillStyle = "#c56738";
      ctx.fillRect(x-12, y-1, 24, 2);
      ctx.fillRect(x-2, y-7, 4, 14);
      ctx.fillStyle = "#ffcd75";
      ctx.fillRect(x-4, y-3, 8, 6);
    }
  }
  rail(-96 * far);
  ctx.restore();
}
