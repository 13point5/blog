import Link from "next/link";
import { getBlogPosts } from "@/app/blog/utils";
import { BlogPostItem } from "./blog-post-item";

export default function WorkSection() {
  const all = getBlogPosts();
  const posts = all.slice(0, 6);

  return (
    <section id="blog">
      <div className="flex items-end justify-between gap-4 mb-5">
        <h2 className="text-3xl text-foreground">blog</h2>
        {all.length > posts.length && (
          <Link href="/blog" className="link-default py-2">
            all {all.length} posts
          </Link>
        )}
      </div>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-8">
        {posts.map((post) => (
          <BlogPostItem key={post.slug} slug={post.slug} metadata={post.metadata} />
        ))}
      </div>
    </section>
  );
}
