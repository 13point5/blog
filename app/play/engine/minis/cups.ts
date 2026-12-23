import { type Mini, type MiniEnv } from "./types";

const ROUNDS = [
  { swaps: 4, time: 0.5 },
  { swaps: 6, time: 0.38 },
  { swaps: 8, time: 0.29 },
];

/** Nib's Cauldrons: follow the ember. */
export class Cups implements Mini {
  /** order[slot] = cup id */
  private order = [0, 1, 2];
  private ember = 1;
  private round = 0;
  private hearts = 3;
  private mode: "show" | "mix" | "pick" | "reveal" = "show";
  private t = 0;
  private left = 0;
  private swap: [number, number] = [0, 1];
  private picked = -1;
  private cursor = 1;
  private keys = false;

  constructor(private e: MiniEnv) {
    this.ember = Math.floor(Math.random() * 3);
  }

  hud() {
    const text = { show: "Watch the ember...", mix: "Don't blink!", pick: "Which cauldron?", reveal: "" }[this.mode];
    return {
      text: text || (this.picked === this.ember ? "Bah! Sharp eyes." : "Hee hee! Not that one."),
      hearts: [this.hearts, 3] as [number, number],
      progress: [this.round, ROUNDS.length] as [number, number],
    };
  }

  private slot(i: number): [number, number] {
    const gap = Math.min(44, this.e.w / 3);
    return [this.e.w / 2 + (i - 1) * gap, this.e.h * 0.7];
  }

  private nextSwap() {
    const a = Math.floor(Math.random() * 3);
    const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
    this.swap = [a, b];
    this.t = 0;
    this.left--;
    this.e.sound.sfx("shuffle");
  }

  update(dt: number) {
    this.t += dt;
    if (this.mode === "show" && this.t > 1.7) {
      this.mode = "mix";
      this.left = ROUNDS[this.round].swaps;
      this.e.sound.sfx("clunk");
      this.nextSwap();
      this.e.refresh();
    } else if (this.mode === "mix" && this.t > ROUNDS[this.round].time) {
      const [a, b] = this.swap;
      [this.order[a], this.order[b]] = [this.order[b], this.order[a]];
      if (this.left > 0) this.nextSwap();
      else {
        this.mode = "pick";
        this.e.refresh();
      }
    } else if (this.mode === "reveal" && this.t > 1.5) {
      if (this.picked === this.ember) this.round++;
      if (this.round === ROUNDS.length) {
        this.t = -Infinity;
        return this.e.finish(this.hearts);
      }
      if (!this.hearts) {
        this.t = -Infinity;
        return this.e.fail();
      }
      this.mode = "show";
      this.t = 0;
      this.picked = -1;
      this.e.refresh();
    }
  }

  private choose(slot: number) {
    if (this.mode !== "pick") return;
    this.picked = this.order[slot];
    this.mode = "reveal";
    this.t = 0;
    const [x, y] = this.slot(slot);
    if (this.picked === this.ember) {
      this.e.sound.sfx("win");
      this.e.burst(x, y - 10, 16, ["#f6c65b", "#fff3c4", "#e0702c"]);
    } else {
      this.hearts--;
      this.e.sound.sfx("goblin");
      this.e.shake(3);
    }
    this.e.refresh();
  }

  down(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const [sx, sy] = this.slot(i);
      if (Math.abs(sx - x) < 21 && y > sy - 45 && y < sy + 16) return this.choose(i);
    }
  }

  key(k: string, on: boolean) {
    if (!on) return;
    this.keys = true;
    if (k === "ArrowLeft") this.cursor = Math.max(0, this.cursor - 1);
    else if (k === "ArrowRight") this.cursor = Math.min(2, this.cursor + 1);
    else if (k === " " || k === "Enter") this.choose(this.cursor);
  }

  draw(c: CanvasRenderingContext2D) {
    const { w, h } = this.e;
    const mood = this.mode === "reveal" ? (this.picked === this.ember ? "gob3" : "gob2") : this.mode === "mix" ? "gob1" : "gob0";
    this.e.glow(c, w / 2, h * 0.4, 50, 0.5);
    this.e.sprite(c, mood, w / 2, h * 0.47 + (this.mode === "mix" ? Math.sin(this.t * 20) : 0));
    c.fillStyle = "#4a2c1e";
    c.fillRect(0, h * 0.7 - 8, w, 18);
    c.fillStyle = "#74452a";
    c.fillRect(0, h * 0.7 - 8, w, 3);
    c.fillStyle = "#2c1912";
    c.fillRect(0, h * 0.7 + 10, w, 5);
    const at: { id: number; x: number; y: number }[] = this.order.map((id, i) => {
      const [x, y] = this.slot(i);
      return { id, x, y };
    });
    if (this.mode === "mix") {
      const k = Math.min(1, this.t / ROUNDS[this.round].time);
      const s = k * k * (3 - 2 * k);
      const [a, b] = this.swap;
      const [ax, y] = this.slot(a);
      const [bx] = this.slot(b);
      at[a] = { ...at[a], x: ax + (bx - ax) * s, y: y + Math.sin(k * Math.PI) * 11 };
      at[b] = { ...at[b], x: bx + (ax - bx) * s, y: y - Math.sin(k * Math.PI) * 9 };
    }
    at.sort((p, q) => p.y - q.y);
    for (const { id, x, y } of at) {
      let lift = 0;
      if (this.mode === "show" && id === this.ember) lift = this.t < 1.3 ? Math.min(1, this.t * 4) : Math.max(0, 1 - (this.t - 1.3) * 4);
      if (this.mode === "reveal" && (id === this.picked || id === this.ember)) lift = Math.min(1, this.t * 5);
      if (lift && id === this.ember) {
        this.e.glow(c, x, y - 6, 24, lift);
        this.e.sprite(c, "ember", x, y + 1);
      }
      this.e.sprite(c, "cup", x, y + 3 - lift * 24);
    }
    if (this.keys && this.mode === "pick") {
      const [x, y] = this.slot(this.cursor);
      c.fillStyle = "#fff3c4";
      c.fillRect(x - 3, y - 34, 6, 2);
      c.fillRect(x - 1, y - 32, 2, 2);
    }
  }
}
