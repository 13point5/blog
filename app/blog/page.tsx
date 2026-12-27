import { Castle } from "@/app/components/castle";
import { BlogPosts } from "@/app/components/posts";

export const metadata = {
  title: "Blog",
  description: "Thoughts on AI, engineering, and development by 13point5.",
};

export default function BlogPage() {
  return (
    <div className="paper-width archive">
      <div className="archive-title">
        <h1 className="underlined">Blog</h1>
        <Castle decorative />
      </div>
      <section className="ruled" aria-label="All posts">
        <BlogPosts />
      </section>
    </div>
  );
}
