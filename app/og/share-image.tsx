import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const size = { width: 1200, height: 630 };

// ImageResponse renders server-side to PNG. Satori consumes raw image tags
// with embedded artwork and a static font.
/* eslint-disable @next/next/no-img-element */
export async function shareImage(title: string, byline: string) {
  const [scene, owl, font] = await Promise.all([
    readFile(join(process.cwd(), "app/og/castle.jpg")),
    readFile(join(process.cwd(), "public/art/owl.png")),
    readFile(join(process.cwd(), "app/og/NewsreaderDisplay.ttf")),
  ]);
  const fontSize = title.length > 75 ? 48 : title.length > 40 ? 60 : 80;

  return new ImageResponse(
    <div style={{
      display: "flex", position: "relative", width: "100%", height: "100%",
      backgroundColor: "#fcf6e4", color: "#30271e",
    }}>
      <img
        alt="" width={1200} height={400}
        style={{ position: "absolute", bottom: 0, left: 0 }}
        src={`data:image/jpeg;base64,${scene.toString("base64")}`}
      />
      <div style={{
        display: "flex", flexDirection: "column", position: "absolute",
        top: 70, left: 84, width: 720, gap: 32,
      }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 28, gap: 18 }}>
          <img alt="" width={70} height={70} src={`data:image/png;base64,${owl.toString("base64")}`} />
          {byline}
        </div>
        <div style={{
          fontSize, fontWeight: 500, lineHeight: 1.05, fontFamily: "Newsreader",
          letterSpacing: "-0.03em", lineClamp: 4,
        }}>
          {title}
        </div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Newsreader", data: font, weight: 500 }] }
  );
}
