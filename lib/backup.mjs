import { createHash, timingSafeEqual } from "node:crypto";
import { BlobPreconditionFailedError } from "@vercel/blob";

const path = "writing-desk/v1.json";
const limit = 3_000_000;
const digest = text => createHash("sha256").update(text).digest();

// This endpoint can address exactly one private object. The browser never gets
// a Blob token, a blob URL, or a choice of paths in the store.
export function backupHandler(storage, env = process.env) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    function send(status, value = {}) {
      res.statusCode = status;
      res.end(JSON.stringify(value));
    }

    const secret = env.DRAFTS_SECRET;
    const token = env.BLOB_READ_WRITE_TOKEN;
    if (!token || !secret || secret.length < 32) return send(404);
    const auth = req.headers.authorization || "";
    if (req.headers["sec-fetch-site"] === "cross-site" ||
      !timingSafeEqual(digest(auth), digest("Bearer " + secret))) return send(401);

    try {
      if (req.method === "GET") {
        const result = await storage.get(path, { token, access: "private", useCache: false });
        if (!result) return send(200, { drafts: [], version: "" });
        const drafts = await new Response(result.stream).json();
        return send(200, { drafts, version: result.blob.etag, date: result.blob.uploadedAt });
      }
      if (!["PUT", "DELETE"].includes(req.method)) {
        res.setHeader("Allow", "GET, PUT, DELETE");
        return send(405);
      }
      if (!req.headers["content-type"]?.startsWith("application/json")) return send(415);
      const { drafts, version } = req.body ?? {};
      if (typeof version !== "string" || version === "*" || version.length > 256) return send(400);
      if (req.method === "DELETE") {
        if (!version) return send(400);
        await storage.del(path, { token, ifMatch: version });
      } else {
        if (!Array.isArray(drafts) || !drafts.length ||
          !drafts.every(d => typeof d?.body === "string" && typeof d.title === "string" &&
            typeof d.revision === "string" && typeof d.id === "string")) return send(400);
        const body = JSON.stringify(drafts);
        if (Buffer.byteLength(body) > limit) return send(413);
        await storage.put(path, body, {
          token, access: "private", contentType: "application/json", addRandomSuffix: false,
          ...(version ? { ifMatch: version } : { allowOverwrite: false }),
        });
      }
      send(200, { ok: true });
    } catch (error) {
      // No storage diagnostics or draft text in responses.
      send(error instanceof BlobPreconditionFailedError ? 409 : 503);
    }
  };
}
