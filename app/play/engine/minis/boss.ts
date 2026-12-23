import type { SpriteName } from "../atlas";
import { clamp, rnd, type Mini, type MiniEnv } from "./types";

interface Drop { x: number; y: number; vx: number; vy: number; kind: "fake" | "ember"; rot: number }

const HP = 6;
const CHARGE = 3;

/** The Mimic: dodge what only looks like gold, catch what really glows. */
export class Boss implements Mini {
  private hp = HP;
  private hearts = 4;
  private charge = 0;
  private x = 0;
  private want: number | null = null;
  private keyDir = 0;
  private mx = 0;
  private dir = 1;
  private drops: Drop[] = [];
  private t = 0;
  private spit = 1.2;
  private inv = 0;
  private hurtT = 0;
  private spitT = 0;
  private bolt = -1;
  private tongue: { x: number; t: number } | null = null;
  private lash = 5;
  private falls = 0;
  private over = false;
  private emberIn = 2;
  private face = false;
  private px = 0;

  constructor(private e: MiniEnv) {
    this.x = e.w / 2;
    this.mx = e.w / 2;
  }

  hud() {
    return {
      text: this.charge ? `Real light: ${this.charge} of ${CHARGE}` : "Catch embers, dodge fake gold",
      hearts: [this.hearts, 4] as [number, number],
      progress: [HP - this.hp, HP] as [number, number],
    };
  }

  private get floor() {
    return this.e.h - 10;
  }
  private get lid() {
    return Math.min(74, this.e.h * 0.46);
  }

  down(x: number) {
    this.want = x;
  }
  move(x: number) {
    if (this.want !== null) this.want = x;
  }
  up() {
    this.want = null;
  }
  key(k: string, on: boolean) {
    if (k === "ArrowLeft") this.keyDir = on ? -1 : this.keyDir < 0 ? 0 : this.keyDir;
    if (k === "ArrowRight") this.keyDir = on ? 1 : this.keyDir > 0 ? 0 : this.keyDir;
  }

  update(dt: number) {
    const { w } = this.e;
    this.t += dt;
    if (this.over) return;
    this.inv = Math.max(0, this.inv - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.spitT = Math.max(0, this.spitT - dt);
    const rage = 1 + (HP - this.hp) * 0.13;

    this.px = this.x;
    const goal = this.want ?? (this.keyDir ? this.x + this.keyDir * 50 : this.x);
    this.x = clamp(this.x + clamp(goal - this.x, -125 * dt, 125 * dt), 10, w - 10);
    if (Math.abs(this.x - this.px) > 0.2) this.face = this.x < this.px;

    if (!this.tongue && !this.hurtT) {
      this.mx += this.dir * 26 * rage * dt;
      const edge = w > 200 ? 66 : 34;
      if (this.mx < edge) this.dir = 1;
      if (this.mx > w - edge) this.dir = -1;
    }

    this.spit -= dt;
    if (this.spit <= 0 && !this.tongue && !this.hurtT) {
      this.spitT = 0.35;
      this.e.sound.sfx("chomp");
      const n = this.hp > 4 ? 2 : this.hp > 2 ? 3 : 4;
      for (let i = 0; i < n; i++)
        this.drops.push({ x: this.mx, y: this.lid - 18, vx: (i - (n - 1) / 2) * 34 + rnd(-10, 10), vy: rnd(-46, -24), kind: "fake", rot: rnd(0, 6) });
      this.spit = rnd(1.35, 1.8) / rage;
    }
    this.emberIn -= dt;
    if (this.emberIn <= 0) {
      this.emberIn = rnd(1.5, 2.2);
      this.drops.push({ x: rnd(16, w - 16), y: -8, vx: 0, vy: 26, kind: "ember", rot: 0 });
    }
    if (this.hp <= 4) {
      this.lash -= dt;
      if (this.lash <= 0 && !this.tongue) {
        this.tongue = { x: this.x, t: 0 };
        this.lash = rnd(4.5, 6.5) / rage;
        this.e.sound.sfx("wake");
      }
    }
    if (this.tongue) {
      const g = this.tongue;
      const was = g.t;
      g.t += dt;
      this.mx += clamp(g.x - this.mx, -140 * dt, 140 * dt);
      if (was < 0.8 && g.t >= 0.8) {
        this.e.sound.sfx("roar");
        this.e.shake(5);
      }
      if (g.t > 0.8 && g.t < 1.1 && Math.abs(this.x - this.mx) < 13) this.hit();
      if (g.t > 1.3) this.tongue = null;
    }

    for (const d of this.drops) {
      d.vy += (d.kind === "fake" ? 62 * rage : 12) * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += dt * 4;
      if (d.x < 6 || d.x > w - 6) d.vx *= -1;
      const near = Math.abs(d.x - this.x) < (d.kind === "ember" ? 14 : 9) && d.y > this.floor - 27 && d.y < this.floor;
      if (near && d.kind === "ember") {
        d.y = 9999;
        this.charge++;
        this.e.sound.sfx("dust");
        this.e.burst(this.x, this.floor - 20, 8, ["#f6c65b", "#fff3c4"]);
        if (this.charge >= CHARGE && this.bolt < 0) {
          this.charge = 0;
          this.bolt = 0;
          this.e.sound.sfx("cast");
        }
        this.e.refresh();
      } else if (near && this.hit()) d.y = 9999;
    }
    this.drops = this.drops.filter((d) => d.y < this.floor + 4);

    if (this.bolt >= 0) {
      this.bolt += dt * 3.2;
      if (this.bolt >= 1) {
        this.bolt = -1;
        this.hp--;
        this.hurtT = 0.7;
        this.tongue = null;
        this.e.sound.sfx("hit");
        this.e.shake(6);
        this.e.burst(this.mx, this.lid - 22, 22, ["#f6c65b", "#fff3c4", "#c8453a"]);
        this.e.refresh();
        if (this.hp <= 0) {
          this.over = true;
          this.drops = [];
          this.e.sound.sfx("ember");
          this.e.burst(this.mx, this.lid - 20, 60, ["#f6c65b", "#ffb347", "#ffffff"]);
          this.e.finish(this.falls ? 1 : this.hearts >= 3 ? 3 : 2);
        }
      }
    }
  }

  private hit() {
    if (this.inv || this.over) return false;
    this.hearts--;
    this.inv = 1.4;
    this.e.sound.sfx("hurt");
    this.e.shake(5);
    if (!this.hearts) {
      // Knocked down, not out: the damage you did to the Mimic stays.
      this.falls++;
      this.hearts = 4;
      this.inv = 2.6;
      this.drops = [];
      this.tongue = null;
      this.spit = 2.5;
      this.e.sound.sfx("win");
      this.e.burst(this.x, this.floor - 14, 30, ["#ffb347", "#ff7a2f", "#ffe9b0"]);
    }
    this.e.refresh();
    return true;
  }

  draw(c: CanvasRenderingContext2D) {
    const { w } = this.e;
    const f = this.floor;
    c.fillStyle = "#4d4648";
    c.fillRect(0, f - 2, w, 14);
    c.fillStyle = "#6f6562";
    c.fillRect(0, f - 2, w, 2);
    c.fillStyle = "#ffb347";
    c.fillRect(0, f + 3, w, 1);
    if (this.tongue && !this.over) {
      const g = this.tongue;
      if (g.t < 0.8) {
        c.fillStyle = `rgba(232,70,60,${0.14 + 0.14 * Math.sin(g.t * 24)})`;
        c.fillRect(this.mx - 9, this.lid - 10, 18, f - this.lid + 10);
      } else {
        const k = g.t < 1.1 ? 1 : 1 - (g.t - 1.1) / 0.2;
        const len = (f - this.lid + 8) * Math.max(0, k);
        c.fillStyle = "#8f1f26";
        c.fillRect(this.mx - 7, this.lid - 12, 14, len);
        c.fillStyle = "#d8443f";
        c.fillRect(this.mx - 5, this.lid - 12, 10, len - 2);
      }
    }
    let name: SpriteName = Math.floor(this.t * 3) % 2 ? "mim1" : "mim0";
    if (this.over) name = "mim5";
    else if (this.hurtT) name = "mim4";
    else if (this.tongue) name = "mim2";
    else if (this.spitT) name = "mim2";
    this.e.glow(c, this.mx, this.lid - 20, 50, 0.5);
    this.e.sprite(c, name, this.mx + (this.hurtT ? Math.sin(this.t * 60) * 2 : 0), this.lid - (this.over ? 0 : Math.abs(Math.sin(this.t * 5)) * 3));

    for (const d of this.drops) {
      if (d.kind === "ember") {
        this.e.glow(c, d.x, d.y, 16, 0.9);
        this.e.sprite(c, "ember", d.x, d.y, { mid: true });
      } else this.e.sprite(c, "fake", d.x, d.y, { mid: true, rot: d.rot });
    }
    if (this.bolt >= 0) {
      const bx = this.x + (this.mx - this.x) * this.bolt;
      const by = f - 30 + (this.lid - 20 - f + 30) * this.bolt;
      this.e.glow(c, bx, by, 26, 1);
      c.fillStyle = "#fff3c4";
      c.fillRect(bx - 2, by - 2, 5, 5);
    }
    this.e.glow(c, this.x, f - 18, 20 + this.charge * 8, 0.35 + this.charge * 0.2);
    if (this.inv && !this.over && Math.floor(this.t * 14) % 2) return;
    const walk = Math.abs(this.x - this.px) > 0.2;
    const me: SpriteName = this.over ? "cheer" : this.bolt >= 0 ? "cast_back" : walk ? (["ws0", "ws1", "ws2", "ws3"] as const)[Math.floor(this.t * 9) % 4] : "wu1";
    this.e.sprite(c, me, this.x, f, { flip: walk && this.face });
  }
}
