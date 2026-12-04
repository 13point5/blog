import { assign, setup } from "xstate";

// Which staircase is swinging, as a state machine. The flights take it in
// turns: one swings from its berth to its other berth, everything rests for a
// moment, and then it is the next one's turn. A tap on a flight sends that
// one next (at once, if nothing is moving).
//
//   resting ──(a pause, or a tap)──▶ swinging ──(arrived)──▶ resting
//
// Time here is counted in frames of the picture, not in milliseconds, so the
// stairs stop when the picture does (off screen, or with motion turned off)
// and every frame can be drawn from the state alone.

/** How many frames everything rests between swings, and how many a swing takes. */
export const REST = 20, SWING = 54;
/** Turns go round the flights in steps of this, so that neighbours do not follow each other. */
const STRIDE = 2;

export type StairsEvent =
  /** the picture has moved on a frame */
  | { type: "TICK" }
  /** somebody tapped a flight (or, with -1, tapped the picture somewhere else) */
  | { type: "TAP"; flight: number };

type Context = {
  /** which of its two berths each flight is at (or, for the one moving, has left) */
  berth: number[];
  /** the flight that is swinging, or -1 */
  moving: number;
  /** frames since this state began */
  frames: number;
  /** whose turn is next */
  next: number;
  /** a flight that was tapped while another was moving, or -1 */
  asked: number;
};

export const stairsMachine = setup({
  types: {
    context: {} as Context,
    events: {} as StairsEvent,
    input: {} as { berths: number[] },
  },
  guards: {
    rested: ({ context }) => context.frames + 1 >= REST,
    arrived: ({ context }) => context.frames + 1 >= SWING,
    asked: ({ context }) => context.asked >= 0,
  },
  actions: {
    wait: assign({ frames: ({ context }) => context.frames + 1 }),
    /** A tap names a flight, or leaves it to the turn order. */
    ask: assign({
      asked: ({ context, event }) =>
        event.type !== "TAP" ? context.asked : event.flight >= 0 && event.flight < context.berth.length ? event.flight : context.next,
    }),
    setOff: assign(({ context }) => {
      const moving = context.asked >= 0 ? context.asked : context.next;
      return { moving, asked: -1, frames: 0, next: (moving + STRIDE) % context.berth.length };
    }),
    arrive: assign(({ context }) => ({
      berth: context.berth.map((b, i) => (i === context.moving ? 1 - b : b)),
      moving: -1,
      frames: 0,
    })),
  },
}).createMachine({
  id: "stairs",
  context: ({ input }) => ({ berth: input.berths, moving: -1, frames: 0, next: 0, asked: -1 }),
  initial: "resting",
  states: {
    resting: {
      // a flight tapped while another was moving goes as soon as that one is home
      always: { guard: "asked", target: "swinging" },
      on: {
        TICK: [{ guard: "rested", target: "swinging" }, { actions: "wait" }],
        TAP: { actions: "ask" },
      },
    },
    swinging: {
      entry: "setOff",
      on: {
        TICK: [{ guard: "arrived", target: "resting", actions: "arrive" }, { actions: "wait" }],
        TAP: { actions: "ask" },
      },
    },
  },
});

/** Smooth away from rest and smooth back into it. */
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Where each flight is between its two berths: 0 at the first, 1 at the second. */
export function pose(context: Context): number[] {
  return context.berth.map((b, i) => (i === context.moving ? b + (1 - 2 * b) * ease(context.frames / SWING) : b));
}
