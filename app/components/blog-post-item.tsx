import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { formatDate, type Metadata } from "@/app/blog/utils";

type BlogPostItemProps = {
  slug: string;
  metadata: Metadata;
  showSummary?: boolean;
};

export function BlogPostItem({ slug, metadata, showSummary }: BlogPostItemProps) {
  return (
    <Link href={`/blog/${slug}`} className="index-row post-link">
      <Image
        src={metadata.image || "/art/journal.webp"}
        alt=""
        width={48}
        height={48}
        className="item-art"
        unoptimized={!metadata.image}
      />
      <span className="item-title">{metadata.title}</span>
      <time dateTime={metadata.publishedAt} className="item-meta">
        {formatDate(metadata.publishedAt, false, true)}
      </time>
      <ArrowRight className="item-arrow" size={19} aria-hidden />
      {showSummary && <span className="post-summary">{metadata.summary}</span>}
    </Link>
  );
}
