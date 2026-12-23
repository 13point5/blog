import { clamp, rnd, type Mini, type MiniEnv } from "./types";

interface Book { x: number; y: number; vx: number; vy: number; t: number; bad: boolean; hit: number }
interface Bolt { x: number; y: number; tx: number; ty: number; t: number; target: Book | null }

const GOAL = 10;

/** Runaway Books: tap the blue ones out of the air, leave the biting ones alone. */
export class Books implements Mini {
  private books: Book[] = [];
  private bolts: Bolt[] = [];
  private caught = 0;
  private slips = 0;
  private time = 40;
  private cast = 0;
  private over = false;
  private cursor = 0;

  constructor(private e: MiniEnv) {
    for (let i = 0; i < 4; i++) this.spawn(false);
    this.spawn(true);
    this.books.forEach((b, i) => (b.x = ((i + 0.5) * e.w) / 5));
  }

  hud() {
    return { text: "Catch the blue books", progress: [this.caught, GOAL] as [number, number], time: Math.ceil(this.time) };
  }

  private spawn(bad: boolean) {
    const left = Math.random() < 0.5;
    const s = rnd(20, 30) + this.caught * 2.2;
    this.books.push({ x: left ? -14 : this.e.w + 14, y: rnd(28, this.e.h - 70), vx: left ? s : -s, vy: 0, t: rnd(0, 9), bad, hit: 0 });
  }

  update(dt: number) {
    if (this.over) return;
    const { w, h } = this.e;
    const sec = Math.ceil(this.time);
    this.time -= dt;
    this.cast = Math.max(0, this.cast - dt);
    if (Math.ceil(this.time) !== sec) this.e.refresh();
    for (const b of this.books) {
      b.t += dt;
      b.vy = Math.sin(b.t * 2.3) * 24;
      b.x += b.vx * dt;
      b.y = clamp(b.y + b.vy * dt, 22, h - 58);
      if (b.x < 10 && b.vx < 0) b.vx = -b.vx;
      if (b.x > w - 10 && b.vx > 0) b.vx = -b.vx;
      if (b.hit) b.hit += dt;
    }
    for (const b of this.bolts) {
      b.t += dt * 6;
      if (b.t < 1 || !b.target) continue;
      const k = b.target;
      b.target = null;
      if (k.hit) continue;
      if (k.bad) {
        this.slips++;
        this.time -= 4;
        this.e.sound.sfx("chomp");
        this.e.shake(4);
        this.e.burst(k.x, k.y, 8, ["#c8453a", "#7a2420"]);
        k.vx *= 1.25;
      } else {
        k.hit = 0.01;
        this.caught++;
        this.e.sound.sfx("page");
        this.e.sound.sfx("coin");
        this.e.burst(k.x, k.y, 12, ["#ffe9b0", "#f6c65b", "#8fb7e8"]);
        if (this.caught < GOAL) {
          this.spawn(false);
          if (this.caught === 3 || this.caught === 6) this.spawn(true);
        }
      }
      this.e.refresh();
    }
    this.bolts = this.bolts.filter((b) => b.t < 1.6);
    this.books = this.books.filter((b) => b.hit < 0.35);
    if (this.caught >= GOAL) {
      this.over = true;
      this.e.finish(this.time > 14 && !this.slips ? 3 : this.time > 6 ? 2 : 1);
    } else if (this.time <= 0) {
      this.over = true;
      this.e.fail();
    }
  }

  private fire(x: number, y: number, target: Book | null) {
    if (this.over || this.bolts.length > 3) return;
    this.cast = 0.25;
    this.e.sound.sfx("cast");
    this.bolts.push({ x: this.e.w / 2 + 12, y: this.e.h - 34, tx: x, ty: y, t: 0, target });
  }

  down(x: number, y: number) {
    let best: Book | null = null;
    let d = 17;
    for (const b of this.books) {
      const dd = Math.hypot(b.x - x, b.y - y);
      if (!b.hit && dd < d) {
        d = dd;
        best = b;
      }
    }
    this.fire(best?.x ?? x, best?.y ?? y, best);
  }

  key(k: string, on: boolean) {
    if (!on) return;
    if (k === "ArrowRight" || k === "ArrowDown") this.cursor++;
    else if (k === "ArrowLeft" || k === "ArrowUp") this.cursor += this.books.length - 1;
    else {
      const b = this.books[this.cursor % this.books.length];
      if (b) this.fire(b.x, b.y, b);
    }
  }

  draw(c: CanvasRenderingContext2D) {
    const { w, h } = this.e;
    this.e.glow(c, w / 2, h - 28, 46, 0.5);
    for (const b of this.books) {
      const f = Math.floor(b.t * 6) % 2;
      const pop = b.hit ? 1 + b.hit * 1.5 : 1;
      this.e.sprite(c, b.bad ? (f ? "bad0" : "bad1") : f ? "book0" : "book1", b.x, b.y, { mid: true, scale: pop, alpha: b.hit ? 1 - b.hit * 2.8 : 1 });
    }
    for (const b of this.bolts) {
      const k = Math.min(1, b.t);
      const x = b.x + (b.tx - b.x) * k;
      const y = b.y + (b.ty - b.y) * k;
      if (k < 1) {
        this.e.glow(c, x, y, 14, 0.9);
        c.fillStyle = "#fff3c4";
        c.fillRect(x - 1, y - 1, 3, 3);
      }
    }
    this.e.sprite(c, this.cast ? "cast_back" : "wu1", w / 2, h - 6);
  }
}
