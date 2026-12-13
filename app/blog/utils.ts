import type { MDXInstance } from "astro";

type Metadata = {
  title: string;
  publishedAt: string;
  summary: string;
  author?: string;
  image?: string;
  draft?: boolean;
};

// Only imported by the static build. Unfinished posts never get a page,
// a listing in the library, a share card, or a sitemap entry.
const sources = import.meta.glob<MDXInstance<Metadata>>("./posts/*.mdx", { eager: true });
export const posts = Object.entries(sources)
  .filter(([, post]) => !post.frontmatter.draft)
  .map(([file, post]) => ({
    slug: file.slice("./posts/".length, -4),
    metadata: post.frontmatter,
    post,
  }))
  .sort((a, b) => b.metadata.publishedAt.localeCompare(a.metadata.publishedAt));

export type Post = (typeof posts)[number];

export function formatDate(date: string, short = false) {
  return new Date(date).toLocaleDateString("en-US", {
    month: short ? "short" : "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}
