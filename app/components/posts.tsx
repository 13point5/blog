import { getBlogPosts } from "@/app/blog/utils";
import { BlogPostItem } from "./blog-post-item";

export function BlogPosts() {
  return getBlogPosts().map(({ slug, metadata }) => (
    <BlogPostItem key={slug} slug={slug} metadata={metadata} showSummary />
  ));
}
