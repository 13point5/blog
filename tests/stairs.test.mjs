import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createActor } from "xstate";

// stairwell.ts imports the renderer beside it without an extension, as the app does
registerHooks({
  resolve(spec, ctx, next) {
    return next(spec.startsWith(".") && !/\.(ts|mjs|js)$/.test(spec) ? spec + ".ts" : spec, ctx);
  },
});
const { stairsMachine, pose, REST, SWING } = await import("../lib/machines/stairs.ts");
const S = await import("../lib/pixel/stairwell.ts");
const R = await import("../lib/pixel/render3d.ts");

const start = (berths = [0, 0, 0, 0, 0]) => createActor(stairsMachine, { input: { berths } }).start();
const tick = (a, n = 1) => { for (let i = 0; i < n; i++) a.send({ type: "TICK" }); };
const ctx = (a) => a.getSnapshot().context;

test("stairs: everything rests, then one flight swings to its other berth and stays there", () => {
  const a = start();
  tick(a, REST - 1);
  assert.equal(a.getSnapshot().value, "resting");
  tick(a);
  assert.equal(a.getSnapshot().value, "swinging");
  const who = ctx(a).moving;
  assert.ok(who >= 0);
  tick(a, SWING - 1);
  assert.equal(a.getSnapshot().value, "swinging");
  tick(a);
  assert.equal(a.getSnapshot().value, "resting");
  assert.equal(ctx(a).berth[who], 1);
  assert.equal(ctx(a).berth.filter((b) => b === 1).length, 1, "nothing else moved");
});

test("stairs: every flight gets a turn, and no flight goes twice running", () => {
  const a = start();
  const turns = [];
  for (let i = 0; i < 10 * (REST + SWING); i++) {
    tick(a);
    const m = ctx(a).moving;
    if (m >= 0 && (ctx(a).frames === 0)) turns.push(m);
  }
  assert.deepEqual([...new Set(turns.slice(0, 5))].sort(), [0, 1, 2, 3, 4]);
  for (let i = 1; i < turns.length; i++) assert.notEqual(turns[i], turns[i - 1]);
});

test("stairs: a flight moves smoothly, never jumping, and only one moves at a time", () => {
  const a = start([0, 1, 0, 0, 1]);
  let before = pose(ctx(a));
  for (let i = 0; i < 6 * (REST + SWING); i++) {
    tick(a);
    const now = pose(ctx(a));
    const moved = now.filter((p, k) => p !== before[k]).length;
    assert.ok(moved <= 1, "two flights moved in one frame");
    now.forEach((p, k) => {
      assert.ok(p >= 0 && p <= 1);
      assert.ok(Math.abs(p - before[k]) < 0.06, `flight ${k} jumped from ${before[k]} to ${p}`);
    });
    before = now;
  }
});

test("stairs: a tap sends that flight at once if nothing is moving", () => {
  const a = start();
  tick(a, 3);
  a.send({ type: "TAP", flight: 3 });
  assert.equal(a.getSnapshot().value, "swinging");
  assert.equal(ctx(a).moving, 3);
});

test("stairs: a tap while one is moving is remembered, and that flight goes next without a rest", () => {
  const a = start();
  tick(a, REST);
  const first = ctx(a).moving;
  const other = (first + 1) % 5;
  tick(a, 10);
  a.send({ type: "TAP", flight: other });
  assert.equal(ctx(a).moving, first, "the one moving carries on");
  tick(a, SWING - 10);
  assert.equal(a.getSnapshot().value, "swinging");
  assert.equal(ctx(a).moving, other);
  assert.equal(ctx(a).berth[first], 1, "and the first one did arrive");
});

test("stairs: a tap that misses every flight sends whichever is next", () => {
  const a = start();
  a.send({ type: "TAP", flight: -1 });
  assert.equal(a.getSnapshot().value, "swinging");
  assert.ok(ctx(a).moving >= 0);
});

/* ---------------------------- the place itself ---------------------------- */

const far = (f, angle) => {
  const { foot, dir } = S.lie(f, angle);
  // the end away from the landing it turns on
  const top = R.add(foot, R.add(R.mul(dir, S.LENGTH), [0, S.RISE, 0]));
  return f.rise > 0 ? top : foot;
};

test("stairwell: at either berth, a flight's far end is at the edge of a landing, at that landing's height", () => {
  const pads = S.landings();
  for (const f of S.FLIGHTS) for (const angle of f.berths) {
    const end = far(f, angle);
    const hit = pads.find(({ corner, y }) => {
      const [cx, cz] = S.AT[corner];
      const dx = Math.abs(end[0] - cx), dz = Math.abs(end[2] - cz);
      // on one edge of the square, at the middle of it
      return Math.abs(y - end[1]) < 1e-9 && Math.abs(Math.max(dx, dz) - S.PAD / 2) < 1e-9 && Math.min(dx, dz) < 1e-9;
    });
    assert.ok(hit, `flight on ${f.corner}${f.y} leads nowhere at ${angle}`);
  }
});

/** Points all over a flight: where it is in plan, and how high the stairs are there. */
const body = (f, angle) => {
  const { foot, dir, across } = S.lie(f, angle);
  const pts = [];
  for (let s = 0; s <= S.LENGTH + 1e-9; s += S.LENGTH / 16) for (let t = -S.WIDTH / 2; t <= S.WIDTH / 2 + 1e-9; t += S.WIDTH / 6) {
    pts.push([foot[0] + dir[0] * s + across[0] * t, foot[1] + (S.RISE * s) / S.LENGTH, foot[2] + dir[2] * s + across[2] * t]);
  }
  return pts;
};
/** Two flights are in each other's way if somewhere one is over the other without room to walk beneath. */
const clash = (a, b) => a.some((p) => b.some((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.3 && Math.abs(p[1] - q[1]) < 2.2));

test("stairwell: no flight is ever in another's way, wherever the others are berthed and all through its swing", () => {
  const at = (f, k) => f.berths[0] + (f.berths[1] - f.berths[0]) * k;
  const berthed = S.FLIGHTS.map((f) => [body(f, at(f, 0)), body(f, at(f, 1))]);
  S.FLIGHTS.forEach((f, i) => {
    for (let k = 0; k <= 1.0001; k += 1 / 12) {
      const me = body(f, at(f, k));
      S.FLIGHTS.forEach((_g, j) => {
        if (j === i) return;
        for (const b of [0, 1]) assert.ok(!clash(me, berthed[j][b]), `flight ${i}, ${Math.round(k * 100)}% through its swing, hits flight ${j} at berth ${b}`);
      });
    }
  });
});

test("stairwell: the picture is drawn in the palette and nothing else", () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const w = S.world(rnd);
  const fr = R.frame(S.W, S.H);
  R.draw(fr, w.cam, w.day, w.fixed);
  S.FLIGHTS.forEach((f, i) => R.draw(fr, w.cam, w.day, S.flightPanels(f, f.berths[S.START[i]], 10 + i * 10)));
  const out = new Uint8ClampedArray(S.W * S.H * 4);
  R.develop(fr, R.lookup(S.PALETTE), out);
  const allowed = new Set(S.PALETTE.map((c) => c.map((v) => Math.round(v * 255)).join(",")));
  const used = new Set();
  for (let i = 0; i < out.length; i += 4) used.add(`${out[i]},${out[i + 1]},${out[i + 2]}`);
  for (const c of used) assert.ok(allowed.has(c), `${c} is not in the palette`);
  assert.ok(used.size > 12, "a picture, not a blank");
  // every flight can be seen, and found again from the pixel it is drawn on
  S.FLIGHTS.forEach((_f, i) => assert.ok(fr.thing.some((t) => t >= 10 + i * 10 && t < 20 + i * 10), `flight ${i} is out of sight`));
});
