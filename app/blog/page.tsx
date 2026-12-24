import { getBlogPosts } from "@/app/blog/utils";
import { Landing } from "@/app/tower/landing";

export const metadata = {
  title: "Blog",
  description: "Thoughts on AI, engineering, and development by 13point5.",
};

export default function BlogPage() {
  return (
    <div className="tower-page">
      <span className="newel" data-newel aria-hidden="true" />
      <header className="land title-land" data-land data-perch>
        <h1 data-letters>blog</h1>
      </header>
      {getBlogPosts().map((post) => (
        <Landing key={post.slug} {...post} />
      ))}
    </div>
  );
}
