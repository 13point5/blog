import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { hogwarts } from "@/lib/art/hogwarts.mjs";
import { library, postArt } from "@/lib/art/posts.mjs";

export const cardSize = { width: 1200, height: 630 };

// Light theme from app/globals.css. ImageResponse renders outside the page CSS.
const paper = "#f9f5eb";
const foreground = "#202535";
const link = "#214ead";
const ink = "#211f1c";

// A static instance of the site's Latin Source Serif 4 (wght 500, opsz 32).
// ImageResponse accepts WOFF, while the web font is variable WOFF2.
const serif = readFile(join(process.cwd(), "lib/fonts/source-serif-4.woff"));

type Card =
  | { page: "home" | "writing" }
  | { page: "post"; title: string; slug: string };

function Illustration({ card }: { card: Card }) {
  const castle = card.page === "home" ? hogwarts() : null;
  const art = castle ?? (card.page === "post" ? postArt(card.slug) : library);
  const width = castle ? 1200 : 960;
  const height = castle ? 384 : 324;
  return (
    <div style={{ display: "flex", position: "relative", width, height }}>
      <svg width={width} height={height} viewBox={castle ? "-90 0 900 288" : art.viewBox}>
        <g stroke={ink} strokeWidth={castle ? 2.2 : 2.4} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {art.strokes.map((d: string) => <path key={d} d={d} />)}
        </g>
        {castle && (
          <g fill={ink} transform="translate(-90 0) scale(1.25 1)">
            {castle.silhouettes.map((d: string) => <path key={d} d={d} />)}
          </g>
        )}
      </svg>
      {/* Render the sign with the embedded font, outside the SVG. */}
      {castle && (
        <div style={{
          position: "absolute", left: 180, top: 260, width: 140, height: 30,
          display: "flex", justifyContent: "center", alignItems: "center",
          color: ink, fontSize: 20, letterSpacing: 1.6,
        }}>{castle.sign.text}</div>
      )}
    </div>
  );
}

export async function socialCard(card: Card) {
  const home = card.page === "home";
  const title = card.page === "post" ? card.title : home ? "Sriraam" : "Writing";
  const size = card.page !== "post" ? 108 : title.length <= 32 ? 76 : title.length <= 64 ? 68 : 54;

  return new ImageResponse(
    <div style={{
      ...cardSize, display: "flex", flexDirection: "column", alignItems: "center",
      backgroundColor: paper, color: foreground, fontFamily: "Source Serif 4",
      paddingBottom: home ? 0 : 34, paddingTop: card.page === "post" ? 24 : 0,
    }}>
      <div style={{
        display: "flex", flex: 1, flexDirection: "column", alignItems: "center",
        justifyContent: "center", width: 1070, gap: 14, textAlign: "center",
      }}>
        <div style={{
          fontSize: size, lineHeight: 1.08, letterSpacing: "-0.02em",
          textWrap: title.length > 32 ? "balance" : "wrap", lineClamp: size > 54 ? 2 : 3,
        }}>{title}</div>
        <div style={{ color: link, fontSize: 40 }}>
          {home ? "Applied Researcher at Chakra Labs" : "Sriraam"}
        </div>
      </div>
      <Illustration card={card} />
    </div>,
    {
      ...cardSize,
      fonts: [{ name: "Source Serif 4", data: await serif, style: "normal", weight: 500 }],
    },
  );
}
