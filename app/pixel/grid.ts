// One cell = one pixel. The same integer drawing commands run at build time
// (share cards), in the footer, and in the game. RGB zero means transparent.
export type Point = [number, number];
export type Palette = Record<string, number>;
export type Stamp = { rows: string[]; colors: Palette };

export function rng(seed: number) {
  return (n: number) => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return Math.floor((seed >>> 0) / 4294967296 * n);
  };
}

export function mix(a: number, b: number, amount: number) {
  const f = Math.min(1, Math.max(0, amount));
  const r = (a >> 16) * (1 - f) + (b >> 16) * f;
  const g = (a >> 8 & 255) * (1 - f) + (b >> 8 & 255) * f;
  const blue = (a & 255) * (1 - f) + (b & 255) * f;
  return (r << 16) | (g << 8) | blue;
}

export class Grid {
  readonly pixels: Uint32Array;
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.pixels = new Uint32Array(w * h);
  }

  at(x: number, y: number) {
    return this.pixels[Math.round(x) + Math.round(y) * this.w] || 0;
  }

  dot(x: number, y: number, color: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.pixels[x + y * this.w] = color;
  }

  rect(x: number, y: number, width: number, height: number, color: number) {
    const right = Math.min(this.w, Math.round(x + width));
    const bottom = Math.min(this.h, Math.round(y + height));
    x = Math.max(0, Math.round(x));
    if (right <= x) return;
    for (let j = Math.max(0, Math.round(y)); j < bottom; j++) {
      this.pixels.fill(color, j * this.w + x, j * this.w + right);
    }
  }

  line(x: number, y: number, u: number, v: number, color: number) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))));
    for (let i = 0; i <= n; i++) this.dot(x + (u - x) * i / n, y + (v - y) * i / n, color);
  }

  oval(cx: number, cy: number, rx: number, ry: number, color: number) {
    for (let i = -ry; i <= ry; i++) {
      const dx = Math.round(rx * Math.sqrt(1 - (i / ry) ** 2));
      this.rect(cx - dx, cy + i, dx * 2 + 1, 1, color);
    }
  }

  poly(color: number, ...points: Point[]) {
    const ys = points.map(p => p[1]);
    const bottom = Math.ceil(Math.max(...ys));
    for (let y = Math.floor(Math.min(...ys)); y < bottom; y++) {
      const cuts = [];
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= y) !== (y2 <= y)) cuts.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 1; i < cuts.length; i += 2) this.rect(cuts[i-1], y, cuts[i]-cuts[i-1]+1, 1, color);
    }
    for (const [i, p] of points.entries()) this.line(...p, ...points[(i + 1) % points.length], color);
  }

  stamp(x: number, y: number, sprite: Stamp, flip = false) {
    const { rows, colors } = sprite;
    for (const [j, row] of rows.entries()) {
      for (let i = 0; i < row.length; i++) {
        const color = colors[row[i]];
        if (color) this.dot(x + (flip ? row.length - 1 - i : i), y + j, color);
      }
    }
  }

  // Stepped light levels preserve the shadows of the original pixel clusters.
  light(cx: number, cy: number, radius: number, color: number, strength: number) {
    const r2 = radius * radius;
    const limitX = Math.min(this.w - 1, Math.round(cx + radius));
    const limitY = Math.min(this.h - 1, Math.round(cy + radius));
    for (let y = Math.max(0, Math.round(cy - radius)); y <= limitY; y++) {
      for (let x = Math.max(0, Math.round(cx - radius)); x <= limitX; x++) {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / r2;
        if (d >= 1) continue;
        const i = y * this.w + x;
        const f = Math.round((1 - Math.sqrt(d)) ** 2 * 18) * strength / 18;
        if (f && this.pixels[i]) this.pixels[i] = mix(this.pixels[i], color, f);
      }
    }
  }

  rgba(target: Uint8ClampedArray) {
    for (let i = 0; i < this.pixels.length; i++) {
      const c = this.pixels[i];
      target[4 * i] = c >>> 16;
      target[4 * i + 1] = c >>> 8 & 255;
      target[4 * i + 2] = c & 255;
      target[4 * i + 3] = c ? 255 : 0;
    }
  }
}

export function canvasWriter(canvas: HTMLCanvasElement, grid: Grid) {
  canvas.width = grid.w;
  canvas.height = grid.h;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const image = ctx.createImageData(grid.w, grid.h);
  return () => {
    grid.rgba(image.data);
    ctx.putImageData(image, 0, 0);
  };
}
