import Link from "next/link";
import Image from "next/image";
import { BlogPosts } from "./posts";

export default function WorkSection() {
  return (
    <section id="blog" className="ruled writing">
      <div>
        <h2>Recent writing</h2>
        <BlogPosts limit={5} />
        <Link href="/blog" className="link-default">All posts</Link>
      </div>
      <Image src="/images/books.webp" className="sketch books" width={600} height={400} alt="" unoptimized />
    </section>
  );
}
