import assert from "node:assert/strict";
import { test } from "node:test";
import { Grid } from "../app/pixel/grid.ts";
import { height, landscape, animateLake } from "../app/pixel/landscape.ts";
import { roomArt, SceneArt } from "../app/explore/art/room.ts";
import { student } from "../app/explore/art/characters.ts";
import { icons } from "../app/pixel/icons.ts";

test("sprite palettes include every visible pixel", () => {
  const sprites = [...Object.values(icons)];
  for (let v = 0; v <= 2; v++) for (let step = 0; step <= 2; step++) sprites.push(student(v, step));
  for (const {rows, colors} of sprites) {
    for (const code of new Set(rows.join(""))) {
      if (code !== ".") assert.ok(colors[code], "missing color " + code);
    }
  }
});

test("each room is opaque and complete without requesting an image", () => {
  for (const room of ["library", "cellar", "archive"]) {
    const grid = roomArt(room);
    assert.equal(grid.w * grid.h, 384 * 256);
    assert.equal(grid.pixels.includes(0), false);
  }
});

test("a stair turn stays reversible after changing rooms", () => {
  const scene = new SceneArt();
  const render = (room, angle) => {
    scene.paint(room, 4, angle, false);
    return scene.frame.pixels.slice();
  };
  const left = render("library", -1);
  const right = render("library", 1);
  assert.ok(!left.every((c,i) => c === right[i]));
  render("cellar", 1);
  render("archive", 1);
  render("library", 0);
  assert.deepEqual(render("library", -1), left);
});

test("Starfall stays inside the footer on narrow screens", () => {
  const w = 214;
  const scene = landscape(w, true);
  const frame = new Grid(w, height);
  animateLake(scene, frame, 3);
  const base = frame.pixels.slice();
  for (let step = 0; step < 32; step++) {
    animateLake(scene, frame, 3, step / 10);
    assert.deepEqual(frame.pixels.subarray(0, w), base.subarray(0, w));
    for (let i = 0; i < base.length; i += w) {
      assert.equal(frame.pixels[i], base[i]);
      assert.equal(frame.pixels[i + w - 1], base[i + w - 1]);
    }
  }
});

test("Starfall leaves the scene unchanged after the last spark", () => {
  for (const night of [true, false]) {
    const scene = landscape(250, night);
    const frame = new Grid(250, height);
    animateLake(scene, frame, 5);
    const base = frame.pixels.slice();
    animateLake(scene, frame, 5, 1.5);
    assert.ok(!base.every((c,i) => c === frame.pixels[i]));
    animateLake(scene, frame, 5, 4);
    assert.deepEqual(frame.pixels, base);
  }
});
