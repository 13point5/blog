import { getBlogPosts } from "@/app/blog/utils";
import { BlogPostItem } from "./blog-post-item";

export function BlogPosts() {
  return (
    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-8 not-prose">
      {getBlogPosts().map((post) => (
        <BlogPostItem key={post.slug} slug={post.slug} metadata={post.metadata} />
      ))}
    </div>
  );
}
