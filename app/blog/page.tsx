import Image from "next/image";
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
        <Image src="/images/hogwarts.webp" className="sketch castle" width={1254} height={1254} alt="" unoptimized />
      </div>
      <section className="ruled" aria-label="All posts">
        <BlogPosts />
      </section>
    </div>
  );
}
