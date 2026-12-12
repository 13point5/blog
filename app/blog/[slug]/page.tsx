import { notFound } from "next/navigation";
import { compileArticle } from "@/app/components/mdx";
import { Reader } from "@/app/components/reader";
import "katex/dist/katex.min.css";
import "./reading.css";
import { formatDate, getBlogPosts } from "@/app/blog/utils";
import Image from "next/image";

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
  const post = getBlogPosts().find((post) => post.slug === slug);

  if (!post) {
    notFound();
  }

  const { content, sections } = await compileArticle(post.content);

  return (
    <Reader sections={sections}>
      <article className="article">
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
        <header className="article-title" id="top" tabIndex={-1}>
          <h1>{post.metadata.title}</h1>
          <div className="article-byline">
            {post.metadata.author && (
              <>
                <span>{post.metadata.author}</span>
                <span aria-hidden>·</span>
              </>
            )}
            <time dateTime={post.metadata.publishedAt}>{formatDate(post.metadata.publishedAt)}</time>
          </div>
        </header>
        {post.metadata.image && (
          <div className="max-w-lg mx-auto mb-8">
            <Image
              src={post.metadata.image}
              alt={post.metadata.title}
              width={500}
              height={350}
              className="h-auto rounded-lg"
            />
          </div>
        )}

        <div className="prose">{content}</div>
      </article>
    </Reader>
  );
}
