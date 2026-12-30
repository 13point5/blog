import Link from "next/link";
import { formatDate, Metadata } from "@/app/writing/utils";
import { PostArt } from "./post-art";

type PostItemProps = {
  slug: string;
  metadata: Metadata;
};

export function PostItem({ slug, metadata }: PostItemProps) {
  return (
    <Link href={`/writing/${slug}`} className="post-entry">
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
