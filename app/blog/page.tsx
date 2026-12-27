import { LibraryArt } from "@/app/components/post-art";
import { BlogPosts } from "@/app/components/posts";

export const metadata = {
  title: "Blog",
  description: "Thoughts on AI, engineering, and development by 13point5.",
};

export default function BlogPage() {
  return (
    <div className="paper-width archive">
      <h1>Blog</h1>
      <LibraryArt />
      <section aria-label="All posts">
        <BlogPosts />
      </section>
    </div>
  );
}
