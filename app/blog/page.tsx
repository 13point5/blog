import Image from "next/image";
import { BlogPosts } from "@/app/components/posts";

export const metadata = {
  title: "Writing",
  description: "Essays and experiments on reinforcement learning by Sriraam Raja.",
};

export default function BlogPage() {
  return (
    <section className="inner-page archive">
      <div className="page-heading">
        <Image src="/art/quill.webp" alt="" width={54} height={66} unoptimized />
        <h1>Writing</h1>
      </div>
      <BlogPosts />
    </section>
  );
}
