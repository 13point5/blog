import type { SpriteName } from "../atlas";
import type { Sound } from "../audio";

export interface DrawOpts {
  flip?: boolean;
  alpha?: number;
  /** Anchor at the middle instead of bottom-centre. */
  mid?: boolean;
  scale?: number;
  rot?: number;
}

export interface MiniEnv {
  /** Size of the visible stage in game pixels. Changes when the phone rotates. */
  readonly w: number;
  readonly h: number;
  sound: Sound;
  calm: boolean;
  sprite(c: CanvasRenderingContext2D, name: SpriteName, x: number, y: number, o?: DrawOpts): void;
  image(name: string): HTMLImageElement | undefined;
  glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, cold?: boolean): void;
  burst(x: number, y: number, n: number, colors: string[]): void;
  shake(n: number): void;
  finish(stars: number): void;
  fail(): void;
  /** Tell the interface that hearts, progress or buttons changed. */
  refresh(): void;
}

export interface MiniHud {
  text: string;
  hearts?: [number, number];
  progress?: [number, number];
  time?: number;
}

export interface MiniButton {
  id: string;
  label: string;
  primary?: boolean;
}

export interface Mini {
  /** Drawn inside the room (camera follows focus) instead of on the dimmed stage. */
  world?: boolean;
  focus?(): [number, number];
  hud(): MiniHud;
  buttons?(): MiniButton[];
  press?(id: string): void;
  update(dt: number): void;
  draw(c: CanvasRenderingContext2D): void;
  /** Changes to the room painting itself, drawn before the night falls on it. */
  under?(c: CanvasRenderingContext2D): void;
  down?(x: number, y: number): void;
  move?(x: number, y: number): void;
  up?(): void;
  /** Space, Enter or arrow keys. */
  key?(k: string, on: boolean): void;
}

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
