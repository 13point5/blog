import { distance, flanks, floorPoint, landmarks, spots, walkingPath, type Point, type Room, type Target, type Wing } from "./map";
import { landing, step } from "./staircase";
import { canvasWriter } from "../pixel/grid";
import { drawPlayer } from "./art/characters";
import { SceneArt } from "./art/room";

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
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
const ease = (t: number) => t * t * (3 - 2 * t);

export class World {
  private art = new SceneArt();
  private paint: () => void;
  mirrorAwake = false;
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
  private position = "";

  constructor(
    private scene: HTMLDivElement,
    canvas: HTMLCanvasElement,
    private events: Events
  ) {
    this.paint = canvasWriter(canvas, this.art.frame);
    this.resize = new ResizeObserver(([entry]) => {
      this.viewport = entry.contentRect;
      this.camera(true);
    });
    this.resize.observe(scene.parentElement!);
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    window.addEventListener("blur", this.release);
    this.reduced.addEventListener("change", this.wake);
    this.wake();
  }

  // No idle frames behind dialogs or when motion is turned off.
  private wake = () => {
    if (this.paused || this.frame) return;
    this.last = performance.now() - 16;
    this.frame = requestAnimationFrame(this.tick);
  };

  destroy() {
    this.resize.disconnect();
    this.reduced.removeEventListener("change", this.wake);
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
      this.wake();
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
    if (paused) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    } else this.wake();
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
    const transform = `translate(${Math.round(this.cameraX)}px,${Math.round(top)}px) scale(${scale})`;
    if (this.position === this.room + transform) return;
    this.position = this.room + transform;
    this.scene.style.transform = transform;
    const [a,b] = flanks[this.room];
    const field = this.scene.parentElement!;
    field.toggleAttribute("data-left", this.cameraX + spots[a[0]].x*scale < 18);
    field.toggleAttribute("data-right", this.cameraX + spots[b[0]].x*scale > width-18);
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
    this.wake();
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
    this.wake();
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

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.min((now - this.last) / 1000, 0.1);
    const idle = !this.motion && !this.keys.size && !this.path.length;
    if (dt < (idle ? 0.078 : 0.015)) return;
    this.last = now;
    if (this.paused || document.hidden) return;
    if (!this.motion) this.move(dt);
    this.time += dt;
    this.elapsed += dt;
    const { art, motion } = this;
    const duration = this.reduced.matches ? 0.15 :
      motion?.type === "turn" ? 1.05 : motion?.type === "climb" ? 1.18 : 0.61;
    const progress = clamp(this.elapsed / duration, 1);
    const t = this.reduced.matches ? 1 : ease(progress);
    let angle = this.wing === "archive" ? 1 : -1;
    let focusX = this.player.x;
    const time = this.reduced.matches ? 0 : this.time;
    const magic = motion?.type === "turn" || motion?.type === "spell";
    if (motion?.type === "turn") angle *= 1 - t * 2;
    let pos = this.player;
    const climbing = motion?.type === "climb" && !this.reduced.matches;
    if (climbing) {
      this.facing = { x: 0, y: -1 };
      this.stride += dt;
      pos = step(angle, Math.max(0, progress * 18 - 2));
      pos.y += Math.max(0, 1 - progress * 9) * (this.player.y - landing.y);
      focusX = pos.x;
    }
    let tip = pos;
    const player = () => {
      tip = drawPlayer(art.frame,pos,this.facing,this.stride,time,magic);
    };
    art.paint(this.room, time, angle, this.mirrorAwake, climbing ? player : undefined);
    art.actors(pos.y, time, () => { if (!climbing) player(); });
    if (magic) {
      const target = motion.type === "turn" ? step(angle,16) : motion.target;
      art.cast(tip, target, progress, this.reduced.matches);
    }
    this.paint();
    this.camera(false, focusX);
    if (idle && this.reduced.matches) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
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
