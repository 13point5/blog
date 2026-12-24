import Link from "next/link";
import { formatDate, type Metadata } from "@/app/blog/utils";

/** One post on the staircase: a title standing on a line. */
export function Landing({ slug, metadata }: { slug: string; metadata: Metadata }) {
  return (
    <Link href={`/blog/${slug}`} className="land post-land" data-land data-perch>
      <span className="post-land-title font-heading" data-letters>
        {metadata.title}
      </span>
      <span className="post-land-date">
        <time dateTime={metadata.publishedAt}>{formatDate(metadata.publishedAt, false, true)}</time>
        {metadata.draft === "true" && <span> draft</span>}
      </span>
    </Link>
  );
}
