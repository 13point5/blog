import { notFound } from "next/navigation";
import { CustomMDX } from "@/app/components/mdx";
import { formatDate, getBlogPosts, readingMinutes } from "@/app/blog/utils";
import { Landing } from "@/app/tower/landing";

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

  const next = [1, 2]
    .map((n) => posts[(index + n) % posts.length])
    .filter((p, i, all) => p.slug !== slug && all.indexOf(p) === i);

  return (
    <div className="reading" data-reading>
      <span className="newel newel-side" data-newel aria-hidden="true" />
      <article className="post">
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
        <header className="land title-land" data-land data-perch>
          <h1>{post.metadata.title}</h1>
          <p>
            {post.metadata.author && <span>{post.metadata.author}</span>}
            <time dateTime={post.metadata.publishedAt}>
              {formatDate(post.metadata.publishedAt)}
            </time>
            <span>{readingMinutes(post.content)} min</span>
            {post.metadata.draft === "true" && <span>draft</span>}
          </p>
        </header>

        <CustomMDX source={post.content} />
      </article>

      {next.length > 0 && (
        <nav className="next" aria-label="More posts">
          <span className="newel newel-next" data-newel aria-hidden="true" />
          {next.map((p) => (
            <Landing key={p.slug} {...p} />
          ))}
        </nav>
      )}
    </div>
  );
}
