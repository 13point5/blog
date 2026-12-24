import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getBlogPosts } from "@/app/blog/utils";

export const alt = "Blog Post";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPosts().find((post) => post.slug === slug);
  const title = post?.metadata.title || "Blog Post";

  const art = await readFile(join(process.cwd(), "public/og-tower.png"));
  // Newsreader, SIL Open Font License
  const serif = await readFile(join(process.cwd(), "app/fonts/Newsreader-Display.ttf"));

  return new ImageResponse(
    (
      <div style={{ height: "100%", width: "100%", display: "flex", position: "relative", color: "#35192b" }}>
        <img
          src={`data:image/png;base64,${art.toString("base64")}`}
          alt=""
          width={1200}
          height={630}
          style={{ position: "absolute", left: 0, top: 0 }}
        />
        <div
          style={{
            position: "absolute",
            left: 70,
            bottom: 222,
            display: "flex",
            // a set width, so that wrapped titles get their full height
            width: 520,
            fontFamily: "Newsreader",
            fontSize: 72,
            letterSpacing: "-0.02em",
            lineHeight: 1.02,
          }}
        >
          {title}
        </div>
        <div style={{ position: "absolute", left: 70, top: 462, fontSize: 26, color: "#6f4a3f" }}>sriraam.me</div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Newsreader", data: serif, weight: 400, style: "normal" }],
    }
  );
}
