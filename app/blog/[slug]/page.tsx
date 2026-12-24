import { notFound } from "next/navigation";
import { CustomMDX } from "@/app/components/mdx";
import { formatDate, getBlogPosts, readingMinutes } from "@/app/blog/utils";
import { Cover } from "@/app/pixel/cover";
import { ReadingOwl } from "@/app/pixel/reading-owl";
import { Stairs } from "@/app/pixel/stairs";

export async function generateStaticParams() {
  const posts = getBlogPosts();

  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPosts().find((post) => post.slug === slug);
  if (!post) {
    return;
  }

  const {
    title,
    publishedAt: publishedTime,
    summary: description,
  } = post.metadata;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      publishedTime,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function BlogPost({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const posts = getBlogPosts();
  const index = posts.findIndex((post) => post.slug === slug);
  const post = posts[index];

  if (!post) {
    notFound();
  }

  const doors = [1, 2, 3]
    .map((n) => posts[(index + n) % posts.length])
    .filter((p, i, all) => p.slug !== slug && all.indexOf(p) === i)
    .map((p) => ({ href: `/blog/${p.slug}`, title: p.metadata.title }));

  return (
    <main className="px-4 sm:px-6 pt-16 sm:pt-20 pb-16">
      <ReadingOwl />
      <article className="post max-w-[720px] mx-auto text-[1.0625rem]">
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "BlogPosting",
              headline: post.metadata.title,
              datePublished: post.metadata.publishedAt,
              dateModified: post.metadata.publishedAt,
              description: post.metadata.summary,
            }),
          }}
        />
        <header className="mb-10">
          {post.metadata.image && (
            <div className="px-box mb-7">
              <Cover
                src={post.metadata.image}
                src2={post.metadata.image2}
                alt={post.metadata.imageAlt ?? ""}
                live
                priority
              />
            </div>
          )}
          <h1 className="text-[2rem] sm:text-[2.75rem] leading-[1.12] text-foreground">
            {post.metadata.title}
          </h1>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground-muted mt-4">
            {post.metadata.author && <span>{post.metadata.author}</span>}
            <time dateTime={post.metadata.publishedAt}>
              {formatDate(post.metadata.publishedAt)}
            </time>
            <span>{readingMinutes(post.content)} min read</span>
            {post.metadata.draft === "true" && (
              <span className="px-1.5 bg-[var(--cloak-soft)] text-foreground">
                draft
              </span>
            )}
          </p>
        </header>

        <CustomMDX source={post.content} />
      </article>

      {doors.length > 0 && (
        <section className="max-w-[720px] mx-auto mt-16" aria-labelledby="next">
          <h2 id="next" className="text-2xl mb-1">
            Where to next?
          </h2>
          <p className="text-foreground-muted mb-4">
            Point at a door and the stairs will swing over.
          </p>
          <Stairs doors={doors} readSlug={slug} />
        </section>
      )}
    </main>
  );
}
