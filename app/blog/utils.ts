import type { MarkdownInstance, MDXInstance } from "astro";

type Metadata = {
  title: string;
  publishedAt: string;
  summary: string;
  author?: string;
  image?: string;
  hasMath?: boolean;
  draft?: boolean;
};

// Only imported by the static build. Unfinished posts never get a page,
// a listing in the library, a share card, or a sitemap entry.
type Source = MarkdownInstance<Metadata> | MDXInstance<Metadata>;
const sources = import.meta.glob<Source>("./posts/*.{md,mdx}", { eager: true });
export const posts = Object.entries(sources)
  .filter(([, post]) => !post.frontmatter.draft)
  .map(([file, post]) => ({
    slug: file.slice("./posts/".length, file.lastIndexOf(".")),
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
