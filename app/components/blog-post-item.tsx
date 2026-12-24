import Link from "next/link";
import { formatDate, Metadata } from "@/app/blog/utils";
import { Cover } from "@/app/pixel/cover";

type BlogPostItemProps = {
  slug: string;
  metadata: Metadata;
};

export function BlogPostItem({ slug, metadata }: BlogPostItemProps) {
  return (
    <Link href={`/blog/${slug}`} className="px-card h-full">
      <article className="px-box flex flex-col h-[calc(100%-6px)]">
        {metadata.image && (
          <Cover src={metadata.image} src2={metadata.image2} />
        )}
        <div className="p-4 flex flex-col gap-1.5 grow">
          <h3 className="text-xl leading-snug">{metadata.title}</h3>
          <p className="text-[0.9375rem] leading-relaxed text-foreground-muted">
            {metadata.summary}
          </p>
          <p className="text-sm text-foreground-muted mt-auto pt-1.5">
            <time dateTime={metadata.publishedAt}>
              {formatDate(metadata.publishedAt, false, true)}
            </time>
            {metadata.draft === "true" && (
              <span className="ml-3 px-1.5 py-0.5 bg-[var(--cloak-soft)] text-foreground">
                draft
              </span>
            )}
          </p>
        </div>
      </article>
    </Link>
  );
}
