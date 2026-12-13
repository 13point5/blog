// Smoke checks for the built site. No browser or network required.
import { strict as assert } from "node:assert";
import { globSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import sharp from "sharp";

for (const file of globSync(["dist/index.html", "dist/blog/**/index.html", "dist/about/index.html"])) {
  const page = readFileSync(file, "utf8");
  assert.match(page, /Sriraam Raja/);
  assert.doesNotMatch(page, /<astro-island|library-game\.|data-preactroot/);
  if (page.includes("<article>")) assert.match(page, /<h1>/);
  console.log("%s   %s KiB of gzipped HTML", file, (gzipSync(page).length / 1024).toFixed(1));
}

// A full-size chart should be just as readable as the original screenshot.
const pixels = file => sharp(file).ensureAlpha().raw().toBuffer();
let pngBytes = 0, compressedBytes = 0;
for (const png of globSync("public/images/blog/**/*.png")) {
  const webp = png.replace(/^public\//, "dist/").replace(/\.png$/, ".webp");
  assert.ok((await pixels(png)).equals(await pixels(webp)), "Pixels changed in " + webp);
  pngBytes += statSync(png).size;
  compressedBytes += statSync(webp).size;
}
console.log("Lossless charts   %s → %s bytes", pngBytes, compressedBytes);
