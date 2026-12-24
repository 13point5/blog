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

  // "/pixel/cover-qc.webp" has a large PNG twin at "/pixel/og-qc.png"
  const art =
    post?.metadata.image?.match(/^\/pixel\/(?:cover-)?([a-z]+)/)?.[1] ?? "castle";
  const artData = await readFile(join(process.cwd(), `public/pixel/og-${art}.png`));
  // Young Serif, SIL Open Font License
  const serif = await readFile(join(process.cwd(), "app/fonts/YoungSerif-Regular.ttf"));
  const artSrc = `data:image/png;base64,${artData.toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ height: "100%", width: "100%", display: "flex", position: "relative" }}>
        <img
          src={artSrc}
          alt=""
          width={1200}
          height={675}
          style={{ position: "absolute", left: 0, top: -45 }}
        />
        <div
          style={{
            position: "absolute",
            left: 40,
            bottom: 40,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            backgroundColor: "#0e1a24",
            border: "6px solid #f0a53c",
            padding: "24px 32px",
          }}
        >
          <div
            style={{
              display: "flex",
              // a set width, so that wrapped titles get their full height
              width: Math.min(1040, title.length * 27),
              fontFamily: "Young Serif",
              fontSize: 48,
              color: "#f3f7f7",
              lineHeight: 1.2,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 24, color: "#a9bcc3" }}>sriraam.me</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Young Serif", data: serif, weight: 400, style: "normal" }],
    }
  );
}
