import { test } from "node:test";
import assert from "node:assert/strict";
import { asMarkdown, fromMarkdown, listDrafts, newDraft, removeDraft, restoreDrafts, saveDraft, slugify } from "../app/editor/drafts.ts";
import { format } from "../app/editor/format.ts";

class MemoryStorage {
  entries = new Map();
  get length() { return this.entries.size; }
  key(i) { return [...this.entries.keys()][i]; }
  getItem(k) { return this.entries.get(k) ?? null; }
  setItem(k, v) { this.entries.set(k, v); }
  removeItem(k) { this.entries.delete(k); }
}

test("drafts survive a round trip through Markdown, marked private by default", () => {
  const draft = newDraft({
    title: 'How I think about “quality” in RL data',
    summary: 'A "better" reward\n---\ndraft: false',
    body: "## Problem\n\nCheck {braces} and `inline` code.\n\n",
    date: "2026-12-12",
  });
  const markdown = asMarkdown(draft);
  assert.deepEqual(markdown.match(/^draft: .*$/gm), ["draft: true"]);
  const back = fromMarkdown(markdown.replaceAll("\n", "\r\n"), "rl-data-quality.md");
  assert.equal(back.slug, "rl-data-quality");
  for (const field of ["title", "summary", "body", "date"]) assert.equal(back[field], draft[field]);
  assert.equal(slugify("../Écrire × 筆記"), "écrire-筆記");
  assert.equal(fromMarkdown("# Title\n\nNote", "sample.md").body, "Note");
});

test("a stale tab cannot overwrite or delete a newer edit", () => {
  const db = new MemoryStorage();
  db.setItem("theme", "light");
  db.setItem("sriraam.draft.v1.faulty", "{");
  const first = saveDraft(db, newDraft({ title: "GDpx", body: "First idea" }));
  const latest = saveDraft(db, { ...first, body: "First tab" });
  const second = saveDraft(db, { ...first, body: "Second tab" });
  assert.notEqual(second.id, latest.id);
  assert.deepEqual(listDrafts(db).map(d => d.body).sort(), ["First tab", "Second tab"]);
  assert.ok(!removeDraft(db, first));
  assert.ok(removeDraft(db, latest));
  assert.deepEqual(listDrafts(db), [second]);
  assert.equal(db.getItem("theme"), "light");
});

test("restore preserves local edits and skips repeated imports", () => {
  const db = new MemoryStorage();
  const original = saveDraft(db, newDraft({title: "Original", body: "A"}));
  const remote = { ...original, body: "Remote changes", revision: crypto.randomUUID() };
  assert.equal(restoreDrafts(db, [original, remote]), 1);
  assert.equal(restoreDrafts(db, [original, remote]), 0);
  assert.throws(() => restoreDrafts(db, [remote, {title: "Broken data"}]));
  assert.deepEqual(listDrafts(db).map(item => item.body).sort(), ["A", "Remote changes"]);
});

test("Markdown commands keep the selection and can be toggled", () => {
  const result = format("Try this", 4, 8, "bold");
  assert.deepEqual(result, { start: 4, end: 8, insert: "**this**", from: 6, to: 10 });
  const undo = format("Try **this**", result.from, result.to, "bold");
  assert.equal(undo.insert, "this");
  const link = format("Research", 0, 8, "link");
  assert.equal(link.insert.slice(link.from, link.to), "https://");
  assert.equal(format("a\nb", 0, 3, "list").insert, "- a\n- b");
});
