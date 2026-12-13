import assert from "node:assert/strict";
import { test } from "node:test";
import { articleHeadings } from "../lib/article-headings.ts";
import { distance, emptyQuest, floorPoint, landmarks, pageCount, spots, walkingPath } from "../app/explore/map.ts";
import { landing, step } from "../app/explore/staircase.ts";

test("the reader derives unique fragments from the rendered outline", () => {
  const text = (value) => ({ type: "text", value });
  const element = (tagName, ...children) => ({ type: "element", tagName, properties: {}, children });
  const nodes = [
    element("h1", text("6. Reward "), element("em", text("Hacking"))),
    element("h3", text("Results")),
    element("pre", element("code", text("# This is code, not a heading"))),
    element("h1", text("Results")),
    element("h2", text("Top")),
    element("h2", text("筆記")),
    element("h2", text("Contents")),
  ];
  const sections = [];
  articleHeadings(sections)({ type: "root", children: nodes });
  assert.deepEqual(sections.map(({ id }) => id),
    ["6-reward-hacking", "results", "results-2", "top-2", "筆記", "contents-2"]);
  assert.deepEqual(sections.map(({ depth }) => depth), [0, 1, 0, 1, 1, 1]);
  assert.deepEqual(nodes.map(({ tagName }) => tagName), ["h2", "h3", "pre", "h2", "h3", "h3", "h3"]);
});

test("all destinations have a walkable path from every other destination", () => {
  for (const [room, targets] of Object.entries(landmarks)) {
    const points = targets.map((name) => spots[name].stand);
    if (room === "library") points.push({ x: 977, y: 842 }, { x: 977, y: 690 });
    for (const from of points) {
      for (const to of points) {
        const path = walkingPath(room, from, to);
        assert.deepEqual(path.at(-1), to);
        let start = from;
        for (const end of path) {
          const count = Math.ceil(distance(start, end) / 4);
          for (let i = 0; i < count; i++) {
            const point = {
              x: start.x + (end.x - start.x) * i / count,
              y: start.y + (end.y - start.y) * i / count,
            };
            assert.ok(distance(point, floorPoint(room, point)) < 1,
              `Blocked path in ${room} at ${point.x}, ${point.y}`);
          }
          start = end;
        }
      }
    }
  }
});

test("the stair pivots at its foot and reaches both archways", () => {
  for (const turn of [-1, -0.5, 0, 0.5, 1]) assert.deepEqual(step(turn, 0), landing);
  assert.ok(Math.abs(step(-1, 16).x - spots.cellar.x) < 2);
  assert.ok(Math.abs(step(1, 16).x - spots.archive.x) < 2);
});

test("ingredients and clues count only after completing their spells", () => {
  const partial = { ...emptyQuest, flower: true, crystal: true, stars: true };
  assert.equal(pageCount(partial), 0);
  assert.equal(pageCount({ ...partial, desk: true }), 1);
  assert.equal(pageCount({ ...partial, desk: true, potion: true, role: "Writer" }), 3);
});
