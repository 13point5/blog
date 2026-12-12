import { distance, floorPoint, landmarks, spots, walkingPath, type Point, type Room, type Target, type Wing } from "./map";
import { Staircase, landing, step } from "./staircase";

export const directions: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
};
const movementKeys: Record<string, string> = { a: "ArrowLeft", d: "ArrowRight", w: "ArrowUp", s: "ArrowDown" };

type Motion =
  | { type: "turn"; next: Wing; climb: boolean }
  | { type: "climb" }
  | { type: "spell"; target: Point; object?: Target };

export type View = {
  room: Room;
  wing: Wing;
  nearby?: Target;
  busy: boolean;
};

type Events = {
  view: (view: View) => void;
  inspect: (target: Target) => void;
  sound: (name: "turn" | "spell" | "door") => void;
};

const start = { x: 768, y: 860 };
const speed = 425;
const sprite = "/game/mage.png";
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
const ease = (t: number) => t * t * (3 - 2 * t);

export class World {
  private ctx: CanvasRenderingContext2D;
  private mage = new Image();
  private stairs = new Staircase();
  private room: Room = "library";
  private wing: Wing = "cellar";
  private player = { ...start };
  private facing = { x: 0, y: 1 };
  private keys = new Map<string, { held: boolean; remaining: number }>();
  private path: Point[] = [];
  private destination?: Target;
  private nearby?: Target;
  private motion?: Motion;
  private time = 0;
  private elapsed = 0;
  private last = 0;
  private stride = 0;
  private frame = 0;
  private paused = false;
  private reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  private viewport = { width: 0, height: 0 };
  private resize: ResizeObserver;
  private cameraX = 0;

  constructor(
    private scene: HTMLDivElement,
    canvas: HTMLCanvasElement,
    private events: Events
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.ctx.imageSmoothingEnabled = false;
    this.mage.src = sprite;
    this.resize = new ResizeObserver(([entry]) => {
      this.viewport = entry.contentRect;
      this.camera(true);
    });
    this.resize.observe(scene.parentElement!);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    window.addEventListener("blur", this.release);
    this.frame = requestAnimationFrame(this.tick);
  }

  destroy() {
    this.resize.disconnect();
    cancelAnimationFrame(this.frame);
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    window.removeEventListener("blur", this.release);
  }

  private keyDown = (event: KeyboardEvent) => {
    if (this.paused || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const arrow = movementKeys[key] || key;
    if (Object.hasOwn(directions, arrow)) {
      event.preventDefault();
      if (!event.repeat) this.hold(arrow);
    } else if (key === "e" || key === " ") {
      if (key === " " && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible")) return;
      event.preventDefault();
      if (!event.repeat) this.act(key === " ");
    }
  };

  private keyUp = (event: KeyboardEvent) => {
    this.release(movementKeys[event.key.toLowerCase()] || event.key);
  };

  hold(arrow: string) {
    if (!this.paused && !this.motion) {
      this.path = [];
      this.destination = undefined;
      // A quick tap can start and end between frames. Always take one step.
      this.keys.set(arrow, { held: true, remaining: 0.075 });
    }
  }

  release = (key?: string | Event) => {
    if (typeof key !== "string") return this.keys.clear();
    const state = this.keys.get(key);
    if (state) state.held = false;
  };

  pause(paused: boolean) {
    this.paused = paused;
    this.release();
  }

  private notify() {
    this.events.view({ room: this.room, wing: this.wing, nearby: this.nearby, busy: !!this.motion });
  }

  private camera(immediate = false, focusX = this.player.x) {
    const { width, height } = this.viewport;
    if (!height) return;
    const scale = Math.max(height / 1024, Math.min(width / 1536, height / 825));
    const dx = width - 1536 * scale;
    const left = dx > 0 ? dx / 2 : -clamp(focusX * scale - width / 2, -dx);
    this.cameraX += (left - this.cameraX) * (immediate || this.reduced.matches ? 1 : 0.24);
    const top = (height - 1024 * scale) * 0.76;
    this.scene.style.transform = `translate(${Math.round(this.cameraX)}px,${Math.round(top)}px) scale(${scale})`;
  }

  private changeRoom(next: Room) {
    this.room = next;
    this.player = { ...start, y: next === "library" ? 801 : 680 };
    this.facing = { x: 0, y: next === "library" ? 1 : -1 };
    this.nearby = undefined;
    this.camera(true);
    this.events.sound("door");
    this.notify();
  }

  walk(point: Point, target?: Target) {
    if (this.paused || this.motion) return;
    this.release();
    this.path = walkingPath(this.room, this.player, point);
    this.destination = target;
  }

  visit(target: Target) {
    if (!landmarks[this.room].includes(target)) return;
    const stair = target === "archive" || target === "cellar";
    this.walk(stair ? spots.stairs.stand : spots[target].stand, target);
  }

  act(cast: boolean) {
    if (this.paused || this.motion) return;
    if (cast && this.nearby !== "stairs") {
      this.path = [];
      this.destination = undefined;
      this.begin({ type: "spell", target: {
        x: Math.max(50, Math.min(1486, this.player.x + 300 * this.facing.x)),
        y: Math.min(930, this.player.y - 64 + 300 * this.facing.y),
      } });
    } else if (this.nearby) {
      this.visit(this.nearby === "stairs" && !cast ? this.wing : this.nearby);
    }
  }

  private begin(motion: Motion) {
    this.motion = motion;
    this.elapsed = 0;
    this.stride = 0;
    this.release();
    if (motion.type === "turn") this.facing = { x: 0, y: -1 };
    if (motion.type !== "climb") this.events.sound(motion.type);
    this.notify();
  }

  private arrive(target: Target) {
    this.destination = undefined;
    if (target === "return") {
      this.changeRoom("library");
    } else if (target === "stairs") {
      this.begin({ type: "turn", next: this.wing === "cellar" ? "archive" : "cellar", climb: false });
    } else if (target === "archive" || target === "cellar") {
      if (target === this.wing) this.begin({ type: "climb" });
      else this.begin({ type: "turn", next: target, climb: true });
    } else {
      this.face(spots[target].x - this.player.x, spots[target].y - this.player.y + 90);
      if (target === "pip") this.events.inspect(target);
      else this.begin({ type: "spell", target: spots[target], object: target });
    }
  }

  private face(x: number, y: number) {
    this.facing = Math.abs(x) > Math.abs(y)
      ? { x: Math.sign(x), y: 0 }
      : { x: 0, y: Math.sign(y) || -1 };
  }

  private move(dt: number) {
    let dx = 0, dy = 0;
    const next = this.path[0];
    if (next) {
      dx = next.x - this.player.x;
      dy = next.y - this.player.y;
    } else {
      for (const [key, state] of this.keys) {
        if (!state.held && state.remaining <= 0) {
          this.keys.delete(key);
          continue;
        }
        state.remaining -= dt;
        dx += directions[key].x;
        dy += directions[key].y;
      }
    }

    const length = Math.hypot(dx, dy);
    const travel = speed * dt;
    if (next && length <= travel) {
      this.player = this.path.shift()!;
      if (!this.path.length && this.destination) this.arrive(this.destination);
    } else if (length) {
      this.face(dx, dy);
      const x = this.player.x + travel * dx / length;
      const y = this.player.y + travel * dy / length;
      const moved = floorPoint(this.room, { x, y });
      // Slide along the cabinets without jumping out of an aisle.
      if (Math.abs(moved.y - this.player.y) > travel + 1) {
        const slide = dy ? y : this.player.y + Math.sign(moved.y - y) * travel;
        this.player = floorPoint(this.room, { x: this.player.x, y: slide });
      } else {
        this.player = moved;
      }
      this.stride += dt;
    } else {
      this.stride = 0;
    }

    let nearest: Target | undefined;
    let closest = 165;
    for (const id of landmarks[this.room]) {
      const d = distance(this.player, spots[id].stand);
      if (id === "stairs" && this.player.y > 826) continue;
      if (d < closest) {
        nearest = id;
        closest = d;
      }
    }
    if (nearest !== this.nearby) {
      this.nearby = nearest;
      this.notify();
    }
  }

  private drawPlayer(player: Point, size = 1) {
    const { ctx, facing } = this;
    if (!this.mage.naturalWidth) return;
    const spriteFrame = this.stride ? [0, 1, 2, 1][Math.floor(this.stride * 10) % 4] : 1;
    const row = facing.y === 1 ? 0 : facing.x === 0 ? 2 : 1;
    const bob = spriteFrame !== 1 && !this.reduced.matches ? -4 : 0;
    ctx.save();
    ctx.translate(Math.round(player.x), Math.round(player.y));
    ctx.scale(facing.x < 0 ? -size : size, size);
    ctx.fillStyle = "#100a1e88";
    ctx.beginPath();
    ctx.ellipse(0, -2, 39, 11, 0, 0, 2 * Math.PI);
    ctx.fill();
    // Walk cycles are arranged front, side, back in the sprite atlas.
    ctx.drawImage(this.mage, [58, 254, 451][spriteFrame], [27, 224, 421][row],
      120, 176, -45, -124 + bob, 90, 130);
    ctx.restore();
  }

  private magic(from: Point, to: Point, progress: number) {
    const ctx = this.ctx;
    const color = { library: "#ffd26e", cellar: "#63ffd0", archive: "#c9acff" }[this.room];
    const flight = this.reduced.matches ? 1 : Math.min(1, progress * 1.5);
    const burst = this.reduced.matches ? 0.4 : Math.max(0, progress * 3 - 2);
    const arc = (t: number) => ({
      x: Math.round(from.x + (to.x - from.x) * t),
      y: Math.round(from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 64),
    });
    const { x, y } = arc(flight);
    ctx.save();
    const halo = ctx.createRadialGradient(x, y, 1, x, y, 86);
    halo.addColorStop(0, color);
    halo.addColorStop(1, color + "00");
    ctx.fillStyle = halo;
    ctx.fillRect(x - 86, y - 86, 172, 172);
    if (!this.reduced.matches) {
      for (let i = 0; i < 24; i++) {
        const head = flight - i * 0.014;
        if (head < 0) break;
        const point = arc(head);
        const spread = i * 0.74;
        ctx.globalAlpha = (1 - i / 24) * (1 - burst);
        ctx.fillStyle = i % 3 ? color : "#fffde1";
        ctx.fillRect(point.x + spread * Math.sin(i * 8), point.y + spread * Math.cos(i * 7), 7, 7);
      }
    }
    ctx.globalAlpha = 1 - burst * 0.9;
    for (let i = 0; i < 22; i++) {
      const radius = (1 + i % 5) * (3 + burst * 22);
      const angle = i * 2.4 + progress * 3;
      ctx.fillStyle = i % 2 ? "#ffffea" : color;
      ctx.fillRect(x + radius * Math.sin(angle), y + radius * Math.cos(angle), 5, 5);
    }
    ctx.fillStyle = "#fffde6";
    ctx.fillRect(x - 19, y - 2, 38, 4);
    ctx.fillRect(x - 2, y - 19, 4, 38);
    ctx.fillRect(x - 8, y - 8, 16, 16);
    ctx.restore();
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.min((now - this.last) / 1000, 0.07);
    const idle = !this.motion && !this.keys.size && !this.path.length;
    if (dt < (idle ? 0.04 : 0.015)) return;
    this.last = now;
    if (this.paused || document.hidden) return;
    if (!this.motion) this.move(dt);
    this.time += dt;
    this.elapsed += dt;
    const { ctx, motion } = this;
    const duration = this.reduced.matches ? 0.15 :
      motion?.type === "turn" ? 1.05 : motion?.type === "climb" ? 1.18 : 0.61;
    const progress = clamp(this.elapsed / duration, 1);
    const t = this.reduced.matches ? 1 : ease(progress);
    let angle = this.wing === "archive" ? 1 : -1;
    let focusX = this.player.x;
    ctx.clearRect(0, 0, 1536, 1024);
    if (this.room === "library") {
      if (motion?.type === "turn") angle *= 1 - t * 2;
      this.scene.toggleAttribute("data-in-front", this.player.y > 790);
      this.stairs.draw(ctx, angle);
    }

    if (motion?.type === "climb" && !this.reduced.matches) {
      this.facing = { x: 0, y: -1 };
      this.stride += dt;
      const point = step(angle, Math.max(0, progress * 18 - 2));
      point.y += Math.max(0, 1 - progress * 9) * (this.player.y - landing.y);
      focusX = point.x;
      this.drawPlayer(point, 1 - progress * 0.35);
    } else {
      this.drawPlayer(this.player);
    }
    if (motion?.type === "turn" || motion?.type === "spell") {
      const from = {
        x: this.player.x + (this.facing.x || -this.facing.y) * 33,
        y: this.player.y - 66,
      };
      const target = motion.type === "turn" ? step(angle, 16) : motion.target;
      this.magic(from, target, progress);
    }
    if (!this.reduced.matches) {
      for (let i = 1; i < 56; i++) {
        const x = (i * 523) % 1536 + 21 * Math.sin(this.time + i * 23);
        const y = 980 - (this.time * 15 + i * 127) % 900;
        ctx.fillStyle = (Math.sin(this.time * 2 + i) > 0.5) ? "#ffe28cbb" : "#ffe28c38";
        ctx.fillRect(x, y, i % 3 + 1, i % 3 + 1);
      }
    }
    this.camera(false, focusX);
    if (!motion || progress < 1) return;
    this.motion = undefined;
    if (motion.type === "turn") {
      this.wing = motion.next;
      if (motion.climb) this.begin({ type: "climb" });
    } else if (motion.type === "climb") {
      this.changeRoom(this.wing);
    } else if (motion.object) {
      this.events.inspect(motion.object);
    }
    this.notify();
  };
}
