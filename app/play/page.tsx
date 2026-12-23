import type { Metadata, Viewport } from "next";
import { Jersey_15 } from "next/font/google";
import { getBlogPosts } from "@/app/blog/utils";
import { Play } from "./play";
import "./play.css";

const pixel = Jersey_15({ subsets: ["latin"], weight: "400", variable: "--font-pixel" });

const description = "A small wizard school you can walk around in. Win back the light, or just find what you came for.";

export const metadata: Metadata = {
  title: "Lanternwick",
  description,
  openGraph: { title: "Lanternwick", description, images: ["/play/courtyard_lit.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#07141a",
};

export default function PlayPage() {
  const posts = getBlogPosts()
    .sort((a, b) => +new Date(b.metadata.publishedAt) - +new Date(a.metadata.publishedAt))
    .map((p) => ({ slug: p.slug, title: p.metadata.title, summary: p.metadata.summary ?? "", date: p.metadata.publishedAt }));
  return (
    <div className={`${pixel.variable} lw`}>
      <Play posts={posts} />
    </div>
  );
}
