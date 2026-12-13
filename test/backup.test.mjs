import { test } from "node:test";
import assert from "node:assert/strict";
import { BlobPreconditionFailedError } from "@vercel/blob";
import { backupHandler } from "../lib/backup.mjs";
import { newDraft, isDraft } from "../app/editor/drafts.ts";

const env = { DRAFTS_SECRET: crypto.randomUUID(), BLOB_READ_WRITE_TOKEN: "test-only" };
const draft = { ...newDraft({title: "Research", body: "An idea"}), revision: crypto.randomUUID(), updated: Date.now() };

async function invoke(handler, method = "GET", body = null, headers = {}) {
  const req = { method, body, headers: { authorization: "Bearer " + env.DRAFTS_SECRET,
    "content-type": "application/json", ...headers } };
  const res = {
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    end(json) { this.data = JSON.parse(json); },
  };
  await handler(req, res);
  assert.equal(res.headers["Cache-Control"], "private, no-store");
  return res;
}

test("a private backup is disabled by default and always requires an owner key", async () => {
  const locked = backupHandler({}, env);
  assert.equal((await invoke(backupHandler({}, {}))).statusCode, 404);
  assert.equal((await invoke(backupHandler({}, { ...env, DRAFTS_SECRET: "short" }))).statusCode, 404);
  for (const method of ["GET", "PUT", "DELETE"]) {
    assert.equal((await invoke(locked, method, null, { authorization: "" })).statusCode, 401);
    assert.equal((await invoke(locked, method, null, { authorization: "Bearer incorrect" })).statusCode, 401);
    assert.equal((await invoke(locked, method, null, { "sec-fetch-site": "cross-site" })).statusCode, 401);
  }
  assert.equal((await invoke(locked, "POST")).statusCode, 405);
  assert.equal((await invoke(locked, "PUT", {})).statusCode, 400);
  assert.equal((await invoke(locked, "PUT", { version: "", drafts: [] })).statusCode, 400);
  assert.equal((await invoke(locked, "PUT", { version: "", drafts: [{...draft, body: "a".repeat(3_000_001)}] })).statusCode, 413);
  assert.equal((await invoke(locked, "DELETE", { version: "" })).statusCode, 400);
});

test("only the private object can be read, replaced or removed, with version checks", async () => {
  let value;
  const path = "writing-desk/v1.json";
  const handler = backupHandler({
    get: async (p, opts) => {
      assert.equal(p, path);
      assert.deepEqual(opts, { token: env.BLOB_READ_WRITE_TOKEN, access: "private", useCache: false });
      return value && { stream: new Response(value).body, blob: { etag: "v1", uploadedAt: new Date() } };
    },
    put: async (p, body, opts) => {
      assert.equal(p, path);
      assert.equal(opts.access, "private");
      assert.equal(opts.addRandomSuffix, false);
      if (value && opts.ifMatch !== "v1") throw new BlobPreconditionFailedError();
      if (!value) assert.equal(opts.allowOverwrite, false);
      value = body;
    },
    del: async (p, opts) => {
      assert.equal(p, path);
      if (opts.ifMatch !== "v1") throw new BlobPreconditionFailedError();
      value = undefined;
    },
  }, env);
  const body = { version: "", drafts: [draft], path: "not-allowed" };
  assert.deepEqual((await invoke(handler)).data, { version: "", drafts: [] });
  assert.equal((await invoke(handler, "PUT", body)).statusCode, 200);
  const loaded = (await invoke(handler)).data;
  assert.ok(isDraft(loaded.drafts[0]));
  assert.deepEqual(loaded.drafts, [draft]);
  assert.equal((await invoke(handler, "PUT", { ...body, version: "stale" })).statusCode, 409);
  assert.equal((await invoke(handler, "PUT", { ...body, version: loaded.version })).statusCode, 200);
  assert.equal((await invoke(handler, "DELETE", { version: "stale" })).statusCode, 409);
  assert.equal((await invoke(handler, "DELETE", { version: loaded.version })).statusCode, 200);
  assert.equal(value, undefined);
});
