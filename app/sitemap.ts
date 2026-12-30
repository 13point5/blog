import { getPosts } from "@/app/writing/utils";

export const baseUrl = "https://www.sriraam.me";

export default async function sitemap() {
  const posts = getPosts().map((post) => ({
    url: `${baseUrl}/writing/${post.slug}`,
    lastModified: post.metadata.publishedAt,
  }));

  const routes = ["", "/writing"].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString().split("T")[0],
  }));

  return [...routes, ...posts];
}

