import Link from "next/link";
import Image from "next/image";
import { formatDate, Metadata } from "@/app/blog/utils";

type BlogPostItemProps = {
  slug: string;
  metadata: Metadata;
};

export function BlogPostItem({ slug, metadata }: BlogPostItemProps) {
  return (
    <Link href={`/blog/${slug}`} className="post-entry">
      {metadata.image && (
        <Image src={metadata.image} alt="" width={64} height={64} />
      )}
      <article>
        <time dateTime={metadata.publishedAt}>
          {formatDate(metadata.publishedAt)}
        </time>
        <h3>{metadata.title}</h3>
        <p>{metadata.summary}</p>
      </article>
    </Link>
  );
}
