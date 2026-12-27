import Link from "next/link";
import { BlogPosts } from "./posts";

export default function WorkSection() {
  return (
    <section id="blog" className="ruled writing">
      <div className="writing-heading">
        <h2>Recent writing</h2>
        <Link href="/blog" className="link-default">All posts</Link>
      </div>
      <BlogPosts limit={5} />
    </section>
  );
}
