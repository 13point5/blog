import { getBlogPosts } from "@/app/blog/utils";
import { BlogPostItem } from "./blog-post-item";

export function BlogPosts({ limit }: { limit?: number }) {
  const posts = getBlogPosts()
    .sort((a, b) => Date.parse(b.metadata.publishedAt) - Date.parse(a.metadata.publishedAt))
    .slice(0, limit);

  return (
    <div className="post-list">
      {posts.map(({ slug, metadata }) => (
        <BlogPostItem key={slug} slug={slug} metadata={metadata} />
      ))}
    </div>
  );
}
