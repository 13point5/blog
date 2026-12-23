import type { SpriteName } from "../atlas";
import { type Mini, type MiniEnv } from "./types";

const ITEMS: SpriteName[] = ["mush", "cryst", "feather", "berry"];
const TINT = ["#3f78c8", "#3f9a4a", "#d39a35", "#b8433a"];
const ROUNDS = [3, 4, 5, 6];

/** Echo Brew: Cog plays a recipe, you play it back. */
export class Potion implements Mini {
  private seq: number[] = [];
  private round = 0;
  private i = 0;
  private hearts = 3;
  private mode: "show" | "play" | "pause" = "pause";
  private t = -0.6;
  private lit = -1;
  private litT = 0;
  private next: "show" | "end" = "show";

  constructor(private e: MiniEnv) {
    this.roll();
  }

  private roll() {
    this.seq = [];
    while (this.seq.length < ROUNDS[this.round]) {
      const n = Math.floor(Math.random() * 4);
      // No three in a row: it sounds dull and is hard to count.
      if (this.seq.at(-1) === n && this.seq.at(-2) === n) continue;
      this.seq.push(n);
    }
  }

  hud() {
    return {
      text: this.mode === "play" ? "Your turn: play it back" : "Listen to the recipe...",
      hearts: [this.hearts, 3] as [number, number],
      progress: [this.round, ROUNDS.length] as [number, number],
    };
  }

  private flash(n: number) {
    this.lit = n;
    this.litT = 0.28;
    this.e.sound.note(n);
    const [x, y] = this.tile(n);
    this.e.burst(x, y, 5, [TINT[n], "#fff3c4"]);
  }

  private get size() {
    return Math.min(44, Math.floor((this.e.w - 26) / 2), Math.floor((this.e.h - 74) / 2));
  }

  private tile(n: number): [number, number] {
    const s = this.size;
    return [this.e.w / 2 + (n % 2 ? 1 : -1) * (s / 2 + 3), this.e.h - 8 - s / 2 - (n < 2 ? s + 6 : 0)];
  }

  update(dt: number) {
    this.litT = Math.max(0, this.litT - dt);
    if (this.mode === "play") return;
    this.t += dt;
    if (this.mode === "pause") {
      if (this.t < 0.9) return;
      if (this.next === "end") {
        this.t = -Infinity;
        this.e.finish(this.hearts);
        return;
      }
      this.mode = "show";
      this.i = 0;
      this.t = 0;
      this.e.refresh();
      return;
    }
    const gap = 0.62 - this.round * 0.06;
    if (this.t < gap) return;
    this.t = 0;
    if (this.i < this.seq.length) this.flash(this.seq[this.i++]);
    else {
      this.mode = "play";
      this.i = 0;
      this.e.refresh();
    }
  }

  private pick(n: number) {
    if (this.mode !== "play") return;
    this.flash(n);
    if (n !== this.seq[this.i]) {
      this.hearts--;
      this.e.sound.sfx("fail");
      this.e.shake(4);
      if (!this.hearts) {
        this.mode = "pause";
        this.t = -Infinity;
        this.e.refresh();
        return this.e.fail();
      }
      this.mode = "pause";
      this.t = 0;
    } else if (++this.i === this.seq.length) {
      this.round++;
      this.mode = "pause";
      this.t = 0;
      this.e.sound.sfx("splash");
      this.e.burst(this.e.w / 2, 40, 16, ["#8bdc4a", "#d6ff9a"]);
      if (this.round === ROUNDS.length) this.next = "end";
      else this.roll();
    }
    this.e.refresh();
  }

  down(x: number, y: number) {
    const s = this.size / 2 + 3;
    for (let n = 0; n < 4; n++) {
      const [tx, ty] = this.tile(n);
      if (Math.abs(tx - x) < s && Math.abs(ty - y) < s) return this.pick(n);
    }
  }

  key(k: string, on: boolean) {
    const n = ["ArrowUp", "ArrowRight", "ArrowLeft", "ArrowDown"].indexOf(k);
    if (on && n >= 0) this.pick(n);
  }

  draw(c: CanvasRenderingContext2D) {
    const top = this.tile(0)[1] - this.size / 2;
    const cx = this.e.w / 2;
    this.e.glow(c, cx, top - 14, 44, 0.5);
    this.e.sprite(c, this.mode === "show" && this.lit >= 0 && this.litT ? "bot1" : "bot0", cx, top - 5);
    for (let n = 0; n < 4; n++) {
      const [x, y] = this.tile(n);
      const s = this.size;
      const on = this.lit === n && this.litT > 0;
      c.fillStyle = "#101c22";
      c.fillRect(x - s / 2, y - s / 2, s, s);
      c.globalAlpha = on ? 1 : this.mode === "play" ? 0.6 : 0.35;
      c.fillStyle = TINT[n];
      c.fillRect(x - s / 2 + 1, y - s / 2 + 1, s - 2, s - 2);
      c.globalAlpha = 1;
      c.fillStyle = "rgba(0,0,0,.28)";
      c.fillRect(x - s / 2 + 1, y + s / 2 - 4, s - 2, 3);
      if (on) this.e.glow(c, x, y, s, 0.7);
      this.e.sprite(c, ITEMS[n], x, y - (on ? 2 : 0), { mid: true, scale: s > 34 ? 2 : 1 });
    }
  }
}
