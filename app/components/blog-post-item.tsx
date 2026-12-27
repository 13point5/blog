import Link from "next/link";
import { formatDate, Metadata } from "@/app/blog/utils";
import { PostArt } from "./post-art";

type BlogPostItemProps = {
  slug: string;
  metadata: Metadata;
};

export function BlogPostItem({ slug, metadata }: BlogPostItemProps) {
  return (
    <Link href={`/blog/${slug}`} className="post-entry">
      <PostArt slug={slug} icon />
      <article>
        <h3>{metadata.title}</h3>
        <time dateTime={metadata.publishedAt}>
          {formatDate(metadata.publishedAt, false, true)}
        </time>
      </article>
    </Link>
  );
}
