import createMDX from "@next/mdx";
import rehypePrettyCode from "rehype-pretty-code";
import { transformers } from "./lib/highlight-code.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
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

/** @type {import('rehype-pretty-code').Options} */
const rehypePrettyCodeOptions = {
  theme: {
    dark: "github-dark",
    light: "github-light",
  },
  transformers,
  keepBackground: false,
  defaultLang: "plaintext",
};

// Create an async wrapper to load plugins
async function createMDXConfig() {
  const remarkMath = (await import("remark-math")).default;
  const rehypeKatex = (await import("rehype-katex")).default;
  const remarkGfm = (await import("remark-gfm")).default;

  const withMDX = createMDX({
    options: {
      remarkPlugins: [remarkMath, remarkGfm],
      rehypePlugins: [rehypeKatex, [rehypePrettyCode, rehypePrettyCodeOptions]],
    },
  });

  return withMDX(nextConfig);
}

export default createMDXConfig();
