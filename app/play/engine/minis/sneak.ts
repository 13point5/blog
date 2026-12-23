import { type Mini, type MiniEnv } from "./types";

const PATH: [number, number][] = [[104, 108], [130, 122], [168, 126], [196, 122], [205, 112], [240, 114], [246, 100]];
const LEN = PATH.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]), 0);
const HALF = 0.5;

/** Dragon Steps: hold to sneak, let go when the snoring stops. */
export class Sneak implements Mini {
  world = true;
  private d = 0;
  private hold = false;
  private hearts = 3;
  private mode: "sleep" | "stir" | "awake" | "caught" = "sleep";
  private t = 0;
  private until = 2.2;
  private step = 0;
  private clock = 0;
  private over = false;

  constructor(private e: MiniEnv) {}

  hud() {
    return {
      text: { sleep: "Hold to sneak", stir: "It's stirring... let go!", awake: "Don't move!", caught: "Hot! Hot! Hot!" }[this.mode],
      hearts: [this.hearts, 3] as [number, number],
      progress: [Math.floor(this.d * 10), 10] as [number, number],
    };
  }

  private pos(): [number, number] {
    let left = this.d * LEN;
    for (let i = 1; i < PATH.length; i++) {
      const [ax, ay] = PATH[i - 1];
      const [bx, by] = PATH[i];
      const l = Math.hypot(bx - ax, by - ay);
      if (left <= l) return [ax + ((bx - ax) * left) / l, ay + ((by - ay) * left) / l];
      left -= l;
    }
    return PATH[PATH.length - 1];
  }

  focus() {
    const [x, y] = this.pos();
    // Lean the camera toward the dragon so its eye stays in view on phones.
    return [x * 0.45 + 186 * 0.55, y - 20] as [number, number];
  }

  down() {
    this.hold = true;
  }
  up() {
    this.hold = false;
  }
  key(k: string, on: boolean) {
    if (k === " " || k === "Enter" || k === "ArrowRight") this.hold = on;
  }

  update(dt: number) {
    this.clock += dt;
    if (this.over) return;
    this.t += dt;
    if (this.mode === "caught") {
      if (this.t > 1.3) {
        if (!this.hearts) {
          this.over = true;
          return this.e.fail();
        }
        this.d = this.d >= HALF ? HALF : 0;
        this.hold = false;
        this.set("sleep", 2);
      }
      return;
    }
    if (this.t > this.until) {
      if (this.mode === "sleep") {
        this.e.sound.sfx("wake");
        this.set("stir", 0.62 - this.d * 0.12);
      } else if (this.mode === "stir") this.set("awake", 0.9 + Math.random() * 0.8);
      else this.set("sleep", 1.1 + Math.random() * 1.7);
    }
    if (!this.hold) return;
    if (this.mode === "awake") {
      // A short grace period so a late finger is not punished.
      if (this.t < 0.16) return;
      this.hearts--;
      this.e.sound.sfx("roar");
      this.e.shake(8);
      const [x, y] = this.pos();
      this.e.burst(x, y - 12, 26, ["#ffb347", "#ff7a2f", "#ffe9b0", "#c8453a"]);
      return this.set("caught", 9);
    }
    const old = Math.floor(this.d * 10);
    this.d = Math.min(1, this.d + (dt * 24) / LEN);
    this.step += dt;
    if (this.step > 0.28) {
      this.step = 0;
      this.e.sound.sfx("step");
    }
    if (Math.floor(this.d * 10) !== old) this.e.refresh();
    if (this.d >= 1) {
      this.over = true;
      this.e.finish(this.hearts);
    }
  }

  private set(m: Sneak["mode"], until: number) {
    this.mode = m;
    this.t = 0;
    this.until = until;
    this.e.refresh();
  }

  under(c: CanvasRenderingContext2D) {
    const eye = this.e.image("dragon_awake");
    if (eye && (this.mode === "awake" || this.mode === "caught")) c.drawImage(eye, 146, 40);
  }

  draw(c: CanvasRenderingContext2D) {
    if (this.mode === "awake" || this.mode === "caught") {
      this.e.glow(c, 181, 73, 22, 0.8);
    } else if (this.mode === "sleep") {
      for (let i = 0; i < 3; i++) {
        const k = (this.clock * 0.45 + i / 3) % 1;
        const x = Math.round(164 - k * 12 + Math.sin(k * 7) * 3);
        const y = Math.round(74 - k * 34);
        const s = 2 + Math.round(k * 3);
        c.globalAlpha = 1 - k;
        c.fillStyle = "#e6f3ee";
        c.fillRect(x, y, s, 1);
        for (let j = 1; j < s; j++) c.fillRect(x + s - 1 - j, y + j, 1, 1);
        c.fillRect(x, y + s, s, 1);
        c.globalAlpha = 1;
      }
    } else {
      c.fillStyle = "#ffd75e";
      c.fillRect(180, 40, 3, 9);
      c.fillRect(180, 51, 3, 3);
    }
    // Path hint
    c.fillStyle = "rgba(255,233,176,.4)";
    for (let k = this.d + 0.04; k < 1; k += 0.05) {
      const keep = this.d;
      this.d = k;
      const [px, py] = this.pos();
      this.d = keep;
      c.fillRect(Math.round(px), Math.round(py), 2, 1);
    }
    const [x, y] = this.pos();
    this.e.glow(c, x + 8, y - 20, 24, 0.5);
    const still = !this.hold || this.mode === "awake";
    const name = this.mode === "caught" ? "hurt" : this.over ? "cheer" : still ? "freeze" : "sneak";
    this.e.sprite(c, name, x, y - (name === "sneak" && this.step > 0.14 ? 1 : 0));
  }
}
