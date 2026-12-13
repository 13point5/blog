import type { APIRoute } from "astro";
import { globSync } from "node:fs";
import sharp from "sharp";

// Preserve fine labels at full zoom and leave existing PNG links intact.
export function getStaticPaths() {
  const cwd = "public/images/blog";
  return globSync("**/*.png", { cwd }).map(file => ({
    params: { chart: file.slice(0, -4) },
    props: { source: cwd + "/" + file },
  }));
}

export const GET: APIRoute = async ({ props }) => {
  const image = await sharp(props.source).webp({ lossless: true }).toBuffer();
  return new Response(new Uint8Array(image), {headers: {"Content-Type": "image/webp"}});
};
