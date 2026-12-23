import { type Mini, type MiniEnv } from "./types";

/** Mend the Walkway: stop each sliding stone when its glowing line meets the rest. */
export class Bridge implements Mini {
  private i = 0;
  private t = 0;
  private miss = 0;
  private locked: number[] = [];
  private flash = 0;
  private over = false;
  private N = 4;

  constructor(private e: MiniEnv) {}

  hud() {
    return { text: this.flash < 0 ? "Misaligned! Try again" : "Tap when the lines meet", progress: [this.i, this.N] as [number, number] };
  }

  private off(k: number) {
    if (k < this.i) return this.locked[k];
    const speed = 2 + k * 0.45;
    return Math.sin(this.t * speed + k * 1.3) * 26;
  }

  down() {
    if (this.over) return;
    const o = this.off(this.i);
    if (Math.abs(o) <= 5) {
      this.locked.push(Math.round(o / 4));
      this.i++;
      this.flash = 0.4;
      this.e.sound.sfx("clunk");
      this.e.sound.note(this.i - 1);
      this.e.shake(2);
      const [x, y, s] = this.geo(this.i - 1);
      this.e.burst(x + s / 2, y, 12, ["#f6a23c", "#ffe9b0"]);
      if (this.i === this.N) {
        this.over = true;
        this.e.finish(this.miss === 0 ? 3 : this.miss < 4 ? 2 : 1);
      }
    } else {
      this.miss++;
      this.flash = -0.6;
      this.e.sound.sfx("hurt");
    }
    this.e.refresh();
  }

  key(k: string, on: boolean) {
    if (on && (k === " " || k === "Enter")) this.down();
  }

  private geo(k: number): [number, number, number] {
    const s = Math.floor(Math.min(36, (this.e.w - 24) / this.N));
    return [Math.floor(this.e.w / 2 - (s * this.N) / 2 + k * s), Math.floor(this.e.h * 0.52), s];
  }

  update(dt: number) {
    this.t += dt;
    const was = this.flash;
    this.flash = was > 0 ? Math.max(0, was - dt) : Math.min(0, was + dt);
    if (was < 0 && this.flash === 0) this.e.refresh();
  }

  private stone(c: CanvasRenderingContext2D, x: number, y: number, w: number, lit: boolean) {
    c.fillStyle = "#3f3a3b";
    c.fillRect(x, y - 13, w, 34);
    c.fillStyle = "#857671";
    c.fillRect(x + 1, y - 12, w - 2, 23);
    c.fillStyle = "#988882";
    c.fillRect(x + 1, y - 12, w - 2, 2);
    c.fillStyle = "#6b5f5c";
    c.fillRect(x + 1, y + 11, w - 2, 9);
    c.fillStyle = "#6f8a3c";
    c.fillRect(x + 2, y - 12, Math.floor(w / 3), 2);
    c.fillRect(x + Math.floor(w * 0.6), y + 11, 5, 4);
    c.fillStyle = lit ? "#ffb347" : "#b5702c";
    c.fillRect(x, y - 1, w, 3);
    if (lit) {
      c.fillStyle = "#ffe9b0";
      c.fillRect(x, y, w, 1);
    }
  }

  draw(c: CanvasRenderingContext2D) {
    const [x0, y, s] = this.geo(0);
    const end = x0 + s * this.N;
    this.e.glow(c, this.e.w / 2, y, 70, 0.35);
    this.stone(c, -4, y, x0 + 4, true);
    this.stone(c, end, y, this.e.w - end + 4, this.over);
    for (let k = 0; k < this.N; k++) {
      const [x] = this.geo(k);
      const oy = k > this.i ? 60 + Math.sin(this.t * 2 + k) * 3 : this.off(k);
      c.globalAlpha = k > this.i ? 0.45 : 1;
      this.stone(c, x, Math.round(y + oy), s, k < this.i);
      c.globalAlpha = 1;
    }
    if (!this.over) {
      const [x] = this.geo(this.i);
      const ok = Math.abs(this.off(this.i)) <= 5;
      c.fillStyle = ok ? "#fff3c4" : "rgba(255,243,196,.45)";
      c.fillRect(x + 2, y - 48, s - 4, 1);
      c.fillRect(x + s / 2 - 2, y - 46, 4, 2);
      c.fillRect(x + s / 2 - 1, y - 44, 2, 2);
    }
    this.e.sprite(c, this.over ? "cheer" : "ws1", Math.max(16, x0 / 2), y - 1);
  }
}
