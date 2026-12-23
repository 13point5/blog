import { type Mini, type MiniEnv } from "./types";

const ROWS = 7;

/** Lily Leap: one tap hops forward. Time it so there is a pad under you. */
export class Lily implements Mini {
  /** 0 = near bank, ROWS + 1 = far bank */
  private row = 0;
  private x = 0;
  private safe = 0;
  private hearts = 4;
  private t = 0;
  private jump = 0;
  private sink = 0;
  private over = false;
  private pads: { amp: number; speed: number; ph: number; rock: boolean }[] = [];
  private best = 0;

  constructor(private e: MiniEnv) {
    for (let i = 1; i <= ROWS; i++)
      this.pads.push({ amp: 0.42 + 0.1 * (i % 3), speed: (0.75 + i * 0.13) * (i % 2 ? 1 : -1), ph: i * 1.7, rock: i === 4 });
  }

  hud() {
    return { text: "Tap to hop", hearts: [this.hearts, 4] as [number, number], progress: [this.row, ROWS + 1] as [number, number] };
  }

  private rowY(r: number) {
    const top = 42;
    const bottom = this.e.h - 16;
    return bottom - ((bottom - top) * r) / (ROWS + 1);
  }

  private padX(r: number) {
    const p = this.pads[r - 1];
    if (p.rock) return this.e.w / 2;
    const span = Math.min(this.e.w, 170) / 2 - 16;
    return this.e.w / 2 + Math.sin(this.t * p.speed + p.ph) * span * p.amp * 1.7;
  }

  private place(r: number) {
    return r === 0 || r === ROWS + 1 ? this.e.w / 2 : this.padX(r);
  }

  private hop() {
    if (this.jump || this.sink || this.over) return;
    this.jump = 0.001;
    this.e.sound.sfx("hop");
  }

  down() {
    this.hop();
  }

  key(k: string, on: boolean) {
    if (on && (k === " " || k === "Enter" || k === "ArrowUp")) this.hop();
  }

  update(dt: number) {
    if (this.over) return;
    if (this.sink) {
      this.sink += dt;
      if (this.sink < 0.8) return;
      this.sink = 0;
      this.row = this.safe;
      this.x = this.place(this.row);
      this.e.refresh();
      return;
    }
    this.t += dt;
    if (!this.jump) {
      this.x = this.place(this.row);
      return;
    }
    this.jump += dt / 0.26;
    if (this.jump < 1) return;
    this.jump = 0;
    const to = this.row + 1;
    if (to === ROWS + 1) {
      this.over = true;
      this.row = to;
      this.e.burst(this.x, this.rowY(to), 20, ["#8ff3ff", "#ffffff", "#f6c65b"]);
      this.e.refresh();
      return this.e.finish(this.hearts >= 4 ? 3 : this.hearts >= 2 ? 2 : 1);
    }
    const rock = this.pads[to - 1].rock;
    if (Math.abs(this.padX(to) - this.x) < (rock ? 22 : 16)) {
      this.row = to;
      if (rock) this.safe = to;
      if (to > this.best) {
        this.best = to;
        this.e.sound.note(Math.min(3, Math.floor(to / 2)));
      }
    } else {
      this.row = to;
      this.sink = 0.001;
      this.hearts--;
      this.e.sound.sfx("splash");
      this.e.burst(this.x, this.rowY(to), 18, ["#9ff5ee", "#4fd0c8", "#ffffff"]);
      if (!this.hearts) {
        this.over = true;
        this.e.fail();
      }
    }
    this.e.refresh();
  }

  draw(c: CanvasRenderingContext2D) {
    const { w, h } = this.e;
    c.fillStyle = "#13575c";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const y = (i * 37) % h;
      const x = (((i * 71 + this.t * (6 + (i % 5) * 3)) % (w + 20)) + w + 20) % (w + 20) - 10;
      c.fillStyle = i % 4 ? "#1b6f72" : "#38a59f";
      c.fillRect(x, y, 5 + (i % 7), 1);
    }
    const forest = this.e.image("forest");
    if (forest) {
      // Far bank: the great tree and the stag. Near bank: the forest path.
      const sx = Math.max(0, Math.min(320 - w, Math.round(82 - w / 2)));
      c.drawImage(forest, sx, 48, w, 48, 0, -4, w, 48);
      for (let x = 0; x < w; x += 72) c.drawImage(forest, 152, 128, 72, 24, x, h - 22, 72, 24);
    }
    c.fillStyle = "#24331f";
    c.fillRect(0, h - 24, w, 2);
    c.fillStyle = "#6f8a3c";
    c.fillRect(0, h - 22, w, 1);
    this.e.glow(c, w / 2 + 30, 26, 34, 0.7, true);
    this.e.sprite(c, "bun", w / 2 + 32, 37 - Math.abs(Math.sin(this.t * 3)) * 3, { flip: true });
    this.e.sprite(c, "ember", w / 2 - 26, 36);
    for (let r = ROWS; r >= 1; r--) {
      const x = this.padX(r);
      const y = this.rowY(r);
      if (this.pads[r - 1].rock) {
        c.fillStyle = "#3c3f3e";
        c.fillRect(x - 19, y - 3, 38, 9);
        c.fillStyle = "#857b72";
        c.fillRect(x - 18, y - 6, 36, 8);
        c.fillStyle = "#6f8a3c";
        c.fillRect(x - 18, y - 6, 14, 2);
      } else this.e.sprite(c, "lily", x, y + 9);
    }
    const y = this.rowY(this.row);
    if (this.jump) {
      const yy = y + (this.rowY(this.row + 1) - y) * this.jump - Math.sin(this.jump * Math.PI) * 13;
      this.e.sprite(c, "wu0", this.x, yy);
    } else if (this.sink) {
      this.e.sprite(c, "hurt", this.x, y + this.sink * 6, { alpha: Math.max(0, 1 - this.sink * 1.6) });
    } else this.e.sprite(c, this.over ? "cheer" : "wu1", this.x, y + 1);
  }
}
