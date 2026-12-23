import { type Mini, type MiniEnv } from "./types";

/*
 * Teach the Golem: the player cannot steer the golem, only place rewards.
 * It always walks to the NEAREST reward and never notices traps.
 * '.' floor  '#' wall  'S' start  'G' goal  'T' trap  'C' loose coin it also likes
 */
export interface Level { map: string[]; gems: number; hint: string }

export const LEVELS: Level[] = [
  {
    map: [".#...G", "##.T..", "......", "..#...", "T..#..", ".S.T#."],
    gems: 1,
    hint: "It walks to the nearest crystal. Put one on the star.",
  },
  {
    map: ["..#.G.", ".T#...", "..#T..", "#.....", "T#...#", "TS..#T"],
    gems: 2,
    hint: "It never sees traps. Lead it around them.",
  },
  {
    map: ["...#G.", ".T...#", "T##...", "..#.C.", "#...T.", "S.T..C"],
    gems: 2,
    hint: "It loves loose coins too, even useless ones.",
  },
  {
    map: [".T#TGC", "....#.", ".##...", "CTT#..", ".#T.#.", "S..T.#"],
    gems: 3,
    hint: "Last lesson. Reward it step by step.",
  },
];

export const N = 6;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Shortest path from a cell to the nearest reward, as a list of cells. */
export function nextPath(map: string[], from: number, rewards: Set<number>): number[] {
  const prev = new Map<number, number>([[from, -1]]);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    if (rewards.has(cur) && cur !== from) {
      const path = [];
      for (let n = cur; n !== from; n = prev.get(n)!) path.push(n);
      return path.reverse();
    }
    const x = cur % N;
    const y = Math.floor(cur / N);
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const n = ny * N + nx;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N || map[ny][nx] === "#" || prev.has(n)) continue;
      prev.set(n, cur);
      q.push(n);
    }
  }
  return [];
}

export const find = (map: string[], ch: string) => {
  const out: number[] = [];
  map.forEach((r, y) => [...r].forEach((k, x) => k === ch && out.push(y * N + x)));
  return out;
};

/** Run the golem without drawing anything. Used to check that levels can be solved. */
export function simulate(map: string[], gems: number[]): "goal" | "trap" | "lost" {
  const rewards = new Set([...gems, ...find(map, "C")]);
  const goal = find(map, "G")[0];
  const traps = new Set(find(map, "T"));
  let at = find(map, "S")[0];
  while (true) {
    const path = nextPath(map, at, rewards);
    if (!path.length) return "lost";
    for (at of path) {
      if (traps.has(at)) return "trap";
      if (at === goal) return "goal";
    }
    rewards.delete(at);
  }
}

export class Golem implements Mini {
  private lv = 0;
  private gems: number[] = [];
  private eaten = new Set<number>();
  private at = 0;
  private path: number[] = [];
  private t = 0;
  private state: "plan" | "run" | "trap" | "lost" | "goal" = "plan";
  private wait = 0;
  private tries = 0;
  private cursor = 14;
  private keys = false;

  constructor(private e: MiniEnv) {
    this.reset();
  }

  private get level() {
    return LEVELS[this.lv];
  }

  private reset() {
    this.at = find(this.level.map, "S")[0];
    this.eaten.clear();
    this.path = [];
    this.state = "plan";
    this.t = 0;
    this.e.refresh();
  }

  hud() {
    const left = this.level.gems - this.gems.length;
    const text =
      this.state === "trap" ? "Ouch! It only looks at rewards, never at traps." :
      this.state === "lost" ? "It ran out of rewards and got confused." :
      this.state === "goal" ? "It learned!" :
      this.state === "run" ? "Watching the golem learn..." :
      left ? `${this.level.hint} Crystals left: ${left}` : "Ready? Let it go!";
    return { text, progress: [this.lv, LEVELS.length] as [number, number] };
  }

  buttons() {
    return this.state === "plan"
      ? [{ id: "clear", label: "Clear" }, { id: "go", label: "Let it go", primary: true }]
      : [];
  }

  press(id: string) {
    if (this.state !== "plan") return;
    if (id === "clear") {
      this.gems = [];
      this.e.sound.sfx("close");
    } else {
      this.tries++;
      this.state = "run";
      this.e.sound.sfx("ember");
    }
    this.e.refresh();
  }

  private get box() {
    const cell = Math.min(20, Math.floor((this.e.w - 8) / N), Math.floor((this.e.h - 30) / N));
    return { cell, x: Math.floor((this.e.w - cell * N) / 2), y: Math.floor((this.e.h - cell * N) / 2) + 8 };
  }

  private toggle(i: number) {
    const ch = this.level.map[Math.floor(i / N)][i % N];
    if (this.state !== "plan" || !".G".includes(ch)) return;
    if (this.gems.includes(i)) this.gems = this.gems.filter((g) => g !== i);
    else if (this.gems.length < this.level.gems) this.gems.push(i);
    else {
      this.e.sound.sfx("close");
      return;
    }
    this.e.sound.sfx("tap");
    this.e.refresh();
  }

  down(px: number, py: number) {
    const { cell, x, y } = this.box;
    const cx = Math.floor((px - x) / cell);
    const cy = Math.floor((py - y) / cell);
    if (cx >= 0 && cy >= 0 && cx < N && cy < N) this.toggle(cy * N + cx);
  }

  key(k: string, on: boolean) {
    if (!on) return;
    this.keys = true;
    const x = this.cursor % N;
    const y = Math.floor(this.cursor / N);
    if (k === "ArrowLeft" && x) this.cursor--;
    else if (k === "ArrowRight" && x < N - 1) this.cursor++;
    else if (k === "ArrowUp" && y) this.cursor -= N;
    else if (k === "ArrowDown" && y < N - 1) this.cursor += N;
    else if (k === " " || k === "Enter") this.toggle(this.cursor);
  }

  update(dt: number) {
    if (this.state === "plan") return;
    if (this.state !== "run") {
      this.wait -= dt;
      if (this.wait > 0) return;
      if (this.state === "goal") {
        if (this.lv === LEVELS.length - 1) {
          this.wait = Infinity;
          this.e.finish(this.tries <= 4 ? 3 : this.tries <= 8 ? 2 : 1);
          return;
        }
        this.lv++;
        this.gems = [];
      }
      this.reset();
      return;
    }
    const map = this.level.map;
    if (!this.path.length) {
      const all = new Set([...this.gems, ...find(map, "C")].filter((g) => !this.eaten.has(g)));
      this.path = nextPath(map, this.at, all);
      if (!this.path.length) return this.end("lost", "fail");
    }
    this.t += dt * 4;
    if (this.t < 1) return;
    this.t = 0;
    this.at = this.path.shift()!;
    this.e.sound.sfx("step");
    const { cell, x, y } = this.box;
    const px = x + (this.at % N) * cell + cell / 2;
    const py = y + Math.floor(this.at / N) * cell + cell / 2;
    const ch = map[Math.floor(this.at / N)][this.at % N];
    if (ch === "T") {
      this.e.shake(5);
      this.e.burst(px, py, 14, ["#9aa39a", "#6c7a5c", "#d8d2bd"]);
      return this.end("trap", "clunk");
    }
    if (!this.path.length) {
      this.eaten.add(this.at);
      this.e.sound.sfx("coin");
      this.e.burst(px, py, 7, ["#8fe4ff", "#ffffff"]);
    }
    if (ch === "G") {
      this.e.burst(px, py, 18, ["#f6c65b", "#fff3c4"]);
      this.end("goal", "win");
    }
  }

  private end(s: "trap" | "lost" | "goal", sound: "clunk" | "fail" | "win") {
    this.state = s;
    this.wait = 1.6;
    this.e.sound.sfx(sound);
    this.e.refresh();
  }

  draw(c: CanvasRenderingContext2D) {
    const { cell, x, y } = this.box;
    c.fillStyle = "#1a2b30";
    c.fillRect(x - 4, y - 4, cell * N + 8, cell * N + 8);
    c.fillStyle = "#e0983c";
    c.fillRect(x - 3, y - 3, cell * N + 6, cell * N + 6);
    this.level.map.forEach((row, r) =>
      [...row].forEach((ch, k) => {
        const i = r * N + k;
        const px = x + k * cell;
        const py = y + r * cell;
        const mx = px + cell / 2;
        const my = py + cell / 2;
        c.fillStyle = ch === "#" ? "#26373a" : (r + k) % 2 ? "#6d655f" : "#756c65";
        c.fillRect(px, py, cell, cell);
        if (ch === "#") {
          c.fillStyle = "#3d5250";
          c.fillRect(px, py, cell, cell - 5);
          c.fillStyle = "#58743f";
          c.fillRect(px + 2, py, cell - 7, 2);
        } else {
          c.fillStyle = "#5c5550";
          c.fillRect(px, py + cell - 1, cell, 1);
          c.fillRect(px + cell - 1, py, 1, cell);
        }
        if (ch === "T") this.e.sprite(c, "trap", mx, my, { mid: true });
        if (ch === "G") {
          this.e.glow(c, mx, my, cell, 0.6);
          this.e.sprite(c, "star", mx, my, { mid: true });
        }
        if (ch === "C" && !this.eaten.has(i)) this.e.sprite(c, "coin", mx, my, { mid: true });
        if (this.gems.includes(i) && !this.eaten.has(i)) {
          this.e.glow(c, mx, my, cell * 0.9, 0.5, true);
          this.e.sprite(c, "gem", mx, my, { mid: true });
        }
        if (this.keys && this.state === "plan" && this.cursor === i) {
          c.strokeStyle = "#fff3c4";
          c.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        }
      }),
    );
    const nx = this.path[0] ?? this.at;
    const lerp = (a: number, b: number) => a + (b - a) * (this.path.length ? this.t : 0);
    const gx = x + (lerp(this.at % N, nx % N) + 0.5) * cell;
    const gy = y + (lerp(Math.floor(this.at / N), Math.floor(nx / N)) + 0.5) * cell;
    this.e.sprite(c, this.state === "run" && this.t > 0.5 ? "gol1" : "gol0", gx, gy, { mid: true, rot: this.state === "trap" ? 0.5 : 0 });
  }
}
