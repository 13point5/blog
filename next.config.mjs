import createMDX from "@next/mdx";
import rehypePrettyCode from "rehype-pretty-code";
import { prettyCodeOptions } from "./lib/highlight-code.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The per-post image route reads both the article and the font at request time.
  outputFileTracingIncludes: {
    "/writing/*/opengraph-image": ["./app/writing/posts/*.mdx", "./lib/fonts/*.woff"],
  },
  // Configure `pageExtensions` to include markdown and MDX files
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  async redirects() {
    return [
      { source: "/blog/:path*", destination: "/writing/:path*", permanent: true },
      { source: "/images/blog/:path*", destination: "/images/writing/:path*", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      { protocol: "https", hostname: "pbs.twimg.com" },
      { protocol: "https", hostname: "abs.twimg.com" },
    ],
  },
};

// Create an async wrapper to load plugins
async function createMDXConfig() {
  const remarkMath = (await import("remark-math")).default;
  const rehypeKatex = (await import("rehype-katex")).default;
  const remarkGfm = (await import("remark-gfm")).default;

  const withMDX = createMDX({
    options: {
      remarkPlugins: [remarkGfm, remarkMath],
      rehypePlugins: [rehypeKatex, [rehypePrettyCode, prettyCodeOptions]],
    },
  });

  return withMDX(nextConfig);
}

export default createMDXConfig();
