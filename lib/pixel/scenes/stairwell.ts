import { createActor, type ActorRefFrom } from "xstate";
import type { Scene } from "../engine";
import { copyFrame, develop, draw, frame, lookup, type Frame, type Light, type Lookup } from "../render3d";
import { FLIGHTS, H, PALETTE, START, W, flightPanels, world, type World } from "../stairwell";
import { pose, stairsMachine } from "../../machines/stairs";

// The blog page's picture: a library in a stairwell, its walls all books,
// composed after a watercolour of the moving staircases. The place itself is in ../stairwell.ts
// and is drawn in perspective by ../render3d.ts; whose turn it is to swing is
// lib/machines/stairs.ts. This file keeps the drawing cheap: everything that
// is standing still is drawn once and kept, and only the flight that is
// swinging is drawn again each frame. The first drawing of all is the one
// expensive thing (the code has not got up to speed yet), so it is done a
// little at a time, and the picture appears when it is ready.

/** The number each flight goes by in the picture (see flightPanels): ten apart, from ten. */
const thingOf = (i: number) => 10 + i * 10;

type Kept = {
  light: Light;
  /** the walls, pictures, landings and lanterns, and how many of their panels are drawn so far */
  fixed: Frame;
  done: number;
  /** those, and every flight that is at rest; `of` says which flights and where */
  rest: Frame;
  of: string;
};

type State = {
  stairs: ActorRefFrom<typeof stairsMachine>;
  place: World;
  day?: Kept;
  night?: Kept;
  work: Frame;
  colours: Lookup;
  image: ImageData | null;
  /** what `image` shows, so that a frame in which nothing has moved costs nothing */
  shown: string;
  /** the last frame the machine was told about */
  told: number;
  /** a whole picture has been drawn before, so drawing is quick now */
  warm: boolean;
};

/** Draw more of what stands still, for up to `ms` milliseconds. */
function build(s: State, k: Kept, ms: number) {
  const all = s.place.fixed, began = performance.now();
  while (k.done < all.length && performance.now() - began < ms) {
    draw(k.fixed, s.place.cam, k.light, all.slice(k.done, k.done + 12));
    k.done += 12;
  }
}

export const stairwell: Scene<State> = {
  w: W, h: H, fps: 15, poster: 0,
  alt: "Pixel art of a tall library stairwell seen from above, its walls lined with books from top to bottom and lit by lanterns. Wooden staircases swing slowly from one landing to another.",
  init: () => ({
    stairs: createActor(stairsMachine, { input: { berths: [...START] } }).start(),
    place: world(),
    work: frame(W, H),
    colours: lookup(PALETTE),
    image: null,
    shown: "",
    told: 0,
    warm: false,
  }),
  settled: (s) => s.shown !== "",
  draw(g, f, s, env) {
    for (let n = Math.min(f - s.told, 120); n > 0; n--) s.stairs.send({ type: "TICK" });
    s.told = Math.max(s.told, f);
    const now = s.stairs.getSnapshot().context;

    const mode = env.night ? "night" : "day";
    let kept = s[mode];
    if (!kept) {
      const light = s.place[mode];
      const fixed = frame(W, H);
      for (let i = 0; i < W * H; i++) fixed.rgb.set(light.gloom, i * 3);
      const k: Kept = (kept = s[mode] = { light, fixed, done: 0, rest: frame(W, H), of: "" });
      if (s.warm) build(s, k, Infinity);
      else {
        const more = () => {
          build(s, k, 7);
          if (k.done < s.place.fixed.length) setTimeout(more, 0);
          else s.warm = true;
        };
        more();
      }
    }
    if (kept.done < s.place.fixed.length) return; // still being put together: nothing to show yet

    const of = now.berth.join("") + ":" + now.moving;
    const at = pose(now);
    const angle = (i: number) => FLIGHTS[i].berths[0] + (FLIGHTS[i].berths[1] - FLIGHTS[i].berths[0]) * at[i];
    if (kept.of !== of) {
      copyFrame(kept.fixed, kept.rest);
      FLIGHTS.forEach((fl, i) => { if (i !== now.moving) draw(kept.rest, s.place.cam, kept.light, flightPanels(fl, angle(i), thingOf(i))); });
      kept.of = of;
    }

    const showing = mode + of + ":" + (now.moving < 0 ? 0 : now.frames);
    if (!s.image) s.image = g.ctx.createImageData(W, H);
    if (s.shown !== showing) {
      let from = kept.rest;
      if (now.moving >= 0) {
        copyFrame(kept.rest, s.work);
        draw(s.work, s.place.cam, kept.light, flightPanels(FLIGHTS[now.moving], angle(now.moving), thingOf(now.moving)));
        from = s.work;
      } else copyFrame(kept.rest, s.work); // so that a tap can still be looked up in `work`
      develop(from, s.colours, s.image.data);
      s.shown = showing;
    }
    g.ctx.putImageData(s.image, 0, 0);
  },
  pointer(s, x, y) {
    // which flight is under the finger, if any: the picture remembers what is at each pixel
    const t = s.work.thing[Math.floor(y) * W + Math.floor(x)] ?? 0;
    const flight = t >= 10 && t < 10 + FLIGHTS.length * 10 ? Math.floor((t - 10) / 10) : -1;
    s.stairs.send({ type: "TAP", flight });
    return true;
  },
};
